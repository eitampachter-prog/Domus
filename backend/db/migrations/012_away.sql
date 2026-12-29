-- "Not in the flat": members.vacation_until says until when, and every stretch is also kept here,
-- so scores worked out later still know who was away and when. Both ends are inclusive.
CREATE TABLE IF NOT EXISTS away_periods (
  id        integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  member_id text NOT NULL REFERENCES members(id),
  starts    date NOT NULL,
  ends      date NOT NULL CHECK (ends >= starts)
);
-- >>
CREATE INDEX IF NOT EXISTS away_periods_member_idx ON away_periods (member_id, ends);
-- >>
INSERT INTO away_periods (member_id, starts, ends)
SELECT id, (now() AT TIME ZONE 'Asia/Jerusalem')::date, vacation_until FROM members
WHERE vacation_until >= (now() AT TIME ZONE 'Asia/Jerusalem')::date;
