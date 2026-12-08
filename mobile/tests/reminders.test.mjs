import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createReminderController,
  REMINDER_MARKER,
  validReminderTime,
} from '../src/lib/reminder-controller.ts';

function fixture({
  allowed = true,
  canAskAgain = true,
  supported = true,
} = {}) {
  let items = [{ identifier: 'foreign', data: { marker: 'other' } }];
  let counter = 0;
  const calls = [];
  const failures = new Set();
  const adapter = {
    supported,
    prepare: async () => {
      calls.push('prepare');
    },
    permission: async (request) => {
      calls.push(request ? 'request' : 'check');
      return { allowed, canAskAgain };
    },
    list: async () => items,
    schedule: async (kind, time) => {
      if (failures.has('schedule')) throw Error();
      const identifier = String(++counter);
      items.push({ identifier, data: { marker: REMINDER_MARKER, kind, time } });
      return identifier;
    },
    cancel: async (id) => {
      if (failures.has(id)) throw Error();
      calls.push(`cancel:${id}`);
      items = items.filter((item) => item.identifier !== id);
    },
  };
  return {
    service: createReminderController(adapter),
    adapter,
    calls,
    failures,
    items: () => items,
    deny: () => {
      allowed = false;
    },
  };
}

test('inspect reads OS state without requesting or creating reminders', async () => {
  const f = fixture();
  await f.service.inspect();
  assert.equal(f.service.snapshot().status, 'off');
  assert.deepEqual(f.calls, []);
  assert.equal(f.items().length, 1);
});
test('enable and change time leave one owned reminder and preserve foreign schedules', async () => {
  const f = fixture();
  assert.equal((await f.service.configure('08:00')).ok, true);
  assert.equal((await f.service.configure('18:30')).ok, true);
  assert.equal(f.items().length, 2);
  assert.deepEqual(f.service.snapshot(), { status: 'active', time: '18:30' });
  assert.ok(!f.calls.includes('request'));
  assert.ok(!f.calls.includes('cancel:foreign'));
});
test('permission request only follows explicit activation, denial does not schedule', async () => {
  const f = fixture({ allowed: false });
  await f.service.inspect();
  assert.equal((await f.service.configure('08:00')).error, 'permission');
  assert.equal(f.calls.filter((x) => x === 'request').length, 1);
  assert.equal(f.items().length, 1);
});
test('permanently denied permission does not prompt again', async () => {
  const f = fixture({ allowed: false, canAskAgain: false });
  await f.service.configure('08:00');
  assert.ok(!f.calls.includes('request'));
});
test('failed replacement retains existing schedule', async () => {
  const f = fixture();
  await f.service.configure('08:00');
  f.failures.add('schedule');
  assert.equal((await f.service.configure('09:00')).ok, false);
  assert.equal(f.service.snapshot().time, '08:00');
  assert.equal(f.items().length, 2);
});
test('failed old cancellation rolls back newly created reminder', async () => {
  const f = fixture();
  await f.service.configure('08:00');
  f.failures.add('1');
  assert.equal((await f.service.configure('09:00')).ok, false);
  assert.equal(f.service.snapshot().time, '08:00');
  assert.equal(f.items().length, 2);
});
test('disable cancels owned daily and test schedules without permission prompt', async () => {
  const f = fixture();
  await f.service.configure('00:00');
  await f.service.test();
  f.calls.length = 0;
  assert.equal((await f.service.configure(null)).ok, true);
  assert.equal(f.items().length, 1);
  assert.equal(f.service.snapshot().status, 'off');
  assert.ok(!f.calls.includes('request'));
});
test('concurrent updates serialize and do not duplicate daily schedule', async () => {
  const f = fixture();
  await Promise.all([
    f.service.configure('08:00'),
    f.service.configure('12:00'),
    f.service.configure('18:00'),
  ]);
  assert.equal(f.items().length, 2);
  assert.equal(f.service.snapshot().time, '18:00');
});
test('test scheduling replaces previous test only and never requests permission', async () => {
  const f = fixture();
  await f.service.configure('08:00');
  await f.service.test();
  await f.service.test();
  assert.equal(f.items().length, 3);
  f.deny();
  assert.equal((await f.service.test()).error, 'permission');
  assert.ok(!f.calls.includes('request'));
});
test('revoked permission is reflected without removing the schedule', async () => {
  const f = fixture();
  await f.service.configure('08:00');
  f.deny();
  await f.service.inspect();
  assert.equal(f.service.snapshot().status, 'blocked');
  assert.equal(f.items().length, 2);
});
test('unsupported platform and invalid times never call adapter', async () => {
  const f = fixture({ supported: false });
  assert.equal((await f.service.configure('08:00')).error, 'unsupported');
  assert.equal((await f.service.test()).error, 'unsupported');
  assert.deepEqual(f.calls, []);
  const g = fixture();
  for (const time of ['24:00', '8:00', '08:60', 'no'])
    assert.equal((await g.service.configure(time)).error, 'invalidTime');
  assert.deepEqual(g.calls, []);
  assert.ok(validReminderTime('23:59'));
  assert.ok(validReminderTime('00:00'));
});
test('subscribers are notified only on state changes and can unsubscribe', async () => {
  const f = fixture();
  let count = 0;
  const unsubscribe = f.service.subscribe(() => count++);
  await f.service.inspect();
  const snapshot = f.service.snapshot();
  await f.service.inspect();
  assert.equal(snapshot, f.service.snapshot());
  assert.equal(count, 1);
  unsubscribe();
  await f.service.configure('08:00');
  assert.equal(count, 1);
});
