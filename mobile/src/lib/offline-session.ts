import {
  cachedView,
  isTemporaryFailure,
  type OfflineStore,
} from "./offline-cache.ts";
export async function recoverOfflineOwner(
  store: OfflineStore,
  error: unknown,
  now = Date.now(),
) {
  if (!isTemporaryFailure(error)) return null;
  const owner = await store.lastOwner();
  const cache = owner ? await store.read(owner) : null;
  return cache && cachedView(cache, now) ? owner : null;
}
