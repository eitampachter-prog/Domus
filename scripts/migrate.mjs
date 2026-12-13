// Applies db/schema.sql and db/seed.sql. Both are safe to run again.
// Uses Neon's HTTPS driver, so it works where port 5432 is blocked.
import { readFile } from 'node:fs/promises';
import { neon } from '@neondatabase/serverless';

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');
const sql = neon(url);

for (const file of ['db/schema.sql', 'db/seed.sql']) {
  const text = await readFile(file, 'utf8');
  const statements = text.replace(/^--.*$/gm, '').split(';').map((s) => s.trim()).filter(Boolean);
  await sql.transaction(statements.map((s) => sql.query(s)));
  console.log(`applied ${file} (${statements.length} statements)`);
}

const [counts] = await sql`
  SELECT (SELECT count(*) FROM members)::int AS members,
         (SELECT count(*) FROM tasks)::int AS tasks`;
console.log(counts);
