-- Deleting a whole home. Only its admin may do it, and it deletes the home for everyone in it.
-- The others are detached first, so leave_home finds nobody left and removes the home and its data.
-- Returns 'closed', or NULL when the caller is not the admin of a home.
CREATE OR REPLACE FUNCTION delete_home(p_uid text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  home text;
BEGIN
  SELECT household_id INTO home FROM members WHERE user_id = p_uid;
  PERFORM 1 FROM households WHERE id = home FOR UPDATE;
  PERFORM 1 FROM members WHERE user_id = p_uid AND household_id = home AND is_admin FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  UPDATE members SET user_id = NULL WHERE household_id = home AND user_id <> p_uid;
  RETURN leave_home(p_uid);
END $$;
