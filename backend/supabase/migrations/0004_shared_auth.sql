-- A identidade pertence ao projeto compartilhado; a adesão pertence ao app.
begin;

drop trigger if exists dailycards_on_auth_user_created on auth.users;
drop function if exists dailycards_private.handle_new_user();

create or replace function dailycards.save_profile(
  p_relationship text, p_locale text, p_country text, p_timezone text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := dailycards_private.require_user();
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text, 0));
  if p_relationship is not null and p_relationship not in ('works', 'studies', 'curious') then
    raise exception 'invalid_relationship' using errcode = '22023';
  end if;
  if p_timezone is not null
     and not exists (select 1 from pg_catalog.pg_timezone_names tz where tz.name = p_timezone) then
    raise exception 'invalid_timezone' using errcode = '22023';
  end if;
  insert into dailycards.profiles as p (id, relationship, locale, country, timezone)
  values (uid, p_relationship, coalesce(p_locale, 'pt-BR'), coalesce(p_country, 'BR'),
          coalesce(p_timezone, 'America/Sao_Paulo'))
  on conflict (id) do update set
    relationship = coalesce(p_relationship, p.relationship),
    locale = coalesce(p_locale, p.locale),
    country = coalesce(p_country, p.country),
    timezone = coalesce(p_timezone, p.timezone),
    updated_at = now();
end
$$;

create or replace function dailycards.follow_area(p_area uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := dailycards_private.require_user();
begin
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  if not exists (select 1 from dailycards.profiles p where p.id = uid) then
    raise exception 'profile_required' using errcode = '42501';
  end if;
  if not exists (select 1 from dailycards.areas a where a.id = p_area and a.active) then
    raise exception 'area_not_found' using errcode = 'P0002';
  end if;
  if exists (select 1 from dailycards.user_areas ua where ua.user_id = uid and ua.area_id = p_area) then
    return;
  end if;
  if not dailycards_private.is_premium(uid)
     and exists (select 1 from dailycards.user_areas ua where ua.user_id = uid) then
    raise exception 'premium_required' using errcode = 'P0001';
  end if;
  insert into dailycards.user_areas (user_id, area_id, started_on)
  values (uid, p_area, dailycards_private.user_today(uid));
end
$$;

-- Uma assinatura existente é evidência de adesão ao Daily Cards, inclusive antes
-- do antigo trigger ter sido instalado. Nenhum usuário de outro app é importado.
insert into dailycards.profiles (id)
select distinct user_id from dailycards.subscriptions
on conflict (id) do nothing;
alter table dailycards.subscriptions drop constraint subscriptions_user_id_fkey;
alter table dailycards.subscriptions add constraint subscriptions_user_id_fkey
  foreign key (user_id) references dailycards.profiles(id) on delete cascade;

create or replace function dailycards.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := dailycards_private.require_user();
  account_email text;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text, 0));
  select email into account_email from auth.users where id = uid;
  delete from dailycards.reports where user_id = uid;
  delete from dailycards.email_outbox where user_id = uid;
  delete from dailycards.waitlist where lower(email) = lower(account_email);
  delete from dailycards.admins where user_id = uid;
  update dailycards.card_versions set created_by = null where created_by = uid;
  update dailycards.weekly_picks set approved_by = null where approved_by = uid;
  update dailycards.reviews set reviewer = null where reviewer = uid;
  -- Preserva a chave de deduplicação, removendo o payload pessoal do cache.
  update dailycards.revenuecat_events set app_user_id = null, payload = '{}'::jsonb
  where app_user_id = uid::text
     or payload->'event'->>'app_user_id' = uid::text
     or payload->'event'->>'original_app_user_id' = uid::text
     or (payload->'event'->'aliases') @> pg_catalog.jsonb_build_array(uid::text)
     or (payload->'event'->'transferred_from') @> pg_catalog.jsonb_build_array(uid::text)
     or (payload->'event'->'transferred_to') @> pg_catalog.jsonb_build_array(uid::text);
  delete from dailycards.profiles where id = uid;
end
$$;
revoke all on function dailycards.delete_account() from public, anon;
grant execute on function dailycards.delete_account() to authenticated;
-- create or replace preserva grants anteriores; declarados para auditoria.
revoke all on function dailycards.save_profile(text,text,text,text) from public, anon;
grant execute on function dailycards.save_profile(text,text,text,text) to authenticated;

commit;
