# Matching, Privacy & Security

A short breakdown of how Wayline matches trips and protects users without adding friction everywhere.

## Partial-Route Matching (`matching_engine.py`)

Instead of comparing only the start and end cities, the matcher compares individual **travel legs**:
- Only compares active trips on the **same travel date**.
- Never merges different transport modes (a flight isn't paired with a train leg).
- Checks direction and stop overlap — travelling Kochi → Hyderabad won't match Hyderabad → Kochi.
- Checks departure/arrival timing against the user's **Time flexibility** slider (`±15` to `±90 min`) and optional **Delay** shift.
- Produces a score breakdown explaining *why* two trips matched instead of just showing a random percentage.

## Mutual-Consent Privacy Lock

- Every user picks or gets an anonymous public **`@tag`** (editable anytime in `/profile`).
- Search results, trip cards, and pending connection requests only show `@tag` and shared-leg details.
- Phone number/contact and display name stay hidden until **both** sides accept (`status == "accepted"`).
- **Disconnect** immediately clears contact sharing and closes chat access.
- **Block** hides the user from future matches and blocks connection requests.

## Client-Side End-to-End Encrypted Chat

- When you sign in, `frontend/src/lib/e2ee.ts` creates an **ECDH P-256** keypair in the browser (`window.crypto.subtle`).
- Only the public key JWK is sent to `POST /auth/public-key`. The private key stays in the browser.
- Once both users accept a connection and have registered browser keys, messages are encrypted client-side with a derived **AES-GCM 256-bit** key (`e2ee:v1:...`). The backend and DynamoDB only store ciphertext and IV.
- If a peer hasn't opened Wayline in a browser to register a key yet (e.g. a seeded offline demo account), the chat header honestly shows `Encrypted in transit (TLS)` instead of pretending it's E2EE.

## API & AWS Safeguards

- API Gateway CORS is restricted to `https://main.d255h2qrh87g0a.amplifyapp.com` and `http://localhost:5173`.
- API Gateway `$default` stage throttling is enabled (`ThrottlingBurstLimit: 40`, `ThrottlingRateLimit: 20`).
- Lambda uses least-privilege per-table `DynamoDBCrudPolicy` permissions.
- All protected endpoints reject unauthenticated requests with `401` and enforce resource ownership (`403`).
