-- Sample data for a fresh development or test database. Safe to run again.
INSERT INTO members (id, name, household_id, opening_balance, is_admin) VALUES
  ('noa', 'נועה', 'herzl12', 120, true), ('itai', 'איתי', 'herzl12', 95, false), ('maya', 'מאיה', 'herzl12', 80, false)
ON CONFLICT (id) DO NOTHING;
-- >>
INSERT INTO tasks (title, category, complexity, points, status, published_by, claimed_by, household_id)
SELECT * FROM (VALUES
  ('ניקוי יסודי של האמבטיה', 'cleaning', 'high', 35, 'open', 'noa', NULL, 'herzl12'),
  ('קניות שבועיות בסופר', 'shopping', 'high', 25, 'open', 'itai', NULL, 'herzl12'),
  ('תשלום ארנונה', 'bills', 'medium', 20, 'claimed', 'noa', 'maya', 'herzl12')
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM tasks);
