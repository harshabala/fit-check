# AGENTS.md

React 19 + TypeScript + Vite virtual try-on app using Gemini image generation (`services/geminiService.ts`).

- Install: `npm install`; dev: `npm run dev`; build: `npm run build`. No tests or lint script.
- Key is `GEMINI_API_KEY` in a local `.env.local` (never commit it); `vite.config.ts` bundles it into the client.
- Source files live at the repo root (no `src/`); `@` aliases the root.
- Default branch is `main`; use a branch and PR.
