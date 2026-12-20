# Wayline — Submission Doc

Copy-paste ready writeup for **Winter Hacks 2026 (WeMakeDevs × AWS Builder Center)**.

---

## Project Name & Tagline
**Wayline** — Find people travelling your way.

- **Live App:** https://main.d255h2qrh87g0a.amplifyapp.com
- **API:** https://yw5v7xftcc.execute-api.ap-south-1.amazonaws.com
- **GitHub:** https://github.com/praveenmutyala2006/wayline

---

## The Problem
When you travel long distance by public transport (flight + train + bus), almost every travel app treats it as a solo trip. They tell you schedules and prices, but not who else is taking the same middle leg or waiting at the same junction.

Meanwhile, people who *do* want co-travellers end up posting in WhatsApp, Telegram, or Reddit groups — where phone numbers get exposed to everyone upfront, there's no route/time filtering, and practical transfer-stop tips get buried.

---

## Our Solution
Wayline matches travellers who share **part of a multi-leg trip** on the same date, even when their start city or final destination is different.

For example, someone going **Hyderabad → Kochi → Kayamkulam → Kollam** and someone going **Hyderabad → Kochi → Kayamkulam → Oachira** get matched on the shared flight, train, and Kochi transfer window — with a clear 100-point breakdown explaining *why* they matched.

Even if nobody matches a route yet, the **Travel tips** page gives solo travellers immediate value with community stop tips and radius-based nearby places from OpenStreetMap.

---

## Key Features
- **Multi-leg trip planner (`/plan`):** Add flight, train, bus, auto, or cab legs, tune **Time flexibility** (`±15m–90m`), **Max shared fare**, and **Group size**, and test `+15m` / `+30m` delays to see who still overlaps. Duplicate saves are prevented automatically.
- **Explainable matching:** Matches are scored across route overlap (45 pts), time window (25 pts), transport mode (15 pts — never merges flights with trains), and shared transfer stops (15 pts).
- **Privacy by default (`/connections`, `/profile`):** Everyone appears behind an editable anonymous **`@tag`** (e.g., `@blue_elephant`). Real names and contact details stay hidden on the server until **both** people accept. Disconnecting immediately revokes access; blocking hides the user from future matches.
- **Client-side E2EE chat:** Once both sides accept and have registered browser keys, in-app chat uses Web Crypto **ECDH P-256 + AES-GCM** so the server only stores ciphertext (`e2ee:v1:...`).
- **Transfer hubs & nearby places (`/hubs`):** Filter anonymous traveller tips by stop, category, available layover minutes, and a **1–25 km radius slider**, alongside external nearby places from the OpenStreetMap Overpass API (with curated fallback).
- **Age gate & Google sign-in (`/auth`):** 18+ date-of-birth gate enforced once at signup (email or first-time Google sign-in). Returning Google users sign straight in without re-entering DOB or `@tag`.

---

## How We Built It (AWS Architecture)
Everything runs serverless in **`ap-south-1`**:
- **AWS Amplify Hosting:** Serves the React 19 + TypeScript + Vite SPA.
- **Amazon API Gateway (HTTP API):** Restricted CORS (`https://main.d255h2qrh87g0a.amplifyapp.com` + `localhost:5173`) and `$default` stage throttling (`40` burst / `20` req/s).
- **AWS Lambda (`python3.13`, 256 MB):** FastAPI + Mangum backend with least-privilege per-table DynamoDB policies. Runtime dependencies are separated from dev/test dependencies.
- **Amazon DynamoDB (3 tables):**
  - `JourneysTable` (with `TravelDateIndex` GSI)
  - `ConnectionsTable` (users, requests, messages, blocks, revoked tokens)
  - `TipsTable` (location-keyed stop tips and moderation counts)
- **External APIs:** Google OAuth `tokeninfo` & People API (sign-in + optional age check) and OpenStreetMap Overpass API (nearby places within 1–25 km, 1.5s timeout + cache).

---

## Key Decisions & Challenges
- **Why we skipped profile karma / ratings:** On a small travel platform, ratings are easy to misuse and impossible to verify. Instead, only *travel tips* have helpful/dislike votes, and dislike counts stay hidden (tips auto-hide if dislikes exceed 60% of helpful votes).
- **Real E2EE instead of claiming it:** We didn't want to say chat was encrypted while storing plain text, so we implemented browser-side `ECDH P-256 + AES-GCM` in `src/lib/e2ee.ts` and show `Encrypted in transit (TLS)` honestly whenever a peer doesn't have a registered browser key yet.
- **Cleaning up before submission:** After running a pre-release audit, we restricted wildcard CORS, added API Gateway throttling, removed a local SQLite file and `pytest` from the Lambda zip, cut the Overpass timeout (`4.07s` → `0.68s` cold fallback), removed unused font packages, and added GitHub Actions CI.

---

## Testing & Verification
- **Backend (`pytest -v`):** `16/16` tests passed (auth, 18+ DOB gate, returning Google sign-in, IDOR guards, mutual-consent privacy lock, E2EE key exchange, `/hubs/nearby` fallback, tip validation, multi-leg matching edge cases, 2,000-iteration fuzz test, and 500-candidate scale test).
- **Frontend:** `tsc -b --noEmit` (exit `0`), `oxlint` (`0` errors, `15` warnings), `npm audit` (`0` vulnerabilities).
- **Live AWS:** Confirmed `401` on unauthenticated private routes, CORS blocking arbitrary origins, fast `/hubs/nearby` response, and live Amplify deployment.

---

## What's Next
- Add DynamoDB GSIs to replace the remaining `.scan()` calls before scaling up.
- Move E2EE private keys from `localStorage` to non-extractable `IndexedDB` `CryptoKey` and add CSP headers via Amplify `customHttp.yml`.
- Launch corridor-by-corridor (busy university and commuter routes) to solve cold-start liquidity.
- Add optional `.edu`/corporate email and phone OTP badges without exposing real names before acceptance.
- Connect live GTFS / rail / flight status feeds so schedules and delays auto-populate.

---

## 2-Minute Demo Walkthrough
1. **Home (`/`):** Show the one-sentence pitch and the 3D globe → route leg overlap preview.
2. **Sign in (`/auth`):** Use **Sign in with Google** (returning users go straight in) or click the `@blue_elephant` demo button.
3. **My trips (`/plan`):** Click **Sample: Mumbai → Pune** → **Save & find people** to show multiple matches with 100-point breakdowns and explainable shared legs. Toggle **Delay** (`+30m`) to show re-matching.
4. **Travel tips (`/hubs`):** Slide the **Radius (`1–25 km`)** and switch hubs to show anonymous community tips separated from OpenStreetMap nearby places.
5. **Connections (`/connections`):** Open **Received** to show incoming requests with **Accept** / **Decline** / **Save for later** / **Block**, and show that contact info stays hidden until both sides accept.
6. **Profile (`/profile`):** Show the editable anonymous `@tag` and **Suggest tag**.
