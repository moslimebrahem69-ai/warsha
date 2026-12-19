-- ============================================================================
-- ورشة (Warsha) — مخطط قاعدة البيانات لـ Supabase
-- شغّل الملف كله مرة واحدة من: Supabase Dashboard ← SQL Editor ← New query ← Run
-- ============================================================================

-- ---------- الجداول ----------
create table if not exists public.teams (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default 'مُحرّك',
  tagline     text not null default '',
  accent      text not null default '#B4582B',
  invite_code text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  full_name  text not null default '',
  specialty  text not null default '',
  skills     text[] not null default '{}',
  bio        text not null default '',
  phone      text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.team_members (
  team_id   uuid not null references public.teams(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade,
  role      text not null default 'member' check (role in ('leader', 'member')),
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
create unique index if not exists one_team_per_user on public.team_members(user_id);

create table if not exists public.tasks (
  id          uuid primary key default gen_random_uuid(),
  team_id     uuid not null references public.teams(id) on delete cascade,
  title       text not null,
  description text not null default '',
  priority    text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  due_date    date,
  assign_all  boolean not null default false,
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table if not exists public.task_assignments (
  task_id    uuid not null references public.tasks(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  team_id    uuid not null references public.teams(id) on delete cascade,
  status     text not null default 'todo' check (status in ('todo', 'in_progress', 'review', 'changes', 'done')),
  note       text not null default '',
  feedback   text not null default '',
  updated_at timestamptz not null default now(),
  primary key (task_id, user_id)
);

create table if not exists public.task_comments (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references public.tasks(id) on delete cascade,
  team_id    uuid not null references public.teams(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  body       text not null check (length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create table if not exists public.task_files (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references public.tasks(id) on delete cascade,
  team_id    uuid not null references public.teams(id) on delete cascade,
  uploader   uuid not null references auth.users(id) on delete cascade,
  kind       text not null default 'delivery' check (kind in ('brief', 'delivery')),
  name       text not null,
  path       text not null,
  size       bigint not null default 0,
  mime       text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid not null references public.teams(id) on delete cascade,
  sender     uuid not null references auth.users(id) on delete cascade,
  to_user    uuid references auth.users(id) on delete cascade,
  body       text not null default '' check (length(body) <= 4000),
  file_path  text,
  file_name  text,
  file_mime  text,
  created_at timestamptz not null default now(),
  check (length(body) > 0 or file_path is not null)
);
create index if not exists messages_team_time on public.messages(team_id, created_at desc);

create table if not exists public.announcements (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid not null references public.teams(id) on delete cascade,
  title      text not null,
  body       text not null default '',
  pinned     boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.meetings (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid not null references public.teams(id) on delete cascade,
  title      text not null,
  starts_at  timestamptz not null,
  link       text not null default '',
  notes      text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.files (
  id          uuid primary key default gen_random_uuid(),
  team_id     uuid not null references public.teams(id) on delete cascade,
  uploader    uuid not null references auth.users(id) on delete cascade,
  name        text not null,
  path        text not null,
  size        bigint not null default 0,
  mime        text not null default '',
  folder      text not null default 'عام',
  description text not null default '',
  created_at  timestamptz not null default now()
);

create table if not exists public.projects (
  id          uuid primary key default gen_random_uuid(),
  team_id     uuid not null references public.teams(id) on delete cascade,
  title       text not null,
  description text not null default '',
  field       text not null default '',
  params      jsonb not null default '{}'::jsonb,
  data        jsonb not null default '{}'::jsonb,
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.ai_messages (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid not null references public.teams(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  role       text not null check (role in ('user', 'ai')),
  content    text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.read_state (
  user_id   uuid not null references auth.users(id) on delete cascade,
  team_id   uuid not null references public.teams(id) on delete cascade,
  key       text not null,
  last_read timestamptz not null default now(),
  primary key (user_id, team_id, key)
);

-- ---------- دوال مساعدة (security definer علشان نتجنب تكرار RLS) ----------
create or replace function public.is_member(t uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.team_members where team_id = t and user_id = auth.uid())
$$;

create or replace function public.is_leader(t uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.team_members where team_id = t and user_id = auth.uid() and role = 'leader')
$$;

create or replace function public.shares_team(u uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (
    select 1 from public.team_members a join public.team_members b on a.team_id = b.team_id
    where a.user_id = auth.uid() and b.user_id = u)
$$;

-- ---------- دوال العمليات الحساسة (RPC) ----------
create or replace function public.create_team(p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare tid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if exists (select 1 from team_members where user_id = auth.uid()) then raise exception 'already in a team'; end if;
  insert into teams (name, created_by) values (coalesce(nullif(trim(p_name), ''), 'مُحرّك'), auth.uid()) returning id into tid;
  insert into team_members (team_id, user_id, role) values (tid, auth.uid(), 'leader');
  return tid;
end $$;

create or replace function public.join_team(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare tid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if exists (select 1 from team_members where user_id = auth.uid()) then raise exception 'already in a team'; end if;
  select id into tid from teams where lower(invite_code) = lower(trim(p_code));
  if tid is null then raise exception 'invalid invite code'; end if;
  insert into team_members (team_id, user_id, role) values (tid, auth.uid(), 'member');
  return tid;
end $$;

create or replace function public.regenerate_invite(p_team uuid) returns text
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not is_leader(p_team) then raise exception 'leader only'; end if;
  c := substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
  update teams set invite_code = c where id = p_team;
  return c;
end $$;

create or replace function public.set_member_role(p_team uuid, p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_leader(p_team) then raise exception 'leader only'; end if;
  if p_role not in ('leader', 'member') then raise exception 'bad role'; end if;
  if p_role = 'member' and not exists (select 1 from team_members where team_id = p_team and role = 'leader' and user_id <> p_user) then
    raise exception 'team needs at least one leader';
  end if;
  update team_members set role = p_role where team_id = p_team and user_id = p_user;
end $$;

create or replace function public.remove_member(p_team uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_user <> auth.uid() and not is_leader(p_team) then raise exception 'leader only'; end if;
  if exists (select 1 from team_members where team_id = p_team and user_id = p_user and role = 'leader')
     and not exists (select 1 from team_members where team_id = p_team and role = 'leader' and user_id <> p_user) then
    raise exception 'team needs at least one leader';
  end if;
  delete from task_assignments where team_id = p_team and user_id = p_user;
  delete from team_members where team_id = p_team and user_id = p_user;
end $$;

revoke all on function public.create_team(text), public.join_team(text), public.regenerate_invite(uuid),
  public.set_member_role(uuid, uuid, text), public.remove_member(uuid, uuid) from public, anon;
grant execute on function public.create_team(text), public.join_team(text), public.regenerate_invite(uuid),
  public.set_member_role(uuid, uuid, text), public.remove_member(uuid, uuid) to authenticated;

-- ---------- Triggers ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(new.email, ''), '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- مهمة «للكل»: أنشئ تكليفات لكل الأعضاء الحاليين
create or replace function public.assign_all_on_task() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.assign_all then
    insert into task_assignments (task_id, user_id, team_id)
    select new.id, user_id, new.team_id from team_members where team_id = new.team_id
    on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists tasks_assign_all on public.tasks;
create trigger tasks_assign_all after insert on public.tasks for each row execute function public.assign_all_on_task();

-- عضو جديد: يتكلّف بالمهام المفتوحة «للكل»
create or replace function public.assign_open_to_new_member() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into task_assignments (task_id, user_id, team_id)
  select t.id, new.user_id, new.team_id from tasks t
  where t.team_id = new.team_id and t.assign_all
    and exists (select 1 from task_assignments a where a.task_id = t.id and a.status <> 'done')
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists member_gets_open_tasks on public.team_members;
create trigger member_gets_open_tasks after insert on public.team_members for each row execute function public.assign_open_to_new_member();

-- حماية أعمدة التكليف
create or replace function public.guard_assignment() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.task_id <> old.task_id or new.user_id <> old.user_id or new.team_id <> old.team_id then
    raise exception 'immutable columns';
  end if;
  if not is_leader(old.team_id) and new.feedback is distinct from old.feedback then
    raise exception 'only the leader can write feedback';
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists guard_assignment_trg on public.task_assignments;
create trigger guard_assignment_trg before update on public.task_assignments for each row execute function public.guard_assignment();

create or replace function public.touch_updated() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists projects_touch on public.projects;
create trigger projects_touch before update on public.projects for each row execute function public.touch_updated();

-- ---------- RLS ----------
alter table public.teams            enable row level security;
alter table public.profiles         enable row level security;
alter table public.team_members     enable row level security;
alter table public.tasks            enable row level security;
alter table public.task_assignments enable row level security;
alter table public.task_comments    enable row level security;
alter table public.task_files       enable row level security;
alter table public.messages         enable row level security;
alter table public.announcements    enable row level security;
alter table public.meetings         enable row level security;
alter table public.files            enable row level security;
alter table public.projects         enable row level security;
alter table public.ai_messages      enable row level security;
alter table public.read_state       enable row level security;

create policy teams_select on public.teams for select to authenticated using (public.is_member(id));
create policy teams_update on public.teams for update to authenticated using (public.is_leader(id)) with check (public.is_leader(id));

create policy profiles_select on public.profiles for select to authenticated using (id = auth.uid() or public.shares_team(id));
create policy profiles_insert on public.profiles for insert to authenticated with check (id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy members_select on public.team_members for select to authenticated using (public.is_member(team_id));

create policy tasks_select on public.tasks for select to authenticated using (public.is_member(team_id));
create policy tasks_insert on public.tasks for insert to authenticated with check (public.is_leader(team_id));
create policy tasks_update on public.tasks for update to authenticated using (public.is_leader(team_id)) with check (public.is_leader(team_id));
create policy tasks_delete on public.tasks for delete to authenticated using (public.is_leader(team_id));

create policy assign_select on public.task_assignments for select to authenticated using (public.is_member(team_id));
create policy assign_insert on public.task_assignments for insert to authenticated
  with check (public.is_leader(team_id) and exists (select 1 from public.tasks t where t.id = task_id and t.team_id = task_assignments.team_id)
              and exists (select 1 from public.team_members m where m.team_id = task_assignments.team_id and m.user_id = task_assignments.user_id));
create policy assign_update on public.task_assignments for update to authenticated
  using (public.is_leader(team_id) or user_id = auth.uid())
  with check (public.is_leader(team_id) or (user_id = auth.uid() and status in ('todo', 'in_progress', 'review')));
create policy assign_delete on public.task_assignments for delete to authenticated using (public.is_leader(team_id));

create policy comments_select on public.task_comments for select to authenticated using (public.is_member(team_id));
create policy comments_insert on public.task_comments for insert to authenticated
  with check (public.is_member(team_id) and user_id = auth.uid() and exists (select 1 from public.tasks t where t.id = task_id and t.team_id = task_comments.team_id));
create policy comments_delete on public.task_comments for delete to authenticated using (user_id = auth.uid() or public.is_leader(team_id));

create policy tfiles_select on public.task_files for select to authenticated using (public.is_member(team_id));
create policy tfiles_insert on public.task_files for insert to authenticated
  with check (public.is_member(team_id) and uploader = auth.uid() and (kind = 'delivery' or public.is_leader(team_id))
              and exists (select 1 from public.tasks t where t.id = task_id and t.team_id = task_files.team_id));
create policy tfiles_delete on public.task_files for delete to authenticated using (uploader = auth.uid() or public.is_leader(team_id));

create policy msg_select on public.messages for select to authenticated
  using (public.is_member(team_id) and (to_user is null or to_user = auth.uid() or sender = auth.uid()));
create policy msg_insert on public.messages for insert to authenticated
  with check (public.is_member(team_id) and sender = auth.uid()
              and (to_user is null or exists (select 1 from public.team_members m where m.team_id = messages.team_id and m.user_id = to_user)));
create policy msg_delete on public.messages for delete to authenticated
  using (sender = auth.uid() or (to_user is null and public.is_leader(team_id)));

create policy ann_select on public.announcements for select to authenticated using (public.is_member(team_id));
create policy ann_write on public.announcements for all to authenticated using (public.is_leader(team_id)) with check (public.is_leader(team_id));

create policy meet_select on public.meetings for select to authenticated using (public.is_member(team_id));
create policy meet_write on public.meetings for all to authenticated using (public.is_leader(team_id)) with check (public.is_leader(team_id));

create policy files_select on public.files for select to authenticated using (public.is_member(team_id));
create policy files_insert on public.files for insert to authenticated with check (public.is_member(team_id) and uploader = auth.uid());
create policy files_delete on public.files for delete to authenticated using (uploader = auth.uid() or public.is_leader(team_id));

create policy proj_select on public.projects for select to authenticated using (public.is_member(team_id));
create policy proj_insert on public.projects for insert to authenticated with check (public.is_member(team_id) and created_by = auth.uid());
create policy proj_update on public.projects for update to authenticated using (created_by = auth.uid() or public.is_leader(team_id)) with check (public.is_member(team_id));
create policy proj_delete on public.projects for delete to authenticated using (created_by = auth.uid() or public.is_leader(team_id));

create policy ai_own on public.ai_messages for all to authenticated using (user_id = auth.uid() and public.is_member(team_id)) with check (user_id = auth.uid() and public.is_member(team_id));
create policy read_own on public.read_state for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- التخزين (الملفات) ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('team-files', 'team-files', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

create or replace function public.storage_team(p_name text) returns uuid
language sql immutable as $$
  select case when (storage.foldername(p_name))[1] ~ '^[0-9a-fA-F-]{36}$' then ((storage.foldername(p_name))[1])::uuid else null end
$$;

create policy team_files_select on storage.objects for select to authenticated
  using (bucket_id = 'team-files' and public.storage_team(name) is not null and public.is_member(public.storage_team(name)));
create policy team_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'team-files' and public.storage_team(name) is not null and public.is_member(public.storage_team(name)));
create policy team_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'team-files' and public.storage_team(name) is not null and (owner = auth.uid() or public.is_leader(public.storage_team(name))));

-- ---------- Realtime ----------
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['messages', 'tasks', 'task_assignments', 'task_comments', 'task_files', 'announcements', 'meetings', 'files', 'projects', 'team_members', 'teams', 'profiles'] loop
      begin
        execute format('alter publication supabase_realtime add table public.%I', t);
      exception when duplicate_object then null;
      end;
    end loop;
  end if;
end $$;
