import test from "node:test";
import assert from "node:assert/strict";
import {
  makeCache,
  parseBundle,
  parseCache,
  cachedView,
  createOfflineStore,
  isTemporaryFailure,
} from "../src/lib/offline-cache.ts";
import {
  fixture,
  memory,
  OWNER,
  OTHER,
  AREA,
  SECOND,
  NOW,
} from "./fixtures/offline.mjs";
const cache = () => {
  const { snapshot, bundle } = fixture();
  return makeCache(OWNER, snapshot, bundle, NOW);
};
test("cache avança o dia offline sem mostrar datas futuras em Explorar", () => {
  const c = cache();
  const first = cachedView(c, NOW);
  assert.equal(first.today, "2026-12-04");
  assert.ok(first.cards.every((x) => x.day <= first.today));
  const next = cachedView(c, NOW + 86400000);
  assert.equal(next.today, "2026-12-05");
  assert.ok(next.cards.some((x) => x.day === next.today));
  assert.ok(next.cards.every((x) => x.day <= next.today));
});
test("vencimento premium tranca explicações, limita arquivo/salvos e profissão secundária", () => {
  const c = cache();
  assert.ok(cachedView(c, NOW).cards.some((x) => x.day === "2026-11-04"));
  assert.equal(cachedView(c, NOW).favorites.length, 3);
  const now = Date.parse("2026-12-06T03:00:00Z");
  const free = cachedView(c, now);
  assert.ok(free.cards.every((x) => x.day >= "2026-12-04"));
  assert.ok(
    free.cards
      .filter((x) => x.type === "question")
      .every((x) => x.locked && x.body === null),
  );
  assert.equal(free.follows.length, 1);
  assert.ok(
    free.favorites.every(
      (x) => x.area_id === AREA && Date.parse(x.saved_at) > now - 3 * 86400000,
    ),
  );
  const { snapshot, bundle } = fixture();
  bundle.area_id = SECOND;
  bundle.cards = bundle.cards.map((c) => ({ ...c, area_id: SECOND }));
  snapshot.follows.reverse();
  const secondary = makeCache(OWNER, snapshot, bundle, NOW);
  assert.equal(cachedView(secondary, now), null);
});
test("grátis nunca reconstrói uma explicação ausente, mesmo depois de mudar a data", () => {
  const { snapshot, bundle } = fixture();
  bundle.premium_until = null;
  bundle.cards = bundle.cards.map((c) => ({
    ...c,
    locked: true,
    body: "Não pode entrar no modelo",
  }));
  const c = makeCache(OWNER, snapshot, bundle, NOW);
  assert.ok(c.bundle.cards.every((x) => x.body === null));
  assert.ok(
    cachedView(c, NOW + 86400000)
      .cards.filter((x) => x.type === "question")
      .every((x) => x.body === null),
  );
});
test("validade de 14 dias, relógio retrocedido e timezone inválido não estendem o pacote", () => {
  const c = cache();
  assert.equal(cachedView(c, Date.parse(c.bundle.valid_until)), null);
  assert.equal(cachedView(c, NOW - 600001), null);
  assert.equal(cachedView(c, NOW, "invalid/zone"), null);
  const tokyo = cachedView(c, NOW + 8 * 3600000, "Asia/Tokyo");
  assert.equal(tokyo.today, "2026-12-05");
});
test("cache corrompido, de outro usuário ou com validade forjada é descartado", () => {
  const c = cache();
  assert.ok(parseCache(JSON.stringify(c), OWNER));
  for (const value of [
    "{",
    JSON.stringify({ ...c, version: 2 }),
    JSON.stringify({ ...c, owner: OTHER }),
    JSON.stringify({
      ...c,
      bundle: { ...c.bundle, premium_until: "2028-01-01" },
    }),
    JSON.stringify({
      ...c,
      bundle: { ...c.bundle, valid_until: "2028-01-01" },
    }),
    JSON.stringify({
      ...c,
      snapshot: {
        ...c.snapshot,
        profile: { ...c.snapshot.profile, id: OTHER },
      },
    }),
  ])
    assert.equal(parseCache(value, OWNER), null);
  assert.throws(() =>
    parseBundle(
      { ...c.bundle, cards: [...c.bundle.cards, c.bundle.cards[0]] },
      OWNER,
      AREA,
    ),
  );
  assert.throws(() =>
    parseBundle(
      { ...c.bundle, cards: [{ ...c.bundle.cards[0], day: "2026-12-30" }] },
      OWNER,
      AREA,
    ),
  );
});
test("a versão atual recebida no pacote substitui a versão antiga do mesmo dia", () => {
  const c = cache();
  c.bundle.cards = c.bundle.cards.map((x) =>
    x.day === "2026-12-04"
      ? { ...x, version: 2, widget_text: "Atualizado" }
      : x,
  );
  const today = cachedView(c, NOW).cards.find((x) => x.day === "2026-12-04");
  assert.equal(today.version, 2);
  assert.equal(today.widget_text, "Atualizado");
});
test("só a sincronização mais recente pode gravar, e namespaces não misturam projetos", async () => {
  const storage = memory();
  const a = createOfflineStore(storage, "project-A");
  const b = createOfflineStore(storage, "project-B");
  a.activate(OWNER);
  b.activate(OWNER);
  const old = a.begin(OWNER);
  const latest = a.begin(OWNER);
  assert.equal(await a.save(latest, cache()), true);
  assert.equal(await a.save(old, cache()), false);
  assert.ok(await a.read(OWNER));
  assert.equal(await b.read(OWNER), null);
  assert.equal(await a.read(OTHER), null);
});
test("logout durante escrita em disco impede reaparecimento do cache e do dono", async () => {
  const storage = memory();
  let release;
  let started;
  const waiting = new Promise((r) => {
    started = r;
  });
  const gate = new Promise((r) => {
    release = r;
  });
  const write = storage.setItem;
  storage.setItem = async (k, v) => {
    if (k.includes(":offline:")) {
      started();
      await gate;
    }
    await write(k, v);
  };
  const store = createOfflineStore(storage, "project");
  store.activate(OWNER);
  const saved = store.save(store.begin(OWNER), cache());
  await waiting;
  store.activate(null);
  const cleared = store.clearLast();
  release();
  assert.equal(await saved, false);
  await cleared;
  assert.equal(await store.read(OWNER), null);
  assert.equal(await store.lastOwner(), null);
  assert.equal(await store.save(store.begin(OWNER), cache()), false);
});
test("trocar de conta invalida a gravação antiga e preserva o novo dono", async () => {
  const store = createOfflineStore(memory(), "project");
  store.activate(OWNER);
  const old = store.begin(OWNER);
  store.activate(OTHER);
  await store.clear(OWNER);
  const f = fixture(OTHER);
  assert.equal(
    await store.save(
      store.begin(OTHER),
      makeCache(OTHER, f.snapshot, f.bundle, NOW),
    ),
    true,
  );
  assert.equal(await store.save(old, cache()), false);
  assert.equal(await store.lastOwner(), OTHER);
  assert.equal(await store.read(OWNER), null);
});
test("limpeza atrasada não apaga a conta que acabou de entrar", async () => {
  const store = createOfflineStore(memory(), "project");
  store.activate(OWNER);
  await store.save(store.begin(OWNER), cache());
  const clear = store.clearLast();
  store.activate(OTHER);
  const f = fixture(OTHER);
  await store.save(
    store.begin(OTHER),
    makeCache(OTHER, f.snapshot, f.bundle, NOW),
  );
  await clear;
  assert.equal(await store.lastOwner(), OTHER);
  assert.ok(await store.read(OTHER));
});
test("falha de armazenamento não envenena a fila; leitura não aceita lixo", async () => {
  const storage = memory();
  const original = storage.setItem;
  let fail = true;
  storage.setItem = async (k, v) => {
    if (fail) throw new Error("disk_full");
    await original(k, v);
  };
  const store = createOfflineStore(storage, "project");
  store.activate(OWNER);
  await assert.rejects(() => store.save(store.begin(OWNER), cache()));
  fail = false;
  assert.equal(await store.save(store.begin(OWNER), cache()), true);
  await storage.setItem("project:offline:" + OWNER + ":v1", "{");
  assert.equal(await store.read(OWNER), null);
});
test("somente falha temporária permite fallback; autorização e formato inválido não permitem", () => {
  for (const e of [
    new TypeError("fetch failed"),
    { name: "AuthRetryableFetchError" },
    { status: 0 },
    { status: 503 },
    { status: 429 },
  ])
    assert.equal(isTemporaryFailure(e), true);
  for (const e of [
    null,
    new Error("invalid_response"),
    { status: 401, code: "PGRST301" },
    { status: 403 },
    { status: 400, code: "42501" },
    { status: 404 },
  ])
    assert.equal(isTemporaryFailure(e), false);
});

test("revogação continua bloqueada em memória mesmo quando a remoção do disco falha", async () => {
  const storage = memory();
  const store = createOfflineStore(storage, "revoked");
  store.activate(OWNER);
  await store.save(store.begin(OWNER), cache());
  storage.removeItem = async () => {
    throw new Error("disk_error");
  };
  await assert.rejects(() => store.clear(OWNER));
  assert.equal(await store.read(OWNER), null);
  assert.equal(await store.lastOwner(), null);
});
