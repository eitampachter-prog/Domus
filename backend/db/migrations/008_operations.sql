ALTER TABLE members ADD COLUMN IF NOT EXISTS suspended boolean NOT NULL DEFAULT false;
-- >>
CREATE TABLE IF NOT EXISTS ai_calls (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  operation text NOT NULL, model text NOT NULL, success boolean NOT NULL,
  elapsed_ms int NOT NULL, input_tokens int, output_tokens int, usd numeric(18,9)
);
-- >>
CREATE INDEX IF NOT EXISTS calls_by_time ON ai_calls(created_at);
-- >>
CREATE TABLE IF NOT EXISTS incidents (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  area text NOT NULL, code integer NOT NULL, occurrences integer NOT NULL DEFAULT 1,
  last_seen timestamptz NOT NULL DEFAULT now(), resolved_at timestamptz
);
-- >>
CREATE UNIQUE INDEX IF NOT EXISTS open_incident ON incidents(area,code) WHERE resolved_at IS NULL;
-- >>
CREATE TABLE IF NOT EXISTS admin_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor text NOT NULL, action text NOT NULL, target text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
-- >>
CREATE INDEX IF NOT EXISTS events_by_time ON events(created_at);
