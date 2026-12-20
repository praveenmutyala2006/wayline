# Architecture

How Wayline is put together, kept simple.

## Overview

```text
Browser
│
├── Frontend (React + TypeScript + Vite)
│   ├── Hosted on AWS Amplify
│   ├── Pages: Home (/), My trips (/plan), Travel tips (/hubs),
│   │          Connections (/connections), Profile (/profile), Sign in (/auth)
│   ├── Encrypts chat messages in the browser before sending (src/lib/e2ee.ts)
│   └── Calls the backend API (src/services/api.ts)
│
└── Backend (Python + FastAPI)
    ├── Behind AWS API Gateway (only allows our website, limits request rate)
    ├── Runs on AWS Lambda (only runs when someone calls the API)
    ├── services/
    │   ├── matching_engine.py   # Compares trip legs and gives a score
    │   ├── dynamo_store.py      # Saves data in AWS DynamoDB
    │   ├── sqlite_store.py      # Local SQLite database for dev and tests
    │   └── seed_data.py         # Sample routes, tips, and demo requests
    ├── models/schemas.py        # Checks incoming data before saving
    └── External services:
        ├── Google Sign-In (and optional birthday check)
        └── OpenStreetMap Overpass API (finds nearby cafes/places)
```

## Where data is stored

On AWS (`ap-south-1`), Wayline uses 3 DynamoDB tables:
- **`JourneysTable`** — saved trips and their legs (indexed by travel date).
- **`ConnectionsTable`** — users, connection requests, chat messages, blocks, and logged-out tokens.
- **`TipsTable`** — stop tips, distance, helpful votes, and hidden flags.

When running locally or in tests, it uses a single local **SQLite** file with the same operations so tests stay fast and never touch AWS.

## Rules we kept clean

1. **Matching logic lives on its own:** `matching_engine.py` doesn't depend on the database or web framework, so it's easy to test with thousands of random trips.
2. **Privacy is checked on the backend:** Names and phone numbers aren't sent to the browser unless both people have accepted the connection.
3. **Private chat keys stay in the browser:** Only public keys go to the backend. The database only stores scrambled message text.
4. **External places are labelled separately:** OpenStreetMap results aren't mixed up with tips written by Wayline users.
5. **Dev tools stay out of AWS:** Test libraries live in `requirements-dev.txt` and aren't shipped inside the Lambda package.
