-- Optional dev migration: apply only to a dedicated test Supabase project before production rollout.
begin;
create table if not exists public.atlas_b50_shares (
  token text primary key check (token ~ '^[a-f0-9]{64}$'),
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object' and octet_length(snapshot::text) <= 32000)
);
alter table public.atlas_b50_shares enable row level security;
revoke all on public.atlas_b50_shares from public, anon, authenticated;
create index if not exists atlas_b50_share_owner_idx on public.atlas_b50_shares(owner_id, created_at);
create index if not exists atlas_b50_share_created_idx on public.atlas_b50_shares(created_at);

create or replace function public.atlas_create_b50_share(snapshot jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  share_key text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if actor is null then raise exception 'Login required' using errcode='42501'; end if;
  if snapshot is null or jsonb_typeof(snapshot) <> 'object' or octet_length(snapshot::text) > 32000
     or snapshot->>'v' is distinct from '1'
     or jsonb_typeof(snapshot->'b') is distinct from 'array'
     or jsonb_typeof(snapshot->'n') is distinct from 'array'
     then raise exception 'Invalid snapshot'; end if;
  if jsonb_array_length(snapshot->'b') > 30 or jsonb_array_length(snapshot->'n') > 20
     or jsonb_array_length(snapshot->'b') + jsonb_array_length(snapshot->'n') = 0
     then raise exception 'Invalid chart count'; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text, 3941));
  delete from public.atlas_b50_shares where created_at <= now() - interval '30 minutes';
  if (select count(*) from public.atlas_b50_shares s where s.owner_id=actor) >= 5 then
    raise exception 'Too many active shares';
  end if;
  insert into public.atlas_b50_shares(token,owner_id,snapshot) values (share_key,actor,snapshot);
  return share_key;
end;
$$;

create or replace function public.atlas_read_b50_share(share_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('snapshot', s.snapshot, 'created_at', s.created_at,
         'seconds_left', floor(extract(epoch from ((s.created_at + interval '30 minutes') - now()))))
  from public.atlas_b50_shares s
  where share_token ~ '^[a-f0-9]{64}$' and s.token=share_token
    and s.created_at > now() - interval '30 minutes'
$$;

revoke all on function public.atlas_create_b50_share(jsonb) from public, anon, authenticated;
grant execute on function public.atlas_create_b50_share(jsonb) to authenticated;
revoke all on function public.atlas_read_b50_share(text) from public, anon, authenticated;
grant execute on function public.atlas_read_b50_share(text) to anon, authenticated;
commit;
