package main

import (
	"encoding/json"
	"testing"

	engine "github.com/ranajahanzaib/ev-charging-infra-intel/packages/audit-engine"
)

func TestSummarySeparatesOperatingInventoryAndConnectorPowerEvidence(t *testing.T) {
	var public engine.Station
	err := json.Unmarshal([]byte(`{"id":1,"station_name":"Public fast charger","state":"VA","status_code":"E","access_code":"public","ev_network":"Network A","ev_dc_fast_num":4,"ev_charging_units":[{"charging_level":"dc_fast","connectors":{"J1772COMBO":{"power_kw":350,"port_count":4}}}]}`), &public)
	if err != nil {
		t.Fatal(err)
	}
	var planned, private, unknown engine.Station
	_ = json.Unmarshal([]byte(`{"id":2,"state":"VA","status_code":"P","access_code":"public","ev_network":"Network B","ev_dc_fast_num":8}`), &planned)
	_ = json.Unmarshal([]byte(`{"id":3,"state":"VA","status_code":"E","access_code":"private","ev_network":"Network B","ev_dc_fast_num":8}`), &private)
	_ = json.Unmarshal([]byte(`{"id":4,"state":"CA","status_code":"E","access_code":"public","ev_dc_fast_num":null}`), &unknown)
	metrics := summarize(dataset{Stations: []engine.Station{public, planned, private, unknown}})
	if metrics["operating_public_dcfc_sites"] != 1 || metrics["known_dc_fast_ports"] != 4 || metrics["known_active_networks"] != 1 || metrics["known_power_sites"] != 1 || metrics["known_250kw_sites"] != 1 {
		t.Fatalf("source metrics counted ineligible or unknown records: %#v", metrics)
	}
	powerPct, ok := metrics["power_data_completeness_pct"].(*float64)
	if !ok || powerPct == nil || *powerPct != 100 {
		t.Fatalf("incorrect power completeness: %#v", metrics["power_data_completeness_pct"])
	}
}

func TestSnapshotModeLabelsSyntheticSourceAsFixture(t *testing.T) {
	if got := snapshotMode(dataset{Source: "Synthetic test fixture — fabricated"}); got != "fixture" {
		t.Fatalf("fixture source mode = %q", got)
	}
	if got := snapshotMode(dataset{Source: "U.S. DOE Alternative Fuels Data Center API"}); got != "authoritative" {
		t.Fatalf("AFDC source mode = %q", got)
	}
}

func TestSiteAssessmentUsesOnlyEligibleNearbyInventoryAndPreservesUnknownPower(t *testing.T) {
	var eligible, planned, unknown engine.Station
	_ = json.Unmarshal([]byte(`{"id":10,"station_name":"Eligible","status_code":"E","access_code":"public","ev_network":"Network A","latitude":38.9,"longitude":-77,"ev_dc_fast_num":4,"ev_connector_types":["J1772COMBO"],"ev_charging_units":[{"charging_level":"dc_fast","connectors":{"CCS":{"power_kw":350,"port_count":4}}}]}`), &eligible)
	_ = json.Unmarshal([]byte(`{"id":11,"station_name":"Planned","status_code":"P","access_code":"public","latitude":38.9,"longitude":-77,"ev_dc_fast_num":8}`), &planned)
	_ = json.Unmarshal([]byte(`{"id":12,"station_name":"Unknown power","status_code":"E","access_code":"public","latitude":38.9,"longitude":-77.01,"ev_dc_fast_num":2}`), &unknown)
	result := assessSite(siteRequest{Name: "Candidate", Lon: -77, Lat: 38.9, RadiusMiles: 5}, []engine.Station{eligible, planned, unknown})
	if result["nearby_sites"] != 2 || result["dc_fast_ports"] != 6 || result["known_250kw_sites"] != 1 || result["unknown_power_sites"] != 1 || result["excluded_records_in_radius"] != 1 {
		t.Fatalf("site assessment did not preserve eligibility and unknown power: %#v", result)
	}
	if result["assessment"] != "insufficient_power_evidence" || len(result["recommendations"].([]map[string]any)) == 0 {
		t.Fatalf("assessment should surface unknown power and deterministic next steps: %#v", result)
	}
	firstRecommendation := result["recommendations"].([]map[string]any)[0]
	if firstRecommendation["rule_version"] != "v1" || len(firstRecommendation["evidence_station_ids"].([]int64)) != 2 {
		t.Fatalf("recommendation lacks versioned inventory evidence: %#v", firstRecommendation)
	}
	nearest := result["nearest_competitor"].(map[string]any)
	if nearest["miles"].(float64) != 0 {
		t.Fatalf("expected colocated nearest record, got %#v", nearest)
	}
}

func TestSiteAssessmentDoesNotCallUnknownPowerAHighPowerGap(t *testing.T) {
	var unknown engine.Station
	_ = json.Unmarshal([]byte(`{"id":1,"station_name":"Unknown","status_code":"E","access_code":"public","latitude":38.9,"longitude":-77,"ev_dc_fast_num":2}`), &unknown)
	result := assessSite(siteRequest{Lon: -77, Lat: 38.9, RadiusMiles: 5}, []engine.Station{unknown})
	if result["assessment"] != "insufficient_power_evidence" {
		t.Fatalf("unknown rating must remain unknown: %#v", result)
	}
}

func TestSiteAssessmentEmptyRadiusReportsCoverageOpportunity(t *testing.T) {
	result := assessSite(siteRequest{Name: "Remote", Lon: -77, Lat: 38.9, RadiusMiles: 5}, nil)
	if result["assessment"] != "coverage_opportunity" || result["nearest_competitor"] != nil {
		t.Fatalf("unexpected empty-radius assessment: %#v", result)
	}
}
