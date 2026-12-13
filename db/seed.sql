INSERT INTO members (id, name, opening_balance) VALUES
  ('noa', 'נועה', 120), ('itai', 'איתי', 95), ('maya', 'מאיה', 80)
ON CONFLICT (id) DO NOTHING;

-- Sample tasks, inserted only into an empty table.
INSERT INTO tasks (title, category, complexity, points, status, published_by, claimed_by)
SELECT * FROM (VALUES
  ('ניקוי יסודי של האמבטיה', 'cleaning', 'high', 35, 'open', 'noa', NULL),
  ('קניות שבועיות בסופר', 'shopping', 'high', 25, 'open', 'itai', NULL),
  ('תשלום ארנונה', 'bills', 'medium', 20, 'claimed', 'noa', 'maya')
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM tasks);
