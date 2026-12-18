# Wayline — Product Design and Engineering Standards

You are working on a real product, not generating a generic AI-designed website.

## Design research
- Study IBM Carbon, GitHub Primer, Radix and GOV.UK design systems before making major UI decisions.
- Use Fonts In Use, Fontshare and Typewolf for typography research.
- Do not copy a design system wholesale. Extract principles and create a distinct visual identity for Wayline.

## Visual design
- Define semantic colour tokens (`--color-bg`, `--color-surface`, `--color-border`, `--color-text`, `--color-accent`, `--color-success`, `--color-warning`), typography scales, spacing, and borders.
- Use deliberate font pairing (`Newsreader` display, `Manrope` body, `Geist Mono` timetable/metadata).
- Avoid default gradients, excessive rounded cards, decorative shadows, generic hero layouts, and meaningless animations.
- Use different visual representations for different types of information; do not put everything inside cards.

## Information architecture
- Use **timelines** for journeys, **comparison tables** for matching results, **3D/map corridors** for geographic routes, and **contextual panels** for travel tips.
- Provide clear loading, empty, error, success, and unavailable states.

## Backend, Security & Testing
- Enforce authentication, authorisation, 18+ age gate, and mutual-consent privacy locks on the backend.
- Verify with `pytest` (including 2,500+ fuzz/scale invariants), `npm run build`, and live browser inspection before declaring completion.
