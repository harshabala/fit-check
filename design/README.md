# Fit-Check Design Capture

Complete OpenPencil design capture for **Fit-Check** (`design/fit-check.fig`), built from the repository's own tokens, motion, components, screens, and user flows using synthetic fixture data only.

## 100% Coverage Table

| Category | Inventory | `.fig` | Coverage | Notes |
|---|---|---|---|---|
| **Screens** | 12 | 12 | 100% | 10 desktop (`1440×900`) + 2 mobile (`390×844`) frames built from component instances |
| **Components** | 14 | 14 | 100% | 14 component sets on `Components` page with variable-bound fills, strokes, text, padding, and radii |
| **Variants / States** | 38 | 38 | 100% | All 38 variants/states combined via `combineAsVariants` and instantiated on `States` |
| **Flows** | 5 | 5 | 100% | 5 end-to-end user journeys on `Flows` joined with labelled `createConnector()` edges + clickable prototype |
| **Tokens & Motion** | 61 tokens, 3 keyframes, 8 motion | 61 tokens, 3 keyframes, 8 motion | 100% | Extracted from `index.css`, `index.html`, `App.tsx`, and `components/` with `file:line` citations |

## Strict Lint

```
openpencil lint design/fit-check.fig --preset strict
# Lint issues: 0 errors, 1203 warnings, 0 info
```

## Files

- `design/fit-check.fig` — 6-page OpenPencil file (`Tokens`, `Motion`, `Components`, `States`, `Screens`, `Flows`)
- `design/inventory.md` — Complete inventory of screens, components, states, flows, and modes with `file:line` citations
- `design/tokens.json` & `design/motion.json` — Extracted design tokens and motion specifications
- `design/fig.json` — OpenPencil build configuration
- `design/component-map.json` — Mapping of all 14 component sets and 12 screens to node IDs and source files
- `design/flows.json` & `design/prototype/index.html` — Clickable HTML prototype (9 linked screens, 11 links, 5 flows)
- `design/screenshots/*.png` — 0.5× PNG exports of all 6 pages

## Regenerate

```bash
# 1. Extract tokens & motion from source
python3 -I design/tools/extract_fitcheck_tokens.py .

# 2. Build initial Tokens & Motion pages
python3 -I design/tools/build_fig.py .

# 3. Build Components, States, Screens, Flows & component-map.json
node design/tools/build_full_fig.mjs

# 4. Lint, build clickable prototype, and export screenshots
openpencil lint design/fit-check.fig --preset strict
python3 -I design/tools/build_prototype.py .
for p in Tokens Motion Components States Screens Flows; do
  openpencil export design/fit-check.fig -f png --page "$p" -s 0.5 -o "design/screenshots/$(echo $p | tr '[:upper:]' '[:lower:]').png"
done
```
