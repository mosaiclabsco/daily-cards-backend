import test from "node:test";
import assert from "node:assert/strict";
import { synchronize } from "../src/lib/offline-sync.ts";
import { createOfflineStore } from "../src/lib/offline-cache.ts";
import { fixture, memory, OWNER, NOW } from "./fixtures/offline.mjs";
// Synchronization dates are frozen for these tests; the pure date-boundary tests use explicit instants.
const realNow = Date.now;
async function frozen(run) {
  Date.now = () => NOW;
  try {
    await run();
  } finally {
    Date.now = realNow;
  }
}
const setup = () => {
  const f = fixture();
  const store = createOfflineStore(memory(), "sync");
  store.activate(OWNER);
  const repo = {
    load: async () => f.snapshot,
    offlineBundle: async () => f.bundle,
    saveProfile: async () => {},
  };
  return { ...f, store, repo };
};
test("online persiste pacote; offline usa a cópia da mesma conta e mantém dias futuros ocultos", () =>
  frozen(async () => {
    const { store, repo } = setup();
    const live = await synchronize(repo, OWNER, store);
    assert.equal(live.cached, true);
    repo.load = async () => {
      throw { status: 503 };
    };
    const offline = await synchronize(repo, OWNER, store);
    assert.equal(offline.offline, true);
    assert.ok(offline.data.cards.every((c) => c.day <= "2026-12-04"));
  }));
test("revogação apaga cache; não reaparece como fallback", () =>
  frozen(async () => {
    const { store, repo } = setup();
    await synchronize(repo, OWNER, store);
    repo.load = async () => {
      throw { status: 403, code: "42501" };
    };
    await assert.rejects(() => synchronize(repo, OWNER, store));
    assert.equal(await store.read(OWNER), null);
    repo.load = async () => {
      throw { status: 503 };
    };
    await assert.rejects(() => synchronize(repo, OWNER, store));
  }));
test("falha só no prefetch mantém os dados online, sem confirmar cache salvo", () =>
  frozen(async () => {
    const { store, repo } = setup();
    repo.offlineBundle = async () => {
      throw { status: 503 };
    };
    const result = await synchronize(repo, OWNER, store);
    assert.equal(result.offline, false);
    assert.equal(result.cacheError, true);
    assert.equal(result.cached, false);
    assert.equal(await store.read(OWNER), null);
  }));
test("sem perfil não cria adesão nem preserva cache anterior", () =>
  frozen(async () => {
    const { store, repo } = setup();
    await synchronize(repo, OWNER, store);
    repo.load = async () => ({
      ...fixture().snapshot,
      profile: null,
      follows: [],
      cards: [],
      favorites: [],
    });
    const result = await synchronize(repo, OWNER, store);
    assert.equal(result.data.profile, null);
    assert.equal(await store.read(OWNER), null);
  }));
test("sincronização cancelada por troca de conta não grava, nem limpa uma nova cópia", () =>
  frozen(async () => {
    const { store, repo } = setup();
    await assert.rejects(() =>
      synchronize(repo, OWNER, store, undefined, () => false),
    );
    assert.equal(await store.read(OWNER), null);
  }));
test("mudança de timezone atualiza só perfil existente antes de pedir novo pacote", () =>
  frozen(async () => {
    const { store, repo } = setup();
    let saved;
    let reads = 0;
    repo.saveProfile = async (r, p) => {
      saved = { r, p };
    };
    repo.load = async () => {
      reads++;
      return {
        ...fixture().snapshot,
        profile: {
          ...fixture().snapshot.profile,
          timezone: reads === 1 ? "UTC" : "America/Sao_Paulo",
        },
      };
    };
    await synchronize(repo, OWNER, store, "America/Sao_Paulo");
    assert.equal(reads, 2);
    assert.equal(saved.p.timezone, "America/Sao_Paulo");
    assert.equal(saved.r, "works");
  }));
test("disco cheio não transforma leitura online em erro de rede", () =>
  frozen(async () => {
    const { repo } = setup();
    const storage = memory();
    storage.setItem = async () => {
      throw new Error("full");
    };
    const store = createOfflineStore(storage, "disk");
    store.activate(OWNER);
    const result = await synchronize(repo, OWNER, store);
    assert.equal(result.offline, false);
    assert.equal(result.cacheError, true);
    assert.equal(result.cached, false);
  }));

test("prefetch incompleto não reutiliza uma validade anterior após ler dados novos", () =>
  frozen(async () => {
    const { store, repo } = setup();
    await synchronize(repo, OWNER, store);
    repo.offlineBundle = async () => {
      throw { status: 503 };
    };
    const result = await synchronize(repo, OWNER, store);
    assert.equal(result.offline, false);
    assert.equal(result.cacheError, true);
    assert.equal(await store.read(OWNER), null);
  }));
