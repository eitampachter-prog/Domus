-- Profile pictures of members and of the home. They are stored like any other photo,
-- so they stay private to the household. Deleting the photo leaves the initial letter.
ALTER TABLE members ADD COLUMN IF NOT EXISTS avatar_photo_id uuid REFERENCES photos(id) ON DELETE SET NULL;
-- >>
ALTER TABLE households ADD COLUMN IF NOT EXISTS photo_id uuid REFERENCES photos(id) ON DELETE SET NULL;
