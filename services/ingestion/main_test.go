package main

import (
	"strings"
	"testing"
)

func TestAFDCEndpointAddsCompleteInventoryFilters(t *testing.T) {
	got, err := afdcEndpoint("https://developer.nlr.gov/api/alt-fuel-stations/v1.json")
	if err != nil {
		t.Fatal(err)
	}
	for _, value := range []string{"fuel_type=ELEC", "country=US", "limit=all"} {
		if !strings.Contains(got, value) {
			t.Fatalf("endpoint %q does not include %q", got, value)
		}
	}
}

func TestAFDCEndpointRejectsUntrustedDestinationsAndEmbeddedCredentials(t *testing.T) {
	for _, value := range []string{
		"http://developer.nlr.gov/api/alt-fuel-stations/v1.json",
		"https://developer.nlr.gov.evil.example/api/alt-fuel-stations/v1.json",
		"https://example-user:local-example@developer.nlr.gov/api/alt-fuel-stations/v1.json",
		"https://developer.nlr.gov/api/alt-fuel-stations/v1.json?test=1",
		"https://developer.nlr.gov:8443/api/alt-fuel-stations/v1.json",
	} {
		if _, err := afdcEndpoint(value); err == nil {
			t.Errorf("accepted untrusted or credential-bearing endpoint %q", value)
		}
	}
}
