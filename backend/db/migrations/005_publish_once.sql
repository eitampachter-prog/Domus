-- Stop rather than deleting historical tasks if duplicate photo IDs already exist.
CREATE UNIQUE INDEX IF NOT EXISTS tasks_before_photo_once ON tasks (before_photo_id);
