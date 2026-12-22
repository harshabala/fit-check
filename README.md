# Fit Check

> A virtual fitting room: upload a photo, get a full-body model image, then layer garments on it with Google Gemini image generation.

![CI](https://github.com/harshabala/fit-check/actions/workflows/ci.yml/badge.svg)
![Stack](https://img.shields.io/badge/React_19-Vite_6-646CFF?logo=vite)
![License](https://img.shields.io/badge/license-MIT_%2B_Apache--2.0-gray)

<!-- TODO: add a hero screenshot or demo GIF of the dressing studio (e.g. docs/screenshots/studio.png). -->

## What it does

- Turns a photo of you into a clean, full-body studio model image.
- Dresses that model in garments from a built-in wardrobe or your own uploads, one layer at a time.
- Re-renders the current outfit in different poses so you can see it from several angles.

## Features

- Turn an uploaded photo into a model image to dress
- Virtual try-on: apply garments from a built-in wardrobe or upload your own (by garment category: top, bottom, accessory)
- Stack several garments; step back and forth through the outfit history
- Generate pose variations of the current outfit (front, 3/4 view, side profile, jumping, walking, leaning)
- Before/after comparison slider
- Responsive layout with desktop and mobile wardrobe views
- Gemini API key kept server-side behind a small Node proxy

## Quick start

Requires Node.js 22.9 or newer and a [Gemini API key](https://aistudio.google.com/apikey).

```bash
npm install
cp .env.example .env.local   # then set GEMINI_API_KEY (git-ignored)
npm run dev:all              # proxy (port 8787) + Vite dev server together
```

Or run them separately: `npm run dev:server` and `npm run dev`. Vite forwards `/api` to the proxy.

Production-style: `npm run build && npm start` serves `dist/` and the `/api/gemini/*` endpoints from one Node process (default `127.0.0.1:8787`; override with `PORT` / `HOST`). `npm run preview` serves only the static build, without the proxy.

Tests: `npm test` (Vitest).

## Configuration

| Variable | Purpose |
|----------|---------|
| `GEMINI_API_KEY` | Gemini API key. Read by the server (`server/index.mjs`) from the environment or `.env.local`. Never sent to the browser. |
| `PORT` / `HOST` | Where the proxy listens. Defaults to `8787` / `127.0.0.1`. |

`.env.example` lists the variable name only. Keep real values in the git-ignored `.env.local` or your host's environment. The proxy has no authentication or rate limiting, so add those before exposing it publicly. See [SECURITY.md](SECURITY.md).

## Architecture

```mermaid
flowchart LR
  U[User photo and garments] --> UI[React app<br/>App.tsx + components/]
  UI -->|fetch /api/gemini/*<br/>services/geminiService.ts| P[Node proxy<br/>server/index.mjs]
  P -->|prompts + GEMINI_API_KEY| G[Google Gemini<br/>gemini-2.5-flash-image-preview]
  G -->|generated image| P
  P -->|data URL| UI
  P -. production .-> D[(dist/ static build)]
```

The browser never sees the key or the prompts. The proxy exposes three endpoints:

| Endpoint | Input | Output |
|----------|-------|--------|
| `POST /api/gemini/model-image` | user photo | full-body studio model image |
| `POST /api/gemini/try-on` | model image, garment image, category | model wearing the garment |
| `POST /api/gemini/pose` | current image, pose instruction | same outfit in a new pose |

### Project structure

```
App.tsx                  App state: outfit history, poses, wardrobe
components/              UI panels (StartScreen, Canvas, WardrobeModal, OutfitStack, ...)
components/ui/           compare slider and sparkles effect
server/index.mjs         Gemini proxy: holds the API key, prompts, request size limit
services/geminiService.ts  client fetch wrappers: generateModelImage, generateVirtualTryOnImage, generatePoseVariation
wardrobe.ts              Default wardrobe items
types.ts, lib/utils.ts   Shared types and helpers
tests/                   Vitest suite (proxy helpers, routes, static serving, client, utils)
design/                  OpenPencil design capture (tokens, components, screens, flows, prototype)
metadata.json            AI Studio app metadata
```

## Tech stack

| Layer | Tools |
|-------|-------|
| UI | React 19, TypeScript, Framer Motion, `react-image-crop`, tsParticles, `clsx`, `tailwind-merge` |
| Build | Vite 6 |
| Server | Node.js `http` proxy, `@google/genai` |
| Model | `gemini-2.5-flash-image-preview` |
| Tests / CI | Vitest, GitHub Actions |

## Status / roadmap

Working demo, single-user and local-first. Done:

- Photo to model image, layered try-on, outfit history, pose variations, compare slider
- API key moved server-side behind a proxy with input validation and a size limit
- Unit and HTTP tests for the proxy and client wrappers; CI on every push and PR
- Full design capture in `design/`

Not done yet:

- Authentication and rate limiting on the proxy (required before any public deployment)
- Real screenshots or a demo GIF in this README
- `tsc --noEmit` reports one type error in `App.tsx` (the Vite build is unaffected)
- About half of `components/` (e.g. `CropPanel`, `FilterPanel`, `AdjustmentPanel`, `Toolbar`, `DebugModal`) is not imported by the app; candidates for cleanup

## Credits

Started from the "Fit Check" virtual try-on template in Google AI Studio by [@ammaar](https://x.com/ammaar). Template-derived files keep their Apache-2.0 headers. See [NOTICE.md](NOTICE.md).

## License

[MIT](LICENSE) for original work in this repository. Files carrying an `SPDX-License-Identifier: Apache-2.0` header remain under the [Apache License 2.0](LICENSE-APACHE-2.0). See [NOTICE.md](NOTICE.md).
