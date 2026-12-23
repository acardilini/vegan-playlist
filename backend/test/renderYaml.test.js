'use strict';
// render.yaml is read as plain text on purpose (no YAML library): the checks are about which words are in it.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const file = path.join(__dirname, '..', '..', 'render.yaml');
const text = () => fs.readFileSync(file, 'utf8');

test('render.yaml names the service, health check and deploy trigger', () => {
  const t = text();
  for (const needle of ['runtime: node', 'healthCheckPath: /api/test', 'autoDeployTrigger: commit', 'name: vegan-playlist-db', 'databaseName: vegan_playlist']) {
    assert.ok(t.includes(needle), `missing: ${needle}`);
  }
});

test('render.yaml sets the runtime variables the server reads', () => {
  const t = text();
  for (const key of ['SERVE_FRONTEND', 'HOST', 'TRUST_PROXY', 'DB_SSL', 'DB_STATEMENT_TIMEOUT_MS', 'NODE_VERSION', 'DB_USER', 'DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_PASSWORD']) {
    assert.ok(new RegExp(`key: ${key}\\b`).test(t), `missing env var: ${key}`);
  }
  assert.ok(t.includes('value: private'), 'DB_SSL must be private');
  assert.ok(t.includes('value: vegan_playlist_web'), 'the service connects as the restricted role');
});

test('both the service and the database are in Singapore', () => {
  assert.strictEqual((text().match(/region: singapore/g) || []).length, 2);
});

test('the build and start commands are the ones the site needs', () => {
  const t = text();
  const build = t.split('\n').find((l) => l.includes('buildCommand:')) || '';
  assert.ok(build.includes('--prefix frontend ci --include=dev'), 'frontend install keeps dev dependencies (Vite)');
  assert.ok(build.includes('--prefix frontend run build'));
  assert.ok(build.includes('--prefix backend ci --omit=dev'));
  assert.ok(t.includes('startCommand: node backend/server.js'));
});

test('the database password is asked for in the dashboard, never written here', () => {
  const t = text();
  const i = t.indexOf('key: DB_PASSWORD');
  assert.ok(i >= 0);
  assert.ok(/sync: false/.test(t.slice(i, i + 80)), 'DB_PASSWORD must be sync: false');
});

test('render.yaml carries no admin, secret or cost-guard setting', () => {
  const t = text();
  for (const forbidden of [
    'ENABLE_ADMIN', 'SUBMISSIONS_ENABLED', 'SUGGESTIONS_ENABLED', 'TURNSTILE', 'CORS_ALLOWED_ORIGINS', 'ADMIN_PASSWORD', 'ADMIN_SESSION_SECRET',
    'SPOTIFY', 'YOUTUBE',
    // cost guards live in the dashboard so rolling one back is a setting change a Blueprint sync cannot overwrite
    'HEAVY_LIMIT_PER_MIN', 'BANDWIDTH_BUDGET_MB', 'BANDWIDTH_BUDGET_MODE', 'CDN_CACHE',
  ]) {
    assert.ok(!t.includes(forbidden), `must not contain: ${forbidden}`);
  }
});
