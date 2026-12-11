// Package auditengine contains deterministic, dependency-free corridor metrics.
package auditengine

import (
	"bytes"
	"encoding/json"
	"errors"
	"math"
	"strings"
)

const earthRadiusMiles = 3958.7613

type Point struct {
	Lon float64 `json:"lon"`
	Lat float64 `json:"lat"`
}
type Station struct {
	ID            int64          `json:"id"`
	Name          string         `json:"station_name"`
	Network       string         `json:"ev_network"`
	State         string         `json:"state"`
	City          string         `json:"city"`
	Lon           float64        `json:"longitude"`
	Lat           float64        `json:"latitude"`
	DCFastPorts   *int           `json:"ev_dc_fast_num"`
	PowerKW       *float64       `json:"power_kw,omitempty"`
	Connectors    []string       `json:"ev_connector_types"`
	ChargingUnits []ChargingUnit `json:"ev_charging_units"`
	Status        string         `json:"status_code"`
	Access        string         `json:"access_code"`
}
type ChargingUnit struct {
	Network       string                     `json:"network"`
	Connectors    map[string]ConnectorDetail `json:"connectors"`
	PortCount     int                        `json:"port_count"`
	ChargingLevel string                     `json:"charging_level"`
}
type ConnectorDetail struct {
	PowerKW   *float64 `json:"power_kw"`
	PortCount int      `json:"port_count"`
}

func (s Station) MaxDCFastPowerKW() *float64 {
	var best *float64
	for _, unit := range s.ChargingUnits {
		if unit.ChargingLevel != "dc_fast" {
			continue
		}
		for _, connector := range unit.Connectors {
			if connector.PortCount > 0 && connector.PowerKW != nil && (best == nil || *connector.PowerKW > *best) {
				value := *connector.PowerKW
				best = &value
			}
		}
	}
	return best
}

func (s *Station) UnmarshalJSON(b []byte) error {
	type alias Station
	var raw struct {
		alias
		Connectors json.RawMessage `json:"ev_connector_types"`
	}
	if err := json.Unmarshal(b, &raw); err != nil {
		return err
	}
	*s = Station(raw.alias)
	if len(raw.Connectors) == 0 || bytes.Equal(raw.Connectors, []byte("null")) {
		return nil
	}
	if raw.Connectors[0] == '"' {
		var joined string
		if err := json.Unmarshal(raw.Connectors, &joined); err != nil {
			return err
		}
		for _, v := range strings.Split(joined, ",") {
			v = strings.TrimSpace(v)
			if v != "" {
				s.Connectors = append(s.Connectors, v)
			}
		}
		return nil
	}
	return json.Unmarshal(raw.Connectors, &s.Connectors)
}

type LocatedStation struct {
	Station
	AlongMiles  float64 `json:"along_miles"`
	OffsetMiles float64 `json:"offset_miles"`
}
type Result struct {
	RouteMiles                 float64          `json:"route_miles"`
	EligibleSites              int              `json:"eligible_sites"`
	KnownPorts                 int              `json:"known_ports"`
	SitesPer100Miles           *float64         `json:"sites_per_100_miles"`
	PortsPer100Miles           *float64         `json:"ports_per_100_miles"`
	LongestGapMiles            float64          `json:"longest_gap_miles"`
	MedianGapMiles             *float64         `json:"median_gap_miles"`
	GapThresholdMiles          float64          `json:"gap_threshold_miles"`
	GapViolations              int              `json:"gap_violations"`
	CoveragePct                *float64         `json:"corridor_pct_with_acceptable_gaps"`
	Stations                   []LocatedStation `json:"stations"`
	ExcludedMissingCoordinates int              `json:"excluded_missing_coordinates"`
	ExcludedNotOperating       int              `json:"excluded_not_operating"`
	ExcludedNotPublic          int              `json:"excluded_not_public"`
	ExcludedUnknownAccess      int              `json:"excluded_unknown_access"`
	ExcludedUnknownDCFast      int              `json:"excluded_unknown_dc_fast_count"`
	ExcludedNoDCFast           int              `json:"excluded_no_dc_fast_ports"`
	EvidenceWarning            string           `json:"evidence_warning"`
}

// Audit projects each station onto the nearest route segment and includes both endpoint gaps.
func Audit(route []Point, stations []Station, bufferMiles float64, maxGapMiles float64) (Result, error) {
	if len(route) < 2 {
		return Result{}, errors.New("route needs at least two coordinates")
	}
	if bufferMiles < 0 || maxGapMiles < 0 {
		return Result{}, errors.New("distance thresholds cannot be negative")
	}
	for _, p := range route {
		if !valid(p.Lon, p.Lat) {
			return Result{}, errors.New("route contains invalid longitude or latitude")
		}
	}
	lengths := make([]float64, len(route)-1)
	total := 0.0
	for i := range lengths {
		lengths[i] = distance(route[i], route[i+1])
		total += lengths[i]
	}
	if total == 0 {
		return Result{}, errors.New("route length must be greater than zero")
	}
	res := Result{RouteMiles: total, GapThresholdMiles: maxGapMiles, EvidenceWarning: "Eligible sites require AFDC status E, public access, and a known positive DC fast port count. Inventory does not establish real-time availability or station-level reliability."}
	seen := map[int64]bool{}
	for _, s := range stations {
		if s.ID != 0 && seen[s.ID] {
			continue
		}
		if s.ID != 0 {
			seen[s.ID] = true
		}
		if !valid(s.Lon, s.Lat) {
			res.ExcludedMissingCoordinates++
			continue
		}
		along, off := project(route, lengths, s.Lon, s.Lat)
		if off > bufferMiles {
			continue
		}
		if s.Status != "E" {
			res.ExcludedNotOperating++
			continue
		}
		if s.Access == "" {
			res.ExcludedUnknownAccess++
			continue
		}
		if s.Access != "public" {
			res.ExcludedNotPublic++
			continue
		}
		if s.DCFastPorts == nil {
			res.ExcludedUnknownDCFast++
			continue
		}
		if *s.DCFastPorts <= 0 {
			res.ExcludedNoDCFast++
			continue
		}
		res.Stations = append(res.Stations, LocatedStation{Station: s, AlongMiles: along, OffsetMiles: off})
	}
	sortStations(res.Stations)
	res.EligibleSites = len(res.Stations)
	points := []float64{0}
	for _, s := range res.Stations {
		points = append(points, s.AlongMiles)
		res.KnownPorts += *s.DCFastPorts
	}
	points = append(points, total)
	gaps := make([]float64, 0, len(points)-1)
	acceptableMiles := 0.0
	for i := 1; i < len(points); i++ {
		g := points[i] - points[i-1]
		if g < 0 {
			g = 0
		}
		gaps = append(gaps, g)
		if g > res.LongestGapMiles {
			res.LongestGapMiles = g
		}
		if g > maxGapMiles {
			res.GapViolations++
		} else {
			acceptableMiles += g
		}
	}
	res.SitesPer100Miles = ratio(float64(res.EligibleSites)*100, total)
	res.PortsPer100Miles = ratio(float64(res.KnownPorts)*100, total)
	if len(gaps) > 0 {
		res.MedianGapMiles = median(gaps)
		acceptable := acceptableMiles / total * 100
		res.CoveragePct = &acceptable
	}
	return res, nil
}

func valid(lon, lat float64) bool {
	return !math.IsNaN(lon) && !math.IsNaN(lat) && !math.IsInf(lon, 0) && !math.IsInf(lat, 0) && lon >= -180 && lon <= 180 && lat >= -90 && lat <= 90
}
func rad(x float64) float64 { return x * math.Pi / 180 }
func distance(a, b Point) float64 {
	dlat := rad(b.Lat - a.Lat)
	dlon := rad(b.Lon - a.Lon)
	x := math.Sin(dlat/2)*math.Sin(dlat/2) + math.Cos(rad(a.Lat))*math.Cos(rad(b.Lat))*math.Sin(dlon/2)*math.Sin(dlon/2)
	return 2 * earthRadiusMiles * math.Asin(math.Sqrt(math.Min(1, x)))
}
func project(route []Point, lengths []float64, lon, lat float64) (float64, float64) {
	best := math.Inf(1)
	bestAlong := 0.0
	cum := 0.0
	lat0 := rad(lat)
	for i := 0; i < len(route)-1; i++ {
		a, b := route[i], route[i+1]
		sx := rad(a.Lon-lon) * math.Cos(lat0) * earthRadiusMiles
		sy := rad(a.Lat-lat) * earthRadiusMiles
		ex := rad(b.Lon-lon) * math.Cos(lat0) * earthRadiusMiles
		ey := rad(b.Lat-lat) * earthRadiusMiles
		dx, dy := ex-sx, ey-sy
		den := dx*dx + dy*dy
		t := 0.0
		if den > 0 {
			t = -(sx*dx + sy*dy) / den
		}
		if t < 0 {
			t = 0
		}
		if t > 1 {
			t = 1
		}
		off := math.Hypot(sx+t*dx, sy+t*dy)
		if off < best {
			best = off
			bestAlong = cum + t*lengths[i]
		}
		cum += lengths[i]
	}
	return bestAlong, best
}
func sortStations(s []LocatedStation) {
	for i := 1; i < len(s); i++ {
		for j := i; j > 0 && s[j].AlongMiles < s[j-1].AlongMiles; j-- {
			s[j], s[j-1] = s[j-1], s[j]
		}
	}
}
func ratio(a, b float64) *float64 {
	if b == 0 {
		return nil
	}
	v := a / b
	return &v
}
func median(xs []float64) *float64 {
	for i := 1; i < len(xs); i++ {
		for j := i; j > 0 && xs[j] < xs[j-1]; j-- {
			xs[j], xs[j-1] = xs[j-1], xs[j]
		}
	}
	n := len(xs)
	v := xs[n/2]
	if n%2 == 0 {
		v = (xs[n/2-1] + xs[n/2]) / 2
	}
	return &v
}
