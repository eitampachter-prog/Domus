ALTER TABLE tasks ADD COLUMN IF NOT EXISTS publish_request_key uuid;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS publish_request_payload jsonb;

CREATE UNIQUE INDEX IF NOT EXISTS tasks_publish_request_once
  ON tasks (household_id, published_by, publish_request_key)
  WHERE publish_request_key IS NOT NULL;
