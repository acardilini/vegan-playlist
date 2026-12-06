// Fails when the built bundle contains the backend's ADMIN_PASSWORD. Prints only "ok" or the file name:
// the password itself is never printed, and nothing here is written anywhere.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';

const here = dirname(fileURLToPath(import.meta.url));
const envPath = join(here, '..', '..', 'backend', '.env');
const assets = join(here, '..', 'dist', 'assets');

function passwordFromEnv() {
  if (!existsSync(envPath)) return null;
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = /^\s*ADMIN_PASSWORD\s*=\s*(.*)$/.exec(line);
    if (m) return m[1].trim().replace(/^(['"])(.*)\1$/, '$2');
  }
  return null;
}

const password = passwordFromEnv();
if (!password) {
  console.error('FAIL: could not read ADMIN_PASSWORD from backend/.env, so the bundle cannot be checked');
  process.exit(1);
}
if (!existsSync(assets)) {
  console.error('FAIL: no dist/assets folder; run npm run build first');
  process.exit(1);
}

const hits = readdirSync(assets)
  .filter((f) => f.endsWith('.js'))
  .filter((f) => readFileSync(join(assets, f), 'utf8').includes(password));

if (hits.length > 0) {
  for (const f of hits) console.error(`FAIL: password found in ${f}`);
  process.exit(1);
}
console.log('ok');
