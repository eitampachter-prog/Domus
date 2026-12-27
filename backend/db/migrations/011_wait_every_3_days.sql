-- The waiting bonus now steps every 3 days (it was 14): +5% of the base for each full 3 days
-- the chore waits, still capped at 20%. Recurring carry-over and the 120% total cap are unchanged.
CREATE OR REPLACE FUNCTION domus_bonus(t tasks) RETURNS integer LANGUAGE sql STABLE AS $$
  SELECT CASE WHEN NOT t.demand_bonus THEN 0 ELSE
    least(4, (t.prior_wait_days + greatest(0, floor(extract(epoch FROM
      (coalesce(t.claimed_at,now())-t.available_at))/86400)::integer)) / 3) * 5 END
$$;
-- >>
-- Back to the offer formula of migration 007, where saved votes always count.
CREATE OR REPLACE FUNCTION domus_offer(t tasks) RETURNS integer LANGUAGE sql STABLE AS $$
  SELECT CASE WHEN t.status <> 'open' THEN t.points ELSE
    greatest(1, least(floor(t.points * 1.20), round(t.points * (
      1 + domus_bonus(t) * 0.01
      + coalesce((SELECT avg(value::integer)*0.10 FROM jsonb_each_text(t.votes) HAVING count(*) >= 2),0)
    ))))::integer END
$$;
-- >>
-- A database that ran the reverted migration 010 (fixed points) gets the bonus and the votes back on.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM schema_migrations WHERE name = '010_fixed_points.sql') THEN
    ALTER TABLE offer_settings ALTER COLUMN demand_bonus SET DEFAULT true;
    ALTER TABLE tasks ALTER COLUMN demand_bonus SET DEFAULT true;
    UPDATE offer_settings SET demand_bonus = true, switches = switches - 'votes';
    UPDATE tasks SET demand_bonus = true WHERE NOT demand_bonus AND status NOT IN ('completed', 'cancelled');
  END IF;
END $$;
