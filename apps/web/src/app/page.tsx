"use client";
import {
  Activity,
  ArrowUpRight,
  ChevronRight,
  Database,
  ExternalLink,
  Gauge,
  MapPin,
  Moon,
  Radio,
  Route,
  Search,
  ShieldCheck,
  Sun,
  Zap,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const nav = [
  {
    title: "INTELLIGENCE",
    items: [
      ["Overview", Activity],
      ["Station explorer", Search],
    ],
  },
  {
    title: "AUDITING",
    items: [
      ["Corridor auditor", Route],
      ["Site assessment", MapPin],
    ],
  },
  {
    title: "MANAGEMENT",
    items: [
      ["Data quality", Gauge],
      ["Data sources", Database],
    ],
  },
] as const;
const api =
  process.env.NEXT_PUBLIC_CHARGEATLAS_API_URL || "http://localhost:8080";
type DashboardData = {
  mode: string;
  snapshot?: {
    id: string;
    source: string;
    retrieved_at: string;
    stations: number;
    reported_total_results: number;
  };
  metrics?: {
    operating_public_dcfc_sites: number;
    known_dc_fast_ports: number;
    known_active_networks: number;
    known_power_sites: number;
    power_data_completeness_pct: number | null;
    known_250kw_sites: number;
    state_site_counts: Record<string, number>;
    network_dc_fast_ports: Record<string, number>;
  };
};
export default function Home() {
  const router = useRouter();
  const [active, setActive] = useState("Overview");
  const [light, setLight] = useState(false);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  useEffect(() => {
    fetch(`${api}/api/v1/dataset`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setDashboard)
      .catch(() => setDashboard(null));
  }, []);
  const networkRows = Object.entries(
    dashboard?.metrics?.network_dc_fast_ports ?? {},
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const networkMax = networkRows[0]?.[1] ?? 0;
  const open = (label: string) => {
    const paths: Record<string, string> = {
      "Corridor auditor": "/corridor",
      "Site assessment": "/sites",
      "Station explorer": "/stations",
      "Data quality": "/data-quality",
      "Data sources": "/data-sources",
    };
    if (paths[label]) {
      router.push(paths[label]);
      return;
    }
    setActive(label);
  };
  return (
    <main className={light ? "shell light" : "shell"}>
      <aside className="sidebar">
        <a className="brand" href="#overview">
          <span className="brand-mark">
            <Zap size={19} fill="currentColor" />
          </span>
          <span>
            chargeatlas<small>INFRASTRUCTURE INTELLIGENCE</small>
          </span>
        </a>
        <div className="workspace">
          <span className="workspace-icon">US</span>
          <span>
            <b>United States</b>
            <small>National workspace</small>
          </span>
        </div>
        <nav aria-label="Main navigation">
          {nav.map((group) => (
            <section className="nav-group" key={group.title}>
              <h2>{group.title}</h2>
              {group.items.map(([label, Icon]) => (
                <button
                  onClick={() => open(label)}
                  className={"nav-item " + (active === label ? "selected" : "")}
                  key={label}
                >
                  <Icon size={17} />
                  <span>{label}</span>
                  {label === "Corridor auditor" && (
                    <span className="nav-new">NEW</span>
                  )}
                </button>
              ))}
            </section>
          ))}
        </nav>
        <div className="side-bottom">
          <div className="data-card">
            <span className="data-dot" />
            <b>Data mode</b>
            <span className="fixture-tag">
              {dashboard?.mode === "fixture"
                ? "Synthetic test fixture"
                : dashboard?.mode === "authoritative"
                  ? "AFDC authoritative"
                  : "No source connected"}
            </span>
            <p>
              {dashboard?.mode === "fixture"
                ? "Test-only records. Do not interpret them as observed infrastructure."
                : "Connect AFDC or import a station snapshot to populate infrastructure metrics."}
            </p>
            <button onClick={() => open("Data sources")}>
              Configure sources <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </aside>
      <section className="main-area">
        <header className="topbar">
          <div className="crumb">
            Intelligence <ChevronRight size={14} /> <b>{active}</b>
          </div>
          <div className="top-actions">
            <a className="search" href="/data-sources">
              <Database size={15} />
              <span>Manage data sources</span>
            </a>
            <button
              className="icon-button"
              aria-label="Toggle color theme"
              onClick={() => setLight(!light)}
            >
              {light ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </header>
        <div className="page-content" id="overview">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <span className="pulse" />{" "}
                {dashboard?.mode === "fixture"
                  ? "SYNTHETIC TEST FIXTURE · NOT OBSERVED"
                  : "INFRASTRUCTURE INTELLIGENCE"}{" "}
                <span className="sep">/</span> <span>UNITED STATES</span>
              </div>
              <h1>Infrastructure overview</h1>
              <p>
                Evidence-led visibility into the public fast-charging network.
              </p>
            </div>
            <div className="heading-actions">
              <button
                className="button secondary"
                onClick={() => open("Data sources")}
              >
                <Database size={15} /> Data sources
              </button>
              <button
                className="button primary"
                onClick={() => open("Corridor auditor")}
              >
                <Route size={16} /> New corridor audit
              </button>
            </div>
          </div>
          {dashboard?.mode === "fixture" ? (
            <div className="notice">
              <div className="notice-icon">
                <Database size={17} />
              </div>
              <div>
                <b>Synthetic fixture mode</b>
                <p>
                  All coordinates, operators and charger attributes are
                  fabricated for local workflow testing. Do not cite or treat
                  these records as observed infrastructure.
                </p>
              </div>
              <button onClick={() => open("Data sources")}>
                Data mode details <ArrowUpRight size={15} />
              </button>
            </div>
          ) : (
            <div className="notice">
              <div className="notice-icon">
                <Database size={17} />
              </div>
              <div>
                <b>Connect a verified data source to begin</b>
                <p>
                  Metrics are intentionally blank until authoritative AFDC data
                  is imported. This workspace will never substitute demo values
                  for measured inventory.
                </p>
              </div>
              <button onClick={() => open("Data sources")}>
                Set up data <ArrowUpRight size={15} />
              </button>
            </div>
          )}
          <div className="metrics" aria-label="Infrastructure metrics">
            <Metric
              mode={dashboard?.mode}
              title="Operating DCFC sites"
              value={display(dashboard?.metrics?.operating_public_dcfc_sites)}
              detail="Public · status available · U.S."
              icon={<MapPin size={16} />}
            />
            <Metric
              mode={dashboard?.mode}
              title="DC fast charge ports"
              value={display(dashboard?.metrics?.known_dc_fast_ports)}
              detail="Known outlet total · station count differs"
              icon={<Zap size={16} />}
            />
            <Metric
              mode={dashboard?.mode}
              title="Networks represented"
              value={display(dashboard?.metrics?.known_active_networks)}
              detail="Active public DCFC network IDs"
              icon={<Radio size={16} />}
            />
            <Metric
              mode={dashboard?.mode}
              title="Power data coverage"
              value={
                dashboard?.metrics?.power_data_completeness_pct == null
                  ? "—"
                  : `${dashboard.metrics.power_data_completeness_pct.toFixed(1)}%`
              }
              detail={
                dashboard?.metrics
                  ? `${display(dashboard.metrics.known_power_sites)} of eligible sites with connector kW`
                  : "Connector-level ratings · AFDC"
              }
              icon={<Gauge size={16} />}
            />
          </div>
          <div className="content-grid">
            <section className="panel map-panel">
              <div className="panel-head">
                <div>
                  <h2>National infrastructure</h2>
                  <p>Spatial distribution of public DC fast charging</p>
                </div>
                <div className="panel-tools">
                  <a className="select-button" href="/data-sources">
                    Configure source <ArrowUpRight size={13} />
                  </a>
                </div>
              </div>
              <div className="map-canvas">
                <div className="map-grid" />
                <svg
                  className="us-outline"
                  viewBox="0 0 690 410"
                  role="img"
                  aria-label="Map area awaiting station inventory data"
                >
                  <path
                    d="M77 88 L113 75 144 82 171 75 195 88 224 81 248 94 272 88 298 100 318 88 341 94 357 110 382 110 400 124 421 119 444 132 460 126 479 144 500 139 515 151 542 148 564 159 587 167 600 186 622 189 618 207 605 219 610 239 596 252 581 256 579 274 566 282 557 301 536 306 526 325 509 326 497 343 470 340 456 350 431 343 414 355 395 350 379 360 360 350 339 358 319 348 301 355 280 347 258 354 235 339 217 344 200 331 180 333 164 313 143 316 128 300 111 297 106 277 93 260 99 239 91 221 100 203 93 185 101 167 93 149 82 135Z"
                    fill="rgba(40,57,71,.52)"
                    stroke="#526575"
                    strokeWidth="1.5"
                  />
                  <path
                    d="M77 88 L90 186 106 277 128 300 164 313 180 333 200 331 217 344 235 339 258 354 280 347 301 355 319 348 339 358 360 350 379 360 395 350 414 355 431 343 456 350 470 340 497 343 509 326 526 325 536 306 557 301 566 282 579 274 581 256 596 252 610 239 605 219 618 207 622 189"
                    fill="none"
                    stroke="#344858"
                    strokeWidth=".7"
                    strokeDasharray="3 5"
                  />
                  <text x="84" y="184">
                    PACIFIC
                  </text>
                  <text x="502" y="222">
                    ATLANTIC
                  </text>
                  <text x="315" y="300">
                    UNITED STATES
                  </text>
                </svg>
                <div className="map-empty">
                  <span>
                    <MapPin size={18} />
                  </span>
                  <b>
                    {dashboard?.mode === "fixture"
                      ? "Fixture records are not plotted"
                      : "No station records loaded"}
                  </b>
                  <small>
                    {dashboard?.mode === "fixture"
                      ? "Map layers are not implemented; coordinates remain test-only."
                      : "Connect AFDC or import a snapshot to explore the network"}
                  </small>
                  <button
                    onClick={() =>
                      open(
                        dashboard?.mode === "fixture"
                          ? "Station explorer"
                          : "Data sources",
                      )
                    }
                  >
                    {dashboard?.mode === "fixture"
                      ? "Browse test records"
                      : "Connect a source"}{" "}
                    <ArrowUpRight size={14} />
                  </button>
                </div>
                <div className="map-attribution">
                  Map boundaries are illustrative · Source attribution appears
                  with imported datasets
                </div>
              </div>
              <div className="map-legend">
                <span className="legend-status">
                  <span className="data-dot" /> No inventory layer loaded
                </span>
                <span>
                  Station and power layers activate when a source is imported.
                </span>
              </div>
            </section>
            <section className="panel network-panel">
              <div className="panel-head">
                <div>
                  <h2>Network distribution</h2>
                  <p>Known public DC fast-charge ports by network</p>
                </div>
              </div>
              {networkRows.length ? (
                <div className="network-bars">
                  {networkRows.map(([name, ports]) => (
                    <div className="network-bar" key={name}>
                      <span>{name}</span>
                      <i>
                        <b
                          style={{
                            width: `${networkMax ? (ports / networkMax) * 100 : 0}%`,
                          }}
                        />
                      </i>
                      <strong>{ports.toLocaleString()}</strong>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-chart">
                  <div className="chart-orbit">
                    <Radio size={21} />
                  </div>
                  <b>Network data unavailable</b>
                  <p>
                    Network shares appear after importing an AFDC station
                    inventory.
                  </p>
                  <button onClick={() => open("Data sources")}>
                    View data sources <ArrowUpRight size={14} />
                  </button>
                </div>
              )}
              <div className="panel-foot">
                <span>Known DCFC port counts</span>
                <span className="foot-muted">
                  Unassigned network IDs omitted
                </span>
              </div>
            </section>
          </div>
          <div className="lower-grid">
            <section className="panel state-panel">
              <div className="panel-head">
                <div>
                  <h2>State inventory</h2>
                  <p>Operating public DCFC sites by state</p>
                </div>
              </div>
              <div className="state-list">
                {Object.entries(dashboard?.metrics?.state_site_counts ?? {})
                  .filter(([abbr]) => abbr)
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, 8)
                  .map(([abbr, count]) => (
                    <div className="state-row" key={abbr}>
                      <span className="state-abbr">{abbr}</span>
                      <span className="state-name">{abbr}</span>
                      <span className="state-track">
                        <i
                          style={{
                            width: `${Math.max(...Object.values(dashboard?.metrics?.state_site_counts ?? {}), 1) ? (count / Math.max(...Object.values(dashboard?.metrics?.state_site_counts ?? {}), 1)) * 100 : 0}%`,
                          }}
                        />
                      </span>
                      <b>{count.toLocaleString()}</b>
                    </div>
                  ))}
                {!dashboard?.metrics && (
                  <div className="empty-inline">
                    State counts appear after an AFDC snapshot is imported.
                  </div>
                )}
              </div>
              <div className="panel-foot">
                Ranked by operating public DCFC sites{" "}
                <span className="foot-muted">AFDC source snapshot</span>
              </div>
            </section>
            <section className="panel evidence-panel">
              <div className="panel-head">
                <div>
                  <h2>Reliability evidence</h2>
                  <p>Published network-level observations</p>
                </div>
              </div>
              <div className="evidence-empty">
                <span className="shield-icon">
                  <ShieldCheck size={18} />
                </span>
                <div>
                  <b>No evidence registry configured</b>
                  <p>
                    Published observations will remain distinct by metric and
                    population.
                  </p>
                </div>
              </div>
              <div className="evidence-types">
                <span>
                  <i className="type-mark problems" /> Charging problems
                </span>
                <span>
                  <i className="type-mark uptime" /> Port uptime
                </span>
                <span>
                  <i className="type-mark satisfaction" /> Satisfaction
                </span>
              </div>
              <div className="panel-foot">
                Never inferred from inventory{" "}
                <span className="foot-muted">0 sources reviewed</span>
              </div>
            </section>
          </div>
          <footer>
            <span>
              ChargeAtlas <span className="sep">·</span> Deterministic
              infrastructure intelligence
            </span>
            <span>
              Inventory is not real-time availability{" "}
              <span className="sep">·</span>{" "}
              <a
                href="https://developer.nlr.gov/docs/transportation/alt-fuel-stations-v1/"
                target="_blank"
                rel="noreferrer"
              >
                AFDC API documentation <ExternalLink size={11} />
              </a>
            </span>
          </footer>
        </div>
      </section>
    </main>
  );
}
function Metric({
  title,
  value,
  detail,
  icon,
  mode,
}: {
  title: string;
  value: string;
  detail: string;
  icon: React.ReactNode;
  mode?: string;
}) {
  return (
    <article className="metric">
      <div className="metric-top">
        <span>{title}</span>
        <i>{icon}</i>
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
      <div className="metric-bottom">
        <span className="metric-empty">
          <span />{" "}
          {mode === "fixture"
            ? "Synthetic fixture · test only"
            : value === "—"
              ? "Awaiting verified data"
              : "AFDC snapshot loaded"}
        </span>
      </div>
    </article>
  );
}
function display(value: number | undefined) {
  return value === undefined ? "—" : value.toLocaleString();
}
