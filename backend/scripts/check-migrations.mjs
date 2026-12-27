import { readdir } from 'node:fs/promises';
import { neon } from '@neondatabase/serverless';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');

const migrations = (await readdir(new URL('../db/migrations/', import.meta.url)))
  .filter((name) => name.endsWith('.sql'))
  .sort();
const sql = neon(url);
const [ledger] = await sql`SELECT to_regclass('schema_migrations') IS NOT NULL AS exists`;
const applied = ledger.exists ? await sql`SELECT name FROM schema_migrations` : [];
const recorded = new Set(applied.map(({ name }) => name));
const missing = migrations.filter((name) => !recorded.has(name));

if (missing.length) {
  console.error('Missing database migrations: ' + missing.join(', '));
  process.exitCode = 1;
} else {
  console.log('All required database migrations are applied.');
}
