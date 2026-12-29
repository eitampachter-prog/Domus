-- A housemate can dispute a chore that was already completed. disputed_by is set while the dispute
-- waits for a decision. disputed_at stays, so each chore can be disputed only once.
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS disputed_by text REFERENCES members(id);
-- >>
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS disputed_at timestamptz;
