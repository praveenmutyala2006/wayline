import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from models.schemas import Journey
from services.matching_engine import find_matches_for_journey


def _make_journey(
    jid: str,
    uid: str,
    origin: str,
    dest: str,
    date: str,
    legs: list[dict],
    status: str = "active",
) -> Journey:
    return Journey(
        journeyId=jid,
        userId=uid,
        travellerName=f"Traveller {uid}",
        origin=origin,
        destination=dest,
        travelDate=date,
        status=status,
        legs=legs,
    )


def test_same_origin_different_destination_multi_leg_match():
    a = _make_journey(
        "jA",
        "uA",
        "Hyderabad",
        "Amritapuri",
        "2026-12-22",
        [
            {
                "legId": "l1",
                "mode": "flight",
                "from": "Hyderabad",
                "to": "Kochi",
                "serviceId": "6E-642",
                "departureTime": "08:00",
                "arrivalTime": "10:00",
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
    )
    b = _make_journey(
        "jB",
        "uB",
        "Hyderabad",
        "Oachira",
        "2026-12-22",
        [
            {
                "legId": "l3",
                "mode": "flight",
                "from": "Hyderabad",
                "to": "Kochi",
                "serviceId": "6E-642",
                "departureTime": "08:00",
                "arrivalTime": "10:00",
            },
            {
                "legId": "l4",
                "mode": "train",
                "from": "Kochi",
                "to": "Oachira",
                "serviceId": "16305-ERS",
                "departureTime": "12:00",
                "arrivalTime": "14:50",
            },
        ],
    )
    matches = find_matches_for_journey(a, [b])
    assert len(matches) == 1
    segs = matches[0].sharedSegments
    assert len(segs) == 2
    assert segs[0].mode == "flight" and segs[0].from_loc == "Hyderabad" and segs[0].to_loc == "Kochi"
    assert segs[1].mode == "train" and segs[1].from_loc == "Kochi" and segs[1].to_loc == "Kayamkulam"


def test_different_modes_are_never_merged():
    a = _make_journey(
        "jA",
        "uA",
        "Kochi",
        "Kayamkulam",
        "2026-12-22",
        [
            {
                "legId": "l1",
                "mode": "train",
                "from": "Kochi",
                "to": "Kayamkulam",
                "departureTime": "12:00",
                "arrivalTime": "14:30",
            }
        ],
    )
    b = _make_journey(
        "jB",
        "uB",
        "Kochi",
        "Kayamkulam",
        "2026-12-22",
        [
            {
                "legId": "l2",
                "mode": "bus",
                "from": "Kochi",
                "to": "Kayamkulam",
                "departureTime": "12:00",
                "arrivalTime": "15:00",
            }
        ],
    )
    assert find_matches_for_journey(a, [b]) == []


def test_incompatible_timings_do_not_match():
    a = _make_journey(
        "jA",
        "uA",
        "Kochi",
        "Kayamkulam",
        "2026-12-22",
        [
            {
                "legId": "l1",
                "mode": "train",
                "from": "Kochi",
                "to": "Kayamkulam",
                "departureTime": "07:00",
                "arrivalTime": "09:30",
            }
        ],
    )
    b = _make_journey(
        "jB",
        "uB",
        "Kochi",
        "Kayamkulam",
        "2026-12-22",
        [
            {
                "legId": "l2",
                "mode": "train",
                "from": "Kochi",
                "to": "Kayamkulam",
                "departureTime": "14:00",
                "arrivalTime": "16:30",
            }
        ],
    )
    assert find_matches_for_journey(a, [b]) == []


def test_cancelled_journey_and_date_mismatch_excluded():
    a = _make_journey(
        "jA",
        "uA",
        "Kochi",
        "Kayamkulam",
        "2026-12-22",
        [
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
    )
    cancelled = _make_journey(
        "jC",
        "uC",
        "Kochi",
        "Kayamkulam",
        "2026-12-22",
        a.legs,
        status="cancelled",
    )
    wrong_date = _make_journey(
        "jD",
        "uD",
        "Kochi",
        "Kayamkulam",
        "2026-12-23",
        a.legs,
    )
    assert find_matches_for_journey(a, [cancelled, wrong_date]) == []


def test_opposite_direction_does_not_match():
    a = _make_journey(
        "jA",
        "uA",
        "Kochi",
        "Kayamkulam",
        "2026-12-22",
        [
            {
                "legId": "l1",
                "mode": "train",
                "from": "Kochi",
                "to": "Kayamkulam",
                "departureTime": "12:00",
                "arrivalTime": "14:30",
            }
        ],
    )
    b = _make_journey(
        "jB",
        "uB",
        "Kayamkulam",
        "Kochi",
        "2026-12-22",
        [
            {
                "legId": "l2",
                "mode": "train",
                "from": "Kayamkulam",
                "to": "Kochi",
                "departureTime": "12:00",
                "arrivalTime": "14:30",
            }
        ],
    )
    assert find_matches_for_journey(a, [b]) == []
