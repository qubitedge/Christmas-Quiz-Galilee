-- Education quizzes (AI, ML, Python, any subject). Safe to run more than once. Run after telugu.sql.
-- A question's category is now any subject name; Christmas games keep BIBLE / CHRISTMAS.
-- Each game remembers its theme ('CHRISTMAS' or the subject) so players see the right background.

alter table public.question_bank drop constraint if exists question_bank_category_check;
alter table public.question_bank add constraint question_bank_category_check
  check (length(trim(category)) between 1 and 40);

alter table public.quiz_sessions add column if not exists theme text not null default 'CHRISTMAS';

-- Same as telugu.sql, plus 'theme'.
create or replace function public.get_public_state(p_code text) returns jsonb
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
      'total', s.total_questions, 'timer', s.timer_seconds, 'theme', s.theme,
      'players', (select count(*) from participants where session_id = s.id)),
    'question', case when sq.id is null then null else jsonb_build_object(
      'id', sq.id, 'number', sq.sequence_number, 'category', sq.category, 'text', sq.question_text,
      'options', jsonb_build_object('A', sq.option_a, 'B', sq.option_b, 'C', sq.option_c, 'D', sq.option_d),
      'text_te', sq.question_text_te,
      'options_te', jsonb_build_object('A', sq.option_a_te, 'B', sq.option_b_te, 'C', sq.option_c_te, 'D', sq.option_d_te),
      'status', sq.status,
      'deadline_ms', (extract(epoch from sq.deadline_at) * 1000)::bigint,
      'remaining_ms', sq.remaining_ms,
      'correct', case when sq.status = 'REVEALED' then sq.correct_option end,
      'explanation', case when sq.status = 'REVEALED' then sq.explanation end,
      'explanation_te', case when sq.status = 'REVEALED' then sq.explanation_te end,
      'answered', (select count(*) from answers where session_question_id = sq.id)) end,
    'leaderboard', case when sq.status = 'REVEALED' or s.status = 'COMPLETED' then leaderboard(s.id) end
  );
end $$;

-- Same as telugu.sql, plus p_theme.
drop function if exists public.admin_create_session(uuid[]);
create or replace function public.admin_create_session(p_question_ids uuid[], p_theme text default 'CHRISTMAS') returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_n int := 10; v_code text; v_id uuid; v_theme text := trim(coalesce(p_theme, ''));
begin
  perform assert_admin();
  if length(v_theme) not between 1 and 40 then raise exception 'Pick a theme'; end if;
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
  insert into quiz_sessions (join_code, status, total_questions, created_by, theme)
  values (v_code, 'WAITING', v_n, auth.uid(), v_theme) returning id into v_id;
  insert into session_questions (session_id, question_id, sequence_number, category, question_text,
                                 option_a, option_b, option_c, option_d, correct_option, explanation,
                                 question_text_te, option_a_te, option_b_te, option_c_te, option_d_te, explanation_te)
  select v_id, q.id, t.ord::int, q.category, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d,
         q.correct_option, q.explanation,
         q.question_text_te, q.option_a_te, q.option_b_te, q.option_c_te, q.option_d_te, q.explanation_te
  from unnest(p_question_ids) with ordinality t (id, ord) join question_bank q on q.id = t.id;
  perform log_event(v_id, 'session_created');
  return jsonb_build_object('id', v_id, 'join_code', v_code);
end $$;

revoke execute on function public.admin_create_session(uuid[], text) from public, anon;
grant execute on function public.admin_create_session(uuid[], text) to authenticated;
