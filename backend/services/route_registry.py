from __future__ import annotations

from typing import Optional

# Canonical location registry for Indian corridors
LOCATION_ALIASES: dict[str, tuple[str, str]] = {
    "hyderabad": ("hyderabad", "Hyderabad"),
    "hyd": ("hyderabad", "Hyderabad"),
    "rgia": ("hyderabad", "Hyderabad"),
    "secunderabad": ("hyderabad", "Hyderabad"),
    "kochi": ("kochi", "Kochi"),
    "cok": ("kochi", "Kochi"),
    "ernakulam": ("kochi", "Kochi"),
    "ernakulam junction": ("kochi", "Kochi"),
    "ers": ("kochi", "Kochi"),
    "alappuzha": ("alappuzha", "Alappuzha"),
    "alleppey": ("alappuzha", "Alappuzha"),
    "kayamkulam": ("kayamkulam", "Kayamkulam"),
    "kyj": ("kayamkulam", "Kayamkulam"),
    "oachira": ("oachira", "Oachira"),
    "ocr": ("oachira", "Oachira"),
    "karunagappally": ("karunagappally", "Karunagappally"),
    "kpy": ("karunagappally", "Karunagappally"),
    "kollam": ("kollam", "Kollam"),
    "qln": ("kollam", "Kollam"),
    "amritapuri": ("amritapuri", "Amritapuri"),
    "vallikavu": ("amritapuri", "Amritapuri"),
    "bengaluru": ("bengaluru", "Bengaluru"),
    "bangalore": ("bengaluru", "Bengaluru"),
    "blr": ("bengaluru", "Bengaluru"),
    "chennai": ("chennai", "Chennai"),
    "maa": ("chennai", "Chennai"),
    "thiruvananthapuram": ("trivandrum", "Thiruvananthapuram"),
    "trivandrum": ("trivandrum", "Thiruvananthapuram"),
    "tvc": ("trivandrum", "Thiruvananthapuram"),
    "mumbai": ("mumbai", "Mumbai"),
    "bom": ("mumbai", "Mumbai"),
    "pune": ("pune", "Pune"),
    "pnq": ("pune", "Pune"),
    "lonavala": ("lonavala", "Lonavala"),
    "delhi": ("delhi", "New Delhi"),
    "new delhi": ("delhi", "New Delhi"),
    "del": ("delhi", "New Delhi"),
    "jaipur": ("jaipur", "Jaipur"),
    "jpr": ("jaipur", "Jaipur"),
    "coimbatore": ("coimbatore", "Coimbatore"),
    "cbe": ("coimbatore", "Coimbatore"),
}

# Ordered directed corridors per transport mode
CURATED_CORRIDORS: dict[str, list[list[str]]] = {
    "flight": [
        ["hyderabad", "kochi", "trivandrum"],
        ["bengaluru", "kochi", "trivandrum"],
        ["chennai", "kochi"],
        ["mumbai", "bengaluru", "kochi"],
        ["delhi", "hyderabad", "bengaluru"],
    ],
    "train": [
        ["kochi", "alappuzha", "kayamkulam", "oachira", "karunagappally", "kollam", "trivandrum"],
        ["hyderabad", "chennai", "coimbatore", "kochi"],
        ["mumbai", "lonavala", "pune"],
        ["delhi", "jaipur"],
    ],
    "bus": [
        ["kochi", "alappuzha", "kayamkulam", "oachira", "karunagappally", "kollam"],
        ["kayamkulam", "amritapuri"],
        ["karunagappally", "amritapuri"],
        ["mumbai", "lonavala", "pune"],
        ["delhi", "jaipur"],
    ],
    "auto": [
        ["kayamkulam", "amritapuri"],
        ["karunagappally", "amritapuri"],
        ["oachira", "amritapuri"],
    ],
    "cab": [
        ["kochi", "kayamkulam", "amritapuri"],
        ["kayamkulam", "amritapuri"],
        ["karunagappally", "amritapuri"],
        ["mumbai", "lonavala", "pune"],
    ],
}


def normalize_location(raw: str) -> tuple[str, str]:
    """Return (canonical_id, display_name) for a raw location string."""
    cleaned = " ".join(raw.strip().lower().split())
    if cleaned in LOCATION_ALIASES:
        return LOCATION_ALIASES[cleaned]
    return (cleaned.replace(" ", "_"), raw.strip().title())


def find_corridor_overlap(
    mode: str,
    from_a: str,
    to_a: str,
    from_b: str,
    to_b: str,
) -> Optional[tuple[str, str]]:
    """
    Determine if two directed legs on the same transport mode share a directed
    sub-segment along any curated corridor. Returns (shared_from_id, shared_to_id)
    or None if no directed overlap exists.
    """
    a_start, _ = normalize_location(from_a)
    a_end, _ = normalize_location(to_a)
    b_start, _ = normalize_location(from_b)
    b_end, _ = normalize_location(to_b)

    if a_start == b_start and a_end == b_end and a_start != a_end:
        return (a_start, a_end)

    corridors = CURATED_CORRIDORS.get(mode, [])
    for corridor in corridors:
        if (
            a_start in corridor
            and a_end in corridor
            and b_start in corridor
            and b_end in corridor
        ):
            idx_a1, idx_a2 = corridor.index(a_start), corridor.index(a_end)
            idx_b1, idx_b2 = corridor.index(b_start), corridor.index(b_end)

            dir_a = idx_a2 - idx_a1
            dir_b = idx_b2 - idx_b1
            if dir_a == 0 or dir_b == 0 or (dir_a > 0) != (dir_b > 0):
                continue

            if dir_a > 0:
                overlap_start_idx = max(idx_a1, idx_b1)
                overlap_end_idx = min(idx_a2, idx_b2)
                if overlap_start_idx < overlap_end_idx:
                    return (corridor[overlap_start_idx], corridor[overlap_end_idx])
            else:
                overlap_start_idx = min(idx_a1, idx_b1)
                overlap_end_idx = max(idx_a2, idx_b2)
                if overlap_start_idx > overlap_end_idx:
                    return (corridor[overlap_start_idx], corridor[overlap_end_idx])

    return None
