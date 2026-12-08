import type { CachedData } from "./offline-cache.ts";
import { shiftDay } from "./live-data.ts";
export type WidgetPayload = {
  version: 1;
  generatedAt: string;
  validUntil: string;
  premiumUntil: string | null;
  firstDay: string;
  lastDay: string;
  cards: { id: string; day: string; type: string; text: string }[];
};
export type WidgetStatus = {
  installed: number;
  pinSupported: boolean;
  state: "signed_out" | "locked" | "expired" | "empty" | "ready";
};
export function widgetPayload(
  cache: CachedData,
  now = Date.now(),
): WidgetPayload {
  const b = cache.bundle;
  const entitled =
    b.premium_until !== null &&
    now < Date.parse(b.premium_until) &&
    now < Date.parse(b.valid_until);
  return {
    version: 1,
    generatedAt: b.generated_at,
    validUntil: b.valid_until,
    premiumUntil: b.premium_until,
    firstDay: shiftDay(b.today, -2),
    lastDay: shiftDay(b.today, 13),
    cards: entitled
      ? b.cards.map((c) => ({
          id: c.card_id,
          day: c.day!,
          type: c.type,
          text: c.widget_text,
        }))
      : [],
  };
}
export type WidgetNative = {
  activate: (binding: string) => Promise<void>;
  write: (binding: string, json: string) => Promise<boolean>;
  clear: (binding: string) => Promise<void>;
  getStatus: () => Promise<WidgetStatus>;
  requestPin: () => Promise<boolean>;
};
export type WidgetEvent =
  | { kind: "activate"; owner: string | null }
  | { kind: "save"; owner: string; cache: CachedData }
  | { kind: "clear"; owner: string | null };
export function createWidgetController(native: WidgetNative | null) {
  let active: string | null | undefined;
  let sequence = 0;
  let binding = "";
  let queue = Promise.resolve();
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((fn) => fn());
  function update(event: WidgetEvent) {
    if (!native) return Promise.resolve();
    if (event.kind === "activate") {
      if (active === event.owner) return queue;
      active = event.owner;
      binding = `${Date.now()}-${++sequence}-${Math.random().toString(36).slice(2)}`;
      const requested = binding;
      queue = queue
        .catch(() => {})
        .then(() => native.activate(requested))
        .finally(notify);
    } else if (event.kind === "clear") {
      if (event.owner !== null && event.owner !== active) return queue;
      const requested = binding;
      queue = queue
        .catch(() => {})
        .then(() => native.clear(requested))
        .finally(notify);
    } else {
      if (active === undefined) {
        active = event.owner;
        binding = `${Date.now()}-${++sequence}-${Math.random().toString(36).slice(2)}`;
        const requested = binding;
        queue = queue.catch(() => {}).then(() => native.activate(requested));
      }
      if (active !== event.owner) return queue;
      const requested = binding;
      const payload = JSON.stringify(widgetPayload(event.cache));
      queue = queue
        .catch(() => {})
        .then(async () => {
          if (requested === binding && active === event.owner)
            await native.write(requested, payload);
        })
        .finally(notify);
    }
    return queue;
  }
  return {
    available: !!native,
    update,
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    async status() {
      await queue.catch(() => {});
      return native ? native.getStatus() : null;
    },
    async pin() {
      await queue.catch(() => {});
      return native ? native.requestPin() : false;
    },
  };
}
