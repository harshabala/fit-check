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

React 19, TypeScript, Vite 6, `@google/genai` (model `gemini-2.5-flash-image-preview`), Framer Motion, `react-image-crop`, tsParticles, `clsx`, `tailwind-merge`.

## Getting started

Requires Node.js.

```bash
npm install
npm run dev       # Vite dev server
npm run build     # production build into dist/
npm run preview   # serve the production build
```

There is no test or lint script.

## Configuration

| Variable | Purpose |
|----------|---------|
| `GEMINI_API_KEY` | Gemini API key, read from `.env.local` by `vite.config.ts` |

There is no `.env.example`. Create a local, git-ignored `.env.local` with this variable. Caution: `vite.config.ts` injects the key into the client bundle (`process.env.API_KEY`), so anyone who can load a deployed build can read it. Use a restricted key, or move calls behind a server before deploying publicly. Never commit the value.

## Project structure

```
App.tsx                  App state: outfit history, poses, wardrobe
components/              UI panels (StartScreen, Canvas, WardrobeModal, OutfitStack, ...)
components/ui/           compare slider and sparkles effect
services/geminiService.ts  generateModelImage, generateVirtualTryOnImage, generatePoseVariation
wardrobe.ts              Default wardrobe items
types.ts, lib/utils.ts   Shared types and helpers
metadata.json            AI Studio app metadata
```

## License

Some source files carry Apache-2.0 SPDX headers (inherited from the Google AI Studio template this started from). There is no top-level LICENSE file; check the owner's intent before redistributing.
