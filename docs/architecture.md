# System Architecture

Simple overview of how Wayline is built and the boundaries we tried to keep clear.

## High-Level Layout

```text
User Browser
│
├── Frontend (React 19 + TypeScript + Vite + Tailwind CSS)
│   ├── Hosted on AWS Amplify Hosting
│   ├── Routes: Home (/), My trips (/plan), Travel tips (/hubs),
│   │           Connections (/connections), Profile (/profile), Auth (/auth)
│   ├── Visuals: Three.js, COBE 3D globe, GSAP + ScrollTrigger, Lenis, Lucide icons
│   ├── Client-side E2EE (src/lib/e2ee.ts — Web Crypto ECDH P-256 + AES-GCM)
│   └── API client (src/services/api.ts)
│
└── Backend API (Python 3.13 + FastAPI + Mangum)
    ├── Exposed via AWS API Gateway HTTP API (CORS restricted + stage throttling)
    ├── Runs on AWS Lambda (256 MB, 15s timeout)
    ├── services/
    │   ├── matching_engine.py   # Pure leg-overlap & time-window matching logic
    │   ├── dynamo_store.py      # Production DynamoDB store (ap-south-1)
    │   ├── sqlite_store.py      # Local dev & pytest SQLite store
    │   └── seed_data.py         # Sample routes, tips, and demo incoming requests
    ├── models/schemas.py        # Pydantic request/response validation
    └── External APIs:
        ├── Google OAuth tokeninfo & People API (sign-in + optional age check)
        └── OpenStreetMap Overpass API (nearby places within 1–25 km, 1.5s timeout)
```

## Storage

In production (`USE_DYNAMODB=true` on Lambda), data lives in three DynamoDB tables in `ap-south-1`:
- **`JourneysTable`** (PK: `journeyId`, GSI: `TravelDateIndex` on `travelDate`) — trips and their legs.
- **`ConnectionsTable`** (PK: `connectionId`) — stores users (`USER#<email>`), connection requests, chat messages, blocks, and revoked tokens using a `recordType` attribute.
- **`TipsTable`** (PK: `locationId`, SK: `tipId`) — traveller tips, distance, helpful/dislike counts, and hidden flags.

For local development and automated tests, `SQLiteStore` mirrors the same interface using a local SQLite database so tests run fast and don't touch AWS.

## Boundaries That Matter

1. **Matching logic is separate from web & DB code:** `matching_engine.py` works purely on Pydantic models, so it can be unit-tested and fuzzed (2,000+ randomized cases) without starting FastAPI or DynamoDB.
2. **Backend enforces all privacy rules:** The frontend never gets another user's `displayName` or `safeContact` while a connection is `pending`, `queued`, `declined`, `withdrawn`, or `disconnected`. Those fields are only attached server-side when `status == "accepted"`.
3. **Private keys never leave the browser:** In E2EE chat, only the ECDH public key JWK is uploaded to `/auth/public-key`. The server only stores the `e2ee:v1:...` ciphertext envelope.
4. **External place data is clearly labelled:** OpenStreetMap / curated hub guide results are separated from tips posted by Wayline users.
5. **Local dev artifacts stay out of production:** `backend/requirements.txt` contains runtime packages only; `pytest` and `httpx` live in `backend/requirements-dev.txt`, and local `.db` files are excluded from the Lambda zip.
