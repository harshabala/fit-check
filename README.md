# Fit Check

A virtual fitting room. Upload a photo of yourself, generate a full-body model image, then layer garments on top and see how the outfit looks. Images are generated with Google Gemini image generation.

## Features

- Turn an uploaded photo into a model image to dress
- Virtual try-on: apply garments from a built-in wardrobe or upload your own (by garment category)
- Stack several garments; step back and forth through the outfit history
- Generate pose variations of the current outfit (front, 3/4 view, side profile, jumping, walking, leaning)
- Before/after comparison slider
- Responsive layout with desktop and mobile wardrobe views

## Stack

React 19, TypeScript, Vite 6, a small Node proxy (`server/index.mjs`) using `@google/genai` (model `gemini-2.5-flash-image-preview`), Framer Motion, `react-image-crop`, tsParticles, `clsx`, `tailwind-merge`.

## Getting started

Requires Node.js 22.9 or newer.

```bash
npm install
cp .env.example .env.local   # then set GEMINI_API_KEY (git-ignored)
npm run dev:all              # proxy (port 8787) + Vite dev server together
```

Or run them separately: `npm run dev:server` and `npm run dev`. Vite forwards `/api` to the proxy.

Production-style: `npm run build && npm start` serves `dist/` and the `/api/gemini/*` endpoints from one Node process (default `127.0.0.1:8787`; override with `PORT` / `HOST`). `npm run preview` serves only the static build, without the proxy.

There is no test or lint script.

## Configuration

| Variable | Purpose |
|----------|---------|
| `GEMINI_API_KEY` | Gemini API key. Read by the server (`server/index.mjs`) from the environment or `.env.local`. Never sent to the browser. |

`.env.example` lists the variable name only. Keep real values in the git-ignored `.env.local` or your host's environment. The browser calls `/api/gemini/model-image`, `/try-on` and `/pose`; prompts and the key live on the server. Note the proxy has no authentication or rate limiting, so add those before exposing it publicly.

## Project structure

```
App.tsx                  App state: outfit history, poses, wardrobe
components/              UI panels (StartScreen, Canvas, WardrobeModal, OutfitStack, ...)
components/ui/           compare slider and sparkles effect
server/index.mjs         Gemini proxy: holds the API key, prompts, request size limit
services/geminiService.ts  client fetch wrappers: generateModelImage, generateVirtualTryOnImage, generatePoseVariation
wardrobe.ts              Default wardrobe items
types.ts, lib/utils.ts   Shared types and helpers
metadata.json            AI Studio app metadata
```

## License

Some source files carry Apache-2.0 SPDX headers (inherited from the Google AI Studio template this started from). There is no top-level LICENSE file; check the owner's intent before redistributing.
