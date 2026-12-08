-- Comptes joueurs : pseudo + mot de passe (choix de Vanix), adresse email facultative.
-- Un compte = un joueur (pseudo) protégé par un mot de passe. Le pseudo anonyme qu'on a déjà
-- devient un compte dès qu'on lui ajoute un mot de passe : ses résultats restent les siens.
-- Se connecter sur un autre appareil donne à cet appareil son propre jeton de session.
-- Le compte garde les défis du jour réussis et les logos trouvés du Logo Quiz.
-- Jouer sans compte reste possible (pseudo seul, ou rien du tout).
-- L'email (facultatif) sert d'identifiant de connexion à la place du pseudo ; il n'est jamais
-- renvoyé à quelqu'un d'autre que son propriétaire. Aucun email n'est envoyé pour l'instant.
-- Comme avant : RLS sans politique, aucun accès direct aux tables, tout passe par des RPC
-- SECURITY DEFINER. Mots de passe hachés en bcrypt (pgcrypto), jetons stockés hachés (sha256).

alter table public.players
  add column password_hash text,
  add column failed_logins integer not null default 0,
  add column locked_until timestamptz,
  add column email text,
  add constraint players_email_format check (email is null or (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254));
create unique index players_email_unique on public.players (lower(email)) where email is not null;

-- Jetons des appareils connectés à un compte (le jeton d'origine reste dans players.token_hash).
create table public.player_sessions (
  token_hash bytea primary key,
  player_id uuid not null references public.players (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now()
);
create index player_sessions_player on public.player_sessions (player_id);

-- Logos trouvés dans le Logo Quiz, par compte.
create table public.logo_progress (
  player_id uuid not null references public.players (id) on delete cascade,
  pack_id text not null check (pack_id ~ '^[a-z0-9-]{1,60}$'),
  logo_id text not null check (logo_id ~ '^[a-z0-9-]{1,80}$'),
  found_at timestamptz not null default now(),
  primary key (player_id, pack_id, logo_id)
);

alter table public.player_sessions enable row level security;
alter table public.logo_progress enable row level security;
revoke all on public.player_sessions, public.logo_progress from anon, authenticated;

-- Le jeton prouve-t-il que l'appareil est bien ce joueur ? (jeton d'origine ou session)
create or replace function public.player_token_ok(p_player uuid, p_token text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.players p
    where p.id = p_player and p.token_hash = extensions.digest(coalesce(p_token, ''), 'sha256')
  ) or exists (
    select 1 from public.player_sessions s
    where s.player_id = p_player and s.token_hash = extensions.digest(coalesce(p_token, ''), 'sha256')
  )
$$;

-- Joueur avec compte (mot de passe) authentifié par son jeton, sinon erreur.
create or replace function public.require_account(p_player uuid, p_token text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.player_token_ok(p_player, p_token) then
    raise exception 'joueur_inconnu' using errcode = '28000';
  end if;
  if not exists (select 1 from public.players p where p.id = p_player and p.password_hash is not null) then
    raise exception 'pas_de_compte' using errcode = '28000';
  end if;
  return p_player;
end;
$$;

create or replace function public.clean_pseudo(p_pseudo text) returns text
language plpgsql immutable set search_path = '' as $$
begin
  p_pseudo := btrim(regexp_replace(coalesce(p_pseudo, ''), '\s+', ' ', 'g'));
  if p_pseudo !~ '^[[:alnum:]À-ÿ _.-]{3,20}$' then
    raise exception 'pseudo_invalide' using errcode = '22023';
  end if;
  return p_pseudo;
end;
$$;

-- Email nettoyé (minuscules, sans espaces) ; null si vide ; erreur si invalide ou déjà pris.
create or replace function public.clean_email(p_email text, p_player uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  p_email := lower(btrim(coalesce(p_email, '')));
  if p_email = '' then
    return null;
  end if;
  if p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(p_email) > 254 then
    raise exception 'email_invalide' using errcode = '22023';
  end if;
  if exists (select 1 from public.players p where lower(p.email) = p_email and p.id <> p_player) then
    raise exception 'email_pris' using errcode = '23505';
  end if;
  return p_email;
end;
$$;

create or replace function public.check_password(p_password text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p_password is null or char_length(p_password) < 6 or octet_length(p_password) > 72 then
    raise exception 'mot_de_passe_invalide' using errcode = '22023';
  end if;
end;
$$;

-- Crée le compte : ajoute un mot de passe (et un email facultatif) au pseudo de cet appareil.
create or replace function public.set_player_password(p_player uuid, p_token text, p_password text, p_email text default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.player_token_ok(p_player, p_token) then
    raise exception 'joueur_inconnu' using errcode = '28000';
  end if;
  if exists (select 1 from public.players p where p.id = p_player and p.password_hash is not null) then
    raise exception 'deja_un_compte' using errcode = '22023';
  end if;
  perform public.check_password(p_password);
  update public.players
  set password_hash = extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
      email = public.clean_email(p_email, p_player)
  where id = p_player;
end;
$$;

-- Ajoute, change ou retire (vide) l'email du compte. Renvoie l'email enregistré.
create or replace function public.set_player_email(p_player uuid, p_token text, p_email text)
returns text
language plpgsql security definer set search_path = '' as $$
declare v_email text;
begin
  perform public.require_account(p_player, p_token);
  v_email := public.clean_email(p_email, p_player);
  update public.players set email = v_email where id = p_player;
  return v_email;
end;
$$;

-- Change le mot de passe (l'ancien est demandé). Les autres appareils restent connectés.
create or replace function public.change_player_password(p_player uuid, p_token text, p_old text, p_new text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_account(p_player, p_token);
  if not exists (
    select 1 from public.players p
    where p.id = p_player and p.password_hash = extensions.crypt(coalesce(p_old, ''), p.password_hash)
  ) then
    raise exception 'mot_de_passe_faux' using errcode = '28000';
  end if;
  perform public.check_password(p_new);
  update public.players
  set password_hash = extensions.crypt(p_new, extensions.gen_salt('bf', 10))
  where id = p_player;
end;
$$;

-- Connexion (pseudo ou email + mot de passe). Renvoie un nouveau jeton pour cet appareil, ou aucune ligne
-- si le pseudo ou le mot de passe est faux.
-- p_player/p_token = pseudo anonyme (sans mot de passe) de cet appareil, s'il y en a un : ses
-- défis du jour réussis passent au compte (le premier résultat du jour reste) et il est supprimé.
-- 5 erreurs de suite bloquent le compte 15 minutes.
create or replace function public.login_player(p_pseudo text, p_password text, p_player uuid default null, p_token text default null)
returns table (player_id uuid, pseudo text, token text, email text)
language plpgsql security definer set search_path = '' as $$
declare
  v_account public.players%rowtype;
  v_token text := encode(extensions.gen_random_bytes(24), 'hex');
  v_login text := lower(btrim(regexp_replace(coalesce(p_pseudo, ''), '\s+', ' ', 'g')));
begin
  select * into v_account from public.players p
  where (lower(p.pseudo) = v_login or (position('@' in v_login) > 0 and lower(p.email) = v_login))
    and p.password_hash is not null
  limit 1
  for update;
  if not found then
    return;
  end if;
  if v_account.locked_until is not null and v_account.locked_until > now() then
    raise exception 'compte_bloque' using errcode = '28000';
  end if;
  if v_account.password_hash <> extensions.crypt(coalesce(p_password, ''), v_account.password_hash) then
    -- Pas d'exception ici : elle annulerait le compteur d'erreurs.
    update public.players
    set failed_logins = case when failed_logins >= 4 then 0 else failed_logins + 1 end,
        locked_until = case when failed_logins >= 4 then now() + interval '15 minutes' else locked_until end
    where id = v_account.id;
    return;
  end if;
  update public.players set failed_logins = 0, locked_until = null where id = v_account.id;

  -- Reprise du pseudo anonyme de cet appareil.
  if p_player is not null and p_player <> v_account.id and exists (
    select 1 from public.players p
    where p.id = p_player and p.password_hash is null
      and p.token_hash = extensions.digest(coalesce(p_token, ''), 'sha256')
  ) then
    insert into public.daily_results (player_id, universe_id, mode, day, attempts, duration_ms, target_id, created_at)
    select v_account.id, r.universe_id, r.mode, r.day, r.attempts, r.duration_ms, r.target_id, r.created_at
    from public.daily_results r where r.player_id = p_player
    on conflict on constraint daily_results_player_id_universe_id_mode_day_key do nothing;
    delete from public.players where id = p_player;
  end if;

  -- Ménage : sessions inutilisées depuis plus d'un an.
  delete from public.player_sessions s where s.player_id = v_account.id and s.last_used_at < now() - interval '1 year';
  insert into public.player_sessions (token_hash, player_id)
  values (extensions.digest(v_token, 'sha256'), v_account.id);
  return query select v_account.id, v_account.pseudo, v_token, v_account.email;
end;
$$;

-- Déconnexion de cet appareil : son jeton ne marche plus.
create or replace function public.logout_player(p_player uuid, p_token text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.player_sessions s
  where s.player_id = p_player and s.token_hash = extensions.digest(coalesce(p_token, ''), 'sha256');
  -- Appareil d'origine du compte : on remplace son jeton par un jeton que personne ne connaît.
  update public.players p
  set token_hash = extensions.digest(encode(extensions.gen_random_bytes(24), 'hex'), 'sha256')
  where p.id = p_player and p.password_hash is not null
    and p.token_hash = extensions.digest(coalesce(p_token, ''), 'sha256');
end;
$$;

-- Change le pseudo d'un compte (c'est aussi l'identifiant de connexion). Les résultats restent.
create or replace function public.rename_player(p_player uuid, p_token text, p_pseudo text)
returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_account(p_player, p_token);
  p_pseudo := public.clean_pseudo(p_pseudo);
  if exists (select 1 from public.players p where lower(p.pseudo) = lower(p_pseudo) and p.id <> p_player) then
    raise exception 'pseudo_pris' using errcode = '23505';
  end if;
  update public.players set pseudo = p_pseudo where id = p_player;
  return p_pseudo;
end;
$$;

-- Défis du jour réussis par le compte, du plus récent au plus ancien, avec la place obtenue.
-- won_count = nombre total de défis réussis.
create or replace function public.get_my_daily_results(p_player uuid, p_token text, p_limit integer default 30)
returns table (universe_id text, mode text, day date, attempts integer, duration_ms integer, rank bigint, total bigint, won_count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_account(p_player, p_token);
  return query
  with mine as (
    select r.* from public.daily_results r
    where r.player_id = p_player
    order by r.day desc, r.created_at desc
    limit least(greatest(coalesce(p_limit, 30), 1), 200)
  )
  select m.universe_id, m.mode, m.day, m.attempts, m.duration_ms,
         (select count(*) + 1 from public.daily_results o
           where o.universe_id = m.universe_id and o.mode = m.mode and o.day = m.day
             and (o.attempts, o.duration_ms) < (m.attempts, m.duration_ms)),
         (select count(*) from public.daily_results o
           where o.universe_id = m.universe_id and o.mode = m.mode and o.day = m.day),
         (select count(*) from public.daily_results a where a.player_id = p_player)
  from mine m
  order by m.day desc, m.created_at desc;
end;
$$;

-- Synchronise le Logo Quiz : ajoute au compte les logos trouvés sur cet appareil
-- (p_found = {"pack": ["logo", ...]}) et renvoie tous les logos trouvés du compte.
create or replace function public.sync_logo_progress(p_player uuid, p_token text, p_found jsonb default '{}'::jsonb)
returns table (pack_id text, logo_id text)
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_account(p_player, p_token);
  if p_found is not null and jsonb_typeof(p_found) = 'object' then
    insert into public.logo_progress (player_id, pack_id, logo_id)
    select p_player, e.key, l.value
    from jsonb_each(p_found) e
    cross join lateral jsonb_array_elements_text(
      case when jsonb_typeof(e.value) = 'array' then e.value else '[]'::jsonb end
    ) l(value)
    where e.key ~ '^[a-z0-9-]{1,60}$' and l.value ~ '^[a-z0-9-]{1,80}$'
    limit 5000
    on conflict do nothing;
  end if;
  -- Garde-fou contre le remplissage abusif.
  if (select count(*) from public.logo_progress lp where lp.player_id = p_player) > 20000 then
    raise exception 'trop_de_logos' using errcode = '22023';
  end if;
  return query select lp.pack_id, lp.logo_id from public.logo_progress lp where lp.player_id = p_player;
end;
$$;

-- Retire un logo trouvé (bouton « Rejouer » du Logo Quiz).
create or replace function public.remove_logo_progress(p_player uuid, p_token text, p_pack text, p_logo text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_account(p_player, p_token);
  delete from public.logo_progress lp
  where lp.player_id = p_player and lp.pack_id = p_pack and lp.logo_id = p_logo;
end;
$$;

-- Envoi d'un défi réussi : le jeton peut maintenant aussi être une session de compte.
create or replace function public.submit_daily_result(
  p_player uuid, p_token text, p_start uuid, p_attempts integer, p_target text
)
returns table (rank bigint, total bigint, duration_ms integer)
language plpgsql security definer set search_path = '' as $$
declare
  v_start public.daily_starts%rowtype;
  v_duration integer;
begin
  if not public.player_token_ok(p_player, p_token) then
    raise exception 'joueur_inconnu' using errcode = '28000';
  end if;
  update public.player_sessions s set last_used_at = now()
  where s.player_id = p_player and s.token_hash = extensions.digest(coalesce(p_token, ''), 'sha256');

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

revoke all on function public.player_token_ok(uuid, text), public.require_account(uuid, text),
  public.clean_pseudo(text), public.check_password(text), public.clean_email(text, uuid)
  from public, anon, authenticated;
revoke all on function public.set_player_password(uuid, text, text, text), public.set_player_email(uuid, text, text),
  public.change_player_password(uuid, text, text, text),
  public.login_player(text, text, uuid, text), public.logout_player(uuid, text),
  public.rename_player(uuid, text, text), public.get_my_daily_results(uuid, text, integer),
  public.sync_logo_progress(uuid, text, jsonb), public.remove_logo_progress(uuid, text, text, text)
  from public;
grant execute on function public.set_player_password(uuid, text, text, text), public.set_player_email(uuid, text, text),
  public.change_player_password(uuid, text, text, text),
  public.login_player(text, text, uuid, text), public.logout_player(uuid, text),
  public.rename_player(uuid, text, text), public.get_my_daily_results(uuid, text, integer),
  public.sync_logo_progress(uuid, text, jsonb), public.remove_logo_progress(uuid, text, text, text)
  to anon, authenticated;
