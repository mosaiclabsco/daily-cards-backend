import test from 'node:test';
import assert from 'node:assert/strict';
import { createAccountActions } from '../src/lib/account-actions.ts';
import {
  accountIssue,
  callbackCode,
  validEmail,
  validPassword,
} from '../src/lib/account-model.ts';
import { deleteAccount } from '../src/lib/account-deletion.ts';

test('email validation trims but rejects malformed addresses; password is never trimmed', () => {
  assert.equal(validEmail(' person@example.test '), true);
  for (const email of ['a', 'a@', 'a b@example.test', '@example.test'])
    assert.equal(validEmail(email), false);
  assert.equal(validPassword('abcdefgh'), true);
  assert.equal(validPassword('short'), false);
});
test('missing Supabase cannot create an apparent session or success', async () => {
  const actions = createAccountActions(null, 'dailycards://account/callback');
  for (const operation of [
    () => actions.signIn('a@b.test', 'password'),
    () => actions.signUp('a@b.test', 'password'),
    () => actions.recover('a@b.test'),
    () => actions.signOut(),
    () => actions.oauth('google'),
    () => actions.complete('code'),
  ])
    await assert.rejects(
      operation,
      (error) => accountIssue(error) === 'unavailable',
    );
});
test('bad credentials are rejected before any client request', async () => {
  const actions = createAccountActions({}, 'dailycards://account/callback');
  await assert.rejects(
    () => actions.signUp('bad', 'password'),
    (error) => accountIssue(error) === 'email',
  );
  await assert.rejects(
    () => actions.signUp('a@b.test', 'short'),
    (error) => accountIssue(error) === 'password',
  );
});
test('callbacks require one authorization code and reject provider errors and arrays', () => {
  assert.deepEqual(callbackCode({ code: 'code', sb_flow_id: 'flow' }), {
    code: 'code',
    flowId: 'flow',
  });
  for (const value of [
    {},
    { code: ['a', 'b'] },
    { code: 'a', error: 'denied' },
    { code: 'a', sb_flow_id: ['a'] },
    { code: 'x'.repeat(2049) },
  ])
    assert.throws(() => callbackCode(value));
  assert.throws(() =>
    callbackCode({ access_token: 'untrusted', refresh_token: 'untrusted' }),
  );
});
test('errors map to bounded UI messages rather than raw server content', () => {
  assert.equal(accountIssue({ code: 'invalid_credentials' }), 'credentials');
  assert.equal(accountIssue({ code: 'email_not_confirmed' }), 'unconfirmed');
  assert.equal(accountIssue({ status: 429 }), 'rateLimit');
  assert.equal(accountIssue({ name: 'AuthRetryableFetchError' }), 'network');
  assert.equal(accountIssue({ message: 'sensitive details' }), 'generic');
});
test('deletion refuses missing config, unsafe origin and unsigned user before HTTP', async () => {
  const request = () => {
    throw Error('must not request');
  };
  for (const url of [
    undefined,
    'http://example.test',
    'https://user:pass@example.test',
    'https://example.test/subpath',
    'not a URL',
  ])
    await assert.rejects(() => deleteAccount({}, url, request));
  const client = {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
    },
  };
  await assert.rejects(
    () => deleteAccount(client, 'https://example.test', request),
    (error) => accountIssue(error) === 'session',
  );
});
test('deletion sends only current bearer token, and signs out only after server acknowledgment', async () => {
  let signedOut = 0;
  const client = {
    auth: {
      getSession: async () => ({
        data: { session: { access_token: 'synthetic-token' } },
        error: null,
      }),
      signOut: async () => {
        signedOut++;
        return { error: null };
      },
    },
  };
  let received;
  await deleteAccount(client, 'https://example.test', async (url, options) => {
    received = { url: String(url), options };
    return { status: 204 };
  });
  assert.equal(received.url, 'https://example.test/api/account/delete');
  assert.equal(
    received.options.headers.Authorization,
    'Bearer synthetic-token',
  );
  assert.equal(received.options.body, undefined);
  assert.equal(received.options.redirect, 'error');
  assert.equal(signedOut, 1);
  await assert.rejects(() =>
    deleteAccount(client, 'https://example.test', async () => ({
      status: 500,
    })),
  );
  assert.equal(signedOut, 1);
});
