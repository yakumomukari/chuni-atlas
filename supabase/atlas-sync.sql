-- Run in the dedicated CHUNI Atlas Supabase project as its database owner.
begin;
create table if not exists public.atlas_snapshots (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 1 check (revision > 0),
  payload jsonb not null check (
    jsonb_typeof(payload) = 'object'
    and payload ?& array['format','formatVersion','scores','playlogs']
    and payload->>'format' = 'chuni-atlas-scores'
    and payload->>'formatVersion' = '1'
    and jsonb_typeof(payload->'scores') = 'array'
    and jsonb_typeof(payload->'playlogs') = 'array'
    and length(payload::text) <= 4000000
  ),
  updated_at timestamptz not null default now()
);
alter table public.atlas_snapshots enable row level security;
revoke all on table public.atlas_snapshots from anon, authenticated;
grant select, insert, update on table public.atlas_snapshots to authenticated;
drop policy if exists atlas_select_own on public.atlas_snapshots;
drop policy if exists atlas_insert_own on public.atlas_snapshots;
drop policy if exists atlas_update_own on public.atlas_snapshots;
create policy atlas_select_own on public.atlas_snapshots for select to authenticated using ((select auth.uid()) = owner_id);
create policy atlas_insert_own on public.atlas_snapshots for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy atlas_update_own on public.atlas_snapshots for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create or replace function public.atlas_save_snapshot(expected_revision bigint, snapshot jsonb)
returns bigint language plpgsql security invoker set search_path = '' as $$
declare
  actor uuid := auth.uid();
  next_revision bigint;
begin
  if actor is null then
    raise exception 'Login required' using errcode = '42501';
  end if;
  if expected_revision = 0 then
    insert into public.atlas_snapshots(owner_id, payload) values (actor, snapshot)
      on conflict (owner_id) do nothing returning revision into next_revision;
  else
    update public.atlas_snapshots
       set payload = snapshot, revision = revision + 1, updated_at = now()
     where owner_id = actor and revision = expected_revision
     returning revision into next_revision;
  end if;
  return next_revision;
end;
$$;
revoke all on function public.atlas_save_snapshot(bigint,jsonb) from public, anon;
grant execute on function public.atlas_save_snapshot(bigint,jsonb) to authenticated;
commit;
