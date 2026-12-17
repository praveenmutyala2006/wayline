# Wayline — Engineering, Design & Art Direction Standards

## 1. Design Before Implementation
- Never generate a generic SaaS layout or wrap every element in identical rounded cards.
- Use **Atlas Indigo (`#162032`) + Cool Alabaster (`#F4F6F9`) + Signal Emerald (`#0D6E52`) + Transit Amber (`#D97706`)** grounded in transit wayfinding psychology.
- Keep chrome quiet; put richness into the interactive 3D Route Corridor and SVG Route Split.

## 2. Typography & Hierarchy
- Display: **Newsreader** (editorial serif, tight tracking) for primary story headlines.
- UI & Body: **Manrope** (400/500/600, no italic, readable measure).
- Metadata & Timetables: **Geist Mono** (`tabular-nums`).
- All fonts are self-hosted via `@fontsource/*` (zero external CDN requests).

## 3. Graphic Composition
- Use asymmetric split layouts, hairline rules, editorial callouts, and timetable rows instead of repetitive card grids.
- Maintain a 4px spacing scale and generous whitespace.

## 4. Engineering, Security & Testing
- Keep matching logic deterministic, explainable, and separate from API handlers.
- Never expose AWS credentials in frontend code; enforce 18+ age gate, mutual consent, and input validation.
- Verify changes with `pytest`, `npm run build`, and live browser inspection before declaring completion.
