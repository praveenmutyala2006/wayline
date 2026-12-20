# Matching, Privacy & Security

How Wayline finds overlapping trips and keeps personal details safe.

## How trip matching works

Instead of checking only the start and end city, `matching_engine.py` compares each **leg** of a trip:
- Only compares active trips on the **same date**.
- Keeps transport types separate (a flight won't match a train).
- Checks direction — Kochi → Hyderabad won't match Hyderabad → Kochi.
- Checks departure/arrival times using the **Time flexibility** slider (`±15` to `±90 min`) and any **Delay** you set.
- Gives a 100-point breakdown explaining *why* two trips matched: route overlap (45), timing (25), transport mode (15), and shared stop (15).

## Keeping people private

- Everyone uses an anonymous **`@tag`** (like `@blue_elephant`). You can pick a suggested tag or edit it anytime in `/profile`.
- Before both sides accept, nobody can see your real name, email, or phone number.
- Once **both** accept, contact details and chat unlock.
- **Disconnect** locks contact details and chat again right away.
- **Block** hides that person from future matches and stops new requests.

## Encrypted chat

- When you sign in, your browser creates a pair of keys (`ECDH P-256` using the browser's built-in Web Crypto API).
- The **private key** stays in your browser. Only the **public key** is saved on the server.
- After both people accept and have browser keys, messages are locked with `AES-GCM` right inside the browser before being sent. The server only stores the encrypted text.
- If the other person hasn't opened Wayline in a browser yet (like a seeded demo account), the chat clearly shows `Encrypted in transit (TLS)` instead of claiming end-to-end encryption.

## AWS protections

- API Gateway only accepts browser requests from our Amplify site (and `localhost:5173` for local dev).
- Request rate limiting is turned on (`40` burst / `20` requests per second) to block spam.
- Lambda only has permission to access the 3 DynamoDB tables it needs.
- Every private route rejects logged-out requests (`401`) and checks that you actually own the trip or belong to the connection (`403`).
