// Runs the backend tests on a temporary Neon branch, then deletes the branch.
// Needs the Neon CLI and a prior `neon link` at the repository root.
import { execFileSync, spawnSync } from 'node:child_process';

const root = new URL('../../', import.meta.url);
const name = `test-${Date.now()}`;
const neon = (...args) => execFileSync('neon', args, { cwd: root, encoding: 'utf8', shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
let status = 1;

try {
  const expires = new Date(Date.now() + 24 * 3600e3).toISOString().replace(/\.\d+Z$/, 'Z');
  neon('branches', 'create', '--name', name, '--expires-at', expires);
  const url = neon('connection-string', name, '--pooled').trim().split(/\s+/).pop();
  const env = { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url };
  for (const args of [['scripts/migrate.mjs'], ['--test', '--test-concurrency=1', 'tests/*.test.mjs']]) {
    status = spawnSync(process.execPath, args, { env, stdio: 'inherit' }).status ?? 1;
    if (status !== 0) break;
  }
} finally {
  try { neon('branches', 'delete', name); console.log(`deleted test branch ${name}`); }
  catch { console.error(`could not delete test branch ${name}; it expires in 24 hours`); }
}
process.exit(status);
