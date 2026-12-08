-- Histórico interno do app, também protegido por RLS mesmo fora da API.
create table if not exists dailycards_private.schema_migrations (
  filename text primary key,
  sha256 text not null,
  applied_at timestamptz not null default now()
);
alter table dailycards_private.schema_migrations enable row level security;
revoke all on dailycards_private.schema_migrations from public, anon, authenticated;
