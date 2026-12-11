"use client";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpRight,
  Database,
  FileUp,
  MapPin,
  Route,
  ShieldCheck,
  Waypoints,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

type Audit = {
  mode?: string;
  snapshot_id: string;
  parameters?: { buffer_miles: number; max_gap_miles: number };
  rule_version?: string;
  result: {
    route_miles: number;
    eligible_sites: number;
    known_ports: number;
    sites_per_100_miles: number | null;
    ports_per_100_miles: number | null;
    longest_gap_miles: number;
    median_gap_miles: number | null;
    gap_violations: number;
    gap_threshold_miles: number;
    corridor_pct_with_acceptable_gaps: number | null;
    excluded_missing_coordinates: number;
    excluded_not_operating: number;
    excluded_not_public: number;
    excluded_unknown_access: number;
    excluded_unknown_dc_fast_count: number;
    excluded_no_dc_fast_ports: number;
    evidence_warning: string;
    stations: {
      id: number;
      latitude: number;
      longitude: number;
      station_name: string;
      along_miles: number;
      offset_miles: number;
      ev_dc_fast_num: number | null;
      ev_network: string;
    }[];
  };
};
const api =
  process.env.NEXT_PUBLIC_CHARGEATLAS_API_URL || "http://localhost:8080";
export default function Corridor() {
  const [geo, setGeo] = useState("");
  const [buffer, setBuffer] = useState("5");
  const [gap, setGap] = useState("50");
  const [audit, setAudit] = useState<Audit | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function loadFile(file?: File) {
    if (!file) return;
    try {
      setGeo(await file.text());
      setError("");
    } catch {
      setError("Could not read that file.");
    }
  }
  async function run() {
    setError("");
    setAudit(null);
    let coordinates: unknown;
    try {
      const input = JSON.parse(geo);
      coordinates =
        input.type === "Feature"
          ? input.geometry?.coordinates
          : input.type === "LineString"
            ? input.coordinates
            : input.type === "FeatureCollection"
              ? input.features?.find(
                  (f: { geometry?: { type: string } }) =>
                    f.geometry?.type === "LineString",
                )?.geometry?.coordinates
              : null;
      if (!Array.isArray(coordinates) || coordinates.length < 2)
        throw new Error(
          "Upload or paste a GeoJSON LineString with at least two coordinates.",
        );
      if (coordinates.length > 500)
        throw new Error(
          "Routes are limited to 500 vertices in this local spatial screening mode.",
        );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Invalid GeoJSON");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(`${api}/api/v1/audits/corridor`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          route: coordinates.map((c: number[]) => ({ lon: c[0], lat: c[1] })),
          buffer_miles: Number(buffer),
          max_gap_miles: Number(gap),
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Audit request failed");
      setAudit(body);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not reach the local API. Start it with make dev.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="shell">
      <aside className="sidebar">
        <Link className="brand" href="/">
          <span className="brand-mark">⚡</span>
          <span>
            chargeatlas<small>INFRASTRUCTURE INTELLIGENCE</small>
          </span>
        </Link>
        <Link className="nav-item" href="/">
          <ArrowLeft size={16} /> Overview
        </Link>
        <div className="side-bottom">
          <div className="data-card">
            <b>
              <span className="data-dot" /> Evidence first
            </b>
            <p>
              Audits use the active source snapshot and report omitted records.
            </p>
          </div>
        </div>
      </aside>
      <section className="main-area">
        <header className="topbar">
          <div className="crumb">
            <Link href="/">Intelligence</Link>
            <span>›</span>
            <b>Corridor auditor</b>
          </div>
          <a className="help" href="/data-sources">
            Data source methodology
          </a>
        </header>
        <div className="page-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <span className="pulse" /> DETERMINISTIC AUDIT{" "}
                <span className="sep">/</span> GEOSPATIAL
              </div>
              <h1>Corridor auditor</h1>
              <p>Measure nearby AFDC inventory along a route you provide.</p>
            </div>
          </div>
          <div className="notice">
            <div className="notice-icon">
              <ShieldCheck size={17} />
            </div>
            <div>
              <b>Inventory analysis, not road-access routing</b>
              <p>
                Station offsets use straight-line distance to your route
                geometry. They do not represent road detours or prove site
                availability.
              </p>
            </div>
          </div>
          <div className="audit-layout">
            <section className="panel audit-input">
              <div className="panel-head">
                <div>
                  <h2>Audit scope</h2>
                  <p>Provide an authoritative route geometry</p>
                </div>
                <Route size={18} />
              </div>
              <label className="field-label">
                Corridor geometry <span>GeoJSON · LineString</span>
              </label>
              <div className="upload-box">
                <FileUp size={20} />
                <b>Choose a GeoJSON file</b>
                <small>or choose a file from your device</small>
                <input
                  type="file"
                  accept=".geojson,.json,application/geo+json,application/json"
                  onChange={(e) => loadFile(e.target.files?.[0])}
                  aria-label="Upload corridor GeoJSON"
                />
              </div>
              <label className="field-label" htmlFor="route">
                Or paste GeoJSON
              </label>
              <textarea
                id="route"
                value={geo}
                onChange={(e) => setGeo(e.target.value)}
                placeholder={
                  '{"type":"LineString","coordinates":[[-77.0,38.0],[-76.0,37.0]]}'
                }
                rows={7}
              />
              <div className="field-row">
                <label className="field-label" htmlFor="buffer">
                  Route buffer <span>miles</span>
                </label>
                <input
                  id="buffer"
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={buffer}
                  onChange={(e) => setBuffer(e.target.value)}
                />
                <label className="field-label" htmlFor="gap">
                  Gap threshold <span>miles</span>
                </label>
                <input
                  id="gap"
                  type="number"
                  min="0"
                  max="500"
                  step="1"
                  value={gap}
                  onChange={(e) => setGap(e.target.value)}
                />
              </div>
              {error && (
                <div role="alert" className="error-box">
                  {error}
                </div>
              )}
              <button
                className="button primary run-button"
                onClick={run}
                disabled={busy}
              >
                {busy ? (
                  "Calculating…"
                ) : (
                  <>
                    <Waypoints size={16} /> Run corridor audit
                  </>
                )}
              </button>
            </section>
            <section className="panel audit-results">
              <div className="panel-head">
                <div>
                  <h2>Audit results</h2>
                  <p>Metrics are generated from your active snapshot</p>
                </div>
                <Database size={17} />
              </div>
              {!audit ? (
                <div className="audit-empty">
                  <span>
                    <MapPin size={21} />
                  </span>
                  <b>Ready when you are</b>
                  <p>
                    Upload a corridor and run an audit to see route coverage,
                    station offsets and charging gaps.
                  </p>
                  <small>
                    No station inventory is bundled with this application.
                  </small>
                </div>
              ) : (
                <>
                  <div className="snapshot-line">
                    {audit.mode === "fixture"
                      ? "Synthetic fixture"
                      : "Snapshot"}{" "}
                    <code>{audit.snapshot_id.slice(0, 12)}</code>
                    <span>Rule corridor-v1</span>
                    <button
                      className="button secondary"
                      onClick={() => downloadAuditJSON(audit)}
                    >
                      <ArrowDownToLine size={13} /> JSON
                    </button>
                    <button
                      className="button secondary"
                      onClick={() => downloadAuditCSV(audit)}
                    >
                      <ArrowDownToLine size={13} /> CSV
                    </button>
                  </div>
                  {audit.mode === "fixture" && (
                    <div className="method-note">
                      Synthetic fixture results · fabricated records for testing
                      only. Do not cite them as observed infrastructure.
                    </div>
                  )}
                  <div className="result-metrics">
                    {[
                      [
                        "Route length",
                        `${audit.result.route_miles.toFixed(1)} mi`,
                      ],
                      ["Eligible sites", audit.result.eligible_sites],
                      ["Known DCFC ports", audit.result.known_ports],
                      [
                        "Longest gap",
                        `${audit.result.longest_gap_miles.toFixed(1)} mi`,
                      ],
                      ["Sites / 100 mi", fmt(audit.result.sites_per_100_miles)],
                      ["Ports / 100 mi", fmt(audit.result.ports_per_100_miles)],
                      [
                        "Median gap",
                        `${(audit.result.median_gap_miles ?? 0).toFixed(1)} mi`,
                      ],
                      ["Gap threshold violations", audit.result.gap_violations],
                      [
                        "Acceptable-gap distance",
                        `${fmt(audit.result.corridor_pct_with_acceptable_gaps)}%`,
                      ],
                      [
                        "Excluded without coordinates",
                        audit.result.excluded_missing_coordinates,
                      ],
                      [
                        "Non-operating records",
                        audit.result.excluded_not_operating,
                      ],
                      ["Non-public records", audit.result.excluded_not_public],
                      [
                        "Unknown public access",
                        audit.result.excluded_unknown_access,
                      ],
                      [
                        "Unknown DCFC counts",
                        audit.result.excluded_unknown_dc_fast_count,
                      ],
                      ["No DCFC ports", audit.result.excluded_no_dc_fast_ports],
                    ].map(([k, v]) => (
                      <div key={k}>
                        <small>{k}</small>
                        <b>{v}</b>
                      </div>
                    ))}
                  </div>
                  <div className="station-results">
                    <h3>
                      Eligible operating public DCFC sites{" "}
                      <span>{audit.result.stations.length}</span>
                    </h3>
                    {audit.result.stations.map((s, i) => (
                      <div key={`${s.station_name}-${i}`}>
                        <b>{s.station_name || "Unnamed AFDC station"}</b>
                        <small>
                          {s.ev_network || "Network not reported"} ·{" "}
                          {s.along_miles.toFixed(1)} mi along ·{" "}
                          {s.offset_miles.toFixed(1)} mi from route
                        </small>
                        <strong>{s.ev_dc_fast_num} ports</strong>
                      </div>
                    ))}
                  </div>
                  <div className="method-note">
                    {audit.result.evidence_warning} Gap compliance is the
                    fraction of route miles in adjacent-site intervals no longer
                    than {audit.result.gap_threshold_miles} mi; this is not
                    driving or charging reach.{" "}
                    {audit.result.excluded_missing_coordinates} records without
                    valid coordinates are snapshot-wide because they cannot be
                    projected; other exclusion counts are limited to the
                    configured route buffer.
                  </div>
                </>
              )}
            </section>
          </div>
          <footer>
            <span>
              AFDC inventory describes recorded station status, not live charger
              availability.
            </span>
            <a
              href="https://developer.nlr.gov/docs/transportation/alt-fuel-stations-v1/"
              target="_blank"
              rel="noreferrer"
            >
              Source field definitions <ArrowUpRight size={12} />
            </a>
          </footer>
        </div>
      </section>
    </main>
  );
}
function fmt(v: number | null) {
  return v === null ? "—" : v.toFixed(2);
}
function downloadFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}
function downloadAuditJSON(audit: Audit) {
  downloadFile(
    `chargeatlas-corridor-${audit.snapshot_id}.json`,
    JSON.stringify(audit, null, 2),
    "application/json",
  );
}
function downloadAuditCSV(audit: Audit) {
  const fields = [
    "record_type",
    "snapshot_id",
    "rule_version",
    "route_miles",
    "buffer_miles",
    "gap_threshold_miles",
    "eligible_sites",
    "known_ports",
    "longest_gap_miles",
    "gap_violations",
    "station_id",
    "station_name",
    "network",
    "latitude",
    "longitude",
    "along_miles",
    "offset_miles",
    "dc_fast_ports",
  ];
  const rows: (string | number | null)[][] = [
    [
      "summary",
      audit.snapshot_id,
      audit.rule_version || "corridor-v1",
      audit.result.route_miles,
      audit.parameters?.buffer_miles ?? "",
      audit.result.gap_threshold_miles,
      audit.result.eligible_sites,
      audit.result.known_ports,
      audit.result.longest_gap_miles,
      audit.result.gap_violations,
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
    ],
    ...audit.result.stations.map((station) => [
      "station",
      audit.snapshot_id,
      audit.rule_version || "corridor-v1",
      audit.result.route_miles,
      audit.parameters?.buffer_miles ?? "",
      audit.result.gap_threshold_miles,
      audit.result.eligible_sites,
      audit.result.known_ports,
      audit.result.longest_gap_miles,
      audit.result.gap_violations,
      station.id,
      station.station_name,
      station.ev_network,
      station.latitude,
      station.longitude,
      station.along_miles,
      station.offset_miles,
      station.ev_dc_fast_num,
    ]),
  ];
  const escape = (value: string | number | null) => {
    let text = String(value ?? "");
    if (typeof value === "string" && /^[\s]*[=+\-@]/.test(text))
      text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  downloadFile(
    `chargeatlas-corridor-${audit.snapshot_id}.csv`,
    [fields, ...rows].map((row) => row.map(escape).join(",")).join("\r\n"),
    "text/csv;charset=utf-8",
  );
}
