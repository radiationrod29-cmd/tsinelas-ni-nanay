-- =====================================================================
-- Tsinelas ni Nanay — Supabase setup
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- Safe to run again (it drops and recreates the game's own objects only).
-- Before playing: Authentication → Sign In / Providers → turn ON "Allow anonymous sign-ins".
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- clean re-run ----------
drop table if exists public.actions cascade;
drop table if exists public.private_hands cascade;
drop table if exists public.host_secrets cascade;
drop table if exists public.game_state cascade;
drop table if exists public.room_players cascade;
drop table if exists public.room_secrets cascade;
drop table if exists public.rooms cascade;
drop table if exists public.card_sets cascade;
drop function if exists public.create_room(text, text, int, text, int);
drop function if exists public.join_room(text, text, text, int);
drop function if exists public.is_room_member(uuid);
drop function if exists public.is_room_host(uuid);

-- ---------- tables ----------
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null default 'Tsinelas ni Nanay',
  host_id uuid not null references auth.users(id) on delete cascade,
  max_players int not null default 5 check (max_players between 2 and 5),
  status text not null default 'lobby' check (status in ('lobby','playing','over')),
  settings jsonb not null default '{}'::jsonb,   -- bots, speed, card set
  has_password boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- password hashes live apart from rooms so no player can ever read them
create table public.room_secrets (
  room_id uuid primary key references public.rooms(id) on delete cascade,
  password_hash text
);

create table public.room_players (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  avatar int not null default 0,
  seat int not null check (seat between 0 and 4),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id),
  unique (room_id, seat)
);

-- what everyone may see (no hands, no pile order)
create table public.game_state (
  room_id uuid primary key references public.rooms(id) on delete cascade,
  v bigint not null default 0,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

-- each human's own hand: only that player (and the host who deals) can read it
create table public.private_hands (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

-- the full game (pile order, bots' hands): host only
create table public.host_secrets (
  room_id uuid primary key references public.rooms(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- players' moves, read and cleared by the host
create table public.actions (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  payload jsonb not null,
  created_at timestamptz not null default now()
);
create index actions_room_idx on public.actions(room_id, id);

-- developer card sets
create table public.card_sets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  cards jsonb not null,
  is_public boolean not null default false,
  updated_at timestamptz not null default now()
);

-- ---------- helper checks (bypass RLS safely) ----------
create function public.is_room_member(r uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from room_players where room_id = r and user_id = auth.uid());
$$;
create function public.is_room_host(r uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from rooms where id = r and host_id = auth.uid());
$$;

-- ---------- row level security ----------
alter table public.rooms enable row level security;
alter table public.room_secrets enable row level security;   -- no policies: nobody reads it directly
alter table public.room_players enable row level security;
alter table public.game_state enable row level security;
alter table public.private_hands enable row level security;
alter table public.host_secrets enable row level security;
alter table public.actions enable row level security;
alter table public.card_sets enable row level security;

create policy rooms_read   on public.rooms for select to authenticated using (host_id = auth.uid() or public.is_room_member(id));
create policy rooms_update on public.rooms for update to authenticated using (host_id = auth.uid()) with check (host_id = auth.uid());
create policy rooms_delete on public.rooms for delete to authenticated using (host_id = auth.uid());

create policy players_read   on public.room_players for select to authenticated using (public.is_room_member(room_id) or public.is_room_host(room_id));
create policy players_update on public.room_players for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy players_leave  on public.room_players for delete to authenticated using (user_id = auth.uid() or public.is_room_host(room_id));

create policy state_read  on public.game_state for select to authenticated using (public.is_room_member(room_id));
create policy state_write on public.game_state for all to authenticated using (public.is_room_host(room_id)) with check (public.is_room_host(room_id));

create policy hand_read  on public.private_hands for select to authenticated using (user_id = auth.uid() or public.is_room_host(room_id));
create policy hand_write on public.private_hands for all to authenticated using (public.is_room_host(room_id)) with check (public.is_room_host(room_id));

create policy secret_all on public.host_secrets for all to authenticated using (public.is_room_host(room_id)) with check (public.is_room_host(room_id));

create policy actions_insert on public.actions for insert to authenticated with check (user_id = auth.uid() and public.is_room_member(room_id));
create policy actions_read   on public.actions for select to authenticated using (public.is_room_host(room_id));
create policy actions_delete on public.actions for delete to authenticated using (public.is_room_host(room_id));

create policy sets_read   on public.card_sets for select to authenticated using (owner_id = auth.uid() or is_public);
create policy sets_insert on public.card_sets for insert to authenticated with check (owner_id = auth.uid());
create policy sets_update on public.card_sets for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy sets_delete on public.card_sets for delete to authenticated using (owner_id = auth.uid());

-- ---------- table access for signed-in players (rules above still decide which rows) ----------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.rooms, public.room_players, public.game_state,
  public.private_hands, public.host_secrets, public.actions, public.card_sets to authenticated;
revoke all on public.room_secrets from anon, authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ---------- room functions ----------
create function public.create_room(p_name text, p_password text, p_max int, p_display text, p_avatar int)
returns table (room_id uuid, room_code text)
language plpgsql security definer set search_path = public, extensions as $$
declare v_code text; v_id uuid; i int;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;
  -- one open room per host: close older ones
  delete from rooms where host_id = auth.uid() and created_at < now() - interval '12 hours';
  loop
    v_code := '';
    for i in 1..5 loop
      v_code := v_code || substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1);
    end loop;
    exit when not exists (select 1 from rooms where code = v_code);
  end loop;
  insert into rooms (code, name, host_id, max_players, has_password)
  values (v_code, left(coalesce(nullif(trim(p_name), ''), 'Tsinelas ni Nanay'), 40), auth.uid(),
          greatest(2, least(5, coalesce(p_max, 5))), coalesce(p_password, '') <> '')
  returning id into v_id;
  insert into room_secrets (room_id, password_hash)
  values (v_id, case when coalesce(p_password, '') = '' then null else crypt(p_password, gen_salt('bf')) end);
  insert into room_players (room_id, user_id, name, avatar, seat)
  values (v_id, auth.uid(), left(coalesce(nullif(trim(p_display), ''), 'Host'), 20), coalesce(p_avatar, 0), 0);
  return query select v_id, v_code;
end $$;

create function public.join_room(p_code text, p_password text, p_display text, p_avatar int)
returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare r rooms; v_hash text; v_seat int; v_count int; v_bots int;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;
  select * into r from rooms where code = upper(trim(p_code));
  if not found then raise exception 'ROOM_NOT_FOUND'; end if;
  select password_hash into v_hash from room_secrets where room_id = r.id;
  if v_hash is not null and crypt(coalesce(p_password, ''), v_hash) <> v_hash then
    raise exception 'WRONG_PASSWORD';
  end if;
  -- already in the room (e.g. refreshed the page): just update name/avatar
  if exists (select 1 from room_players where room_id = r.id and user_id = auth.uid()) then
    update room_players set name = left(coalesce(nullif(trim(p_display), ''), name), 20), avatar = coalesce(p_avatar, avatar)
    where room_id = r.id and user_id = auth.uid();
    return r.id;
  end if;
  if r.status <> 'lobby' then raise exception 'GAME_STARTED'; end if;
  select count(*) into v_count from room_players where room_id = r.id;
  v_bots := coalesce((r.settings->>'bots')::int, 0);
  if v_count + v_bots >= r.max_players then raise exception 'ROOM_FULL'; end if;
  select min(s) into v_seat from generate_series(0, 4) s
  where s not in (select seat from room_players where room_id = r.id);
  insert into room_players (room_id, user_id, name, avatar, seat)
  values (r.id, auth.uid(), left(coalesce(nullif(trim(p_display), ''), 'Player'), 20), coalesce(p_avatar, 0), v_seat);
  return r.id;
end $$;

revoke all on function public.create_room(text, text, int, text, int) from public, anon;
revoke all on function public.join_room(text, text, text, int) from public, anon;
grant execute on function public.create_room(text, text, int, text, int) to authenticated;
grant execute on function public.join_room(text, text, text, int) to authenticated;

-- ---------- realtime ----------
alter table public.room_players replica identity full;
do $$ begin
  begin alter publication supabase_realtime add table public.rooms; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.room_players; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.game_state; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.private_hands; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.actions; exception when duplicate_object then null; end;
end $$;

-- ---------- card art storage (public pictures, upload into your own folder) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('card-art', 'card-art', true, 1048576, array['image/png','image/jpeg','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 1048576;

drop policy if exists card_art_insert on storage.objects;
drop policy if exists card_art_update on storage.objects;
drop policy if exists card_art_delete on storage.objects;
create policy card_art_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'card-art' and (storage.foldername(name))[1] = auth.uid()::text);
create policy card_art_update on storage.objects for update to authenticated
  using (bucket_id = 'card-art' and (storage.foldername(name))[1] = auth.uid()::text);
create policy card_art_delete on storage.objects for delete to authenticated
  using (bucket_id = 'card-art' and (storage.foldername(name))[1] = auth.uid()::text);
