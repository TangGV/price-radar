-- Phase-1 catalog. Safe to re-run: objects are created only if missing.

CREATE TABLE IF NOT EXISTS schema_migrations (
  id text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sources (
  id text PRIMARY KEY,
  name text NOT NULL,
  site text,
  feed_url text,
  license text,
  attribution text NOT NULL,
  note text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS collect_runs (
  id bigserial PRIMARY KEY,
  generated_at timestamptz NOT NULL,
  finished_at timestamptz NOT NULL DEFAULT now(),
  schema_version text NOT NULL,
  stats jsonb NOT NULL DEFAULT '{}'::jsonb,
  warnings jsonb NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS products (
  id text PRIMARY KEY,
  module text NOT NULL,
  kind text NOT NULL,
  name text NOT NULL,
  family text,
  compare_key text,
  sample boolean NOT NULL DEFAULT false,
  source_id text REFERENCES sources (id),
  payload jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS products_module_idx ON products (module);

CREATE TABLE IF NOT EXISTS listings (
  id text PRIMARY KEY,
  product_id text NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  source_id text NOT NULL REFERENCES sources (id),
  price_cny numeric,
  currency text NOT NULL DEFAULT 'CNY',
  stock text NOT NULL,
  observed_at timestamptz,
  collected_at timestamptz NOT NULL,
  sample boolean NOT NULL DEFAULT false,
  payload jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS listings_product_idx ON listings (product_id);
CREATE INDEX IF NOT EXISTS listings_source_idx ON listings (source_id);

CREATE TABLE IF NOT EXISTS quotes (
  id text PRIMARY KEY,
  product_id text REFERENCES products (id) ON DELETE CASCADE,
  source_id text NOT NULL REFERENCES sources (id),
  record_type text NOT NULL,
  quote_kind text,
  price_layer text,
  unit text,
  input_amount numeric,
  output_amount numeric,
  currency text,
  observed_at timestamptz,
  collected_at timestamptz NOT NULL,
  sample boolean NOT NULL DEFAULT false,
  payload jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS quotes_type_idx ON quotes (record_type);
CREATE INDEX IF NOT EXISTS quotes_kind_idx ON quotes (quote_kind);

CREATE TABLE IF NOT EXISTS price_history (
  id bigserial PRIMARY KEY,
  run_id bigint REFERENCES collect_runs (id) ON DELETE SET NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  source_id text NOT NULL,
  observed_at timestamptz,
  collected_at timestamptz NOT NULL,
  amount numeric,
  currency text,
  unit text,
  quote_kind text,
  fingerprint text NOT NULL UNIQUE,
  payload jsonb NOT NULL
);

CREATE INDEX IF NOT EXISTS price_history_entity_idx ON price_history (entity_type, entity_id, collected_at DESC);

CREATE TABLE IF NOT EXISTS fx_rates (
  id text PRIMARY KEY,
  base_ccy text NOT NULL,
  quote_ccy text NOT NULL,
  rate numeric NOT NULL,
  as_of text NOT NULL,
  source_id text NOT NULL REFERENCES sources (id),
  sample boolean NOT NULL DEFAULT true,
  payload jsonb NOT NULL,
  collected_at timestamptz NOT NULL
);
