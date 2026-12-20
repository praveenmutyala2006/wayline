# Wayline — Project Summary

Overview of **Wayline**, built for **Winter Hacks 2026 (WeMakeDevs × AWS Builder Center)**.

- **Live App:** https://main.d255h2qrh87g0a.amplifyapp.com
- **API Docs:** https://yw5v7xftcc.execute-api.ap-south-1.amazonaws.com/docs
- **GitHub:** https://github.com/praveenmutyala2006/wayline

---

## The problem
Most travel apps only match people with the exact same start and end cities. In real life, you often share the same flight, train, or bus leg with someone heading to a different final stop.

Otherwise, people ask in WhatsApp, Telegram, or Reddit groups — where phone numbers are visible to everyone and station tips get buried.

## The solution
Wayline splits a trip into **individual legs** and matches people who share **part of the route** around the same time.

For example, someone going **Hyderabad → Kochi → Kollam** and someone going **Hyderabad → Kochi → Oachira** both share the Hyderabad → Kochi leg and the Kochi transfer window.

Even if nobody matches your trip yet, **Travel tips** (`/hubs`) is still useful on its own with station tips and nearby places within a 1–25 km radius.

## Features
- **Add a trip (`/plan`):** Add flight, train, bus, auto, or cab legs. Adjust time flexibility, fare limit, group size, or add a delay (`+15m` / `+30m`) to re-check matches. Saving the same trip twice doesn't create duplicates.
- **Simple match scores:** Every match explains its 100-point score across route overlap, timing, transport mode, and shared stop.
- **Privacy by default (`/connections`, `/profile`):** Everyone appears behind an editable anonymous `@tag` (like `@blue_elephant`). Real names and phone numbers stay hidden until both people accept.
- **Encrypted chat:** Once both accept, messages are encrypted inside the browser (`ECDH P-256 + AES-GCM`) so the server only stores scrambled text.
- **Travel tips & nearby places (`/hubs`):** Filter anonymous tips by stop, time needed, and a **1–25 km radius**, alongside nearby places from OpenStreetMap.
- **18+ & Google sign-in (`/auth`):** Date-of-birth check happens once at signup. Returning Google users sign straight in without re-entering DOB or `@tag`.

## How AWS is used (`ap-south-1`)
- **Amplify Hosting:** Hosts the React + TypeScript + Vite website.
- **API Gateway:** Takes API requests, blocks unknown websites (CORS), and limits traffic rate.
- **Lambda (Python + FastAPI):** Runs trip matching, auth, privacy checks, and nearby place lookups.
- **DynamoDB (3 tables):** Stores saved trips, users/connections/messages/blocks, and travel tips.

## Key decisions
- **No profile karma or ratings:** Easy to misuse on a small platform and impossible to verify. Only *travel tips* have helpful/dislike feedback (tips auto-hide when dislikes exceed 60% of helpful votes).
- **Honest encryption:** Implemented real browser-side encryption instead of just claiming chat is encrypted. If a peer doesn't have a browser key yet, chat clearly shows `Encrypted in transit (TLS)`.
- **Cleaned up before launch:** Restricted CORS, turned on API rate limiting, removed local DB and test tools from the Lambda zip, cut the OpenStreetMap timeout (`4.1s` → `0.7s`), and added GitHub Actions CI.

## Testing
- **Backend (`pytest -v`):** `16/16` passed (auth, 18+ gate, returning Google sign-in, privacy lock, encrypted chat keys, nearby places fallback, tip checks, 2,000 random match tests, and a 500-trip speed test).
- **Frontend:** Type check clean, `oxlint` 0 errors (15 warnings), `npm audit` 0 vulnerabilities.
- **Live AWS:** Confirmed DynamoDB active on `/health`, `401` on logged-out private routes, and CORS blocking unknown sites.

## What's next
- Add DynamoDB indexes to replace full-table scans before scaling up.
- Move chat keys from `localStorage` to `IndexedDB` and add CSP headers.
- Launch on busy college and commuter routes first.
- Add optional college/work email and phone OTP badges.
- Connect live train/flight/bus schedules and delays.

## Demo flow
1. **Home (`/`):** Overview and 3D globe → route overlap preview.
2. **Sign in (`/auth`):** Google sign-in or `@blue_elephant` demo button.
3. **My trips (`/plan`):** `Sample: Mumbai → Pune` → **Save & find people**, match scores, and `+30m` delay toggle.
4. **Travel tips (`/hubs`):** Radius slider (`1–25 km`) and hub switcher with community tips + OpenStreetMap places.
5. **Connections (`/connections`):** Incoming requests with **Accept**, **Decline**, **Save for later**, and **Block**.
6. **Profile (`/profile`):** Editable anonymous `@tag` and **Suggest tag**.
