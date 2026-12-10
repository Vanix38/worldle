-- Page Classement (Worldle) : classement d'un univers (tous ses défis du jour) et classement
-- général (un mode, tous les univers). Lecture seule, via RPC SECURITY DEFINER comme le reste.
-- Seuls les défis RÉUSSIS sont enregistrés (daily_results) : un défi abandonné ne compte pas.

-- Classement d'un univers pour un jour : nombre de défis du jour réussis dans cet univers
-- (le plus haut d'abord), puis temps total (le plus court), puis essais au total.
-- Ceux qui ont réussi tous les défis de l'univers sont donc toujours devant.
-- p_modes : modes à défi du jour de l'univers (null = tous ceux trouvés).
create or replace function public.get_universe_daily_ranking(p_universe text, p_day date, p_modes text[] default null)
returns table (rank bigint, pseudo text, modes_won integer, attempts integer, duration_ms bigint)
language sql stable security definer set search_path = '' as $$
  with per_player as (
    select r.player_id,
           count(*)::integer as modes_won,
           sum(r.attempts)::integer as attempts,
           sum(r.duration_ms)::bigint as duration_ms
    from public.daily_results r
    where r.universe_id = p_universe and r.day = p_day
      and (p_modes is null or r.mode = any (p_modes))
    group by r.player_id
  )
  select rank() over (order by pp.modes_won desc, pp.duration_ms, pp.attempts) as rank,
         p.pseudo, pp.modes_won, pp.attempts, pp.duration_ms
  from per_player pp
  join public.players p on p.id = pp.player_id
  order by pp.modes_won desc, pp.duration_ms, pp.attempts, p.pseudo
  limit 1000
$$;

-- Classement général d'un mode (par défaut le mode de base « dle » = Personnages), tous univers
-- confondus, pour un jour : nombre d'univers où le défi est réussi (le plus haut d'abord), puis
-- essais au total (le moins), puis temps total (le plus court).
create or replace function public.get_general_daily_ranking(p_day date, p_mode text default 'dle')
returns table (rank bigint, pseudo text, universes integer, attempts integer, duration_ms bigint)
language sql stable security definer set search_path = '' as $$
  with per_player as (
    select r.player_id,
           count(*)::integer as universes,
           sum(r.attempts)::integer as attempts,
           sum(r.duration_ms)::bigint as duration_ms
    from public.daily_results r
    where r.day = p_day and r.mode = coalesce(p_mode, 'dle')
    group by r.player_id
  )
  select rank() over (order by pp.universes desc, pp.attempts, pp.duration_ms) as rank,
         p.pseudo, pp.universes, pp.attempts, pp.duration_ms
  from per_player pp
  join public.players p on p.id = pp.player_id
  order by pp.universes desc, pp.attempts, pp.duration_ms, p.pseudo
  limit 1000
$$;

-- Nombre de joueurs classés par univers pour un jour (cartes de la page Classement).
create or replace function public.get_daily_activity(p_day date)
returns table (universe_id text, players bigint)
language sql stable security definer set search_path = '' as $$
  select r.universe_id, count(distinct r.player_id) as players
  from public.daily_results r
  where r.day = p_day
  group by r.universe_id
$$;

revoke all on function public.get_universe_daily_ranking(text, date, text[]),
  public.get_general_daily_ranking(date, text), public.get_daily_activity(date) from public;
grant execute on function public.get_universe_daily_ranking(text, date, text[]),
  public.get_general_daily_ranking(date, text), public.get_daily_activity(date) to anon, authenticated;
