# API Endpoints

All protected routes require `Authorization: Bearer <token>`. Unauthenticated requests return `401`.

## Auth & Profile
- `POST /auth/signup` — Create an email account (requires DOB 18+ and `confirmAdult: true`, unique `@tag`, valid phone).
- `POST /auth/login` — Sign in with email and password only.
- `POST /auth/google` — Verify Google ID token. Returning users sign straight in; first-time users get `{ needsSetup: true }` and submit DOB + `@tag` once to finish setup.
- `POST /auth/google-verify-age` — Optional check against Google People API birthday field if the user grants access.
- `GET /auth/suggest-handle` — Returns 3 simple anonymous `@tag` suggestions (e.g. `@blue_elephant`).
- `GET /auth/me` — Returns the current user's fresh profile from the database.
- `PATCH /auth/me` — Update `@tag`, display name, traveller tag, or phone number (enforces unique `@tag`, syncs onto active trips).
- `POST /auth/public-key` — Store the user's browser ECDH P-256 public key (JWK string) for E2EE chat.
- `POST /auth/logout` — Revoke the current session token.

## Trips & Matching
- `GET /journeys` — List the signed-in user's saved trips.
- `POST /journeys` — Save a trip. Reuses an existing active trip if `travelDate` and normalized `legs` already match (prevents duplicates).
- `GET /journeys/{journey_id}` — Fetch one trip (owner only; `403` otherwise).
- `PUT /journeys/{journey_id}` — Update a trip (owner only).
- `DELETE /journeys/{journey_id}` — Cancel/remove a trip (owner only).
- `GET /journeys/{journey_id}/matches` — Run partial-route matching for a saved trip with optional `toleranceMinutes` and `delayMinutes`.
- `POST /journeys/{journey_id}/safety-share` — Create a temporary shareable trip summary link.
- `GET /safety-share/{share_id}` — Read a safety share summary (public link).

## Connections, Blocks & E2EE Chat
- `GET /connections` — List connections involving the signed-in user. `peerSafeContact` and `peerDisplayName` are only populated when `status == "accepted"`.
- `POST /connections` — Send a connection request (rejects self-requests and blocked users).
- `PATCH /connections/{connection_id}` — Update status:
  - Receiver only: `accepted`, `declined`, `queued`
  - Requester only: `withdrawn`
  - Either participant: `disconnected` (immediately revokes shared contact)
- `GET /connections/{connection_id}/peer-key` — Fetch the peer's ECDH public key (participants only, and only after `accepted`).
- `GET /connections/{connection_id}/messages` — List chat messages (participants only, `accepted` only).
- `POST /connections/{connection_id}/messages` — Store a chat message (up to 2,500 chars to hold the `e2ee:v1:` ciphertext envelope).
- `POST /blocks`, `GET /blocks`, `DELETE /blocks/{blocked_user_id}` — Block/unblock users and hide them from matches and requests.

## Transfer Hubs & Nearby Places
- `GET /hubs/nearby?hub=<id>&radiusKm=<1-25>` — Queries OpenStreetMap Overpass API (1.5s timeout, 10-min cache) for cafes, restaurants, museums, and attractions within `radiusKm`. Falls back to curated per-hub spots if Overpass is slow or unavailable.
- `GET /tips` — List visible travel tips (optional `location`, `category`, `maxMinutes`).
- `GET /locations/{location_id}/tips` — Tips for a specific stop.
- `POST /tips` — Post an anonymous tip (validated against gibberish/too-short text).
- `POST /tips/{tip_id}/helpful` — Mark a tip helpful.
- `POST /tips/{tip_id}/dislike` — Flag a tip; auto-hides if dislikes exceed 60% of helpful votes.
