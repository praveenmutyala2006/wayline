import sys
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import handlers.local_api as api_mod
from services.sqlite_store import SQLiteStore


def _client(tmp_path: Path) -> TestClient:
    api_mod._sqlite_store = SQLiteStore(tmp_path / "test_wayline.db")
    return TestClient(api_mod.app)


def _signup(client: TestClient, email: str, name: str, contact: str = "+919876543210", adult: bool = True):
    return client.post(
        "/auth/signup",
        json={
            "email": email,
            "password": "secure-password-123",
            "displayName": name,
            "travellerTag": "Traveller",
            "safeContact": contact,
            "confirmAdult": adult,
        },
    )


def test_unauthenticated_requests_rejected(tmp_path: Path):
    client = _client(tmp_path)
    assert client.get("/journeys").status_code == 401
    assert client.get("/connections").status_code == 401
    assert client.post("/journeys", json={}).status_code == 401


def test_age_gate_enforced_on_signup_and_journey(tmp_path: Path):
    client = _client(tmp_path)
    minor = _signup(client, "minor@test.edu", "Minor", "+919876543211", adult=False)
    assert minor.status_code == 400

    bad_phone = _signup(client, "badphone@test.edu", "BadPhone", "not-a-phone", adult=True)
    assert bad_phone.status_code == 422

    adult = _signup(client, "adult@test.edu", "Adult", "+919876543212", adult=True)
    assert adult.status_code == 201
    token = adult.json()["token"]

    bad_journey = client.post(
        "/journeys",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "userId": "spoof",
            "travellerName": "Spoof",
            "origin": "Hyderabad",
            "destination": "Kochi",
            "travelDate": "2026-12-22",
            "confirmAdult": False,
            "legs": [
                {
                    "legId": "l1",
                    "mode": "flight",
                    "from": "Hyderabad",
                    "to": "Kochi",
                    "departureTime": "08:00",
                    "arrivalTime": "10:00",
                }
            ],
        },
    )
    assert bad_journey.status_code == 400


def test_sqlite_persistence_and_idor_guards(tmp_path: Path):
    db_file = tmp_path / "persist.db"
    api_mod._sqlite_store = SQLiteStore(db_file)
    client = TestClient(api_mod.app)

    alice = _signup(client, "alice@test.edu", "Alice", "+919876543213").json()
    attacker = _signup(client, "attacker@test.edu", "Attacker", "+919876543214").json()

    created = client.post(
        "/journeys",
        headers={"Authorization": f"Bearer {alice['token']}"},
        json={
            "userId": "ignore_spoof",
            "travellerName": "Ignore Spoof",
            "origin": "Hyderabad",
            "destination": "Amritapuri",
            "travelDate": "2026-12-22",
            "confirmAdult": True,
            "legs": [
                {
                    "legId": "l1",
                    "mode": "flight",
                    "from": "Hyderabad",
                    "to": "Kochi",
                    "serviceId": "6E-642",
                    "departureTime": "08:00",
                    "arrivalTime": "09:55",
                }
            ],
        },
    )
    assert created.status_code == 201
    assert created.json()["userId"] == alice["user"]["userId"]
    jid = created.json()["journeyId"]

    # Re-open SQLiteStore to verify real disk persistence
    api_mod._sqlite_store = SQLiteStore(db_file)
    assert client.get(f"/journeys/{jid}", headers={"Authorization": f"Bearer {attacker['token']}"}).status_code == 403
    assert client.get(f"/journeys/{jid}", headers={"Authorization": f"Bearer {alice['token']}"}).status_code == 200
    assert client.delete(f"/journeys/{jid}", headers={"Authorization": f"Bearer {attacker['token']}"}).status_code == 403
    assert client.delete(f"/journeys/{jid}", headers={"Authorization": f"Bearer {alice['token']}"}).status_code == 200


def test_mutual_consent_privacy_lock_and_block(tmp_path: Path):
    client = _client(tmp_path)
    aarav = client.post("/auth/login", json={"email": "aarav@wayline.demo", "password": "wayline-demo-2026"}).json()
    ananya = client.post("/auth/login", json={"email": "ananya@wayline.demo", "password": "wayline-demo-2026"}).json()

    created = client.post(
        "/journeys",
        headers={"Authorization": f"Bearer {aarav['token']}"},
        json={
            "userId": aarav["user"]["userId"],
            "travellerName": aarav["user"]["displayName"],
            "origin": "Hyderabad",
            "destination": "Kayamkulam",
            "travelDate": "2026-12-22",
            "confirmAdult": True,
            "legs": [
                {
                    "legId": "l1",
                    "mode": "flight",
                    "from": "Hyderabad",
                    "to": "Kochi",
                    "serviceId": "6E-642",
                    "departureTime": "08:00",
                    "arrivalTime": "09:55",
                },
                {
                    "legId": "l2",
                    "mode": "train",
                    "from": "Kochi",
                    "to": "Kayamkulam",
                    "serviceId": "16305-ERS",
                    "departureTime": "12:00",
                    "arrivalTime": "14:30",
                },
            ],
        },
    )
    jid = created.json()["journeyId"]
    matches = client.get(f"/journeys/{jid}/matches", headers={"Authorization": f"Bearer {aarav['token']}"}).json()
    ananya_match = next(m for m in matches if m["otherUserId"] == "user_ananya")

    # Privacy check 1: No email or safeContact leaked in match results
    assert "safeContact" not in ananya_match
    assert "email" not in ananya_match

    # Send connection request
    conn_resp = client.post(
        "/connections",
        headers={"Authorization": f"Bearer {aarav['token']}"},
        json={
            "requesterId": aarav["user"]["userId"],
            "requesterName": aarav["user"]["displayName"],
            "receiverId": "user_ananya",
            "receiverName": "Ananya Nair",
            "journeyId": jid,
            "targetJourneyId": ananya_match["otherJourneyId"],
            "matchedSegment": ananya_match["sharedSegments"][0],
        },
    )
    assert conn_resp.status_code == 201
    cid = conn_resp.json()["connectionId"]

    # Privacy check 2: Pending connection must NOT reveal peerSafeContact
    pending_list = client.get("/connections", headers={"Authorization": f"Bearer {aarav['token']}"}).json()
    assert pending_list[0]["peerSafeContact"] is None

    # Requester cannot accept their own request
    assert (
        client.patch(
            f"/connections/{cid}",
            headers={"Authorization": f"Bearer {aarav['token']}"},
            json={"status": "accepted"},
        ).status_code
        == 403
    )

    # Receiver accepts -> mutual safeContact unlocks for both
    acc = client.patch(
        f"/connections/{cid}",
        headers={"Authorization": f"Bearer {ananya['token']}"},
        json={"status": "accepted"},
    )
    assert acc.status_code == 200
    assert acc.json()["peerSafeContact"] is not None

    aarav_conns = client.get("/connections", headers={"Authorization": f"Bearer {aarav['token']}"}).json()
    assert "@pink_panther" in aarav_conns[0]["peerSafeContact"]
    assert "Ananya Nair" not in ananya_match["otherTravellerName"]
    assert ananya_match["otherTravellerName"] == "@pink_panther"

    # Disconnect revokes contact immediately
    disc = client.patch(
        f"/connections/{cid}",
        headers={"Authorization": f"Bearer {aarav['token']}"},
        json={"status": "disconnected"},
    )
    assert disc.status_code == 200
    assert disc.json()["peerSafeContact"] is None


def test_three_way_handshake_queue_chat_and_safety_share(tmp_path: Path):
    client = _client(tmp_path)
    aarav = client.post("/auth/login", json={"email": "aarav@wayline.demo", "password": "wayline-demo-2026"}).json()
    rohan = client.post("/auth/login", json={"email": "rohan@wayline.demo", "password": "wayline-demo-2026"}).json()
    ananya = client.post("/auth/login", json={"email": "ananya@wayline.demo", "password": "wayline-demo-2026"}).json()

    # 1. Create Aarav's journey & safety share link
    created = client.post(
        "/journeys",
        headers={"Authorization": f"Bearer {aarav['token']}"},
        json={
            "userId": aarav["user"]["userId"],
            "travellerName": aarav["user"]["displayName"],
            "origin": "Hyderabad",
            "destination": "Kayamkulam",
            "travelDate": "2026-12-22",
            "confirmAdult": True,
            "legs": [
                {
                    "legId": "l1",
                    "mode": "train",
                    "from": "Kochi",
                    "to": "Kayamkulam",
                    "serviceId": "16305-ERS",
                    "departureTime": "12:00",
                    "arrivalTime": "14:30",
                }
            ],
        },
    )
    jid = created.json()["journeyId"]
    share_res = client.post(
        f"/journeys/{jid}/safety-share",
        headers={"Authorization": f"Bearer {aarav['token']}"},
    )
    assert share_res.status_code == 201
    share_id = share_res.json()["shareId"]
    assert client.get(f"/safety-share/{share_id}").status_code == 200

    # 2. 3-way handshake: Aarav -> Rohan (pending -> queued -> accepted)
    conn_res = client.post(
        "/connections",
        headers={"Authorization": f"Bearer {aarav['token']}"},
        json={
            "requesterId": aarav["user"]["userId"],
            "requesterName": aarav["user"]["displayName"],
            "receiverId": rohan["user"]["userId"],
            "receiverName": rohan["user"]["displayName"],
            "journeyId": jid,
            "targetJourneyId": "journey_seed_2",
            "matchedSegment": {
                "from": "Kochi",
                "to": "Kayamkulam",
                "mode": "train",
                "overlapStart": "12:00",
                "overlapEnd": "14:30",
                "estimatedMinutes": 150,
                "matchType": "exact_service",
                "reasons": ["Same train service"],
            },
        },
    )
    assert conn_res.status_code == 201
    cid = conn_res.json()["connectionId"]

    # Chat blocked before acceptance
    assert (
        client.post(
            f"/connections/{cid}/messages",
            headers={"Authorization": f"Bearer {aarav['token']}"},
            json={"body": "Hi before accept"},
        ).status_code
        == 403
    )

    # Receiver can queue
    q_res = client.patch(
        f"/connections/{cid}",
        headers={"Authorization": f"Bearer {rohan['token']}"},
        json={"status": "queued"},
    )
    assert q_res.status_code == 200
    assert q_res.json()["status"] == "queued"

    # Receiver accepts -> chat unlocks for participants, blocked for outsider Ananya
    assert (
        client.patch(
            f"/connections/{cid}",
            headers={"Authorization": f"Bearer {rohan['token']}"},
            json={"status": "accepted"},
        ).status_code
        == 200
    )
    msg_res = client.post(
        f"/connections/{cid}/messages",
        headers={"Authorization": f"Bearer {aarav['token']}"},
        json={"body": "Meet at Kochi Gate 1?"},
    )
    assert msg_res.status_code == 201
    assert (
        client.get(
            f"/connections/{cid}/messages",
            headers={"Authorization": f"Bearer {ananya['token']}"},
        ).status_code
        == 403
    )


def test_unique_handle_blind_profile_and_step3_filters(tmp_path: Path):
    client = _client(tmp_path)

    # 1. Age < 18 rejected even if confirmAdult=True
    underage = client.post(
        "/auth/signup",
        json={
            "email": "kid@wayline.demo",
            "password": "StrongPassword123!",
            "displayName": "Kid",
            "publicHandle": "@kid_test",
            "safeContact": "+919876543217",
            "confirmAdult": True,
            "age": 16,
        },
    )
    assert underage.status_code == 400

    # 2. Unique @handle enforced (409 on duplicate)
    u1 = client.post(
        "/auth/signup",
        json={
            "email": "u1@wayline.demo",
            "password": "StrongPassword123!",
            "displayName": "User One",
            "publicHandle": "@unique_one",
            "safeContact": "+919876543215",
            "confirmAdult": True,
            "age": 21,
            "gender": "Non-binary",
        },
    )
    assert u1.status_code == 201
    assert u1.json()["user"]["publicHandle"] == "@unique_one"
    assert "age" not in u1.json()["user"]
    assert "gender" not in u1.json()["user"]

    dup = client.post(
        "/auth/signup",
        json={
            "email": "u2@wayline.demo",
            "password": "StrongPassword123!",
            "displayName": "User Two",
            "publicHandle": "unique_one",
            "safeContact": "+919876543216",
            "confirmAdult": True,
            "age": 22,
        },
    )
    assert dup.status_code == 409

    # 3. Step 3 companion range filter: companionsMin=4..5 excludes default 1..3 candidates
    tok = u1.json()["token"]
    uid = u1.json()["user"]["userId"]
    j_res = client.post(
        "/journeys",
        headers={"Authorization": f"Bearer {tok}"},
        json={
            "userId": uid,
            "travellerName": "User One",
            "origin": "Hyderabad",
            "destination": "Kayamkulam",
            "travelDate": "2026-12-22",
            "confirmAdult": True,
            "radiusKm": 50,
            "budgetMax": 1200,
            "companionsMin": 4,
            "companionsMax": 5,
            "legs": [
                {
                    "legId": "l1",
                    "mode": "train",
                    "from": "Kochi",
                    "to": "Kayamkulam",
                    "serviceId": "16305-ERS",
                    "departureTime": "12:00",
                    "arrivalTime": "14:30",
                }
            ],
        },
    )
    assert j_res.status_code == 201
    jid = j_res.json()["journeyId"]
    matches = client.get(f"/journeys/{jid}/matches", headers={"Authorization": f"Bearer {tok}"}).json()
    assert matches == []


def test_tip_validation_and_dislike_autohide(tmp_path: Path):
    client = _client(tmp_path)
    user = client.post("/auth/login", json={"email": "aarav@wayline.demo", "password": "wayline-demo-2026"}).json()
    hdrs = {"Authorization": f"Bearer {user['token']}"}

    # Gibberish should be rejected
    bad = client.post(
        "/tips",
        headers=hdrs,
        json={
            "locationId": "paris",
            "locationName": "Paris",
            "category": "food",
            "title": "ihkabsjnsd",
            "description": "kjhsdfkjhdsf kjhdfsjkhdf",
            "authorId": "ignored",
            "authorName": "ignored",
            "lastObservedAt": "2026-12-20",
            "estimatedMinutesNeeded": 10,
        },
    )
    assert bad.status_code == 400

    # Valid tip should be created with anonymous @tag
    good = client.post(
        "/tips",
        headers=hdrs,
        json={
            "locationId": "paris",
            "locationName": "Paris",
            "category": "food",
            "title": "Bakery near Hall 2 exit",
            "description": "Open from 6am with quick sandwiches and coffee.",
            "authorId": "ignored",
            "authorName": "ignored",
            "lastObservedAt": "2026-12-20",
            "estimatedMinutesNeeded": 10,
        },
    )
    assert good.status_code == 201
    tip = good.json()
    assert tip["authorName"] == "@blue_elephant"
    assert "dislikeCount" not in tip

    # Unauthenticated dislike/helpful must be rejected
    assert client.post(f"/tips/{tip['tipId']}/dislike").status_code == 401
    assert client.post(f"/tips/{tip['tipId']}/helpful").status_code == 401

    # Authenticated dislike by another user (rohan) -> starts with 1 like; 1 dislike > 60% of 1, so auto-removed
    rohan = client.post("/auth/login", json={"email": "rohan@wayline.demo", "password": "wayline-demo-2026"}).json()
    dis = client.post(f"/tips/{tip['tipId']}/dislike", headers={"Authorization": f"Bearer {rohan['token']}"})
    assert dis.status_code == 200
    assert dis.json()["removed"] is True

    remaining = client.get("/tips?location=paris").json()
    assert all(t["tipId"] != tip["tipId"] for t in remaining)


def test_handle_suggestions_and_google_dob_gate(tmp_path: Path, monkeypatch):
    import json as _json
    from unittest.mock import MagicMock

    client = _client(tmp_path)
    res = client.get("/auth/suggest-handle")
    assert res.status_code == 200
    suggestions = res.json()["suggestions"]
    assert len(suggestions) == 3
    assert all(s.startswith("@") and "_" in s for s in suggestions)

    # Invalid Google token rejected with 401
    bad_tok = client.post(
        "/auth/google",
        json={"credential": "invalid-google-jwt", "dob": "2000-04-15", "confirmAdult": True},
    )
    assert bad_tok.status_code == 401

    # Mock Google tokeninfo for a verified Google account
    mock_resp = MagicMock()
    mock_resp.read.return_value = _json.dumps({
        "iss": "https://accounts.google.com",
        "email_verified": "true",
        "email": "guser@example.com",
        "name": "G User",
    }).encode("utf-8")
    mock_resp.__enter__ = lambda s: s
    mock_resp.__exit__ = lambda s, *a: False
    monkeypatch.setattr("handlers.local_api.urlopen", lambda *a, **kw: mock_resp)

    # First-time Google user without DOB gets needsSetup: True
    first_try = client.post("/auth/google", json={"credential": "valid-google-jwt"})
    assert first_try.status_code == 200
    assert first_try.json()["needsSetup"] is True

    # Under-18 DOB or unconfirmed 18+ rejected on Google signup
    minor_g = client.post(
        "/auth/google",
        json={"credential": "valid-google-jwt", "dob": "2012-05-01", "confirmAdult": True},
    )
    assert minor_g.status_code == 400

    unconfirmed_g = client.post(
        "/auth/google",
        json={"credential": "valid-google-jwt", "dob": "2000-04-15", "confirmAdult": False},
    )
    assert unconfirmed_g.status_code == 400

    # Complete first-time setup with custom @tag
    created = client.post(
        "/auth/google",
        json={
            "credential": "valid-google-jwt",
            "dob": "2000-04-15",
            "confirmAdult": True,
            "publicHandle": "silver_fox99",
        },
    )
    assert created.status_code == 200
    assert created.json()["user"]["publicHandle"] == "@silver_fox99"

    # Returning Google user signs right in without DOB or @tag
    returning = client.post("/auth/google", json={"credential": "valid-google-jwt"})
    assert returning.status_code == 200
    assert "token" in returning.json()
    assert returning.json()["user"]["publicHandle"] == "@silver_fox99"


def test_e2ee_key_exchange_and_nearby_hubs(tmp_path: Path, monkeypatch):
    client = _client(tmp_path)
    u1 = _signup(client, "u1@test.edu", "User One", "+919876543217").json()
    u2 = _signup(client, "u2@test.edu", "User Two", "+919876543218").json()

    # Register ECDH public keys
    k1 = client.post(
        "/auth/public-key",
        headers={"Authorization": f"Bearer {u1['token']}"},
        json={"publicKey": '{"kty":"EC","crv":"P-256","x":"testx1","y":"testy1"}'},
    )
    assert k1.status_code == 200
    k2 = client.post(
        "/auth/public-key",
        headers={"Authorization": f"Bearer {u2['token']}"},
        json={"publicKey": '{"kty":"EC","crv":"P-256","x":"testx2","y":"testy2"}'},
    )
    assert k2.status_code == 200

    # Create journeys for u1 and u2, then connect and accept
    j1 = client.post(
        "/journeys",
        headers={"Authorization": f"Bearer {u1['token']}"},
        json={
            "userId": u1["user"]["userId"],
            "travellerName": "User One",
            "origin": "Kochi",
            "destination": "Kollam",
            "travelDate": "2026-12-22",
            "confirmAdult": True,
            "legs": [{"legId": "l1", "mode": "train", "from": "Kochi", "to": "Kollam", "departureTime": "12:00", "arrivalTime": "15:00"}],
        },
    ).json()
    j2 = client.post(
        "/journeys",
        headers={"Authorization": f"Bearer {u2['token']}"},
        json={
            "userId": u2["user"]["userId"],
            "travellerName": "User Two",
            "origin": "Kochi",
            "destination": "Kollam",
            "travelDate": "2026-12-22",
            "confirmAdult": True,
            "legs": [{"legId": "l2", "mode": "train", "from": "Kochi", "to": "Kollam", "departureTime": "12:05", "arrivalTime": "15:05"}],
        },
    ).json()

    c_resp = client.post(
        "/connections",
        headers={"Authorization": f"Bearer {u1['token']}"},
        json={
            "requesterId": u1["user"]["userId"],
            "requesterName": "User One",
            "receiverId": u2["user"]["userId"],
            "receiverName": "User Two",
            "journeyId": j1["journeyId"],
            "targetJourneyId": j2["journeyId"],
            "matchedSegment": {"from": "Kochi", "to": "Kollam", "mode": "train"},
        },
    )
    assert c_resp.status_code == 201
    cid = c_resp.json()["connectionId"]

    # Peer key blocked before acceptance
    assert client.get(
        f"/connections/{cid}/peer-key",
        headers={"Authorization": f"Bearer {u1['token']}"},
    ).status_code == 403

    # Accept and fetch peer key
    client.patch(
        f"/connections/{cid}",
        headers={"Authorization": f"Bearer {u2['token']}"},
        json={"status": "accepted"},
    )
    pk = client.get(
        f"/connections/{cid}/peer-key",
        headers={"Authorization": f"Bearer {u1['token']}"},
    )
    assert pk.status_code == 200
    assert "testx2" in pk.json()["peerPublicKey"]

    # Nearby hubs endpoint returns curated fallback if Overpass is unreachable
    def _fail_urlopen(*a, **kw):
        raise OSError("offline")

    monkeypatch.setattr("handlers.local_api.urlopen", _fail_urlopen)
    nearby = client.get("/hubs/nearby?hub=kochi&radiusKm=5")
    assert nearby.status_code == 200
    body = nearby.json()
    assert body["hub"] == "kochi"
    assert all(p["distanceKm"] <= 5 for p in body["places"])
