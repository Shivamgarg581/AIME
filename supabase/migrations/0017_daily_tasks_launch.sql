-- Launch-day daily tasks: real questions for quizzes, activity-verified dailies.
-- Anti-duplicate: task_completions unique (user_id, task_id, period_key);
-- daily period_key = UTC date in /api/tasks. Expiry via ends_at (90 days).
update public.tasks set config = config || '{
  "estimatedMinutes": 2,
  "questions": [
    {"q": "AIME Points are…", "options": ["Cryptocurrency", "In-app points, separate from the $AIME token", "Guaranteed money"], "options_note": ""},
    {"q": "How are AIME rewards funded?", "options": ["Guaranteed by the team", "Only from real settled revenue", "By printing tokens"], "options_note": ""},
    {"q": "What should you never share?", "options": ["Your referral link", "Your wallet recovery phrase", "The official channel link"], "options_note": ""}
  ],
  "answers": [1, 1, 1]
}'::jsonb, starts_at = coalesce(starts_at, now()), ends_at = now() + interval '90 days'
where slug = 'quiz-daily-trivia';

update public.tasks set config = config || '{
  "estimatedMinutes": 3,
  "questions": [
    {"q": "AIME token is on which blockchain?", "options": ["Ethereum", "Solana", "Bitcoin"], "options_note": ""},
    {"q": "Total AIME supply is…", "options": ["1 million", "100 million", "1 billion"], "options_note": ""},
    {"q": "Is AIME tradable today?", "options": ["Yes, everywhere", "No liquidity pool yet", "Only on Coinbase"], "options_note": ""}
  ],
  "answers": [1, 2, 1]
}'::jsonb
where slug = 'quiz-crypto-basics';

insert into public.tasks (slug, title, description, task_type, points_reward, verification_mode, frequency, requires_proof, config, status, starts_at, ends_at, sort_order)
values
  ('daily-play-game', 'Play any game today', 'Finish any one game in the Play section, then claim. Verified from your game session.', 'custom', 15, 'auto', 'daily', false,
   '{"requiresGameToday": true, "estimatedMinutes": 3, "steps": ["Open Play", "Finish any game", "Come back and claim"]}'::jsonb,
   'active', now(), now() + interval '90 days', 5),
  ('daily-checkin-bonus', 'Daily check-in bonus', 'Complete today''s check-in, then claim this bonus. Verified from your check-in record.', 'custom', 5, 'auto', 'daily', false,
   '{"requiresCheckinToday": true, "estimatedMinutes": 1, "steps": ["Tap Daily Check-in on Home", "Come back and claim"]}'::jsonb,
   'active', now(), now() + interval '90 days', 4)
on conflict (slug) do update set
  title = excluded.title, description = excluded.description,
  points_reward = excluded.points_reward, config = excluded.config,
  status = 'active', ends_at = excluded.ends_at, updated_at = now();
