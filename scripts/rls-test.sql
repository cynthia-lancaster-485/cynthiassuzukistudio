-- Proves a parent cannot read another family's children, payments, chat,
-- lessons, invoices, or the teacher's expenses and settings.
-- Assumes the migration has been applied and this session is a superuser.

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'teacher@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'parent.a@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'parent.b@example.com');

insert into public.users (id, auth_id, role, name, email, status, consent_at) values
  ('t1', '11111111-1111-1111-1111-111111111111', 'teacher', 'Cynthia Lancaster', 'teacher@example.com', null, null),
  ('pA', '22222222-2222-2222-2222-222222222222', 'parent', 'Parent A', 'parent.a@example.com', 'Active', now()),
  ('pB', '33333333-3333-3333-3333-333333333333', 'parent', 'Parent B', 'parent.b@example.com', 'Active', now());

insert into public.users (id, role, name, parent_id, book, lesson_day, goal, gems, rate, len, pin, archived) values
  ('sA', 'student', 'Kid A', 'pA', 'Book 1', 2, 70, 5, 100, 30, '1111', false),
  ('sB', 'student', 'Kid B', 'pB', 'Book 2', 4, 90, 8, 140, 45, '2222', false);

insert into public.lessons (id, student_id, occurred_on, notes, items) values
  ('lesA', 'sA', current_date, 'Notes for A', '[]'),
  ('lesB', 'sB', current_date, 'Notes for B', '[]');

insert into public.sessions (id, student_id, occurred_on, minutes) values
  ('sesA', 'sA', current_date, 20),
  ('sesB', 'sB', current_date, 40);

insert into public.assignments (id, student_id, cat, title, goal) values
  ('asA', 'sA', 'Review', 'Twinkle', 'Once'),
  ('asB', 'sB', 'Review', 'Minuet', 'Once');

insert into public.messages (id, parent_id, author_id, body) values
  ('mA', 'pA', 'pA', 'Hello from A'),
  ('mB', 'pB', 'pB', 'Hello from B');

insert into public.invoices (id, parent_id, month, lines) values
  ('invA', 'pA', to_char(current_date, 'YYYY-MM'), '[]'),
  ('invB', 'pB', to_char(current_date, 'YYYY-MM'), '[]');

insert into public.payments (id, parent_id, occurred_on, amount, method) values
  ('payA', 'pA', current_date, 100, 'Cash'),
  ('payB', 'pB', current_date, 140, 'Cash');

insert into public.expenses (id, occurred_on, description, cat, amount) values
  ('ex1', current_date, 'Secret strings', 'Supplies & accessories', 12);

insert into public.posts (id, student_id, occurred_on, title) values
  ('postA', 'sA', current_date, 'A recording'),
  ('postB', 'sB', current_date, 'B recording');

insert into public.schedule (id, signups_open, term) values (1, true, 'Test')
on conflict (id) do update set signups_open = true;

insert into public.slots (id, day, start_time, len, student_id) values
  ('slotOpen', 2, '15:30', 30, null),
  ('slotB', 4, '16:00', 45, 'sB'),
  ('slotA', 2, '16:00', 30, 'sA');

update public.settings set join_code = 'SECRET-CODE' where id = 1;

-- ----- parent A -----
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
select set_config('request.jwt.claims', '{"email":"parent.a@example.com"}', false);
set role authenticated;

do $$
declare n int; cfg jsonb; hidden text; taken_flag boolean;
begin
  select count(*) into n from public.users where id = 'sB';
  if n <> 0 then raise exception 'parent A read parent B''s child'; end if;

  select count(*) into n from public.users where id = 'pB';
  if n <> 0 then raise exception 'parent A read parent B''s profile'; end if;

  select count(*) into n from public.users where id in ('t1','pA','sA');
  if n <> 3 then raise exception 'parent A should see the teacher, themselves, and their child (saw %)', n; end if;

  select count(*) into n from public.lessons where student_id = 'sB';
  if n <> 0 then raise exception 'parent A read parent B''s lessons'; end if;
  select count(*) into n from public.lessons where student_id = 'sA';
  if n <> 1 then raise exception 'parent A could not read their own lesson'; end if;

  select count(*) into n from public.sessions where student_id = 'sB';
  if n <> 0 then raise exception 'parent A read parent B''s practice log'; end if;

  select count(*) into n from public.assignments where student_id = 'sB';
  if n <> 0 then raise exception 'parent A read parent B''s assignments'; end if;

  select count(*) into n from public.messages where parent_id = 'pB';
  if n <> 0 then raise exception 'parent A read parent B''s chat'; end if;
  select count(*) into n from public.messages where parent_id = 'pA';
  if n <> 1 then raise exception 'parent A could not read their own chat'; end if;

  select count(*) into n from public.payments where parent_id = 'pB';
  if n <> 0 then raise exception 'parent A read parent B''s payments'; end if;
  select count(*) into n from public.payments where parent_id = 'pA';
  if n <> 1 then raise exception 'parent A could not read their own payment'; end if;

  select count(*) into n from public.invoices where parent_id = 'pB';
  if n <> 0 then raise exception 'parent A read parent B''s invoices'; end if;
  select count(*) into n from public.invoices where parent_id = 'pA';
  if n <> 1 then raise exception 'parent A could not read their own invoice'; end if;

  select count(*) into n from public.posts where student_id = 'sB';
  if n <> 0 then raise exception 'parent A read parent B''s recordings'; end if;

  select count(*) into n from public.expenses;
  if n <> 0 then raise exception 'parent A read teacher expenses'; end if;

  select count(*) into n from public.settings;
  if n <> 0 then raise exception 'parent A read teacher settings'; end if;

  select count(*) into n from public.recurring;
  if n <> 0 then raise exception 'parent A read recurring expenses'; end if;

  select public.studio_config() into cfg;
  if cfg->>'studio' is null then raise exception 'parent A could not read the studio name'; end if;
  if cfg ? 'join_code' then raise exception 'studio config leaked the join code'; end if;

  select student_id into hidden from public.slots_visible where id = 'slotB';
  if hidden is not null then raise exception 'parent A saw who booked another family''s slot'; end if;
  select taken into taken_flag from public.slots_visible where id = 'slotB';
  if not coalesce(taken_flag, false) then raise exception 'parent A could not tell a slot was taken'; end if;

  select count(*) into n from public.slots where id = 'slotB';
  if n <> 0 then raise exception 'parent A read the raw schedule table'; end if;
end $$;

-- Booking their own child works. Booking the other child does not.
select public.book_slot('slotOpen', 'sA');

do $$
begin
  begin
    perform public.book_slot('slotB', 'sB');
    raise exception 'parent A booked parent B''s child';
  exception when others then
    if sqlerrm = 'parent A booked parent B''s child' then raise; end if;
  end;
  begin
    insert into public.lessons (id, student_id, occurred_on, notes, items)
    values ('nope', 'sA', current_date, 'x', '[]');
    raise exception 'parent A created a lesson';
  exception when others then
    if sqlerrm = 'parent A created a lesson' then raise; end if;
  end;
  begin
    insert into public.expenses (id, occurred_on, description, cat, amount)
    values ('nope', current_date, 'x', 'Other', 1);
    raise exception 'parent A inserted an expense';
  exception when others then
    if sqlerrm = 'parent A inserted an expense' then raise; end if;
  end;
end $$;

insert into storage.objects (bucket_id, name) values ('recordings', 'sA/postA/clip.webm');

do $$
begin
  begin
    insert into storage.objects (bucket_id, name) values ('recordings', 'sB/postB/clip.webm');
    raise exception 'parent A uploaded into parent B''s recordings';
  exception when others then
    if sqlerrm = 'parent A uploaded into parent B''s recordings' then raise; end if;
  end;
end $$;

-- ----- parent B cannot see A's new booking identity on the open slot, and cannot see A's lesson -----
reset role;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false);
set role authenticated;

do $$
declare n int; who text;
begin
  select count(*) into n from public.lessons where student_id = 'sA';
  if n <> 0 then raise exception 'parent B read parent A''s lessons'; end if;
  select count(*) into n from public.payments where parent_id = 'pA';
  if n <> 0 then raise exception 'parent B read parent A''s payments'; end if;
  select count(*) into n from public.messages where parent_id = 'pA';
  if n <> 0 then raise exception 'parent B read parent A''s chat'; end if;
  select student_id into who from public.slots_visible where id = 'slotOpen';
  if who is not null then raise exception 'parent B saw parent A''s child on the schedule'; end if;
  select count(*) into n from public.expenses;
  if n <> 0 then raise exception 'parent B read expenses'; end if;
end $$;

-- ----- teacher sees both families, and can delete one without touching the other -----
reset role;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
set role authenticated;

do $$
declare n int;
begin
  select count(*) into n from public.users where role = 'student';
  if n <> 2 then raise exception 'teacher should see both students (saw %)', n; end if;
  select count(*) into n from public.payments;
  if n <> 2 then raise exception 'teacher should see both payments'; end if;
  select count(*) into n from public.expenses;
  if n <> 1 then raise exception 'teacher should see expenses'; end if;
  if (select join_code from public.settings) <> 'SECRET-CODE' then
    raise exception 'teacher could not read the join code';
  end if;
end $$;

select public.delete_family('pA');

do $$
declare n int;
begin
  select count(*) into n from public.users where id in ('pA','sA');
  if n <> 0 then raise exception 'delete_family left parent A behind'; end if;
  select count(*) into n from public.lessons where student_id = 'sA';
  if n <> 0 then raise exception 'delete_family left parent A''s lessons'; end if;
  select count(*) into n from public.payments where parent_id = 'pA';
  if n <> 0 then raise exception 'delete_family left parent A''s payments'; end if;
  select count(*) into n from public.users where id in ('pB','sB');
  if n <> 2 then raise exception 'delete_family touched parent B'; end if;
end $$;

reset role;
do $$
begin
  if exists (select 1 from auth.users where email = 'parent.a@example.com') then
    raise exception 'delete_family left the parent login in place';
  end if;
  if not exists (select 1 from auth.users where email = 'parent.b@example.com') then
    raise exception 'delete_family removed parent B''s login';
  end if;
end $$;

select 'RLS tests passed' as result;
