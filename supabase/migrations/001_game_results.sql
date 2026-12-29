-- One row per finished game, written from the browser with the anon key.
-- Row-level security limits every user to their own rows.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

create table if not exists public.game_results (
  id               bigint generated always as identity primary key,
  -- Id the browser gave the result, so re-sending it is harmless.
  client_id        uuid        not null,
  user_id          uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  game             text        not null check (game in ('crossword', 'wordsearch', 'sudoku', 'wordle', 'scrabble', 'hangman')),
  mode             text        not null check (mode in ('daily', 'practice')),
  won              boolean     not null,
  score            integer,
  guesses          integer,
  duration_seconds integer     check (duration_seconds >= 0),
  -- Game-specific extras, e.g. {"difficulty": "hard"} or {"category": "Web Dev"}.
  details          jsonb       not null default '{}'::jsonb,
  -- The player's local calendar date, which is what daily puzzles and streaks use.
  played_on        date        not null,
  created_at       timestamptz not null default now(),

  unique (user_id, client_id)
);

-- Only the first daily result of a day counts.
create unique index if not exists game_results_one_daily_per_day
  on public.game_results (user_id, game, played_on)
  where mode = 'daily';

create index if not exists game_results_user_game
  on public.game_results (user_id, game, played_on);

alter table public.game_results enable row level security;

drop policy if exists "Players read their own results" on public.game_results;
create policy "Players read their own results"
  on public.game_results for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Players add their own results" on public.game_results;
create policy "Players add their own results"
  on public.game_results for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

-- No update or delete policies: results are a permanent record.
