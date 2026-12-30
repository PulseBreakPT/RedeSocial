import test from 'node:test';
import assert from 'node:assert/strict';
import {cdpCommandError} from './cdp-command-error.mjs';

test('reports only the locally selected method and numeric protocol code', () => {
  const error = cdpCommandError('Input.dispatchTouchEvent', {
    code: -32602, message: 'synthetic secret', data: {cookie: 'synthetic bearer'},
  });
  assert.equal(error.message, 'CDP command failed: method=Input.dispatchTouchEvent code=-32602.');
  assert(!error.stack.includes('synthetic'));
  assert.equal(error.cause, undefined);
});

test('rejects unknown method identifiers and non-integer or out-of-range codes', () => {
  for (const code of ['-32000', 'synthetic secret', {}, NaN, 1.5, 2147483648, -2147483649, undefined]) {
    assert.equal(cdpCommandError('synthetic token', {code}).message,
      'CDP command failed: method=unknown code=unknown.');
  }
  assert.equal(cdpCommandError('Runtime.evaluate', undefined).message,
    'CDP command failed: method=Runtime.evaluate code=unknown.');
});

test('reports distinct methods for common fixture operations without changing failure semantics', () => {
  for (const method of ['Runtime.evaluate', 'Page.reload', 'Network.getAllCookies', 'Input.dispatchMouseEvent']) {
    assert.throws(() => { throw cdpCommandError(method, {code: -32000}); },
      {message: `CDP command failed: method=${method} code=-32000.`});
  }
});
