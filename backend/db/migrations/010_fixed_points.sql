-- The spec keeps points fixed by chore type and complexity while a chore waits (spec.md 5.1, 6).
-- Turns the waiting bonus and the price votes off. A platform admin can still turn either on.
ALTER TABLE offer_settings ALTER COLUMN demand_bonus SET DEFAULT false;
-- >>
ALTER TABLE tasks ALTER COLUMN demand_bonus SET DEFAULT false;
-- >>
UPDATE offer_settings SET demand_bonus = false, switches = switches || '{"votes": false}';
-- >>
UPDATE tasks SET demand_bonus = false WHERE demand_bonus AND status NOT IN ('completed', 'cancelled');
-- >>
-- Same as 007, but saved votes count only while the votes switch is on.
CREATE OR REPLACE FUNCTION domus_offer(t tasks) RETURNS integer LANGUAGE sql STABLE AS $$
  SELECT CASE WHEN t.status <> 'open' THEN t.points ELSE
    greatest(1, least(floor(t.points * 1.20), round(t.points * (
      1 + domus_bonus(t) * 0.01
      + CASE WHEN coalesce((SELECT (switches->>'votes')::boolean FROM offer_settings), false) THEN
          coalesce((SELECT avg(value::integer)*0.10 FROM jsonb_each_text(t.votes) HAVING count(*) >= 2),0)
        ELSE 0 END
    ))))::integer END
$$;
