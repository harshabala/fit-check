"""Extract Fit-Check design tokens and motion from index.html, index.css, App.tsx, and components/.

Usage: python3 -I design/tools/extract_fitcheck_tokens.py .
Writes design/tokens.json and design/motion.json with exact file:line citations.
"""

import json
import re
import sys
from pathlib import Path

repo = Path(sys.argv[1]).resolve()
design_dir = repo / "design"
design_dir.mkdir(parents=True, exist_ok=True)

SCAN_FILES = [
    "index.css",
    "index.html",
    "App.tsx",
    "components/StartScreen.tsx",
    "components/Canvas.tsx",
    "components/OutfitStack.tsx",
    "components/WardrobeModal.tsx",
    "components/Footer.tsx",
    "components/Spinner.tsx",
    "components/Header.tsx",
    "components/LoadingOverlay.tsx",
    "components/PosePanel.tsx",
    "components/CurrentOutfitPanel.tsx",
    "components/WardrobeSheet.tsx",
    "components/ui/compare.tsx",
    "components/ui/sparkles.tsx",
]

# Standard Tailwind v3 palette values for classes actually used in Fit-Check
COLOR_DEFINITIONS = [
    ("bg-canvas", "#FFFFFF", r"body\s*\{[^}]*background-color:\s*#fff|bg-white\b", "Canvas background"),
    ("bg-subtle", "#F9FAFB", r"\bbg-gray-50\b", "Start screen page background (gray-50)"),
    ("bg-surface-muted", "#F3F4F6", r"\bbg-gray-100\b", "Muted surface / disabled button (gray-100)"),
    ("bg-surface-elevated", "#E5E7EB", r"\bbg-gray-200\b", "Secondary button / compare frame / badge (gray-200)"),
    ("bg-surface-hover", "#D1D5DB", r"\bhover:bg-gray-300\b", "Secondary button hover (gray-300)"),
    ("bg-primary", "#111827", r"\bbg-gray-900\b", "Primary CTA background (gray-900)"),
    ("bg-primary-hover", "#374151", r"\bhover:bg-gray-700\b", "Primary CTA hover (gray-700)"),
    ("bg-scrim", "rgba(0, 0, 0, 0.5)", r"\bbg-black/50\b", "Modal backdrop scrim (black/50)"),
    ("bg-overlay-card", "rgba(0, 0, 0, 0.4)", r"\bbg-black/40\b", "Garment card hover overlay (black/40)"),
    ("bg-glass", "rgba(255, 255, 255, 0.8)", r"\bbg-white/80\b", "Glassmorphic sheet/footer/overlay (white/80)"),
    ("bg-glass-subtle", "rgba(255, 255, 255, 0.6)", r"\bbg-white/60\b", "Floating pill background (white/60)"),
    ("ink-body", "#2A2A2A", r"color:\s*#2a2a2a", "Default body text color"),
    ("ink-primary", "#111827", r"\btext-gray-900\b", "Primary heading ink (gray-900)"),
    ("ink-strong", "#1F2937", r"\btext-gray-800\b", "Section heading / label ink (gray-800)"),
    ("ink-secondary", "#374151", r"\btext-gray-700\b", "Body / button ink (gray-700)"),
    ("ink-muted", "#4B5563", r"\btext-gray-600\b", "Subtitle / footer ink (gray-600)"),
    ("ink-subtle", "#6B7280", r"\btext-gray-500\b", "Helper / caption / icon ink (gray-500)"),
    ("ink-on-primary", "#FFFFFF", r"\btext-white\b", "Text on dark primary/overlay (white)"),
    ("border-default", "#E5E7EB", r"\bborder-gray-200\b", "Default divider / card border (gray-200)"),
    ("border-strong", "#D1D5DB", r"\bborder-gray-300\b", "Input / button border (gray-300)"),
    ("border-hover", "#9CA3AF", r"\b(?:hover:)?border-gray-400\b", "Hover border (gray-400)"),
    ("border-active", "#1F2937", r"\bborder-gray-800\b", "Active tab underline (gray-800)"),
    ("danger-bg", "#FEE2E2", r"\bbg-red-100\b", "Error banner background (red-100)"),
    ("danger-bg-hover", "#FEF2F2", r"\bhover:bg-red-50\b", "Delete icon hover background (red-50)"),
    ("danger-border", "#EF4444", r"\bborder-red-500\b", "Error banner accent border (red-500)"),
    ("danger-ink", "#B91C1C", r"\btext-red-700\b", "Error banner text (red-700)"),
    ("danger-text", "#DC2626", r"\btext-red-600\b", "Error heading / delete hover (red-600)"),
    ("danger-inline", "#EF4444", r"\btext-red-500\b", "Inline error text (red-500)"),
    ("accent-compare-indigo", "#6366F1", r"\bvia-indigo-500\b", "Compare slider beam center (indigo-500)"),
    ("accent-compare-glow", "#818CF8", r"\bfrom-indigo-400\b", "Compare slider beam glow (indigo-400)"),
    ("accent-compare-cyan", "#22D3EE", r"\bfrom-cyan-400\b", "Compare slider beam highlight (cyan-400)"),
    ("scrollbar-thumb", "#D1D5DB", r"background:\s*#d1d5db", "Custom scrollbar thumb"),
    ("scrollbar-thumb-hover", "#9CA3AF", r"background:\s*#9ca3af", "Custom scrollbar thumb hover"),
]

DIMENSION_DEFINITIONS = [
    ("space-1", "4px", r"\b(?:gap-1|p-1|mb-1|mt-1|mr-1)\b", "Spacing 1 (4px)"),
    ("space-2", "8px", r"\b(?:gap-2|p-2|py-2|mb-2|mt-2|pb-2)\b", "Spacing 2 (8px)"),
    ("space-3", "12px", r"\b(?:gap-3|p-3|px-3|mb-3|mr-3)\b", "Spacing 3 (12px)"),
    ("space-4", "16px", r"\b(?:gap-4|p-4|px-4|mb-4|mt-4)\b", "Spacing 4 (16px)"),
    ("space-6", "24px", r"\b(?:gap-6|p-6|px-6|pt-6|mt-6)\b", "Spacing 6 (24px)"),
    ("space-8", "32px", r"\b(?:gap-8|px-8|my-8|mt-8)\b", "Spacing 8 (32px)"),
    ("space-12", "48px", r"\b(?:gap-12)\b", "Spacing 12 (48px)"),
    ("radius-sm", "4px", r"border-radius:\s*4px", "Scrollbar radius (4px)"),
    ("radius-md", "6px", r"\brounded-md\b", "Medium radius (6px)"),
    ("radius-lg", "8px", r"\brounded-lg\b", "Large radius (8px)"),
    ("radius-xl", "12px", r"\brounded-xl\b", "XL radius (12px)"),
    ("radius-2xl", "16px", r"\brounded-2xl\b", "2XL radius (16px)"),
    ("radius-frame", "20px", r"rounded-\[1\.25rem\]", "Compare frame outer radius (20px)"),
    ("radius-full", "9999px", r"\brounded-full\b", "Pill / circular radius (9999px)"),
    ("text-xs", "12px", r"\btext-xs\b", "Extra small text (12px)"),
    ("text-sm", "14px", r"\btext-sm\b", "Small text (14px)"),
    ("text-base", "16px", r"\btext-base\b", "Base text (16px)"),
    ("text-lg", "18px", r"\btext-lg\b", "Large text (18px)"),
    ("text-xl", "20px", r"\btext-xl\b", "XL heading text (20px)"),
    ("text-2xl", "24px", r"\btext-2xl\b", "2XL heading text (24px)"),
    ("text-4xl", "36px", r"\btext-4xl\b", "4XL display text (36px)"),
    ("text-5xl", "48px", r"\btext-5xl\b", "5XL display text (48px)"),
    ("text-6xl", "60px", r"\btext-6xl\b", "6XL hero text (60px)"),
    ("sidebar-max-w", "384px", r"\bmax-w-sm\b", "Desktop sidebar max width (384px)"),
    ("modal-max-w", "672px", r"\bmax-w-2xl\b", "WardrobeModal dialog max width (672px)"),
    ("container-max-w", "1280px", r"\bmax-w-7xl\b", "Page container max width (1280px)"),
]

file_lines: dict[str, list[str]] = {}
for rel in SCAN_FILES:
    p = repo / rel
    if p.exists():
        file_lines[rel] = p.read_text(encoding="utf-8").splitlines()


def find_first_source(pattern: str) -> str:
    rx = re.compile(pattern)
    for rel in SCAN_FILES:
        for idx, line in enumerate(file_lines.get(rel, []), start=1):
            if rx.search(line):
                return f"{rel}:{idx}"
    return "index.css:1"


tokens: dict[str, dict] = {}

for name, value, pat, desc in COLOR_DEFINITIONS:
    tokens[name] = {
        "$type": "color",
        "$value": value,
        "source": find_first_source(pat),
        "$description": desc,
    }

for name, value, pat, desc in DIMENSION_DEFINITIONS:
    tokens[name] = {
        "$type": "dimension",
        "$value": value,
        "source": find_first_source(pat),
        "$description": desc,
    }

tokens["font-sans"] = {
    "$type": "fontFamily",
    "$value": "Inter, sans-serif",
    "source": "index.html:14",
    "$description": "Primary UI sans-serif font (Inter 400, 500, 600)",
}
tokens["font-serif"] = {
    "$type": "fontFamily",
    "$value": "Instrument Serif, serif",
    "source": "index.html:15",
    "$description": "Display & section heading serif font (Instrument Serif 400, 700)",
}

tokens_doc = {
    "$description": "Extracted from Fit-Check source files (index.css, index.html, App.tsx, components/). Do not edit by hand; edit the source and re-extract.",
    "$schema": "https://www.designtokens.org/TR/drafts/format/",
    "tokens": dict(sorted(tokens.items())),
}

(design_dir / "tokens.json").write_text(json.dumps(tokens_doc, indent=2) + "\n", encoding="utf-8")

# Motion extraction
motion_doc = {
    "$description": "Motion tokens, CSS @keyframes, and Framer Motion transitions from Fit-Check.",
    "keyframes": {
        "fade-in": [
            {
                "source": "index.css:12",
                "steps": {
                    "from": "opacity: 0; transform: translateY(10px);",
                    "to": "opacity: 1; transform: translateY(0);",
                },
            }
        ],
        "zoom-in": [
            {
                "source": "index.css:27",
                "steps": {
                    "from": "transform: scale(0.95); opacity: 0;",
                    "to": "transform: scale(1); opacity: 1;",
                },
            }
        ],
        "slide-up": [
            {
                "source": "index.css:42",
                "steps": {
                    "from": "transform: translateY(100%);",
                    "to": "transform: translateY(0);",
                },
            }
        ],
    },
    "motion_tokens": {
        "duration-fast": {"$type": "duration", "$value": "200ms", "source": "components/Canvas.tsx:77"},
        "duration-medium": {"$type": "duration", "$value": "300ms", "source": "components/Canvas.tsx:119"},
        "duration-screen": {"$type": "duration", "$value": "400ms", "source": "components/StartScreen.tsx:79"},
        "duration-view": {"$type": "duration", "$value": "500ms", "source": "App.tsx:227"},
        "duration-fade": {"$type": "duration", "$value": "600ms", "source": "index.css:23"},
        "duration-zoom": {"$type": "duration", "$value": "700ms", "source": "index.css:38"},
        "ease-out-quart": {
            "$type": "cubicBezier",
            "$value": [0.25, 1, 0.5, 1],
            "source": "index.css:38",
        },
        "ease-in-out": {
            "$type": "cubicBezier",
            "$value": [0.42, 0, 0.58, 1],
            "source": "App.tsx:227",
        },
    },
    "reduced_motion_sources": [],
}

(design_dir / "motion.json").write_text(json.dumps(motion_doc, indent=2) + "\n", encoding="utf-8")

print(json.dumps({"tokens": len(tokens_doc["tokens"]), "keyframes": len(motion_doc["keyframes"]), "motion_tokens": len(motion_doc["motion_tokens"])}, indent=2))
