-- Global leaderboard for Bunny vs Wolf.
--
-- Players are anonymous: the browser makes up a random secret, and only its hash is stored.
-- Nobody can read or write the tables directly. The public key can call three functions:
--   start_run   hands out a one-time ticket and notes the server's clock
--   submit_run  checks a finished run against that ticket and the game's own limits
--   top_runs    each player's best run, for today (UTC) or all time
--
-- The game itself runs in the browser, so these checks reject impossible scores, not every
-- dishonest one. Set runs.hidden to true to remove a row from the boards by hand.

create schema if not exists game_private;
revoke all on schema game_private from public;

create table if not exists game_private.runs (
  id uuid primary key default gen_random_uuid(),
  player bytea not null,
  -- Salted with the day, so it cannot follow anyone around. Used for rate limits only.
  origin bytea,
  mode text not null check (mode in ('normal', 'chaos')),
  level smallint not null check (level between 0 and 3),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  name text,
  score integer,
  carrots integer,
  stage smallint,
  seconds integer,
  won boolean,
  hidden boolean not null default false
);
alter table game_private.runs enable row level security;
create index if not exists runs_board on game_private.runs (mode, score desc, finished_at) where finished_at is not null and not hidden;
create index if not exists runs_player on game_private.runs (player, started_at desc);
create index if not exists runs_origin on game_private.runs (origin, started_at desc);

create or replace function game_private.player_of(p_secret text) returns bytea
language plpgsql immutable set search_path = '' as $$
begin
  if p_secret is null or length(p_secret) not between 32 and 64 then
    raise exception 'bad player' using errcode = '22023';
  end if;
  return sha256(convert_to(p_secret, 'UTF8'));
end $$;

create or replace function public.start_run(p_secret text, p_mode text, p_level int) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_player bytea := game_private.player_of(p_secret);
  v_ip text := split_part(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', ''), ',', 1);
  v_origin bytea := case when v_ip = '' then null else sha256(convert_to(v_ip || current_date::text, 'UTF8')) end;
  v_id uuid;
begin
  if p_mode not in ('normal', 'chaos') or (p_mode = 'normal' and p_level <> 0) or (p_mode = 'chaos' and p_level not between 1 and 3) then
    raise exception 'bad mode' using errcode = '22023';
  end if;
  -- Tickets nobody used are thrown away.
  delete from game_private.runs where finished_at is null and started_at < now() - interval '1 day';
  if (select count(*) from game_private.runs where player = v_player and started_at > now() - interval '10 minutes') >= 40
    or (v_origin is not null and (select count(*) from game_private.runs where origin = v_origin and started_at > now() - interval '10 minutes') >= 200) then
    raise exception 'slow down' using errcode = '53400';
  end if;
  insert into game_private.runs (player, origin, mode, level) values (v_player, v_origin, p_mode, p_level) returning id into v_id;
  return v_id;
end $$;

-- The limits below mirror src/game/config.ts and src/sim. Loosen them if scoring changes.
create or replace function public.submit_run(
  p_run uuid, p_secret text, p_name text, p_score int, p_carrots int, p_golds int, p_stage int, p_seconds int, p_won boolean
) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_player bytea := game_private.player_of(p_secret);
  r game_private.runs;
  v_name text;
  v_growth int;
  v_stage int;
  v_mult numeric;
  v_max numeric;
begin
  select * into r from game_private.runs where id = p_run and player = v_player for update;
  if not found then return json_build_object('ok', false, 'reason', 'unknown run'); end if;
  if r.finished_at is not null then return json_build_object('ok', false, 'reason', 'already submitted'); end if;
  if p_score is null or p_carrots is null or p_golds is null or p_stage is null or p_seconds is null or p_won is null
    or p_score <= 0 or p_carrots < 0 or p_golds not between 0 and p_carrots or p_seconds < 0 or p_stage not between 1 and 4 then
    return json_build_object('ok', false, 'reason', 'bad numbers');
  end if;

  -- A run cannot have lasted longer than the time since its ticket.
  if p_seconds > extract(epoch from clock_timestamp() - r.started_at) + 3 or p_seconds > 7200 then
    return json_build_object('ok', false, 'reason', 'too fast');
  end if;
  -- Carrots take time to reach and to grow back. In Chaos Mode it can rain them.
  if p_carrots > 8 + p_seconds * (case r.mode when 'chaos' then 3.5 else 1.8 end) then
    return json_build_object('ok', false, 'reason', 'too many carrots');
  end if;
  if r.mode = 'normal' and p_golds > (p_carrots + 5) / 6 + 1 then
    return json_build_object('ok', false, 'reason', 'too much gold');
  end if;
  -- Size follows from what was eaten, and only a Bunny Boss can win.
  v_growth := p_carrots + p_golds;
  v_stage := case when v_growth >= 22 then 4 when v_growth >= 13 then 3 when v_growth >= 5 then 2 else 1 end;
  if p_stage <> v_stage or (p_won and p_stage <> 4) then
    return json_build_object('ok', false, 'reason', 'wrong size');
  end if;
  -- The most this run could possibly have scored.
  v_mult := case when r.mode = 'normal' then 1 else (array[1, 1.5, 2])[r.level] end;
  v_max := v_mult * (
      (p_carrots - p_golds) * 500 + p_golds * 1500
      + p_seconds * (case when p_stage >= 3 then 420 else 80 end)
      + 500 + (case when r.mode = 'chaos' then p_seconds * 60 + 7000 else 0 end))
    + (case when p_won then greatest(0, (240 - p_seconds) * 20) + 2000 else 0 end);
  if p_score > v_max then return json_build_object('ok', false, 'reason', 'too many points'); end if;

  v_name := left(btrim(regexp_replace(regexp_replace(coalesce(p_name, ''), '[^[:alnum:] _.-]', '', 'g'), '\s+', ' ', 'g')), 14);
  update game_private.runs set finished_at = clock_timestamp(), name = coalesce(nullif(v_name, ''), 'Bunny'),
    score = p_score, carrots = p_carrots, stage = p_stage, seconds = p_seconds, won = p_won
  where id = p_run;
  return json_build_object('ok', true);
end $$;

create or replace function public.top_runs(p_mode text, p_daily boolean, p_secret text default null)
returns table (place bigint, name text, score int, carrots int, stage smallint, seconds int, won boolean, level smallint, finished_at timestamptz, you boolean)
language sql stable security definer set search_path = '' as $$
  with best as (
    select distinct on (r.player) r.*
    from game_private.runs r
    where r.mode = p_mode and r.finished_at is not null and not r.hidden
      and (not p_daily or r.finished_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc')
    order by r.player, r.score desc, r.finished_at
  ), placed as (
    select row_number() over (order by b.score desc, b.finished_at) as place, b.*,
      coalesce(b.player = case when length(p_secret) between 32 and 64 then sha256(convert_to(p_secret, 'UTF8')) end, false) as you
    from best b
  )
  -- The first hundred, plus your own place wherever it is.
  select p.place, p.name, p.score, p.carrots, p.stage, p.seconds, p.won, p.level, p.finished_at, p.you
  from placed p where p.place <= 100 or p.you order by p.place
$$;

revoke all on all functions in schema game_private from public;
revoke all on function public.start_run(text, text, int) from public;
revoke all on function public.submit_run(uuid, text, text, int, int, int, int, int, boolean) from public;
revoke all on function public.top_runs(text, boolean, text) from public;
grant execute on function public.start_run(text, text, int) to anon, authenticated;
grant execute on function public.submit_run(uuid, text, text, int, int, int, int, int, boolean) to anon, authenticated;
grant execute on function public.top_runs(text, boolean, text) to anon, authenticated;
