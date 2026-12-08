import { readFile } from "node:fs/promises";
import { afterEach, expect, it } from "vitest";
import { areas as mobileAreas } from "../../../mobile/src/lib/preview-model";
import { as, createDb, createUser, seedArea, seedCard, type Db } from "./db";

let db: Db | undefined;
afterEach(async () => {
  await db?.close();
  db = undefined;
});
const migration = () =>
  readFile(new URL("../migrations/0003_launch_catalog.sql", import.meta.url), "utf8");
const uid = "00000000-0000-4000-8000-000000000001";
const additions = new Set(["infraestrutura-redes", "cloud-devops", "ciberseguranca"]);

it("instala o catálogo público sem seed, em paridade com as 19 profissões do app", async () => {
  db = await createDb();
  const rows = await as(
    db,
    null,
    `select a.slug, a.group_key, a.name_key, c.layer, a.sort
    from dailycards.areas a join dailycards.area_countries c on c.area_id = a.id
    where c.country = 'BR' order by a.sort`,
  );
  expect(rows).toEqual(
    mobileAreas.map((a, i) => ({
      slug: a.slug,
      group_key: a.group,
      name_key: `area.${a.key}`,
      layer: a.layer,
      sort: (i + 1) * 10,
    })),
  );
  expect(rows.filter((a) => a.layer === "full")).toHaveLength(13);
  expect(rows.filter((a) => a.layer === "career")).toHaveLength(6);
  expect((await db.query("select * from dailycards.cards")).rows).toEqual([]);
  expect((await db.query("select * from dailycards.trend_sources")).rows).toEqual([]);
});

it("atualiza um catálogo de 16 sem perder UUIDs, vínculos, feedback, outros países ou desativações", async () => {
  db = await createDb("0002_cron.sql");
  const ids = new Map<string, string>();
  for (const area of mobileAreas.filter((a) => !additions.has(a.slug))) {
    ids.set(area.slug, await seedArea(db, area.slug, area.layer));
  }
  await createUser(db, uid);
  const software = ids.get("software")!;
  await as(db, uid, "select dailycards.follow_area($1)", [software]);
  const card = await seedCard(db, software, "term", 0);
  await as(db, uid, "select dailycards.rate_card($1, 4)", [card]);
  await as(db, uid, "select dailycards.toggle_favorite($1)", [card]);
  await db.query("update dailycards.areas set active = false where slug = 'rh'");
  await db.query("insert into dailycards.area_countries values ($1, 'US', 'career')", [software]);
  const tables = ["cards", "card_versions", "user_areas", "profiles", "ratings", "favorites"];
  const before = await Promise.all(
    tables.map((table) => db!.query(`select * from dailycards.${table}`)),
  );
  await db.exec(await migration());
  await db.exec(await migration());
  const current = (
    await db.query<{ slug: string; id: string }>("select slug, id from dailycards.areas")
  ).rows;
  expect(current).toHaveLength(19);
  for (const [slug, id] of ids) expect(current.find((a) => a.slug === slug)?.id).toBe(id);
  for (const [i, table] of tables.entries())
    expect((await db.query(`select * from dailycards.${table}`)).rows).toEqual(before[i].rows);
  expect((await db.query("select active from dailycards.areas where slug = 'rh'")).rows).toEqual([
    { active: false },
  ]);
  expect(
    (await db.query("select layer from dailycards.area_countries where country = 'US'")).rows,
  ).toEqual([{ layer: "career" }]);
  expect((await as(db, null, "select slug from dailycards.areas where slug = 'rh'")).length).toBe(
    0,
  );
});

it("catálogo público não permite escrita nem acesso sem login às profissões seguidas", async () => {
  db = await createDb();
  await createUser(db, uid);
  const cloud = (
    await as<{ id: string }>(
      db,
      null,
      "select id from dailycards.areas where slug = 'cloud-devops'",
    )
  )[0].id;
  const cyber = (
    await as<{ id: string }>(
      db,
      null,
      "select id from dailycards.areas where slug = 'ciberseguranca'",
    )
  )[0].id;
  await expect(as(db, null, "select dailycards.follow_area($1)", [cloud])).rejects.toThrow();
  await expect(
    as(db, null, "update dailycards.areas set active = false where id = $1", [cloud]),
  ).rejects.toThrow();
  await expect(
    as(db, uid, "update dailycards.area_countries set layer = 'full' where layer = 'career'"),
  ).rejects.toThrow();
  await as(db, uid, "select dailycards.follow_area($1)", [cloud]);
  await expect(as(db, uid, "select dailycards.follow_area($1)", [cyber])).rejects.toThrow(
    /premium_required/,
  );
  const other = "00000000-0000-4000-8000-000000000002";
  await createUser(db, other);
  expect(
    await as(db, other, "select * from dailycards.user_areas where user_id = $1", [uid]),
  ).toEqual([]);
});
