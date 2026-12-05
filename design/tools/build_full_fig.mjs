import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const figPath = path.join(repo, 'design/fit-check.fig');
const tokensJson = JSON.parse(fs.readFileSync(path.join(repo, 'design/tokens.json'), 'utf8'));

function parsePx(val) {
  if (typeof val !== 'string') return null;
  const m = val.trim().match(/^(-?[\d.]+)px$/);
  if (m) return parseFloat(m[1]);
  const rem = val.trim().match(/^(-?[\d.]+)rem$/);
  if (rem) return parseFloat(rem[1]) * 16;
  return null;
}

const floatSpecs = [];
for (const [name, tok] of Object.entries(tokensJson.tokens || {})) {
  if (tok.$type !== 'dimension') continue;
  const px = parsePx(tok.$value);
  if (px !== null && px >= 0) {
    floatSpecs.push({ name: name.replace(/-/g, '/'), value: px });
  }
}

const pluginScript = String.raw`
const FLOAT_SPECS = __FLOAT_SPECS__;

await figma.loadFontAsync({ family: "Inter", style: "Regular" });
await figma.loadFontAsync({ family: "Inter", style: "Medium" });
await figma.loadFontAsync({ family: "Inter", style: "Semi Bold" });
await figma.loadFontAsync({ family: "Inter", style: "Bold" }).catch(() => {});

const cols = await figma.variables.getLocalVariableCollectionsAsync();
const col = cols.find(c => c.name.includes("Colour")) || cols[0];
const baseModeId = col.modes[0].modeId;

let allVars = await figma.variables.getLocalVariablesAsync();
const varByName = new Map(allVars.map(v => [v.name, v]));

// Ensure all float dimension variables exist in the collection
for (const spec of FLOAT_SPECS) {
  if (!varByName.has(spec.name)) {
    const v = figma.variables.createVariable(spec.name, col, "FLOAT");
    v.setValueForMode(baseModeId, spec.value);
    varByName.set(spec.name, v);
  }
}

const V = (names) => {
  for (const n of (Array.isArray(names) ? names : [names])) {
    if (varByName.has(n)) return varByName.get(n);
  }
  return null;
};

function parseHex(h) {
  const s = (h || "#FFFFFF").replace("#", "");
  const full = s.length === 3 ? s.split("").map(x => x + x).join("") : s.slice(0, 6);
  return {
    r: parseInt(full.slice(0, 2), 16) / 255,
    g: parseInt(full.slice(2, 4), 16) / 255,
    b: parseInt(full.slice(4, 6), 16) / 255,
  };
}

const bindPaint = (node, prop, varNames, fallbackHex = "#FFFFFF", opacity = 1) => {
  const v = V(varNames);
  let paint = { type: "SOLID", color: parseHex(fallbackHex), opacity };
  if (v) paint = figma.variables.setBoundVariableForPaint(paint, "color", v);
  node[prop] = [paint];
  // Re-apply opacity if paint was bound (OpenPencil 0.17 gotcha)
  if (opacity < 1 && node[prop] && node[prop][0]) {
    node[prop] = [{ ...node[prop][0], opacity }];
  }
};

const bindFloat = (node, field, varNames, fallbackVal) => {
  if (fallbackVal !== undefined) node[field] = fallbackVal;
  const v = V(varNames);
  if (v) {
    try { node.setBoundVariable(field, v); } catch {}
  }
};

function getOrReplacePage(name) {
  let p = figma.root.children.find(c => c.name === name);
  if (p) {
    for (const ch of [...p.children]) {
      try { ch.remove(); } catch {}
    }
  } else {
    p = figma.createPage();
    p.name = name;
  }
  return p;
}

for (const pn of ["Components", "States", "Screens", "Flows"]) {
  getOrReplacePage(pn);
}

function makeText(str, sizeVar, fallbackSize, colorVars, fallbackHex, weight = "Regular", maxW = null) {
  const t = figma.createText();
  t.fontName = { family: "Inter", style: weight };
  t.characters = String(str);
  bindFloat(t, "fontSize", sizeVar, fallbackSize);
  bindPaint(t, "fills", colorVars, fallbackHex);
  if (maxW) {
    t.textAutoResize = "HEIGHT";
    t.resize(maxW, Math.max(18, fallbackSize * 1.4));
  }
  return t;
}

function makeAutoFrame(name, dir = "VERTICAL", gapVar = ["space/2"], gapFallback = 8, padVar = ["space/3"], padFallback = 12) {
  const f = figma.createFrame();
  f.name = name;
  f.layoutMode = dir;
  f.primaryAxisSizingMode = "AUTO";
  f.counterAxisSizingMode = "AUTO";
  bindFloat(f, "itemSpacing", gapVar, gapFallback);
  bindFloat(f, "paddingTop", padVar, padFallback);
  bindFloat(f, "paddingBottom", padVar, padFallback);
  bindFloat(f, "paddingLeft", padVar, padFallback);
  bindFloat(f, "paddingRight", padVar, padFallback);
  f.fills = [];
  return f;
}

// ---------- 1. COMPONENTS PAGE (14 Component Sets, 38 Variants/States) ----------
const compPage = getOrReplacePage("Components");
await figma.setCurrentPageAsync(compPage);

const COMP_DEFS = [
  {
    name: "Button · Primary",
    source: "components/StartScreen.tsx:91,161; components/CurrentOutfitPanel.tsx:52",
    desc: "Primary dark CTA button (Upload Photo, Proceed to Styling, Add Garment)",
    variants: [
      { label: "State=Default", w: 220, h: 48, bg: ["bg-primary"], bgHex: "#111827", fg: ["ink-on-primary"], fgHex: "#FFFFFF", r: ["radius/md"], rVal: 6, text: "Upload Photo", weight: "Semi Bold" },
      { label: "State=Hover", w: 220, h: 48, bg: ["bg-primary-hover"], bgHex: "#374151", fg: ["ink-on-primary"], fgHex: "#FFFFFF", r: ["radius/md"], rVal: 6, text: "Proceed to Styling →", weight: "Semi Bold" },
      { label: "State=Disabled", w: 220, h: 48, bg: ["bg-surface-muted"], bgHex: "#F3F4F6", fg: ["ink-muted"], fgHex: "#4B5563", r: ["radius/md"], rVal: 6, text: "Add Garment", weight: "Semi Bold", op: 0.6 },
    ],
  },
  {
    name: "Button · Secondary",
    source: "components/StartScreen.tsx:155",
    desc: "Secondary neutral button (Use Different Photo)",
    variants: [
      { label: "State=Default", w: 190, h: 48, bg: ["bg-surface-elevated"], bgHex: "#E5E7EB", fg: ["ink-secondary"], fgHex: "#374151", r: ["radius/md"], rVal: 6, text: "Use Different Photo", weight: "Semi Bold" },
      { label: "State=Hover", w: 190, h: 48, bg: ["bg-surface-hover"], bgHex: "#D1D5DB", fg: ["ink-secondary"], fgHex: "#374151", r: ["radius/md"], rVal: 6, text: "Use Different Photo", weight: "Semi Bold" },
    ],
  },
  {
    name: "Button · Pill",
    source: "components/Canvas.tsx:75,150,161",
    desc: "Translucent floating pill button (Start Over, Pose Prev/Next)",
    variants: [
      { label: "State=Default", w: 132, h: 36, bg: ["bg-glass-subtle"], bgHex: "#FFFFFF", bgOp: 0.6, fg: ["ink-secondary"], fgHex: "#374151", stroke: ["border-strong"], strokeHex: "#D1D5DB", sw: 1, r: ["radius/full"], rVal: 9999, text: "↺ Start Over", weight: "Semi Bold" },
      { label: "State=Hover", w: 132, h: 36, bg: ["bg-canvas"], bgHex: "#FFFFFF", fg: ["ink-primary"], fgHex: "#111827", stroke: ["border-hover"], strokeHex: "#9CA3AF", sw: 1, r: ["radius/full"], rVal: 9999, text: "↺ Start Over", weight: "Semi Bold" },
      { label: "State=Active", w: 132, h: 36, bg: ["bg-canvas"], bgHex: "#FFFFFF", fg: ["ink-primary"], fgHex: "#111827", stroke: ["border-hover"], strokeHex: "#9CA3AF", sw: 1, r: ["radius/full"], rVal: 9999, text: "↺ Start Over (95%)", weight: "Semi Bold" },
      { label: "State=Disabled", w: 132, h: 36, bg: ["bg-glass-subtle"], bgHex: "#FFFFFF", bgOp: 0.5, fg: ["ink-subtle"], fgHex: "#6B7280", stroke: ["border-default"], strokeHex: "#E5E7EB", sw: 1, r: ["radius/full"], rVal: 9999, text: "‹ Prev Pose", weight: "Semi Bold", op: 0.5 },
    ],
  },
  {
    name: "Button · Pose Option",
    source: "components/Canvas.tsx:135; components/PosePanel.tsx:25",
    desc: "Pose selection item inside popover menu and PosePanel",
    variants: [
      { label: "State=Default", w: 118, h: 40, bg: ["bg-canvas"], bgHex: "#FFFFFF", fg: ["ink-strong"], fgHex: "#1F2937", stroke: ["border-default"], strokeHex: "#E5E7EB", sw: 1, r: ["radius/md"], rVal: 6, text: "3/4 View", weight: "Medium" },
      { label: "State=Hover", w: 118, h: 40, bg: ["bg-surface-elevated"], bgHex: "#E5E7EB", fg: ["ink-strong"], fgHex: "#1F2937", r: ["radius/md"], rVal: 6, text: "Side Profile", weight: "Medium" },
      { label: "State=Disabled", w: 118, h: 40, bg: ["bg-surface-elevated"], bgHex: "#E5E7EB", fg: ["ink-strong"], fgHex: "#1F2937", r: ["radius/md"], rVal: 6, text: "Full Frontal", weight: "Bold", op: 0.5 },
    ],
  },
  {
    name: "Button · Destructive Icon",
    source: "components/OutfitStack.tsx:37",
    desc: "Remove top garment layer icon button",
    variants: [
      { label: "State=Default", w: 36, h: 36, bg: ["bg-canvas"], bgHex: "#FFFFFF", fg: ["ink-subtle"], fgHex: "#6B7280", r: ["radius/md"], rVal: 6, text: "🗑", weight: "Regular" },
      { label: "State=Hover", w: 36, h: 36, bg: ["danger-bg-hover"], bgHex: "#FEF2F2", fg: ["danger-ink"], fgHex: "#B91C1C", r: ["radius/md"], rVal: 6, text: "🗑", weight: "Regular" },
    ],
  },
  {
    name: "Tab · Category",
    source: "components/WardrobeModal.tsx:107-119",
    desc: "Wardrobe category filter tab (All, Tops, Bottoms, Accessories)",
    variants: [
      { label: "State=Active", w: 84, h: 36, bg: ["bg-canvas"], bgHex: "#FFFFFF", fg: ["ink-strong"], fgHex: "#1F2937", stroke: ["border-active"], strokeHex: "#1F2937", sw: 2, r: ["radius/md"], rVal: 6, text: "All", weight: "Semi Bold" },
      { label: "State=Inactive", w: 84, h: 36, bg: ["bg-canvas"], bgHex: "#FFFFFF", fg: ["ink-subtle"], fgHex: "#6B7280", r: ["radius/md"], rVal: 6, text: "Tops", weight: "Semi Bold" },
      { label: "State=Hover", w: 84, h: 36, bg: ["bg-subtle"], bgHex: "#F9FAFB", fg: ["ink-secondary"], fgHex: "#374151", r: ["radius/md"], rVal: 6, text: "Bottoms", weight: "Semi Bold" },
      { label: "State=Focus", w: 96, h: 36, bg: ["bg-canvas"], bgHex: "#FFFFFF", fg: ["ink-strong"], fgHex: "#1F2937", stroke: ["border-active"], strokeHex: "#1F2937", sw: 2, r: ["radius/md"], rVal: 6, text: "Accessories", weight: "Semi Bold" },
    ],
  },
  {
    name: "Card · Garment",
    source: "components/WardrobeModal.tsx:126-143",
    desc: "Square wardrobe garment thumbnail card",
    variants: [
      { label: "State=Default", w: 96, h: 96, bg: ["bg-subtle"], bgHex: "#F9FAFB", fg: ["ink-strong"], fgHex: "#1F2937", stroke: ["border-default"], strokeHex: "#E5E7EB", sw: 1, r: ["radius/lg"], rVal: 8, text: "Gemini\nSweat", weight: "Medium" },
      { label: "State=Hover", w: 96, h: 96, bg: ["bg-overlay-card"], bgHex: "#000000", bgOp: 0.4, fg: ["ink-on-primary"], fgHex: "#FFFFFF", stroke: ["border-hover"], strokeHex: "#9CA3AF", sw: 1, r: ["radius/lg"], rVal: 8, text: "Gemini\nTee", weight: "Bold" },
      { label: "State=Active", w: 96, h: 96, bg: ["bg-primary"], bgHex: "#111827", bgOp: 0.7, fg: ["ink-on-primary"], fgHex: "#FFFFFF", stroke: ["border-active"], strokeHex: "#1F2937", sw: 2, r: ["radius/lg"], rVal: 8, text: "✓ Active", weight: "Bold" },
      { label: "State=Disabled", w: 96, h: 96, bg: ["bg-surface-muted"], bgHex: "#F3F4F6", fg: ["ink-muted"], fgHex: "#4B5563", stroke: ["border-default"], strokeHex: "#E5E7EB", sw: 1, r: ["radius/lg"], rVal: 8, text: "Cargo\nPants", weight: "Medium", op: 0.6 },
    ],
  },
  {
    name: "Card · Upload Tile",
    source: "components/WardrobeModal.tsx:145-149",
    desc: "Dashed square custom garment upload button",
    variants: [
      { label: "State=Default", w: 96, h: 96, bg: ["bg-canvas"], bgHex: "#FFFFFF", fg: ["ink-subtle"], fgHex: "#6B7280", stroke: ["border-strong"], strokeHex: "#D1D5DB", sw: 2, r: ["radius/lg"], rVal: 8, text: "↑ Upload", weight: "Medium" },
      { label: "State=Hover", w: 96, h: 96, bg: ["bg-subtle"], bgHex: "#F9FAFB", fg: ["ink-muted"], fgHex: "#4B5563", stroke: ["border-hover"], strokeHex: "#9CA3AF", sw: 2, r: ["radius/lg"], rVal: 8, text: "↑ Upload", weight: "Medium" },
      { label: "State=Disabled", w: 96, h: 96, bg: ["bg-surface-muted"], bgHex: "#F3F4F6", fg: ["ink-muted"], fgHex: "#4B5563", stroke: ["border-default"], strokeHex: "#E5E7EB", sw: 2, r: ["radius/lg"], rVal: 8, text: "↑ Upload", weight: "Medium", op: 0.6 },
    ],
  },
  {
    name: "Row · Outfit Layer",
    source: "components/OutfitStack.tsx:20-49",
    desc: "Numbered layer row in OutfitStack (Base Model or stacked garment)",
    variants: [
      { label: "State=Base", w: 300, h: 52, bg: ["bg-canvas"], bgHex: "#FFFFFF", fg: ["ink-strong"], fgHex: "#1F2937", stroke: ["border-default"], strokeHex: "#E5E7EB", sw: 1, r: ["radius/lg"], rVal: 8, text: "1   Base Model", weight: "Semi Bold" },
      { label: "State=Stacked", w: 300, h: 64, bg: ["bg-canvas"], bgHex: "#FFFFFF", fg: ["ink-strong"], fgHex: "#1F2937", stroke: ["border-default"], strokeHex: "#E5E7EB", sw: 1, r: ["radius/lg"], rVal: 8, text: "2   [img]  Gemini Sweat      🗑", weight: "Semi Bold" },
      { label: "State=Empty Hint", w: 300, h: 48, bg: ["bg-canvas"], bgHex: "#FFFFFF", fg: ["ink-subtle"], fgHex: "#6B7280", r: ["radius/md"], rVal: 6, text: "Your stacked items will appear here.", weight: "Regular" },
    ],
  },
  {
    name: "Compare · Slider",
    source: "components/ui/compare.tsx:24-243; components/StartScreen.tsx:173",
    desc: "Before/after comparison slider with indigo/cyan beam & handlebar",
    variants: [
      { label: "State=Default", w: 320, h: 420, bg: ["bg-surface-elevated"], bgHex: "#E5E7EB", fg: ["ink-primary"], fgHex: "#111827", stroke: ["border-default"], strokeHex: "#E5E7EB", sw: 1, r: ["radius/2xl"], rVal: 16, text: "Before  │  After  (50%)", weight: "Semi Bold" },
      { label: "State=Dragging", w: 320, h: 420, bg: ["bg-surface-elevated"], bgHex: "#E5E7EB", fg: ["ink-primary"], fgHex: "#111827", stroke: ["accent-compare-indigo"], strokeHex: "#6366F1", sw: 2, r: ["radius/2xl"], rVal: 16, text: "Before  │  After  (Dragging)", weight: "Semi Bold" },
      { label: "State=Generating", w: 320, h: 420, bg: ["bg-surface-elevated"], bgHex: "#E5E7EB", fg: ["ink-muted"], fgHex: "#4B5563", stroke: ["border-strong"], strokeHex: "#D1D5DB", sw: 2, r: ["radius/frame"], rVal: 20, text: "Generating model… (pulse)", weight: "Medium" },
    ],
  },
  {
    name: "Pose · Controls",
    source: "components/Canvas.tsx:118-170",
    desc: "Floating pose selector pill and 6-pose popover menu",
    variants: [
      { label: "State=Collapsed", w: 280, h: 48, bg: ["bg-glass-subtle"], bgHex: "#FFFFFF", bgOp: 0.6, fg: ["ink-strong"], fgHex: "#1F2937", stroke: ["border-strong"], strokeHex: "#D1D5DB", sw: 1, r: ["radius/full"], rVal: 9999, text: "‹   Full frontal view   ›", weight: "Semi Bold" },
      { label: "State=Menu Open", w: 280, h: 176, bg: ["bg-glass"], bgHex: "#FFFFFF", bgOp: 0.8, fg: ["ink-strong"], fgHex: "#1F2937", stroke: ["border-default"], strokeHex: "#E5E7EB", sw: 1, r: ["radius/xl"], rVal: 12, text: "Full frontal · 3/4 view · Side\nJumping · Walking · Leaning\n‹   Full frontal view   ›", weight: "Medium" },
    ],
  },
  {
    name: "Alert · Error Banner",
    source: "App.tsx:267-272",
    desc: "Left-bordered error alert banner in studio sidebar",
    variants: [
      { label: "State=Visible", w: 300, h: 72, bg: ["danger-bg"], bgHex: "#FEE2E2", fg: ["danger-ink"], fgHex: "#B91C1C", stroke: ["danger-border"], strokeHex: "#EF4444", sw: 2, r: ["radius/md"], rVal: 6, text: "Error\nFailed to apply garment. Please retry.", weight: "Medium" },
    ],
  },
  {
    name: "Overlay · Loading",
    source: "components/Canvas.tsx:101-111; App.tsx:288-299; components/LoadingOverlay.tsx:12-21",
    desc: "Frosted glass loading overlay with Spinner and serif message",
    variants: [
      { label: "Variant=Canvas", w: 320, h: 180, bg: ["bg-glass"], bgHex: "#FFFFFF", bgOp: 0.8, fg: ["ink-secondary"], fgHex: "#374151", stroke: ["border-default"], strokeHex: "#E5E7EB", sw: 1, r: ["radius/lg"], rVal: 8, text: "◌  Adding Gemini Sweat...", weight: "Medium" },
      { label: "Variant=Fullscreen Mobile", w: 320, h: 220, bg: ["bg-glass"], bgHex: "#FFFFFF", bgOp: 0.8, fg: ["ink-secondary"], fgHex: "#374151", stroke: ["border-default"], strokeHex: "#E5E7EB", sw: 1, r: ["radius/none", "radius/md"], rVal: 0, text: "◌  Changing pose...", weight: "Medium" },
    ],
  },
  {
    name: "Chrome · Header & Footer",
    source: "components/Header.tsx:8-19; components/Footer.tsx:21-63",
    desc: "Top sticky Header and bottom fixed Footer with remix suggestions",
    variants: [
      { label: "Part=Header", w: 480, h: 64, bg: ["bg-canvas"], bgHex: "#FFFFFF", fg: ["ink-strong"], fgHex: "#1F2937", stroke: ["border-default"], strokeHex: "#E5E7EB", sw: 1, r: ["radius/md"], rVal: 0, text: "👕  Virtual Try-On", weight: "Bold" },
      { label: "Part=Footer", w: 480, h: 44, bg: ["bg-glass"], bgHex: "#FFFFFF", bgOp: 0.8, fg: ["ink-muted"], fgHex: "#4B5563", stroke: ["border-default"], strokeHex: "#E5E7EB", sw: 1, r: ["radius/md"], rVal: 0, text: "Created by @ammaar      Remix idea: Generate a shareable lookbook.", weight: "Regular" },
    ],
  },
];

const setByName = {};
const compMap = { components: {}, screens: {} };

const compHeader = makeAutoFrame("Components Header", "VERTICAL", ["space/1"], 4, ["space/4"], 16);
compHeader.x = 40; compHeader.y = 24;
compHeader.appendChild(makeText("Fit-Check — Component Library (14 sets, 38 variants/states)", ["text/xl"], 20, ["ink-primary"], "#111827", "Bold"));
compHeader.appendChild(makeText("All fills, strokes, text, spacing and radii bound to Fit-Check Colour & Dimension variables.", ["text/sm"], 14, ["ink-muted"], "#4B5563"));
compPage.appendChild(compHeader);

let cx = 40, cy = 120, rowMaxH = 0;
for (const def of COMP_DEFS) {
  const variantComps = [];
  for (const v of def.variants) {
    const c = figma.createComponent();
    c.name = v.label;
    c.description = "source: " + def.source + " — " + def.desc;
    c.layoutMode = "HORIZONTAL";
    c.primaryAxisAlignItems = "CENTER";
    c.counterAxisAlignItems = "CENTER";
    c.primaryAxisSizingMode = "FIXED";
    c.counterAxisSizingMode = "FIXED";
    c.resize(v.w, v.h);
    bindFloat(c, "paddingLeft", ["space/3"], 12);
    bindFloat(c, "paddingRight", ["space/3"], 12);
    bindFloat(c, "paddingTop", ["space/2"], 8);
    bindFloat(c, "paddingBottom", ["space/2"], 8);
    bindFloat(c, "cornerRadius", v.r || ["radius/md"], v.rVal ?? 6);
    if (v.bg) bindPaint(c, "fills", v.bg, v.bgHex || "#FFFFFF", v.bgOp ?? 1);
    else c.fills = [];
    if (v.stroke) {
      bindPaint(c, "strokes", v.stroke, v.strokeHex || "#E5E7EB", 1);
      c.strokeWeight = v.sw || 1;
    }
    if (v.op !== undefined) c.opacity = v.op;
    const lbl = makeText(v.text, ["text/sm"], 14, v.fg || ["ink-primary"], v.fgHex || "#111827", v.weight || "Medium");
    c.appendChild(lbl);
    compPage.appendChild(c);
    variantComps.push(c);
  }
  let cs;
  if (variantComps.length > 1) {
    cs = figma.combineAsVariants(variantComps, compPage);
  } else {
    cs = variantComps[0];
  }
  cs.name = def.name;
  cs.description = "source: " + def.source + " — " + def.desc;
  cs.x = cx;
  cs.y = cy;
  setByName[def.name] = cs;
  compMap.components[def.name] = { id: cs.id, source: def.source, variants: def.variants.length };

  cx += Math.max(cs.width, 240) + 48;
  if (cs.height > rowMaxH) rowMaxH = cs.height;
  if (cx > 1800) {
    cx = 40;
    cy += rowMaxH + 64;
    rowMaxH = 0;
  }
}

// ---------- 2. STATES PAGE (14 rows, 38 instances) ----------
const statesPage = getOrReplacePage("States");
await figma.setCurrentPageAsync(statesPage);

const stHeader = makeAutoFrame("States Header", "VERTICAL", ["space/1"], 4, ["space/4"], 16);
stHeader.x = 40; stHeader.y = 24;
stHeader.appendChild(makeText("Fit-Check — Component States Matrix (14 rows, 38 live instances)", ["text/xl"], 20, ["ink-primary"], "#111827", "Bold"));
stHeader.appendChild(makeText("Every row renders live instances of each component set across all states.", ["text/sm"], 14, ["ink-muted"], "#4B5563"));
statesPage.appendChild(stHeader);

let sy = 120;
for (const def of COMP_DEFS) {
  const row = makeAutoFrame("Row · " + def.name, "VERTICAL", ["space/2"], 8, ["space/3"], 12);
  row.x = 40;
  row.y = sy;
  bindPaint(row, "fills", ["bg-subtle"], "#F9FAFB");
  bindPaint(row, "strokes", ["border-default"], "#E5E7EB");
  row.strokeWeight = 1;
  bindFloat(row, "cornerRadius", ["radius/lg"], 8);

  const titleLine = makeAutoFrame("Label · " + def.name, "HORIZONTAL", ["space/3"], 12, ["space/1"], 4);
  titleLine.appendChild(makeText(def.name, ["text/base"], 16, ["ink-primary"], "#111827", "Semi Bold"));
  titleLine.appendChild(makeText(def.source, ["text/xs"], 12, ["ink-subtle"], "#6B7280"));
  row.appendChild(titleLine);

  const strip = makeAutoFrame("Strip · " + def.name, "HORIZONTAL", ["space/4"], 16, ["space/1"], 4);
  const cs = setByName[def.name];
  const children = cs.type === "COMPONENT_SET" ? cs.children : [cs];
  for (const variant of children) {
    const cell = makeAutoFrame("Cell · " + variant.name, "VERTICAL", ["space/1"], 4, ["space/1"], 4);
    cell.counterAxisAlignItems = "CENTER";
    const inst = variant.createInstance();
    cell.appendChild(inst);
    cell.appendChild(makeText(variant.name, ["text/xs"], 12, ["ink-muted"], "#4B5563"));
    strip.appendChild(cell);
  }
  row.appendChild(strip);
  statesPage.appendChild(row);
  sy += row.height + 24;
}

// ---------- 3. SCREENS PAGE (12 Screens built from instances) ----------
const screensPage = getOrReplacePage("Screens");
await figma.setCurrentPageAsync(screensPage);

const scHeader = makeAutoFrame("Screens Header", "VERTICAL", ["space/1"], 4, ["space/4"], 16);
scHeader.x = 40; scHeader.y = 24;
scHeader.appendChild(makeText("Fit-Check — All Screens & States (12 screens, synthetic fixture data)", ["text/xl"], 20, ["ink-primary"], "#111827", "Bold"));
scHeader.appendChild(makeText("Built from live component instances; desktop 1440×900 and mobile 390×844.", ["text/sm"], 14, ["ink-muted"], "#4B5563"));
screensPage.appendChild(scHeader);

function instOf(compName, variantMatch = null) {
  const cs = setByName[compName];
  if (!cs) return null;
  if (cs.type === "COMPONENT_SET") {
    const v = variantMatch ? (cs.children.find(c => c.name.includes(variantMatch)) || cs.children[0]) : cs.children[0];
    return v.createInstance();
  }
  return cs.createInstance();
}

function makeScreenFrame(title, w, h, bgVar = ["bg-canvas"], bgHex = "#FFFFFF") {
  const f = figma.createFrame();
  f.name = title;
  f.resize(w, h);
  f.layoutMode = "NONE";
  bindPaint(f, "fills", bgVar, bgHex);
  bindPaint(f, "strokes", ["border-default"], "#E5E7EB");
  f.strokeWeight = 1;
  bindFloat(f, "cornerRadius", ["radius/xl"], 12);
  return f;
}

function buildStartScreen(title, source, mode) {
  const f = makeScreenFrame(title, 1440, 900, ["bg-subtle"], "#F9FAFB");
  f.description = "source: " + source;

  const left = makeAutoFrame("Hero Column", "VERTICAL", ["space/4"], 16, ["space/8"], 32);
  left.x = 120; left.y = 180;
  if (mode === "uploader" || mode === "uploader-error") {
    left.appendChild(makeText("Create Your Model\nfor Any Look.", ["text/5xl"], 48, ["ink-primary"], "#111827", "Bold", 520));
    left.appendChild(makeText("Ever wondered how an outfit would look on you? Stop guessing. Upload a photo and see for yourself.", ["text/lg"], 18, ["ink-muted"], "#4B5563", "Regular", 500));
    const btn = instOf("Button · Primary", "State=Default");
    if (btn) left.appendChild(btn);
    left.appendChild(makeText("Select a clear, full-body photo. Face-only photos also work.", ["text/sm"], 14, ["ink-subtle"], "#6B7280", "Regular", 480));
    if (mode === "uploader-error") {
      left.appendChild(makeText("Please select an image file.", ["text/sm"], 14, ["danger-ink"], "#B91C1C", "Medium"));
    }
  } else {
    left.appendChild(makeText("The New You", ["text/5xl"], 48, ["ink-primary"], "#111827", "Bold", 480));
    left.appendChild(makeText("Drag the slider to see your transformation.", ["text/base"], 16, ["ink-muted"], "#4B5563", "Regular", 480));
    if (mode === "generating") {
      left.appendChild(makeText("◌  Generating your model...", ["text/lg"], 18, ["ink-secondary"], "#374151", "Medium"));
    } else if (mode === "ready") {
      const row = makeAutoFrame("CTA Row", "HORIZONTAL", ["space/4"], 16, ["space/1"], 4);
      const b1 = instOf("Button · Secondary", "State=Default");
      const b2 = instOf("Button · Primary", "State=Hover");
      if (b1) row.appendChild(b1);
      if (b2) row.appendChild(b2);
      left.appendChild(row);
    } else if (mode === "gen-error") {
      left.appendChild(makeText("Generation Failed", ["text/base"], 16, ["danger-text"], "#DC2626", "Semi Bold"));
      left.appendChild(makeText("Failed to create model. Please try again.", ["text/sm"], 14, ["danger-text"], "#DC2626", "Regular"));
      left.appendChild(makeText("Try Again", ["text/sm"], 14, ["ink-secondary"], "#374151", "Semi Bold"));
    }
  }
  f.appendChild(left);

  const slider = instOf("Compare · Slider", mode === "generating" ? "State=Generating" : "State=Default");
  if (slider) {
    slider.x = 840; slider.y = 180;
    f.appendChild(slider);
  }

  const footer = instOf("Chrome · Header & Footer", "Part=Footer");
  if (footer) {
    footer.resize(1440, 44);
    footer.x = 0; footer.y = 856;
    f.appendChild(footer);
  }
  return f;
}

function buildStudioDesktop(title, source, opts = {}) {
  const f = makeScreenFrame(title, 1440, 900, ["bg-canvas"], "#FFFFFF");
  f.description = "source: " + source;

  // Left Canvas area (1056 x 856)
  const canvasBox = makeScreenFrame("Canvas Area", 1056, 856, ["bg-canvas"], "#FFFFFF");
  canvasBox.x = 0; canvasBox.y = 0;
  canvasBox.strokes = [];

  const startOver = instOf("Button · Pill", "State=Default");
  if (startOver) { startOver.x = 24; startOver.y = 24; canvasBox.appendChild(startOver); }

  // Model placeholder frame
  const modelCard = makeScreenFrame("Model Image · Studio Fixture", 400, 600, ["bg-subtle"], "#F9FAFB");
  modelCard.x = 328; modelCard.y = 96;
  const modelLbl = makeText("Studio Model\n(Synthetic Fixture)", ["text/lg"], 18, ["ink-muted"], "#4B5563", "Medium");
  modelLbl.x = 120; modelLbl.y = 276;
  modelCard.appendChild(modelLbl);
  canvasBox.appendChild(modelCard);

  if (opts.loading) {
    const ov = instOf("Overlay · Loading", "Variant=Canvas");
    if (ov) { ov.resize(1056, 856); ov.x = 0; ov.y = 0; canvasBox.appendChild(ov); }
  } else {
    const poseCtrl = instOf("Pose · Controls", opts.poseOpen ? "State=Menu Open" : "State=Collapsed");
    if (poseCtrl) {
      poseCtrl.x = 388;
      poseCtrl.y = opts.poseOpen ? 640 : 768;
      canvasBox.appendChild(poseCtrl);
    }
  }
  f.appendChild(canvasBox);

  // Right Sidebar (384 x 856)
  const sidebar = makeAutoFrame("Studio Sidebar", "VERTICAL", ["space/6"], 24, ["space/6"], 24);
  sidebar.primaryAxisSizingMode = "FIXED";
  sidebar.counterAxisSizingMode = "FIXED";
  sidebar.resize(384, 856);
  sidebar.x = 1056; sidebar.y = 0;
  bindPaint(sidebar, "fills", ["bg-glass"], "#FFFFFF", 0.8);
  bindPaint(sidebar, "strokes", ["border-default"], "#E5E7EB");
  sidebar.strokeWeight = 1;

  if (opts.error) {
    const err = instOf("Alert · Error Banner", "State=Visible");
    if (err) sidebar.appendChild(err);
  }

  // OutfitStack
  const stackSec = makeAutoFrame("OutfitStack Section", "VERTICAL", ["space/2"], 8, ["space/1"], 4);
  stackSec.appendChild(makeText("Outfit Stack", ["text/xl"], 20, ["ink-strong"], "#1F2937", "Semi Bold"));
  const r1 = instOf("Row · Outfit Layer", "State=Base");
  const r2 = instOf("Row · Outfit Layer", "State=Stacked");
  if (r1) stackSec.appendChild(r1);
  if (r2) stackSec.appendChild(r2);
  sidebar.appendChild(stackSec);

  // WardrobePanel
  const wardSec = makeAutoFrame("Wardrobe Section", "VERTICAL", ["space/3"], 12, ["space/1"], 4);
  wardSec.appendChild(makeText("Wardrobe", ["text/xl"], 20, ["ink-strong"], "#1F2937", "Semi Bold"));
  const tabs = makeAutoFrame("Category Tabs", "HORIZONTAL", ["space/1"], 4, ["space/1"], 4);
  const t1 = instOf("Tab · Category", "State=Active");
  const t2 = instOf("Tab · Category", "State=Inactive");
  const t3 = instOf("Tab · Category", "State=Hover");
  if (t1) tabs.appendChild(t1);
  if (t2) tabs.appendChild(t2);
  if (t3) tabs.appendChild(t3);
  wardSec.appendChild(tabs);

  const gridRow1 = makeAutoFrame("Wardrobe Row 1", "HORIZONTAL", ["space/3"], 12, ["space/1"], 4);
  const g1 = instOf("Card · Garment", "State=Active");
  const g2 = instOf("Card · Garment", "State=Default");
  const g3 = instOf("Card · Upload Tile", "State=Default");
  if (g1) gridRow1.appendChild(g1);
  if (g2) gridRow1.appendChild(g2);
  if (g3) gridRow1.appendChild(g3);
  wardSec.appendChild(gridRow1);
  sidebar.appendChild(wardSec);

  f.appendChild(sidebar);

  const footer = instOf("Chrome · Header & Footer", "Part=Footer");
  if (footer) {
    footer.resize(1440, 44);
    footer.x = 0; footer.y = 856;
    f.appendChild(footer);
  }
  return f;
}

function buildStudioMobile(title, source, collapsed = false) {
  const f = makeScreenFrame(title, 390, 844, ["bg-canvas"], "#FFFFFF");
  f.description = "source: " + source;

  const startOver = instOf("Button · Pill", "State=Default");
  if (startOver) { startOver.x = 16; startOver.y = 16; f.appendChild(startOver); }

  const modelCard = makeScreenFrame("Model Image · Mobile", 320, 480, ["bg-subtle"], "#F9FAFB");
  modelCard.x = 35; modelCard.y = 72;
  const lbl = makeText("Studio Model\n(Mobile View)", ["text/base"], 16, ["ink-muted"], "#4B5563", "Medium");
  lbl.x = 100; lbl.y = 220;
  modelCard.appendChild(lbl);
  f.appendChild(modelCard);

  if (collapsed) {
    const ov = instOf("Overlay · Loading", "Variant=Fullscreen Mobile");
    if (ov) { ov.resize(390, 844); ov.x = 0; ov.y = 0; f.appendChild(ov); }
  } else {
    const sheet = makeAutoFrame("Mobile Bottom Sheet", "VERTICAL", ["space/3"], 12, ["space/4"], 16);
    sheet.primaryAxisSizingMode = "FIXED";
    sheet.counterAxisSizingMode = "FIXED";
    sheet.resize(390, 420);
    sheet.x = 0; sheet.y = 424;
    bindPaint(sheet, "fills", ["bg-glass"], "#FFFFFF", 0.9);
    bindPaint(sheet, "strokes", ["border-default"], "#E5E7EB");
    sheet.strokeWeight = 1;
    sheet.appendChild(makeText("⌄  Collapse Panel", ["text/xs"], 12, ["ink-subtle"], "#6B7280", "Medium"));
    sheet.appendChild(makeText("Outfit Stack", ["text/lg"], 18, ["ink-strong"], "#1F2937", "Semi Bold"));
    const r1 = instOf("Row · Outfit Layer", "State=Stacked");
    if (r1) sheet.appendChild(r1);
    const gRow = makeAutoFrame("Mobile Wardrobe Row", "HORIZONTAL", ["space/3"], 12, ["space/1"], 4);
    const g1 = instOf("Card · Garment", "State=Active");
    const g2 = instOf("Card · Garment", "State=Default");
    const g3 = instOf("Card · Upload Tile", "State=Default");
    if (g1) gRow.appendChild(g1);
    if (g2) gRow.appendChild(g2);
    if (g3) gRow.appendChild(g3);
    sheet.appendChild(gRow);
    f.appendChild(sheet);
  }
  return f;
}

function buildWardrobeModalScreen(title, source) {
  const f = makeScreenFrame(title, 1440, 900, ["bg-scrim"], "#000000", 0.5);
  f.description = "source: " + source;
  const modal = makeAutoFrame("Add Garment Dialog", "VERTICAL", ["space/4"], 16, ["space/6"], 24);
  modal.x = 384; modal.y = 180;
  bindPaint(modal, "fills", ["bg-canvas"], "#FFFFFF");
  bindPaint(modal, "strokes", ["border-default"], "#E5E7EB");
  modal.strokeWeight = 1;
  bindFloat(modal, "cornerRadius", ["radius/2xl"], 16);

  modal.appendChild(makeText("Add Garment                                                       ✕", ["text/2xl"], 24, ["ink-strong"], "#1F2937", "Semi Bold"));
  const row = makeAutoFrame("Modal Wardrobe Grid", "HORIZONTAL", ["space/4"], 16, ["space/2"], 8);
  for (const st of ["State=Active", "State=Default", "State=Hover", "State=Disabled"]) {
    const g = instOf("Card · Garment", st);
    if (g) row.appendChild(g);
  }
  const up = instOf("Card · Upload Tile", "State=Default");
  if (up) row.appendChild(up);
  modal.appendChild(row);
  f.appendChild(modal);
  return f;
}

const SCREEN_BUILDERS = [
  { name: "Screen / Start Uploader", source: "App.tsx:219-230; components/StartScreen.tsx:71-110", fn: () => buildStartScreen("Screen / Start Uploader", "App.tsx:219-230", "uploader") },
  { name: "Screen / Start Uploader Error", source: "components/StartScreen.tsx:25-27,98", fn: () => buildStartScreen("Screen / Start Uploader Error", "components/StartScreen.tsx:98", "uploader-error") },
  { name: "Screen / Model Generating", source: "components/StartScreen.tsx:112-183", fn: () => buildStartScreen("Screen / Model Generating", "components/StartScreen.tsx:131-180", "generating") },
  { name: "Screen / Model Ready", source: "components/StartScreen.tsx:147-168", fn: () => buildStartScreen("Screen / Model Ready", "components/StartScreen.tsx:147-168", "ready") },
  { name: "Screen / Model Generation Error", source: "components/StartScreen.tsx:138-144", fn: () => buildStartScreen("Screen / Model Generation Error", "components/StartScreen.tsx:138-144", "gen-error") },
  { name: "Screen / Dressing Studio (Desktop)", source: "App.tsx:232-285", fn: () => buildStudioDesktop("Screen / Dressing Studio (Desktop)", "App.tsx:232-285") },
  { name: "Screen / Dressing Studio (Loading)", source: "components/Canvas.tsx:100-112", fn: () => buildStudioDesktop("Screen / Dressing Studio (Loading)", "components/Canvas.tsx:100-112", { loading: true }) },
  { name: "Screen / Dressing Studio (Pose Menu Open)", source: "components/Canvas.tsx:118-170", fn: () => buildStudioDesktop("Screen / Dressing Studio (Pose Menu Open)", "components/Canvas.tsx:118-170", { poseOpen: true }) },
  { name: "Screen / Dressing Studio (Error)", source: "App.tsx:267-272", fn: () => buildStudioDesktop("Screen / Dressing Studio (Error)", "App.tsx:267-272", { error: true }) },
  { name: "Screen / Dressing Studio (Mobile Expanded)", source: "App.tsx:255-284", fn: () => buildStudioMobile("Screen / Dressing Studio (Mobile Expanded)", "App.tsx:255-284", false) },
  { name: "Screen / Dressing Studio (Mobile Collapsed & Loading)", source: "App.tsx:256,287-300", fn: () => buildStudioMobile("Screen / Dressing Studio (Mobile Collapsed & Loading)", "App.tsx:287-300", true) },
  { name: "Screen / Wardrobe Modal (Standalone)", source: "components/WardrobeSheet.tsx:60-118", fn: () => buildWardrobeModalScreen("Screen / Wardrobe Modal (Standalone)", "components/WardrobeSheet.tsx:60-118") },
];

const screenFrameByName = {};
let scX = 40, scY = 120, scRowH = 0;
for (let i = 0; i < SCREEN_BUILDERS.length; i++) {
  const sb = SCREEN_BUILDERS[i];
  const node = sb.fn();
  node.x = scX;
  node.y = scY;
  screensPage.appendChild(node);
  screenFrameByName[sb.name] = node;
  compMap.screens[sb.name] = { id: node.id, source: sb.source };

  scX += node.width + 80;
  if (node.height > scRowH) scRowH = node.height;
  if ((i + 1) % 3 === 0) {
    scX = 40;
    scY += scRowH + 100;
    scRowH = 0;
  }
}

// ---------- 4. FLOWS PAGE (5 Flows with Connectors) ----------
const flowsPage = getOrReplacePage("Flows");
await figma.setCurrentPageAsync(flowsPage);

const flHeader = makeAutoFrame("Flows Header", "VERTICAL", ["space/1"], 4, ["space/4"], 16);
flHeader.x = 40; flHeader.y = 24;
flHeader.appendChild(makeText("Fit-Check — User Flows (5 journeys, connected screen steps)", ["text/xl"], 20, ["ink-primary"], "#111827", "Bold"));
flHeader.appendChild(makeText("Screen steps joined left-to-right with labelled createConnector() edges.", ["text/sm"], 14, ["ink-muted"], "#4B5563"));
flowsPage.appendChild(flHeader);

const FLOW_DEFS = [
  { name: "Flow 1 · Onboarding & Model Creation", steps: [
    { screen: "Screen / Start Uploader", action: "Upload Photo" },
    { screen: "Screen / Model Generating", action: "AI generates model" },
    { screen: "Screen / Model Ready", action: "Proceed to Styling" },
    { screen: "Screen / Dressing Studio (Desktop)", action: "" },
  ]},
  { name: "Flow 2 · Model Generation Error Recovery", steps: [
    { screen: "Screen / Start Uploader", action: "Upload invalid/failed photo" },
    { screen: "Screen / Model Generating", action: "API error" },
    { screen: "Screen / Model Generation Error", action: "Try Again" },
    { screen: "Screen / Start Uploader", action: "" },
  ]},
  { name: "Flow 3 · Garment Try-On & Layer Stack", steps: [
    { screen: "Screen / Dressing Studio (Desktop)", action: "Select garment card" },
    { screen: "Screen / Dressing Studio (Loading)", action: "Virtual try-on complete" },
    { screen: "Screen / Dressing Studio (Desktop)", action: "" },
  ]},
  { name: "Flow 4 · Pose Variation", steps: [
    { screen: "Screen / Dressing Studio (Desktop)", action: "Hover pose pill" },
    { screen: "Screen / Dressing Studio (Pose Menu Open)", action: "Select pose" },
    { screen: "Screen / Dressing Studio (Loading)", action: "Pose generated" },
    { screen: "Screen / Dressing Studio (Desktop)", action: "" },
  ]},
  { name: "Flow 5 · Mobile Sheet & Start Over", steps: [
    { screen: "Screen / Dressing Studio (Mobile Expanded)", action: "Collapse sheet / trigger action" },
    { screen: "Screen / Dressing Studio (Mobile Collapsed & Loading)", action: "Tap Start Over" },
    { screen: "Screen / Start Uploader", action: "" },
  ]},
];

let fy = 120;
for (const flow of FLOW_DEFS) {
  const title = makeText(flow.name, ["text/lg"], 18, ["ink-primary"], "#111827", "Semi Bold");
  title.x = 40; title.y = fy;
  flowsPage.appendChild(title);

  let fx = 40;
  const stepY = fy + 36;
  const stepNodes = [];
  let maxStepH = 0;

  for (const st of flow.steps) {
    const srcFrame = screenFrameByName[st.screen];
    const card = srcFrame ? srcFrame.clone() : makeAutoFrame("Step · " + st.screen, "VERTICAL");
    // Scale down large desktop screens to 0.4x on Flows page for readability
    const scale = 0.4;
    if (srcFrame) {
      card.resize(Math.round(srcFrame.width * scale), Math.round(srcFrame.height * scale));
    }
    card.name = "FlowStep · " + st.screen.replace("Screen / ", "");
    card.x = fx;
    card.y = stepY;
    flowsPage.appendChild(card);
    stepNodes.push({ node: card, action: st.action });
    fx += card.width + 140;
    if (card.height > maxStepH) maxStepH = card.height;
  }

  for (let i = 0; i < stepNodes.length - 1; i++) {
    const a = stepNodes[i];
    const b = stepNodes[i + 1];
    const conn = figma.createConnector();
    conn.name = "Edge · " + (a.action || "Next");
    conn.connectorStart = { endpointNodeId: a.node.id, magnet: "RIGHT" };
    conn.connectorEnd = { endpointNodeId: b.node.id, magnet: "LEFT" };
    conn.connectorLineType = "ELBOWED";
    conn.connectorEndStrokeCap = "ARROW_EQUILATERAL";
    if (a.action && conn.text) {
      try { conn.text.characters = a.action; } catch {}
    }
    flowsPage.appendChild(conn);
  }
  fy = stepY + maxStepH + 80;
}

console.log(JSON.stringify({
  componentSets: Object.keys(setByName).length,
  screens: SCREEN_BUILDERS.length,
  flows: FLOW_DEFS.length,
  compMap
}));
`;

const out = execFileSync('openpencil', ['eval', figPath, '-w', '--stdin'], {
  input: pluginScript.replace('__FLOAT_SPECS__', JSON.stringify(floatSpecs)),
  encoding: 'utf8',
  maxBuffer: 20 * 1024 * 1024,
});

// Parse last JSON line from stdout for component-map.json
const lines = out.trim().split('\n');
const summary = JSON.parse(lines[lines.length - 1]);
fs.writeFileSync(path.join(repo, 'design/component-map.json'), JSON.stringify(summary.compMap, null, 2) + '\n');
console.log('Built fit-check.fig:', summary.componentSets, 'component sets,', summary.screens, 'screens,', summary.flows, 'flows');
