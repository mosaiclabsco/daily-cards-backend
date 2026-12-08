import test from "node:test";
import assert from "node:assert/strict";
import {
  createWidgetController,
  widgetPayload,
} from "../src/lib/widget-model.ts";
import { createOfflineStore, makeCache } from "../src/lib/offline-cache.ts";
import { fixture, memory, OWNER, OTHER, NOW } from "./fixtures/offline.mjs";
const cache = () => {
  const f = fixture();
  return makeCache(OWNER, f.snapshot, f.bundle, NOW);
};
function adapter() {
  const calls = [];
  return {
    calls,
    activate: async (b) => {
      calls.push(["activate", b]);
    },
    write: async (b, json) => {
      calls.push(["write", b, JSON.parse(json)]);
      return true;
    },
    clear: async (b) => {
      calls.push(["clear", b]);
    },
    getStatus: async () => ({
      installed: 0,
      pinSupported: true,
      state: "locked",
    }),
    requestPin: async () => true,
  };
}
test("widget recebe somente texto curto, tipo, dia e id; nenhum token, e-mail, corpo ou resposta", () => {
  const payload = widgetPayload(cache(), NOW);
  assert.equal(payload.cards.length, 16);
  assert.deepEqual(Object.keys(payload.cards[0]).sort(), [
    "day",
    "id",
    "text",
    "type",
  ]);
  const raw = JSON.stringify(payload);
  for (const key of [
    "body",
    "question",
    "answer",
    "source_url",
    "profile",
    "relationship",
    "email",
    "access_token",
    "user_id",
  ])
    assert.ok(!raw.includes('"' + key + '":'));
});
test("grátis, premium vencido e pacote vencido não enviam conteúdo para o widget", () => {
  const c = cache();
  assert.deepEqual(
    widgetPayload({ ...c, bundle: { ...c.bundle, premium_until: null } }, NOW)
      .cards,
    [],
  );
  assert.deepEqual(
    widgetPayload(c, Date.parse(c.bundle.premium_until)).cards,
    [],
  );
  assert.deepEqual(
    widgetPayload(c, Date.parse(c.bundle.valid_until)).cards,
    [],
  );
});
test("a ponte invalida escrita antiga ao trocar de conta e limpar não apaga a conta nova", async () => {
  const native = adapter();
  const bridge = createWidgetController(native);
  await bridge.update({ kind: "activate", owner: OWNER });
  const old = bridge.update({ kind: "save", owner: OWNER, cache: cache() });
  const next = bridge.update({ kind: "activate", owner: OTHER });
  await old;
  await next;
  await bridge.update({ kind: "clear", owner: OWNER });
  assert.equal(native.calls.filter((c) => c[0] === "write").length, 0);
  assert.equal(native.calls.at(-1)[0], "activate");
});
test("restaurar cache ao abrir offline repassa o pacote para a sessão nativa correta", async () => {
  const native = adapter();
  const bridge = createWidgetController(native);
  const store = createOfflineStore(memory(), "widget", (event) =>
    bridge.update(event),
  );
  store.activate(OWNER);
  await store.save(store.begin(OWNER), cache());
  await bridge.status();
  const count = native.calls.filter((c) => c[0] === "write").length;
  await store.read(OWNER);
  await bridge.status();
  assert.equal(native.calls.filter((c) => c[0] === "write").length, count + 1);
  await store.clearLast();
  await bridge.status();
  assert.equal(native.calls.at(-1)[0], "activate");
});
test("sem módulo nativo o Expo Go e outras plataformas continuam funcionando", async () => {
  const bridge = createWidgetController(null);
  assert.equal(bridge.available, false);
  await bridge.update({ kind: "activate", owner: OWNER });
  assert.equal(await bridge.status(), null);
  assert.equal(await bridge.pin(), false);
});
test("pin solicitado não vira confirmação fictícia de widget instalado", async () => {
  const native = adapter();
  const bridge = createWidgetController(native);
  assert.equal(await bridge.pin(), true);
  assert.equal((await bridge.status()).installed, 0);
});
