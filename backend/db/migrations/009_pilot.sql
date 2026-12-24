ALTER TABLE members ADD COLUMN IF NOT EXISTS vacation_until date,
  ADD COLUMN IF NOT EXISTS preferences jsonb NOT NULL DEFAULT '{}';
-- >>
ALTER TABLE offer_settings ADD COLUMN IF NOT EXISTS switches jsonb NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS budget_usd numeric(10,2);
-- >>
CREATE TABLE IF NOT EXISTS visitors (
  uid text PRIMARY KEY, first_seen timestamptz DEFAULT now(), last_seen timestamptz DEFAULT now()
);
-- >>
CREATE TABLE IF NOT EXISTS feedback (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, kind text NOT NULL,
 message text NOT NULL, created_at timestamptz DEFAULT now(), closed boolean DEFAULT false
);
-- >>
CREATE TABLE IF NOT EXISTS subscriptions (
 endpoint text PRIMARY KEY, member_id text NOT NULL REFERENCES members(id), keys jsonb NOT NULL
);
-- >>
CREATE TABLE IF NOT EXISTS swaps (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 offered integer REFERENCES tasks(id), wanted integer REFERENCES tasks(id),
 sender text REFERENCES members(id), recipient text REFERENCES members(id),
 created_at timestamptz DEFAULT now(), UNIQUE(offered,wanted)
);
-- >>
CREATE OR REPLACE FUNCTION clear_swaps() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 DELETE FROM swaps WHERE offered=NEW.id OR wanted=NEW.id;
 RETURN NEW;
END $$;
-- >>
DROP TRIGGER IF EXISTS expire_swaps ON tasks;
-- >>
CREATE TRIGGER expire_swaps AFTER UPDATE OF claimed_by,status,sharing,helpers ON tasks
 FOR EACH ROW EXECUTE FUNCTION clear_swaps();
-- >>
CREATE OR REPLACE FUNCTION exchange_tasks(request_id int, actor text, home text) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE s swaps%ROWTYPE;
BEGIN
 SELECT * INTO s FROM swaps WHERE id=request_id AND recipient=actor;
 IF NOT FOUND THEN RETURN false; END IF;
 PERFORM id FROM tasks WHERE id IN(s.offered,s.wanted) AND household_id=home AND status='claimed'
 AND NOT sharing AND cardinality(helpers)=0 AND NOT appealed
 AND ((id=s.offered AND claimed_by=s.sender AND published_by<>actor)
 OR (id=s.wanted AND claimed_by=actor AND published_by<>s.sender)) ORDER BY id FOR UPDATE;
 IF (SELECT count(*) FROM tasks WHERE id IN(s.offered,s.wanted) AND household_id=home
 AND status='claimed' AND NOT sharing AND cardinality(helpers)=0 AND NOT appealed
 AND ((id=s.offered AND claimed_by=s.sender AND published_by<>actor)
 OR (id=s.wanted AND claimed_by=actor AND published_by<>s.sender)))<>2 THEN RETURN false; END IF;
 DELETE FROM swaps WHERE id=request_id;
 IF NOT FOUND THEN RETURN false; END IF;
 UPDATE tasks SET claimed_by=CASE WHEN id=s.offered THEN actor ELSE s.sender END WHERE id IN(s.offered,s.wanted);
 INSERT INTO events(household_id,task_id,member_id,type) VALUES(home,s.offered,actor,'swapped'),(home,s.wanted,s.sender,'swapped');
 RETURN true;
END $$;
