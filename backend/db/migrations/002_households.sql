-- Households, photos, activity events, and the full task lifecycle from the spec.
CREATE TABLE IF NOT EXISTS households (
  id          text PRIMARY KEY,
  name        text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  invite_code text NOT NULL UNIQUE,
  created_at  timestamptz NOT NULL DEFAULT now()
);
-- >>
-- The sample household. Its invite code is random, so it is not in the repository.
INSERT INTO households (id, name, invite_code)
SELECT 'herzl12', 'דירת הרצל 12', upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8))
WHERE NOT EXISTS (SELECT 1 FROM households);
-- >>
ALTER TABLE members ADD COLUMN IF NOT EXISTS household_id text REFERENCES households(id);
-- >>
ALTER TABLE members ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false;
-- >>
ALTER TABLE members ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
-- >>
UPDATE members SET household_id = 'herzl12' WHERE household_id IS NULL;
-- >>
ALTER TABLE members ALTER COLUMN household_id SET NOT NULL;
-- >>
UPDATE members SET is_admin = true
WHERE id = (SELECT id FROM members WHERE household_id = 'herzl12' AND user_id IS NOT NULL ORDER BY created_at LIMIT 1);
-- >>
CREATE TABLE IF NOT EXISTS photos (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id text NOT NULL REFERENCES households(id),
  uploaded_by  text NOT NULL REFERENCES members(id),
  mime         text NOT NULL CHECK (mime IN ('image/jpeg', 'image/png', 'image/webp')),
  data         bytea NOT NULL CHECK (octet_length(data) <= 2097152),
  analysis     jsonb,
  created_at   timestamptz NOT NULL DEFAULT now()
);
-- >>
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS household_id text REFERENCES households(id);
-- >>
UPDATE tasks SET household_id = 'herzl12' WHERE household_id IS NULL;
-- >>
ALTER TABLE tasks ALTER COLUMN household_id SET NOT NULL;
-- >>
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS area text;
-- >>
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS before_photo_id uuid REFERENCES photos(id);
-- >>
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS after_photo_id uuid REFERENCES photos(id);
-- >>
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS appealed boolean NOT NULL DEFAULT false;
-- >>
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS verdict_note text;
-- >>
ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_status_check;
-- >>
ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_category_check;
-- >>
DO $$
DECLARE c record;
BEGIN
  FOR c IN SELECT conname FROM pg_constraint
           WHERE conrelid = 'tasks'::regclass AND contype = 'c'
             AND pg_get_constraintdef(oid) LIKE '%claimed_by IS NULL%'
  LOOP
    EXECUTE format('ALTER TABLE tasks DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;
-- >>
ALTER TABLE tasks ADD CONSTRAINT tasks_status_check CHECK (status IN
  ('open', 'claimed', 'pending_verification', 'needs_review', 'completed', 'rejected', 'cancelled'));
-- >>
ALTER TABLE tasks ADD CONSTRAINT tasks_category_check CHECK (category IN
  ('cleaning', 'shopping', 'bills', 'maintenance', 'other'));
-- >>
ALTER TABLE tasks ADD CONSTRAINT tasks_claim_check CHECK (status = 'cancelled' OR (status = 'open') = (claimed_by IS NULL));
-- >>
CREATE TABLE IF NOT EXISTS events (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  household_id text NOT NULL REFERENCES households(id),
  task_id      integer REFERENCES tasks(id),
  member_id    text REFERENCES members(id),
  type         text NOT NULL,
  note         text,
  created_at   timestamptz NOT NULL DEFAULT now()
);
-- >>
CREATE INDEX IF NOT EXISTS events_household_idx ON events (household_id, id DESC);
-- >>
CREATE INDEX IF NOT EXISTS tasks_household_idx ON tasks (household_id, status);
