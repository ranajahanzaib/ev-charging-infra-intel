package main

import (
	"encoding/json"
	"errors"
	"log/slog"
	"math"
	"net/http"
	"os"
	"strconv"
	"strings"

	engine "github.com/ranajahanzaib/ev-charging-infra-intel/packages/audit-engine"
)

type dataset struct {
	SnapshotID   string           `json:"snapshot_id"`
	Source       string           `json:"source"`
	RetrievedAt  string           `json:"retrieved_at"`
	TotalResults int              `json:"total_results"`
	Stations     []engine.Station `json:"fuel_stations"`
}
type auditRequest struct {
	Route       []engine.Point `json:"route"`
	BufferMiles float64        `json:"buffer_miles"`
	MaxGapMiles float64        `json:"max_gap_miles"`
}
type siteRequest struct {
	ID          string  `json:"id,omitempty"`
	Name        string  `json:"name,omitempty"`
	Lon         float64 `json:"longitude"`
	Lat         float64 `json:"latitude"`
	RadiusMiles float64 `json:"radius_miles"`
}

func main() {
	dataPath := env("CHARGEATLAS_DATA_FILE", "data/current/stations.json")
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		write(w, 200, map[string]any{"status": "ok", "service": "chargeatlas-api"})
	})
	mux.HandleFunc("GET /api/v1/dataset", func(w http.ResponseWriter, r *http.Request) {
		d, err := load(dataPath)
		if err != nil {
			write(w, 200, map[string]any{"mode": "unconfigured", "snapshot": nil, "message": "No authoritative AFDC snapshot is active. Import a dataset to enable metrics."})
			return
		}
		write(w, 200, map[string]any{"mode": snapshotMode(d), "snapshot": map[string]any{"id": d.SnapshotID, "source": d.Source, "retrieved_at": d.RetrievedAt, "stations": len(d.Stations), "reported_total_results": d.TotalResults}, "metrics": summarize(d)})
	})
	mux.HandleFunc("GET /api/v1/stations", func(w http.ResponseWriter, r *http.Request) {
		d, err := load(dataPath)
		if err != nil {
			write(w, 503, map[string]string{"error": "no_active_snapshot", "message": "Import an AFDC snapshot before querying stations."})
			return
		}
		state := strings.ToUpper(r.URL.Query().Get("state"))
		limit := 100
		if n, e := strconv.Atoi(r.URL.Query().Get("limit")); e == nil && n > 0 && n <= 500 {
			limit = n
		}
		offset := 0
		if n, e := strconv.Atoi(r.URL.Query().Get("offset")); e == nil && n > 0 {
			offset = n
		}
		network := strings.ToLower(r.URL.Query().Get("network"))
		query := strings.ToLower(r.URL.Query().Get("q"))
		filtered := make([]engine.Station, 0)
		for _, s := range d.Stations {
			if state != "" && s.State != state {
				continue
			}
			if network != "" && !strings.Contains(strings.ToLower(s.Network), network) {
				continue
			}
			if query != "" && !strings.Contains(strings.ToLower(s.Name), query) && !strings.Contains(strconv.FormatInt(s.ID, 10), query) {
				continue
			}
			filtered = append(filtered, s)
		}
		total := len(filtered)
		start := offset
		if start > total {
			start = total
		}
		end := start + limit
		if end > total {
			end = total
		}
		write(w, 200, map[string]any{"mode": snapshotMode(d), "snapshot_id": d.SnapshotID, "count": end - start, "total": total, "offset": offset, "limit": limit, "stations": filtered[start:end]})
	})
	mux.HandleFunc("POST /api/v1/audits/corridor", func(w http.ResponseWriter, r *http.Request) {
		r.Body = http.MaxBytesReader(w, r.Body, 2<<20)
		var req auditRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			write(w, 400, map[string]string{"error": "invalid_json", "message": err.Error()})
			return
		}
		if len(req.Route) > 500 || req.BufferMiles > 100 || req.MaxGapMiles > 500 {
			write(w, 422, map[string]string{"error": "audit_limits_exceeded", "message": "Corridors are limited to 500 vertices, a 100-mile buffer, and a 500-mile gap threshold."})
			return
		}
		d, err := load(dataPath)
		if err != nil {
			write(w, 503, map[string]string{"error": "no_active_snapshot", "message": "Import an AFDC snapshot before running an inventory audit."})
			return
		}
		res, err := engine.Audit(req.Route, d.Stations, req.BufferMiles, req.MaxGapMiles)
		if err != nil {
			write(w, 422, map[string]string{"error": "invalid_audit", "message": err.Error()})
			return
		}
		write(w, 200, map[string]any{"mode": snapshotMode(d), "snapshot_id": d.SnapshotID, "rule_version": "corridor-v1", "parameters": req, "result": res})
	})
	mux.HandleFunc("POST /api/v1/audits/site", func(w http.ResponseWriter, r *http.Request) {
		d, err := readSnapshot(w, r, dataPath)
		if err != nil {
			return
		}
		var req siteRequest
		if err := decodeBody(w, r, &req); err != nil {
			write(w, 400, map[string]string{"error": "invalid_json", "message": err.Error()})
			return
		}
		if !validCoordinate(req.Lon, req.Lat) || req.RadiusMiles <= 0 || req.RadiusMiles > 100 {
			write(w, 422, map[string]string{"error": "invalid_site", "message": "Provide valid longitude/latitude and a radius from 0 to 100 miles."})
			return
		}
		write(w, 200, map[string]any{"mode": snapshotMode(d), "snapshot_id": d.SnapshotID, "rule_version": "site-v1", "result": assessSite(req, d.Stations)})
	})
	mux.HandleFunc("POST /api/v1/audits/compare", func(w http.ResponseWriter, r *http.Request) {
		d, err := readSnapshot(w, r, dataPath)
		if err != nil {
			return
		}
		var req struct {
			Candidates []siteRequest `json:"candidates"`
		}
		if err := decodeBody(w, r, &req); err != nil {
			write(w, 400, map[string]string{"error": "invalid_json", "message": err.Error()})
			return
		}
		if len(req.Candidates) < 2 || len(req.Candidates) > 20 {
			write(w, 422, map[string]string{"error": "invalid_candidates", "message": "Compare between 2 and 20 candidate sites."})
			return
		}
		results := make([]map[string]any, 0, len(req.Candidates))
		for _, candidate := range req.Candidates {
			if !validCoordinate(candidate.Lon, candidate.Lat) || candidate.RadiusMiles <= 0 || candidate.RadiusMiles > 100 {
				write(w, 422, map[string]string{"error": "invalid_candidate", "message": "Every candidate needs valid coordinates and a radius from 0 to 100 miles."})
				return
			}
			results = append(results, assessSite(candidate, d.Stations))
		}
		write(w, 200, map[string]any{"mode": snapshotMode(d), "snapshot_id": d.SnapshotID, "rule_version": "site-v1", "results": results})
	})
	mux.HandleFunc("GET /api/v1/data-quality", func(w http.ResponseWriter, r *http.Request) {
		d, err := load(dataPath)
		if err != nil {
			write(w, 200, map[string]any{"mode": "unconfigured", "issues": nil})
			return
		}
		issues := map[string]int{"missing_coordinates": 0, "invalid_coordinates": 0, "unknown_network": 0, "unknown_dc_fast_count": 0, "missing_connector_types": 0, "missing_power_ratings": 0, "non_operating": 0, "non_public_or_unknown_access": 0}
		seen := map[int64]int{}
		for _, st := range d.Stations {
			if st.ID != 0 {
				seen[st.ID]++
			}
			if st.Lon == 0 && st.Lat == 0 {
				issues["missing_coordinates"]++
			} else if !validCoordinate(st.Lon, st.Lat) {
				issues["invalid_coordinates"]++
			}
			if st.Network == "" || st.Network == "Non-Networked" {
				issues["unknown_network"]++
			}
			if st.DCFastPorts == nil {
				issues["unknown_dc_fast_count"]++
			}
			if len(st.Connectors) == 0 {
				issues["missing_connector_types"]++
			}
			if st.MaxDCFastPowerKW() == nil {
				issues["missing_power_ratings"]++
			}
			if st.Status != "E" {
				issues["non_operating"]++
			}
			if st.Access != "public" {
				issues["non_public_or_unknown_access"]++
			}
		}
		for _, n := range seen {
			if n > 1 {
				issues["duplicate_identifiers"] += n - 1
			}
		}
		write(w, 200, map[string]any{"mode": snapshotMode(d), "snapshot_id": d.SnapshotID, "records": len(d.Stations), "issues": issues})
	})
	addr := env("API_ADDR", "127.0.0.1:8080")
	slog.Info("API listening", "address", addr)
	if err := http.ListenAndServe(addr, headers(mux)); err != nil {
		slog.Error("API stopped", "error", err)
		os.Exit(1)
	}
}

func decodeBody(w http.ResponseWriter, r *http.Request, target any) error {
	r.Body = http.MaxBytesReader(w, r.Body, 2<<20)
	return json.NewDecoder(r.Body).Decode(target)
}
func snapshotMode(d dataset) string {
	source := strings.ToLower(d.Source)
	if strings.Contains(source, "fixture") || strings.Contains(source, "synthetic") {
		return "fixture"
	}
	return "authoritative"
}
func readSnapshot(w http.ResponseWriter, r *http.Request, path string) (dataset, error) {
	d, err := load(path)
	if err != nil {
		write(w, 503, map[string]string{"error": "no_active_snapshot", "message": "Import an AFDC snapshot before running an inventory audit."})
		return dataset{}, err
	}
	return d, nil
}
func validCoordinate(lon, lat float64) bool {
	return lon >= -180 && lon <= 180 && lat >= -90 && lat <= 90 && !math.IsNaN(lon) && !math.IsNaN(lat)
}
func assessSite(req siteRequest, stations []engine.Station) map[string]any {
	nearby := []map[string]any{}
	networks := map[string]bool{}
	connectors := map[string]bool{}
	ports, highPower, unknownPower, excluded := 0, 0, 0, 0
	nearest := math.Inf(1)
	nearestName := ""
	for _, st := range stations {
		if !validCoordinate(st.Lon, st.Lat) {
			continue
		}
		distance := miles(req.Lon, req.Lat, st.Lon, st.Lat)
		if distance > req.RadiusMiles {
			continue
		}
		if st.Status != "E" || st.Access != "public" || st.DCFastPorts == nil || *st.DCFastPorts <= 0 {
			excluded++
			continue
		}
		if distance < nearest {
			nearest = distance
			nearestName = st.Name
		}
		ports += *st.DCFastPorts
		if st.Network != "" && st.Network != "Non-Networked" {
			networks[st.Network] = true
		}
		for _, c := range st.Connectors {
			connectors[c] = true
		}
		if p := st.MaxDCFastPowerKW(); p == nil {
			unknownPower++
		} else if *p >= 250 {
			highPower++
		}
		nearby = append(nearby, map[string]any{"station_id": st.ID, "name": st.Name, "network": st.Network, "distance_miles": math.Round(distance*100) / 100, "dc_fast_ports": *st.DCFastPorts, "max_dc_fast_connector_kw": st.MaxDCFastPowerKW(), "connectors": st.Connectors})
	}
	var nearestValue any
	if !math.IsInf(nearest, 1) {
		nearestValue = map[string]any{"miles": math.Round(nearest*100) / 100, "station": nearestName}
	}
	assessment := "insufficient_evidence"
	if len(nearby) == 0 {
		assessment = "coverage_opportunity"
	} else if unknownPower > 0 {
		assessment = "insufficient_power_evidence"
	} else if highPower == 0 {
		assessment = "high_power_opportunity"
	} else {
		assessment = "inventory_present"
	}
	recommendations := []map[string]any{}
	if len(nearby) == 0 {
		recommendations = append(recommendations, map[string]any{"rule_id": "site-coverage-empty-v1", "action": "validate_location_and_investigate_inventory_gap", "priority": "review", "observed_value": 0, "metric": "eligible_sites_within_radius", "explanation": "No eligible operating public DC fast charging sites were found in the configured inventory radius.", "limitation": "This is inventory proximity only; it does not establish demand, road access, or commercial feasibility."})
	}
	if unknownPower > 0 {
		recommendations = append(recommendations, map[string]any{"rule_id": "site-power-completeness-v1", "action": "validate_charging_unit_power_evidence", "priority": "review", "observed_value": unknownPower, "metric": "nearby_sites_with_unknown_power", "explanation": "Some nearby eligible sites have no known connector-level DC fast charging power rating."})
	} else if len(nearby) > 0 && highPower == 0 {
		recommendations = append(recommendations, map[string]any{"rule_id": "site-high-power-coverage-v1", "action": "verify_high_power_capacity_options", "priority": "review", "observed_value": highPower, "metric": "known_250kw_sites", "explanation": "No nearby eligible site has source-backed connector evidence at or above 250 kW."})
	}
	if len(nearby) > 0 && len(networks) == 1 {
		recommendations = append(recommendations, map[string]any{"rule_id": "site-network-diversity-v1", "action": "review_alternative_network_operators", "priority": "review", "observed_value": len(networks), "metric": "represented_networks", "explanation": "Only one named network is represented among eligible nearby sites."})
	}
	recommendations = append(recommendations, map[string]any{"rule_id": "reliability-evidence-request-v1", "action": "request_site_level_operational_evidence", "priority": "evidence_gap", "observed_value": nil, "metric": "site_level_uptime", "explanation": "Station inventory does not contain site-level uptime evidence; request compatible, time-bounded operational data before comparing operators."})
	evidenceIDs := make([]int64, 0, len(nearby))
	for _, station := range nearby {
		evidenceIDs = append(evidenceIDs, station["station_id"].(int64))
	}
	for _, recommendation := range recommendations {
		recommendation["rule_version"] = "v1"
		recommendation["evidence_station_ids"] = evidenceIDs
		recommendation["evidence_scope"] = map[string]any{"longitude": req.Lon, "latitude": req.Lat, "radius_miles": req.RadiusMiles}
	}
	return map[string]any{"candidate_id": req.ID, "name": req.Name, "longitude": req.Lon, "latitude": req.Lat, "radius_miles": req.RadiusMiles, "nearby_sites": len(nearby), "dc_fast_ports": ports, "known_250kw_sites": highPower, "unknown_power_sites": unknownPower, "networks": len(networks), "connectors": connectors, "nearest_competitor": nearestValue, "excluded_records_in_radius": excluded, "assessment": assessment, "recommendations": recommendations, "evidence_station_ids": evidenceIDs, "stations": nearby, "limitations": []string{"Inventory proximity does not measure demand, profitability, site access, or road detour distance.", "Reliability evidence is not included in this inventory assessment."}}
}
func miles(lon1, lat1, lon2, lat2 float64) float64 {
	const radius = 3958.7613
	rad := func(v float64) float64 { return v * math.Pi / 180 }
	a, b := rad(lat1), rad(lat2)
	dlat, dlon := b-a, rad(lon2-lon1)
	h := math.Sin(dlat/2)*math.Sin(dlat/2) + math.Cos(a)*math.Cos(b)*math.Sin(dlon/2)*math.Sin(dlon/2)
	return 2 * radius * math.Asin(math.Sqrt(math.Min(1, h)))
}

func summarize(d dataset) map[string]any {
	states := map[string]int{}
	networkPorts := map[string]int{}
	operatingSites, knownPorts, knownPowerSites, highPowerSites := 0, 0, 0, 0
	networks := map[string]bool{}
	for _, s := range d.Stations {
		if s.Status != "E" || s.Access != "public" || s.DCFastPorts == nil || *s.DCFastPorts <= 0 {
			continue
		}
		operatingSites++
		knownPorts += *s.DCFastPorts
		states[s.State]++
		if s.Network != "" && s.Network != "Non-Networked" {
			networks[s.Network] = true
			networkPorts[s.Network] += *s.DCFastPorts
		}
		if power := s.MaxDCFastPowerKW(); power != nil {
			knownPowerSites++
			if *power >= 250 {
				highPowerSites++
			}
		}
	}
	powerPct := ratio(float64(knownPowerSites)*100, float64(operatingSites))
	return map[string]any{"operating_public_dcfc_sites": operatingSites, "known_dc_fast_ports": knownPorts, "known_active_networks": len(networks), "known_power_sites": knownPowerSites, "power_data_completeness_pct": powerPct, "known_250kw_sites": highPowerSites, "state_site_counts": states, "network_dc_fast_ports": networkPorts}
}
func ratio(a, b float64) *float64 {
	if b == 0 {
		return nil
	}
	v := a / b
	return &v
}
func load(path string) (dataset, error) {
	b, e := os.ReadFile(path)
	if e != nil {
		return dataset{}, e
	}
	var d dataset
	if e = json.Unmarshal(b, &d); e != nil {
		return dataset{}, e
	}
	if d.SnapshotID == "" || len(d.Stations) == 0 {
		return dataset{}, errors.New("invalid or empty active snapshot")
	}
	return d, nil
}
func write(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
func headers(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", env("WEB_ORIGIN", "http://localhost:3000"))
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
		if r.Method == "OPTIONS" {
			w.WriteHeader(204)
			return
		}
		next.ServeHTTP(w, r)
	})
}
func env(k, d string) string {
	if s := os.Getenv(k); s != "" {
		return s
	}
	return d
}
