const { test } = require('node:test');
const assert = require('node:assert');
const { poolConfig } = require('../database/poolConfig');

const base = { DB_USER: 'u', DB_HOST: 'h', DB_NAME: 'n', DB_PASSWORD: 'p', DB_PORT: '5432' };

test('the default is the local setup: the five DB_* fields, no TLS, no timeout', () => {
  assert.deepStrictEqual(poolConfig(base), { user: 'u', host: 'h', database: 'n', password: 'p', port: '5432' });
});

test('DB_SSL=true turns on certificate-verified TLS, and only the exact word true does', () => {
  assert.deepStrictEqual(poolConfig({ ...base, DB_SSL: 'true' }).ssl, { rejectUnauthorized: true });
  for (const v of ['false', '1', 'TRUE', '', undefined]) assert.strictEqual(poolConfig({ ...base, DB_SSL: v }).ssl, undefined);
});

test('DB_SSL=private is encrypted but does not check the certificate (a hosted private network), and only the exact word private does', () => {
  assert.deepStrictEqual(poolConfig({ ...base, DB_SSL: 'private' }).ssl, { rejectUnauthorized: false });
  for (const v of ['PRIVATE', 'Private', 'private ', ' private', 'privat']) {
    assert.strictEqual(poolConfig({ ...base, DB_SSL: v }).ssl, undefined, JSON.stringify(v));
  }
});

test('DB_STATEMENT_TIMEOUT_MS sets the timeout; anything that is not a positive whole number is ignored', () => {
  assert.strictEqual(poolConfig({ ...base, DB_STATEMENT_TIMEOUT_MS: '15000' }).statement_timeout, 15000);
  for (const v of ['abc', '-1', '0', '1.5', '', undefined, '15s']) {
    assert.strictEqual(poolConfig({ ...base, DB_STATEMENT_TIMEOUT_MS: v }).statement_timeout, undefined, String(v));
  }
});
