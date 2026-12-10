-- Christmas Bible Quiz Arena — complete database.
-- Supabase Dashboard → SQL Editor → paste this whole file → Run. Then run seed.sql.
-- Postgres is the source of truth: answers, deadlines, scoring and broadcasts all happen here.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_cron;

-- ───────────────────────── Tables ─────────────────────────

create table public.admins (
  user_id    uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

create table public.question_bank (
  id             uuid primary key default gen_random_uuid(),
  question_text  text not null check (length(trim(question_text)) > 0),
  category       text not null check (category in ('BIBLE', 'CHRISTMAS')),
  option_a       text not null check (length(trim(option_a)) > 0),
  option_b       text not null check (length(trim(option_b)) > 0),
  option_c       text not null check (length(trim(option_c)) > 0),
  option_d       text not null check (length(trim(option_d)) > 0),
  correct_option text not null check (correct_option in ('A', 'B', 'C', 'D')),
  explanation    text,
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table public.quiz_sessions (
  id                uuid primary key default gen_random_uuid(),
  join_code         text not null unique,
  status            text not null default 'WAITING'
                    check (status in ('DRAFT', 'WAITING', 'ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED')),
  participant_limit int not null default 50 check (participant_limit > 0),
  total_questions   int not null default 10 check (total_questions > 0),
  timer_seconds     int not null default 15 check (timer_seconds between 5 and 120),
  current_question  int not null default 0,
  created_by        uuid references auth.users on delete set null,
  created_at        timestamptz not null default now(),
  started_at        timestamptz,
  completed_at      timestamptz
);

-- Questions are copied (snapshotted) into the session, so editing the bank never changes a running game.
create table public.session_questions (
  id              uuid primary key default gen_random_uuid(),
  session_id      uuid not null references public.quiz_sessions on delete cascade,
  question_id     uuid references public.question_bank on delete set null,
  sequence_number int  not null,
  category        text not null,
  question_text   text not null,
  option_a        text not null,
  option_b        text not null,
  option_c        text not null,
  option_d        text not null,
  correct_option  text not null check (correct_option in ('A', 'B', 'C', 'D')),
  explanation     text,
  status          text not null default 'PENDING' check (status in ('PENDING', 'ACTIVE', 'CLOSED', 'REVEALED')),
  started_at      timestamptz,
  deadline_at     timestamptz,  -- null while paused
  remaining_ms    int,          -- time left when paused
  closed_at       timestamptz,
  revealed_at     timestamptz,
  unique (session_id, sequence_number),
  unique (session_id, question_id)
);

create table public.participants (
  id                uuid primary key default gen_random_uuid(),
  session_id        uuid not null references public.quiz_sessions on delete cascade,
  display_name      text not null check (length(trim(display_name)) between 1 and 30),
  token_hash        text not null unique,
  joined_at         timestamptz not null default now(),
  connection_status text not null default 'JOINED'
);
create unique index participants_unique_name on public.participants (session_id, lower(display_name));

create table public.answers (
  id                  uuid primary key default gen_random_uuid(),
  session_id          uuid not null references public.quiz_sessions on delete cascade,
  participant_id      uuid not null references public.participants on delete cascade,
  session_question_id uuid not null references public.session_questions on delete cascade,
  selected_option     text not null check (selected_option in ('A', 'B', 'C', 'D')),
  is_correct          boolean not null,
  received_at         timestamptz not null,
  elapsed_ms          int not null,
  submission_order    bigint generated always as identity,
  points              int not null default 0 check (points >= 0),
  unique (participant_id, session_question_id)
);
create index answers_question_idx on public.answers (session_question_id);

create table public.game_events (
  id         bigint generated always as identity primary key,
  session_id uuid not null references public.quiz_sessions on delete cascade,
  event_type text not null,
  payload    jsonb,
  created_at timestamptz not null default now()
);

create function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger question_bank_touch before update on public.question_bank
  for each row execute function public.touch_updated_at();

-- ───────────────────────── Helpers ─────────────────────────

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;

create function public.assert_admin() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admin access required'; end if;
end $$;

-- 1st 100, 2nd 90, 3rd 80, 4th 70, 5th 60, 6–10 50, 11–20 40, 21–30 30, 31–40 20, 41–50 10.
create function public.rank_points(r int) returns int
language sql immutable as $$
  select case when r = 1 then 100 when r = 2 then 90 when r = 3 then 80 when r = 4 then 70
              when r = 5 then 60 when r <= 10 then 50 when r <= 20 then 40 when r <= 30 then 30
              when r <= 40 then 20 when r <= 50 then 10 else 0 end;
$$;

-- Leaderboard over REVEALED questions only, so nothing leaks while a question is open.
-- prev_rank = rank before the latest revealed question (for ▲▼ movement).
create function public.leaderboard(p_session uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  with cur as (
    select coalesce(max(sequence_number), 0) s
    from session_questions where session_id = p_session and status = 'REVEALED'
  ),
  agg as (
    select p.id, p.display_name,
      coalesce(sum(a.points), 0)::int                                                  points,
      count(a.id) filter (where a.is_correct)::int                                    correct,
      coalesce(sum(a.elapsed_ms) filter (where a.is_correct), 0)::int                  time_ms,
      coalesce(sum(a.points) filter (where a.seq = cur.s), 0)::int                     last_points,
      coalesce(sum(a.points) filter (where a.seq < cur.s), 0)::int                     prev_points,
      count(a.id) filter (where a.is_correct and a.seq < cur.s)::int                  prev_correct,
      coalesce(sum(a.elapsed_ms) filter (where a.is_correct and a.seq < cur.s), 0)::int prev_time
    from participants p
    cross join cur
    left join (
      select a.*, sq.sequence_number seq
      from answers a join session_questions sq on sq.id = a.session_question_id and sq.status = 'REVEALED'
    ) a on a.participant_id = p.id
    where p.session_id = p_session
    group by p.id, p.display_name
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', id, 'name', display_name, 'points', points, 'correct', correct, 'time_ms', time_ms,
           'last_points', last_points, 'rank', rank, 'prev_rank', prev_rank) order by rank), '[]'::jsonb)
  from (
    select *,
      row_number() over (order by points desc, correct desc, time_ms, lower(display_name)) rank,
      row_number() over (order by prev_points desc, prev_correct desc, prev_time, lower(display_name)) prev_rank
    from agg
  ) t;
$$;

-- Everything a participant screen is allowed to see. Never includes the answer key before reveal.
create function public.get_public_state(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s quiz_sessions; sq session_questions;
begin
  select * into s from quiz_sessions where join_code = upper(p_code);
  if not found then return null; end if;
  select * into sq from session_questions where session_id = s.id and sequence_number = s.current_question;
  return jsonb_build_object(
    'server_now', (extract(epoch from clock_timestamp()) * 1000)::bigint,
    'session', jsonb_build_object(
      'id', s.id, 'code', s.join_code, 'status', s.status, 'current', s.current_question,
      'total', s.total_questions, 'timer', s.timer_seconds,
      'players', (select count(*) from participants where session_id = s.id)),
    'question', case when sq.id is null then null else jsonb_build_object(
      'id', sq.id, 'number', sq.sequence_number, 'category', sq.category, 'text', sq.question_text,
      'options', jsonb_build_object('A', sq.option_a, 'B', sq.option_b, 'C', sq.option_c, 'D', sq.option_d),
      'status', sq.status,
      'deadline_ms', (extract(epoch from sq.deadline_at) * 1000)::bigint,
      'remaining_ms', sq.remaining_ms,
      'correct', case when sq.status = 'REVEALED' then sq.correct_option end,
      'explanation', case when sq.status = 'REVEALED' then sq.explanation end,
      'answered', (select count(*) from answers where session_question_id = sq.id)) end,
    'leaderboard', case when sq.status = 'REVEALED' or s.status = 'COMPLETED' then leaderboard(s.id) end
  );
end $$;

-- Sends the fresh public state to everyone on the private channel game:<CODE>.
-- realtime.messages is written inside the transaction, so clients only hear about committed state.
create function public.broadcast(p_code text, p_event text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform realtime.send(get_public_state(p_code), p_event, 'game:' || p_code, true);
end $$;

create function public.log_event(p_session uuid, p_type text, p_payload jsonb default null) returns void
language sql security definer set search_path = public as $$
  insert into game_events (session_id, event_type, payload) values (p_session, p_type, p_payload);
$$;

-- ───────────────────────── Participant functions ─────────────────────────

create function public.join_session(p_code text, p_name text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s quiz_sessions; v_name text := trim(coalesce(p_name, '')); v_token text; v_id uuid;
begin
  -- Row lock serialises joins so the capacity check can't be raced.
  select * into s from quiz_sessions where join_code = upper(p_code) for update;
  if not found then raise exception 'Game not found'; end if;
  if s.status <> 'WAITING' then raise exception 'This competition is no longer accepting players'; end if;
  if length(v_name) not between 1 and 30 then raise exception 'Name must be 1–30 characters'; end if;
  if (select count(*) from participants where session_id = s.id) >= s.participant_limit then
    raise exception 'Sorry, this game is full';
  end if;
  if exists (select 1 from participants where session_id = s.id and lower(display_name) = lower(v_name)) then
    raise exception 'That name is taken — try another';
  end if;
  v_token := encode(gen_random_bytes(32), 'hex');
  insert into participants (session_id, display_name, token_hash)
  values (s.id, v_name, encode(digest(v_token, 'sha256'), 'hex'))
  returning id into v_id;
  perform log_event(s.id, 'participant_joined', jsonb_build_object('participant_id', v_id));
  perform broadcast(s.join_code, 'participant_joined');
  return jsonb_build_object('token', v_token, 'participant_id', v_id, 'name', v_name);
end $$;

create function public.get_me(p_code text, p_token text) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select jsonb_build_object('id', p.id, 'name', p.display_name, 'answer', (
    select jsonb_build_object('question_id', a.session_question_id, 'option', a.selected_option)
    from answers a join session_questions sq on sq.id = a.session_question_id
    where a.participant_id = p.id and sq.sequence_number = s.current_question))
  from participants p join quiz_sessions s on s.id = p.session_id
  where p.token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex')
    and s.join_code = upper(p_code);
$$;

create function public.submit_answer(p_code text, p_token text, p_question uuid, p_option text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_now timestamptz := clock_timestamp();  -- server receipt time; the browser clock is never used
  p participants; s quiz_sessions; sq session_questions;
begin
  if p_option is null or p_option not in ('A', 'B', 'C', 'D') then raise exception 'Invalid option'; end if;
  select * into p from participants where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex');
  select * into s from quiz_sessions where id = p.session_id;
  if p.id is null or s.join_code <> upper(p_code) then raise exception 'You are not registered in this game'; end if;
  if s.status = 'PAUSED' then raise exception 'The game is paused'; end if;
  if s.status <> 'ACTIVE' then raise exception 'The game is not running'; end if;
  -- FOR SHARE: finalisation (FOR UPDATE) waits for in-flight answers, and answers after it see CLOSED.
  select * into sq from session_questions where id = p_question and session_id = s.id for share;
  if not found or sq.status <> 'ACTIVE' or sq.deadline_at is null or v_now > sq.deadline_at then
    raise exception 'Time is up for this question';
  end if;
  insert into answers (session_id, participant_id, session_question_id, selected_option, is_correct, received_at, elapsed_ms)
  values (s.id, p.id, sq.id, p_option, p_option = sq.correct_option, v_now,
          greatest(0, (extract(epoch from v_now - sq.started_at) * 1000)::int))
  on conflict (participant_id, session_question_id) do nothing;
  if not found then raise exception 'You already answered this question'; end if;
  perform broadcast(s.join_code, 'answer_submitted');
  return jsonb_build_object('success', true, 'submitted', true, 'message', 'Answer recorded successfully');
end $$;

-- Idempotent: safe for the cron job, the admin screen and every player's timer to call at once.
create function public.finalize_question(p_sq uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare sq session_questions; v_code text;
begin
  select * into sq from session_questions where id = p_sq for update;
  if not found or sq.status <> 'ACTIVE' or sq.deadline_at is null or clock_timestamp() < sq.deadline_at then
    return false;
  end if;
  update answers a set points = rank_points(r.rn::int)
  from (select id, row_number() over (order by received_at, submission_order) rn
        from answers where session_question_id = p_sq and is_correct) r
  where a.id = r.id;
  update session_questions set status = 'CLOSED', closed_at = now() where id = p_sq;
  select join_code into v_code from quiz_sessions where id = sq.session_id;
  perform log_event(sq.session_id, 'question_closed', jsonb_build_object('number', sq.sequence_number));
  perform broadcast(v_code, 'question_closed');
  return true;
end $$;

create function public.finalize_due_questions() returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select id from session_questions where status = 'ACTIVE' and deadline_at <= clock_timestamp() loop
    perform finalize_question(r.id);
  end loop;
end $$;

-- ───────────────────────── Admin functions ─────────────────────────

create function public.admin_create_session(p_question_ids uuid[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_n int := 10; v_code text; v_id uuid;
begin
  perform assert_admin();
  if coalesce(array_length(p_question_ids, 1), 0) <> v_n
     or (select count(distinct q) from unnest(p_question_ids) q) <> v_n
     or (select count(*) from question_bank where id = any (p_question_ids) and active) <> v_n then
    raise exception 'Pick exactly % different active questions', v_n;
  end if;
  loop
    select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
      into v_code from generate_series(1, 6);
    exit when not exists (select 1 from quiz_sessions where join_code = v_code);
  end loop;
  insert into quiz_sessions (join_code, status, total_questions, created_by)
  values (v_code, 'WAITING', v_n, auth.uid()) returning id into v_id;
  insert into session_questions (session_id, question_id, sequence_number, category, question_text,
                                 option_a, option_b, option_c, option_d, correct_option, explanation)
  select v_id, q.id, t.ord::int, q.category, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d,
         q.correct_option, q.explanation
  from unnest(p_question_ids) with ordinality t (id, ord) join question_bank q on q.id = t.id;
  perform log_event(v_id, 'session_created');
  return jsonb_build_object('id', v_id, 'join_code', v_code);
end $$;

create function public.admin_start_game(p_session uuid) returns void
language plpgsql security definer set search_path = public as $$
declare s quiz_sessions;
begin
  perform assert_admin();
  select * into s from quiz_sessions where id = p_session for update;
  if not found then raise exception 'Session not found'; end if;
  if s.status <> 'WAITING' then raise exception 'The game has already started'; end if;
  if not exists (select 1 from participants where session_id = s.id) then raise exception 'No players have joined yet'; end if;
  update quiz_sessions set status = 'ACTIVE', started_at = now() where id = s.id;
  perform log_event(s.id, 'game_started');
  perform broadcast(s.join_code, 'game_started');
end $$;

create function public.admin_next_question(p_session uuid) returns void
language plpgsql security definer set search_path = public as $$
declare s quiz_sessions; v_now timestamptz := clock_timestamp();
begin
  perform assert_admin();
  select * into s from quiz_sessions where id = p_session for update;
  if not found then raise exception 'Session not found'; end if;
  if s.status <> 'ACTIVE' then raise exception 'The game is not running'; end if;
  if exists (select 1 from session_questions where session_id = s.id and status in ('ACTIVE', 'CLOSED')) then
    raise exception 'Close and reveal the current question first';
  end if;
  if s.current_question >= s.total_questions then raise exception 'All questions have been played'; end if;
  update session_questions
     set status = 'ACTIVE', started_at = v_now, deadline_at = v_now + make_interval(secs => s.timer_seconds)
   where session_id = s.id and sequence_number = s.current_question + 1;
  update quiz_sessions set current_question = current_question + 1 where id = s.id;
  perform log_event(s.id, 'question_started', jsonb_build_object('number', s.current_question + 1));
  perform broadcast(s.join_code, 'question_started');
end $$;

create function public.admin_close_question(p_session uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_sq uuid;
begin
  perform assert_admin();
  select id into v_sq from session_questions where session_id = p_session and status = 'ACTIVE' for update;
  if not found then raise exception 'No question is open'; end if;
  update session_questions set deadline_at = clock_timestamp(), remaining_ms = null where id = v_sq;
  perform finalize_question(v_sq);
end $$;

create function public.admin_reveal(p_session uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_code text;
begin
  perform assert_admin();
  update session_questions set status = 'REVEALED', revealed_at = now()
   where session_id = p_session and status = 'CLOSED';
  if not found then raise exception 'There is no closed question to reveal'; end if;
  select join_code into v_code from quiz_sessions where id = p_session;
  perform log_event(p_session, 'answer_revealed');
  perform broadcast(v_code, 'answer_revealed');
end $$;

create function public.admin_pause(p_session uuid) returns void
language plpgsql security definer set search_path = public as $$
declare s quiz_sessions;
begin
  perform assert_admin();
  select * into s from quiz_sessions where id = p_session for update;
  if not found or s.status <> 'ACTIVE' then raise exception 'Only a running game can be paused'; end if;
  update session_questions
     set remaining_ms = greatest(0, (extract(epoch from deadline_at - clock_timestamp()) * 1000)::int),
         deadline_at = null
   where session_id = s.id and status = 'ACTIVE' and deadline_at is not null;
  update quiz_sessions set status = 'PAUSED' where id = s.id;
  perform log_event(s.id, 'game_paused');
  perform broadcast(s.join_code, 'game_paused');
end $$;

create function public.admin_resume(p_session uuid) returns void
language plpgsql security definer set search_path = public as $$
declare s quiz_sessions; v_now timestamptz := clock_timestamp();
begin
  perform assert_admin();
  select * into s from quiz_sessions where id = p_session for update;
  if not found or s.status <> 'PAUSED' then raise exception 'The game is not paused'; end if;
  -- New synchronised deadline; started_at shifts so elapsed_ms excludes the pause.
  update session_questions
     set deadline_at = v_now + make_interval(secs => remaining_ms / 1000.0),
         started_at  = v_now - make_interval(secs => (s.timer_seconds * 1000 - remaining_ms) / 1000.0),
         remaining_ms = null
   where session_id = s.id and status = 'ACTIVE' and deadline_at is null;
  update quiz_sessions set status = 'ACTIVE' where id = s.id;
  perform log_event(s.id, 'game_resumed');
  perform broadcast(s.join_code, 'game_resumed');
end $$;

create function public.admin_complete(p_session uuid) returns void
language plpgsql security definer set search_path = public as $$
declare s quiz_sessions;
begin
  perform assert_admin();
  select * into s from quiz_sessions where id = p_session for update;
  if not found or s.status not in ('ACTIVE', 'PAUSED') then raise exception 'The game is not running'; end if;
  if exists (select 1 from session_questions where session_id = s.id and status in ('ACTIVE', 'CLOSED')) then
    raise exception 'Reveal the current question first';
  end if;
  update quiz_sessions set status = 'COMPLETED', completed_at = now() where id = s.id;
  perform log_event(s.id, 'game_completed');
  perform broadcast(s.join_code, 'game_completed');
end $$;

create function public.admin_remove_participant(p_participant uuid) returns void
language plpgsql security definer set search_path = public as $$
declare s quiz_sessions;
begin
  perform assert_admin();
  select qs.* into s from quiz_sessions qs join participants p on p.session_id = qs.id
   where p.id = p_participant for update of qs;
  if not found then raise exception 'Player not found'; end if;
  if s.status <> 'WAITING' then raise exception 'Players can only be removed before the game starts'; end if;
  delete from participants where id = p_participant;
  perform log_event(s.id, 'participant_removed', jsonb_build_object('participant_id', p_participant));
  perform broadcast(s.join_code, 'participant_left');
end $$;

-- ───────────────────────── Security ─────────────────────────

alter table public.admins            enable row level security;
alter table public.question_bank     enable row level security;
alter table public.quiz_sessions     enable row level security;
alter table public.session_questions enable row level security;
alter table public.participants      enable row level security;
alter table public.answers           enable row level security;
alter table public.game_events       enable row level security;

-- Participants get no table access at all — only the functions above.
revoke all on all tables in schema public from anon, authenticated;
grant select, insert, update, delete on public.question_bank to authenticated;
grant select on public.quiz_sessions, public.session_questions, public.participants, public.answers, public.game_events
  to authenticated;
create policy admin_all  on public.question_bank     for all    to authenticated using (is_admin()) with check (is_admin());
create policy admin_read on public.quiz_sessions     for select to authenticated using (is_admin());
create policy admin_read on public.session_questions for select to authenticated using (is_admin());
create policy admin_read on public.participants      for select to authenticated using (is_admin());
create policy admin_read on public.answers           for select to authenticated using (is_admin());
create policy admin_read on public.game_events       for select to authenticated using (is_admin());

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.get_public_state(text), public.get_me(text, text), public.join_session(text, text),
  public.submit_answer(text, text, uuid, text), public.finalize_question(uuid)
  to anon, authenticated;
grant execute on function public.is_admin(), public.leaderboard(uuid), public.admin_create_session(uuid[]),
  public.admin_start_game(uuid), public.admin_next_question(uuid), public.admin_close_question(uuid),
  public.admin_reveal(uuid), public.admin_pause(uuid), public.admin_resume(uuid), public.admin_complete(uuid),
  public.admin_remove_participant(uuid)
  to authenticated;

-- Private realtime channels: everyone may listen and use presence, nobody may send broadcasts
-- (only the database does, via realtime.send). Stops players faking "question revealed" messages.
create policy game_listen on realtime.messages for select to anon, authenticated
  using (realtime.topic() like 'game:%');
create policy game_presence on realtime.messages for insert to anon, authenticated
  with check (realtime.messages.extension = 'presence' and realtime.topic() like 'game:%');

-- ───────────────────────── Scheduler ─────────────────────────
-- Safety net: closes any question whose deadline passed even if every browser is gone.
select cron.schedule('finalize-due-questions', '2 seconds', 'select public.finalize_due_questions()');
select cron.schedule('cron-history-cleanup', '0 3 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '1 day'$$);
