import type { SupabaseClient } from '@supabase/supabase-js';
import { AccountFailure, validEmail, validPassword } from './account-model.ts';

export function createAccountActions(
  client: Pick<SupabaseClient, 'auth'> | null,
  redirectTo: string,
) {
  function auth() {
    if (!client) throw new AccountFailure('unavailable');
    return client.auth;
  }
  function credentials(email: string, password?: string) {
    if (!validEmail(email)) throw new AccountFailure('email');
    if (password !== undefined && !validPassword(password))
      throw new AccountFailure('password');
    return email.trim().toLowerCase();
  }
  let callback: { code: string; promise: Promise<boolean> } | null = null;
  return {
    async signIn(email: string, password: string) {
      const normalized = credentials(email);
      if (!password) throw new AccountFailure('password');
      const { data, error } = await auth().signInWithPassword({
        email: normalized,
        password,
      });
      if (error) throw error;
      if (!data.session) throw new AccountFailure('session');
    },
    async signUp(email: string, password: string) {
      const normalized = credentials(email, password);
      const { data, error } = await auth().signUp({
        email: normalized,
        password,
        options: { emailRedirectTo: redirectTo },
      });
      if (error) throw error;
      return { needsConfirmation: !data.session };
    },
    async resend(email: string) {
      const normalized = credentials(email);
      const { error } = await auth().resend({
        type: 'signup',
        email: normalized,
        options: { emailRedirectTo: redirectTo },
      });
      if (error) throw error;
    },
    async recover(email: string) {
      const normalized = credentials(email);
      const { error } = await auth().resetPasswordForEmail(normalized, {
        redirectTo,
      });
      if (error) throw error;
    },
    async updatePassword(password: string) {
      if (!validPassword(password)) throw new AccountFailure('password');
      const api = auth();
      const session = await api.getSession();
      if (session.error) throw session.error;
      if (!session.data.session) throw new AccountFailure('session');
      const { error } = await api.updateUser({ password });
      if (error) throw error;
    },
    async signOut() {
      callback = null;
      const { error } = await auth().signOut({ scope: 'local' });
      if (error) throw error;
    },
    async oauth(provider: 'google' | 'apple') {
      const { data, error } = await auth().signInWithOAuth({
        provider,
        options: { redirectTo, skipBrowserRedirect: true },
      });
      if (error) throw error;
      if (!data.url) throw new AccountFailure('generic');
      return data.url;
    },
    complete(code: string, flowId?: string) {
      if (callback?.code === code) return callback.promise;
      const promise = (async () => {
        const { data, error } = await auth().exchangeCodeForSession(
          code,
          flowId ? { flowId } : undefined,
        );
        if (error) throw error;
        if (!data.session) throw new AccountFailure('session');
        return 'redirectType' in data && data.redirectType === 'recovery';
      })();
      callback = { code, promise };
      return promise;
    },
  };
}
