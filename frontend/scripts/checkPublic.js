// Fails the build when frontend/public/ holds anything not on the allow-list. Everything in public/ is copied
// into dist/ and served as a static file, bypassing the API's publish filter (this is how an unpublished-songs
// file once leaked). Add a name here only for an asset that is meant to be public.
import { readdirSync } from 'node:fs';
import process from 'node:process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ALLOWED = ['favicon.svg', 'apple-touch-icon.png', 'share.png'];

const publicDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const extra = readdirSync(publicDir).filter((name) => !ALLOWED.includes(name));

if (extra.length > 0) {
  console.error(`frontend/public/ holds files that are not on the allow-list: ${extra.join(', ')}`);
  console.error('Everything in public/ is served to every visitor. Remove the file, or add it to ALLOWED in scripts/checkPublic.js if it is meant to be public.');
  process.exit(1);
}
console.log('frontend/public/ is clean.');
