import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { createLiveRepository } from "../src/lib/live-data.ts";
import { createOfflineStore } from "../src/lib/offline-cache.ts";
import { synchronize } from "../src/lib/offline-sync.ts";
import { recoverOfflineOwner } from "../src/lib/offline-session.ts";
import { memory, OWNER } from "./fixtures/offline.mjs";
const base = process.env.ACCOUNT_SIMULATION_URL;
function client(mode) {
  return createClient(base, "synthetic-publishable-key", {
    db: { schema: "dailycards" },
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "X-Fixture-Mode": mode } },
  });
}
test(
  "SDK + HTTP baixa pacote, recupera cache no 503 e o remove no 403",
  { skip: !base },
  async () => {
    const store = createOfflineStore(memory(), "http");
    store.activate(OWNER);
    const online = createLiveRepository(
      client("cache"),
      OWNER,
      "account-A-token",
    );
    const result = await synchronize(online, OWNER, store, "America/Sao_Paulo");
    assert.equal(result.cached, true);
    assert.equal(result.cache.bundle.cards.length, 14);
    assert.ok(
      result.cache.bundle.cards.every((c) => c.body === null && c.locked),
    );
    const offline = await synchronize(
      createLiveRepository(client("offline"), OWNER, "account-A-token"),
      OWNER,
      store,
    );
    assert.equal(offline.offline, true);
    assert.ok(offline.data.cards.every((c) => c.day <= offline.data.today));
    await assert.rejects(() =>
      synchronize(
        createLiveRepository(client("denied"), OWNER, "account-A-token"),
        OWNER,
        store,
      ),
    );
    assert.equal(await store.read(OWNER), null);
  },
);
test(
  "SDK mantém sessão expirada em disco na falha de refresh; cache pode ser lido e sair limpa o aparelho",
  { skip: !base },
  async () => {
    const store = createOfflineStore(memory(), "expired");
    store.activate(OWNER);
    const online = createLiveRepository(
      client("cache"),
      OWNER,
      "account-A-token",
    );
    await synchronize(online, OWNER, store);
    const authStorage = memory();
    const expires = Math.floor(Date.now() / 1000) - 3600;
    const token = [
      { alg: "HS256", typ: "JWT" },
      { sub: OWNER, exp: expires, aud: "authenticated" },
      "test-signature",
    ]
      .map((v, i) =>
        i === 2 ? v : Buffer.from(JSON.stringify(v)).toString("base64url"),
      )
      .join(".");
    await authStorage.setItem(
      "offline-sdk-test",
      JSON.stringify({
        access_token: token,
        refresh_token: "offline-cache-refresh",
        expires_at: expires,
        expires_in: 3600,
        token_type: "bearer",
        user: {
          id: OWNER,
          email: "fixture@example.test",
          app_metadata: {},
          user_metadata: {},
          aud: "authenticated",
          created_at: new Date().toISOString(),
        },
      }),
    );
    const sdk = createClient(base, "synthetic-publishable-key", {
      auth: {
        storage: authStorage,
        storageKey: "offline-sdk-test",
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    const listener = sdk.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        store.activate(null);
        void store.clearLast();
      }
    });
    try {
      const { data, error } = await sdk.auth.getSession();
      assert.equal(data.session, null);
      assert.equal(error.name, "AuthRetryableFetchError");
      assert.equal(await recoverOfflineOwner(store, error), OWNER);
      assert.ok(await authStorage.getItem("offline-sdk-test"));
      // A local sign-out uses the SDK's documented local cleanup path even if revocation cannot reach the service.
      await sdk.auth.signOut({ scope: "local" });
      assert.equal(await authStorage.getItem("offline-sdk-test"), null);
      assert.equal(await store.lastOwner(), null);
    } finally {
      listener.data.subscription.unsubscribe();
      sdk.auth.stopAutoRefresh();
    }
  },
);
