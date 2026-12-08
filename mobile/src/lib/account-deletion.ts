import type { SupabaseClient } from '@supabase/supabase-js';
import { AccountFailure } from './account-model.ts';

export async function deleteAccount(
  client: Pick<SupabaseClient, 'auth'> | null,
  backendUrl: string | undefined,
  request: typeof fetch = fetch,
) {
  if (!client || !backendUrl) throw new AccountFailure('unavailable');
  let url: URL;
  try {
    url = new URL(backendUrl);
  } catch {
    throw new AccountFailure('unavailable');
  }
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== '/' ||
    (url.protocol !== 'https:' &&
      !(
        url.protocol === 'http:' &&
        ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
      ))
  )
    throw new AccountFailure('unavailable');
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  if (!data.session) throw new AccountFailure('session');
  const response = await request(new URL('/api/account/delete', url), {
    method: 'POST',
    headers: { Authorization: `Bearer ${data.session.access_token}` },
    redirect: 'error',
  });
  if (response.status !== 204)
    throw new AccountFailure(response.status === 401 ? 'session' : 'generic');
  const { error: signOutError } = await client.auth.signOut({ scope: 'local' });
  return { needsLocalSignOut: !!signOutError };
}
