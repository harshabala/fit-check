# AGENTS.md

React 19 + TypeScript + Vite virtual try-on app using Gemini image generation (`services/geminiService.ts`).

- Install: `npm install`; dev: `npm run dev:all` (proxy + Vite); build: `npm run build`; prod: `npm start`; tests: `npm test` (Vitest, files in `tests/`). No lint script.
- `GEMINI_API_KEY` (local `.env.local`, never commit) is read only by `server/index.mjs`. Never reference it in client code or Vite `define`; client calls `/api/gemini/*` via `services/geminiService.ts`.
- Source files live at the repo root (no `src/`); `@` aliases the root.
- Default branch is `main`; use a branch and PR.
