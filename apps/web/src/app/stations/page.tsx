"use client";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Search,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
const api =
  process.env.NEXT_PUBLIC_CHARGEATLAS_API_URL || "http://localhost:8080";
type Station = {
  id: number;
  station_name: string;
  ev_network: string;
  state: string;
  city: string;
  status_code: string;
  access_code: string;
  ev_dc_fast_num: number | null;
  ev_connector_types: string[];
  longitude: number;
  latitude: number;
};
type Response = {
  mode?: string;
  snapshot_id: string;
  total: number;
  stations: Station[];
};
export default function Stations() {
  const [query, setQuery] = useState("");
  const [state, setState] = useState("");
  const [data, setData] = useState<Response | null>(null);
  const [error, setError] = useState("");
  const [offset, setOffset] = useState(0);
  const limit = 100;
  const load = useCallback(() => {
    const params = new URLSearchParams({
      limit: String(limit),
      offset: String(offset),
    });
    if (query.trim()) params.set("q", query.trim());
    if (state.trim()) params.set("state", state.trim());
    fetch(`${api}/api/v1/stations?${params}`)
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.message || "Could not load stations");
        setData(body);
        setError("");
      })
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Could not reach API"),
      );
  }, [query, state, offset]);
  useEffect(() => {
    load();
  }, [load]);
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
          Corridor auditor
        </Link>
        <Link className="nav-item" href="/sites">
          Site assessment
        </Link>
        <Link className="nav-item selected" href="/stations">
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
            <b>Station explorer</b>
          </div>
        </header>
        <div className="page-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">SOURCE RECORDS · PAGINATED</div>
              <h1>Station explorer</h1>
              <p>Search station names or identifiers and filter by state.</p>
            </div>
            <button className="button secondary" onClick={load}>
              Refresh inventory
            </button>
          </div>
          {error ? (
            <div className="notice">
              <div className="notice-icon">
                <Zap size={17} />
              </div>
              <div>
                <b>Station inventory unavailable</b>
                <p>{error}</p>
              </div>
              <Link href="/data-sources">Connect a data source</Link>
            </div>
          ) : (
            <>
              <div
                className="panel"
                style={{
                  padding: 14,
                  display: "flex",
                  gap: 10,
                  flexWrap: "wrap",
                }}
              >
                <label className="field-label" htmlFor="station-search">
                  Search name or AFDC ID
                </label>
                <input
                  id="station-search"
                  value={query}
                  onChange={(e) => {
                    setOffset(0);
                    setQuery(e.target.value);
                  }}
                  placeholder="Station or ID"
                />
                <label className="field-label" htmlFor="state-filter">
                  State
                </label>
                <input
                  id="state-filter"
                  value={state}
                  onChange={(e) => {
                    setOffset(0);
                    setState(e.target.value.toUpperCase().slice(0, 2));
                  }}
                  placeholder="Any"
                  maxLength={2}
                />
                <span
                  style={{
                    marginLeft: "auto",
                    alignSelf: "center",
                    color: "#9aaab4",
                    fontSize: 12,
                  }}
                >
                  {data?.total.toLocaleString() ?? "—"} matching records
                </span>
              </div>
              {data?.mode === "fixture" && (
                <div className="method-note">
                  Synthetic fixture records · fabricated for testing only. Do
                  not cite them as observed infrastructure.
                </div>
              )}
              <section
                className="panel"
                style={{ overflowX: "auto", marginTop: 12 }}
              >
                <div className="snapshot-line">
                  Active snapshot{" "}
                  <code>{data?.snapshot_id?.slice(0, 14) || "—"}</code>
                  <span>
                    {offset + 1}–{Math.min(offset + limit, data?.total ?? 0)} of{" "}
                    {data?.total ?? 0}
                  </span>
                </div>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: 12,
                  }}
                >
                  <thead>
                    <tr>
                      {[
                        "Station",
                        "City / State",
                        "Network",
                        "Status",
                        "Access",
                        "DCFC ports",
                        "Connectors",
                        "Coordinates",
                      ].map((x) => (
                        <th
                          key={x}
                          scope="col"
                          style={{
                            textAlign: "left",
                            padding: "10px 12px",
                            color: "#8d9da9",
                            borderBottom: "1px solid #26333e",
                          }}
                        >
                          {x}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data?.stations.map((s) => (
                      <tr key={s.id}>
                        {[
                          <>
                            <b>{s.station_name || "Unnamed station"}</b>
                            <small
                              style={{ display: "block", color: "#82939f" }}
                            >
                              AFDC {s.id}
                            </small>
                          </>,
                          `${s.city || "—"}, ${s.state || "—"}`,
                          s.ev_network || "Unreported",
                          s.status_code || "Unknown",
                          s.access_code || "Unknown",
                          s.ev_dc_fast_num ?? "Unknown",
                          s.ev_connector_types?.join(", ") || "Unknown",
                          Number.isFinite(s.latitude) &&
                          Number.isFinite(s.longitude)
                            ? `${s.latitude.toFixed(4)}, ${s.longitude.toFixed(4)}`
                            : "Missing",
                        ].map((v, i) => (
                          <td
                            key={i}
                            style={{
                              padding: "10px 12px",
                              borderBottom: "1px solid #202d38",
                              verticalAlign: "top",
                            }}
                          >
                            {v}
                          </td>
                        ))}
                      </tr>
                    ))}
                    {data?.stations.length === 0 && (
                      <tr>
                        <td
                          colSpan={8}
                          style={{
                            padding: 24,
                            textAlign: "center",
                            color: "#91a0aa",
                          }}
                        >
                          No station records match the filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: 8,
                    padding: 12,
                  }}
                >
                  <button
                    className="button secondary"
                    disabled={offset === 0}
                    onClick={() => setOffset(Math.max(0, offset - limit))}
                  >
                    <ChevronLeft size={14} /> Previous
                  </button>
                  <button
                    className="button secondary"
                    disabled={!data || offset + limit >= data.total}
                    onClick={() => setOffset(offset + limit)}
                  >
                    Next <ChevronRight size={14} />
                  </button>
                </div>
              </section>
              <p style={{ fontSize: 11, color: "#8b9ba8" }}>
                AFDC reports source-record status and connector data; these
                records do not indicate live availability.
              </p>
            </>
          )}
          <footer>
            <span>
              Original source fields are retained in the active station
              snapshot.
            </span>
            <Link href="/data-sources">Data source methodology</Link>
          </footer>
        </div>
      </section>
    </main>
  );
}
