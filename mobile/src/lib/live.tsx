import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import { useCalendars } from "expo-localization";
import { useAccount } from "./account";
import { supabase } from "./supabase";
import {
  cardKey,
  createLiveRepository,
  localDay,
  shiftDay,
  type LiveCard,
  type LiveRepository,
  type Snapshot,
} from "./live-data";
import {
  cachedView,
  isTemporaryFailure,
  type CachedData,
} from "./offline-cache";
import { offlineStore } from "./offline-runtime";
import { createDailyRefreshGate } from "./daily-refresh";
import { synchronize } from "./offline-sync";

type LiveState = {
  active: boolean;
  replay: boolean;
  setReplay: (value: boolean) => void;
  data: Snapshot | null;
  loading: boolean;
  error: boolean;
  actionError: boolean;
  busy: boolean;
  offline: boolean;
  cacheError: boolean;
  refresh: () => Promise<void>;
  perform: (
    operation: (repo: LiveRepository) => Promise<unknown>,
    reload?: boolean,
  ) => Promise<boolean>;
  older: () => Promise<void>;
  hasOlder: boolean;
  answers: Record<string, number>;
  answersReady: boolean;
  storageError: boolean;
  answer: (card: LiveCard, index: number) => void;
  clearAnswers: () => Promise<void>;
};
const LiveContext = createContext<LiveState | null>(null);
export const useLive = () => useContext(LiveContext);
export function LiveProvider({ children }: { children: ReactNode }) {
  const { session, offlineUserId } = useAccount();
  const owner = session?.user.id ?? offlineUserId;
  return owner && supabase ? (
    <SignedInData key={owner} owner={owner}>
      {children}
    </SignedInData>
  ) : (
    <LiveContext.Provider value={null}>{children}</LiveContext.Provider>
  );
}
function SignedInData({
  owner,
  children,
}: {
  owner: string;
  children: ReactNode;
}) {
  const { refreshSession, session } = useAccount();
  const timezone = useCalendars()[0]?.timeZone ?? "America/Sao_Paulo";
  const mounted = useRef(true);
  const generation = useRef(0);
  const pending = useRef(false);
  const dailyRefresh = useRef(createDailyRefreshGate());
  const [data, setData] = useState<Snapshot | null>(null);
  const snapshot = useRef(data);
  useEffect(() => {
    snapshot.current = data;
  }, [data]);
  const [cache, setCache] = useState<CachedData | null>(null);
  const [offline, setOffline] = useState(false);
  const [cacheError, setCacheError] = useState(false);
  const [clock, setClock] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [actionError, setActionError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [replay, setReplay] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const answerValues = useRef(answers);
  const [answersReady, setAnswersReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const writes = useRef(Promise.resolve());
  const storageKey = `dailycards:answers:${owner}:v1`;
  const repository = useCallback(async () => {
    const current = await refreshSession();
    if (!current || current.user.id !== owner)
      throw new Error("session_required");
    return createLiveRepository(supabase!, owner, current.access_token);
  }, [owner, refreshSession]);
  const refresh = useCallback(async () => {
    dailyRefresh.current.mark(localDay(timezone));
    const request = ++generation.current;
    const current = () => mounted.current && request === generation.current;
    setLoading(true);
    setError(false);
    setClock(Date.now());
    try {
      const saved = await offlineStore.read(owner).catch(() => {
        if (current()) setCacheError(true);
        return null;
      });
      const view = saved && cachedView(saved, Date.now(), timezone);
      if (!current()) return;
      if (!snapshot.current && view) {
        setData(view);
        setCache(saved);
        setOffline(true);
      }
      const result = await synchronize(
        await repository(),
        owner,
        offlineStore,
        timezone,
        current,
      );
      if (!current()) return;
      setData(result.data);
      setCache(result.cache);
      setOffline(result.offline);
      setCacheError(result.cacheError);
    } catch (failure) {
      if (!current()) return;
      if (isTemporaryFailure(failure)) {
        const saved = await offlineStore.read(owner).catch(() => null);
        const view = saved && cachedView(saved, Date.now(), timezone);
        if (!current()) return;
        setCache(saved);
        setData(view || null);
        setOffline(true);
        setError(!view);
      } else {
        await offlineStore.clear(owner).catch(() => {});
        if (current()) {
          setCache(null);
          setData(null);
          setOffline(false);
          setError(true);
        }
      }
    } finally {
      if (current()) {
        setLoading(false);
        setClock(Date.now());
      }
    }
  }, [owner, repository, timezone]);
  useEffect(() => {
    mounted.current = true;
    void Promise.resolve().then(() => {
      if (mounted.current) return refresh();
    });
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => {
      mounted.current = false;
      listener.remove();
    };
  }, [refresh, session?.access_token]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(
        () => {
          setClock(Date.now());
          schedule();
        },
        60000 - (Date.now() % 60000) + 20,
      );
    };
    schedule();
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    const now = Date.now();
    const times = [cache?.bundle.premium_until, cache?.bundle.valid_until]
      .filter((t): t is string => !!t)
      .map(Date.parse)
      .filter((t) => t > now);
    const timers = times.map((time) =>
      setTimeout(
        () => {
          setClock(Date.now());
          void refresh();
        },
        time - now + 20,
      ),
    );
    return () => timers.forEach(clearTimeout);
  }, [cache, refresh]);
  useEffect(() => {
    const previous = snapshot.current;
    if (
      dailyRefresh.current.take(
        previous?.today ?? null,
        localDay(timezone, new Date(clock)),
      )
    )
      void Promise.resolve().then(refresh);
  }, [clock, refresh, timezone]);
  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (!alive) return;
        const parsed = raw ? JSON.parse(raw) : {};
        const values = Object.fromEntries(
          Object.entries(
            parsed && typeof parsed === "object" && !Array.isArray(parsed)
              ? parsed
              : {},
          ).filter(
            ([key, value]) =>
              /^[a-f0-9-]{36}:\d+$/.test(key) &&
              Number.isInteger(value) &&
              Number(value) >= 0 &&
              Number(value) < 20,
          ),
        ) as Record<string, number>;
        answerValues.current = values;
        setAnswers(values);
      })
      .catch(() => {
        if (alive) setStorageError(true);
      })
      .finally(() => {
        if (alive) setAnswersReady(true);
      });
    return () => {
      alive = false;
    };
  }, [storageKey]);
  function answer(card: LiveCard, index: number) {
    const key = cardKey(card);
    if (
      !answersReady ||
      !card.question ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= card.question.options.length ||
      answerValues.current[key] !== undefined
    )
      return;
    const next = { ...answerValues.current, [key]: index };
    answerValues.current = next;
    setAnswers(next);
    writes.current = writes.current
      .catch(() => {})
      .then(() => AsyncStorage.setItem(storageKey, JSON.stringify(next)))
      .catch(() => {
        if (mounted.current) setStorageError(true);
      });
  }
  async function perform(
    operation: (repo: LiveRepository) => Promise<unknown>,
    reload = true,
  ) {
    if (pending.current || offline || loading) return false;
    pending.current = true;
    setBusy(true);
    setActionError(false);
    let success = false;
    try {
      const repo = await repository();
      if (mounted.current) {
        await operation(repo);
        success = true;
      }
    } catch {
      if (mounted.current) setActionError(true);
    }
    if (mounted.current && reload) await refresh();
    pending.current = false;
    if (mounted.current) setBusy(false);
    return success && mounted.current;
  }
  async function clearAnswers() {
    await offlineStore.clear(owner);
    writes.current = writes.current
      .catch(() => {})
      .then(() => AsyncStorage.removeItem(storageKey));
    await writes.current;
    answerValues.current = {};
    if (mounted.current) setAnswers({});
  }
  const hasOlder =
    !offline && !!data?.follows[0] && data.from > data.follows[0].started_on;
  async function older() {
    const previous = snapshot.current;
    if (
      pending.current ||
      offline ||
      loading ||
      !previous?.follows[0] ||
      !hasOlder
    )
      return;
    pending.current = true;
    setBusy(true);
    setActionError(false);
    const request = generation.current;
    const to = shiftDay(previous.from, -1);
    const from = [previous.follows[0].started_on, shiftDay(to, -30)]
      .sort()
      .at(-1)!;
    try {
      const cards = await (
        await repository()
      ).track(previous.follows[0].area_id, from, to);
      if (mounted.current && request === generation.current)
        setData({
          ...previous,
          cards: [...previous.cards, ...cards],
          from: cards.length ? from : previous.follows[0].started_on,
        });
    } catch {
      if (mounted.current) setActionError(true);
    } finally {
      pending.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  const expiredPremium =
    cache?.bundle.premium_until != null &&
    clock >= Date.parse(cache.bundle.premium_until);
  const changedDay =
    !!data?.profile && data.today !== localDay(timezone, new Date(clock));
  const visible =
    offline || expiredPremium || changedDay
      ? cache && cachedView(cache, clock, timezone)
      : data;
  return (
    <LiveContext.Provider
      value={{
        active: !replay,
        replay,
        setReplay,
        data: visible || null,
        loading,
        error: error || (!loading && offline && !visible),
        actionError,
        busy,
        offline,
        cacheError,
        refresh,
        perform,
        older,
        hasOlder,
        answers,
        answersReady,
        storageError,
        answer,
        clearAnswers,
      }}
    >
      {children}
    </LiveContext.Provider>
  );
}
