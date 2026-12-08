import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWriteQueue } from '../src/lib/local-write-queue.ts';

test('writes finish in mutation order and success waits for the storage acknowledgement', async () => {
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const events = [];
  let disk = 'initial';
  const enqueue = createWriteQueue(async (value) => {
    events.push(`start:${value}`);
    if (value === 'first') await gate;
    disk = value;
    events.push(`end:${value}`);
  });
  let acknowledged = false;
  const first = enqueue('first').then((result) => {
    acknowledged = true;
    return result;
  });
  const second = enqueue('latest');
  await Promise.resolve();
  assert.deepEqual(events, ['start:first']);
  assert.equal(disk, 'initial');
  assert.equal(acknowledged, false);
  release();
  assert.deepEqual(await Promise.all([first, second]), [true, true]);
  assert.equal(disk, 'latest');
  assert.deepEqual(events, [
    'start:first',
    'end:first',
    'start:latest',
    'end:latest',
  ]);
});

test('a failed write reports failure and a later retry can still persist the full snapshot', async () => {
  let disk = 'old';
  const enqueue = createWriteQueue(async (value) => {
    if (value === 'failed') throw new Error('Storage unavailable');
    disk = value;
  });
  assert.equal(await enqueue('failed'), false);
  assert.equal(disk, 'old');
  assert.equal(await enqueue('complete snapshot'), true);
  assert.equal(disk, 'complete snapshot');
});
