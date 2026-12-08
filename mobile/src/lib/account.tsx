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
import * as Linking from "expo-linking";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { offlineStore } from "./offline-runtime";
import { isTemporaryFailure } from "./offline-cache";
import { recoverOfflineOwner } from "./offline-session";
import { createAccountActions } from "./account-actions";

export const accountRedirect = Linking.createURL("account/callback");
export const accountActions = createAccountActions(supabase, accountRedirect);
export const socialEnabled =
  process.env.EXPO_PUBLIC_SOCIAL_AUTH_ENABLED === "true";
export const backendUrl = process.env.EXPO_PUBLIC_BACKEND_URL;
const AccountContext = createContext<{
  ready: boolean;
  configured: boolean;
  session: Session | null;
  error: boolean;
  offlineUserId: string | null;
  refreshSession: () => Promise<Session | null>;
}>({
  ready: false,
  configured: false,
  session: null,
  error: false,
  offlineUserId: null,
  refreshSession: async () => null,
});

export function AccountProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);
  const [error, setError] = useState(false);
  const generation = useRef(0);
  const owner = useRef<string | null>(null);
  const [offlineUserId, setOfflineUserId] = useState<string | null>(null);
  const refreshSession = useCallback(async () => {
    if (!supabase) return null;
    const initial = generation.current;
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (
      initial !== generation.current &&
      owner.current !== (data.session?.user.id ?? null)
    )
      throw new Error("stale_session");
    return data.session;
  }, []);
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const initial = generation.current;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === "INITIAL_SESSION") return;
      generation.current++;
      const previous = owner.current;
      owner.current = next?.user.id ?? null;
      offlineStore.activate(owner.current);
      if (previous && previous !== owner.current)
        void offlineStore.clear(previous).catch(() => {});
      if (!next) void offlineStore.clearLast().catch(() => {});
      if (active) {
        setOfflineUserId(null);
        setSession(next);
        setReady(true);
        setError(false);
      }
    });
    void (async () => {
      try {
        const next = await refreshSession();
        if (!active || generation.current !== initial) return;
        const previous =
          owner.current ?? (await offlineStore.lastOwner().catch(() => null));
        if (!active || generation.current !== initial) return;
        owner.current = next?.user.id ?? null;
        if (previous && previous !== owner.current)
          void offlineStore.clear(previous).catch(() => {});
        offlineStore.activate(owner.current);
        if (!next) await offlineStore.clearLast();
        if (!active || generation.current !== initial) return;
        setSession(next);
        setError(false);
        setReady(true);
      } catch (failure) {
        if (!active || generation.current !== initial) return;
        let cachedOwner: string | null = null;
        if (isTemporaryFailure(failure)) {
          try {
            cachedOwner = await recoverOfflineOwner(offlineStore, failure);
          } catch {}
        } else await offlineStore.clearLast().catch(() => {});
        if (!active || generation.current !== initial) return;
        owner.current = cachedOwner;
        offlineStore.activate(cachedOwner);
        setOfflineUserId(cachedOwner);
        setSession(null);
        setError(!cachedOwner);
        setReady(true);
      }
    })();
    const refresh = (state: string | null | undefined) => {
      if (state === "active") supabase!.auth.startAutoRefresh();
      else supabase!.auth.stopAutoRefresh();
    };
    refresh(AppState.currentState);
    const appState = AppState.addEventListener("change", refresh);
    return () => {
      active = false;
      subscription.unsubscribe();
      appState.remove();
      supabase!.auth.stopAutoRefresh();
    };
  }, [refreshSession]);
  return (
    <AccountContext.Provider
      value={{
        ready,
        configured: !!supabase,
        session,
        error,
        offlineUserId,
        refreshSession,
      }}
    >
      {children}
    </AccountContext.Provider>
  );
}
export const useAccount = () => useContext(AccountContext);
