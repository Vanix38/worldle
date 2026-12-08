-- Classement du défi du jour (Worldle).
-- Le site est statique : tout passe par des fonctions RPC SECURITY DEFINER appelées avec la clé
-- publishable. Les tables ont la RLS activée et AUCUNE politique : aucun accès direct en lecture
-- ou en écriture depuis le client, ni insertion, ni modification, ni suppression.

create table public.players (
  id uuid primary key default gen_random_uuid(),
  pseudo text not null,
  token_hash bytea not null,
  created_at timestamptz not null default now(),
  constraint players_pseudo_format check (pseudo ~ '^[[:alnum:]À-ÿ _.-]{3,20}$' and pseudo = btrim(pseudo))
);
create unique index players_pseudo_unique on public.players (lower(pseudo));

-- Début d'un défi, horodaté par le serveur : le temps classé est mesuré côté serveur.
create table public.daily_starts (
  id uuid primary key default gen_random_uuid(),
  universe_id text not null,
  mode text not null,
  day date not null,
  started_at timestamptz not null default now(),
  used boolean not null default false
);
create index daily_starts_started_at on public.daily_starts (started_at);

create table public.daily_results (
  id bigint generated always as identity primary key,
  player_id uuid not null references public.players (id) on delete cascade,
  universe_id text not null,
  mode text not null,
  day date not null,
  attempts integer not null check (attempts between 1 and 500),
  duration_ms integer not null check (duration_ms >= 0),
  target_id text,
  created_at timestamptz not null default now(),
  unique (player_id, universe_id, mode, day)
);
create index daily_results_board on public.daily_results (universe_id, day, mode, attempts, duration_ms);

alter table public.players enable row level security;
alter table public.daily_starts enable row level security;
alter table public.daily_results enable row level security;
revoke all on public.players, public.daily_starts, public.daily_results from anon, authenticated;

create or replace function public.paris_today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Europe/Paris')::date
$$;

-- Ids de mode et d'univers : courts, minuscules (garde-fou contre le spam).
create or replace function public.valid_slug(value text) returns boolean
language sql immutable set search_path = '' as $$
  select value ~ '^[a-z0-9-]{1,60}$'
$$;

-- Crée un joueur (pseudo unique, insensible à la casse). Renvoie son id et un jeton secret
-- (gardé dans le navigateur) qui prouve ensuite que c'est bien lui.
create or replace function public.register_player(p_pseudo text)
returns table (player_id uuid, token text)
language plpgsql security definer set search_path = '' as $$
declare
  v_token text := encode(extensions.gen_random_bytes(24), 'hex');
  v_id uuid;
begin
  p_pseudo := btrim(regexp_replace(coalesce(p_pseudo, ''), '\s+', ' ', 'g'));
  if p_pseudo !~ '^[[:alnum:]À-ÿ _.-]{3,20}$' then
    raise exception 'pseudo_invalide' using errcode = '22023';
  end if;
  if exists (select 1 from public.players p where lower(p.pseudo) = lower(p_pseudo)) then
    raise exception 'pseudo_pris' using errcode = '23505';
  end if;
  insert into public.players (pseudo, token_hash)
  values (p_pseudo, extensions.digest(v_token, 'sha256'))
  returning id into v_id;
  return query select v_id, v_token;
end;
$$;

-- Démarre le chrono serveur d'un défi du jour.
create or replace function public.start_daily(p_universe text, p_mode text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not public.valid_slug(p_universe) or not public.valid_slug(p_mode) then
    raise exception 'parametres_invalides' using errcode = '22023';
  end if;
  -- Ménage : les débuts de plus de 3 jours ne servent plus.
  delete from public.daily_starts where started_at < now() - interval '3 days';
  insert into public.daily_starts (universe_id, mode, day)
  values (p_universe, p_mode, public.paris_today())
  returning id into v_id;
  return v_id;
end;
$$;

-- Enregistre un défi réussi. Le temps = maintenant - début serveur. Une seule entrée par
-- joueur, univers, mode et jour (la première compte).
create or replace function public.submit_daily_result(
  p_player uuid, p_token text, p_start uuid, p_attempts integer, p_target text
)
returns table (rank bigint, total bigint, duration_ms integer)
language plpgsql security definer set search_path = '' as $$
declare
  v_start public.daily_starts%rowtype;
  v_duration integer;
begin
  if not exists (
    select 1 from public.players p
    where p.id = p_player and p.token_hash = extensions.digest(coalesce(p_token, ''), 'sha256')
  ) then
    raise exception 'joueur_inconnu' using errcode = '28000';
  end if;

  select * into v_start from public.daily_starts s where s.id = p_start for update;
  if not found or v_start.used then
    raise exception 'debut_invalide' using errcode = '22023';
  end if;
  -- Le défi d'hier peut encore être fini peu après minuit, pas plus tard.
  if v_start.day <> public.paris_today()
     and not (v_start.day = public.paris_today() - 1 and now() - v_start.started_at < interval '6 hours') then
    raise exception 'defi_expire' using errcode = '22023';
  end if;
  if p_attempts is null or p_attempts < 1 or p_attempts > 500 then
    raise exception 'essais_invalides' using errcode = '22023';
  end if;

  v_duration := least(extract(epoch from (now() - v_start.started_at)) * 1000, 2147483647)::integer;
  update public.daily_starts set used = true where id = v_start.id;

  insert into public.daily_results (player_id, universe_id, mode, day, attempts, duration_ms, target_id)
  values (p_player, v_start.universe_id, v_start.mode, v_start.day, p_attempts, v_duration, left(p_target, 80))
  on conflict (player_id, universe_id, mode, day) do nothing;

  return query
  with board as (
    select r.player_id,
           rank() over (order by r.attempts, r.duration_ms) as rk,
           count(*) over () as n,
           r.duration_ms as d
    from public.daily_results r
    where r.universe_id = v_start.universe_id and r.mode = v_start.mode and r.day = v_start.day
  )
  select b.rk, b.n, b.d from board b where b.player_id = p_player;
end;
$$;

-- Classement public d'un univers pour un jour (tous les modes, ou un seul).
create or replace function public.get_daily_leaderboard(p_universe text, p_day date, p_mode text default null)
returns table (mode text, rank bigint, pseudo text, attempts integer, duration_ms integer)
language sql stable security definer set search_path = '' as $$
  select r.mode,
         rank() over (partition by r.mode order by r.attempts, r.duration_ms) as rank,
         p.pseudo, r.attempts, r.duration_ms
  from public.daily_results r
  join public.players p on p.id = r.player_id
  where r.universe_id = p_universe and r.day = p_day and (p_mode is null or r.mode = p_mode)
  order by r.mode, r.attempts, r.duration_ms
  limit 1000
$$;

revoke all on function public.register_player(text), public.start_daily(text, text),
  public.submit_daily_result(uuid, text, uuid, integer, text),
  public.get_daily_leaderboard(text, date, text), public.paris_today(), public.valid_slug(text) from public;
grant execute on function public.register_player(text), public.start_daily(text, text),
  public.submit_daily_result(uuid, text, uuid, integer, text),
  public.get_daily_leaderboard(text, date, text) to anon, authenticated;
