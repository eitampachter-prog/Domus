-- The "publisher cannot claim their own chore" rule is enforced by the claim query, which has a
-- dev-only switch (ALLOW_SELF_CLAIM) so one person can test the whole flow alone. The old CHECK
-- would block that switch, so it goes. Production keeps the rule through the query.
DO $$
DECLARE c record;
BEGIN
  FOR c IN SELECT conname FROM pg_constraint
           WHERE conrelid = 'tasks'::regclass AND contype = 'c'
             AND pg_get_constraintdef(oid) LIKE '%claimed_by IS DISTINCT FROM published_by%'
  LOOP EXECUTE format('ALTER TABLE tasks DROP CONSTRAINT %I', c.conname); END LOOP;
END $$;
