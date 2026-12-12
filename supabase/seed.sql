-- =============================================================================
-- AIME Platform — seed.sql
-- Reference/configuration data ONLY: task categories, starter tasks, games,
-- achievements, the Genesis season (planned, no dates claimed) and settings
-- defaults. There are deliberately NO users, NO revenue, NO statistics and
-- NO redeem codes here — those must only ever come from real activity.
--
-- Safe to re-run: every insert is ON CONFLICT DO NOTHING, so re-seeding
-- never overwrites admin edits or tuned settings.
-- Apply AFTER migrations 0001-0003 (see supabase/README.md).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Settings defaults
-- allocation_bps: 50% community reserve / 25% business / 15% operations /
-- 10% security. record_settled_revenue() snapshots the bps in force at
-- settlement, so editing this later never rewrites past allocations.
-- -----------------------------------------------------------------------------
insert into public.settings (key, value, description) values
  ('allocation_bps',
   '{"community": 5000, "business": 2500, "operations": 1500, "security": 1000}'::jsonb,
   'Split of settled revenue in basis points; must sum to 10000.'),
  ('checkin_rewards',
   '{"base_points": 10, "streak_bonus_per_day": 2, "max_streak_bonus": 20}'::jsonb,
   'Daily check-in points: base + streak bonus (capped).'),
  ('referral_rewards',
   '{"referrer_points": 100, "referee_points": 50}'::jsonb,
   'Points paid when a referral qualifies (not on signup).'),
  ('platform',
   '{"points_name": "AIME Points", "token_symbol": "AIME", "airdrop_enabled": false}'::jsonb,
   'Display/config flags. airdrop_enabled stays false until a real, funded snapshot exists.')
on conflict (key) do nothing;

-- -----------------------------------------------------------------------------
-- Genesis season: planned, undated. An admin sets real dates and flips it
-- to 'active' when the season actually starts — nothing here claims a
-- launch date.
-- -----------------------------------------------------------------------------
insert into public.seasons (slug, name, description, status, starts_at, ends_at)
values (
  'genesis',
  'Genesis Season',
  'The first AIME earning season. Points earned while this season is active are tagged with it.',
  'planned', null, null
)
on conflict (slug) do nothing;

-- -----------------------------------------------------------------------------
-- Task categories
-- -----------------------------------------------------------------------------
insert into public.task_categories (slug, name, description, icon, sort_order) values
  ('learning',  'Learning',  'Short lessons and knowledge checks',        'book',     1),
  ('quizzes',   'Quizzes',   'Quick questions, instant points',           'quiz',     2),
  ('surveys',   'Surveys',   'Share your opinion',                        'survey',   3),
  ('community', 'Community', 'Take part in the AIME community',           'people',   4),
  ('referrals', 'Referrals', 'Invite friends who actually participate',   'invite',   5),
  ('engagement','Engagement','Everyday actions in the app',               'spark',    6)
on conflict (slug) do nothing;

-- -----------------------------------------------------------------------------
-- Starter tasks (~12). Daily check-in is intentionally NOT a task — it is
-- handled by claim_daily_checkin() / the checkins table.
-- frequency: once | daily | weekly | seasonal (server derives period_key).
-- -----------------------------------------------------------------------------
insert into public.tasks
  (category_id, slug, title, description, task_type, points_reward,
   verification_mode, frequency, requires_proof, sort_order)
select c.id, t.slug, t.title, t.description, t.task_type::public.task_type,
       t.points_reward, t.verification_mode, t.frequency, t.requires_proof, t.sort_order
from (values
  ('learning',  'lesson-what-is-aime',        'What is AIME?',
   'Read the 2-minute intro to AIME Points, seasons and the reward reserve.',
   'lesson', 20, 'auto', 'once', false, 1),
  ('learning',  'lesson-points-and-seasons',  'Points, seasons and snapshots',
   'Learn how points are recorded in the ledger and how seasons work.',
   'lesson', 20, 'auto', 'once', false, 2),
  ('learning',  'lesson-wallet-safety',       'Wallet safety basics',
   'How to link a Solana wallet safely and never share a seed phrase.',
   'lesson', 30, 'auto', 'once', false, 3),
  ('quizzes',   'quiz-daily-trivia',          'Daily trivia',
   'Answer today''s 5-question trivia set.',
   'quiz', 15, 'auto', 'daily', false, 4),
  ('quizzes',   'quiz-crypto-basics',         'Crypto basics quiz',
   '10 questions on wallets, tokens and staying safe.',
   'quiz', 25, 'auto', 'weekly', false, 5),
  ('surveys',   'survey-app-feedback',        'Tell us what to build next',
   'A short survey on which features you want in AIME.',
   'survey', 30, 'auto', 'once', false, 6),
  ('surveys',   'survey-weekly-pulse',        'Weekly pulse survey',
   'Three quick questions about your week in the app.',
   'survey', 10, 'auto', 'weekly', false, 7),
  ('community', 'community-join-channel',     'Join the AIME channel',
   'Join the official Telegram channel and submit proof for review.',
   'community', 25, 'manual', 'once', true, 8),
  ('community', 'community-first-post',       'Introduce yourself',
   'Post an introduction in the community and submit proof for review.',
   'community', 20, 'manual', 'once', true, 9),
  ('community', 'community-help-a-member',    'Help another member',
   'Answer a question in the community this week; proof is reviewed.',
   'community', 15, 'manual', 'weekly', true, 10),
  ('referrals', 'referral-invite-friend',     'Invite a friend who participates',
   'Earn when an invited friend completes their first qualifying activity.',
   'referral', 100, 'auto', 'seasonal', false, 11),
  ('engagement','engagement-complete-profile','Complete your profile',
   'Set your username and language so your account is ready.',
   'custom', 10, 'auto', 'once', false, 12)
) as t(category_slug, slug, title, description, task_type, points_reward,
       verification_mode, frequency, requires_proof, sort_order)
join public.task_categories c on c.slug = t.category_slug
on conflict (slug) do nothing;

-- Tasks are seeded as 'draft' by default; flip the starter set live.
-- (Only touches rows still in draft, so re-seeding never reactivates a
-- task an admin deliberately paused/archived after it went live once...
-- note: a task returned to draft by an admin would be reactivated here,
-- so prefer 'paused'/'archived' for takedowns.)
update public.tasks set status = 'active'
where status = 'draft'
  and slug in (
    'lesson-what-is-aime', 'lesson-points-and-seasons', 'lesson-wallet-safety',
    'quiz-daily-trivia', 'quiz-crypto-basics', 'survey-app-feedback',
    'survey-weekly-pulse', 'community-join-channel', 'community-first-post',
    'community-help-a-member', 'referral-invite-friend',
    'engagement-complete-profile'
  );

-- -----------------------------------------------------------------------------
-- Games (15). id is the stable slug the client uses. max_points is the hard
-- server-side cap per session; durations bound a plausible play time.
-- -----------------------------------------------------------------------------
insert into public.games
  (id, name, description, category, max_points, min_duration_seconds,
   max_duration_seconds, cooldown_seconds, daily_cap, sort_order)
values
  ('memory-match',    'Memory Match',    'Flip cards and find every matching pair.',        'memory',   50, 15, 300, 30, 10, 1),
  ('reaction-rush',   'Reaction Rush',   'Tap as fast as you can when the signal appears.', 'reflex',   40, 10, 180, 30, 10, 2),
  ('trivia-blitz',    'Trivia Blitz',    'Answer as many questions as you can in time.',    'quiz',     60, 20, 300, 60, 10, 3),
  ('number-sequence', 'Number Sequence', 'Spot the pattern and complete the sequence.',     'logic',    50, 15, 300, 30, 10, 4),
  ('word-scramble',   'Word Scramble',   'Unscramble the letters to form the word.',        'word',     50, 15, 300, 30, 10, 5),
  ('color-clash',     'Color Clash',     'Match the colour, not the word.',                 'reflex',   40, 10, 180, 30, 10, 6),
  ('tap-targets',     'Tap Targets',     'Hit every target before time runs out.',          'reflex',   40, 10, 180, 30, 10, 7),
  ('math-sprint',     'Math Sprint',     'Solve quick sums against the clock.',             'math',     60, 20, 300, 30, 10, 8),
  ('pattern-memory',  'Pattern Memory',  'Remember and repeat the growing pattern.',        'memory',   50, 15, 300, 30, 10, 9),
  ('odd-one-out',     'Odd One Out',     'Find the one that does not belong.',              'logic',    40, 10, 240, 30, 10, 10),
  ('speed-sort',      'Speed Sort',      'Sort the items into the right bins, fast.',       'reflex',   50, 15, 240, 30, 10, 11),
  ('emoji-match',     'Emoji Match',     'Match emoji pairs before the timer ends.',        'memory',   40, 10, 240, 30, 10, 12),
  ('logic-grid',      'Logic Grid',      'Use the clues to fill the grid correctly.',       'logic',    60, 30, 600, 60, 10, 13),
  ('typing-rush',     'Typing Rush',     'Type the words accurately at speed.',             'word',     50, 15, 240, 30, 10, 14),
  ('maze-runner',     'Maze Runner',     'Guide your runner through the maze to the exit.', 'puzzle',   60, 20, 600, 60, 10, 15)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- Achievements. criteria is machine-readable config for the server's
-- unlock checks; points_reward is paid via credit_points on unlock.
-- -----------------------------------------------------------------------------
insert into public.achievements
  (slug, name, description, icon, points_reward, criteria, sort_order)
values
  ('first-checkin',     'First Step',       'Complete your first daily check-in.',        'flag',    10, '{"checkins": 1}'::jsonb, 1),
  ('streak-7',          'Week Warrior',     'Reach a 7-day check-in streak.',             'flame',   50, '{"checkin_streak": 7}'::jsonb, 2),
  ('streak-30',         'Monthly Master',   'Reach a 30-day check-in streak.',            'crown',  200, '{"checkin_streak": 30}'::jsonb, 3),
  ('first-task',        'Task Starter',     'Complete your first task.',                  'check',   10, '{"tasks_completed": 1}'::jsonb, 4),
  ('tasks-25',          'Task Pro',         'Complete 25 tasks.',                         'target', 100, '{"tasks_completed": 25}'::jsonb, 5),
  ('first-game',        'Player One',       'Finish your first game session.',            'gamepad', 10, '{"games_played": 1}'::jsonb, 6),
  ('games-50',          'Arcade Regular',   'Finish 50 game sessions.',                   'trophy', 100, '{"games_played": 50}'::jsonb, 7),
  ('first-referral',    'Connector',        'Have your first referral qualify.',          'people',  50, '{"qualified_referrals": 1}'::jsonb, 8),
  ('referrals-10',      'Community Builder','Have 10 referrals qualify.',                 'globe',  250, '{"qualified_referrals": 10}'::jsonb, 9),
  ('wallet-linked',     'Wallet Ready',     'Link and verify a Solana wallet.',           'wallet',  25, '{"wallet_verified": true}'::jsonb, 10),
  ('points-1000',       'First Thousand',   'Reach 1,000 verified AIME Points.',          'star',    50, '{"points_balance": 1000}'::jsonb, 11),
  ('points-10000',      'Ten Thousand Club','Reach 10,000 verified AIME Points.',         'gem',    250, '{"points_balance": 10000}'::jsonb, 12)
on conflict (slug) do nothing;

-- Ad providers + rewarded placements: created INACTIVE. Admin activates a
-- provider only after real credentials are configured in env; until then
-- postbacks are rejected and no ad reward can be credited.
insert into public.ad_providers (slug, name, is_active) values
  ('monetag', 'Monetag', false),
  ('adsgram', 'AdsGram', false),
  ('direct_sponsor', 'Direct sponsor', false),
  ('offerwall', 'Offerwall', false)
on conflict (slug) do nothing;

insert into public.ad_placements (provider_id, slug, name, format, points_reward, cooldown_seconds, daily_cap, is_active)
select p.id, p.slug || '-rewarded', p.name || ' rewarded', 'rewarded', 15, 60, 30, false
from public.ad_providers p
on conflict (slug) do nothing;
