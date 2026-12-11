CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE dataset_snapshots (
  snapshot_id text PRIMARY KEY,
  source text NOT NULL,
  source_version text,
  retrieved_at timestamptz NOT NULL,
  activated_at timestamptz,
  record_count integer NOT NULL CHECK (record_count >= 0),
  content_sha256 text NOT NULL,
  manifest jsonb NOT NULL,
  active boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX one_active_dataset_snapshot ON dataset_snapshots(active) WHERE active;

CREATE TABLE stations (
  snapshot_id text NOT NULL REFERENCES dataset_snapshots(snapshot_id),
  station_id bigint NOT NULL,
  name text NOT NULL,
  street text,
  city text,
  state char(2),
  postal_code text,
  network_id text,
  status_code char(1),
  access_code text,
  open_date date,
  last_confirmed date,
  dc_fast_ports integer CHECK (dc_fast_ports >= 0),
  level2_ports integer CHECK (level2_ports >= 0),
  connectors text[] NOT NULL DEFAULT '{}',
  location geography(Point, 4326),
  source_record jsonb NOT NULL,
  PRIMARY KEY(snapshot_id, station_id)
);
CREATE INDEX stations_location_gix ON stations USING gist(location);
CREATE INDEX stations_state_idx ON stations(snapshot_id, state);
CREATE INDEX stations_network_idx ON stations(snapshot_id, network_id);

CREATE TABLE charging_units (
  snapshot_id text NOT NULL,
  station_id bigint NOT NULL,
  unit_source_id text,
  connectors jsonb NOT NULL DEFAULT '[]',
  max_power_kw numeric CHECK (max_power_kw >= 0),
  source_record jsonb NOT NULL,
  FOREIGN KEY(snapshot_id, station_id) REFERENCES stations(snapshot_id, station_id)
);

CREATE TABLE reliability_evidence (
  evidence_id text PRIMARY KEY,
  registry_version text NOT NULL,
  publisher text NOT NULL,
  report_title text NOT NULL,
  publication_date date,
  observation_period tstzrange,
  network_id text,
  geography_scope text NOT NULL,
  technology text NOT NULL,
  metric_type text NOT NULL CHECK(metric_type IN ('charging_problem_rate','unsuccessful_visit_rate','successful_session_rate','port_uptime','customer_satisfaction','composite_reliability','utilization')),
  metric_value numeric,
  unit text NOT NULL,
  sample_size integer,
  confidence_interval jsonb,
  methodology text NOT NULL,
  source_url text NOT NULL,
  retrieved_at timestamptz NOT NULL,
  review_status text NOT NULL CHECK(review_status IN ('pending','reviewed','rejected')),
  limitations text NOT NULL
);

CREATE TABLE audit_runs (
  audit_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_id text NOT NULL REFERENCES dataset_snapshots(snapshot_id),
  rule_version text NOT NULL,
  parameters jsonb NOT NULL,
  result jsonb NOT NULL,
  content_sha256 text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
