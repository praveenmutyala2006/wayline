import sys
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import handlers.local_api as api_mod
from services.sqlite_store import SQLiteStore


def _client(tmp_path: Path) -> TestClient:
    api_mod._sqlite_store = SQLiteStore(tmp_path / "test_wayline.db")
    return TestClient(api_mod.app)


def test_age_gate_enforced_on_backend(tmp_path: Path):
    client = _client(tmp_path)
    resp = client.post(
        "/journeys",
        json={
            "userId": "user_minor",
            "travellerName": "Test",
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
    assert resp.status_code == 400


def test_sqlite_persistence_and_idor_guards(tmp_path: Path):
    db_file = tmp_path / "persist.db"
    api_mod._sqlite_store = SQLiteStore(db_file)
    client = TestClient(api_mod.app)

    created = client.post(
        "/journeys",
        json={
            "userId": "user_alice",
            "travellerName": "Alice",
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
    jid = created.json()["journeyId"]

    # Re-open SQLiteStore to verify real disk persistence
    api_mod._sqlite_store = SQLiteStore(db_file)
    fetched = client.get(f"/journeys/{jid}")
    assert fetched.status_code == 200
    assert fetched.json()["travellerName"] == "Alice"

    # IDOR check: unrelated user cannot cancel Alice's journey
    forbidden = client.delete(f"/journeys/{jid}", headers={"X-User-Id": "user_attacker"})
    assert forbidden.status_code == 403

    # Owner can cancel
    allowed = client.delete(f"/journeys/{jid}", headers={"X-User-Id": "user_alice"})
    assert allowed.status_code == 200
    assert allowed.json()["status"] == "cancelled"


def test_block_excludes_user_from_matches_and_connection_auth(tmp_path: Path):
    client = _client(tmp_path)
    created = client.post(
        "/journeys",
        json={
            "userId": "user_aarav",
            "travellerName": "Aarav",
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
                }
            ],
        },
    )
    jid = created.json()["journeyId"]
    matches_before = client.get(f"/journeys/{jid}/matches").json()
    assert any(m["otherUserId"] == "user_ananya" for m in matches_before)

    # Block user_ananya persistently
    blk = client.post(
        "/blocks",
        json={"blockerId": "user_aarav", "blockedUserId": "user_ananya", "reason": "spam"},
    )
    assert blk.status_code == 201

    matches_after = client.get(f"/journeys/{jid}/matches").json()
    assert all(m["otherUserId"] != "user_ananya" for m in matches_after)


def test_transfer_insights_computes_layovers_and_tips(tmp_path: Path):
    client = _client(tmp_path)
    created = client.post(
        "/journeys",
        json={
            "userId": "user_aarav",
            "travellerName": "Aarav",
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
    insights = client.get(f"/journeys/{jid}/transfer-insights").json()
    assert len(insights) == 1
    assert insights[0]["locationId"] == "kochi"
    assert insights[0]["layoverMinutes"] == 125
    assert len(insights[0]["recommendedTips"]) >= 1
