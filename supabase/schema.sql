-- ============================================================================
-- LBracing Ops Deploy — database schema
--
-- Paste this whole file into the Supabase SQL Editor and run it.
-- It is idempotent: running it again is safe.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. Tables
-- ----------------------------------------------------------------------------

-- One row per staff member, mirroring auth.users.
create table if not exists public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  email           text,
  display_name    text,
  callsign        text,
  role            text not null default 'pending'
                    check (role in ('pending', 'staff', 'tss', 'rrt', 'admin')),
  duty_status     text not null default 'off_duty'
                    check (duty_status in ('off_duty', 'available', 'dispatched')),
  current_call_id bigint,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- The dispatch board. `id` is the Call # shown in the UI (Call #1, Call #2...).
create table if not exists public.calls (
  id            bigint generated always as identity primary key,
  incident_type text not null
                  check (incident_type in ('sc_deploy', 'medical', 'tow', 'marshal',
                                           'all_clear', 'crash', 'off_track', 'other')),
  location      text not null default '',
  status        text not null default 'open'
                  check (status in ('open', 'en_route', 'on_scene', 'closed')),
  notes         text,
  created_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  closed_at     timestamptz
);

-- Which units are dispatched to which call.
create table if not exists public.call_units (
  call_id     bigint not null references public.calls (id) on delete cascade,
  profile_id  uuid   not null references public.profiles (id) on delete cascade,
  assigned_at timestamptz not null default now(),
  primary key (call_id, profile_id)
);

-- Added after `calls` exists, because the two tables reference each other.
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_current_call_id_fkey'
  ) then
    alter table public.profiles
      add constraint profiles_current_call_id_fkey
      foreign key (current_call_id) references public.calls (id) on delete set null;
  end if;
end $$;

-- Heartbeat table. Every connected client stamps its own row every few seconds;
-- `mark_unit_off_duty` reads it to double-check that a unit really is gone
-- before taking it off duty. Deliberately NOT in the realtime publication —
-- broadcasting a row per user every 10s to every client would drown the board.
create table if not exists public.unit_presence (
  profile_id   uuid primary key references public.profiles (id) on delete cascade,
  last_seen_at timestamptz not null default now()
);

-- Single-row table: is a race happening right now? Moderators set it, everyone
-- sees it live at the top of the board.
create table if not exists public.race_status (
  id         smallint primary key default 1 check (id = 1),
  state      text not null default 'none'
               check (state in ('none', 'starting_soon', 'in_progress',
                                'paused', 'finished')),
  label      text,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into public.race_status (id) values (1) on conflict (id) do nothing;

-- The track maps. One row per circuit the server races on.
-- `path` is the drawn circuit — a JSON array of {"x":0..1,"y":0..1} points in
-- fractions of the background image, so the layout survives swapping the image
-- for a bigger scan. `aspect` is that image's width / height.
create table if not exists public.tracks (
  id         bigint generated always as identity primary key,
  name       text not null,
  image_url  text,
  aspect     double precision not null default 1,
  path       jsonb not null default '[]'::jsonb,
  closed     boolean not null default true,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Single row: which of those tracks the server is racing on right now. Dispatch
-- always picks locations off this one, so everybody is looking at the same map.
create table if not exists public.map_config (
  id              smallint primary key default 1 check (id = 1),
  active_track_id bigint references public.tracks (id) on delete set null,
  updated_by      uuid references public.profiles (id) on delete set null,
  updated_at      timestamptz not null default now()
);
insert into public.map_config (id) values (1) on conflict (id) do nothing;

-- Named pins on a map — what dispatch actually taps to set a location.
create table if not exists public.map_markers (
  id         bigint generated always as identity primary key,
  name       text not null,
  x          double precision not null check (x >= 0 and x <= 1),
  y          double precision not null check (y >= 0 and y <= 1),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.map_markers
  add column if not exists track_id bigint
    references public.tracks (id) on delete cascade;

-- Where the call is, not just what it is called. Filled in when the location
-- came off the map; left null when somebody typed free text. `track_id` records
-- which map those coordinates belong to, so switching the active circuit later
-- never makes an old call point at the wrong place.
alter table public.calls
  add column if not exists location_x double precision;
alter table public.calls
  add column if not exists location_y double precision;
alter table public.calls
  add column if not exists track_id bigint
    references public.tracks (id) on delete set null;

create index if not exists map_markers_track_idx on public.map_markers (track_id);
create index if not exists calls_status_created_idx
  on public.calls (status, created_at desc);
create index if not exists calls_closed_at_idx
  on public.calls (closed_at desc) where closed_at is not null;
create index if not exists call_units_profile_idx
  on public.call_units (profile_id);
create index if not exists profiles_role_idx on public.profiles (role);


-- ---- One map -> many tracks -------------------------------------------------
--
-- The first version of the map was a single row in `track_layout`. This lifts
-- whatever was drawn there into `tracks` as the first circuit, adopts the pins
-- that came with it, and makes it the active one — nobody loses a track they
-- already drew. Runs only when the old table is still there, so re-running this
-- file after the move is a no-op.
-- Every reference to the old table goes through `execute`: plpgsql resolves
-- types and relations when the block is compiled, so a plain mention of a table
-- that is already gone would fail here before the guard above ever runs.
do $$
declare
  legacy_image  text;
  legacy_aspect double precision;
  legacy_path   jsonb;
  legacy_closed boolean;
  legacy_by     uuid;
  has_markers   boolean;
  new_track_id  bigint;
begin
  if to_regclass('public.track_layout') is null then
    return;
  end if;

  execute 'select image_url, aspect, path, closed, updated_by
             from public.track_layout where id = 1'
    into legacy_image, legacy_aspect, legacy_path, legacy_closed, legacy_by;

  select exists (select 1 from public.map_markers) into has_markers;

  if legacy_image is not null
     or coalesce(jsonb_array_length(legacy_path), 0) > 0
     or has_markers then
    -- The old table tracked who last edited it; a track records who made it.
    insert into public.tracks (name, image_url, aspect, path, closed, created_by)
    values ('Main Circuit', legacy_image, coalesce(legacy_aspect, 1),
            coalesce(legacy_path, '[]'::jsonb), coalesce(legacy_closed, true),
            legacy_by)
    returning id into new_track_id;

    update public.map_markers set track_id = new_track_id where track_id is null;
    update public.map_config set active_track_id = new_track_id where id = 1;
  end if;

  execute 'drop table public.track_layout';
end $$;

-- Any pin that somehow has no track left (only reachable from a half-applied
-- upgrade) gets one, so `track_id` can be made mandatory.
do $$
declare
  orphan_track_id bigint;
begin
  if exists (select 1 from public.map_markers where track_id is null) then
    select id into orphan_track_id from public.tracks order by id limit 1;

    if orphan_track_id is null then
      insert into public.tracks (name) values ('Main Circuit')
      returning id into orphan_track_id;
      update public.map_config set active_track_id = orphan_track_id where id = 1;
    end if;

    update public.map_markers set track_id = orphan_track_id where track_id is null;
  end if;

  alter table public.map_markers alter column track_id set not null;
end $$;


-- ----------------------------------------------------------------------------
-- 2. Helper functions
-- ----------------------------------------------------------------------------

-- Reads the caller's role WITHOUT going through RLS on profiles. Policies on
-- profiles call this, so a plain sub-select here would recurse infinitely.
create or replace function public.my_role()
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- "Approved" = signed up AND given a team by an admin.
create or replace function public.is_approved()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(public.my_role() <> 'pending', false);
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(public.my_role() = 'admin', false);
$$;

-- Who may run the deploy system: open calls, move them along, assign units.
-- TSS and RRT are dispatched *to* calls, so they get the board read-only —
-- they can still go on/off duty and clear themselves from a call.
create or replace function public.is_dispatcher()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(public.my_role() in ('staff', 'admin'), false);
$$;


-- ---- Presence reaping -------------------------------------------------------
--
-- A unit that closes the tab, loses signal or has its phone go to sleep can no
-- longer take itself off duty, and RLS quite rightly stops other units writing
-- to its profile. So the clients report the disconnect and these two functions
-- do the write — but only ever in one direction (something -> off_duty) and
-- only when the heartbeat agrees the unit really has gone quiet. That way a
-- client with a stale view can never yank a working unit off the board.

create or replace function public.mark_unit_off_duty(target uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  seen timestamptz;
begin
  if not public.is_approved() then
    raise exception 'Not allowed';
  end if;

  select last_seen_at into seen
    from public.unit_presence where profile_id = target;

  -- Still beating = still here. Presence said otherwise, but the heartbeat is
  -- the tie-breaker: refuse and let the caller try again later.
  if seen is not null and seen > now() - interval '12 seconds' then
    return false;
  end if;

  update public.profiles
     set duty_status = 'off_duty'
   where id = target
     and duty_status <> 'off_duty';

  return found;
end $$;

-- Safety net for the case presence cannot cover: the last person on the server
-- closes their tab, so nobody is left to notice they left. Every client runs
-- this on load and periodically, which is enough to clean up before the next
-- session starts.
create or replace function public.reap_stale_units(max_idle_seconds int default 180)
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  cutoff timestamptz := now() - make_interval(secs => greatest(max_idle_seconds, 60));
  n int;
begin
  if not public.is_approved() then
    raise exception 'Not allowed';
  end if;

  update public.profiles p
     set duty_status = 'off_duty'
   where p.duty_status <> 'off_duty'
     and coalesce(
           (select up.last_seen_at from public.unit_presence up
             where up.profile_id = p.id),
           p.updated_at
         ) < cutoff;

  get diagnostics n = row_count;
  return n;
end $$;


-- ----------------------------------------------------------------------------
-- 3. Triggers
-- ----------------------------------------------------------------------------

-- Create the profile when someone signs up.
-- Bootstrap: the very first account becomes admin, so there is somebody who can
-- approve everyone else. Every later signup lands as 'pending'.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  first_user boolean;
begin
  select not exists (select 1 from public.profiles) into first_user;

  insert into public.profiles (id, email, display_name, callsign, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'callsign',
    case when first_user then 'admin' else 'pending' end
  )
  on conflict (id) do nothing;

  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- Stops a user promoting themselves by calling the REST API directly.
-- RLS lets them update their own row (name, callsign, duty status) — this makes
-- sure `role` is not part of what they can change.
create or replace function public.guard_role_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.role is distinct from old.role
     and auth.uid() is not null           -- null = service role / SQL editor
     and not public.is_admin() then
    raise exception 'Only an admin can change a role';
  end if;

  new.updated_at := now();
  return new;
end $$;

drop trigger if exists profiles_guard_role on public.profiles;
create trigger profiles_guard_role
  before update on public.profiles
  for each row execute function public.guard_role_change();


-- Stops the server from ending up with nobody who can administer it — which is
-- exactly what happens when the only admin demotes themselves. Promote a second
-- admin first, then step down.
create or replace function public.protect_last_admin()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  admin_count int;
begin
  -- Same escape hatch as guard_role_change: the SQL editor runs without a JWT,
  -- so the project owner can always dig themselves out from the dashboard.
  if auth.uid() is null then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  -- Only an admin *losing* the role is interesting.
  if tg_op = 'UPDATE' then
    if old.role <> 'admin' or new.role = 'admin' then
      return new;
    end if;
  elsif old.role <> 'admin' then
    return old;
  end if;

  select count(*) into admin_count from public.profiles where role = 'admin';

  if admin_count <= 1 then
    raise exception
      'There must always be at least one admin. Promote somebody else first.';
  end if;

  return case when tg_op = 'DELETE' then old else new end;
end $$;

drop trigger if exists profiles_protect_last_admin on public.profiles;
create trigger profiles_protect_last_admin
  before update or delete on public.profiles
  for each row execute function public.protect_last_admin();


-- Keep a unit's duty status in sync with its call assignments, server-side, so
-- every connected client sees the same thing without doing the work itself.
create or replace function public.sync_unit_status()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target uuid := coalesce(new.profile_id, old.profile_id);
  other_call bigint;
begin
  if tg_op = 'INSERT' then
    update public.profiles
       set duty_status = 'dispatched', current_call_id = new.call_id
     where id = target;
    return new;
  end if;

  -- Unassigned: fall back to another still-open call, else go Available.
  select cu.call_id into other_call
    from public.call_units cu
    join public.calls c on c.id = cu.call_id
   where cu.profile_id = target
     and c.status <> 'closed'
   order by cu.assigned_at desc
   limit 1;

  update public.profiles
     set duty_status = case
                         when duty_status = 'off_duty' then 'off_duty'
                         when other_call is not null then 'dispatched'
                         else 'available'
                       end,
         current_call_id = other_call
   where id = target;

  return old;
end $$;

drop trigger if exists call_units_sync_status on public.call_units;
create trigger call_units_sync_status
  after insert or delete on public.call_units
  for each row execute function public.sync_unit_status();


create or replace function public.touch_call()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();

  if new.status = 'closed' and old.status <> 'closed' then
    new.closed_at := now();
  elsif new.status <> 'closed' then
    new.closed_at := null;   -- call was reopened
  end if;

  return new;
end $$;

drop trigger if exists calls_touch on public.calls;
create trigger calls_touch
  before update on public.calls
  for each row execute function public.touch_call();


-- Closing a call frees its units.
create or replace function public.release_units_on_close()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.status = 'closed' and old.status <> 'closed' then
    update public.profiles
       set duty_status = case when duty_status = 'off_duty' then 'off_duty'
                              else 'available' end,
           current_call_id = null
     where current_call_id = new.id;
  end if;

  return new;
end $$;

drop trigger if exists calls_release_units on public.calls;
create trigger calls_release_units
  after update on public.calls
  for each row execute function public.release_units_on_close();


-- "Race in Progress since 14:32" comes from this, so the timestamp has to be
-- stamped server-side rather than trusted from whoever flipped the switch.
create or replace function public.touch_row()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists race_status_touch on public.race_status;
create trigger race_status_touch
  before update on public.race_status
  for each row execute function public.touch_row();

drop trigger if exists tracks_touch on public.tracks;
create trigger tracks_touch
  before update on public.tracks
  for each row execute function public.touch_row();

drop trigger if exists map_config_touch on public.map_config;
create trigger map_config_touch
  before update on public.map_config
  for each row execute function public.touch_row();

drop trigger if exists map_markers_touch on public.map_markers;
create trigger map_markers_touch
  before update on public.map_markers
  for each row execute function public.touch_row();


-- ----------------------------------------------------------------------------
-- 4. Row Level Security
-- ----------------------------------------------------------------------------

alter table public.profiles      enable row level security;
alter table public.calls         enable row level security;
alter table public.call_units    enable row level security;
alter table public.unit_presence enable row level security;
alter table public.race_status   enable row level security;
alter table public.tracks        enable row level security;
alter table public.map_config    enable row level security;
alter table public.map_markers   enable row level security;

-- profiles ---------------------------------------------------------------
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_approved());
  -- ^ a pending user can still read their own row, which is how the app knows
  --   to show them the "awaiting approval" screen.

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists profiles_update_admin on public.profiles;
create policy profiles_update_admin on public.profiles
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists profiles_delete_admin on public.profiles;
create policy profiles_delete_admin on public.profiles
  for delete to authenticated
  using (public.is_admin() and id <> auth.uid());

-- calls ------------------------------------------------------------------
-- Everyone approved watches the board; only dispatchers change it.
drop policy if exists calls_select on public.calls;
create policy calls_select on public.calls
  for select to authenticated using (public.is_approved());

drop policy if exists calls_insert on public.calls;
create policy calls_insert on public.calls
  for insert to authenticated
  with check (public.is_dispatcher() and created_by = auth.uid());

drop policy if exists calls_update on public.calls;
create policy calls_update on public.calls
  for update to authenticated
  using (public.is_dispatcher()) with check (public.is_dispatcher());

drop policy if exists calls_delete_admin on public.calls;
create policy calls_delete_admin on public.calls
  for delete to authenticated using (public.is_admin());

-- call_units -------------------------------------------------------------
drop policy if exists call_units_select on public.call_units;
create policy call_units_select on public.call_units
  for select to authenticated using (public.is_approved());

drop policy if exists call_units_insert on public.call_units;
create policy call_units_insert on public.call_units
  for insert to authenticated with check (public.is_dispatcher());

-- A unit may always clear itself off a call ("available again"), even though it
-- cannot dispatch anyone — including itself.
drop policy if exists call_units_delete on public.call_units;
create policy call_units_delete on public.call_units
  for delete to authenticated
  using (public.is_dispatcher() or profile_id = auth.uid());

-- unit_presence ----------------------------------------------------------
-- You may only stamp your own heartbeat. Everyone approved can read them, so a
-- client can tell how long ago a unit was last seen.
drop policy if exists unit_presence_select on public.unit_presence;
create policy unit_presence_select on public.unit_presence
  for select to authenticated using (public.is_approved());

drop policy if exists unit_presence_write_self on public.unit_presence;
create policy unit_presence_write_self on public.unit_presence
  for insert to authenticated with check (profile_id = auth.uid());

drop policy if exists unit_presence_update_self on public.unit_presence;
create policy unit_presence_update_self on public.unit_presence
  for update to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- race_status ------------------------------------------------------------
-- Read-only for the whole server; only admins flip it.
drop policy if exists race_status_select on public.race_status;
create policy race_status_select on public.race_status
  for select to authenticated using (public.is_approved());

drop policy if exists race_status_update_admin on public.race_status;
create policy race_status_update_admin on public.race_status
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- tracks / map_config / map_markers --------------------------------------
-- Everyone uses the map to pick a location; dispatchers (staff/admin) draw it
-- and choose which circuit the server is racing on.
drop policy if exists tracks_select on public.tracks;
create policy tracks_select on public.tracks
  for select to authenticated using (public.is_approved());

drop policy if exists tracks_insert on public.tracks;
create policy tracks_insert on public.tracks
  for insert to authenticated with check (public.is_dispatcher());

drop policy if exists tracks_update on public.tracks;
create policy tracks_update on public.tracks
  for update to authenticated
  using (public.is_dispatcher()) with check (public.is_dispatcher());

drop policy if exists tracks_delete on public.tracks;
create policy tracks_delete on public.tracks
  for delete to authenticated using (public.is_dispatcher());

drop policy if exists map_config_select on public.map_config;
create policy map_config_select on public.map_config
  for select to authenticated using (public.is_approved());

drop policy if exists map_config_update on public.map_config;
create policy map_config_update on public.map_config
  for update to authenticated
  using (public.is_dispatcher()) with check (public.is_dispatcher());

drop policy if exists map_markers_select on public.map_markers;
create policy map_markers_select on public.map_markers
  for select to authenticated using (public.is_approved());

drop policy if exists map_markers_insert on public.map_markers;
create policy map_markers_insert on public.map_markers
  for insert to authenticated with check (public.is_dispatcher());

drop policy if exists map_markers_update on public.map_markers;
create policy map_markers_update on public.map_markers
  for update to authenticated
  using (public.is_dispatcher()) with check (public.is_dispatcher());

drop policy if exists map_markers_delete on public.map_markers;
create policy map_markers_delete on public.map_markers
  for delete to authenticated using (public.is_dispatcher());


grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.calls, public.call_units
  to authenticated;
grant select, insert, update on public.unit_presence to authenticated;
grant select, update on public.race_status, public.map_config to authenticated;
grant select, insert, update, delete on public.tracks, public.map_markers
  to authenticated;
grant usage, select on sequence public.map_markers_id_seq to authenticated;
grant usage, select on sequence public.tracks_id_seq to authenticated;
grant execute on function public.mark_unit_off_duty(uuid) to authenticated;
grant execute on function public.reap_stale_units(int) to authenticated;


-- ----------------------------------------------------------------------------
-- 4b. Storage — the track map background image
--
-- Public bucket so <img src> works without signing every request; writing is
-- still restricted to dispatchers.
--
-- Wrapped in an exception handler on purpose: `storage.objects` belongs to
-- Supabase, not to us, and on some projects the SQL Editor is not allowed to
-- put policies on it. This whole file runs as ONE transaction, so letting that
-- error escape would roll back the entire schema over an optional feature.
-- If it does get skipped, the map still works from a pasted image URL, and the
-- bucket can be created by hand in Storage.
-- ----------------------------------------------------------------------------

do $$
begin
  insert into storage.buckets (id, name, public)
  values ('track-map', 'track-map', true)
  on conflict (id) do nothing;

  execute 'drop policy if exists track_map_read on storage.objects';
  execute $p$create policy track_map_read on storage.objects
             for select to public using (bucket_id = 'track-map')$p$;

  execute 'drop policy if exists track_map_write on storage.objects';
  execute $p$create policy track_map_write on storage.objects
             for insert to authenticated
             with check (bucket_id = 'track-map' and public.is_dispatcher())$p$;

  execute 'drop policy if exists track_map_update on storage.objects';
  execute $p$create policy track_map_update on storage.objects
             for update to authenticated
             using (bucket_id = 'track-map' and public.is_dispatcher())$p$;

  execute 'drop policy if exists track_map_delete on storage.objects';
  execute $p$create policy track_map_delete on storage.objects
             for delete to authenticated
             using (bucket_id = 'track-map' and public.is_dispatcher())$p$;
exception
  when insufficient_privilege or undefined_table then
    raise notice
      'Skipped the track-map storage bucket (no permission). Create it by hand in Storage, or just paste an image URL in the Map editor.';
end $$;


-- ----------------------------------------------------------------------------
-- 5. Realtime
--
-- REPLICA IDENTITY FULL is required for RLS to be applied to UPDATE/DELETE
-- payloads — without it those events are filtered out and the board goes stale.
-- ----------------------------------------------------------------------------

alter table public.profiles     replica identity full;
alter table public.calls        replica identity full;
alter table public.call_units   replica identity full;
alter table public.race_status  replica identity full;
alter table public.tracks       replica identity full;
alter table public.map_config   replica identity full;
alter table public.map_markers  replica identity full;

do $$
declare
  t text;
begin
  foreach t in array array['profiles', 'calls', 'call_units', 'race_status',
                           'tracks', 'map_config', 'map_markers'] loop
    if not exists (
      select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
