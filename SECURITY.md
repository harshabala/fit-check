# Security Policy

## Reporting a vulnerability

Please report security issues privately through GitHub's
[private vulnerability reporting](https://github.com/harshabala/fit-check/security/advisories/new)
for this repository. Do not open a public issue for anything that could expose users or API keys.
Include steps to reproduce and the affected commit. This is a personal project, so responses are
best-effort.

## Threat model

- **Local, single-user demo.** The intended setup is one person running the proxy on their own
  machine. The server binds to `127.0.0.1:8787` by default.
- **The Gemini API key stays on the server.** `GEMINI_API_KEY` is read only by `server/index.mjs`
  (from the environment or the git-ignored `.env.local`). It is never bundled into client code; the
  browser only calls `/api/gemini/*`.
- **Photos leave your machine.** Uploaded photos and garment images are sent to Google's Gemini API
  for generation. Nothing is stored server-side by this app; images live in browser memory only.
- **Untrusted input is bounded.** The proxy accepts only `data:image/*;base64` URLs, caps request
  bodies at 25 MB, length-limits the pose instruction and garment category, and keeps prompts
  server-side. Static file serving refuses paths outside `dist/`.
- **Errors do not leak secrets.** Unexpected upstream errors are logged by message only (no request
  bodies, no key) and returned to the client as a generic 502.

## Known limitations

- **No authentication or rate limiting on the proxy.** Anyone who can reach the server can spend
  your Gemini quota. Do not expose it on a public interface (`HOST=0.0.0.0`) or deploy it without
  adding auth and rate limiting first.
- **The pose instruction is interpolated into the prompt.** It is length-limited, but a caller can
  still steer the model with free text (prompt injection affects only the generated image).
- **No security headers or CSP** are set on the static responses.
- **Remote default wardrobe images** are fetched from third-party hosts (see `wardrobe.ts`).
- This project was not covered by the portfolio security audit (November 2026); the points above
  come from a manual review of the current code.
