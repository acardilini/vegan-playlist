import test from 'node:test';
import assert from 'node:assert/strict';
import { isSafeHttpUrl } from './safeUrl.js';

test('only absolute http and https links are safe', () => {
  for (const ok of ['https://a.com/x', 'http://a.com']) assert.equal(isSafeHttpUrl(ok), true, ok);
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'file:///c', '//a.com', '', 42, null, undefined, 'ftp://a.com', 'not a url', 'JaVaScRiPt:alert(1)', ' javascript:alert(1)']) {
    assert.equal(isSafeHttpUrl(bad), false, String(bad));
  }
});
