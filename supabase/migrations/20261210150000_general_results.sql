-- Classement général (Worldle) : chaque résultat est une ligne (joueur × univers), pour un mode
-- (par défaut le mode de base « dle » = Personnages), tous univers confondus, pour un jour.
-- Classé par essais, puis par temps. Un joueur peut donc apparaître plusieurs fois.
create or replace function public.get_general_daily_results(p_day date, p_mode text default 'dle')
returns table (rank bigint, pseudo text, universe_id text, attempts integer, duration_ms integer)
language sql stable security definer set search_path = '' as $$
  select rank() over (order by r.attempts, r.duration_ms) as rank,
         p.pseudo, r.universe_id, r.attempts, r.duration_ms
  from public.daily_results r
  join public.players p on p.id = r.player_id
  where r.day = p_day and r.mode = coalesce(p_mode, 'dle')
  order by r.attempts, r.duration_ms, p.pseudo, r.universe_id
  limit 1000
$$;

revoke all on function public.get_general_daily_results(date, text) from public;
grant execute on function public.get_general_daily_results(date, text) to anon, authenticated;

-- L'ancien classement général agrégé (univers réussis, puis essais, puis temps) n'est plus utilisé.
drop function if exists public.get_general_daily_ranking(date, text);
