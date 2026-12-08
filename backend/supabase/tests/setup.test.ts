import { PGlite } from "@electric-sql/pglite";
import { afterEach, expect, it } from "vitest";
import { installationSql } from "../../scripts/setup-sql.mjs";
let db: PGlite | undefined;
afterEach(async () => {
  await db?.close();
  db = undefined;
});
it("instalador é transacional, sem conteúdo e recusa schemas existentes sem tocar em outro app", async () => {
  db = new PGlite();
  await db.exec(`create schema auth; create role anon; create role authenticated; create role service_role;
    create table auth.users(id uuid primary key,email text);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
    create schema sibling_app;create table sibling_app.keep(id int primary key);insert into sibling_app.keep values(1);`);
  const sql = await installationSql();
  await db.exec(sql);
  expect((await db.query("select count(*)::int n from dailycards.areas")).rows[0]).toEqual({
    n: 19,
  });
  expect((await db.query("select * from dailycards.cards")).rows).toEqual([]);
  expect(
    (await db.query("select filename from dailycards_private.schema_migrations order by filename"))
      .rows,
  ).toHaveLength(7);
  expect(
    (await db.query("select tgname from pg_trigger where tgname='dailycards_on_auth_user_created'"))
      .rows,
  ).toEqual([]);
  await expect(db.exec(sql)).rejects.toThrow("dailycards_schema_already_exists");
  await db.exec("rollback;");
  expect((await db.query("select * from sibling_app.keep")).rows).toEqual([{ id: 1 }]);
});
