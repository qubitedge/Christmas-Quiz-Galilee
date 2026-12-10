-- Game-engine self-check. Run in the SQL Editor after schema.sql, seed.sql and adding yourself as admin.
-- Plays a mini game inside a transaction and ROLLS BACK — nothing is saved. Look for "ALL CHECKS PASSED".
begin;
do $$
declare
  v_admin uuid := (select user_id from admins limit 1);
  v jsonb; v_sess uuid; v_code text; v_q uuid; v_right text; v_wrong text; lb jsonb;
  t_alice text; t_bob text; t_cara text;
begin
  if v_admin is null then raise exception 'Add yourself to public.admins first'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);

  assert rank_points(1) = 100 and rank_points(2) = 90 and rank_points(5) = 60 and rank_points(6) = 50
     and rank_points(10) = 50 and rank_points(11) = 40 and rank_points(41) = 10, 'points table wrong';

  v := admin_create_session((select array_agg(id) from (select id from question_bank where active limit 10) x));
  v_sess := v ->> 'id'; v_code := v ->> 'join_code';

  t_alice := join_session(v_code, 'Alice') ->> 'token';
  t_bob   := join_session(v_code, 'Bob')   ->> 'token';
  t_cara  := join_session(v_code, 'Cara')  ->> 'token';
  begin
    perform join_session(v_code, 'ALICE');
    raise exception 'FAIL: duplicate name accepted';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if;
  end;

  perform admin_start_game(v_sess);
  perform admin_next_question(v_sess);
  select id, correct_option, case correct_option when 'A' then 'B' else 'A' end
    into v_q, v_right, v_wrong from session_questions where session_id = v_sess and sequence_number = 1;
  assert get_public_state(v_code) -> 'question' ->> 'correct' is null, 'answer key leaked while open';

  perform submit_answer(v_code, t_cara,  v_q, v_wrong);  -- wrong: must not use up a rank
  perform submit_answer(v_code, t_bob,   v_q, v_right);  -- 1st correct → 100
  perform submit_answer(v_code, t_alice, v_q, v_right);  -- 2nd correct → 90
  begin
    perform submit_answer(v_code, t_bob, v_q, v_right);
    raise exception 'FAIL: duplicate answer accepted';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if;
  end;

  assert not finalize_question(v_q), 'finalised before the deadline';
  update session_questions set deadline_at = clock_timestamp() - interval '1 second' where id = v_q;
  assert finalize_question(v_q), 'finalise failed';
  assert not finalize_question(v_q), 'finalised twice';

  perform admin_reveal(v_sess);
  lb := get_public_state(v_code) -> 'leaderboard';
  assert lb -> 0 ->> 'name' = 'Bob'   and (lb -> 0 ->> 'points')::int = 100, 'Bob should lead with 100';
  assert lb -> 1 ->> 'name' = 'Alice' and (lb -> 1 ->> 'points')::int = 90,  'Alice should be 2nd with 90';
  assert lb -> 2 ->> 'name' = 'Cara'  and (lb -> 2 ->> 'points')::int = 0,   'Cara should be 3rd with 0';

  perform admin_next_question(v_sess);
  select id into v_q from session_questions where session_id = v_sess and sequence_number = 2;
  update session_questions set deadline_at = clock_timestamp() - interval '1 millisecond' where id = v_q;
  begin
    perform submit_answer(v_code, t_alice, v_q, 'A');
    raise exception 'FAIL: late answer accepted';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if;
  end;

  raise notice 'ALL CHECKS PASSED';
end $$;
rollback;
