import test from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { createAccountActions } from '../src/lib/account-actions.ts';
import { accountIssue } from '../src/lib/account-model.ts';
import { deleteAccount } from '../src/lib/account-deletion.ts';
const base = process.env.ACCOUNT_SIMULATION_URL;

test(
  'account actions through the actual Supabase SDK and local HTTP fixture',
  { skip: !base },
  async () => {
    const offset = (await (await fetch(`${base}/test/requests`)).json()).length;
    const storage = new Map();
    const client = createClient(base, 'synthetic-publishable-key', {
      auth: {
        flowType: 'pkce',
        detectSessionInUrl: false,
        autoRefreshToken: false,
        storage: {
          getItem: (key) => storage.get(key) ?? null,
          setItem: (key, value) => storage.set(key, value),
          removeItem: (key) => storage.delete(key),
        },
      },
    });
    const actions = createAccountActions(
      client,
      'dailycards://account/callback',
    );
    try {
      assert.deepEqual(
        await actions.signUp(' Person@example.test ', 'long-password'),
        { needsConfirmation: true },
      );
      assert.equal((await client.auth.getSession()).data.session, null);
      await actions.resend('person@example.test');
      await assert.rejects(
        () => actions.signIn('person@example.test', 'incorrect'),
        (error) => accountIssue(error) === 'credentials',
      );
      await assert.rejects(
        () => actions.signIn('limited@example.test', 'long-password'),
        (error) => accountIssue(error) === 'rateLimit',
      );
      await actions.signIn('person@example.test', 'long-password');
      assert.equal(
        (await client.auth.getSession()).data.session.user.email,
        'person@example.test',
      );
      await actions.signOut();
      assert.equal((await client.auth.getSession()).data.session, null);
      await actions.recover('person@example.test');
      const a = actions.complete('recovery-code');
      const b = actions.complete('recovery-code');
      assert.equal(a, b);
      assert.equal(await a, true);
      await actions.updatePassword('another-long-password');
      await deleteAccount(client, new URL(base).origin, (url, init) =>
        fetch(`${base}${new URL(url).pathname}`, init),
      );
      assert.equal((await client.auth.getSession()).data.session, null);
      await actions.recover('person@example.test');
      await assert.rejects(
        () => actions.complete('expired'),
        (error) => accountIssue(error) === 'expired',
      );
      const requests = (
        await (await fetch(`${base}/test/requests`)).json()
      ).slice(offset);
      assert.ok(
        requests.some((r) => r.path === '/auth/v1/signup' && r.hasChallenge),
      );
      assert.equal(requests.filter((r) => r.grant === 'pkce').length, 2);
      assert.ok(
        requests.filter((r) => r.grant === 'pkce').every((r) => r.hasVerifier),
      );
      assert.ok(
        requests.some(
          (r) =>
            r.path === '/api/account/delete' &&
            r.hasAuthorization &&
            !r.hasUserId,
        ),
      );
    } finally {
      await client.auth.signOut({ scope: 'local' });
      client.auth.stopAutoRefresh();
    }
  },
);
