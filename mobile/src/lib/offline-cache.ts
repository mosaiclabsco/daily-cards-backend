import {
  localDay,
  parseCards,
  shiftDay,
  type LiveCard,
  type Snapshot,
} from "./live-data.ts";

export type OfflineBundle = {
  user_id: string;
  area_id: string;
  primary_area_id: string;
  timezone: string;
  locale: string;
  country: string;
  today: string;
  generated_at: string;
  valid_until: string;
  premium_until: string | null;
  cards: LiveCard[];
  favorites: (LiveCard & { saved_at: string })[];
};
export type CachedData = {
  version: 1;
  owner: string;
  snapshot: Snapshot;
  bundle: OfflineBundle;
  observedAt: number;
};
export type Storage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
};
const id = (value: unknown): value is string =>
  typeof value === "string" && /^[a-f0-9-]{36}$/i.test(value);
const day = (value: unknown): value is string =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  new Date(`${value}T12:00Z`).toISOString().slice(0, 10) === value;
const instant = (value: unknown) =>
  typeof value === "string" && Number.isFinite(Date.parse(value));
export function parseBundle(
  raw: unknown,
  owner: string,
  area: string,
): OfflineBundle {
  const b = raw as OfflineBundle;
  if (
    !b ||
    b.user_id !== owner ||
    b.area_id !== area ||
    !id(owner) ||
    !id(area) ||
    !id(b.primary_area_id) ||
    !day(b.today) ||
    !instant(b.generated_at) ||
    !instant(b.valid_until) ||
    !(b.premium_until === null || instant(b.premium_until)) ||
    typeof b.timezone !== "string" ||
    typeof b.locale !== "string" ||
    typeof b.country !== "string" ||
    !Array.isArray(b.cards) ||
    b.cards.length > 16 ||
    !Array.isArray(b.favorites) ||
    b.favorites.length > 5000
  )
    throw new Error("invalid_offline_bundle");
  const generated = Date.parse(b.generated_at);
  const until = Date.parse(b.valid_until);
  if (
    until <= generated ||
    until - generated > 15 * 86400000 ||
    localDay(b.timezone, new Date(generated)) !== b.today ||
    localDay(b.timezone, new Date(until)) !== shiftDay(b.today, 14) ||
    (b.premium_until !== null &&
      (Date.parse(b.premium_until) <= generated ||
        Date.parse(b.premium_until) > until))
  )
    throw new Error("invalid_offline_validity");
  const cards = parseCards(b.cards);
  if (
    cards.some(
      (c) =>
        c.area_id !== area ||
        !day(c.day) ||
        c.day < shiftDay(b.today, -2) ||
        c.day > shiftDay(b.today, 13),
    )
  )
    throw new Error("invalid_offline_schedule");
  if (new Set(cards.map((c) => c.day)).size !== cards.length)
    throw new Error("duplicate_offline_day");
  const favorites = parseCards(b.favorites) as OfflineBundle["favorites"];
  if (
    favorites.some(
      (c) =>
        !instant(c.saved_at) || Date.parse(c.saved_at) > generated + 300000,
    )
  )
    throw new Error("invalid_favorite_date");
  return { ...b, cards, favorites };
}
export function makeCache(
  owner: string,
  snapshot: Snapshot,
  rawBundle: unknown,
  now = Date.now(),
): CachedData {
  if (
    !snapshot.profile ||
    snapshot.profile.id !== owner ||
    !snapshot.follows[0]
  )
    throw new Error("invalid_cache_owner");
  const bundle = parseBundle(rawBundle, owner, snapshot.follows[0].area_id);
  if (
    snapshot.profile.timezone !== bundle.timezone ||
    snapshot.profile.locale !== bundle.locale ||
    snapshot.profile.country !== bundle.country ||
    !snapshot.follows.some((f) => f.area_id === bundle.primary_area_id)
  )
    throw new Error("cache_profile_mismatch");
  return {
    version: 1,
    owner,
    snapshot: {
      ...snapshot,
      cards: parseCards(snapshot.cards),
      favorites: bundle.favorites,
    },
    bundle,
    observedAt: now,
  };
}
export function parseCache(
  raw: string | null,
  owner: string,
): CachedData | null {
  try {
    if (!raw || raw.length > 4_000_000) return null;
    const c = JSON.parse(raw) as CachedData;
    if (
      c.version !== 1 ||
      c.owner !== owner ||
      !Number.isFinite(c.observedAt) ||
      !Array.isArray(c.snapshot?.professions) ||
      c.snapshot.professions.length > 200 ||
      !Array.isArray(c.snapshot?.follows) ||
      !Array.isArray(c.snapshot?.cards) ||
      c.snapshot.cards.length > 5000 ||
      c.snapshot.professions.some(
        (p) =>
          !id(p.id) ||
          typeof p.name_key !== "string" ||
          !["full", "career"].includes(p.layer),
      ) ||
      c.snapshot.follows.some((f) => !id(f.area_id) || !day(f.started_on))
    )
      return null;
    return makeCache(owner, c.snapshot, c.bundle, c.observedAt);
  } catch {
    return null;
  }
}
export function cachedView(
  cache: CachedData,
  now = Date.now(),
  timezone = cache.bundle.timezone,
): Snapshot | null {
  try {
    const b = cache.bundle;
    if (
      now >= Date.parse(b.valid_until) ||
      now + 300000 < Math.max(Date.parse(b.generated_at), cache.observedAt)
    )
      return null;
    const today = localDay(timezone, new Date(now));
    if (today > shiftDay(b.today, 13) || today < shiftDay(b.today, -2))
      return null;
    const premium =
      b.premium_until !== null && now < Date.parse(b.premium_until);
    if (!premium && b.area_id !== b.primary_area_id) return null;
    const restrict = (c: LiveCard): LiveCard =>
      !premium && c.type === "question"
        ? { ...c, body: null, locked: true }
        : c;
    const days = new Map(cache.snapshot.cards.map((c) => [c.day, c]));
    for (const c of b.cards) days.set(c.day, c);
    const cards = [...days.values()]
      .filter(
        (c) =>
          c.area_id === b.area_id &&
          c.day &&
          c.day <= today &&
          (premium || c.day >= shiftDay(today, -2)),
      )
      .map(restrict);
    const favorites = b.favorites
      .filter(
        (c) =>
          premium ||
          (c.area_id === b.primary_area_id &&
            Date.parse(c.saved_at) > now - 3 * 86400000),
      )
      .map(restrict);
    return {
      ...cache.snapshot,
      profile: { ...cache.snapshot.profile!, timezone },
      follows: premium
        ? cache.snapshot.follows
        : cache.snapshot.follows.filter((f) => f.area_id === b.primary_area_id),
      cards,
      favorites,
      today,
    };
  } catch {
    return null;
  }
}
export function isTemporaryFailure(error: unknown) {
  if (error instanceof TypeError) return true;
  if (!error || typeof error !== "object") return false;
  const e = error as { status?: number; code?: string; name?: string };
  return (
    e.name === "AuthRetryableFetchError" ||
    e.status === 0 ||
    e.status === 408 ||
    e.status === 429 ||
    (typeof e.status === "number" && e.status >= 500)
  );
}
export type CacheEvent =
  | { kind: "activate"; owner: string | null }
  | { kind: "save"; owner: string; cache: CachedData }
  | { kind: "clear"; owner: string | null };
export function createOfflineStore(
  storage: Storage,
  namespace: string,
  changed?: (event: CacheEvent) => Promise<void>,
) {
  const emit = (event: CacheEvent) => {
    void changed?.(event).catch(() => {});
  };
  let queue = Promise.resolve();
  let active: string | null | undefined;
  let epoch = 0;
  const sequences = new Map<string, number>();
  const invalidOwners = new Set<string>();
  const key = (owner: string) => `${namespace}:offline:${owner}:v1`;
  const pointer = `${namespace}:offline-owner:v1`;
  const enqueue = <T>(work: () => Promise<T>) => {
    const result = queue.catch(() => {}).then(work);
    queue = result.then(
      () => {},
      () => {},
    );
    return result;
  };
  return {
    activate(owner: string | null) {
      if (active !== owner) {
        active = owner;
        epoch++;
        emit({ kind: "activate", owner });
      }
    },
    begin(owner: string) {
      if (active === undefined) {
        active = owner;
        epoch++;
      }
      const seq = (sequences.get(owner) ?? 0) + 1;
      sequences.set(owner, seq);
      return { owner, epoch, seq };
    },
    async read(owner: string) {
      await queue;
      const raw = await storage.getItem(key(owner));
      if (invalidOwners.has(owner)) return null;
      const cache = parseCache(raw, owner);
      if (cache && active === owner) emit({ kind: "save", owner, cache });
      return cache;
    },
    async lastOwner() {
      await queue;
      if (active === null) return null;
      const owner = await storage.getItem(pointer);
      return id(owner) && !invalidOwners.has(owner) ? owner : null;
    },
    save(
      ticket: { owner: string; epoch: number; seq: number },
      data: CachedData,
    ) {
      return enqueue(async () => {
        if (
          active !== ticket.owner ||
          epoch !== ticket.epoch ||
          sequences.get(ticket.owner) !== ticket.seq ||
          data.owner !== ticket.owner
        )
          return false;
        const raw = JSON.stringify(data);
        if (raw.length > 4_000_000) throw new Error("cache_too_large");
        await storage.setItem(key(ticket.owner), raw);
        // Logout/identity changes can happen while an asynchronous disk write is in flight.
        if (active !== ticket.owner || epoch !== ticket.epoch) {
          await storage.removeItem(key(ticket.owner));
          return false;
        }
        await storage.setItem(pointer, ticket.owner);
        invalidOwners.delete(ticket.owner);
        emit({ kind: "save", owner: ticket.owner, cache: data });
        return true;
      });
    },
    clear(owner: string) {
      emit({ kind: "clear", owner });
      invalidOwners.add(owner);
      sequences.set(owner, (sequences.get(owner) ?? 0) + 1);
      return enqueue(async () => {
        await storage.removeItem(key(owner));
        if ((await storage.getItem(pointer)) === owner)
          await storage.removeItem(pointer);
      });
    },
    clearLast() {
      emit({ kind: "activate", owner: null });
      active = null;
      epoch++;
      const requested = epoch;
      return enqueue(async () => {
        if (epoch !== requested || active !== null) return;
        const owner = await storage.getItem(pointer);
        if (epoch !== requested || active !== null) return;
        if (id(owner)) {
          invalidOwners.add(owner);
          await storage.removeItem(key(owner));
        }
        if (epoch === requested && active === null)
          await storage.removeItem(pointer);
      });
    },
  };
}
export type OfflineStore = ReturnType<typeof createOfflineStore>;
