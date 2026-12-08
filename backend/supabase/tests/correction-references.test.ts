import { afterEach, beforeEach, expect, it } from "vitest";
import { as, createDb, createUser, seedArea, seedCard, type Db } from "./db";
const USER = "00000000-0000-4000-8000-000000000001";
let db: Db;
let card: string;
beforeEach(async () => {
  db = await createDb();
  await createUser(db, USER);
  const area = await seedArea(db, "software");
  card = await seedCard(db, area, "term", 0);
  await as(db, USER, "select dailycards.follow_area($1)", [area]);
});
afterEach(async () => {
  await db.close();
});
it("aceita referência em texto, HTTPS e até 1000 caracteres via RPC autenticada", async () => {
  for (const source of [
    "RFC 9110, seção 9.2.2",
    "Livro: capítulo 4",
    "https://example.com/paper?id=2#section",
    "a".repeat(1000),
    null,
  ]) {
    await as(db, USER, "select dailycards.report_card($1, 'context', 'contexto', $2)", [
      card,
      source,
    ]);
  }
  expect((await db.query("select source from dailycards.reports")).rows).toHaveLength(5);
});
it("rejeita protocolos inseguros, credenciais, controles e referências longas", async () => {
  for (const source of [
    "http://example.com",
    "//example.com",
    "www.example.com",
    "javascript :alert(1)",
    "file:///tmp/a",
    "mailto:x@example.com",
    "https://x@example.com",
    "https://",
    "https://example.com\\evil",
    "a\nb",
    "a".repeat(1001),
  ]) {
    await expect(
      as(db, USER, "select dailycards.report_card($1, 'context', null, $2)", [card, source]),
    ).rejects.toThrow("reports_source_check");
  }
});
it("referência em texto não dá acesso anônimo nem a uma profissão não seguida", async () => {
  await expect(
    as(db, null, "select dailycards.report_card($1, 'context', null, 'RFC 9110')", [card]),
  ).rejects.toThrow();
  const other = "00000000-0000-4000-8000-000000000002";
  await createUser(db, other);
  await expect(
    as(db, other, "select dailycards.report_card($1, 'context', null, 'RFC 9110')", [card]),
  ).rejects.toThrow("card_not_found");
  expect((await db.query("select * from dailycards.reports")).rows).toEqual([]);
});
