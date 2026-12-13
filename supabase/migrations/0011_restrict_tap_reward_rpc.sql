-- Applied in production by independent engineer (restrict_tap_reward_rpc); synced to repo.
revoke execute on function public.submit_taps(uuid, integer, text) from public, anon, authenticated;
grant execute on function public.submit_taps(uuid, integer, text) to service_role;
