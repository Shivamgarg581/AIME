-- Season 1 points campaign was publicly announced 13 Dec 2026 and points
-- are being earned; reflect that honestly. No end/snapshot date is set.
update public.seasons
set status = 'active',
    starts_at = coalesce(starts_at, '2026-12-13T00:00:00+05:30'::timestamptz),
    name = 'Season 1: Genesis Spark'
where slug = 'genesis' and status in ('planned', 'draft');
