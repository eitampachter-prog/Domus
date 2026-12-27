-- Preserve existing evidence and fail deployment if duplicate attachments need reconciliation.
CREATE UNIQUE INDEX tasks_after_photo_once ON tasks (after_photo_id);
