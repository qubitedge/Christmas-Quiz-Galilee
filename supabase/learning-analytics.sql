-- Subject: Learning Analytics and Predictive AI in Education (30 questions).
-- Category name is shortened to fit the 40-character limit. Run after edu-platform.sql. Safe to run more than once.
insert into public.question_bank (category, question_text, option_a, option_b, option_c, option_d, correct_option)
select v.* from (values
  ('Learning Analytics & Predictive AI', 'What is Learning Analytics?', 'Teaching without technology', 'Collecting and analysing educational data to improve learning', 'Playing online games', 'Designing computer hardware', 'B'),
  ('Learning Analytics & Predictive AI', 'Why does higher education need AI?', 'To reduce student knowledge', 'To replace all teachers', 'To improve teaching, learning and decision-making', 'To stop examinations', 'C'),
  ('Learning Analytics & Predictive AI', 'What is the main difference between traditional education and intelligent education?', 'Intelligent education uses AI and data', 'Traditional education uses robots', 'Intelligent education does not require students', 'There is no difference', 'A'),
  ('Learning Analytics & Predictive AI', 'Which of the following is an example of Learning Analytics?', 'Analysing students'' examination marks', 'Playing music', 'Watching movies', 'Drawing pictures', 'A'),
  ('Learning Analytics & Predictive AI', 'Which of the following is a source of educational data?', 'Learning Management Systems (LMS)', 'Examination results', 'Student attendance', 'All of the above', 'D'),
  ('Learning Analytics & Predictive AI', 'How many major types of Learning Analytics are there?', 'Two', 'Three', 'Four', 'Five', 'C'),
  ('Learning Analytics & Predictive AI', 'Which type of analytics explains what happened in the past?', 'Predictive Analytics', 'Descriptive Analytics', 'Prescriptive Analytics', 'Diagnostic Analytics', 'B'),
  ('Learning Analytics & Predictive AI', 'Which type of analytics explains why something happened?', 'Diagnostic Analytics', 'Descriptive Analytics', 'Predictive Analytics', 'Prescriptive Analytics', 'A'),
  ('Learning Analytics & Predictive AI', 'Which type of analytics predicts future student performance?', 'Descriptive Analytics', 'Diagnostic Analytics', 'Predictive Analytics', 'Manual Analytics', 'C'),
  ('Learning Analytics & Predictive AI', 'Which type of analytics recommends what action should be taken?', 'Diagnostic Analytics', 'Prescriptive Analytics', 'Descriptive Analytics', 'Traditional Analytics', 'B'),
  ('Learning Analytics & Predictive AI', 'What is Predictive AI?', 'AI that predicts possible future outcomes using data', 'AI used only for gaming', 'AI used only for drawing', 'AI used for typing', 'A'),
  ('Learning Analytics & Predictive AI', 'What is the first step in Predictive AI?', 'Data collection', 'Printing results', 'Deleting data', 'Closing software', 'A'),
  ('Learning Analytics & Predictive AI', 'Which technology is commonly used in Predictive AI?', 'Machine Learning', 'MS Paint', 'Calculator only', 'Keyboard', 'A'),
  ('Learning Analytics & Predictive AI', 'Which of the following is a Machine Learning technique?', 'Decision Tree', 'Random Forest', 'Linear Regression', 'All of the above', 'D'),
  ('Learning Analytics & Predictive AI', 'What is the purpose of training a Machine Learning model?', 'To learn patterns from data', 'To delete information', 'To format a computer', 'To create documents only', 'A'),
  ('Learning Analytics & Predictive AI', 'What is Personalized Learning?', 'Same learning method for every student', 'Learning based on individual student needs', 'Learning without teachers', 'Learning without books', 'B'),
  ('Learning Analytics & Predictive AI', 'What is an Adaptive Learning System?', 'A system that adjusts learning content according to student performance', 'A system used only for attendance', 'A system used for computer games', 'A system that deletes student records', 'A'),
  ('Learning Analytics & Predictive AI', 'What is an Intelligent Tutoring System?', 'An AI-based system that provides personalized guidance to students', 'A printing machine', 'A computer operating system', 'A social media application', 'A'),
  ('Learning Analytics & Predictive AI', 'What is the purpose of identifying learning gaps?', 'To punish students', 'To identify topics students do not understand', 'To reduce teaching hours', 'To stop examinations', 'B'),
  ('Learning Analytics & Predictive AI', 'What does Student Performance Prediction help identify?', 'Expected academic performance', 'Student height', 'Student address', 'Student hobbies', 'A'),
  ('Learning Analytics & Predictive AI', 'What is Student Dropout Risk Prediction?', 'Predicting students who may discontinue their education', 'Predicting student age', 'Predicting classroom size', 'Predicting school location', 'A'),
  ('Learning Analytics & Predictive AI', 'What is AI-based Academic Decision-Making?', 'Making academic decisions using AI insights and data', 'Making decisions without information', 'Avoiding student feedback', 'Removing teachers', 'A'),
  ('Learning Analytics & Predictive AI', 'What is Outcome-Based Education (OBE)?', 'Education focused on achieving specific learning outcomes', 'Education without examinations', 'Education without teachers', 'Education based only on attendance', 'A'),
  ('Learning Analytics & Predictive AI', 'What is a Course Outcome Attainment Dashboard?', 'A tool that displays students'' achievement of course outcomes', 'A gaming dashboard', 'A computer hardware device', 'A social media page', 'A'),
  ('Learning Analytics & Predictive AI', 'Which of the following is a tool used for Learning Analytics?', 'Moodle', 'Microsoft Power BI', 'Tableau', 'All of the above', 'D'),
  ('Learning Analytics & Predictive AI', 'Which algorithm can be used for Student Performance Prediction?', 'Decision Tree', 'Random Forest', 'Logistic Regression', 'All of the above', 'D'),
  ('Learning Analytics & Predictive AI', 'What is Generative AI?', 'AI that creates new content such as text, images and code', 'AI that only stores files', 'AI that only calculates marks', 'AI that only manages attendance', 'A'),
  ('Learning Analytics & Predictive AI', 'What is Agentic AI?', 'AI that can plan and perform tasks toward a goal with some autonomy', 'AI that only displays pictures', 'AI that only stores data', 'AI that cannot perform tasks', 'A'),
  ('Learning Analytics & Predictive AI', 'Which of the following is an important ethical concern in Educational AI?', 'Student data privacy', 'Data security', 'Algorithmic bias', 'All of the above', 'D'),
  ('Learning Analytics & Predictive AI', 'What is the main goal of Intelligent Education in the future?', 'To eliminate learning', 'To improve education using AI and technology', 'To stop student participation', 'To remove all educational data', 'B')
) as v (category, question_text, option_a, option_b, option_c, option_d, correct_option)
where not exists (select 1 from public.question_bank q where q.question_text = v.question_text);

-- Expect 30:
select count(*) from public.question_bank where category = 'Learning Analytics & Predictive AI';
