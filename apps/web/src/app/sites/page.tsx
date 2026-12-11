"use client";
import { ArrowLeft, MapPin, Search, Waypoints } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

const api =
  process.env.NEXT_PUBLIC_CHARGEATLAS_API_URL || "http://localhost:8080";
type Candidate = {
  id?: string;
  name: string;
  longitude: number;
  latitude: number;
  radius_miles: number;
};
type Assessment = {
  candidate_id?: string;
  name: string;
  nearby_sites: number;
  dc_fast_ports: number;
  known_250kw_sites: number;
  unknown_power_sites: number;
  networks: number;
  nearest_competitor: { miles: number; station: string } | null;
  excluded_records_in_radius: number;
  assessment: string;
  limitations: string[];
  recommendations: {
    rule_id: string;
    action: string;
    explanation: string;
    priority: string;
  }[];
  stations: {
    name: string;
    network: string;
    distance_miles: number;
    dc_fast_ports: number;
    max_dc_fast_connector_kw: number | null;
  }[];
};

export default function Sites() {
  const [text, setText] = useState("");
  const [radius, setRadius] = useState("20");
  const [result, setResult] = useState<Assessment[] | null>(null);
  const [mode, setMode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  function parse(): Candidate[] {
    return text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, i) => {
        const fields = line.split(",").map((s) => s.trim());
        if (fields.length !== 3 || fields.slice(1).some((v) => v === ""))
          throw new Error(
            `Row ${i + 1} must contain name, longitude, and latitude.`,
          );
        const [name, lon, lat] = fields;
        return {
          id: `candidate-${i + 1}`,
          name: name || `Candidate ${i + 1}`,
          longitude: Number(lon),
          latitude: Number(lat),
          radius_miles: Number(radius),
        };
      });
  }
  async function run() {
    setError("");
    setResult(null);
    let candidates: Candidate[];
    try {
      candidates = parse();
      if (
        !candidates.length ||
        candidates.some(
          (c) => !Number.isFinite(c.longitude) || !Number.isFinite(c.latitude),
        )
      )
        throw new Error("Enter one or more rows as name,longitude,latitude.");
      if (Number(radius) <= 0 || Number(radius) > 100)
        throw new Error("Radius must be between 0 and 100 miles.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Invalid candidate rows");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(
        `${api}/api/v1/audits/${candidates.length === 1 ? "site" : "compare"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            candidates.length === 1 ? candidates[0] : { candidates },
          ),
        },
      );
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Audit request failed");
      setMode(body.mode || "");
      setResult(candidates.length === 1 ? [body.result] : body.results);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not reach the API. Start it with make dev.",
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
        <Link className="nav-item" href="/corridor">
          <Waypoints size={16} /> Corridor auditor
        </Link>
        <Link className="nav-item selected" href="/sites">
          <MapPin size={16} /> Site assessment
        </Link>
        <Link className="nav-item" href="/stations">
          <Search size={16} /> Station explorer
        </Link>
        <Link className="nav-item" href="/data-quality">
          Data quality
        </Link>
      </aside>
      <section className="main-area">
        <header className="topbar">
          <div className="crumb">
            <Link href="/">Intelligence</Link>
            <span>›</span>
            <b>Site assessment</b>
          </div>
        </header>
        <div className="page-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">DETERMINISTIC INVENTORY REVIEW</div>
              <h1>Proposed-site assessment</h1>
              <p>
                Compare nearby recorded DC fast-charge inventory around
                candidate coordinates.
              </p>
            </div>
          </div>
          <div className="notice">
            <div className="notice-icon">
              <MapPin size={17} />
            </div>
            <div>
              <b>Inventory context only</b>
              <p>
                Assessment does not estimate demand, profitability, road access,
                or commercial feasibility. Reliability evidence is not included.
              </p>
            </div>
          </div>
          <div className="source-grid">
            <section className="panel audit-input">
              <div className="panel-head">
                <div>
                  <h2>Candidate coordinates</h2>
                  <p>One candidate for assessment, multiple for comparison</p>
                </div>
              </div>
              <label className="field-label" htmlFor="candidates">
                One row per candidate: name, longitude, latitude
              </label>
              <textarea
                id="candidates"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={
                  "North site, -77.04, 38.91\nSouth site, -77.03, 38.80"
                }
                rows={8}
              />
              <label className="field-label" htmlFor="radius">
                Search radius <span>miles · maximum 100</span>
              </label>
              <input
                id="radius"
                type="number"
                min="1"
                max="100"
                value={radius}
                onChange={(e) => setRadius(e.target.value)}
                style={{ margin: "0 14px", width: 100 }}
              />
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
                {busy ? "Assessing…" : "Assess inventory"}
              </button>
            </section>
            <section className="panel audit-results">
              <div className="panel-head">
                <div>
                  <h2>Assessment results</h2>
                  <p>Same active AFDC snapshot and radius for each candidate</p>
                </div>
              </div>
              {!result ? (
                <div className="audit-empty">
                  <span>
                    <MapPin size={21} />
                  </span>
                  <b>Enter candidate coordinates</b>
                  <p>For comparisons, add two or more comma-separated rows.</p>
                  <small>
                    Results remain empty until an authoritative snapshot is
                    active.
                  </small>
                </div>
              ) : (
                <>
                  {mode === "fixture" && (
                    <div className="method-note">
                      Synthetic fixture results · fabricated records for testing
                      only. Do not cite them as observed infrastructure.
                    </div>
                  )}
                  <div className="result-metrics site-comparison">
                    {result.map((a) => (
                      <div key={a.candidate_id || a.name}>
                        <small>{a.name}</small>
                        <b>{a.assessment.replaceAll("_", " ")}</b>
                        <p>
                          {a.nearby_sites} eligible sites · {a.dc_fast_ports}{" "}
                          known ports · {a.networks} networks
                        </p>
                        <small>
                          250 kW+: {a.known_250kw_sites} · power unknown:{" "}
                          {a.unknown_power_sites}
                        </small>
                        <small>
                          Nearest competitor:{" "}
                          {a.nearest_competitor
                            ? `${a.nearest_competitor.miles} mi (${a.nearest_competitor.station})`
                            : "none in radius"}
                        </small>
                        <small>
                          {a.excluded_records_in_radius} nearby records excluded
                          as ineligible
                        </small>
                        {a.recommendations.map((rec) => (
                          <small key={rec.rule_id}>
                            <b>{rec.action.replaceAll("_", " ")}:</b>{" "}
                            {rec.explanation}
                          </small>
                        ))}
                      </div>
                    ))}
                  </div>
                  {result.map((a) => (
                    <div
                      className="station-results"
                      key={`stations-${a.candidate_id || a.name}`}
                    >
                      <h3>
                        {a.name}: eligible nearby stations{" "}
                        <span>{a.stations.length}</span>
                      </h3>
                      {a.stations.map((s, i) => (
                        <div key={`${s.name}-${i}`}>
                          <b>{s.name || "Unnamed station"}</b>
                          <small>
                            {s.network || "Network not reported"} ·{" "}
                            {s.distance_miles} mi ·{" "}
                            {s.max_dc_fast_connector_kw === null
                              ? "Power unknown"
                              : `${s.max_dc_fast_connector_kw} kW max rated connector`}
                          </small>
                          <strong>{s.dc_fast_ports} ports</strong>
                        </div>
                      ))}
                    </div>
                  ))}
                  <div className="method-note">
                    {result[0].limitations.join(" ")}
                  </div>
                </>
              )}
            </section>
          </div>
          <footer>
            <span>Use coordinates in WGS84 longitude, latitude order.</span>
            <Link href="/data-sources">Data source methodology</Link>
          </footer>
        </div>
      </section>
    </main>
  );
}
