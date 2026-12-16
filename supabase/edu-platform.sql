-- Education platform (/edu): background-image uploads + 100 starter questions over 10 subjects.
-- Run after education.sql. Safe to run more than once.

-- ───────── Background images ─────────
-- Public bucket (players' browsers load the image directly); only admins may upload, replace or remove.
-- Files: edu/default (every subject) and edu/<subject-slug> (one subject, e.g. edu/machine-learning).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('backgrounds', 'backgrounds', true, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists backgrounds_admin_select on storage.objects;
drop policy if exists backgrounds_admin_insert on storage.objects;
drop policy if exists backgrounds_admin_update on storage.objects;
drop policy if exists backgrounds_admin_delete on storage.objects;
create policy backgrounds_admin_select on storage.objects for select to authenticated
  using (bucket_id = 'backgrounds' and public.is_admin());
create policy backgrounds_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'backgrounds' and public.is_admin());
create policy backgrounds_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'backgrounds' and public.is_admin()) with check (bucket_id = 'backgrounds' and public.is_admin());
create policy backgrounds_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'backgrounds' and public.is_admin());

-- ───────── 100 starter questions: 10 per subject ─────────
-- Skips any question whose text is already in the bank, so re-running never duplicates.
insert into public.question_bank (category, question_text, option_a, option_b, option_c, option_d, correct_option, explanation)
select v.* from (values
  -- AI
  ('AI', 'Who coined the term "artificial intelligence" for the 1956 Dartmouth workshop?', 'Alan Turing', 'John McCarthy', 'Marvin Minsky', 'Geoffrey Hinton', 'B', 'John McCarthy proposed the name in 1955 for the Dartmouth Summer Research Project (1956).'),
  ('AI', 'What does the Turing Test check?', 'Whether a machine can beat a human at chess', 'Whether a machine can solve equations faster than people', 'Whether a machine can hold a conversation indistinguishable from a human', 'Whether a machine can learn without data', 'C', 'Alan Turing proposed the "imitation game" in 1950.'),
  ('AI', 'What does "LLM" stand for?', 'Large Language Model', 'Linear Learning Machine', 'Logical Language Module', 'Long Latency Memory', 'A', 'LLMs are neural networks trained on huge amounts of text to predict the next token.'),
  ('AI', 'Which search algorithm uses a heuristic to estimate the remaining cost to the goal?', 'Breadth-first search', 'Depth-first search', 'A* search', 'Bubble sort', 'C', 'A* ranks paths by cost so far plus a heuristic estimate of the cost still to go.'),
  ('AI', 'In 1997, IBM''s Deep Blue defeated which world chess champion?', 'Magnus Carlsen', 'Bobby Fischer', 'Viswanathan Anand', 'Garry Kasparov', 'D', 'Deep Blue beat Garry Kasparov 3½–2½ in their 1997 rematch.'),
  ('AI', 'DeepMind''s AlphaGo became famous in 2016 for beating Lee Sedol at which game?', 'Chess', 'Go', 'Poker', 'Shogi', 'B', 'AlphaGo won the match 4–1.'),
  ('AI', 'In generative AI, what is a "hallucination"?', 'Confident output that is false or made up', 'A model running too slowly', 'A blurry generated image', 'A model refusing to answer', 'A', 'Models can produce fluent text that is not supported by facts — always verify.'),
  ('AI', 'Which field of AI lets computers understand images and video?', 'Natural language processing', 'Computer vision', 'Robotic process automation', 'Expert systems', 'B', 'Computer vision covers tasks like image classification, detection and segmentation.'),
  ('AI', 'The Transformer architecture ("Attention Is All You Need", 2017) relies mainly on…', 'Convolution', 'Recurrence', 'Self-attention', 'Decision trees', 'C', 'Self-attention lets every token weigh every other token in the sequence.'),
  ('AI', 'Which approach learns by receiving rewards or penalties for its actions?', 'Supervised learning', 'Unsupervised learning', 'Transfer learning', 'Reinforcement learning', 'D', 'An agent learns a policy that maximises long-term reward.'),
  -- Machine Learning
  ('Machine Learning', 'Training a model on labelled input–output examples is called…', 'Supervised learning', 'Unsupervised learning', 'Reinforcement learning', 'Self-play', 'A', 'Each training example comes with the correct answer (label).'),
  ('Machine Learning', 'A model that scores very well on training data but poorly on new data is…', 'Underfitting', 'Overfitting', 'Regularised', 'Normalised', 'B', 'It has memorised noise in the training set instead of the general pattern.'),
  ('Machine Learning', 'Which algorithm is commonly used for clustering?', 'Linear regression', 'Logistic regression', 'K-means', 'Naive Bayes', 'C', 'K-means groups points around k centroids without needing labels.'),
  ('Machine Learning', 'Which metric is the share of predicted positives that are actually positive?', 'Recall', 'Accuracy', 'F1 score', 'Precision', 'D', 'Precision = TP / (TP + FP).'),
  ('Machine Learning', 'What is gradient descent used for?', 'Minimising a loss function by updating parameters', 'Visualising data', 'Splitting data into train and test sets', 'Encoding categorical values', 'A', 'It repeatedly steps the parameters in the direction that lowers the loss.'),
  ('Machine Learning', 'Which technique reduces overfitting by randomly switching off neurons during training?', 'Batch normalisation', 'Dropout', 'Pooling', 'Padding', 'B', 'Dropout stops the network relying too much on any single neuron.'),
  ('Machine Learning', 'What is a validation set mainly used for?', 'Training the model', 'Replacing the test set', 'Tuning hyperparameters and checking generalisation during development', 'Storing the raw data', 'C', 'The test set is kept aside for the final, unbiased score.'),
  ('Machine Learning', 'Principal Component Analysis (PCA) is mainly used for…', 'Classification', 'Data labelling', 'Filling in missing values', 'Dimensionality reduction', 'D', 'PCA projects data onto the directions of greatest variance.'),
  ('Machine Learning', 'Logistic regression is typically used for…', 'Binary classification', 'Clustering', 'Predicting continuous values', 'Generating images', 'A', 'Despite the name, it outputs a probability for a class.'),
  ('Machine Learning', 'Which plot shows the true-positive rate against the false-positive rate across thresholds?', 'Confusion matrix', 'ROC curve', 'Elbow plot', 'Histogram', 'B', 'The area under it (AUC) summarises how well the classifier separates the classes.'),
  -- Python
  ('Python', 'What does print(type([])) output?', '<class ''list''>', '<class ''tuple''>', '<class ''dict''>', '<class ''array''>', 'A', '[] is an empty list.'),
  ('Python', 'Which keyword defines a function in Python?', 'func', 'function', 'def', 'define', 'C', 'Example: def greet(name): ...'),
  ('Python', 'What does len("hello") return?', '4', '6', '"5"', '5', 'D', 'len returns the number of characters as an int.'),
  ('Python', 'Which of these built-in types is immutable?', 'list', 'tuple', 'dict', 'set', 'B', 'A tuple cannot be changed after it is created.'),
  ('Python', 'What is 7 // 2 in Python 3?', '3.5', '4', '3', '1', 'C', '// is floor division.'),
  ('Python', 'Which symbol starts a single-line comment?', '//', '#', '/*', '--', 'B', 'Everything after # on the line is ignored.'),
  ('Python', 'What does print(2 ** 3) output?', '6', '9', '5', '8', 'D', '** is exponentiation: 2³ = 8.'),
  ('Python', 'Which list method adds an item to the end?', 'append()', 'add()', 'push()', 'insert_end()', 'A', 'items.append(x) adds x as the last element.'),
  ('Python', 'What is PEP 8?', 'Python''s package manager', 'The style guide for Python code', 'A testing framework', 'A Python version', 'B', 'PEP 8 covers naming, indentation, line length and more.'),
  ('Python', 'What is the result of bool("")?', 'True', 'None', 'False', 'An error', 'C', 'Empty strings, lists, 0 and None are all "falsy".'),
  -- Data Science
  ('Data Science', 'Which Python library is best known for DataFrames?', 'NumPy', 'Pandas', 'Flask', 'Requests', 'B', 'pandas.DataFrame is a labelled, table-like data structure.'),
  ('Data Science', 'The middle value of a sorted list of numbers is the…', 'Mean', 'Mode', 'Median', 'Range', 'C', 'The median is less affected by outliers than the mean.'),
  ('Data Science', 'A correlation coefficient of +1 means…', 'No relationship', 'A perfect negative linear relationship', 'A weak positive relationship', 'A perfect positive linear relationship', 'D', 'Correlation runs from −1 to +1. It does not prove causation.'),
  ('Data Science', 'The value that appears most often in a dataset is the…', 'Mode', 'Median', 'Mean', 'Variance', 'A', 'A dataset can have more than one mode.'),
  ('Data Science', 'Which chart best shows the distribution of one numeric variable?', 'Pie chart', 'Histogram', 'Line chart', 'Scatter plot', 'B', 'A histogram counts values falling into ranges (bins).'),
  ('Data Science', 'Filling in missing values with estimates is called…', 'Normalisation', 'Sampling', 'Imputation', 'Aggregation', 'C', 'Common choices are the mean, the median or a model''s prediction.'),
  ('Data Science', 'What does standard deviation measure?', 'How spread out values are around the mean', 'The most common value', 'The number of rows', 'The direction of skew', 'A', 'A small standard deviation means values sit close to the mean.'),
  ('Data Science', 'In a dataset, an outlier is…', 'The most common value', 'A missing value', 'The average value', 'A value far away from the rest of the data', 'D', 'Outliers can be errors or genuinely rare cases — check before removing them.'),
  ('Data Science', 'Turning a category column into separate 0/1 columns is called…', 'Scaling', 'One-hot encoding', 'Binning', 'Pivoting', 'B', 'e.g. colour = red/green/blue becomes three 0/1 columns.'),
  ('Data Science', 'Which Python library is mainly used for plotting?', 'Matplotlib', 'BeautifulSoup', 'Django', 'PyTest', 'A', 'Seaborn and pandas plotting are built on top of Matplotlib.'),
  -- Web Development
  ('Web Development', 'What does HTML stand for?', 'HyperText Markup Language', 'High Transfer Markup Language', 'Hyperlink Text Making Language', 'Home Tool Markup Language', 'A', 'HTML describes the structure of a web page.'),
  ('Web Development', 'Which language is used to style web pages?', 'HTML', 'CSS', 'SQL', 'Python', 'B', 'CSS = Cascading Style Sheets.'),
  ('Web Development', 'What does HTTP status code 404 mean?', 'Server error', 'Redirect', 'OK', 'Not found', 'D', '5xx codes are server errors; 3xx are redirects; 200 is OK.'),
  ('Web Development', 'Which HTML tag creates a hyperlink?', '<link>', '<href>', '<a>', '<url>', 'C', 'Example: <a href="https://example.com">Visit</a>'),
  ('Web Development', 'Which HTTP method is normally used to submit a form that creates something?', 'GET', 'POST', 'HEAD', 'OPTIONS', 'B', 'GET should only read data; POST sends data to be processed.'),
  ('Web Development', 'Which CSS property changes the text colour?', 'font-color', 'text-color', 'color', 'foreground', 'C', 'Example: p { color: navy; }'),
  ('Web Development', 'What does DOM stand for?', 'Document Object Model', 'Data Output Method', 'Digital Ordinance Model', 'Desktop Oriented Mode', 'A', 'The DOM is the browser''s tree of the page that JavaScript can change.'),
  ('Web Development', 'Which of these runs JavaScript on the server?', 'Bootstrap', 'jQuery', 'Sass', 'Node.js', 'D', 'Node.js runs JavaScript outside the browser on the V8 engine.'),
  ('Web Development', 'What is the default port for HTTPS?', '80', '21', '443', '8080', 'C', 'Port 80 is plain HTTP; 21 is FTP.'),
  ('Web Development', 'Which CSS layout module arranges items in one dimension (a row or a column)?', 'Grid', 'Flexbox', 'Float', 'Table', 'B', 'CSS Grid is the two-dimensional (rows and columns) layout.'),
  -- Maths
  ('Maths', 'What is π to two decimal places?', '3.12', '3.14', '3.16', '3.41', 'B', 'π ≈ 3.14159…'),
  ('Maths', 'What is the square root of 144?', '12', '14', '11', '16', 'A', '12 × 12 = 144.'),
  ('Maths', 'The interior angles of a triangle add up to…', '90°', '360°', '180°', '270°', 'C', 'True for every triangle on a flat plane.'),
  ('Maths', 'What is 15% of 200?', '15', '20', '25', '30', 'D', '0.15 × 200 = 30.'),
  ('Maths', 'Which of these is a prime number?', '21', '27', '29', '33', 'C', '21 = 3×7, 27 = 3×9, 33 = 3×11; 29 has no divisors but 1 and itself.'),
  ('Maths', 'What is the derivative of x²?', '2x', 'x', 'x³/3', '2', 'A', 'Power rule: d/dx xⁿ = n·xⁿ⁻¹.'),
  ('Maths', 'Solve: 3x + 5 = 20', 'x = 3', 'x = 5', 'x = 6', 'x = 7.5', 'B', '3x = 15, so x = 5.'),
  ('Maths', 'What is the area of a circle with radius r?', '2πr', 'πd', '4πr²', 'πr²', 'D', '2πr is the circumference; 4πr² is the surface area of a sphere.'),
  ('Maths', 'What is 5! (5 factorial)?', '25', '60', '120', '720', 'C', '5 × 4 × 3 × 2 × 1 = 120.'),
  ('Maths', 'A right triangle has legs 3 and 4. How long is the hypotenuse?', '5', '6', '7', '25', 'A', 'Pythagoras: √(3² + 4²) = √25 = 5.'),
  -- Science
  ('Science', 'What is the chemical symbol for gold?', 'Ag', 'Gd', 'Au', 'Go', 'C', 'From the Latin "aurum". Ag is silver.'),
  ('Science', 'Which part of the cell is known as its powerhouse?', 'Mitochondria', 'Nucleus', 'Ribosome', 'Golgi apparatus', 'A', 'Mitochondria produce most of the cell''s ATP.'),
  ('Science', 'Roughly how fast does light travel in a vacuum?', '340 m/s', '3 × 10⁸ m/s', '3 × 10⁵ m/s', '3 × 10¹⁰ m/s', 'B', 'About 300,000 km per second. 340 m/s is the speed of sound in air.'),
  ('Science', 'Which gas do plants absorb for photosynthesis?', 'Oxygen', 'Nitrogen', 'Hydrogen', 'Carbon dioxide', 'D', 'Plants take in CO₂ and release O₂.'),
  ('Science', 'What is the SI unit of force?', 'Joule', 'Newton', 'Watt', 'Pascal', 'B', '1 N = 1 kg·m/s². Joule is energy, watt is power, pascal is pressure.'),
  ('Science', 'At sea level, water boils at…', '90 °C', '110 °C', '100 °C', '120 °C', 'C', 'At higher altitudes the boiling point is lower.'),
  ('Science', 'What is the hardest natural substance?', 'Gold', 'Iron', 'Quartz', 'Diamond', 'D', 'Diamond scores 10 on the Mohs hardness scale.'),
  ('Science', 'Which planet is known as the Red Planet?', 'Venus', 'Mars', 'Jupiter', 'Mercury', 'B', 'Iron oxide (rust) on its surface makes Mars look red.'),
  ('Science', 'What is the pH of pure water at 25 °C?', '7', '0', '14', '5', 'A', 'pH 7 is neutral; below is acidic, above is basic.'),
  ('Science', 'Who developed the theory of relativity?', 'Isaac Newton', 'Galileo Galilei', 'Albert Einstein', 'Niels Bohr', 'C', 'Special relativity (1905) and general relativity (1915).'),
  -- General Knowledge
  ('General Knowledge', 'Which is the largest ocean on Earth?', 'Atlantic Ocean', 'Indian Ocean', 'Arctic Ocean', 'Pacific Ocean', 'D', 'The Pacific covers about a third of Earth''s surface.'),
  ('General Knowledge', 'What is the capital of Japan?', 'Kyoto', 'Tokyo', 'Osaka', 'Seoul', 'B', 'Seoul is the capital of South Korea.'),
  ('General Knowledge', 'How many continents are there (in the most common model)?', '5', '6', '7', '8', 'C', 'Africa, Antarctica, Asia, Australia/Oceania, Europe, North America, South America.'),
  ('General Knowledge', 'Which is the largest planet in our solar system?', 'Jupiter', 'Saturn', 'Earth', 'Neptune', 'A', 'Jupiter is more than twice as massive as all the other planets combined.'),
  ('General Knowledge', 'Who painted the Mona Lisa?', 'Michelangelo', 'Vincent van Gogh', 'Leonardo da Vinci', 'Pablo Picasso', 'C', 'It hangs in the Louvre in Paris.'),
  ('General Knowledge', 'What is the national animal of India?', 'Lion', 'Bengal tiger', 'Elephant', 'Peacock', 'B', 'The peacock is India''s national bird.'),
  ('General Knowledge', 'How many days are there in a leap year?', '364', '365', '367', '366', 'D', 'February gets a 29th day.'),
  ('General Knowledge', 'What is the currency of the United Kingdom?', 'Pound sterling', 'Euro', 'Dollar', 'Franc', 'A', 'Its symbol is £.'),
  ('General Knowledge', 'Which is the smallest country in the world by area?', 'Monaco', 'Vatican City', 'San Marino', 'Malta', 'B', 'Vatican City is about 0.44 km².'),
  ('General Knowledge', 'Who wrote "Romeo and Juliet"?', 'Charles Dickens', 'Jane Austen', 'Mark Twain', 'William Shakespeare', 'D', 'Written in the 1590s.'),
  -- Cybersecurity
  ('Cybersecurity', 'What is phishing?', 'Tricking people with fake messages into giving away information', 'Speeding up a network', 'Encrypting a hard disk', 'A backup method', 'A', 'Check the sender and the link before you click or type a password.'),
  ('Cybersecurity', 'Which makes the strongest password?', 'Your name and birth year', 'password123', 'A long mix of letters, numbers and symbols', 'The same password on every site', 'C', 'Length matters most; a password manager makes long unique passwords easy.'),
  ('Cybersecurity', 'What does two-factor authentication (2FA) add?', 'A faster login', 'A second proof of identity besides the password', 'More storage', 'Antivirus scanning', 'B', 'e.g. a code from an app or a security key.'),
  ('Cybersecurity', 'Malware that encrypts your files and demands payment is called…', 'Adware', 'Spyware', 'Ransomware', 'A worm', 'C', 'Regular offline backups are the best defence.'),
  ('Cybersecurity', 'What does a firewall do?', 'Speeds up the CPU', 'Cools the computer', 'Deletes viruses inside files', 'Filters network traffic based on security rules', 'D', 'It allows or blocks connections according to its rules.'),
  ('Cybersecurity', 'What does the "S" in HTTPS stand for?', 'Secure', 'Simple', 'Speed', 'Server', 'A', 'HTTPS encrypts traffic between the browser and the site with TLS.'),
  ('Cybersecurity', 'An attack that floods a service with traffic from many machines is a…', 'SQL injection', 'Phishing attack', 'DDoS attack', 'Spoofing attack', 'C', 'DDoS = Distributed Denial of Service.'),
  ('Cybersecurity', 'SQL injection attacks target…', 'Wi-Fi routers', 'Databases, through unsanitised user input', 'Power supplies', 'Printer drivers', 'B', 'Parameterised queries prevent it.'),
  ('Cybersecurity', 'What does a VPN mainly do?', 'Blocks all adverts', 'Increases your bandwidth', 'Encrypts your traffic through a secure tunnel', 'Replaces antivirus software', 'C', 'It hides your traffic from the local network and your ISP.'),
  ('Cybersecurity', 'What is social engineering?', 'Building social networks', 'Writing social media apps', 'Designing computer networks', 'Manipulating people into breaking security practices', 'D', 'Attackers often target people rather than systems.'),
  -- Databases
  ('Databases', 'What does SQL stand for?', 'Structured Query Language', 'Simple Question Language', 'Sequential Query Logic', 'Standard Quick Language', 'A', 'SQL is the standard language for relational databases.'),
  ('Databases', 'Which SQL command retrieves data from a table?', 'GET', 'SELECT', 'FETCH', 'PULL', 'B', 'Example: SELECT name FROM students;'),
  ('Databases', 'What does a primary key do?', 'Encrypts the table', 'Sorts the table', 'Uniquely identifies each row', 'Links the table to a file', 'C', 'A primary key must be unique and not null.'),
  ('Databases', 'Which SQL clause filters rows?', 'ORDER BY', 'GROUP BY', 'LIMIT', 'WHERE', 'D', 'Example: SELECT * FROM orders WHERE total > 100;'),
  ('Databases', 'A foreign key…', 'References the primary key of another table', 'Must always be unique', 'Encrypts data', 'Is always the first column', 'A', 'It keeps related tables consistent (referential integrity).'),
  ('Databases', 'Which of these is a NoSQL database?', 'PostgreSQL', 'MySQL', 'MongoDB', 'Oracle Database', 'C', 'MongoDB stores JSON-like documents instead of rows.'),
  ('Databases', 'Which JOIN returns only the rows that match in both tables?', 'LEFT JOIN', 'INNER JOIN', 'FULL OUTER JOIN', 'CROSS JOIN', 'B', 'LEFT JOIN also keeps unmatched rows from the left table.'),
  ('Databases', 'In ACID transactions, what does the "A" stand for?', 'Availability', 'Accuracy', 'Authentication', 'Atomicity', 'D', 'Atomicity: a transaction happens completely or not at all.'),
  ('Databases', 'What is the main goal of normalisation?', 'Encrypting data', 'Keeping extra copies of data', 'Reducing redundancy and improving data integrity', 'Speeding up the network', 'C', 'Data is split into related tables so each fact is stored once.'),
  ('Databases', 'Which SQL command removes a whole table, structure and data?', 'DELETE', 'REMOVE', 'TRUNCATE', 'DROP TABLE', 'D', 'DELETE and TRUNCATE remove rows but keep the table.')
) as v (category, question_text, option_a, option_b, option_c, option_d, correct_option, explanation)
where not exists (select 1 from public.question_bank q where q.question_text = v.question_text);

-- Expect 10 per subject:
select category, count(*) from public.question_bank
where category in ('AI', 'Machine Learning', 'Python', 'Data Science', 'Web Development', 'Maths', 'Science',
                   'General Knowledge', 'Cybersecurity', 'Databases')
group by category order by category;
