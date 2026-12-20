// Applies db/migrations/*.sql in order and records them. Add --seed for sample data.
// Uses Neon's HTTPS driver, so it works where port 5432 is blocked.
import { readdir, readFile } from 'node:fs/promises';
import { neon } from '@neondatabase/serverless';

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');
const sql = neon(url);

const statementsOf = (text) =>
  text.split(/^-- >>\s*$/m).map((s) => s.replace(/^--.*$/gm, '').trim()).filter(Boolean);

await sql`CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`;
const done = new Set((await sql`SELECT name FROM schema_migrations`).map((r) => r.name));

for (const file of (await readdir('db/migrations')).filter((f) => f.endsWith('.sql')).sort()) {
  if (done.has(file)) { console.log(`skip    ${file}`); continue; }
  const statements = statementsOf(await readFile(`db/migrations/${file}`, 'utf8'));
  await sql.transaction([...statements.map((s) => sql.query(s)), sql`INSERT INTO schema_migrations (name) VALUES (${file})`]);
  console.log(`applied ${file} (${statements.length} statements)`);
}

if (process.argv.includes('--seed')) {
  const statements = statementsOf(await readFile('db/seed.sql', 'utf8'));
  await sql.transaction(statements.map((s) => sql.query(s)));
  console.log(`seeded (${statements.length} statements)`);
}
console.log((await sql`SELECT (SELECT count(*) FROM households)::int AS households, (SELECT count(*) FROM members)::int AS members, (SELECT count(*) FROM tasks)::int AS tasks`)[0]);
