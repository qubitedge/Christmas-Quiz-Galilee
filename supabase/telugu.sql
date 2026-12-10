-- Telugu support. Safe to run more than once.
-- Existing database: run this file once in the SQL Editor. Fresh database: schema.sql → seed.sql → this file.
-- Adds *_te columns, copies them into each game, sends them to players, and fills in the 100 starter questions.

alter table public.question_bank
  add column if not exists question_text_te text,
  add column if not exists option_a_te      text,
  add column if not exists option_b_te      text,
  add column if not exists option_c_te      text,
  add column if not exists option_d_te      text,
  add column if not exists explanation_te   text;

alter table public.session_questions
  add column if not exists question_text_te text,
  add column if not exists option_a_te      text,
  add column if not exists option_b_te      text,
  add column if not exists option_c_te      text,
  add column if not exists option_d_te      text,
  add column if not exists explanation_te   text;

-- Same as schema.sql, plus the Telugu fields (explanation still hidden until reveal).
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
      'total', s.total_questions, 'timer', s.timer_seconds,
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

-- Same as schema.sql, plus copying the Telugu fields into the game snapshot.
create or replace function public.admin_create_session(p_question_ids uuid[]) returns jsonb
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
                                 option_a, option_b, option_c, option_d, correct_option, explanation,
                                 question_text_te, option_a_te, option_b_te, option_c_te, option_d_te, explanation_te)
  select v_id, q.id, t.ord::int, q.category, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d,
         q.correct_option, q.explanation,
         q.question_text_te, q.option_a_te, q.option_b_te, q.option_c_te, q.option_d_te, q.explanation_te
  from unnest(p_question_ids) with ordinality t (id, ord) join question_bank q on q.id = t.id;
  perform log_event(v_id, 'session_created');
  return jsonb_build_object('id', v_id, 'join_code', v_code);
end $$;

update public.question_bank qb set question_text_te = v.q, option_a_te = v.a, option_b_te = v.b,
  option_c_te = v.c, option_d_te = v.d, explanation_te = v.e
from (values
('Who built the ark?', 'ఓడను ఎవరు నిర్మించారు?', 'మోషే', 'నోవహు', 'అబ్రాహాము', 'దావీదు', 'ఆదికాండము 6:13–22'),
('For how many days and nights did it rain during the flood?', 'జలప్రళయ సమయంలో ఎన్ని రాత్రింబగళ్ళు వర్షం కురిసింది?', '7', '12', '40', '100', 'ఆదికాండము 7:12'),
('Who was swallowed by a great fish?', 'గొప్ప మత్స్యము ఎవరిని మింగివేసింది?', 'యోనా', 'పేతురు', 'ఏలీయా', 'దానియేలు', 'యోనా 1:17'),
('What is the first book of the Bible?', 'బైబిల్‌లో మొదటి పుస్తకం ఏది?', 'నిర్గమకాండము', 'ఆదికాండము', 'మత్తయి', 'కీర్తనలు', NULL),
('Who defeated the giant Goliath?', 'మహాకాయుడైన గొల్యాతును ఎవరు ఓడించారు?', 'సౌలు', 'సమ్సోను', 'దావీదు', 'యోనాతాను', '1 సమూయేలు 17'),
('Who was thrown into the lions'' den?', 'సింహాల గుహలో ఎవరిని పడవేశారు?', 'దానియేలు', 'యోసేపు', 'ఎలీషా', 'షద్రకు', 'దానియేలు 6'),
('How many apostles did Jesus choose?', 'యేసు ఎంతమంది అపొస్తలులను ఎన్నుకున్నారు?', '7', '10', '12', '70', 'మార్కు 3:14'),
('Which disciple denied Jesus three times?', 'యేసును మూడుసార్లు ఎరుగనని చెప్పిన శిష్యుడు ఎవరు?', 'యోహాను', 'పేతురు', 'యూదా', 'తోమా', 'లూకా 22:54–62'),
('Which disciple betrayed Jesus?', 'యేసును అప్పగించిన శిష్యుడు ఎవరు?', 'యూదా ఇస్కరియోతు', 'తోమా', 'అంద్రెయ', 'మత్తయి', 'మత్తయి 26:14–16'),
('What was Jesus'' first miracle recorded in John''s Gospel?', 'యోహాను సువార్తలో నమోదైన యేసు మొదటి అద్భుతం ఏది?', 'నీటిపై నడవడం', '5,000 మందికి ఆహారం పెట్టడం', 'నీటిని ద్రాక్షారసంగా మార్చడం', 'గుడ్డివానిని స్వస్థపరచడం', 'యోహాను 2:1–11, కానాలో జరిగిన వివాహంలో'),
('Who led the Israelites out of Egypt?', 'ఇశ్రాయేలీయులను ఐగుప్తు నుండి నడిపించినది ఎవరు?', 'యెహోషువ', 'అహరోను', 'మోషే', 'యాకోబు', 'నిర్గమకాండము 12–14'),
('How many commandments did God give Moses on the tablets?', 'దేవుడు మోషేకు రాతి పలకలపై ఎన్ని ఆజ్ఞలు ఇచ్చాడు?', '5', '7', '10', '12', 'నిర్గమకాండము 20'),
('Whose great strength was linked to his uncut hair?', 'కత్తిరించని తలవెంట్రుకలతో ముడిపడిన గొప్ప బలం ఎవరిది?', 'సమ్సోను', 'గిద్యోను', 'దావీదు', 'గొల్యాతు', 'న్యాయాధిపతులు 16:17'),
('What did God create on the first day?', 'మొదటి దినమున దేవుడు ఏమి సృష్టించాడు?', 'జంతువులు', 'వెలుగు', 'మనిషి', 'సూర్యచంద్రులు', 'ఆదికాండము 1:3–5'),
('Who was the mother of John the Baptist?', 'బాప్తిస్మమిచ్చు యోహాను తల్లి ఎవరు?', 'మరియ', 'ఎలీసబెతు', 'అన్న', 'మార్త', 'లూకా 1:57–60'),
('On which mountain did Moses receive the Ten Commandments?', 'మోషే పది ఆజ్ఞలను ఏ పర్వతంపై పొందాడు?', 'సీనాయి పర్వతం', 'కర్మెలు పర్వతం', 'సీయోను పర్వతం', 'ఒలీవల కొండ', 'నిర్గమకాండము 19–20'),
('Who was sold into slavery by his brothers?', 'తన సహోదరుల చేత బానిసగా అమ్మబడినది ఎవరు?', 'బెన్యామీను', 'యోసేపు', 'రూబేను', 'ఇస్సాకు', 'ఆదికాండము 37:28'),
('Which is the shortest verse in most English Bibles?', 'చాలా ఇంగ్లీష్ బైబిళ్లలో అతి చిన్న వచనం ఏది?', '"యేసు కన్నీళ్లు విడిచెను."', '"దేవుడు ప్రేమాస్వరూపి."', '"ఎడతెగక ప్రార్థనచేయుడి."', '"ఎల్లప్పుడు సంతోషముగా ఉండుడి."', 'యోహాను 11:35'),
('Who wrote many of the Psalms?', 'చాలా కీర్తనలను ఎవరు రాశారు?', 'సొలొమోను', 'దావీదు', 'మోషే', 'యిర్మీయా', 'దాదాపు సగం కీర్తనలు దావీదుకు ఆపాదించబడ్డాయి'),
('Which city''s walls fell after the Israelites marched around it?', 'ఇశ్రాయేలీయులు చుట్టూ తిరిగిన తర్వాత ఏ పట్టణపు గోడలు కూలిపోయాయి?', 'బబులోను', 'నీనెవె', 'యెరికో', 'యెరూషలేము', 'యెహోషువ 6'),
('What was the name of Abraham''s wife?', 'అబ్రాహాము భార్య పేరు ఏమిటి?', 'రిబ్కా', 'రాహేలు', 'శారా', 'లేయా', 'ఆదికాండము 17:15'),
('Who was the first king of Israel?', 'ఇశ్రాయేలు మొదటి రాజు ఎవరు?', 'దావీదు', 'సౌలు', 'సొలొమోను', 'సమూయేలు', '1 సమూయేలు 10'),
('How many books are in the Protestant Bible?', 'ప్రొటెస్టంట్ బైబిల్‌లో ఎన్ని పుస్తకాలు ఉన్నాయి?', '39', '27', '66', '73', '39 పాత నిబంధన + 27 క్రొత్త నిబంధన'),
('What is the last book of the Bible?', 'బైబిల్‌లో చివరి పుస్తకం ఏది?', 'యూదా', 'ప్రకటన', 'అపొస్తలుల కార్యములు', 'మలాకీ', NULL),
('Which king asked God for wisdom?', 'దేవుని నుండి జ్ఞానాన్ని అడిగిన రాజు ఎవరు?', 'సొలొమోను', 'హిజ్కియా', 'యోషీయా', 'అహాబు', '1 రాజులు 3:9'),
('Which tax collector climbed a sycamore tree to see Jesus?', 'యేసును చూడటానికి మేడి చెట్టు ఎక్కిన సుంకరి ఎవరు?', 'మత్తయి', 'జక్కయ్య', 'లేవి', 'నీకొదేము', 'లూకా 19:1–10'),
('In which river was Jesus baptised?', 'యేసు ఏ నదిలో బాప్తిస్మం పొందారు?', 'నైలు', 'యూఫ్రటీసు', 'యొర్దాను', 'టైగ్రిస్', 'మత్తయి 3:13'),
('How many loaves of bread were used to feed the 5,000?', '5,000 మందికి ఆహారం పెట్టడానికి ఎన్ని రొట్టెలు ఉపయోగించబడ్డాయి?', '2', '5', '7', '12', 'ఐదు రొట్టెలు, రెండు చేపలు — యోహాను 6:9'),
('Who was the first man created?', 'సృష్టించబడిన మొదటి మనిషి ఎవరు?', 'ఆదాము', 'హేబెలు', 'షేతు', 'నోవహు', 'ఆదికాండము 2:7'),
('From which tree were Adam and Eve told not to eat?', 'ఆదాము హవ్వలు ఏ చెట్టు ఫలము తినకూడదని చెప్పబడింది?', 'జీవవృక్షం', 'మంచి చెడ్డల తెలివినిచ్చు వృక్షం', 'ఒలీవ చెట్టు', 'అంజూరపు చెట్టు', 'ఆదికాండము 2:17'),
('Which apostle doubted until he saw the risen Jesus?', 'పునరుత్థానుడైన యేసును చూసేవరకు సందేహించిన అపొస్తలుడు ఎవరు?', 'తోమా', 'ఫిలిప్పు', 'బర్తొలొమయి', 'యాకోబు', 'యోహాను 20:24–29'),
('Which Roman governor sentenced Jesus to be crucified?', 'యేసును సిలువ వేయమని తీర్పు చెప్పిన రోమా అధిపతి ఎవరు?', 'హేరోదు', 'కైసరు ఔగుస్తు', 'పొంతి పిలాతు', 'ఫేలిక్సు', 'మత్తయి 27'),
('On the road to which city was Saul (Paul) converted?', 'సౌలు (పౌలు) ఏ పట్టణానికి వెళ్లే దారిలో మార్పు చెందాడు?', 'దమస్కు', 'అంతియొకయ', 'రోమా', 'కొరింథు', 'అపొస్తలుల కార్యములు 9'),
('Who interpreted Pharaoh''s dreams?', 'ఫరో కలలకు భావం చెప్పినది ఎవరు?', 'మోషే', 'దానియేలు', 'యోసేపు', 'అహరోను', 'ఆదికాండము 41'),
('What did Esau sell to Jacob for a bowl of stew?', 'ఒక గిన్నె కూర కోసం ఏశావు యాకోబుకు ఏమి అమ్మాడు?', 'తన గొర్రెలు', 'తన జ్యేష్ఠత్వపు హక్కు', 'తన అంగీ', 'తన భూమి', 'ఆదికాండము 25:29–34'),
('Who was turned into a pillar of salt?', 'ఉప్పు స్తంభంగా మారినది ఎవరు?', 'లోతు భార్య', 'నోవహు భార్య', 'యోబు భార్య', 'పోతీఫరు భార్య', 'ఆదికాండము 19:26'),
('On which day did Jesus rise from the dead?', 'యేసు ఏ దినమున మృతులలో నుండి లేచారు?', 'మొదటి దినమున', 'రెండవ దినమున', 'మూడవ దినమున', 'ఏడవ దినమున', '1 కొరింథీయులకు 15:4'),
('Which prophet was taken up to heaven in a whirlwind?', 'సుడిగాలిలో పరలోకానికి కొనిపోబడిన ప్రవక్త ఎవరు?', 'ఎలీషా', 'ఏలీయా', 'యెషయా', 'యెహెజ్కేలు', '2 రాజులు 2:11'),
('Which sea did God part for Moses and the Israelites?', 'మోషే మరియు ఇశ్రాయేలీయుల కోసం దేవుడు ఏ సముద్రాన్ని రెండుగా చీల్చాడు?', 'మృత సముద్రం', 'ఎర్ర సముద్రం', 'గలిలయ సముద్రం', 'మధ్యధరా సముద్రం', 'నిర్గమకాండము 14'),
('Who was Ruth''s mother-in-law?', 'రూతు అత్తగారు ఎవరు?', 'నయోమి', 'ఓర్పా', 'హన్నా', 'దెబోరా', 'రూతు 1'),
('In Jesus'' parable, who helped the man beaten by robbers?', 'యేసు చెప్పిన ఉపమానంలో, దొంగల చేతిలో దెబ్బలు తిన్న వ్యక్తికి ఎవరు సహాయం చేశారు?', 'ఒక యాజకుడు', 'ఒక లేవీయుడు', 'ఒక సమరయుడు', 'ఒక పరిసయ్యుడు', 'లూకా 10:25–37'),
('What animal did Jesus ride into Jerusalem?', 'యేసు ఏ జంతువుపై ఎక్కి యెరూషలేములోకి ప్రవేశించారు?', 'గుర్రం', 'ఒంటె', 'గాడిద', 'ఎద్దు', 'మత్తయి 21:1–11'),
('Which book tells of a Jewish queen who saved her people?', 'తన ప్రజలను రక్షించిన యూదు రాణి గురించి చెప్పే పుస్తకం ఏది?', 'రూతు', 'ఎస్తేరు', 'న్యాయాధిపతులు', 'విలాపవాక్యములు', NULL),
('Who was Moses'' brother?', 'మోషే సహోదరుడు ఎవరు?', 'అహరోను', 'యెహోషువ', 'కాలేబు', 'లేవి', 'నిర్గమకాండము 4:14'),
('What food did God send the Israelites in the wilderness?', 'అరణ్యంలో దేవుడు ఇశ్రాయేలీయులకు ఏ ఆహారాన్ని పంపాడు?', 'మన్నా', 'అంజూరపు పండ్లు', 'మిడతలు', 'యవల రొట్టె', 'నిర్గమకాండము 16'),
('How many sons did Jacob have?', 'యాకోబుకు ఎంతమంది కుమారులు?', '7', '10', '12', '13', 'వారి కుటుంబాలు ఇశ్రాయేలు పన్నెండు గోత్రాలు అయ్యాయి'),
('Who lost his wealth, children and health but stayed faithful to God?', 'తన సంపద, పిల్లలు, ఆరోగ్యం కోల్పోయినా దేవునికి నమ్మకంగా ఉన్నది ఎవరు?', 'యోబు', 'యోనా', 'యిర్మీయా', 'యోవేలు', 'యోబు 1–2'),
('Which Gospel comes first in the New Testament?', 'క్రొత్త నిబంధనలో మొదటి సువార్త ఏది?', 'మార్కు', 'లూకా', 'యోహాను', 'మత్తయి', NULL),
('In which language was most of the Old Testament written?', 'పాత నిబంధనలో ఎక్కువ భాగం ఏ భాషలో వ్రాయబడింది?', 'గ్రీకు', 'లాటిన్', 'హీబ్రూ', 'అరామిక్', NULL),
('Who was the first Christian martyr?', 'మొదటి క్రైస్తవ హతసాక్షి ఎవరు?', 'స్తెఫను', 'యాకోబు', 'పేతురు', 'పౌలు', 'అపొస్తలుల కార్యములు 7'),
('In which town was Jesus born?', 'యేసు ఏ ఊరిలో జన్మించారు?', 'నజరేతు', 'బేత్లెహేము', 'యెరూషలేము', 'బేతనియ', 'లూకా 2:4–7'),
('Which two Gospels tell the story of Jesus'' birth?', 'యేసు జననం గురించి చెప్పే రెండు సువార్తలు ఏవి?', 'మత్తయి మరియు లూకా', 'మార్కు మరియు యోహాను', 'లూకా మరియు యోహాను', 'మత్తయి మరియు మార్కు', NULL),
('What gifts did the wise men bring?', 'జ్ఞానులు ఏ కానుకలు తెచ్చారు?', 'బంగారం, వెండి మరియు కంచు', 'బంగారం, సాంబ్రాణి మరియు బోళం', 'రొట్టె, ద్రాక్షారసం మరియు నూనె', 'ఒక గొర్రెపిల్ల, ఒక పావురం మరియు నూనె', 'మత్తయి 2:11'),
('What guided the wise men to Jesus?', 'జ్ఞానులను యేసు దగ్గరకు నడిపించినది ఏది?', 'ఒక నక్షత్రం', 'ఒక దేవదూత', 'ఒక కల', 'ఒక గొర్రెల కాపరి', 'మత్తయి 2:9'),
('Which angel told Mary she would have a son?', 'మరియకు కుమారుడు పుడతాడని చెప్పిన దేవదూత ఎవరు?', 'మిఖాయేలు', 'రఫాయేలు', 'గబ్రియేలు', 'ఊరియేలు', 'లూకా 1:26–31'),
('Where was baby Jesus laid after he was born?', 'జన్మించిన తర్వాత బాల యేసును ఎక్కడ పరుండబెట్టారు?', 'ఒక ఉయ్యాల', 'ఒక పశువుల తొట్టి', 'ఒక బుట్ట', 'సత్రంలోని ఒక మంచం', 'లూకా 2:7'),
('Which king tried to kill the baby Jesus?', 'బాల యేసును చంపడానికి ప్రయత్నించిన రాజు ఎవరు?', 'హేరోదు', 'పిలాతు', 'కైసరు ఔగుస్తు', 'నెబుకద్నెజరు', 'మత్తయి 2:16'),
('Who heard the angels announce Jesus'' birth in the fields?', 'పొలాల్లో దేవదూతలు యేసు జననాన్ని ప్రకటించగా విన్నది ఎవరు?', 'గొర్రెల కాపరులు', 'జ్ఞానులు', 'యాజకులు', 'సత్రపు యజమానులు', 'లూకా 2:8–14'),
('Which Roman emperor ordered the census at the time of Jesus'' birth?', 'యేసు జన్మించిన సమయంలో జనాభా లెక్కల ఆజ్ఞ ఇచ్చిన రోమా చక్రవర్తి ఎవరు?', 'నీరో', 'కైసరు ఔగుస్తు', 'తిబెరి', 'జూలియస్ సీజర్', 'లూకా 2:1'),
('Where did Joseph, Mary and Jesus flee to escape Herod?', 'హేరోదు నుండి తప్పించుకోవడానికి యోసేపు, మరియ, యేసు ఎక్కడికి పారిపోయారు?', 'ఐగుప్తు', 'రోమా', 'బబులోను', 'పారసీకము', 'మత్తయి 2:13–15'),
('What does the name "Immanuel" mean?', '"ఇమ్మానుయేలు" అనే పేరుకు అర్థం ఏమిటి?', 'సమాధానకర్తయగు అధిపతి', 'దేవుడు మనకు తోడు', 'రక్షకుడు', 'అభిషిక్తుడు', 'మత్తయి 1:23'),
('In which town did Mary and Joseph live before the census?', 'జనాభా లెక్కలకు ముందు మరియ యోసేపులు ఏ ఊరిలో నివసించారు?', 'బేత్లెహేము', 'నజరేతు', 'కపెర్నహూము', 'యెరికో', 'లూకా 2:4'),
('From which country did the Christmas tree tradition spread?', 'క్రిస్మస్ చెట్టు సంప్రదాయం ఏ దేశం నుండి వ్యాపించింది?', 'జర్మనీ', 'ఇంగ్లాండ్', 'అమెరికా', 'ఇటలీ', NULL),
('Which of Santa''s reindeer has a red nose?', 'శాంటా రెయిన్‌డీర్‌లలో ఎర్రని ముక్కు ఉన్నది ఏది?', 'డాషర్', 'కామెట్', 'రుడాల్ఫ్', 'బ్లిట్జెన్', NULL),
('What is 26 December called in the UK?', 'యునైటెడ్ కింగ్‌డమ్‌లో డిసెంబర్ 26ని ఏమంటారు?', 'బాక్సింగ్ డే', 'ట్వెల్ఫ్త్ నైట్', 'అడ్వెంట్ ఆదివారం', 'క్యాండిల్‌మస్', NULL),
('How many days of Christmas are there in the famous song?', 'ప్రసిద్ధ పాటలో క్రిస్మస్ దినాలు ఎన్ని?', '7', '10', '12', '25', NULL),
('What is the season of preparation before Christmas called?', 'క్రిస్మస్‌కు ముందు సిద్ధపడే కాలాన్ని ఏమంటారు?', 'లెంట్ (శ్రమల కాలం)', 'అడ్వెంట్ (ఆగమన కాలం)', 'పెంతెకొస్తు', 'ఎపిఫని (ప్రత్యక్షత పండుగ)', NULL),
('Which saint inspired the figure of Santa Claus?', 'శాంటా క్లాజ్ రూపానికి ప్రేరణ అయిన పరిశుద్ధుడు ఎవరు?', 'సెయింట్ పాట్రిక్', 'సెయింట్ నికోలస్', 'సెయింట్ పీటర్', 'సెయింట్ ఆండ్రూ', NULL),
('In which language was "Silent Night" first written?', '"సైలెంట్ నైట్" పాట మొదట ఏ భాషలో వ్రాయబడింది?', 'ఇంగ్లీష్', 'జర్మన్', 'ఫ్రెంచ్', 'లాటిన్', '"స్టిల్లే నాఖ్ట్", ఆస్ట్రియా, 1818'),
('Which plant is traditionally hung over doorways at Christmas for kisses?', 'క్రిస్మస్ సమయంలో ముద్దుల కోసం సాంప్రదాయంగా గుమ్మాలపై వేలాడదీసే మొక్క ఏది?', 'హోలీ', 'మిజిల్‌టో', 'ఐవీ', 'పైన్', NULL),
('In "The Twelve Days of Christmas", what is given on the first day?', '"ది ట్వెల్వ్ డేస్ ఆఫ్ క్రిస్మస్" పాటలో మొదటి రోజున ఏమి ఇవ్వబడుతుంది?', 'రెండు గువ్వలు', 'బేరి చెట్టుపై ఒక కౌజు పిట్ట', 'ఐదు బంగారు ఉంగరాలు', 'మూడు ఫ్రెంచ్ కోళ్లు', NULL),
('Which feast on 6 January remembers the wise men''s visit?', 'జ్ఞానుల సందర్శనను గుర్తుచేసే జనవరి 6 పండుగ ఏది?', 'ఎపిఫని (ప్రత్యక్షత పండుగ)', 'పెంతెకొస్తు', 'ఆరోహణ పండుగ', 'క్యాండిల్‌మస్', NULL),
('Who wrote "A Christmas Carol"?', '"ఎ క్రిస్మస్ కరోల్" ను ఎవరు రాశారు?', 'చార్లెస్ డికెన్స్', 'మార్క్ ట్వేన్', 'జేన్ ఆస్టెన్', 'లియో టాల్‌స్టాయ్', '1843లో ప్రచురించబడింది'),
('What is the name of the miser in "A Christmas Carol"?', '"ఎ క్రిస్మస్ కరోల్" లోని పిసినారి పేరు ఏమిటి?', 'బాబ్ క్రాచిట్', 'ఎబినేజర్ స్క్రూజ్', 'జేకబ్ మార్లీ', 'టైనీ టిమ్', NULL),
('What colour are holly berries?', 'హోలీ పండ్లు ఏ రంగులో ఉంటాయి?', 'తెలుపు', 'ఎరుపు', 'నీలం', 'పసుపు', NULL),
('A traditional candy cane is shaped like what?', 'సాంప్రదాయ క్యాండీ కేన్ ఏ ఆకారంలో ఉంటుంది?', 'గొర్రెల కాపరి కర్ర', 'నక్షత్రం', 'వృత్తం', 'గంట', NULL),
('Which red-leaved Christmas plant comes from Mexico?', 'మెక్సికో నుండి వచ్చిన ఎర్రని ఆకుల క్రిస్మస్ మొక్క ఏది?', 'పాయిన్‌సెట్టియా', 'మిజిల్‌టో', 'హోలీ', 'అమరిల్లిస్', NULL),
('What do children traditionally hang up for Santa to fill?', 'శాంటా నింపడానికి పిల్లలు సాంప్రదాయంగా ఏమి వేలాడదీస్తారు?', 'మేజోళ్ళు (స్టాకింగ్స్)', 'పూలదండలు (రీత్స్)', 'గంటలు', 'లాంతర్లు', NULL),
('What does the word "Advent" mean?', '"అడ్వెంట్" అనే పదానికి అర్థం ఏమిటి?', 'రాక', 'ఎదురుచూపు', 'వెలుగు', 'బహుమతి', 'లాటిన్ పదం "అడ్వెంటస్" నుండి'),
('How many candles traditionally stand around the ring of an Advent wreath?', 'అడ్వెంట్ పుష్పగుచ్ఛం చుట్టూ సాంప్రదాయంగా ఎన్ని కొవ్వొత్తులు ఉంటాయి?', '3', '4', '5', '7', 'అడ్వెంట్‌లోని ప్రతి ఆదివారానికి ఒకటి'),
('Who wrote the words of "Joy to the World"?', '"జాయ్ టు ది వరల్డ్" పాట పదాలను ఎవరు రాశారు?', 'ఐజక్ వాట్స్', 'చార్లెస్ వెస్లీ', 'జాన్ న్యూటన్', 'మార్టిన్ లూథర్', NULL),
('Who wrote the words of "Hark! The Herald Angels Sing"?', '"హార్క్! ది హెరాల్డ్ ఏంజెల్స్ సింగ్" పాట పదాలను ఎవరు రాశారు?', 'చార్లెస్ వెస్లీ', 'ఐజక్ వాట్స్', 'ఫానీ క్రాస్బీ', 'జాన్ న్యూటన్', NULL),
('Complete the carol title: "O Little Town of ___"', 'పాట పేరును పూర్తి చేయండి: "ఓ లిటిల్ టౌన్ ఆఫ్ ___"', 'నజరేతు', 'బేత్లెహేము', 'యెరూషలేము', 'గలిలయ', NULL),
('Which prophet foretold that the Messiah would come from Bethlehem?', 'మెస్సీయ బేత్లెహేము నుండి వస్తాడని ముందుగా చెప్పిన ప్రవక్త ఎవరు?', 'యెషయా', 'మీకా', 'యిర్మీయా', 'మలాకీ', 'మీకా 5:2'),
('Which prophet wrote "the virgin will conceive and give birth to a son"?', '"కన్యక గర్భవతియై కుమారుని కనును" అని వ్రాసిన ప్రవక్త ఎవరు?', 'యెషయా', 'యెహెజ్కేలు', 'ఆమోసు', 'హోషేయ', 'యెషయా 7:14'),
('Which righteous old man held baby Jesus in the temple and praised God?', 'దేవాలయంలో బాల యేసును ఎత్తుకొని దేవుని స్తుతించిన నీతిమంతుడైన వృద్ధుడు ఎవరు?', 'సుమెయోను', 'జెకర్యా', 'ఏలీ', 'నీకొదేము', 'లూకా 2:25–32'),
('Which elderly prophetess met baby Jesus in the temple?', 'దేవాలయంలో బాల యేసును కలిసిన వృద్ధ ప్రవక్త్రి ఎవరు?', 'అన్న', 'మిర్యాము', 'దెబోరా', 'హుల్దా', 'లూకా 2:36–38'),
('Which relative did Mary visit while she was expecting Jesus?', 'యేసును గర్భంలో మోస్తున్నప్పుడు మరియ ఏ బంధువును సందర్శించింది?', 'ఎలీసబెతు', 'మార్త', 'సలోమి', 'నయోమి', 'లూకా 1:39–40'),
('Who was unable to speak until his son John was born?', 'తన కుమారుడు యోహాను పుట్టేవరకు మాట్లాడలేకపోయినది ఎవరు?', 'జెకర్యా', 'యోసేపు', 'సుమెయోను', 'యోవాకీము', 'లూకా 1:20, 1:64'),
('What was Joseph''s trade?', 'యోసేపు వృత్తి ఏమిటి?', 'జాలరి', 'వడ్రంగి', 'గొర్రెల కాపరి', 'సుంకరి', 'మత్తయి 13:55'),
('How was Joseph warned to flee to Egypt?', 'ఐగుప్తుకు పారిపోవాలని యోసేపు ఎలా హెచ్చరించబడ్డాడు?', 'కలలో', 'ఒక ప్రవక్త ద్వారా', 'ఒక నక్షత్రం ద్వారా', 'మరియ ద్వారా', 'మత్తయి 2:13'),
('Who praised God saying "Glory to God in the highest"?', '"సర్వోన్నతమైన స్థలములలో దేవునికి మహిమ" అని దేవుని స్తుతించినది ఎవరు?', 'గొర్రెల కాపరులు', 'దేవదూతలు', 'జ్ఞానులు', 'మరియ', 'లూకా 2:13–14'),
('How many wise men does the Bible say visited Jesus?', 'యేసును ఎంతమంది జ్ఞానులు దర్శించారని బైబిల్ చెబుతుంది?', 'ముగ్గురు', 'పన్నెండు మంది', 'ఇద్దరు', 'బైబిల్ చెప్పలేదు', 'మూడు కానుకలు పేర్కొనబడ్డాయి, కానీ సందర్శకుల సంఖ్య కాదు'),
('From which direction did the wise men come?', 'జ్ఞానులు ఏ దిక్కు నుండి వచ్చారు?', 'తూర్పు నుండి', 'రోమా నుండి', 'ఐగుప్తు నుండి', 'ఉత్తరం నుండి', 'మత్తయి 2:1'),
('What is traditionally placed on top of a Christmas tree?', 'క్రిస్మస్ చెట్టు పైభాగంలో సాంప్రదాయంగా ఏమి ఉంచుతారు?', 'ఒక నక్షత్రం లేదా దేవదూత', 'ఒక గంట', 'ఒక కొవ్వొత్తి', 'ఒక మేజోడు', NULL),
('On which date is Christmas Eve?', 'క్రిస్మస్ ఈవ్ ఏ తేదీన వస్తుంది?', 'డిసెంబర్ 23', 'డిసెంబర్ 24', 'డిసెంబర్ 25', 'డిసెంబర్ 26', NULL),
('In "Jingle Bells", what kind of sleigh is it?', '"జింగిల్ బెల్స్" పాటలో అది ఎలాంటి మంచు బండి?', 'ఒక గుర్రం లాగే తెరచిన బండి', 'రెండు గుర్రాలు లాగే మూసిన బండి', 'రెయిన్‌డీర్ బండి', 'బంగారు బండి', NULL),
('In the song, what brought Frosty the Snowman to life?', 'పాటలో, ఫ్రాస్టీ ది స్నోమ్యాన్‌కు ప్రాణం పోసినది ఏది?', 'ఒక పాత పట్టు టోపీ', 'ఒక మఫ్లర్', 'ఒక క్యారెట్ ముక్కు', 'బొగ్గు బొత్తాలు', NULL),
('The Twelve Days of Christmas traditionally run between which dates?', 'క్రిస్మస్ పన్నెండు దినాలు సాంప్రదాయంగా ఏ తేదీల మధ్య ఉంటాయి?', 'డిసెంబర్ 13–24', 'డిసెంబర్ 25 – జనవరి 5', 'డిసెంబర్ 1–12', 'జనవరి 1–12', NULL),
('What does the name "Jesus" mean?', '"యేసు" అనే పేరుకు అర్థం ఏమిటి?', 'దేవుడు మనకు తోడు', 'ప్రభువు రక్షిస్తాడు', 'సమాధానకర్తయగు అధిపతి', 'లోకానికి వెలుగు', 'మత్తయి 1:21')
) v (en, q, a, b, c, d, e)
where qb.question_text = v.en;

-- Games already created (not yet played) pick up the Telugu too.
update public.session_questions sq set question_text_te = qb.question_text_te, option_a_te = qb.option_a_te,
  option_b_te = qb.option_b_te, option_c_te = qb.option_c_te, option_d_te = qb.option_d_te,
  explanation_te = qb.explanation_te
from public.question_bank qb where sq.question_id = qb.id and sq.question_text_te is null;
