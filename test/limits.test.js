import test from 'node:test';
import assert from 'node:assert/strict';
import { readRequestBody } from '../index.js';
import { MAX_BODY_BYTES } from '../lib/limits.js';

async function* streamOf(...parts) {
  for (const part of parts) yield Buffer.from(part, 'utf8');
}

test('readRequestBody enforces a byte cap and tags overflow as 413', async () => {
  assert.equal(await readRequestBody(streamOf('hello'), 10), 'hello');
  assert.equal(await readRequestBody(streamOf('1234', '5678'), 8), '12345678');
  await assert.rejects(
    () => readRequestBody(streamOf('123456', '789'), 8),
    (error) => error.status === 413 && error.code === 'BODY_TOO_LARGE' && /too large/.test(error.message)
  );
  assert.equal(MAX_BODY_BYTES, 5 * 1024 * 1024);
});
