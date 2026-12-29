-- Leaving a home and deleting an account.
-- A member who left keeps their row, so finished chores and past months stay correct for the others.
-- left_at says when they left. former_user_id lets the same person delete their details later.
ALTER TABLE members ADD COLUMN IF NOT EXISTS left_at timestamptz;
-- >>
ALTER TABLE members ADD COLUMN IF NOT EXISTS former_user_id text;
-- >>
CREATE INDEX IF NOT EXISTS members_former_user_idx ON members (former_user_id) WHERE former_user_id IS NOT NULL;
-- >>
-- Neon Auth has no self-service deletion, so the login itself (name and email) is removed by the team.
-- Each row here is a login that waits for that.
CREATE TABLE IF NOT EXISTS account_deletions (
  uid          text PRIMARY KEY,
  requested_at timestamptz NOT NULL DEFAULT now()
);
-- >>
-- Returns 'left', 'closed' (nobody with an account remained, so the home was deleted) or NULL (no home).
CREATE OR REPLACE FUNCTION leave_home(p_uid text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  me members%ROWTYPE;
  home text;
  heir text;
  today date := (now() AT TIME ZONE 'Asia/Jerusalem')::date;
BEGIN
  SELECT household_id INTO home FROM members WHERE user_id = p_uid;
  -- One at a time: two people who leave together must not both count on the other to stay.
  PERFORM 1 FROM households WHERE id = home FOR UPDATE;
  SELECT * INTO me FROM members WHERE user_id = p_uid FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;

  IF NOT EXISTS (SELECT 1 FROM members WHERE household_id = home AND user_id IS NOT NULL AND id <> me.id) THEN
    DELETE FROM submissions WHERE task_id IN (SELECT id FROM tasks WHERE household_id = home);
    DELETE FROM points_ledger WHERE task_id IN (SELECT id FROM tasks WHERE household_id = home);
    DELETE FROM swaps WHERE sender IN (SELECT id FROM members WHERE household_id = home)
      OR recipient IN (SELECT id FROM members WHERE household_id = home);
    DELETE FROM events WHERE household_id = home;
    DELETE FROM tasks WHERE household_id = home;
    DELETE FROM guide_tips WHERE household_id = home;
    DELETE FROM subscriptions WHERE member_id IN (SELECT id FROM members WHERE household_id = home);
    DELETE FROM away_periods WHERE member_id IN (SELECT id FROM members WHERE household_id = home);
    DELETE FROM photos WHERE household_id = home;
    DELETE FROM members WHERE household_id = home;
    DELETE FROM households WHERE id = home;
    RETURN 'closed';
  END IF;

  -- The same reset as releasing a chore by hand. Chores that wait for a housemate's check stay.
  WITH released AS (
    UPDATE tasks SET status = 'open', claimed_by = NULL, after_photo_id = NULL, verdict_note = NULL, appealed = false,
      arbiter_id = NULL, arbiter_note = NULL, helpers = '{}', sharing = false,
      points = coalesce(base_points, points), available_at = now(), claimed_at = NULL, votes = '{}',
      verification_token = NULL, verification_deadline = NULL, verification_prior_status = NULL,
      verification_prior_photo_id = NULL, verification_prior_note = NULL
    WHERE household_id = home AND claimed_by = me.id AND status IN ('claimed', 'rejected', 'pending_verification')
    RETURNING id)
  INSERT INTO events (household_id, task_id, member_id, type) SELECT home, id, me.id, 'released' FROM released;
  UPDATE tasks SET helpers = array_remove(helpers, me.id)
    WHERE household_id = home AND status IN ('claimed', 'rejected') AND me.id = ANY(helpers);
  UPDATE tasks SET votes = votes - me.id WHERE household_id = home AND status = 'open' AND votes ? me.id;
  -- With no arbiter, any other member may decide.
  UPDATE tasks SET arbiter_id = NULL WHERE household_id = home AND arbiter_id = me.id AND status = 'needs_review';
  -- A dispute stays open while someone can still decide it. Otherwise the earlier approval stands.
  UPDATE tasks t SET status = 'completed', disputed_by = NULL
    WHERE household_id = home AND status = 'needs_review' AND disputed_by IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM members m WHERE m.household_id = home AND m.user_id IS NOT NULL AND NOT m.suspended
        AND m.id NOT IN (me.id, t.claimed_by, t.disputed_by) AND m.id <> ALL(t.helpers));

  DELETE FROM swaps WHERE me.id IN (sender, recipient);
  DELETE FROM subscriptions WHERE member_id = me.id;
  DELETE FROM away_periods WHERE member_id = me.id AND starts >= today;
  UPDATE away_periods SET ends = today - 1 WHERE member_id = me.id AND ends >= today;

  UPDATE members SET user_id = NULL, former_user_id = p_uid, left_at = now(), is_admin = false, vacation_until = NULL
    WHERE id = me.id;
  INSERT INTO events (household_id, member_id, type) VALUES (home, me.id, 'left_home');

  -- A home always has someone who can manage it.
  IF NOT EXISTS (SELECT 1 FROM members WHERE household_id = home AND is_admin AND user_id IS NOT NULL) THEN
    SELECT id INTO heir FROM members WHERE household_id = home AND user_id IS NOT NULL
      ORDER BY suspended, created_at, id LIMIT 1;
    UPDATE members SET is_admin = true WHERE id = heir;
    INSERT INTO events (household_id, member_id, type) VALUES (home, heir, 'became_admin');
  END IF;
  RETURN 'left';
END $$;
-- >>
-- Leaves the home, then removes what identifies the person in every home they were in: name, photos and
-- the notes they wrote. Points, chore titles and guide tips stay without the name, since the other
-- members' scores and chores rely on them.
CREATE OR REPLACE FUNCTION erase_account(p_uid text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  outcome text := leave_home(p_uid);
  mine text[];
  pictures uuid[];
BEGIN
  SELECT coalesce(array_agg(id), '{}') INTO mine FROM members WHERE former_user_id = p_uid;
  SELECT coalesce(array_agg(id), '{}') INTO pictures FROM photos WHERE uploaded_by = ANY(mine);

  -- Work that waits for a check cannot be checked without its photo, so it returns to the board.
  UPDATE tasks SET status = 'open', claimed_by = NULL, after_photo_id = NULL, verdict_note = NULL, appealed = false,
      arbiter_id = NULL, arbiter_note = NULL, helpers = '{}', sharing = false,
      points = coalesce(base_points, points), available_at = now(), claimed_at = NULL, votes = '{}'
    WHERE claimed_by = ANY(mine) AND status = 'needs_review' AND disputed_by IS NULL;
  UPDATE tasks SET before_photo_id = NULL WHERE before_photo_id = ANY(pictures);
  UPDATE tasks SET after_photo_id = NULL WHERE after_photo_id = ANY(pictures);
  UPDATE tasks SET verification_prior_photo_id = NULL WHERE verification_prior_photo_id = ANY(pictures);
  DELETE FROM submissions WHERE photo_id = ANY(pictures) OR member_id = ANY(mine);
  DELETE FROM photos WHERE id = ANY(pictures);

  UPDATE tasks t SET arbiter_note = NULL,
      verdict_note = CASE WHEN verdict_note IS DISTINCT FROM arbiter_note THEN verdict_note
        WHEN status = 'completed' THEN 'אושר בבדיקה אנושית' ELSE 'לא אושר בבדיקה אנושית' END
    WHERE arbiter_note IS NOT NULL AND (SELECT e.member_id FROM events e WHERE e.task_id = t.id
      AND e.type IN ('review_approved', 'review_rejected') ORDER BY e.id DESC LIMIT 1) = ANY(mine);
  DELETE FROM events WHERE member_id = ANY(mine) AND type = 'note';
  UPDATE events SET note = NULL WHERE member_id = ANY(mine) AND note IS NOT NULL;

  UPDATE members SET name = 'שותף לשעבר', preferences = '{}', avatar_photo_id = NULL, former_user_id = NULL
    WHERE id = ANY(mine);
  DELETE FROM visitors WHERE uid = p_uid;
  INSERT INTO account_deletions (uid) VALUES (p_uid) ON CONFLICT (uid) DO UPDATE SET requested_at = now();
  RETURN coalesce(outcome, 'none');
END $$;
