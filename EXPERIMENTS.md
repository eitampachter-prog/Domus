# Household experiments

Deploy only with the matching frontend and backend on an isolated database.
Run the existing backend migration script first. Migration 005 requires unique
before-photo IDs. Migration 006 computes a stored SHA-256 fingerprint for each
existing photo, so allow for a table rewrite and test on a database branch.
The ledger now permits one row per participant per task. Do not roll back to
a single-recipient schema after shared awards without reconciling those rows.

- Apply migration 007 after 006. Unclaimed time is a proxy for demand.
  Each full 14 days adds 5% of base, capped at 20%. Recurring tasks carry
  up to 7 whole waiting days per completed occurrence (56 total). Pickup in
  under 24h removes 7 carried days for the next occurrence. Time spent
  working or awaiting review never counts. Waiting can still affect offers. Two or more
  non-publisher votes add their average adjustment (-10%, 0, +10%). Round
  to whole points, minimum 1, maximum floor(1.2 × base). A claim locks
  the current offer. Release restarts the clock and clears votes and helpers.
  Execution duration and deadlines do not change the award.
- The claimant opens participation and submits evidence. Helpers opt in
  before submission. Divide points equally with remainder in join order,
  claimant first. No participant may adjudicate the work.
- Recurrence schedules one successor on completion after 1, 7, 14 or 30
  days. The new deadline preserves the original calendar-day allowance
  in Jerusalem. A publisher can cancel the scheduled occurrence at home.
  No old before-photo is used for a new occurrence. Human review is required.
- Duplicate titles and identical photo files warn within the same household.
  Reuse of a completed after-photo requests human review. This does not
  detect edited images. Submission history starts after migration and records
  returned verdicts. Transport failures restore the previous evidence.
- In-app alerts use the household event stream, oldest unread first, 30 at
  a time. Marking the displayed batch read advances only the reader's cursor.
- Set DOMUS_ADMIN_IDS on the backend to comma-separated Neon Auth user IDs.
  Default access is empty. Household admins do not inherit developer access.
  /admin shows aggregate counts and controls the demand bonus for newly
  published or newly generated tasks. Existing offers retain their policy.
- With no AI provider on Railway production, verification requests human
  review. An explicit demo configuration is for demonstrations only.
