# 🎄 Christmas Bible Quiz Arena

A real-time, speed-based multiplayer Bible and Christmas quiz platform.
One administrator hosts a competition while up to 50 participants join
through a shared link or QR code, answer 10 multiple-choice questions,
and compete on a live leaderboard.

------------------------------------------------------------------------

## ⚡ Quick start (this implementation)

1. **Database** — Supabase Dashboard → SQL Editor → run [`supabase/schema.sql`](supabase/schema.sql), then [`supabase/seed.sql`](supabase/seed.sql) (100 questions), then [`supabase/telugu.sql`](supabase/telugu.sql) (Telugu translations shown under the English), then [`supabase/education.sql`](supabase/education.sql) (education quizzes: any subject + per-game theme), then [`supabase/edu-platform.sql`](supabase/edu-platform.sql) (background-image uploads + 100 education questions, 10 per subject), then [`supabase/learning-analytics.sql`](supabase/learning-analytics.sql) (30 questions: Learning Analytics & Predictive AI). On an existing database run only the files you haven't run yet. All questions in English + Telugu: [`questions.xlsx`](questions.xlsx).
   **Two websites, one codebase, two Vercel projects** (same Supabase database and admin accounts): **games.galileeindia.com** — Christmas Bible Quiz Arena (snow, music, Telugu); leave `NEXT_PUBLIC_SITE` unset. **games.a2ai.info** — Education Quiz Arena (no music); set `NEXT_PUBLIC_SITE=edu`. Each site only shows and plays its own games. Education hosts pick one of 11 subjects (AI, Machine Learning, Python, Data Science, Web Development, Maths, Science, General Knowledge, Cybersecurity, Databases, Learning Analytics & Predictive AI), *All subjects* for a mixed quiz, or type a new one, and can upload a background image for all subjects or per subject (public Supabase Storage bucket `backgrounds`, admins only, ≤5 MB). **CSV upload:** *Download CSV template* → fill `question`, `option_a…d`, `answer` (A–D), optional `*_te` Telugu columns, `explanation` → *Upload CSV* (save as **CSV UTF-8** in Excel). Check the parser with `node src/lib/csv.check.mjs`.
2. **Admin account** — Authentication → Users → *Add user* (email + password, auto-confirm). Then in the SQL Editor:
   ```sql
   insert into public.admins (user_id) select id from auth.users where email = 'you@example.com';
   ```
   Recommended: Authentication → Sign In / Providers → turn off *Allow new users to sign up*.
3. **Self-check (optional)** — run [`supabase/check.sql`](supabase/check.sql); it plays a mini game, rolls back, and prints `ALL CHECKS PASSED`.
4. **Run** — `npm install`, then `npm run dev` → <http://localhost:3000/admin>.
5. **Phones on the same Wi-Fi** — `npm run build && npm start`, then open the admin page at `http://<your-PC-IP>:3000/admin` so the QR code points there.
6. **Deploy** — import into Vercel and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

**Implementation notes.** All game rules (deadlines, answer ordering, scoring, admin checks) live in Postgres
`SECURITY DEFINER` functions, so no service-role key is needed. Realtime uses private channels that only the
database can broadcast on. `pg_cron` closes overdue questions every 2 s as a safety net. The leaderboard is computed
from `answers` instead of a separate `scores` table. Rate limiting is not implemented yet.

------------------------------------------------------------------------

## Table of Contents

-   [1. Project Overview](#1-project-overview)
-   [2. Goals and Key Features](#2-goals-and-key-features)
-   [3. Users and Roles](#3-users-and-roles)
-   [4. Game Rules and Workflow](#4-game-rules-and-workflow)
-   [5. Scoring System](#5-scoring-system)
-   [6. Technology Stack](#6-technology-stack)
-   [7. System Architecture](#7-system-architecture)
-   [8. Application Modules](#8-application-modules)
-   [9. Database Design](#9-database-design)
-   [10. API Overview](#10-api-overview)
-   [11. Real-Time Events](#11-real-time-events)
-   [12. Suggested Project Structure](#12-suggested-project-structure)
-   [13. Security and Fairness](#13-security-and-fairness)
-   [14. Reliability and Edge Cases](#14-reliability-and-edge-cases)
-   [15. UI and Design Direction](#15-ui-and-design-direction)
-   [16. Environment Configuration](#16-environment-configuration)
-   [17. Development Phases](#17-development-phases)
-   [18. Testing and Acceptance
    Criteria](#18-testing-and-acceptance-criteria)
-   [19. Deployment](#19-deployment)
-   [20. Future Enhancements](#20-future-enhancements)

------------------------------------------------------------------------

## 1. Project Overview

**Christmas Bible Quiz Arena** is a browser-based multiplayer quiz
application designed for a live Christmas and Bible knowledge
competition.

The platform has two user experiences:

1.  **Admin dashboard:** The host creates a quiz session, manages the
    question bank, selects or writes questions, controls the
    competition, and views participant activity and results.
2.  **Participant interface:** Players join using a session link or QR
    code, enter a display name, answer questions, and view their scores
    and rankings.

The competition is designed for one administrator and up to 50
participants. All participants receive each question at the same time.
Each question is open for 15 seconds. The backend records when each
answer reaches the server and awards points to correct answers according
to their arrival order.

### Default competition configuration

  Setting                        Default
  ------------------------------ -------------------------------------
  Administrators                 1
  Participants                   50
  Question bank                  100 questions initially
  Bible questions                50
  Christmas questions            50
  Questions per competition      10
  Options per question           4 (A, B, C, D)
  Correct answers per question   Exactly 1
  Question duration              15 seconds
  Question delivery              Simultaneous to all participants
  Scoring                        Rank-based
  Leaderboard                    After every question
  Correct answer reveal          After the question closes
  Joining method                 Unique link and QR code
  Client support                 Mobile, tablet and desktop browsers

These are the initial product defaults. The implementation should keep
configuration in the backend so future competitions can support
different limits if required.

------------------------------------------------------------------------

## 2. Goals and Key Features

### Main goals

-   Make it easy for 50 people to join a quiz without installing an
    application.
-   Deliver the same question to all connected participants.
-   Record answer arrival times with millisecond precision.
-   Rank correct answers consistently using server-side data.
-   Display an updated leaderboard after every question.
-   Give the administrator complete control over the competition.
-   Preserve scores and session state through refreshes or temporary
    disconnections.

### Feature summary

  -----------------------------------------------------------------------
  Area                                Features
  ----------------------------------- -----------------------------------
  Session management                  Create, configure, start, pause,
                                      resume and complete sessions

  Joining                             Unique join code, shareable URL, QR
                                      code and display-name registration

  Question bank                       Create, edit, activate, deactivate
                                      and categorize questions

  Quiz setup                          Random, manual and hybrid question
                                      selection

  Gameplay                            Simultaneous question broadcast,
                                      15-second timer and one answer per
                                      player

  Scoring                             Server-side correctness validation
                                      and rank-based points

  Leaderboard                         Per-question and cumulative
                                      rankings

  Results                             Winner announcement, participant
                                      rankings and CSV export

  Reliability                         Reconnection, state recovery and
                                      duplicate submission protection

  Security                            Admin authorization, participant
                                      tokens, database policies and rate
                                      limiting
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 3. Users and Roles

### 3.1 Administrator

There is one authorized administrator in the initial version.

The administrator can:

-   Sign in securely.
-   Create a quiz session.
-   Generate and share a joining link and QR code.
-   View joined and connected participants.
-   Remove a participant before the game starts.
-   Create and manage questions.
-   Select random or manual questions.
-   Preview and lock the 10-question session.
-   Start, pause and resume the competition.
-   Start and close each question.
-   Reveal the correct answer after the question closes.
-   Publish the leaderboard.
-   Move to the next question.
-   Complete the competition.
-   View and export final results.

Admin access must be checked on the server. Hiding admin buttons in the
frontend is not an authorization mechanism.

### 3.2 Participant

Participants do not need a conventional email/password account.

A participant can:

-   Open the session joining URL.
-   Enter a display name.
-   Join the waiting room.
-   See the number of participants who have joined.
-   Receive questions in real time.
-   Submit one answer per question.
-   See a submission confirmation.
-   See the correct answer after the question closes.
-   View the leaderboard after each question.
-   Reconnect and recover their session.
-   View their final score and position.

Each participant must receive a unique, securely generated session
credential. Store only a token hash in the database and keep the raw
token in a secure HTTP-only cookie.

------------------------------------------------------------------------

## 4. Game Rules and Workflow

### 4.1 Competition lifecycle

The recommended session lifecycle is:

`DRAFT → WAITING → ACTIVE → COMPLETED`

A session can also be `PAUSED` or `CANCELLED`.

Each question follows:

`PENDING → ACTIVE → CLOSED → REVEALED`

The leaderboard is published after the question is closed and its scores
are finalized.

### 4.2 End-to-end workflow

1.  The administrator signs in.
2.  The administrator creates a quiz session.
3.  The platform generates a unique join code, URL and QR code.
4.  Participants open the link and enter their names.
5.  The platform validates names and the 50-player limit.
6.  Participants enter the waiting room.
7.  The administrator starts the competition.
8.  The administrator starts Question 1.
9.  The backend records the question start time and deadline.
10. The question is broadcast to all participants.
11. Participants select and submit one of the four options.
12. The backend validates and records each submission.
13. The question closes at its server-side deadline.
14. The backend calculates correctness, response order and points.
15. The correct answer is revealed.
16. The updated leaderboard is broadcast.
17. The administrator starts the next question.
18. The process repeats until all 10 questions are completed.
19. The platform calculates and displays the final leaderboard and
    winner.

### 4.3 Timer rules

-   Each question has a 15-second duration.
-   The backend stores `started_at` and `deadline_at`.
-   All participants receive the same question deadline.
-   The browser countdown is for display only.
-   The backend rejects an answer received after the deadline.
-   A delayed browser timer must not extend the answer window.
-   A persistent scheduler or worker should finalize questions after
    their deadlines.
-   An idempotent finalization function must ensure a question is
    finalized only once.

**Fairness note:** The system measures when an answer reaches the
server, not the exact physical time a participant taps their screen.
Network latency can differ between participants. This limitation should
be stated in the competition rules.

------------------------------------------------------------------------

## 5. Scoring System

Only correct answers receive points. Correct answers are ranked by
server-recorded receipt time.

### 5.1 Points per question

    Correct-answer rank   Points
  --------------------- --------
                    1st      100
                    2nd       90
                    3rd       80
                    4th       70
                    5th       60
              6th--10th       50
             11th--20th       40
             21st--30th       30
             31st--40th       20
             41st--50th       10
           Wrong answer        0
              No answer        0

The rank is calculated among correct submissions only. A wrong answer
does not consume a correct-answer rank.

### 5.2 Submission ordering

The backend should record:

-   `received_at`: server-generated timestamp when the submission is
    accepted.
-   `elapsed_ms`: time from the question start to server receipt.
-   `submission_order`: server-assigned sequence used as a deterministic
    tie-breaker.

Order valid correct submissions by:

1.  `received_at` ascending.
2.  `submission_order` ascending.

Use a database transaction or equivalent atomic operation to prevent
concurrent submissions from receiving inconsistent ranks.

### 5.3 Overall leaderboard tie-breakers

Sort participants by:

1.  Total points, descending.
2.  Number of correct answers, descending.
3.  Cumulative response time for correct answers, ascending.
4.  Display name, alphabetically, as a final deterministic fallback.

The scoring rules should be shown to participants before the competition
starts.

------------------------------------------------------------------------

## 6. Technology Stack

The recommended stack is intentionally simple and suitable for the
initial 50-person competition.

  Layer              Technology               Responsibility
  ------------------ ------------------------ ----------------------------------
  Frontend           Next.js App Router       Web application and routing
  UI                 React + TypeScript       Interactive interfaces
  Styling            Tailwind CSS             Responsive design
  Components         shadcn/ui                Accessible reusable components
  Icons              Lucide                   Interface icons
  Backend            Next.js Route Handlers   Trusted server-side operations
  Database           Supabase PostgreSQL      Persistent game data
  Authentication     Supabase Auth            Administrator authentication
  Real-time          Supabase Realtime        Broadcast and presence
  Validation         Zod                      Request and form validation
  Forms              React Hook Form          Admin question forms
  Animation          Framer Motion            Optional UI transitions
  QR generation      `qrcode` package         Joining QR codes
  Hosting            Vercel                   Next.js deployment
  Database hosting   Supabase                 PostgreSQL and Realtime services

### Architecture principle

PostgreSQL is the source of truth for session state, answer acceptance
and scoring. Realtime messages notify clients that state has changed;
clients must be able to recover the latest state from the backend.

Do not calculate authoritative scores in React or trust participant
device clocks.

------------------------------------------------------------------------

## 7. System Architecture

``` text
                  ADMIN BROWSER
                       |
                       |
              NEXT.JS WEB APPLICATION
                       |
          +------------+-------------+
          |                          |
     ADMIN MODULE              PARTICIPANT MODULE
          |                          |
          +------------+-------------+
                       |
              NEXT.JS SERVER LAYER
                       |
          +------------+-------------+
          |                          |
     SERVER APIs              GAME ENGINE
          |                          |
          +------------+-------------+
                       |
                SUPABASE PLATFORM
                       |
          +------------+-------------+
          |            |              |
      PostgreSQL    Realtime       Auth
          |         Broadcast       |
          |         Presence        |
          |
   Sessions / Questions /
   Participants / Answers /
   Scores / Game Events
```

### Responsibilities

**Next.js frontend** - Render admin and participant pages. - Display
questions and countdowns. - Collect participant answers. - Display
leaderboard and results. - Recover state after refresh.

**Next.js server** - Authorize admin operations. - Validate participant
sessions. - Create and manage sessions. - Validate answer submissions. -
Invoke trusted database functions. - Return safe public data.

**PostgreSQL** - Persist all game state. - Enforce uniqueness and
referential integrity. - Store server receipt timestamps. - Accept
answers atomically. - Calculate scores and rankings. - Prevent duplicate
finalization.

**Supabase Realtime** - Broadcast public question events. - Broadcast
question closure and reveal events. - Broadcast leaderboard updates. -
Track connected participants through Presence.

**Persistent scheduler or worker** - Detect questions whose deadlines
have passed. - Invoke idempotent question finalization. - Ensure a
missed browser event does not leave a question permanently active.

------------------------------------------------------------------------

## 8. Application Modules

### 8.1 Authentication module

-   Admin login.
-   Supabase Auth integration.
-   Server-side role verification.
-   Protected admin routes.
-   Secure logout.
-   Session validation.

Participant access uses a separate token-based flow and does not require
a Supabase Auth account for every player.

### 8.2 Session management module

-   Create session.
-   Generate unique join code.
-   Configure participant limit.
-   Configure question count and duration.
-   Select questions.
-   Open and close registration.
-   Start, pause, resume and complete the game.
-   Recover session state.

### 8.3 Question bank module

The initial question bank contains:

-   50 Bible questions.
-   50 Christmas questions.

Each question contains:

-   Question text.
-   Option A.
-   Option B.
-   Option C.
-   Option D.
-   Correct option.
-   Category.
-   Optional explanation.
-   Active/inactive status.
-   Creation and update timestamps.

Question creation modes:

1.  Random selection: select 10 unique questions, defaulting to five
    from each category.
2.  Manual selection: administrator enters or selects all 10 questions.
3.  Hybrid selection: combine manually selected and randomly selected
    questions.

The selected questions must be saved to the session and locked when the
competition begins.

### 8.4 Participant module

-   Joining page.
-   Name validation.
-   Participant registration.
-   Secure participant token.
-   Waiting room.
-   Live question interface.
-   Answer submission.
-   Submission confirmation.
-   Answer reveal.
-   Leaderboard.
-   Final results.

### 8.5 Game engine module

-   State transition validation.
-   Question activation.
-   Common server deadline.
-   Simultaneous question broadcast.
-   Answer acceptance.
-   Duplicate answer rejection.
-   Deadline enforcement.
-   Question finalization.
-   Score calculation.
-   Leaderboard publication.

### 8.6 Results module

-   Final ranking.
-   Winner announcement.
-   Top-three podium.
-   Per-question performance.
-   Correct-answer totals.
-   Total points.
-   CSV export.

------------------------------------------------------------------------

## 9. Database Design

Use PostgreSQL with UUID primary keys, foreign keys, indexes,
constraints and Row Level Security.

### 9.1 Tables

  -----------------------------------------------------------------------
  Table                               Purpose
  ----------------------------------- -----------------------------------
  `admins`                            Maps authorized administrator
                                      profiles to Supabase Auth users

  `question_bank`                     Stores reusable Bible and Christmas
                                      questions

  `quiz_sessions`                     Stores each competition and its
                                      lifecycle

  `session_questions`                 Stores the 10 questions selected
                                      for a session and their order

  `participants`                      Stores participant names and secure
                                      token hashes

  `answers`                           Stores one accepted answer per
                                      participant per question

  `scores`                            Stores cumulative participant
                                      scores

  `game_events`                       Stores important session and admin
                                      events for audit and recovery
  -----------------------------------------------------------------------

### 9.2 Key fields

**admins** - `id` - `auth_user_id` - `email` - `created_at`

**question_bank** - `id` - `question_text` - `category` - `option_a` -
`option_b` - `option_c` - `option_d` - `correct_option` -
`explanation` - `active` - `created_at` - `updated_at`

**quiz_sessions** - `id` - `join_code` - `status` -
`participant_limit` - `total_questions` - `timer_seconds` -
`current_question` - `created_by` - `created_at` - `started_at` -
`completed_at`

**session_questions** - `id` - `session_id` - `question_id` -
`sequence_number` - `status` - `started_at` - `deadline_at` -
`closed_at` - `revealed_at`

**participants** - `id` - `session_id` - `display_name` - `token_hash` -
`joined_at` - `connection_status`

**answers** - `id` - `session_id` - `participant_id` -
`session_question_id` - `selected_option` - `is_correct` -
`received_at` - `elapsed_ms` - `submission_order` - `points`

**scores** - `session_id` - `participant_id` - `total_points` -
`correct_count` - `rank` - `updated_at`

**game_events** - `id` - `session_id` - `event_type` - `payload` -
`created_at`

### 9.3 Required constraints

-   A join code must be unique.
-   A display name must be unique within a session, case-insensitively.
-   A session can contain no more than its configured participant limit.
-   A session can contain exactly 10 selected questions for the initial
    competition.
-   A question cannot appear twice in the same session.
-   Each question has exactly four options and one correct option.
-   Each participant can submit at most one answer per question.
-   Submission options must be A, B, C or D.
-   Scores cannot be negative.
-   Only trusted server-side functions can create accepted answers or
    update scores.

### 9.4 Important database security rule

The public participant interface must never be allowed to query
`question_bank.correct_option` or other answer-key fields.

Use server-side functions or a restricted public question view that
returns only:

-   Question text.
-   Four options.
-   Question number.
-   Deadline.
-   Permitted public status.

Reveal the correct answer through a separate authorized operation only
after the question has closed.

------------------------------------------------------------------------

## 10. API Overview

All privileged operations must run on the server.

  --------------------------------------------------------------------------------------------
  Method                  Endpoint                                     Description
  ----------------------- -------------------------------------------- -----------------------
  POST                    `/api/admin/sessions`                        Create a quiz session

  GET                     `/api/admin/sessions`                        List admin sessions

  POST                    `/api/admin/questions`                       Create a question

  PATCH                   `/api/admin/questions/[id]`                  Update a question

  DELETE                  `/api/admin/questions/[id]`                  Deactivate or delete an
                                                                       eligible question

  POST                    `/api/admin/sessions/[id]/setup`             Select and save 10
                                                                       questions

  POST                    `/api/join/[code]`                           Register a participant

  GET                     `/api/game/[code]/state`                     Retrieve safe public
                                                                       game state

  POST                    `/api/admin/sessions/[id]/start`             Start competition

  POST                    `/api/admin/sessions/[id]/questions/next`    Start next question

  POST                    `/api/game/[code]/answers`                   Submit participant
                                                                       answer

  POST                    `/api/admin/sessions/[id]/questions/close`   Request question
                                                                       finalization

  GET                     `/api/game/[code]/leaderboard`               Retrieve current
                                                                       leaderboard

  POST                    `/api/admin/sessions/[id]/complete`          Complete competition

  GET                     `/api/game/[code]/results`                   Retrieve final results
  --------------------------------------------------------------------------------------------

### Answer submission request

``` json
{
  "sessionQuestionId": "session-question-uuid",
  "selectedOption": "B"
}
```

The participant identity must come from the validated participant
session token, not from a participant ID supplied by the browser.

### Answer submission response

``` json
{
  "success": true,
  "submitted": true,
  "message": "Answer recorded successfully"
}
```

Do not return the correct answer or other players' private answer data
while a question is active.

------------------------------------------------------------------------

## 11. Real-Time Events

Use Supabase Realtime Broadcast for game events and Presence for
connection status.

  -----------------------------------------------------------------------
  Event                   Direction               Purpose
  ----------------------- ----------------------- -----------------------
  `participant_joined`    Server → room           Update participant
                                                  count

  `game_started`          Server → room           Announce competition
                                                  start

  `question_started`      Server → room           Deliver public question
                                                  and deadline

  `answer_submitted`      Server → admin          Update accepted answer
                                                  count

  `question_closed`       Server → room           Announce question
                                                  closure

  `answer_revealed`       Server → room           Reveal correct answer

  `leaderboard_updated`   Server → room           Publish updated
                                                  rankings

  `game_paused`           Server → room           Announce pause

  `game_resumed`          Server → room           Announce resume

  `game_completed`        Server → room           Announce final results
  -----------------------------------------------------------------------

### Real-time design rules

-   Use private or appropriately authorized channels.
-   Do not broadcast correct answers before reveal.
-   Do not expose individual answer details to other participants.
-   Persist important state before broadcasting its event.
-   Treat Realtime events as notifications, not the database source of
    truth.
-   On reconnect, retrieve the latest state from the server.

------------------------------------------------------------------------

## 12. Suggested Project Structure

The following is the recommended structure for a Next.js App Router
project.

``` text
christmas-bible-quiz-arena/
│
├── public/
│   ├── images/
│   │   ├── christmas/
│   │   ├── backgrounds/
│   │   └── branding/
│   ├── icons/
│   └── favicon.ico
│
├── src/
│   │
│   ├── app/
│   │   │
│   │   ├── (public)/
│   │   │   ├── page.tsx
│   │   │   └── join/
│   │   │       └── [code]/
│   │   │           └── page.tsx
│   │   │
│   │   ├── (participant)/
│   │   │   ├── waiting/
│   │   │   │   └── [code]/
│   │   │   │       └── page.tsx
│   │   │   ├── play/
│   │   │   │   └── [code]/
│   │   │   │       └── page.tsx
│   │   │   ├── leaderboard/
│   │   │   │   └── [code]/
│   │   │   │       └── page.tsx
│   │   │   └── results/
│   │   │       └── [code]/
│   │   │           └── page.tsx
│   │   │
│   │   ├── admin/
│   │   │   ├── login/
│   │   │   │   └── page.tsx
│   │   │   ├── dashboard/
│   │   │   │   └── page.tsx
│   │   │   ├── questions/
│   │   │   │   ├── page.tsx
│   │   │   │   ├── new/
│   │   │   │   │   └── page.tsx
│   │   │   │   └── [id]/
│   │   │   │       └── page.tsx
│   │   │   ├── participants/
│   │   │   │   └── page.tsx
│   │   │   ├── quiz/
│   │   │   │   ├── setup/
│   │   │   │   │   └── page.tsx
│   │   │   │   └── live/
│   │   │   │       └── [sessionId]/
│   │   │   │           └── page.tsx
│   │   │   └── results/
│   │   │       └── [sessionId]/
│   │   │           └── page.tsx
│   │   │
│   │   ├── api/
│   │   │   ├── admin/
│   │   │   │   ├── sessions/
│   │   │   │   ├── questions/
│   │   │   │   └── participants/
│   │   │   ├── join/
│   │   │   └── game/
│   │   │       └── [code]/
│   │   │           ├── state/
│   │   │           ├── answers/
│   │   │           ├── leaderboard/
│   │   │           └── results/
│   │   │
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── globals.css
│   │   └── not-found.tsx
│   │
│   ├── components/
│   │   ├── ui/
│   │   │
│   │   ├── admin/
│   │   │   ├── AdminSidebar.tsx
│   │   │   ├── AdminHeader.tsx
│   │   │   ├── DashboardStats.tsx
│   │   │   ├── SessionCreator.tsx
│   │   │   ├── QuestionBankTable.tsx
│   │   │   ├── QuestionEditor.tsx
│   │   │   ├── QuestionPreview.tsx
│   │   │   ├── ParticipantTable.tsx
│   │   │   └── QRCodeDisplay.tsx
│   │   │
│   │   ├── participant/
│   │   │   ├── JoinForm.tsx
│   │   │   ├── WaitingRoom.tsx
│   │   │   ├── ParticipantHeader.tsx
│   │   │   ├── QuestionCard.tsx
│   │   │   ├── AnswerOption.tsx
│   │   │   ├── CountdownTimer.tsx
│   │   │   └── SubmissionStatus.tsx
│   │   │
│   │   ├── leaderboard/
│   │   │   ├── LeaderboardPodium.tsx
│   │   │   ├── LeaderboardTable.tsx
│   │   │   └── RankChange.tsx
│   │   │
│   │   └── results/
│   │       ├── WinnerAnnouncement.tsx
│   │       ├── WinnerCelebration.tsx
│   │       └── ResultsExport.tsx
│   │
│   ├── hooks/
│   │   ├── useGameSession.ts
│   │   ├── useParticipant.ts
│   │   ├── useQuestion.ts
│   │   ├── useCountdown.ts
│   │   ├── useLeaderboard.ts
│   │   └── useRealtime.ts
│   │
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── client.ts
│   │   │   ├── server.ts
│   │   │   └── admin.ts
│   │   │
│   │   ├── auth/
│   │   │   ├── admin-auth.ts
│   │   │   └── participant-auth.ts
│   │   │
│   │   ├── game/
│   │   │   ├── session-service.ts
│   │   │   ├── question-service.ts
│   │   │   ├── answer-service.ts
│   │   │   ├── finalization-service.ts
│   │   │   └── game-state.ts
│   │   │
│   │   ├── scoring/
│   │   │   ├── scoring-engine.ts
│   │   │   └── leaderboard-service.ts
│   │   │
│   │   ├── realtime/
│   │   │   ├── channels.ts
│   │   │   └── events.ts
│   │   │
│   │   ├── validation/
│   │   │   ├── question-schema.ts
│   │   │   ├── session-schema.ts
│   │   │   └── answer-schema.ts
│   │   │
│   │   └── utils/
│   │       ├── qr-code.ts
│   │       ├── tokens.ts
│   │       └── csv-export.ts
│   │
│   ├── types/
│   │   ├── database.types.ts
│   │   ├── game.types.ts
│   │   ├── question.types.ts
│   │   └── participant.types.ts
│   │
│   └── config/
│       ├── game.config.ts
│       └── site.config.ts
│
├── supabase/
│   ├── migrations/
│   │   ├── 001_create_admins.sql
│   │   ├── 002_create_question_bank.sql
│   │   ├── 003_create_quiz_sessions.sql
│   │   ├── 004_create_participants.sql
│   │   ├── 005_create_answers.sql
│   │   ├── 006_create_scores.sql
│   │   ├── 007_create_game_events.sql
│   │   ├── 008_create_game_functions.sql
│   │   └── 009_enable_rls.sql
│   │
│   ├── functions/
│   │   └── finalize-question/
│   │
│   └── seed.sql
│
├── tests/
│   ├── unit/
│   │   ├── scoring.test.ts
│   │   └── validation.test.ts
│   ├── integration/
│   │   ├── answer-submission.test.ts
│   │   └── session-flow.test.ts
│   └── load/
│       └── concurrent-players.test.ts
│
├── .env.example
├── .gitignore
├── components.json
├── eslint.config.mjs
├── next.config.ts
├── package.json
├── postcss.config.mjs
├── tailwind.config.ts
├── tsconfig.json
└── README.md
```

This is a suggested logical structure. Route Handler folders should
contain their corresponding `route.ts` files, and the actual
implementation can consolidate small modules where appropriate.

------------------------------------------------------------------------

## 13. Security and Fairness

Security must be implemented before the live event.

### Administrator security

-   Authenticate using Supabase Auth.
-   Maintain an explicit administrator allowlist or role mapping.
-   Check authorization inside every protected server endpoint.
-   Protect session creation and game controls.
-   Log important administrative actions.

### Participant security

-   Generate cryptographically secure participant tokens.
-   Store token hashes in PostgreSQL.
-   Use HTTP-only, Secure and appropriate SameSite cookies.
-   Bind each token to a participant and session.
-   Prevent unauthorized session reuse.
-   Validate all submitted options on the server.

### Game integrity

-   Do not trust browser timestamps.
-   Do not trust frontend scores.
-   Do not accept participant IDs as proof of identity.
-   Do not expose correct options while questions are active.
-   Reject late and duplicate submissions.
-   Use atomic answer insertion and scoring.
-   Enforce question deadlines in the database.
-   Rate-limit joining and answer endpoints.

### Database security

-   Enable Row Level Security.
-   Keep service-role credentials on the server only.
-   Restrict public views to safe question fields.
-   Prevent direct participant writes to answer and score tables.
-   Restrict admin data to authorized accounts.

------------------------------------------------------------------------

## 14. Reliability and Edge Cases

  -----------------------------------------------------------------------
  Scenario                            Required behaviour
  ----------------------------------- -----------------------------------
  Participant refreshes               Restore participant session and
                                      game state

  Participant disconnects             Keep their stored score

  Participant reconnects              Retrieve current question or
                                      leaderboard

  Answer already submitted            Restore submission confirmation

  Participant submits twice           Reject duplicate

  Participant submits late            Reject based on database deadline

  Realtime event is missed            Recover through state API

  Admin refreshes                     Restore current session and
                                      controls

  Admin pauses game                   Preserve remaining time

  Admin resumes game                  Set a new synchronized deadline

  Scheduler runs twice                Idempotent finalization prevents
                                      duplicate points

  Two answers arrive nearly           Use atomic ordering and
  simultaneously                      deterministic tie-break

  Participant joins after game starts Reject registration by default

  Session reaches capacity            Reject additional participants

  Database temporarily unavailable    Do not falsely acknowledge an
                                      answer
  -----------------------------------------------------------------------

The platform should never display an answer as successfully submitted
until the backend has confirmed it.

------------------------------------------------------------------------

## 15. UI and Design Direction

### Visual identity

Use a festive but professional Christmas theme.

  Color           Hex
  --------------- -----------
  Forest Green    `#143C30`
  Christmas Red   `#A62932`
  Gold            `#D8B96A`
  Ivory           `#F8F5EA`
  White           `#FFFFFF`

### Design principles

-   Responsive mobile-first layout.
-   Large answer buttons.
-   Clear question numbering.
-   Highly visible countdown.
-   Subtle snowflake and Christmas decorations.
-   Readable typography.
-   Smooth but lightweight animations.
-   Accessible contrast and focus states.
-   Clear submitted, correct and incorrect states.

### Required screens

**Admin** - Login. - Dashboard. - Question bank. - Question creation and
editing. - Participant management. - Quiz setup. - Live game control. -
Final results.

**Participant** - Join. - Waiting room. - Active question. - Answer
submitted. - Answer reveal. - Leaderboard. - Final results.

------------------------------------------------------------------------

## 16. Environment Configuration

Create `.env.example`:

``` env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

```

Use the current Supabase publishable key if the project is configured
for the newer key format; keep the browser-safe key separate from the
service-role or secret key.

Never commit real credentials to Git.

The service-role key must only be imported by server-only modules.

------------------------------------------------------------------------

## 17. Development Phases

### Phase 1 -- Foundation

-   Initialize Next.js and TypeScript.
-   Install dependencies.
-   Configure Tailwind and UI components.
-   Create Supabase project.
-   Configure database migrations.
-   Implement admin authentication.
-   Create initial dashboard.

**Deliverable:** Working application foundation and protected admin
login.

### Phase 2 -- Question Bank

-   Create question schema.
-   Implement question CRUD.
-   Add category management.
-   Add question preview.
-   Implement random selection.
-   Implement manual selection.
-   Implement hybrid selection.

**Deliverable:** Functional question management and quiz setup.

### Phase 3 -- Joining and Waiting Room

-   Generate join codes.
-   Generate QR codes.
-   Implement participant registration.
-   Validate display names.
-   Enforce participant capacity.
-   Create waiting room.
-   Implement participant reconnection.

**Deliverable:** Participants can join and wait for the game.

### Phase 4 -- Real-Time Game Engine

-   Implement server-side game state.
-   Implement synchronized question delivery.
-   Implement common deadlines.
-   Implement 15-second countdown display.
-   Implement answer submission.
-   Implement duplicate protection.
-   Implement deadline enforcement.
-   Implement atomic scoring.

**Deliverable:** A working multiplayer quiz.

### Phase 5 -- Leaderboard and Results

-   Implement answer reveal.
-   Implement per-question ranking.
-   Implement cumulative leaderboard.
-   Implement rank movement.
-   Implement final winner announcement.
-   Implement CSV export.

**Deliverable:** Complete competition experience.

### Phase 6 -- Security, Testing and Deployment

-   Configure RLS.
-   Review authorization.
-   Test race conditions.
-   Test reconnection.
-   Test question finalization.
-   Run load tests.
-   Deploy to Vercel.
-   Conduct a full rehearsal.

**Deliverable:** Production-ready competition platform.

------------------------------------------------------------------------

## 18. Testing and Acceptance Criteria

The application is ready for the event only when all critical tests
pass.

### Functional tests

-   [ ] Admin can log in.
-   [ ] Admin can create a quiz session.
-   [ ] Admin can manage 100 or more questions.
-   [ ] Random selection returns 10 unique questions.
-   [ ] Manual question creation works.
-   [ ] Hybrid question selection works.
-   [ ] QR code and joining URL work.
-   [ ] 50 participants can join.
-   [ ] Duplicate names are rejected.
-   [ ] All participants receive the same question.
-   [ ] Questions display four options.
-   [ ] The answer window lasts 15 seconds.
-   [ ] One answer per participant is enforced.
-   [ ] Late answers are rejected.
-   [ ] Correct answers are hidden before reveal.
-   [ ] Rank-based scoring is correct.
-   [ ] Leaderboard updates after every question.
-   [ ] Refreshing does not erase scores.
-   [ ] Disconnected participants can reconnect.
-   [ ] Final winner is calculated correctly.
-   [ ] Results can be exported.

### Performance tests

Test with: - 50 concurrent participants as the normal target. - 100--150
simulated participants as a stress-test target.

Measure: - Question broadcast latency. - Answer endpoint latency. -
Database transaction time. - Realtime delivery delay. - Reconnection
success. - Leaderboard update delay.

Suggested performance target: server-side answer submission below 300 ms
at the 95th percentile in a healthy, suitably located deployment. This
is a test target, not a guarantee of equal internet conditions.

### Critical correctness tests

-   Two submissions arriving very close together.
-   Duplicate answer requests.
-   Answer submission just before the deadline.
-   Answer submission after the deadline.
-   Scheduler retry after question closure.
-   Admin refresh during an active question.
-   Participant refresh after submission.
-   Correct answer never appearing in active-question responses.

------------------------------------------------------------------------

## 19. Deployment

### Supabase setup

1.  Create a Supabase project.
2.  Configure the PostgreSQL database.
3.  Apply database migrations.
4.  Enable Row Level Security.
5.  Configure Realtime.
6.  Create the administrator account.
7.  Add the administrator role mapping.
8.  Load initial question-bank data.
9.  Configure a persistent question-finalization scheduler or worker.

### Vercel setup

1.  Push the project to GitHub.
2.  Import the repository into Vercel.
3.  Configure environment variables.
4.  Set the production application URL.
5.  Deploy.
6.  Verify admin login.
7.  Verify participant joining.
8.  Verify Realtime delivery.
9.  Run a complete competition rehearsal.

### Pre-event checklist

-   [ ] Verify the joining link.
-   [ ] Test QR code on Android and iOS.
-   [ ] Verify all 10 questions.
-   [ ] Verify correct answer keys.
-   [ ] Test 15-second deadlines.
-   [ ] Test leaderboard calculations.
-   [ ] Test admin controls.
-   [ ] Test participant reconnection.
-   [ ] Test final winner announcement.
-   [ ] Confirm database backups and monitoring.
-   [ ] Keep a backup joining link available.

------------------------------------------------------------------------

## 20. Future Enhancements

The initial version should focus on reliable gameplay. These features
can be added later:

-   Multiple administrators.
-   Multiple simultaneous quiz rooms.
-   Custom competition branding.
-   Audio countdown and sound effects.
-   More question categories.
-   CSV question-bank import.
-   Multiple languages.
-   Certificates for winners.
-   Printable result sheets.
-   Historical competition analytics.
-   Team-based competitions.
-   Additional scoring modes.
-   Configurable participant limits.
-   Scheduled quiz events.
-   PWA installation support.

------------------------------------------------------------------------

## Project Summary

**Christmas Bible Quiz Arena** is a real-time browser-based quiz
platform with one administrator and up to 50 participants.

Its core capabilities are:

-   100-question Bible and Christmas question bank.
-   Random, manual and hybrid question selection.
-   10-question competitions.
-   Four-option MCQs.
-   Simultaneous question delivery.
-   15-second server-enforced answer window.
-   Millisecond-precision server-receipt ordering.
-   Rank-based scoring.
-   Leaderboard after every question.
-   Correct answer reveal after question closure.
-   Final winner announcement.
-   Secure, persistent and reconnectable sessions.

**Recommended stack:** Next.js + TypeScript + Supabase PostgreSQL +
Supabase Realtime + Vercel.

**Primary engineering priority:** Reliable server-authoritative answer
acceptance and scoring. The frontend should never be trusted to
determine who answered first or how many points a participant receives.

------------------------------------------------------------------------

*Christmas Bible Quiz Arena -- A festive competition of knowledge, speed
and celebration. 🎄🏆*
