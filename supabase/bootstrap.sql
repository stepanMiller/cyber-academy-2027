-- Cyber Academy 2027 · Release 1.1
-- Однократная установка в пустом Supabase. В Data API открывать только public.
begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated, service_role;
grant usage on schema private to authenticated;

create table private.academy_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null check (revision > 0),
  state jsonb not null check (jsonb_typeof(state) = 'object')
);

create table private.academy_archives (
  user_id uuid not null references auth.users(id) on delete cascade,
  revision bigint not null check (revision >= 0),
  created_at timestamptz not null default clock_timestamp(),
  state jsonb,
  source jsonb not null,
  primary key (user_id, revision),
  check ((revision = 0) = (state is null))
);

alter table private.academy_profiles enable row level security;
alter table private.academy_archives enable row level security;

revoke all on private.academy_profiles, private.academy_archives
  from public, anon, authenticated, service_role;
grant select, insert on private.academy_profiles, private.academy_archives to authenticated;
grant update (revision, state) on private.academy_profiles to authenticated;

-- Проверять даже при пустом профиле. Гостевой вход Supabase тоже даёт роль authenticated.
create function private.academy_owner()
returns uuid
language plpgsql stable security invoker set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_claims jsonb := auth.jwt();
begin
  if v_user is null
     or v_claims ->> 'role' is distinct from 'authenticated'
     or v_claims ->> 'client_id' is not null
     or coalesce(v_claims ->> 'is_anonymous', 'false') <> 'false' then
    raise exception 'A direct user session is required' using errcode = '42501';
  end if;
  return v_user;
end;
$$;

revoke all on function private.academy_owner() from public, anon, authenticated, service_role;
grant execute on function private.academy_owner() to authenticated;

create policy academy_profile_read on private.academy_profiles
  for select to authenticated using (user_id = (select private.academy_owner()));
create policy academy_profile_insert on private.academy_profiles
  for insert to authenticated with check (user_id = (select private.academy_owner()));
create policy academy_profile_update on private.academy_profiles
  for update to authenticated using (user_id = (select private.academy_owner()))
  with check (user_id = (select private.academy_owner()));
create policy academy_archive_read on private.academy_archives
  for select to authenticated using (user_id = (select private.academy_owner()));
create policy academy_archive_insert on private.academy_archives
  for insert to authenticated with check (user_id = (select private.academy_owner()));

create function public.academy_read()
returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  v_user uuid := private.academy_owner();
  v_result jsonb;
begin
  select jsonb_build_object('revision', revision, 'state', state)
    into v_result from private.academy_profiles where user_id = v_user;
  return coalesce(v_result, '{"revision":0,"state":null}'::jsonb);
end;
$$;

create function public.academy_write(
  p_revision bigint, p_state jsonb, p_source jsonb default null
)
returns jsonb
language plpgsql volatile security invoker set search_path = ''
as $$
declare
  v_user uuid := private.academy_owner();
  v_previous jsonb;
begin
  if p_revision = 0 then
    -- Два устройства могут одновременно увидеть пустой профиль.
    insert into private.academy_profiles (user_id, revision, state)
      values (v_user, 1, p_state)
      on conflict (user_id) do nothing;
    if not found then
      return '{"conflict":true}'::jsonb;
    end if;
  else
    -- Под блокировкой сохраняем именно ту версию, с которой началось объединение.
    select state into v_previous from private.academy_profiles
      where user_id = v_user and revision = p_revision for update;
    if not found then
      return '{"conflict":true}'::jsonb;
    end if;
    update private.academy_profiles
      set revision = p_revision + 1, state = p_state
      where user_id = v_user and revision = p_revision;
    if not found then
      return '{"conflict":true}'::jsonb;
    end if;
  end if;
  if p_source is not null and p_source <> 'null'::jsonb then
    insert into private.academy_archives (user_id, revision, state, source)
      values (v_user, p_revision, v_previous, p_source);
  end if;
  return jsonb_build_object('revision', p_revision + 1);
end;
$$;

create function public.academy_backups()
returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  v_user uuid := private.academy_owner();
  v_items jsonb;
begin
  select jsonb_agg(jsonb_build_object(
      'revision', revision,
      'created', floor(extract(epoch from created_at) * 1000)::bigint
    ) order by revision desc)
    into v_items from private.academy_archives where user_id = v_user;
  return jsonb_build_object('backups', coalesce(v_items, '[]'::jsonb));
end;
$$;

create function public.academy_backup(p_revision bigint)
returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  v_user uuid := private.academy_owner();
  v_result jsonb;
begin
  select jsonb_build_object('state', state, 'source', source)
    into v_result from private.academy_archives
    where user_id = v_user and revision = p_revision;
  return v_result;
end;
$$;

revoke all on function public.academy_read(),
  public.academy_write(bigint, jsonb, jsonb),
  public.academy_backups(), public.academy_backup(bigint)
  from public, anon, authenticated, service_role;
grant execute on function public.academy_read(),
  public.academy_write(bigint, jsonb, jsonb),
  public.academy_backups(), public.academy_backup(bigint)
  to authenticated;

notify pgrst, 'reload schema';
commit;
