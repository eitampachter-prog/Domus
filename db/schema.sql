CREATE TABLE IF NOT EXISTS members (
  id              text PRIMARY KEY,
  name            text NOT NULL,
  opening_balance integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tasks (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title        text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  category     text NOT NULL CHECK (category IN ('cleaning', 'shopping', 'bills')),
  complexity   text NOT NULL CHECK (complexity IN ('low', 'medium', 'high')),
  points       integer NOT NULL CHECK (points > 0),
  status       text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'claimed', 'completed')),
  published_by text NOT NULL REFERENCES members(id),
  claimed_by   text REFERENCES members(id),
  created_at   timestamptz NOT NULL DEFAULT now(),
  CHECK (claimed_by IS DISTINCT FROM published_by),
  CHECK ((status = 'open') = (claimed_by IS NULL))
);

-- UNIQUE(task_id): a task can credit points only once.
CREATE TABLE IF NOT EXISTS points_ledger (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  task_id    integer NOT NULL UNIQUE REFERENCES tasks(id),
  member_id  text NOT NULL REFERENCES members(id),
  points     integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Links a household member to a Neon Auth account (one account, one member).
ALTER TABLE members ADD COLUMN IF NOT EXISTS user_id text UNIQUE;
