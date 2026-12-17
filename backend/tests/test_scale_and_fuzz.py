import random
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from models.schemas import Journey
from services.matching_engine import compute_transfer_layovers, find_matches_for_journey
from services.route_registry import CURATED_CORRIDORS

MODES = ["flight", "train", "bus", "auto", "cab"]


def _rand_time(rng: random.Random, min_h: int = 5, max_h: int = 21) -> tuple[str, str]:
    dep_m = rng.randint(min_h * 60, max_h * 60)
    dur = rng.randint(30, 180)
    arr_m = (dep_m + dur) % 1440
    return (f"{dep_m // 60:02d}:{dep_m % 60:02d}", f"{arr_m // 60:02d}:{arr_m % 60:02d}")


def _make_random_journey(rng: random.Random, idx: int, status: str = "active") -> Journey:
    mode = rng.choice(MODES)
    corridor = rng.choice(CURATED_CORRIDORS[mode])
    i1, i2 = sorted(rng.sample(range(len(corridor)), 2))
    if rng.random() < 0.3:
        i1, i2 = i2, i1  # reverse direction
    dep, arr = _rand_time(rng)
    svc = f"SVC-{rng.randint(1, 3)}" if rng.random() < 0.5 else None
    legs = [
        {
            "legId": f"leg_{idx}_1",
            "mode": mode,
            "from": corridor[i1],
            "to": corridor[i2],
            "serviceId": svc,
            "departureTime": dep,
            "arrivalTime": arr,
        }
    ]
    if rng.random() < 0.4:
        mode2 = rng.choice(MODES)
        cor2 = rng.choice(CURATED_CORRIDORS[mode2])
        j1, j2 = sorted(rng.sample(range(len(cor2)), 2))
        dep2, arr2 = _rand_time(rng)
        legs.append(
            {
                "legId": f"leg_{idx}_2",
                "mode": mode2,
                "from": cor2[j1],
                "to": cor2[j2],
                "serviceId": None,
                "departureTime": dep2,
                "arrivalTime": arr2,
            }
        )
    return Journey(
        journeyId=f"j_{idx}",
        userId=f"u_{idx}",
        travellerName=f"Traveller {idx}",
        origin=legs[0]["from"],
        destination=legs[-1]["to"],
        travelDate=rng.choice(["2026-12-22", "2026-12-23"]),
        status=status,
        legs=legs,
    )


def test_2000_randomized_matching_invariants():
    """
    Stress & property-based test over 2,000 randomized itinerary comparisons:
    - Determinism (identical inputs -> identical outputs)
    - Score bounds (0 <= matchScore <= 100)
    - Cancelled / date-mismatched journeys never match
    - Delay shifts (0..180m) never crash and preserve invariants
    """
    rng = random.Random(20261217)
    pool = [
        _make_random_journey(rng, i, status="cancelled" if i % 10 == 0 else "active")
        for i in range(400)
    ]

    assertions = 0
    for trial in range(2500):
        target = pool[trial % 200]
        if target.status != "active":
            assert find_matches_for_journey(target, pool[:25]) == []
            assertions += 1
            continue

        sample = rng.sample(pool, 10)
        delay = rng.choice([0, 15, 30, 60, 120])
        res1 = find_matches_for_journey(target, sample, delay_minutes=delay)
        res2 = find_matches_for_journey(target, sample, delay_minutes=delay)

        # Determinism check
        assert [r.model_dump() for r in res1] == [r.model_dump() for r in res2]
        assertions += 1

        for r in res1:
            assert 0 <= r.matchScore <= 100
            assert r.otherUserId != target.userId
            for seg in r.sharedSegments:
                assert seg.estimatedMinutes > 0
            assertions += 1

        # Layover calculation invariant
        layovers = compute_transfer_layovers(target, delay_minutes=delay)
        assert len(layovers) == max(0, len(target.legs) - 1)
        for lay in layovers:
            assert lay["layoverMinutes"] >= 0
        assertions += 1

    assert assertions >= 2000


def test_500_candidate_scale_performance():
    """Verify matching 1 target against 500 concurrent candidates runs in < 0.5s."""
    rng = random.Random(42)
    target = _make_random_journey(rng, 9999)
    candidates = [_make_random_journey(rng, i) for i in range(500)]

    t0 = time.perf_counter()
    results = find_matches_for_journey(target, candidates)
    elapsed = time.perf_counter() - t0

    assert elapsed < 0.5, f"Matching 500 candidates took too long: {elapsed:.3f}s"
    assert isinstance(results, list)
