# BOMBANDS

A multi-game platform inspired by NYT Games, built for our GitHub
Workflow mini-project. Play Crossword, Word Search, Sudoku, Wordle,
Scrabble, and Hangman — all in one place, with user accounts to track
your play.

## Tech Stack

- **Next.js** (App Router, TypeScript, statically exported)
- **Tailwind CSS** for styling
- **Supabase** for authentication
- **Vercel** for deployment, with **GitHub Actions** checking every push and pull request builds

## Games

| Game |
|---|
| Sudoku | 
| Word Search |
| Wordle |
| Scrabble |
| Hangman |
| Crossword |

## Running Locally

```bash
git clone https://github.com/EthanBwibo/BOMBANDS
cd BOMBANDS
npm install
```

Copy `.env.example` to `.env.local` in the project root and fill in your Supabase credentials:

```
NEXT_PUBLIC_SUPABASE_URL=your-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-key
```

The Supabase variables are optional: without them every game still works and only accounts are switched off.

To save player stats to accounts, run `supabase/migrations/001_game_results.sql` once in the
Supabase dashboard (**SQL Editor → New query → paste → Run**). Without it, stats are still kept
on each device.

```bash
npm run dev
```

Open http://localhost:3000

## Team

| Admission No. | Name | Role |
|---|---|---|
| 166488 | Bwibo Ethan Nimrod | Repo owner / SWE |


## Deployment

The site deploys to Vercel from the `main` branch. In the Vercel project settings, add the
same `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` variables as in `.env.local`.

To host under a sub-path instead (for example GitHub Pages at `/BOMBANDS`), set
`NEXT_PUBLIC_BASE_PATH=/BOMBANDS` at build time.
