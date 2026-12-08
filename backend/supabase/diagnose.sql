-- Somente leitura. Executar no SQL Editor do projeto de destino antes da instalação.
select current_database() as database, current_user as executor;
select nspname as schema_name from pg_catalog.pg_namespace
where nspname not like 'pg_%' and nspname <> 'information_schema' order by nspname;
select schemaname, tablename from pg_catalog.pg_tables
where schemaname in ('dailycards','dailycards_private') order by schemaname,tablename;
select n.nspname as schema_name, p.proname as function_name,
       pg_catalog.pg_get_function_identity_arguments(p.oid) as arguments,
       p.prosecdef as security_definer, p.proconfig as config
from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace
where n.nspname in ('dailycards','dailycards_private') order by 1,2,3;
select t.tgname as trigger_name, n.nspname as handler_schema, p.proname as handler
from pg_catalog.pg_trigger t join pg_catalog.pg_proc p on p.oid=t.tgfoid
join pg_catalog.pg_namespace n on n.oid=p.pronamespace
where t.tgrelid='auth.users'::regclass and not t.tgisinternal order by 1;
select schemaname,tablename,policyname,roles,cmd from pg_catalog.pg_policies
where schemaname='dailycards' order by tablename,policyname;
select extname,extversion from pg_catalog.pg_extension where extname='pg_cron';
select current_setting('pgrst.db_schemas',true) as exposed_schemas_setting;
