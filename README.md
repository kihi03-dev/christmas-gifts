# Christmas Gifts

A personal gift planner: brainstorm ideas per gift slot, track buying, deliveries and wrapping, and get a daily "what's left" briefing. Installable on Android as a web app.

Built with React, TypeScript, Vite, Tailwind and Supabase. Deployed to GitHub Pages by `.github/workflows/deploy.yml`.

## Local development

1. Copy `.env.example` to `.env.local` and fill in the Supabase URL and publishable key.
2. Run the SQL files in `supabase/migrations/` in order in the Supabase SQL Editor.
3. `npm install`, then `npm run dev`.
