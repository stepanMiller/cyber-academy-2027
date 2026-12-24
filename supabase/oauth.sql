-- Run after bootstrap.sql, only for the Supabase Edge deployment.
begin;
create table private.academy_grants (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 client text not null,
 challenge text not null,
 code_hash text unique,
 access_hash text unique,
 refresh_hash text unique,
 access_until timestamptz,
 deadline timestamptz not null
);
create index academy_grants_owner_idx on private.academy_grants(owner_id);
create index academy_grants_expiry_idx on private.academy_grants(deadline);
alter table private.academy_grants enable row level security;
revoke all on private.academy_grants from public,anon,authenticated;
grant usage on schema private to service_role;
grant select, insert, update, delete on private.academy_grants to service_role;
grant select on private.academy_profiles to service_role;

create function public.academy_oauth(op text, p jsonb)
returns jsonb language plpgsql security invoker set search_path=''
as $$
declare
  g private.academy_grants;
  profile jsonb;
begin
  if op='read' then
    select * into g from private.academy_grants where access_hash=p->>'access' and access_until>now() and deadline>now();
    if not found then return '{"denied":true}'::jsonb; end if;
    if p->>'method'='tools/call' then
      select jsonb_build_object('revision',revision,'state',state) into profile from private.academy_profiles where user_id=g.owner_id;
    end if;
    return coalesce(profile,'{"revision":0,"state":null}'::jsonb);
  elsif op='approve' then
    delete from private.academy_grants where deadline<=now();
    insert into private.academy_grants(owner_id,client,challenge,code_hash,deadline)
      values((p->>'owner')::uuid,p->>'client',p->>'challenge',p->>'code',now()+interval '1 minute');
  elsif op='exchange' or op='refresh' then
    update private.academy_grants set code_hash=null,access_hash=p->>'access',refresh_hash=p->>'refresh',
      access_until=now()+interval '15 minutes',
      deadline=case when op='exchange' then now()+interval '30 days' else deadline end
      where client=p->>'client' and deadline>now() and (
        (op='exchange' and code_hash=p->>'old' and challenge=p->>'challenge')
        or (op='refresh' and refresh_hash=p->>'old'))
      returning * into g;
    if not found then return '{"denied":true}'::jsonb; end if;
    return jsonb_build_object('seconds',greatest(1,least(900,trunc(extract(epoch from(g.deadline-now()))))));
  elsif op='revoke' then
    delete from private.academy_grants where client=p->>'client' and (access_hash=p->>'token' or refresh_hash=p->>'token');
  elsif op='revoke_all' then
    delete from private.academy_grants where owner_id=(p->>'owner')::uuid;
  else raise exception 'unsupported operation';
  end if;
  return '{"ok":true}'::jsonb;
end;
$$;
revoke all on function public.academy_oauth(text,jsonb) from public,anon,authenticated;
grant execute on function public.academy_oauth(text,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;