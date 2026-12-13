# Notice

Fit Check started from the **"Fit Check" virtual try-on app template published in Google AI Studio**
(the in-app footer credits its author, [@ammaar](https://x.com/ammaar)). Source files inherited from that template
carry an `SPDX-License-Identifier: Apache-2.0` header.

## Licensing

- Files that carry an `SPDX-License-Identifier: Apache-2.0` header (including code derived from the
  upstream template) remain under the **Apache License 2.0**. The full text is in
  [`LICENSE-APACHE-2.0`](LICENSE-APACHE-2.0).
- Original additions and modifications in this repository (for example the `tests/` suite, the
  `design/` capture, CI and project documentation) are released under the **MIT License**, see
  [`LICENSE`](LICENSE).

## Notable changes from the upstream template

- The Gemini API key was moved out of the browser bundle into a small server-side proxy
  (`server/index.mjs`); the client calls `/api/gemini/*` (`services/geminiService.ts`).
- Prompts now live on the server; the proxy adds input validation, a request size limit and a
  production static file server for `dist/`.
- Added a Vitest test suite, CI workflow and an OpenPencil design capture under `design/`.

## Third-party assets

The default wardrobe (`wardrobe.ts`) loads garment images from remote URLs hosted by the upstream
template author (`raw.githubusercontent.com/ammaarreshi/...` and `storage.googleapis.com/gemini-95-icons/...`).
They are not included in this repository.
