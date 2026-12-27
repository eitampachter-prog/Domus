-- The house guide: short notes about the home itself, such as where the main water valve is.
CREATE TABLE IF NOT EXISTS guide_tips (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  household_id text NOT NULL REFERENCES households(id),
  title        text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 60),
  body         text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  area         text CHECK (char_length(area) BETWEEN 1 AND 40),
  updated_by   text NOT NULL REFERENCES members(id),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
-- >>
CREATE INDEX IF NOT EXISTS guide_tips_household_idx ON guide_tips (household_id);
