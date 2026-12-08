export const REMINDER_MARKER = 'dailycards:reminder:v1';
export type ReminderKind = 'daily' | 'test';
export type ReminderState = {
  status: 'loading' | 'off' | 'active' | 'blocked' | 'unsupported' | 'error';
  time: string | null;
};
export type ReminderError =
  'unsupported' | 'invalidTime' | 'permission' | 'operation';
export type ReminderResult = { ok: boolean; error?: ReminderError };
export type ScheduledReminder = {
  identifier: string;
  data: Record<string, unknown>;
};
export type ReminderAdapter = {
  supported: boolean;
  prepare: () => Promise<void>;
  permission: (
    request: boolean,
  ) => Promise<{ allowed: boolean; canAskAgain: boolean }>;
  list: () => Promise<ScheduledReminder[]>;
  schedule: (kind: ReminderKind, time: string | null) => Promise<string>;
  cancel: (id: string) => Promise<void>;
};

export function validReminderTime(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function ownsReminder(data: Record<string, unknown>) {
  return (
    data.marker === REMINDER_MARKER &&
    (data.kind === 'daily' || data.kind === 'test')
  );
}

export function createReminderController(adapter: ReminderAdapter) {
  let state: ReminderState = {
    status: adapter.supported ? 'loading' : 'unsupported',
    time: null,
  };
  let pending = Promise.resolve();
  const listeners = new Set<() => void>();
  function publish(next: ReminderState) {
    if (state.status !== next.status || state.time !== next.time) {
      state = next;
      listeners.forEach((listener) => listener());
    }
    return state;
  }
  function serial<T>(operation: () => Promise<T>) {
    const request = pending.then(operation);
    pending = request.then(
      () => {},
      () => {},
    );
    return request;
  }
  async function ownRequests() {
    return (await adapter.list()).filter((item) => ownsReminder(item.data));
  }
  async function inspectNow(): Promise<ReminderState> {
    if (!adapter.supported)
      return publish({ status: 'unsupported', time: null });
    try {
      const daily = (await ownRequests()).filter(
        (item) => item.data.kind === 'daily',
      );
      if (daily.length === 0) return publish({ status: 'off', time: null });
      const permission = await adapter.permission(false);
      if (!permission.allowed)
        return publish({ status: 'blocked', time: null });
      if (daily.length !== 1 || !validReminderTime(daily[0].data.time))
        return publish({ status: 'error', time: null });
      return publish({ status: 'active', time: daily[0].data.time });
    } catch {
      return publish({ status: 'error', time: null });
    }
  }

  return {
    snapshot: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    inspect: () => serial(inspectNow),
    configure: (time: string | null): Promise<ReminderResult> =>
      serial(async () => {
        if (!adapter.supported) return { ok: false, error: 'unsupported' };
        if (time !== null && !validReminderTime(time))
          return { ok: false, error: 'invalidTime' };
        try {
          const previous = await ownRequests();
          if (time === null) {
            for (const item of previous) await adapter.cancel(item.identifier);
            const after = await inspectNow();
            return after.status === 'off'
              ? { ok: true }
              : { ok: false, error: 'operation' };
          }
          await adapter.prepare();
          let permission = await adapter.permission(false);
          if (!permission.allowed && permission.canAskAgain)
            permission = await adapter.permission(true);
          if (!permission.allowed) {
            await inspectNow();
            return { ok: false, error: 'permission' };
          }
          const created = await adapter.schedule('daily', time);
          try {
            for (const item of previous)
              if (item.identifier !== created)
                await adapter.cancel(item.identifier);
          } catch (error) {
            // Keep the old schedule when replacing it cannot finish cleanly.
            await adapter.cancel(created).catch(() => {});
            throw error;
          }
          const after = await inspectNow();
          return after.status === 'active' && after.time === time
            ? { ok: true }
            : { ok: false, error: 'operation' };
        } catch {
          await inspectNow();
          return { ok: false, error: 'operation' };
        }
      }),
    test: (): Promise<ReminderResult> =>
      serial(async () => {
        if (!adapter.supported) return { ok: false, error: 'unsupported' };
        try {
          if (!(await adapter.permission(false)).allowed)
            return { ok: false, error: 'permission' };
          for (const item of await ownRequests())
            if (item.data.kind === 'test')
              await adapter.cancel(item.identifier);
          await adapter.schedule('test', null);
          return { ok: true };
        } catch {
          return { ok: false, error: 'operation' };
        }
      }),
  };
}
