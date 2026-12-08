create function dailycards.get_offline_bundle(p_area uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := dailycards_private.require_user();
  prof dailycards.profiles;
  today date;
  valid_until timestamptz;
  premium_until timestamptz;
  saved jsonb;
begin
  if not dailycards_private.can_access_area(uid, p_area) then
    raise exception 'area_not_followed' using errcode = '42501';
  end if;
  select * into prof from dailycards.profiles p where p.id = uid;
  if not found then
    raise exception 'profile_required' using errcode = '42501';
  end if;
  today := dailycards_private.user_today(uid);
  valid_until := (today + 14)::timestamp at time zone prof.timezone;
  select least(coalesce(s.expires_at, valid_until), valid_until) into premium_until
  from dailycards.subscriptions s
  where s.user_id = uid and s.entitlement = 'premium' and s.active
    and (s.expires_at is null or s.expires_at > now());
  select coalesce(jsonb_agg(item || jsonb_build_object('saved_at', f.created_at) order by f.created_at desc), '[]'::jsonb)
    into saved
  from jsonb_array_elements(dailycards.list_favorites()) item
  join dailycards.favorites f on f.card_id = (item->>'card_id')::uuid and f.user_id = uid;
  return jsonb_build_object(
    'user_id', uid, 'area_id', p_area,
    'primary_area_id', dailycards_private.primary_area(uid),
    'timezone', prof.timezone, 'locale', prof.locale, 'country', prof.country,
    'today', today, 'generated_at', now(), 'valid_until', valid_until,
    'premium_until', premium_until,
    'cards', dailycards.get_track(p_area, today - 2, today + 13),
    'favorites', saved
  );
end
$$;
revoke all on function dailycards.get_offline_bundle(uuid) from public, anon;
grant execute on function dailycards.get_offline_bundle(uuid) to authenticated;
