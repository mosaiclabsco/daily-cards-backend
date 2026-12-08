import test from "node:test";
import assert from "node:assert/strict";
import { recoverOfflineOwner } from "../src/lib/offline-session.ts";
import { createOfflineStore, makeCache } from "../src/lib/offline-cache.ts";
import { fixture, memory, OWNER, NOW } from "./fixtures/offline.mjs";
test("sessão expirada só recupera identidade offline com falha temporária e pacote próprio válido", async () => {
  const store = createOfflineStore(memory(), "auth");
  store.activate(OWNER);
  const f = fixture();
  await store.save(
    store.begin(OWNER),
    makeCache(OWNER, f.snapshot, f.bundle, NOW),
  );
  assert.equal(
    await recoverOfflineOwner(store, { name: "AuthRetryableFetchError" }, NOW),
    OWNER,
  );
  assert.equal(await recoverOfflineOwner(store, { status: 401 }, NOW), null);
  assert.equal(
    await recoverOfflineOwner(store, new Error("invalid_session"), NOW),
    null,
  );
  assert.equal(
    await recoverOfflineOwner(
      store,
      { status: 503 },
      Date.parse(f.bundle.valid_until),
    ),
    null,
  );
  await store.clearLast();
  assert.equal(await recoverOfflineOwner(store, { status: 503 }, NOW), null);
});
