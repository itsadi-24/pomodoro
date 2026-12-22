-- Pomodoro lightweight cloud sync schema (applied to project fmzqsydxdbumgjqfefyl).
-- Keeps custom uploaded photo/audio blobs local in IndexedDB; syncs only sessions, tasks,
-- YouTube tracks, and portable settings per authenticated user.

create table if not exists public.sessions (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  mode text not null check (mode in ('focus', 'short', 'long')),
  started_at bigint not null,
  ended_at bigint not null,
  planned_sec integer not null,
  focused_sec integer not null,
  completed boolean not null,
  task_id text,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists sessions_user_started_idx on public.sessions (user_id, started_at desc);

create table if not exists public.tasks (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  title text not null,
  estimate integer,
  done boolean not null default false,
  done_at bigint,
  created_at bigint not null,
  sort_order double precision not null,
  status text not null default 'todo' check (status in ('backlog', 'todo', 'in_progress', 'done', 'canceled')),
  priority text not null default 'none' check (priority in ('none', 'low', 'medium', 'high', 'urgent')),
  due_date text,
  labels text[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.tracks (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  kind text not null check (kind = 'youtube'),
  title text not null,
  sort_order double precision not null,
  auto_title boolean,
  youtube jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.sessions enable row level security;
alter table public.tasks enable row level security;
alter table public.tracks enable row level security;
alter table public.settings enable row level security;

grant select, insert, update, delete on public.sessions to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, update, delete on public.tracks to authenticated;
grant select, insert, update, delete on public.settings to authenticated;

drop policy if exists "sessions_select_own" on public.sessions;
create policy "sessions_select_own" on public.sessions for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "sessions_insert_own" on public.sessions;
create policy "sessions_insert_own" on public.sessions for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "sessions_update_own" on public.sessions;
create policy "sessions_update_own" on public.sessions for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "sessions_delete_own" on public.sessions;
create policy "sessions_delete_own" on public.sessions for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "tasks_select_own" on public.tasks;
create policy "tasks_select_own" on public.tasks for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "tasks_insert_own" on public.tasks;
create policy "tasks_insert_own" on public.tasks for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own" on public.tasks for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "tasks_delete_own" on public.tasks;
create policy "tasks_delete_own" on public.tasks for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "tracks_select_own" on public.tracks;
create policy "tracks_select_own" on public.tracks for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "tracks_insert_own" on public.tracks;
create policy "tracks_insert_own" on public.tracks for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "tracks_update_own" on public.tracks;
create policy "tracks_update_own" on public.tracks for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "tracks_delete_own" on public.tracks;
create policy "tracks_delete_own" on public.tracks for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "settings_select_own" on public.settings;
create policy "settings_select_own" on public.settings for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "settings_insert_own" on public.settings;
create policy "settings_insert_own" on public.settings for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "settings_update_own" on public.settings;
create policy "settings_update_own" on public.settings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "settings_delete_own" on public.settings;
create policy "settings_delete_own" on public.settings for delete to authenticated using ((select auth.uid()) = user_id);
