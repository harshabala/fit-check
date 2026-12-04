# Fit-Check Design Inventory

Generated from Fit-Check source code (`App.tsx`, `index.css`, `index.html`, `components/`).
No real user data is used; all screens and components use synthetic fixture data.

## Screens (12)

| Screen | Description | Viewport / Mode | Source |
|---|---|---|---|
| `Screen / Start Uploader` | Landing screen with hero copy, Upload Photo CTA, and before/after Compare slider | Desktop 1440×900 · Light | `App.tsx:219-230`, `components/StartScreen.tsx:71-110` |
| `Screen / Start Uploader Error` | Landing screen with inline file-type validation error | Desktop 1440×900 · Light | `components/StartScreen.tsx:25-27,98` |
| `Screen / Model Generating` | Transformation view with `Spinner`, status text, and pulsing Compare border | Desktop 1440×900 · Light | `components/StartScreen.tsx:112-183` |
| `Screen / Model Ready` | Transformation view with `Use Different Photo` and `Proceed to Styling →` CTAs | Desktop 1440×900 · Light | `components/StartScreen.tsx:147-168` |
| `Screen / Model Generation Error` | Transformation view showing `Generation Failed` message and `Try Again` action | Desktop 1440×900 · Light | `components/StartScreen.tsx:138-144` |
| `Screen / Dressing Studio (Desktop)` | Split-pane studio: `Canvas` on left, `OutfitStack` + `WardrobePanel` sidebar on right, `Footer` | Desktop 1440×900 · Light | `App.tsx:232-285` |
| `Screen / Dressing Studio (Loading)` | Studio with frosted `Canvas` loading overlay (`Spinner` + message) | Desktop 1440×900 · Light | `components/Canvas.tsx:100-112` |
| `Screen / Dressing Studio (Pose Menu Open)` | Studio with floating pose pill hovered and 6-pose popover grid open | Desktop 1440×900 · Light | `components/Canvas.tsx:118-170` |
| `Screen / Dressing Studio (Error)` | Studio sidebar displaying red left-bordered error alert above `OutfitStack` | Desktop 1440×900 · Light | `App.tsx:267-272` |
| `Screen / Dressing Studio (Mobile Expanded)` | Mobile studio (`390×844`) with bottom sheet expanded and collapse handle | Mobile 390×844 · Light | `App.tsx:255-284` |
| `Screen / Dressing Studio (Mobile Collapsed & Loading)` | Mobile studio with collapsed bottom sheet and fullscreen loading overlay | Mobile 390×844 · Light | `App.tsx:256,287-300` |
| `Screen / Wardrobe Modal (Standalone)` | Standalone `Add Garment` modal dialog from `WardrobeSheet.tsx` | Desktop 1440×900 · Light | `components/WardrobeSheet.tsx:60-118` |

## Components (14 component sets, 38 variants/states)

| Component | Variants / States | Count | Source |
|---|---|---|---|
| `Button / Primary` | `Default`, `Hover`, `Disabled` | 3 | `components/StartScreen.tsx:91,161`, `components/CurrentOutfitPanel.tsx:52` |
| `Button / Secondary` | `Default`, `Hover` | 2 | `components/StartScreen.tsx:155` |
| `Button / Pill` | `Default`, `Hover`, `Active`, `Disabled` | 4 | `components/Canvas.tsx:75,150,161` |
| `Button / Pose Option` | `Default`, `Hover`, `Disabled` | 3 | `components/Canvas.tsx:135`, `components/PosePanel.tsx:25` |
| `Button / Destructive Icon` | `Default`, `Hover` | 2 | `components/OutfitStack.tsx:37` |
| `Tab / Category` | `Active`, `Inactive`, `Hover`, `Focus` | 4 | `components/WardrobeModal.tsx:107-119` |
| `Card / Garment` | `Default`, `Hover`, `Active`, `Disabled` | 4 | `components/WardrobeModal.tsx:126-143` |
| `Card / Upload Tile` | `Default`, `Hover`, `Disabled` | 3 | `components/WardrobeModal.tsx:145-149` |
| `Row / Outfit Layer` | `Base`, `Stacked`, `Empty Hint` | 3 | `components/OutfitStack.tsx:20-49` |
| `Compare Slider` | `Default`, `Dragging`, `Generating` | 3 | `components/ui/compare.tsx:24-243`, `components/StartScreen.tsx:173` |
| `Pose Controls` | `Collapsed`, `Menu Open` | 2 | `components/Canvas.tsx:118-170` |
| `Alert / Error Banner` | `Visible` | 1 | `App.tsx:267-272` |
| `Overlay / Loading` | `Canvas`, `Fullscreen Mobile` | 2 | `components/Canvas.tsx:101-111`, `App.tsx:288-299` |
| `Chrome / Header & Footer` | `Header`, `Footer` | 2 | `components/Header.tsx:8-19`, `components/Footer.tsx:21-63` |

## Flows (5)

| Flow | Screens in Order | Trigger / User Actions | Source |
|---|---|---|---|
| `Flow / Onboarding & Model Creation` | `Screen / Start Uploader` → `Screen / Model Generating` → `Screen / Model Ready` → `Screen / Dressing Studio (Desktop)` | Upload photo → AI generates model → Click `Proceed to Styling →` | `App.tsx:93-100`, `components/StartScreen.tsx:24-48,161-166` |
| `Flow / Model Generation Error Recovery` | `Screen / Start Uploader` → `Screen / Model Generating` → `Screen / Model Generation Error` → `Screen / Start Uploader` | Upload photo → API error → Click `Try Again` | `components/StartScreen.tsx:40-43,56-61,138-144` |
| `Flow / Garment Try-On & Layer Stack` | `Screen / Dressing Studio (Desktop)` → `Screen / Dressing Studio (Loading)` → `Screen / Dressing Studio (Desktop)` | Click garment card or upload tile → AI applies garment → Layer added to `OutfitStack` | `App.tsx:114-158`, `components/WardrobeModal.tsx:69-99` |
| `Flow / Pose Variation` | `Screen / Dressing Studio (Desktop)` → `Screen / Dressing Studio (Pose Menu Open)` → `Screen / Dressing Studio (Loading)` → `Screen / Dressing Studio (Desktop)` | Hover pose pill → Select pose or click Next/Prev → AI generates pose | `App.tsx:167-208`, `components/Canvas.tsx:24-70,118-170` |
| `Flow / Mobile Sheet & Start Over` | `Screen / Dressing Studio (Mobile Expanded)` → `Screen / Dressing Studio (Mobile Collapsed & Loading)` → `Screen / Start Uploader` | Tap sheet collapse handle → Tap `Start Over` | `App.tsx:62,102-112,256-265` |

## Modes & Breakpoints

| Mode / Breakpoint | Behavior | Source |
|---|---|---|
| Light Mode (Default) | `#FFFFFF` canvas, `#F9FAFB` start bg, `#2A2A2A` / `#111827` ink (no dark mode implemented) | `index.css:6-9`, `App.tsx:222,234` |
| Mobile (`max-width: 767px`) | Stacked layout, collapsible bottom sheet, fullscreen loading overlay, footer hidden on dressing screen | `App.tsx:64,255-304`, `components/Footer.tsx:33` |
| Desktop (`md: >= 768px`, `lg: >= 1024px`) | Side-by-side `Canvas` + `md:w-1/3 md:max-w-sm` sidebar, fixed bottom `Footer` | `App.tsx:241,256`, `components/StartScreen.tsx:74,114` |
| Reduced Motion | Not implemented in CSS or Framer Motion | `index.css:12-52`, `App.tsx:218-240` |

12 screens, 14 components, 38 states, 5 flows
