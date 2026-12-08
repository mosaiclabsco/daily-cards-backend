import { afterEach, beforeEach, expect, it } from "vitest";
import { as, createDb, createUser, one, seedArea, seedCard, type Db } from "./db";
const FREE = "00000000-0000-4000-8000-000000000001";
const PREMIUM = "00000000-0000-4000-8000-000000000002";
const OTHER = "00000000-0000-4000-8000-000000000003";
let db: Db;
let area: string;
type Bundle = {
  user_id: string;
  area_id: string;
  primary_area_id: string;
  today: string;
  timezone: string;
  generated_at: string;
  valid_until: string;
  premium_until: string | null;
  cards: { day: string; area_id: string; type: string; body: string | null; locked: boolean }[];
  favorites: { card_id: string; saved_at: string }[];
};
const bundle = (user: string | null, selected = area) =>
  one<Bundle>(db, user, "select dailycards.get_offline_bundle($1)", [selected]);
beforeEach(async () => {
  db = await createDb();
  await createUser(db, FREE);
  await createUser(db, PREMIUM, { premium: true });
  await createUser(db, OTHER);
  area = await seedArea(db, "software", "full");
  for (const type of ["term", "tip", "question"]) await seedCard(db, area, type, 0);
  for (const user of [FREE, PREMIUM]) {
    await as(db, user, "select dailycards.follow_area($1)", [area]);
    await db.query("update dailycards.user_areas set started_on=current_date-40 where user_id=$1", [
      user,
    ]);
  }
});
afterEach(async () => {
  await db.close();
});
it("retorna pacote próprio de 14 dias, com até 2 dias anteriores, sem datas fornecidas pelo cliente", async () => {
  const b = await bundle(FREE);
  expect(b.user_id).toBe(FREE);
  expect(b.area_id).toBe(area);
  expect(b.primary_area_id).toBe(area);
  const delta = (a: string, z: string) =>
    (Date.parse(a + "T12:00Z") - Date.parse(z + "T12:00Z")) / 86400000;
  expect(b.cards.length).toBeGreaterThan(10);
  expect(
    b.cards.every(
      (c) => c.area_id === area && delta(c.day, b.today) >= -2 && delta(c.day, b.today) <= 13,
    ),
  ).toBe(true);
  expect(Date.parse(b.valid_until)).toBeGreaterThan(Date.parse(b.generated_at));
  expect(Date.parse(b.valid_until) - Date.parse(b.generated_at)).toBeLessThanOrEqual(14 * 86400000);
  expect(b.premium_until).toBeNull();
  expect(
    b.cards.filter((c) => c.type === "question").every((c) => c.body === null && c.locked),
  ).toBe(true);
});
it("premium tem explicação e validade limitada ao menor vencimento, inclusive assinatura sem término", async () => {
  await db.query(
    "update dailycards.subscriptions set expires_at=now()+interval '2 days' where user_id=$1",
    [PREMIUM],
  );
  const b = await bundle(PREMIUM);
  expect(
    b.cards.filter((c) => c.type === "question").every((c) => c.body !== null && !c.locked),
  ).toBe(true);
  expect(Date.parse(b.premium_until!)).toBeLessThan(Date.parse(b.valid_until));
  await db.query("update dailycards.subscriptions set expires_at=null where user_id=$1", [PREMIUM]);
  const unbounded = await bundle(PREMIUM);
  expect(unbounded.premium_until).toBe(unbounded.valid_until);
});
it("assinatura expirada e cancelada não emite validade premium", async () => {
  await db.query(
    "update dailycards.subscriptions set expires_at=now()-interval '1 second' where user_id=$1",
    [PREMIUM],
  );
  expect((await bundle(PREMIUM)).premium_until).toBeNull();
  await db.query(
    "update dailycards.subscriptions set expires_at=null,active=false where user_id=$1",
    [PREMIUM],
  );
  expect((await bundle(PREMIUM)).premium_until).toBeNull();
});
it("anônimo e outra conta não conseguem baixar pacote da profissão não seguida", async () => {
  await expect(bundle(null)).rejects.toThrow();
  await expect(bundle(OTHER)).rejects.toThrow("area_not_followed");
  expect(
    (
      await db.query(
        "select has_function_privilege('anon','dailycards.get_offline_bundle(uuid)','EXECUTE') allowed",
      )
    ).rows[0],
  ).toEqual({ allowed: false });
});
it("downgrade nega profissão secundária e mantém a primária, sem conceder por identidade do cliente", async () => {
  const second = await seedArea(db, "design");
  await seedCard(db, second, "term", 0);
  await as(db, PREMIUM, "select dailycards.follow_area($1)", [second]);
  await db.query(
    "update dailycards.user_areas set created_at=now()-interval '1 day' where user_id=$1 and area_id=$2",
    [PREMIUM, area],
  );
  expect((await bundle(PREMIUM, second)).area_id).toBe(second);
  await db.query("update dailycards.subscriptions set active=false where user_id=$1", [PREMIUM]);
  await expect(bundle(PREMIUM, second)).rejects.toThrow("area_not_followed");
  expect((await bundle(PREMIUM)).primary_area_id).toBe(area);
});
it("favoritos incluem data própria, respeitam janela gratuita e não trazem dados de outra conta", async () => {
  const id = await seedCard(db, area, "term", 1);
  await as(db, FREE, "select dailycards.toggle_favorite($1)", [id]);
  const b = await bundle(FREE);
  expect(b.favorites).toHaveLength(1);
  expect(b.favorites[0].card_id).toBe(id);
  expect(Date.parse(b.favorites[0].saved_at)).not.toBeNaN();
  expect((await bundle(PREMIUM)).favorites).toEqual([]);
  await db.query(
    "update dailycards.favorites set created_at=now()-interval '4 days' where user_id=$1",
    [FREE],
  );
  expect((await bundle(FREE)).favorites).toEqual([]);
});
it("cards pausados e camada técnica indisponível não entram no pacote", async () => {
  await db.query("update dailycards.cards set status='paused' where area_id=$1", [area]);
  expect((await bundle(FREE)).cards).toEqual([]);
  const law = await seedArea(db, "direito", "career");
  await seedCard(db, law, "term", 0, { layer: "technical" });
  await as(db, PREMIUM, "select dailycards.follow_area($1)", [law]);
  expect((await bundle(PREMIUM, law)).cards).toEqual([]);
});
