ALTER TABLE tasks
  ADD COLUMN IF NOT EXISTS prior_wait_days integer NOT NULL DEFAULT 0 CHECK (prior_wait_days BETWEEN 0 AND 56),
  ADD COLUMN IF NOT EXISTS claimed_at timestamptz;
-- >>
CREATE OR REPLACE FUNCTION domus_bonus(t tasks) RETURNS integer LANGUAGE sql STABLE AS $$
  SELECT CASE WHEN NOT t.demand_bonus THEN 0 ELSE
    least(4, (t.prior_wait_days + greatest(0, floor(extract(epoch FROM
      (coalesce(t.claimed_at,now())-t.available_at))/86400)::integer)) / 14) * 5 END
$$;
-- >>
CREATE OR REPLACE FUNCTION domus_offer(t tasks) RETURNS integer LANGUAGE sql STABLE AS $$
  SELECT CASE WHEN t.status <> 'open' THEN t.points ELSE
    greatest(1, least(floor(t.points * 1.20), round(t.points * (
      1 + domus_bonus(t) * 0.01
      + coalesce((SELECT avg(value::integer)*0.10 FROM jsonb_each_text(t.votes) HAVING count(*) >= 2),0)
    ))))::integer END
$$;
