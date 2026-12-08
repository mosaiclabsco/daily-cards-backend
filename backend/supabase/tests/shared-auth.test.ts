import { readFile } from "node:fs/promises";
import { afterEach, expect, it } from "vitest";
import { as, createDb, createUser, seedCard, type Db } from "./db";

let db: Db | undefined;
const USER = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
afterEach(async () => {
  await db?.close();
  db = undefined;
});

it("cadastro em outro app não cria perfil Daily Cards; adesão explícita aceita identidade existente", async () => {
  db = await createDb();
  await db.query("insert into auth.users (id,email) values ($1,'existing@example.test')", [USER]);
  expect((await db.query("select * from dailycards.profiles")).rows).toEqual([]);
  const area = (
    await db.query<{ id: string }>("select id from dailycards.areas where slug = 'software'")
  ).rows[0].id;
  await expect(as(db, USER, "select dailycards.follow_area($1)", [area])).rejects.toThrow(
    "profile_required",
  );
  await expect(
    as(db, null, "select dailycards.save_profile('works','pt-BR','BR','America/Sao_Paulo')"),
  ).rejects.toThrow();
  await as(db, USER, "select dailycards.save_profile('works','pt-BR','BR','America/Sao_Paulo')");
  await as(db, USER, "select dailycards.save_profile(null,null,null,null)");
  const rows = await as(db, USER, "select id,relationship from dailycards.profiles");
  expect(rows).toEqual([{ id: USER, relationship: "works" }]);
  await as(db, USER, "select dailycards.follow_area($1)", [area]);
});

it("exclusão do app preserva identidade e outro schema, apaga dados próprios e não afeta outra conta", async () => {
  db = await createDb();
  await createUser(db, USER, { premium: true, admin: true });
  await createUser(db, OTHER);
  await db.exec(
    "create schema sibling_app; create table sibling_app.profiles (id uuid primary key references auth.users(id) on delete cascade, note text)",
  );
  await db.query("insert into sibling_app.profiles values ($1,'outro app')", [USER]);
  const area = (
    await db.query<{ id: string }>("select id from dailycards.areas where slug = 'software'")
  ).rows[0].id;
  const card = await seedCard(db, area, "term", 0);
  for (const uid of [USER, OTHER]) {
    await as(db, uid, "select dailycards.follow_area($1)", [area]);
    await as(db, uid, "select dailycards.toggle_favorite($1)", [card]);
    await as(db, uid, "select dailycards.rate_card($1,4)", [card]);
    await as(db, uid, "select dailycards.report_card($1,'confusing','minha sugestão',null)", [
      card,
    ]);
  }
  await db.query(
    "insert into dailycards.email_outbox(user_id,template,payload) values ($1,'report_applied','{}')",
    [USER],
  );
  await db.query(
    "insert into dailycards.waitlist(email,profession) select email,'software' from auth.users where id=$1",
    [USER],
  );
  await db.query(
    "insert into dailycards.revenuecat_events(id,type,app_user_id,payload) values ('event','TEST',$1,$2)",
    [USER, JSON.stringify({ event: { app_user_id: USER } })],
  );
  await expect(as(db, null, "select dailycards.delete_account()")).rejects.toThrow();
  await expect(
    as(db, USER, "delete from dailycards.profiles where id=$1", [OTHER]),
  ).rejects.toThrow();
  await as(db, USER, "select dailycards.delete_account()");
  await as(db, USER, "select dailycards.delete_account()");
  expect((await db.query("select id from auth.users order by id")).rows).toEqual([
    { id: USER },
    { id: OTHER },
  ]);
  expect((await db.query("select * from sibling_app.profiles")).rows).toEqual([
    { id: USER, note: "outro app" },
  ]);
  for (const table of [
    "profiles",
    "user_areas",
    "favorites",
    "ratings",
    "reports",
    "email_outbox",
    "admins",
    "subscriptions",
  ]) {
    const field = table === "profiles" ? "id" : "user_id";
    expect(
      (await db.query(`select * from dailycards.${table} where ${field}=$1`, [USER])).rows,
    ).toEqual([]);
  }
  expect(
    (
      await db.query(
        "select app_user_id,payload from dailycards.revenuecat_events where id='event'",
      )
    ).rows,
  ).toEqual([{ app_user_id: null, payload: {} }]);
  expect((await db.query("select * from dailycards.waitlist")).rows).toEqual([]);
  expect(await as(db, OTHER, "select * from dailycards.favorites")).toHaveLength(1);
  expect(await as(db, OTHER, "select * from dailycards.reports")).toHaveLength(1);
  await expect(as(db, USER, "select dailycards.follow_area($1)", [area])).rejects.toThrow(
    "profile_required",
  );
  await as(db, USER, "select dailycards.save_profile('curious','pt-BR','BR','America/Sao_Paulo')");
  expect(
    (
      await db.query<{ premium: boolean }>("select dailycards_private.is_premium($1) premium", [
        USER,
      ])
    ).rows[0].premium,
  ).toBe(false);
  expect(await as(db, USER, "select * from dailycards.favorites")).toEqual([]);
});

it("assinatura não pode existir sem adesão ao app", async () => {
  db = await createDb();
  await db.query("insert into auth.users(id,email) values ($1,'sibling@example.test')", [USER]);
  await expect(
    db.query("insert into dailycards.subscriptions(user_id,active) values ($1,true)", [USER]),
  ).rejects.toThrow();
});

it("upgrade preserva usuário pré-existente com assinatura e não importa identidades dos outros apps", async () => {
  db = await createDb("0003_launch_catalog.sql");
  await db.query(
    "insert into auth.users(id,email) values ($1,'paid@example.test'),($2,'other@example.test')",
    [USER, OTHER],
  );
  await db.query("delete from dailycards.profiles where id in ($1,$2)", [USER, OTHER]);
  await db.query("insert into dailycards.subscriptions(user_id,active) values ($1,true)", [USER]);
  const sql = await readFile(
    new URL("../migrations/0004_shared_auth.sql", import.meta.url),
    "utf8",
  );
  await db.exec(sql);
  await db.exec(sql);
  expect((await db.query("select id from dailycards.profiles")).rows).toEqual([{ id: USER }]);
  expect(
    (await db.query("select active from dailycards.subscriptions where user_id=$1", [USER])).rows,
  ).toEqual([{ active: true }]);
  expect((await db.query("select id from auth.users order by id")).rows).toEqual([
    { id: USER },
    { id: OTHER },
  ]);
});
