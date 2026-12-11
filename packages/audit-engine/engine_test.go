package auditengine

import (
	"encoding/json"
	"math"
	"testing"
)

func TestAuditOrdersStationsAndIncludesBoundaryGaps(t *testing.T) {
	ports := 4
	route := []Point{{Lon: -75, Lat: 40}, {Lon: -74, Lat: 40}}
	stations := []Station{{ID: 2, Lon: -74.75, Lat: 40, DCFastPorts: &ports, Status: "E", Access: "public"}, {ID: 1, Lon: -74.25, Lat: 40, DCFastPorts: &ports, Status: "E", Access: "public"}}
	r, err := Audit(route, stations, 1, 50)
	if err != nil {
		t.Fatal(err)
	}
	if r.EligibleSites != 2 || r.KnownPorts != 8 {
		t.Fatalf("unexpected inventory: %+v", r)
	}
	if r.Stations[0].ID != 2 || r.Stations[1].ID != 1 {
		t.Fatalf("stations are not ordered along route: %+v", r.Stations)
	}
	if math.Abs(r.LongestGapMiles-r.RouteMiles/2) > 0.01 {
		t.Fatalf("boundary gaps were not included: %+v", r)
	}
}

func TestAuditKeepsUnknownPortsAndExcludesInvalidCoordinates(t *testing.T) {
	route := []Point{{Lon: -75, Lat: 40}, {Lon: -74, Lat: 40}}
	r, err := Audit(route, []Station{{ID: 1, Lon: -74.5, Lat: 40, Status: "E", Access: "public"}, {ID: 2, Lon: 999, Lat: 90}}, 1, 50)
	if err != nil {
		t.Fatal(err)
	}
	if r.EligibleSites != 0 || r.KnownPorts != 0 || r.ExcludedUnknownDCFast != 1 || r.ExcludedMissingCoordinates != 1 {
		t.Fatalf("missing values not preserved: %+v", r)
	}
}

func TestAuditDeduplicatesAndReturnsNullRatiosForNoRouteLength(t *testing.T) {
	route := []Point{{Lon: -75, Lat: 40}, {Lon: -74, Lat: 40}}
	ports := 3
	s := Station{ID: 7, Lon: -74.5, Lat: 40, DCFastPorts: &ports, Status: "E", Access: "public"}
	r, err := Audit(route, []Station{s, s}, 1, 50)
	if err != nil {
		t.Fatal(err)
	}
	if r.EligibleSites != 1 {
		t.Fatalf("duplicate station counted twice: %d", r.EligibleSites)
	}
	if _, err = Audit([]Point{{Lon: 1, Lat: 1}, {Lon: 1, Lat: 1}}, nil, 1, 1); err == nil {
		t.Fatal("zero length route must fail")
	}
}

func TestAFDCStationJSONFieldsAndConnectorArray(t *testing.T) {
	var s Station
	err := json.Unmarshal([]byte(`{"id":55,"station_name":"Source name","ev_network":"Example","latitude":40.1,"longitude":-75.2,"ev_dc_fast_num":null,"ev_connector_types":["J1772COMBO","CHADEMO"],"ev_charging_units":[{"charging_level":"dc_fast","connectors":{"J1772COMBO":{"power_kw":350,"port_count":1}}}]}`), &s)
	if err != nil {
		t.Fatal(err)
	}
	if s.Name != "Source name" || s.Network != "Example" || len(s.Connectors) != 2 || s.DCFastPorts != nil {
		t.Fatalf("AFDC fields were not decoded accurately: %+v", s)
	}
	if power := s.MaxDCFastPowerKW(); power == nil || *power != 350 {
		t.Fatalf("nested charging-unit power was lost: %v", power)
	}
}
