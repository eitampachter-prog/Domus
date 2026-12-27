CREATE TABLE IF NOT EXISTS offer_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
  demand_bonus boolean NOT NULL DEFAULT true,
  changed_by text, changed_at timestamptz
);
-- >>
INSERT INTO offer_settings(singleton) VALUES (true) ON CONFLICT DO NOTHING;
-- >>
ALTER TABLE tasks
  ADD COLUMN IF NOT EXISTS demand_bonus boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS available_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS due_on date,
  ADD COLUMN IF NOT EXISTS repeat_days integer CHECK (repeat_days IN (1,7,14,30)),
  ADD COLUMN IF NOT EXISTS base_points integer,
  ADD COLUMN IF NOT EXISTS votes jsonb NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS sharing boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS helpers text[] NOT NULL DEFAULT '{}';
-- >>
ALTER TABLE members ADD COLUMN IF NOT EXISTS seen_event integer NOT NULL DEFAULT 0;
-- >>
CREATE UNIQUE INDEX IF NOT EXISTS ledger_participant ON points_ledger(task_id, member_id);
-- >>
ALTER TABLE points_ledger DROP CONSTRAINT IF EXISTS points_ledger_task_id_key;
-- >>
CREATE TABLE IF NOT EXISTS submissions (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  task_id integer NOT NULL REFERENCES tasks(id),
  member_id text NOT NULL REFERENCES members(id),
  photo_id uuid NOT NULL REFERENCES photos(id),
  outcome text NOT NULL, note text, created_at timestamptz NOT NULL DEFAULT now()
);
-- >>
CREATE INDEX IF NOT EXISTS submission_task ON submissions(task_id,id);
-- >>
CREATE OR REPLACE FUNCTION domus_offer(t tasks) RETURNS integer LANGUAGE sql STABLE AS $$
  SELECT CASE WHEN t.status <> 'open' THEN t.points ELSE
    greatest(1, least(floor(t.points * 1.5), round(t.points * (
      CASE WHEN NOT t.demand_bonus THEN 1
           WHEN now()-t.available_at >= interval '72 hours' THEN 1.50
           WHEN now()-t.available_at >= interval '48 hours' THEN 1.25
           WHEN now()-t.available_at >= interval '24 hours' THEN 1.10 ELSE 1 END
      + coalesce((SELECT avg(value::integer)*0.10 FROM jsonb_each_text(t.votes) HAVING count(*) >= 2),0)
    ))))::integer END
$$;
-- >>
ALTER TABLE photos ADD COLUMN IF NOT EXISTS fingerprint bytea GENERATED ALWAYS AS (sha256(data)) STORED;
-- >>
CREATE INDEX IF NOT EXISTS photos_by_content ON photos(household_id,fingerprint);
