import {
  cachedView,
  isTemporaryFailure,
  makeCache,
  type OfflineStore,
  type CachedData,
} from "./offline-cache.ts";
import type { LiveRepository, Snapshot } from "./live-data.ts";
export type SyncResult = {
  data: Snapshot;
  offline: boolean;
  cache: CachedData | null;
  cacheError: boolean;
  cached: boolean;
};
export async function synchronize(
  repo: LiveRepository,
  owner: string,
  store: OfflineStore,
  timezone?: string,
  current = () => true,
): Promise<SyncResult> {
  const ticket = store.begin(owner);
  let snapshot: Snapshot;
  try {
    snapshot = await repo.load();
    if (
      timezone &&
      snapshot.profile &&
      snapshot.profile.timezone !== timezone
    ) {
      await repo.saveProfile(snapshot.profile.relationship, {
        ...snapshot.profile,
        timezone,
      });
      snapshot = await repo.load();
    }
    if (!current()) throw new Error("stale_sync");
    if (!snapshot.profile || !snapshot.follows[0]) {
      await store.clear(owner);
      return {
        data: snapshot,
        offline: false,
        cache: null,
        cacheError: false,
        cached: false,
      };
    }
  } catch (error) {
    if (!current()) throw error;
    if (!isTemporaryFailure(error)) {
      await store.clear(owner);
      throw error;
    }
    const cache = await store.read(owner);
    const view = cache && cachedView(cache, Date.now(), timezone);
    if (!view) throw error;
    return {
      data: view,
      offline: true,
      cache,
      cacheError: false,
      cached: false,
    };
  }
  let cache: CachedData;
  try {
    cache = makeCache(
      owner,
      snapshot,
      await repo.offlineBundle(snapshot.follows[0].area_id),
    );
  } catch (error) {
    if (!current()) throw error;
    if (!isTemporaryFailure(error)) {
      await store.clear(owner);
      throw error;
    }
    // A fresh read may already reflect a downgrade; an older grant cannot be reused.
    await store.clear(owner).catch(() => {});
    return {
      data: snapshot,
      offline: false,
      cache: null,
      cacheError: true,
      cached: false,
    };
  }
  if (!current()) throw new Error("stale_sync");
  try {
    return {
      data: snapshot,
      offline: false,
      cache,
      cacheError: false,
      cached: await store.save(ticket, cache),
    };
  } catch {
    await store.clear(owner).catch(() => {});
    return {
      data: snapshot,
      offline: false,
      cache,
      cacheError: true,
      cached: false,
    };
  }
}
