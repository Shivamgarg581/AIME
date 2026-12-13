revoke execute on function public.audit_trigger() from public, anon, authenticated;
revoke execute on function public.current_app_user_id() from public, anon, authenticated;
revoke execute on function public.is_admin() from public, anon, authenticated;
revoke execute on function public.enforce_points_ledger_append_only() from public, anon, authenticated;
revoke execute on function public.forbid_row_mutation() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;
grant execute on function public.audit_trigger() to service_role;
grant execute on function public.current_app_user_id() to service_role;
grant execute on function public.is_admin() to service_role;
