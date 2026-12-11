"use client";
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Clipboard,
  Database,
  ExternalLink,
  KeyRound,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
const api =
  process.env.NEXT_PUBLIC_CHARGEATLAS_API_URL || "http://localhost:8080";
type State = {
  mode: string;
  message?: string;
  snapshot?: {
    id: string;
    source: string;
    retrieved_at: string;
    stations: number;
    reported_total_results: number;
  };
};
export default function DataSources() {
  const [state, setState] = useState<State | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  async function refresh() {
    try {
      const r = await fetch(`${api}/api/v1/dataset`);
      setState(await r.json());
      setError("");
    } catch {
      setState(null);
      setError("Local API is not responding. Start it with make dev.");
    }
  }
  useEffect(() => {
    let cancelled = false;
    fetch(`${api}/api/v1/dataset`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setState(data);
      })
      .catch(() => {
        if (!cancelled)
          setError("Local API is not responding. Start it with make dev.");
      });
    return () => {
      cancelled = true;
    };
  }, []);
  async function copy() {
    await navigator.clipboard.writeText("make ingest-afdc");
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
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
      </aside>
      <section className="main-area">
        <header className="topbar">
          <div className="crumb">
            <Link href="/">Management</Link>
            <span>›</span>
            <b>Data sources</b>
          </div>
          <button className="help" onClick={refresh}>
            <RefreshCw size={14} /> Refresh status
          </button>
        </header>
        <div className="page-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <span className="pulse" /> SOURCE MANAGEMENT{" "}
                <span className="sep">/</span> PROVENANCE
              </div>
              <h1>Data sources</h1>
              <p>
                Connect authoritative infrastructure inventory and review active
                snapshot provenance.
              </p>
            </div>
          </div>
          <section className="panel source-status">
            <div className="panel-head">
              <div>
                <h2>Active inventory snapshot</h2>
                <p>
                  {state?.mode === "fixture"
                    ? "Synthetic offline fixture · fabricated records"
                    : "Public EV charging stations · U.S. Department of Energy AFDC"}
                </p>
              </div>
              <Database size={19} />
            </div>
            {error ? (
              <div className="source-warning" role="status">
                {error}
              </div>
            ) : !state ? (
              <div className="source-warning">Checking local API…</div>
            ) : state.snapshot ? (
              <div className="snapshot-card">
                <CheckCircle2 size={21} />
                <div>
                  <b>
                    {state.mode === "fixture"
                      ? "Synthetic fixture active · not observed infrastructure"
                      : "Authoritative AFDC snapshot active"}
                  </b>
                  <p>{state.snapshot.source}</p>
                </div>
                <span className="source-pill">
                  {state.mode === "fixture" ? "TEST ONLY" : "AFDC"}
                </span>
                <dl>
                  <div>
                    <dt>Station records loaded</dt>
                    <dd>{state.snapshot.stations.toLocaleString()}</dd>
                  </div>
                  <div>
                    <dt>
                      {state.mode === "fixture"
                        ? "Fixture records"
                        : "AFDC reported total_results"}
                    </dt>
                    <dd>
                      {state.snapshot.reported_total_results.toLocaleString()}
                    </dd>
                  </div>
                  <div>
                    <dt>Retrieved UTC</dt>
                    <dd>
                      {new Date(state.snapshot.retrieved_at).toLocaleString()}
                    </dd>
                  </div>
                  <div>
                    <dt>Snapshot SHA-256</dt>
                    <dd>
                      <code>{state.snapshot.id}</code>
                    </dd>
                  </div>
                </dl>
              </div>
            ) : (
              <div className="source-warning">
                <span>
                  <KeyRound size={18} />
                </span>
                <div>
                  <b>No active AFDC snapshot</b>
                  <p>
                    {state.message ||
                      "Add an API key and run the ingestion command. Keys are only read by the local Go process."}
                  </p>
                </div>
              </div>
            )}
          </section>
          <div className="source-grid">
            <section className="panel source-instructions">
              <div className="panel-head">
                <div>
                  <h2>Import AFDC inventory</h2>
                  <p>Full record import using the official API</p>
                </div>
                <ShieldCheck size={18} />
              </div>
              <ol>
                <li>
                  <b>Request an API key</b>
                  <p>
                    Register for a key with the National Laboratory of the
                    Rockies developer network.
                  </p>
                  <a
                    href="https://developer.nlr.gov/signup/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open developer signup <ExternalLink size={12} />
                  </a>
                </li>
                <li>
                  <b>Set the key locally</b>
                  <p>
                    Copy <code>.env.example</code> to <code>.env</code> and fill{" "}
                    <code>AFDC_API_KEY</code>. The browser never receives this
                    secret.
                  </p>
                </li>
                <li>
                  <b>Run the verified import</b>
                  <p>
                    Downloads the complete inventory, verifies a content hash,
                    writes an immutable snapshot, then atomically switches the
                    active file.
                  </p>
                  <div className="command">
                    <code>make ingest-afdc</code>
                    <button onClick={copy} aria-label="Copy import command">
                      <Clipboard size={14} />
                      {copied ? "Copied" : ""}
                    </button>
                  </div>
                </li>
              </ol>
              <div className="source-note">
                The importer uses limit=all; offset pagination is not documented
                for this endpoint. The API&apos;s <code>total_results</code>{" "}
                counts matching fuel-station records; it is not an outlet count.
                Retries do not replace the current snapshot until a complete
                response is saved.
              </div>
            </section>
            <section className="panel source-facts">
              <div className="panel-head">
                <div>
                  <h2>Provenance & interpretation</h2>
                  <p>How this workspace treats source values</p>
                </div>
              </div>
              <div className="fact">
                <b>Source endpoint</b>
                <span>AFDC Alternative Fuel Stations API</span>
              </div>
              <div className="fact">
                <b>Credential handling</b>
                <span>Server-side environment variable</span>
              </div>
              <div className="fact">
                <b>Port totals</b>
                <span>Kept distinct from station counts</span>
              </div>
              <div className="fact">
                <b>Unknown values</b>
                <span>Missing stays missing, never zero</span>
              </div>
              <div className="fact">
                <b>Refresh policy</b>
                <span>New immutable snapshot per import</span>
              </div>
              <a
                className="source-doc-link"
                href="https://developer.nlr.gov/docs/transportation/alt-fuel-stations-v1/all/"
                target="_blank"
                rel="noreferrer"
              >
                Review official API schema <ArrowUpRight size={13} />
              </a>
            </section>
          </div>
          <footer>
            <span>
              Source fields and counting conventions are documented by AFDC.
            </span>
            <a
              href="https://developer.nlr.gov/docs/transportation/alt-fuel-stations-v1/all/"
              target="_blank"
              rel="noreferrer"
            >
              AFDC all-stations reference <ExternalLink size={11} />
            </a>
          </footer>
        </div>
      </section>
    </main>
  );
}
