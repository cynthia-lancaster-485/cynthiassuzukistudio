-- Cynthia's Suzuki Studio
-- Tables, Row Level Security, storage rules, and the small set of functions
-- the app calls (claim a parent invite, book a lesson time, delete a family).
-- The anon key is safe in the browser only because these policies are on.

create extension if not exists pgcrypto;

-- ---------- tables ----------

create table public.users (
  id text primary key,
  auth_id uuid unique references auth.users(id) on delete set null,
  role text not null check (role in ('teacher','parent','student')),
  name text not null,
  email text,
  status text,
  pay_code text,
  consent_at timestamptz,
  parent_id text references public.users(id) on delete cascade,
  book text,
  lesson_day int,
  goal int,
  gems int not null default 0,
  rate numeric,
  len int,
  pin text,
  chart text,
  ring text,
  owned text[] not null default '{}',
  freezes int not null default 0,
  archived boolean not null default false
);
create unique index users_email_lower on public.users (lower(email)) where email is not null and email <> '';
create index users_parent on public.users (parent_id);
create index users_auth on public.users (auth_id);

create table public.groups (
  id text primary key,
  name text not null
);
create table public.group_members (
  group_id text not null references public.groups(id) on delete cascade,
  student_id text not null references public.users(id) on delete cascade,
  primary key (group_id, student_id)
);

create table public.charts (
  id text primary key,
  name text not null,
  book text not null default '',
  src text not null default '',
  sections jsonb not null default '[]'
);
create table public.medals (
  id text primary key,
  name text not null,
  description text not null default '',
  ch text not null default '',
  color text not null default 'gold',
  rule text not null default 'manual',
  n int not null default 1
);
create table public.rewards (
  id text primary key,
  name text not null,
  cost int not null default 0,
  description text not null default '',
  img text
);

create table public.lessons (
  id text primary key,
  student_id text not null references public.users(id) on delete cascade,
  occurred_on date not null,
  notes text not null default '',
  items jsonb not null default '[]'
);
create index lessons_student on public.lessons (student_id, occurred_on);

create table public.assignments (
  id text primary key,
  student_id text not null references public.users(id) on delete cascade,
  cat text not null default '',
  title text not null default '',
  goal text not null default '',
  notes text not null default '',
  html text,
  done text[] not null default '{}',
  lesson_id text references public.lessons(id) on delete set null,
  video boolean not null default false,
  files jsonb not null default '[]'
);
create index assignments_student on public.assignments (student_id);

create table public.sessions (
  id text primary key,
  student_id text not null references public.users(id) on delete cascade,
  occurred_on date not null,
  minutes int not null default 0,
  item_id text,
  item_title text,
  logged_by text
);
create index sessions_student on public.sessions (student_id, occurred_on);

create table public.posts (
  id text primary key,
  student_id text not null references public.users(id) on delete cascade,
  occurred_on date not null,
  title text not null default '',
  dur text not null default '',
  storage_path text,
  mime text,
  created_at timestamptz not null default now()
);
create index posts_student on public.posts (student_id);
create index posts_created on public.posts (created_at);

create table public.post_comments (
  id text primary key,
  post_id text not null references public.posts(id) on delete cascade,
  author_id text references public.users(id) on delete cascade,
  body text not null default '',
  created_at timestamptz not null default now()
);
create table public.post_likes (
  post_id text not null references public.posts(id) on delete cascade,
  user_id text not null references public.users(id) on delete cascade,
  primary key (post_id, user_id)
);

create table public.messages (
  id text primary key,
  parent_id text not null references public.users(id) on delete cascade,
  author_id text references public.users(id) on delete set null,
  body text not null default '',
  created_at timestamptz not null default now()
);
create index messages_parent on public.messages (parent_id, created_at);

create table public.announcements (
  id text primary key,
  title text not null default '',
  body text not null default '',
  audience text not null default 'all',
  pinned boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.announcement_reads (
  announcement_id text not null references public.announcements(id) on delete cascade,
  user_id text not null references public.users(id) on delete cascade,
  primary key (announcement_id, user_id)
);

create table public.library (
  id text primary key,
  book text not null default '',
  cat text not null default '',
  title text not null default '',
  goal text not null default '',
  notes text not null default '',
  html text,
  video boolean not null default false,
  files jsonb not null default '[]'
);

create table public.challenges (
  id text primary key,
  title text not null default '',
  description text not null default '',
  type text not null,
  target int not null default 1,
  gems int not null default 0,
  starts_on date not null,
  ends_on date not null,
  audience text not null default 'all'
);
create table public.challenge_claims (
  challenge_id text not null references public.challenges(id) on delete cascade,
  student_id text not null references public.users(id) on delete cascade,
  primary key (challenge_id, student_id)
);

create table public.redemptions (
  id text primary key,
  student_id text not null references public.users(id) on delete cascade,
  reward_id text references public.rewards(id) on delete set null,
  occurred_on date not null,
  status text not null default 'pending'
);
create table public.signoffs (
  student_id text not null references public.users(id) on delete cascade,
  week date not null,
  primary key (student_id, week)
);
create table public.events (
  id text primary key,
  occurred_on date not null,
  time_of_day text not null default '',
  title text not null default '',
  type text not null default 'other',
  audience text not null default 'all',
  fee numeric not null default 0,
  note text not null default '',
  applied boolean not null default false
);

create table public.settings (
  id int primary key check (id = 1),
  studio text not null,
  join_code text not null default '',
  ppm int not null default 10,
  min_per_gem int not null default 5,
  default_goal int not null default 120,
  default_rate int not null default 120,
  leaderboard boolean not null default true,
  signoff boolean not null default true,
  recordings boolean not null default true,
  rates jsonb not null default '{"30":100,"45":140,"60":160}'
);
create table public.schedule (
  id int primary key check (id = 1),
  signups_open boolean not null default false,
  term text not null default ''
);
create table public.slots (
  id text primary key,
  day int not null check (day between 0 and 6),
  start_time text not null,
  len int not null default 30,
  student_id text references public.users(id) on delete set null
);
create index slots_student on public.slots (student_id);

create table public.invoices (
  id text primary key,
  parent_id text not null references public.users(id) on delete cascade,
  month text not null,
  lines jsonb not null default '[]',
  unique (parent_id, month)
);
create table public.payments (
  id text primary key,
  parent_id text not null references public.users(id) on delete cascade,
  occurred_on date not null,
  amount numeric not null,
  method text not null default '',
  note text not null default ''
);
create index payments_parent on public.payments (parent_id);

create table public.expenses (
  id text primary key,
  occurred_on date not null,
  description text not null default '',
  cat text not null default '',
  amount numeric not null
);
create table public.recurring (
  id text primary key,
  description text not null default '',
  cat text not null default '',
  amount numeric not null,
  freq text not null default 'monthly',
  starts_on date not null,
  ends_on date
);

create table public.gem_log (
  id text primary key,
  student_id text not null references public.users(id) on delete cascade,
  amount int not null,
  reason text not null default '',
  occurred_on date not null,
  author_id text
);
create index gem_log_student on public.gem_log (student_id);

create table public.progress (
  student_id text not null references public.users(id) on delete cascade,
  item_id text not null,
  status int not null,
  marked_on date,
  primary key (student_id, item_id)
);
create table public.medal_awards (
  id text primary key,
  student_id text not null references public.users(id) on delete cascade,
  medal_id text not null references public.medals(id) on delete cascade,
  awarded_on date
);

insert into public.settings (id, studio, join_code, ppm, min_per_gem, default_goal, default_rate, leaderboard, signoff, recordings, rates)
values (1, 'Cynthia’s Suzuki Studio', 'LANC-4821', 10, 5, 120, 120, true, true, true, '{"30":100,"45":140,"60":160}'::jsonb);
insert into public.schedule (id, signups_open, term) values (1, false, '');

-- ---------- helpers (security definer so policies can read users without looping) ----------

create or replace function public.my_id()
returns text language sql stable security definer set search_path = public as $$
  select id from public.users where auth_id = auth.uid()
$$;

create or replace function public.is_teacher()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.users where auth_id = auth.uid() and role = 'teacher')
$$;

create or replace function public.is_my_child(sid text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.users
    where id = sid and role = 'student' and parent_id = public.my_id()
  )
$$;

create or replace function public.audience_includes_me(aud text)
returns boolean language sql stable security definer set search_path = public as $$
  select aud = 'all' or public.is_teacher() or exists (
    select 1 from public.group_members gm
    join public.users c on c.id = gm.student_id
    where gm.group_id = aud and c.parent_id = public.my_id()
  )
$$;

create or replace function public.can_see_post(pid text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.posts p
    where p.id = pid and (public.is_teacher() or public.is_my_child(p.student_id))
  )
$$;

-- Link an invite to the signed-in parent the first time they open the app.
create or replace function public.claim_profile()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v jsonb;
  v_email text;
begin
  select to_jsonb(u) into v from public.users u where u.auth_id = auth.uid();
  if v is not null then return v; end if;
  v_email := lower(coalesce(auth.jwt()->>'email', ''));
  if v_email = '' then return null; end if;
  update public.users set auth_id = auth.uid()
  where role = 'parent' and auth_id is null and lower(email) = v_email
  returning to_jsonb(users.*) into v;
  return v;
end $$;

-- Studio name and practice rules. The join code stays on the settings row, teacher only.
create or replace function public.studio_config()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'studio', studio,
    'ppm', ppm,
    'min_per_gem', min_per_gem,
    'default_goal', default_goal,
    'default_rate', default_rate,
    'leaderboard', leaderboard,
    'signoff', signoff,
    'recordings', recordings,
    'rates', rates
  ) from public.settings where id = 1
$$;

create or replace function public.practice_streak(sid text, today date)
returns int language plpgsql stable security definer set search_path = public as $$
declare
  days date[];
  freezes int := 0;
  d date;
  n int := 0;
  i int;
begin
  select coalesce(u.freezes, 0) into freezes from public.users u where u.id = sid;
  select array_agg(distinct occurred_on) into days from public.sessions where student_id = sid;
  days := coalesce(days, array[]::date[]);
  d := today;
  if not (d = any(days)) then d := d - 1; end if;
  for i in 1..400 loop
    if d = any(days) then n := n + 1;
    elsif freezes > 0 then freezes := freezes - 1;
    else exit;
    end if;
    d := d - 1;
  end loop;
  return n;
end $$;

-- Names and points only. Other families' lessons, payments, and messages stay hidden.
create or replace function public.leaderboard(from_date date, today date)
returns table (student_id text, name text, book text, points int, streak int)
language plpgsql stable security definer set search_path = public as $$
declare
  ppm int;
  show_all boolean;
begin
  if auth.uid() is null then return; end if;
  select s.ppm, s.leaderboard into ppm, show_all from public.settings s where s.id = 1;
  ppm := coalesce(ppm, 10);
  return query
  with kids as (
    select u.id, u.name, u.book
    from public.users u
    where u.role = 'student' and not u.archived
      and (public.is_teacher() or coalesce(show_all, false) or u.parent_id = public.my_id())
  ),
  mins as (
    select se.student_id as sid, coalesce(sum(se.minutes), 0)::int as minutes
    from public.sessions se
    where (from_date is null or se.occurred_on >= from_date)
      and se.occurred_on <= today
    group by se.student_id
  )
  select k.id, k.name, k.book, (coalesce(m.minutes, 0) * ppm)::int, public.practice_streak(k.id, today)
  from kids k
  left join mins m on m.sid = k.id
  order by 4 desc, k.name;
end $$;

create or replace function public.book_slot(p_slot text, p_student text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_day int;
  v_open boolean;
begin
  if not public.is_my_child(p_student) and not public.is_teacher() then
    raise exception 'That student is not in your family';
  end if;
  select signups_open into v_open from public.schedule where id = 1;
  if not coalesce(v_open, false) and not public.is_teacher() then
    raise exception 'Sign-ups are closed';
  end if;
  select day into v_day from public.slots where id = p_slot for update;
  if not found then raise exception 'That time is gone'; end if;
  update public.slots set student_id = null where student_id = p_student and id <> p_slot;
  update public.slots set student_id = p_student
  where id = p_slot and (student_id is null or student_id = p_student);
  if not found then raise exception 'Someone just took that time'; end if;
  update public.users set lesson_day = v_day where id = p_student;
end $$;

create or replace function public.release_slot(p_slot text)
returns void language plpgsql security definer set search_path = public as $$
declare
  sid text;
  v_open boolean;
begin
  select signups_open into v_open from public.schedule where id = 1;
  if not coalesce(v_open, false) and not public.is_teacher() then
    raise exception 'Sign-ups are closed';
  end if;
  select student_id into sid from public.slots where id = p_slot for update;
  if sid is null then return; end if;
  if not public.is_teacher() and not public.is_my_child(sid) then
    raise exception 'That time is not yours to change';
  end if;
  update public.slots set student_id = null where id = p_slot;
end $$;

-- Teacher action. Removes the parent, their children, and the parent's login.
create or replace function public.delete_family(p_parent text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_auth uuid;
begin
  if not public.is_teacher() then
    raise exception 'Only the teacher can delete a family';
  end if;
  select auth_id into v_auth from public.users where id = p_parent and role = 'parent';
  if not found then raise exception 'Family not found'; end if;
  delete from public.users where id = p_parent;
  if v_auth is not null then
    delete from auth.users where id = v_auth;
  end if;
end $$;

-- Parents booking a time only changes who is in the slot, and only while sign-ups are open.
create or replace function public.slots_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_teacher() then return new; end if;
  if not coalesce((select signups_open from public.schedule where id = 1), false) then
    raise exception 'Sign-ups are closed';
  end if;
  if new.day is distinct from old.day or new.start_time is distinct from old.start_time
     or new.len is distinct from old.len or new.id is distinct from old.id then
    raise exception 'Only the teacher can change lesson times';
  end if;
  if new.student_id is not null and not public.is_my_child(new.student_id) then
    raise exception 'That student is not in your family';
  end if;
  if old.student_id is not null and not public.is_my_child(old.student_id) then
    raise exception 'That time is already booked';
  end if;
  return new;
end $$;
create trigger slots_guard before update on public.slots
for each row execute function public.slots_guard();

-- Parents may change gems, the practice ring, and which day a lesson falls on.
-- They may record consent on their own row. Everything else stays as the teacher set it.
create or replace function public.users_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_teacher() then return new; end if;
  if old.id = public.my_id() and old.role = 'parent' then
    if new.consent_at is not null and old.consent_at is null then
      new.status := 'Active';
    else
      new.status := old.status;
      new.consent_at := old.consent_at;
    end if;
    new.role := old.role;
    new.name := old.name;
    new.email := old.email;
    new.pay_code := old.pay_code;
    new.parent_id := old.parent_id;
    new.auth_id := old.auth_id;
    new.book := old.book;
    new.lesson_day := old.lesson_day;
    new.goal := old.goal;
    new.gems := old.gems;
    new.rate := old.rate;
    new.len := old.len;
    new.pin := old.pin;
    new.chart := old.chart;
    new.ring := old.ring;
    new.owned := old.owned;
    new.freezes := old.freezes;
    new.archived := old.archived;
    return new;
  end if;
  if old.role = 'student' and old.parent_id = public.my_id() then
    new.id := old.id;
    new.role := old.role;
    new.name := old.name;
    new.email := old.email;
    new.status := old.status;
    new.pay_code := old.pay_code;
    new.consent_at := old.consent_at;
    new.parent_id := old.parent_id;
    new.auth_id := old.auth_id;
    new.book := old.book;
    new.goal := old.goal;
    new.rate := old.rate;
    new.len := old.len;
    new.pin := old.pin;
    new.chart := old.chart;
    new.archived := old.archived;
    return new;
  end if;
  raise exception 'Not allowed';
end $$;
create trigger users_guard before update on public.users
for each row execute function public.users_guard();

-- Parents can check off today's practice. They cannot rewrite the assignment.
create or replace function public.assignments_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_teacher() then return new; end if;
  if not public.is_my_child(old.student_id) then
    raise exception 'Not allowed';
  end if;
  new.id := old.id;
  new.student_id := old.student_id;
  new.cat := old.cat;
  new.title := old.title;
  new.goal := old.goal;
  new.notes := old.notes;
  new.html := old.html;
  new.lesson_id := old.lesson_id;
  new.video := old.video;
  new.files := old.files;
  return new;
end $$;
create trigger assignments_guard before update on public.assignments
for each row execute function public.assignments_guard();

-- Lesson times, with other families shown only as "taken".
create or replace view public.slots_visible with (security_barrier = true, security_invoker = false) as
select s.id, s.day, s.start_time, s.len,
  case when public.is_teacher() or public.is_my_child(s.student_id) then s.student_id else null end as student_id,
  (s.student_id is not null) as taken
from public.slots s;

-- ---------- row level security ----------

do $$
declare t text;
begin
  foreach t in array array[
    'users','groups','group_members','charts','medals','rewards','lessons','assignments','sessions',
    'posts','post_comments','post_likes','messages','announcements','announcement_reads','library',
    'challenges','challenge_claims','redemptions','signoffs','events','settings','schedule','slots',
    'invoices','payments','expenses','recurring','gem_log','progress','medal_awards'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
  end loop;
end $$;

-- users: a parent sees themselves, their children, and the teacher (for the chat name).
create policy users_select on public.users for select to authenticated using (
  public.is_teacher() or id = public.my_id() or parent_id = public.my_id() or role = 'teacher'
);
create policy users_insert on public.users for insert to authenticated with check (public.is_teacher());
create policy users_update on public.users for update to authenticated using (
  public.is_teacher() or id = public.my_id() or parent_id = public.my_id()
) with check (
  public.is_teacher() or id = public.my_id() or parent_id = public.my_id()
);
create policy users_delete on public.users for delete to authenticated using (public.is_teacher());

create policy groups_all on public.groups for all to authenticated using (public.is_teacher()) with check (public.is_teacher());
create policy group_members_all on public.group_members for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

-- Studio-wide reading material. Only the teacher edits it.
create policy charts_select on public.charts for select to authenticated using (true);
create policy charts_write on public.charts for all to authenticated using (public.is_teacher()) with check (public.is_teacher());
create policy medals_select on public.medals for select to authenticated using (true);
create policy medals_write on public.medals for all to authenticated using (public.is_teacher()) with check (public.is_teacher());
create policy rewards_select on public.rewards for select to authenticated using (true);
create policy rewards_write on public.rewards for all to authenticated using (public.is_teacher()) with check (public.is_teacher());
create policy library_select on public.library for select to authenticated using (true);
create policy library_write on public.library for all to authenticated using (public.is_teacher()) with check (public.is_teacher());
create policy challenges_select on public.challenges for select to authenticated using (true);
create policy challenges_write on public.challenges for all to authenticated using (public.is_teacher()) with check (public.is_teacher());
create policy events_select on public.events for select to authenticated using (public.audience_includes_me(audience));
create policy events_write on public.events for all to authenticated using (public.is_teacher()) with check (public.is_teacher());
create policy announcements_select on public.announcements for select to authenticated using (public.audience_includes_me(audience));
create policy announcements_write on public.announcements for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

create policy schedule_select on public.schedule for select to authenticated using (true);
create policy schedule_write on public.schedule for all to authenticated using (public.is_teacher()) with check (public.is_teacher());
create policy slots_select on public.slots for select to authenticated using (public.is_teacher());
create policy slots_write on public.slots for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

-- Child rows. Parents read and, where noted, write only their own children.
create policy lessons_select on public.lessons for select to authenticated using (public.is_teacher() or public.is_my_child(student_id));
create policy lessons_write on public.lessons for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

create policy assignments_select on public.assignments for select to authenticated using (public.is_teacher() or public.is_my_child(student_id));
create policy assignments_insert on public.assignments for insert to authenticated with check (public.is_teacher());
create policy assignments_update on public.assignments for update to authenticated using (public.is_teacher() or public.is_my_child(student_id)) with check (public.is_teacher() or public.is_my_child(student_id));
create policy assignments_delete on public.assignments for delete to authenticated using (public.is_teacher());

create policy sessions_select on public.sessions for select to authenticated using (public.is_teacher() or public.is_my_child(student_id));
create policy sessions_insert on public.sessions for insert to authenticated with check (public.is_teacher() or public.is_my_child(student_id));
create policy sessions_write on public.sessions for update to authenticated using (public.is_teacher()) with check (public.is_teacher());
create policy sessions_delete on public.sessions for delete to authenticated using (public.is_teacher());

create policy posts_select on public.posts for select to authenticated using (public.is_teacher() or public.is_my_child(student_id));
create policy posts_insert on public.posts for insert to authenticated with check (public.is_teacher() or public.is_my_child(student_id));
create policy posts_update on public.posts for update to authenticated using (public.is_teacher()) with check (public.is_teacher());
create policy posts_delete on public.posts for delete to authenticated using (public.is_teacher());

create policy comments_select on public.post_comments for select to authenticated using (public.can_see_post(post_id));
create policy comments_insert on public.post_comments for insert to authenticated with check (
  public.can_see_post(post_id) and (author_id = public.my_id() or public.is_my_child(author_id) or public.is_teacher())
);
create policy comments_delete on public.post_comments for delete to authenticated using (public.is_teacher());

create policy likes_select on public.post_likes for select to authenticated using (public.can_see_post(post_id));
create policy likes_insert on public.post_likes for insert to authenticated with check (
  public.can_see_post(post_id) and (user_id = public.my_id() or public.is_my_child(user_id))
);
create policy likes_delete on public.post_likes for delete to authenticated using (
  public.is_teacher() or user_id = public.my_id() or public.is_my_child(user_id)
);

create policy messages_select on public.messages for select to authenticated using (public.is_teacher() or parent_id = public.my_id());
create policy messages_insert on public.messages for insert to authenticated with check (
  (public.is_teacher() or parent_id = public.my_id()) and author_id = public.my_id()
);
create policy messages_delete on public.messages for delete to authenticated using (public.is_teacher());

create policy reads_select on public.announcement_reads for select to authenticated using (
  public.is_teacher() or user_id = public.my_id() or public.is_my_child(user_id)
);
create policy reads_insert on public.announcement_reads for insert to authenticated with check (
  user_id = public.my_id() or public.is_my_child(user_id)
);
create policy reads_delete on public.announcement_reads for delete to authenticated using (public.is_teacher());

create policy claims_select on public.challenge_claims for select to authenticated using (public.is_teacher() or public.is_my_child(student_id));
create policy claims_insert on public.challenge_claims for insert to authenticated with check (public.is_teacher() or public.is_my_child(student_id));
create policy claims_delete on public.challenge_claims for delete to authenticated using (public.is_teacher());

create policy redemptions_select on public.redemptions for select to authenticated using (public.is_teacher() or public.is_my_child(student_id));
create policy redemptions_insert on public.redemptions for insert to authenticated with check (public.is_teacher() or public.is_my_child(student_id));
create policy redemptions_update on public.redemptions for update to authenticated using (public.is_teacher()) with check (public.is_teacher());
create policy redemptions_delete on public.redemptions for delete to authenticated using (public.is_teacher());

create policy signoffs_select on public.signoffs for select to authenticated using (public.is_teacher() or public.is_my_child(student_id));
create policy signoffs_insert on public.signoffs for insert to authenticated with check (public.is_my_child(student_id) or public.is_teacher());
create policy signoffs_delete on public.signoffs for delete to authenticated using (public.is_my_child(student_id) or public.is_teacher());

create policy gem_select on public.gem_log for select to authenticated using (public.is_teacher() or public.is_my_child(student_id));
create policy gem_insert on public.gem_log for insert to authenticated with check (public.is_teacher() or public.is_my_child(student_id));
create policy gem_delete on public.gem_log for delete to authenticated using (public.is_teacher());

create policy progress_select on public.progress for select to authenticated using (public.is_teacher() or public.is_my_child(student_id));
create policy progress_write on public.progress for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

create policy awards_select on public.medal_awards for select to authenticated using (public.is_teacher() or public.is_my_child(student_id));
create policy awards_write on public.medal_awards for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

create policy invoices_select on public.invoices for select to authenticated using (public.is_teacher() or parent_id = public.my_id());
create policy invoices_write on public.invoices for all to authenticated using (public.is_teacher()) with check (public.is_teacher());
create policy payments_select on public.payments for select to authenticated using (public.is_teacher() or parent_id = public.my_id());
create policy payments_write on public.payments for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

-- Teacher-only books.
create policy expenses_all on public.expenses for all to authenticated using (public.is_teacher()) with check (public.is_teacher());
create policy recurring_all on public.recurring for all to authenticated using (public.is_teacher()) with check (public.is_teacher());
create policy settings_all on public.settings for all to authenticated using (public.is_teacher()) with check (public.is_teacher());

grant usage on schema public to authenticated;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on public.slots_visible to authenticated;

revoke all on function public.my_id() from public;
revoke all on function public.is_teacher() from public;
revoke all on function public.is_my_child(text) from public;
revoke all on function public.audience_includes_me(text) from public;
revoke all on function public.can_see_post(text) from public;
revoke all on function public.claim_profile() from public;
revoke all on function public.studio_config() from public;
revoke all on function public.practice_streak(text, date) from public;
revoke all on function public.leaderboard(date, date) from public;
revoke all on function public.book_slot(text, text) from public;
revoke all on function public.release_slot(text) from public;
revoke all on function public.delete_family(text) from public;

grant execute on function public.my_id() to authenticated;
grant execute on function public.is_teacher() to authenticated;
grant execute on function public.is_my_child(text) to authenticated;
grant execute on function public.audience_includes_me(text) to authenticated;
grant execute on function public.can_see_post(text) to authenticated;
grant execute on function public.claim_profile() to authenticated;
grant execute on function public.studio_config() to authenticated;
grant execute on function public.practice_streak(text, date) to authenticated;
grant execute on function public.leaderboard(date, date) to authenticated;
grant execute on function public.book_slot(text, text) to authenticated;
grant execute on function public.release_slot(text) to authenticated;
grant execute on function public.delete_family(text) to authenticated;

-- ---------- storage ----------
-- Recordings: 20 MB, private, removed after 30 days by the purge-recordings function.
-- Assignment and library files: 8 MB, private.
-- The free Supabase plan includes 1 GB total, so those limits are intentional.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('recordings', 'recordings', false, 20971520,
    array['video/mp4','video/webm','video/quicktime','video/3gpp','audio/mpeg','audio/mp4','audio/webm','audio/wav','audio/aac','audio/x-m4a','audio/mp3','audio/ogg']),
  ('attachments', 'attachments', false, 8388608,
    array['application/pdf','image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime','audio/mpeg','audio/mp4','audio/webm','audio/wav','audio/aac','audio/x-m4a'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.can_read_storage(bucket text, object_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when public.is_teacher() then true
    when bucket = 'recordings' then public.is_my_child((storage.foldername(object_name))[1])
    when bucket = 'attachments' and (storage.foldername(object_name))[1] = 'library' then auth.uid() is not null
    when bucket = 'attachments' and (storage.foldername(object_name))[1] = 'assignments' then exists (
      select 1 from public.assignments a
      where a.id = (storage.foldername(object_name))[2] and public.is_my_child(a.student_id)
    )
    else false
  end
$$;
revoke all on function public.can_read_storage(text, text) from public;
grant execute on function public.can_read_storage(text, text) to authenticated;

alter table storage.objects enable row level security;

drop policy if exists studio_storage_select on storage.objects;
drop policy if exists studio_storage_insert on storage.objects;
drop policy if exists studio_storage_update on storage.objects;
drop policy if exists studio_storage_delete on storage.objects;

create policy studio_storage_select on storage.objects for select to authenticated using (
  public.can_read_storage(bucket_id, name)
);
create policy studio_storage_insert on storage.objects for insert to authenticated with check (
  (bucket_id = 'recordings' and (public.is_teacher() or public.is_my_child((storage.foldername(name))[1])))
  or (bucket_id = 'attachments' and public.is_teacher())
);
create policy studio_storage_update on storage.objects for update to authenticated using (
  (bucket_id = 'recordings' and (public.is_teacher() or public.is_my_child((storage.foldername(name))[1])))
  or (bucket_id = 'attachments' and public.is_teacher())
) with check (
  (bucket_id = 'recordings' and (public.is_teacher() or public.is_my_child((storage.foldername(name))[1])))
  or (bucket_id = 'attachments' and public.is_teacher())
);
create policy studio_storage_delete on storage.objects for delete to authenticated using (
  (bucket_id = 'recordings' and (public.is_teacher() or public.is_my_child((storage.foldername(name))[1])))
  or (bucket_id = 'attachments' and public.is_teacher())
);
