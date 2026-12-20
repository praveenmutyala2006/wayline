# Testing & What's Next

What we tested, what we cleaned up before launch, and what we'd improve next.

## What passed

- **Backend tests (`pytest -v`):** **16/16 passed**
  - Sign-in, sign-out, and blocking logged-out requests (`401`)
  - 18+ age check on email signup and first-time Google sign-in
  - Returning Google users signing straight in without re-entering DOB or `@tag`
  - Unique `@tag` checks and editing `@tag` in `/profile`
  - Blocking users from reading someone else's private trips or connections (`403`)
  - Hiding contact info until both accept, revoking on disconnect, and blocking users
  - Encrypted chat key exchange (blocked before accept, allowed after)
  - Nearby places fallback when OpenStreetMap doesn't respond
  - Blocking gibberish travel tips and auto-hiding heavily disliked tips
  - 2,000 random trip-matching checks + a 500-trip speed test
- **Frontend checks:**
  - TypeScript check passes (`tsc -b --noEmit`)
  - `oxlint`: 0 errors, 15 minor warnings
  - `npm audit`: 0 known security issues
- **Live AWS checks (`ap-south-1`):**
  - `/health` confirms DynamoDB is active
  - Logged-out requests to private routes return `401`
  - Unknown website origins are blocked by CORS
  - `/hubs/nearby` responds in ~0.7s even without cache (down from ~4.1s)

## Cleaned up before launch

- Locked API Gateway CORS to our Amplify site and `localhost:5173` (instead of `*`).
- Added API Gateway rate limiting (`40` burst / `20` req/s).
- Split test packages into `requirements-dev.txt` and removed local `.db` files + `pytest` from the Lambda zip (`24.37 MB` → `23.75 MB`).
- Shortened the OpenStreetMap wait timeout from `3.5s` to `1.5s` so the page loads quickly if the map server is slow.
- Added GitHub Actions (`.github/workflows/ci.yml`) to run tests, type check, lint, security scan, and build automatically on every push.
- Removed unused font packages (`@fontsource/geist-mono`, `@fontsource/newsreader`).

## What's next

1. **Faster DynamoDB lookups:** Several queries currently scan the whole table (`19` places in `dynamo_store.py`). Fine for small data, but we should add proper indexes before growing.
2. **Safer chat key storage:** Move private chat keys from `localStorage` to `IndexedDB` and add browser CSP headers.
3. **Getting real matches early:** Launch on busy college and commuter routes first so new users find people travelling at the same time.
4. **Extra trust badges:** Optional college/work email and phone OTP verification without revealing real names before both accept.
5. **Live schedules:** Connect real train, flight, and bus feeds so service numbers and delays fill in automatically.
6. **Smaller initial page load:** Split the heavy 3D globe libraries so only the pages that need them download them.
7. **Automated extra checks:** Add `gitleaks`, `semgrep`, `k6`, `Playwright` CLI, and `Lighthouse` checks into CI.
