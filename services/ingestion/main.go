// Command ingestion downloads a complete AFDC station inventory into an immutable snapshot.
package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"
)

type response struct {
	TotalResults int               `json:"total_results"`
	FuelStations []json.RawMessage `json:"fuel_stations"`
}
type snapshot struct {
	SnapshotID   string            `json:"snapshot_id"`
	Source       string            `json:"source"`
	RetrievedAt  string            `json:"retrieved_at"`
	TotalResults int               `json:"total_results"`
	FuelStations []json.RawMessage `json:"fuel_stations"`
}

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, "ingest:", err)
		os.Exit(1)
	}
}
func run() error {
	key := os.Getenv("AFDC_API_KEY")
	if key == "" {
		return errors.New("AFDC_API_KEY is required; no fixture data will be substituted")
	}
	base := os.Getenv("AFDC_API_URL")
	if base == "" {
		base = "https://developer.nlr.gov/api/alt-fuel-stations/v1.json"
	}
	endpoint, err := afdcEndpoint(base)
	if err != nil {
		return err
	}
	client := &http.Client{Timeout: 10 * time.Minute, CheckRedirect: func(_ *http.Request, _ []*http.Request) error { return http.ErrUseLastResponse }}
	records := make([]json.RawMessage, 0, 10000)
	// The all-stations reference supports limit=all and does not document offset pagination.
	// Requesting page offsets here would silently repeat the first page and corrupt a snapshot.
	req, err := http.NewRequest("GET", endpoint, nil)
	if err != nil {
		return err
	}
	req.Header.Set("X-Api-Key", key)
	req.Header.Set("Accept", "application/json")
	var resp *http.Response
	for attempt := 0; attempt < 5; attempt++ {
		resp, err = client.Do(req)
		if err == nil && resp.StatusCode < 500 && resp.StatusCode != 429 {
			break
		}
		if resp != nil {
			resp.Body.Close()
		}
		time.Sleep(time.Duration(1<<attempt) * time.Second)
	}
	if err != nil {
		return err
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		resp.Body.Close()
		return fmt.Errorf("AFDC returned %s", resp.Status)
	}
	var page response
	err = json.NewDecoder(io.LimitReader(resp.Body, 2<<30)).Decode(&page)
	resp.Body.Close()
	if err != nil {
		return err
	}
	total := page.TotalResults
	records = append(records, page.FuelStations...)
	if total > 0 && len(records) != total {
		return fmt.Errorf("incomplete AFDC response: received %d of %d station records; active snapshot was not changed", len(records), total)
	}
	if len(records) == 0 {
		return errors.New("AFDC returned no records; active snapshot was not changed")
	}
	content, err := json.Marshal(records)
	if err != nil {
		return err
	}
	sum := sha256.Sum256(content)
	id := hex.EncodeToString(sum[:])
	s := snapshot{SnapshotID: id, Source: "U.S. DOE Alternative Fuels Data Center API", RetrievedAt: time.Now().UTC().Format(time.RFC3339), TotalResults: total, FuelStations: records}
	out, err := json.MarshalIndent(s, "", "  ")
	if err != nil {
		return err
	}
	root := os.Getenv("CHARGEATLAS_SNAPSHOT_DIR")
	if root == "" {
		root = "data/snapshots"
	}
	if err = os.MkdirAll(root, 0750); err != nil {
		return err
	}
	immutable := filepath.Join(root, id+".json")
	if err = os.WriteFile(immutable, out, 0640); err != nil {
		return err
	}
	current := os.Getenv("CHARGEATLAS_DATA_FILE")
	if current == "" {
		current = "data/current/stations.json"
	}
	if err = os.MkdirAll(filepath.Dir(current), 0750); err != nil {
		return err
	}
	tmp := current + ".tmp"
	if err = os.WriteFile(tmp, out, 0640); err != nil {
		return err
	}
	if err = os.Rename(tmp, current); err != nil {
		return err
	}
	fmt.Printf("Activated snapshot %s (%d station records; API total_results=%d)\n", id, len(records), total)
	return nil
}

func afdcEndpoint(raw string) (string, error) {
	u, err := url.Parse(raw)
	if err != nil || !strings.EqualFold(u.Scheme, "https") || !strings.EqualFold(u.Hostname(), "developer.nlr.gov") || u.Port() != "" || u.User != nil || u.RawQuery != "" || u.Fragment != "" {
		return "", errors.New("AFDC_API_URL must be an HTTPS endpoint on developer.nlr.gov without credentials, query parameters, or a fragment")
	}
	q := u.Query()
	q.Set("fuel_type", "ELEC")
	q.Set("country", "US")
	q.Set("limit", "all")
	u.RawQuery = q.Encode()
	return u.String(), nil
}
