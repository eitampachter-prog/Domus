-- An appeal is a dispute between the person who published a chore and the person who did it.
-- It goes to an arbiter: a household member who is neither of them.
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS arbiter_id text REFERENCES members(id);
-- >>
ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_arbiter_check;
-- >>
ALTER TABLE tasks ADD CONSTRAINT tasks_arbiter_check CHECK (arbiter_id IS NULL OR (arbiter_id <> published_by AND arbiter_id IS DISTINCT FROM claimed_by));
-- >>
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS arbiter_note text CHECK (arbiter_note IS NULL OR char_length(arbiter_note) <= 200);
-- >>
CREATE INDEX IF NOT EXISTS tasks_arbiter_idx ON tasks (arbiter_id) WHERE arbiter_id IS NOT NULL;
