import test from "node:test";
import assert from "node:assert/strict";
import { createDailyRefreshGate } from "../src/lib/daily-refresh.ts";
test("a virada do dia só dispara uma leitura enquanto a requisição anterior ainda está pendente", () => {
  const gate = createDailyRefreshGate();
  assert.equal(gate.take("2026-12-04", "2026-12-05"), true);
  for (let i = 0; i < 20; i++)
    assert.equal(gate.take("2026-12-04", "2026-12-05"), false);
});
test("refresh manual/foreground conta como tentativa do dia e evita ciclo entre relógio e leitura", () => {
  const gate = createDailyRefreshGate();
  gate.mark("2026-12-05");
  assert.equal(gate.take("2026-12-04", "2026-12-05"), false);
  assert.equal(gate.take("2026-12-05", "2026-12-06"), true);
});
test("sem perfil carregado ou com data já atual não dispara requisição adicional", () => {
  const gate = createDailyRefreshGate();
  assert.equal(gate.take(null, "2026-12-05"), false);
  assert.equal(gate.take("2026-12-05", "2026-12-05"), false);
});
