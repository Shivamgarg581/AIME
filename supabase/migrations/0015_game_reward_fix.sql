-- Fix game rewards (audit 2026-12-13):
--  * Old RPC awarded least(score, max_points): any score >= max_points
--    (e.g. 50 of 1000) earned FULL points. Now proportional to max_score,
--    matching src/lib/games.ts pointsForScore.
--  * Client-reported duration was trusted. Now server wall-clock elapsed
--    since session issue must also be >= min_duration, and claimed
--    duration cannot exceed elapsed + grace.
--  * Daily cap was 10 rewarded sessions (up to ~500 pts/day/game); now a
--    daily POINTS cap per game from the catalog.
--  * Score above max_score is invalid (burns session, 0 points).
-- NOT YET APPLIED to production when written; apply via Supabase SQL.

alter table public.games add column if not exists max_score bigint;
alter table public.games add column if not exists daily_points_cap bigint;

update public.games set max_score=1000, max_points=40, daily_points_cap=120, min_duration_seconds=8 where id='memory-match';
update public.games set max_score=500, max_points=25, daily_points_cap=75, min_duration_seconds=3 where id='reaction-rush';
update public.games set max_score=1000, max_points=50, daily_points_cap=150, min_duration_seconds=15 where id='trivia-blitz';
update public.games set max_score=800, max_points=40, daily_points_cap=120, min_duration_seconds=10 where id='number-sequence';
update public.games set max_score=800, max_points=40, daily_points_cap=120, min_duration_seconds=12 where id='word-scramble';
update public.games set max_score=600, max_points=30, daily_points_cap=90, min_duration_seconds=8 where id='color-clash';
update public.games set max_score=600, max_points=30, daily_points_cap=90, min_duration_seconds=10 where id='tap-targets';
update public.games set max_score=1000, max_points=50, daily_points_cap=150, min_duration_seconds=12 where id='math-sprint';
update public.games set max_score=900, max_points=45, daily_points_cap=135, min_duration_seconds=10 where id='pattern-memory';
update public.games set max_score=700, max_points=35, daily_points_cap=105, min_duration_seconds=8 where id='odd-one-out';
update public.games set max_score=800, max_points=40, daily_points_cap=120, min_duration_seconds=12 where id='speed-sort';
update public.games set max_score=1000, max_points=40, daily_points_cap=120, min_duration_seconds=8 where id='emoji-match';
update public.games set max_score=1000, max_points=50, daily_points_cap=150, min_duration_seconds=20 where id='logic-grid';
update public.games set max_score=1000, max_points=45, daily_points_cap=135, min_duration_seconds=15 where id='typing-rush';
update public.games set max_score=900, max_points=45, daily_points_cap=135, min_duration_seconds=10 where id='maze-runner';
-- Any game not in the catalog: keep old behaviour bounds, never null-crash.
update public.games set max_score = coalesce(max_score, max_points),
  daily_points_cap = coalesce(daily_points_cap, daily_cap * max_points)
  where max_score is null or daily_points_cap is null;

create or replace function public.submit_game_score(
  p_session_id       uuid,
  p_user_id          uuid,
  p_score            bigint,
  p_duration_seconds integer
)
returns public.game_scores
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.game_sessions%rowtype;
  v_game    public.games%rowtype;
  v_score   public.game_scores%rowtype;
  v_points  bigint := 0;
  v_valid   boolean := true;
  v_reason  text;
  v_entry   public.points_ledger%rowtype;
  v_elapsed numeric;
  v_today   bigint;
begin
  if p_score is null or p_score < 0 then
    raise exception 'submit_game_score: score must be non-negative';
  end if;
  perform 1 from public.users where id = p_user_id for update;
  if not found then
    raise exception 'submit_game_score: user % not found', p_user_id;
  end if;
  select * into v_session from public.game_sessions where id = p_session_id for update;
  if not found or v_session.user_id <> p_user_id then
    raise exception 'submit_game_score: session not found for this user';
  end if;
  if v_session.status <> 'issued' then
    raise exception 'submit_game_score: session already %', v_session.status;
  end if;
  select * into v_game from public.games where id = v_session.game_id;
  v_elapsed := extract(epoch from (now() - v_session.created_at));

  if now() > v_session.expires_at then
    v_valid := false; v_reason := 'session_expired';
  elsif v_game.max_score is not null and p_score > v_game.max_score then
    v_valid := false; v_reason := 'score_above_max';
  elsif p_duration_seconds is null
        or p_duration_seconds < v_game.min_duration_seconds
        or p_duration_seconds > v_game.max_duration_seconds + 30
        or v_elapsed < v_game.min_duration_seconds
        or p_duration_seconds > v_elapsed + 30 then
    v_valid := false; v_reason := 'implausible_duration';
  end if;

  if v_valid then
    -- Proportional: floor(score / max_score * max_points), capped.
    v_points := least(v_game.max_points,
      floor(least(p_score, coalesce(v_game.max_score, p_score))::numeric
            / greatest(coalesce(v_game.max_score, p_score), 1)
            * v_game.max_points)::bigint);
    if v_game.daily_points_cap is not null and v_points > 0 then
      select coalesce(sum(points_awarded), 0) into v_today
      from public.game_scores
      where user_id = p_user_id and game_id = v_game.id
        and is_valid and created_at >= date_trunc('day', now());
      if v_today >= v_game.daily_points_cap then
        v_points := 0; v_reason := 'daily_cap_reached';
      elsif v_today + v_points > v_game.daily_points_cap then
        v_points := v_game.daily_points_cap - v_today;
        v_reason := 'daily_cap_partial';
      end if;
    end if;
  end if;

  insert into public.game_scores (
    session_id, user_id, game_id, score, points_awarded,
    duration_seconds, is_valid, invalid_reason
  ) values (
    p_session_id, p_user_id, v_session.game_id, p_score, v_points,
    p_duration_seconds, v_valid, v_reason
  ) returning * into v_score;

  update public.game_sessions
  set status = case when v_reason = 'session_expired'
                    then 'expired'::public.game_session_status
                    else 'submitted'::public.game_session_status end,
      submitted_at = now()
  where id = p_session_id;

  if v_points > 0 then
    v_entry := public.credit_points(
      p_user_id, v_points, 'Game reward: ' || v_game.name, 'game',
      p_session_id::text, 'game:' || p_session_id::text, 'verified', null,
      jsonb_build_object('game_id', v_game.id, 'score', p_score));
    update public.game_scores set ledger_entry_id = v_entry.id where id = v_score.id
    returning * into v_score;
  end if;
  return v_score;
end;
$$;

revoke all on function public.submit_game_score(uuid, uuid, bigint, integer)
  from public, anon, authenticated;
grant execute on function public.submit_game_score(uuid, uuid, bigint, integer)
  to service_role;
