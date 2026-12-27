ALTER TABLE tasks
  ADD COLUMN verification_token uuid,
  ADD COLUMN verification_deadline timestamptz,
  ADD COLUMN verification_prior_status text,
  ADD COLUMN verification_prior_photo_id uuid REFERENCES photos(id),
  ADD COLUMN verification_prior_note text;
