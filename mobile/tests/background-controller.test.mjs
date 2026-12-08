import test from "node:test";
import assert from "node:assert/strict";
import { createBackgroundRegistration } from "../src/lib/background-controller.ts";
function adapter() {
  const calls = [];
  let registered = false;
  return {
    calls,
    supported: async () => true,
    allowed: async () => true,
    registered: async () => registered,
    register: async () => {
      registered = true;
      calls.push("register");
    },
    unregister: async () => {
      registered = false;
      calls.push("unregister");
    },
  };
}
test("registro é idempotente; sair remove somente o trabalho configurado pelo adaptador", async () => {
  const os = adapter();
  const configure = createBackgroundRegistration(os);
  await configure(true);
  await configure(true);
  await configure(false);
  await configure(false);
  assert.deepEqual(os.calls, ["register", "unregister"]);
});
test("sistema indisponível ou restrito não recebe registro", async () => {
  for (const key of ["supported", "allowed"]) {
    const os = adapter();
    os[key] = async () => false;
    await createBackgroundRegistration(os)(true);
    assert.deepEqual(os.calls, []);
  }
});
test("logout durante registro aguarda e remove o registro que terminou atrasado", async () => {
  const os = adapter();
  let start;
  const started = new Promise((r) => {
    start = r;
  });
  let release;
  const gate = new Promise((r) => {
    release = r;
  });
  const register = os.register;
  os.register = async () => {
    start();
    await gate;
    await register();
  };
  const configure = createBackgroundRegistration(os);
  const active = configure(true);
  await started;
  const logout = configure(false);
  release();
  await active;
  await logout;
  assert.deepEqual(os.calls, ["register", "unregister"]);
});
test("uma falha nativa não impede uma tentativa posterior", async () => {
  const os = adapter();
  let failed = false;
  os.allowed = async () => {
    if (!failed) {
      failed = true;
      throw new Error("native failure");
    }
    return true;
  };
  const configure = createBackgroundRegistration(os);
  await assert.rejects(() => configure(true));
  await configure(true);
  assert.deepEqual(os.calls, ["register"]);
});
