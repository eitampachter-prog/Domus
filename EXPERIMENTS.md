# Household experiments

Deploy only with the matching frontend and backend on an isolated database.
Run the existing backend migration script first. Migration 005 requires unique
before-photo IDs. Migration 006 computes a stored SHA-256 fingerprint for each
existing photo, so allow for a table rewrite and test on a database branch.
The ledger now permits one row per participant per task. Do not roll back to
a single-recipient schema after shared awards without reconciling those rows.

- Points are fixed by chore type and complexity (spec.md 5.1, 6). Migration
  010 turns the waiting bonus and the price votes off for every home,
  including chores already waiting. The next item describes both only for a
  platform admin who turns them on in /admin.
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

## Developer console

Apply migration 008 before updating either service. Use a registered member
whose Neon Auth ID is in DOMUS_ADMIN_IDS. Developers cannot suspend each
other. A suspension blocks future authenticated application API requests
without deleting the identity, household or ledger. Access changes, incident
closures and demand settings are recorded atomically in admin_log.

Set DOMUS_PRICE_MODEL to the exact configured AI model plus the two decimal
rates DOMUS_INPUT_USD_PER_MILLION and DOMUS_OUTPUT_USD_PER_MILLION. The
estimate covers reported input and output tokens only, excluding credits,
discounts and special pricing. Missing rates or usage leave cost unknown.
No calls are made to fetch billing data. Demo and manual paths are excluded.

The activity and provider reports cover rolling 7, 30 or 60 day windows.
Usage starts at deployment. Incidents group server errors by operation and
HTTP status until marked handled. No prompt, photo or error body is stored
in these tables. Log delivery is best effort during database outages.
The people list contains all registered household members. Audit displays
the last 50 changes. Tables have no automatic expiry. Set a retention policy
and review administrator access before a production rollout.

## Pilot rollout (009)

Apply 009 on a test branch first. Install backend dependencies with npm ci.
Deploy the API before the matching frontend. The public /features endpoint
only publishes booleans. Developer settings control new offers and actions.
Existing claims, deadlines, sharing commitments and repeating series persist.
Verify provider sign-in with test accounts before enabling any button.

- Google and Apple require their own provider configuration in Neon Auth.
  Register the provider callback shown by Neon and allow the frontend origin.
  Enable the magic link plugin and outbound email provider for passwordless
  sign-in. Each button starts disabled. Hiding a button does not revoke a
  provider. Keep password login available. Check identity linking before rollout.
- WhatsApp opens a share sheet with the existing household code. It does
  not send automatically. Treat the URL like the code. Rotate the household
  code to invalidate it. A 30-minute cookie carries it across authentication
  in the same browser. The recipient must confirm joining.
- PWA assets install over HTTPS. No private pages are cached offline.
  For browser notifications generate a VAPID pair with web-push, configure
  VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT on the API, and
  enable push in the console. Use a mailto or HTTPS contact. Never publish
  the private key. Opt in from settings on each device. Delivery is best
  effort and uses generic notifications. Unsubscribe on shared devices.
- Preferences sort dashboard tasks and highlight positive categories.
  Vacation suppresses alerts, new arbiter assignments and incoming offers.
  Existing responsibilities remain. Swap proposals expire on a task state
  change. Both participants must agree. Templates use fixed server pricing
  and manual review because there is no before photo.
- The monthly cap is an estimate based on recorded usage, not a provider
  spending guarantee. Missing rates or unpriced successful calls pause
  usage with a cap. In-flight requests, missing logs or errors can overshoot.
  A warning appears at 80%. The cap defaults to unset. Verification falls
  back to review and template creation remains possible when capped.
- The funnel starts at first authenticated API use, not identity creation.
  Last activity is sampled hourly. 14 days without a request is a retention
  signal. Appeal reversals cover disputed decisions only. Model reports
  compare recorded calls without issuing extra requests. CSV export is UTF-8
  daily aggregate counts only. Feedback text is visible to platform admins.
  Review data retention for visitors, feedback and subscriptions before launch.
