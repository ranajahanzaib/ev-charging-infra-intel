"use client";
import { ArrowLeft, Database, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
const api =
  process.env.NEXT_PUBLIC_CHARGEATLAS_API_URL || "http://localhost:8080";
type Report = {
  mode: string;
  snapshot_id?: string;
  records?: number;
  issues?: Record<string, number>;
};
const labels: Record<string, string> = {
  missing_coordinates: "Missing coordinates (0,0)",
  invalid_coordinates: "Invalid coordinates",
  duplicate_identifiers: "Duplicate AFDC identifiers",
  unknown_network: "Unknown or non-networked operator",
  unknown_dc_fast_count: "Unknown DC fast port count",
  missing_connector_types: "Missing connector types",
  missing_power_ratings: "Missing DC fast power rating",
  non_operating: "Not marked operational",
  non_public_or_unknown_access: "Private or unknown access",
};
export default function DataQuality() {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    fetch(`${api}/api/v1/data-quality`)
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.message || "Could not load report");
        setReport(body);
        setError("");
      })
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Could not reach API"),
      );
  }, [refresh]);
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
        <Link className="nav-item" href="/stations">
          Station explorer
        </Link>
        <Link className="nav-item selected" href="/data-quality">
          <Database size={16} /> Data quality
        </Link>
        <Link className="nav-item" href="/data-sources">
          Data sources
        </Link>
      </aside>
      <section className="main-area">
        <header className="topbar">
          <div className="crumb">
            <Link href="/">Management</Link>
            <span>›</span>
            <b>Data quality</b>
          </div>
        </header>
        <div className="page-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">SNAPSHOT VALIDATION</div>
              <h1>Data quality</h1>
              <p>
                Counts expose source records with data conditions relevant to
                analysis.
              </p>
            </div>
            <button
              className="button secondary"
              onClick={() => setRefresh((x) => x + 1)}
            >
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
          {error ? (
            <div className="error-box" role="alert">
              {error}
            </div>
          ) : !report ? (
            <div className="panel audit-empty">
              Loading active snapshot quality…
            </div>
          ) : report.mode === "unconfigured" ? (
            <div className="notice">
              <div className="notice-icon">
                <Database size={17} />
              </div>
              <div>
                <b>No active source snapshot</b>
                <p>
                  Quality counts appear after importing AFDC inventory. No
                  fixture or synthetic records are loaded.
                </p>
              </div>
              <Link href="/data-sources">Set up AFDC</Link>
            </div>
          ) : (
            <>
              {report.mode === "fixture" && (
                <div className="method-note">
                  Synthetic fixture quality counts · fabricated test records
                  only.
                </div>
              )}
              <section className="panel" style={{ marginBottom: 12 }}>
                <div className="snapshot-line">
                  Snapshot <code>{report.snapshot_id}</code>
                  <span>{report.records?.toLocaleString()} source records</span>
                </div>
                <div className="result-metrics">
                  {Object.entries(report.issues || {}).map(([key, value]) => (
                    <div key={key}>
                      <small>{labels[key] || key.replaceAll("_", " ")}</small>
                      <b>{value.toLocaleString()}</b>
                    </div>
                  ))}
                </div>
              </section>
              <div className="method-note">
                These categories overlap: a record may contribute to multiple
                counts. Some conditions are informative rather than errors. The
                API retains source records; eligibility rules report exclusions
                in corridor assessments. Power completeness reflects
                connector-level AFDC charging-unit data, not delivered or
                simultaneous site output.
              </div>
            </>
          )}
          <footer>
            <span>
              Snapshot-wide record checks · Counts are not mutually exclusive.
            </span>
            <Link href="/data-sources">Data source methodology</Link>
          </footer>
        </div>
      </section>
    </main>
  );
}
