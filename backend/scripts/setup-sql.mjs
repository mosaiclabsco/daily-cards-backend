import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

export async function installationSql() {
  const dir = new URL("../supabase/migrations/", import.meta.url);
  const files = (await readdir(dir)).filter((name) => /^\d+_[a-z0-9_]+\.sql$/.test(name)).sort();
  const parts = [
    `-- Instalação nova de Daily Cards, sem seed de conteúdo e sem tabelas em public.
-- Recusa qualquer schema Daily Cards existente. Auditar supabase/diagnose.sql primeiro.
-- O histórico pertence ao app e não altera o ledger de migrações dos outros apps.
begin;
do $guard$
begin
  if exists(select 1 from pg_catalog.pg_namespace where nspname in ('dailycards','dailycards_private')) then
    raise exception 'dailycards_schema_already_exists: auditar e aplicar somente migracoes pendentes';
  end if;
end
$guard$;`,
  ];
  for (const [index, file] of files.entries()) {
    const sql = await readFile(new URL(file, dir), "utf8");
    const hash = createHash("sha256").update(sql).digest("hex");
    parts.push(
      `\n-- Migração: ${file}\n${sql.replace(/^begin;\s*$/gim, "").replace(/^commit;\s*$/gim, "")}`,
    );
    if (index === 0)
      parts.push(`create table dailycards_private.schema_migrations (
      filename text primary key, sha256 text not null, applied_at timestamptz not null default now()
    );
    alter table dailycards_private.schema_migrations enable row level security;
    revoke all on dailycards_private.schema_migrations from public, anon, authenticated;`);
    parts.push(
      `insert into dailycards_private.schema_migrations(filename,sha256) values ('${file}','${hash}');`,
    );
  }
  parts.push("commit;\n");
  return parts.join("\n");
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const output = process.argv[2];
  if (!output) throw Error("Uso: node scripts/setup-sql.mjs /caminho/initial-install.sql");
  await writeFile(output, await installationSql(), { flag: "wx" });
  console.log(`SQL gerado em ${output}; revisar e executar no SQL Editor após diagnóstico.`);
}
