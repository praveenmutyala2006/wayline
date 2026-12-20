from __future__ import annotations

from datetime import date, timedelta
from typing import Optional
from models.schemas import Journey, JourneyLeg, MatchedSegment, MatchResult, RuleBreakdownItem
from services.route_registry import find_corridor_overlap, normalize_location


def _to_minutes(hhmm: str) -> int:
    """Convert HH:MM string to minutes since midnight."""
    parts = hhmm.strip().split(":")
    if len(parts) != 2:
        raise ValueError(f"Invalid time format: {hhmm}")
    hours, mins = int(parts[0]), int(parts[1])
    return hours * 60 + mins


def _to_hhmm(minutes: int) -> str:
    """Convert minutes since midnight back to HH:MM."""
    minutes = max(0, min(23 * 60 + 59, minutes))
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def _compare_legs(
    leg_a: JourneyLeg,
    leg_b: JourneyLeg,
    time_tolerance_minutes: int = 45,
) -> Optional[MatchedSegment]:
    """
    Deterministically compare two individual journey legs.
    Rules:
    - Different transport modes are NEVER merged into a single shared leg.
    - Exact serviceId match is preferred when both legs carry a serviceId.
    - Otherwise, check curated corridor overlap in the same direction.
    - Departure/arrival windows must overlap within time_tolerance_minutes.
    """
    if leg_a.mode != leg_b.mode:
        return None

    overlap_pair = find_corridor_overlap(
        leg_a.mode,
        leg_a.from_loc,
        leg_a.to_loc,
        leg_b.from_loc,
        leg_b.to_loc,
    )
    if overlap_pair is None:
        return None

    shared_from_id, shared_to_id = overlap_pair
    _, shared_from_name = normalize_location(shared_from_id)
    _, shared_to_name = normalize_location(shared_to_id)

    dep_a = _to_minutes(leg_a.departureTime)
    arr_a = _to_minutes(leg_a.arrivalTime)
    dep_b = _to_minutes(leg_b.departureTime)
    arr_b = _to_minutes(leg_b.arrivalTime)

    # Handle overnight legs gracefully
    if arr_a < dep_a:
        arr_a += 24 * 60
    if arr_b < dep_b:
        arr_b += 24 * 60

    same_service = bool(
        leg_a.serviceId
        and leg_b.serviceId
        and leg_a.serviceId.strip().upper() == leg_b.serviceId.strip().upper()
    )

    dep_diff = abs(dep_a - dep_b)
    if not same_service and dep_diff > time_tolerance_minutes:
        return None

    # Check actual time interval overlap
    overlap_start = max(dep_a, dep_b)
    overlap_end = min(arr_a, arr_b)
    if overlap_end <= overlap_start:
        return None

    reasons: list[str] = []
    if same_service:
        reasons.append(f"Same {leg_a.mode} service ({leg_a.serviceId}).")
        match_type = "exact_service"
    else:
        reasons.append(f"Compatible {leg_a.mode} route corridor in the same direction.")
        match_type = "route_corridor"

    reasons.append("Compatible travel date and overlapping time window.")

    a_from_id, _ = normalize_location(leg_a.from_loc)
    a_to_id, _ = normalize_location(leg_a.to_loc)
    b_from_id, _ = normalize_location(leg_b.from_loc)
    b_to_id, _ = normalize_location(leg_b.to_loc)

    if (a_from_id, a_to_id) != (b_from_id, b_to_id):
        reasons.append(
            f"Partial leg overlap: you share {shared_from_name} → {shared_to_name} even though leg endpoints differ."
        )

    return MatchedSegment(
        **{
            "from": shared_from_name,
            "to": shared_to_name,
            "mode": leg_a.mode,
            "serviceId": leg_a.serviceId if same_service else None,
            "overlapStart": _to_hhmm(overlap_start),
            "overlapEnd": _to_hhmm(overlap_end),
            "estimatedMinutes": overlap_end - overlap_start,
            "matchType": match_type,
            "reasons": reasons,
        }
    )


def _find_transfer_hub_overlaps(
    journey_a: Journey,
    journey_b: Journey,
    matched_legs_locations: set[str],
    transfer_window_minutes: int = 90,
) -> list[MatchedSegment]:
    """
    Identify shared intermediate transfer hubs where both travellers wait/transfer
    at a similar time, even if they don't share the same onward vehicle.
    """
    hubs_a: dict[str, tuple[str, int]] = {}
    for leg in journey_a.legs[:-1]:
        loc_id, loc_name = normalize_location(leg.to_loc)
        hubs_a[loc_id] = (loc_name, _to_minutes(leg.arrivalTime))

    hubs_b: dict[str, tuple[str, int]] = {}
    for leg in journey_b.legs[:-1]:
        loc_id, loc_name = normalize_location(leg.to_loc)
        hubs_b[loc_id] = (loc_name, _to_minutes(leg.arrivalTime))

    transfer_matches: list[MatchedSegment] = []
    for loc_id, (loc_name, arr_a) in hubs_a.items():
        if loc_id in hubs_b and loc_id not in matched_legs_locations:
            _, arr_b = hubs_b[loc_id]
            if abs(arr_a - arr_b) <= transfer_window_minutes:
                start_m = min(arr_a, arr_b)
                end_m = max(arr_a, arr_b) + 30
                transfer_matches.append(
                    MatchedSegment(
                        **{
                            "from": loc_name,
                            "to": loc_name,
                            "mode": "auto",
                            "serviceId": None,
                            "overlapStart": _to_hhmm(start_m),
                            "overlapEnd": _to_hhmm(end_m),
                            "estimatedMinutes": 30,
                            "matchType": "transfer_hub",
                            "reasons": [
                                f"Both travellers transfer through {loc_name} within {abs(arr_a - arr_b)} minutes.",
                                "Useful for sharing local station tips, waiting areas, or onward autos.",
                            ],
                        }
                    )
                )
    return transfer_matches


def _shift_journey_by_delay(journey: Journey, delay_minutes: int) -> Journey:
    if delay_minutes == 0:
        return journey
    shifted_legs: list[JourneyLeg] = []
    crosses_midnight = False
    for idx, leg in enumerate(journey.legs):
        dep_m = _to_minutes(leg.departureTime) + delay_minutes
        arr_m = _to_minutes(leg.arrivalTime) + delay_minutes
        if idx == 0 and dep_m >= 1440:
            crosses_midnight = True
        shifted_legs.append(
            JourneyLeg(
                **{
                    "legId": leg.legId,
                    "mode": leg.mode,
                    "from": leg.from_loc,
                    "to": leg.to_loc,
                    "serviceId": leg.serviceId,
                    "departureTime": _to_hhmm(dep_m % 1440),
                    "arrivalTime": _to_hhmm(arr_m % 1440),
                    "intermediateStops": leg.intermediateStops,
                }
            )
        )
    new_date = journey.travelDate
    if crosses_midnight:
        new_date = (date.fromisoformat(journey.travelDate) + timedelta(days=1)).isoformat()
    return journey.model_copy(update={"legs": shifted_legs, "travelDate": new_date})


def find_matches_for_journey(
    target: Journey,
    candidates: list[Journey],
    time_tolerance_minutes: int = 45,
    delay_minutes: int = 0,
) -> list[MatchResult]:
    """
    Deterministic, explainable partial-journey matching engine.
    Compares `target` (optionally shifted by `delay_minutes`) against `candidates`
    leg-by-leg on the same travelDate.
    """
    if target.status != "active":
        return []

    effective_target = _shift_journey_by_delay(target, delay_minutes)
    effective_tol = (
        effective_target.maxWaitMinutes
        if time_tolerance_minutes == 45 and effective_target.maxWaitMinutes != 60
        else time_tolerance_minutes
    )
    results: list[MatchResult] = []
    for candidate in candidates:
        if candidate.journeyId == effective_target.journeyId:
            continue
        if candidate.userId == effective_target.userId:
            continue
        if candidate.status != "active":
            continue
        if candidate.travelDate != effective_target.travelDate:
            continue
        # Step 3: Companion range & budget compatibility
        if (
            candidate.companionsMax < effective_target.companionsMin
            or effective_target.companionsMax < candidate.companionsMin
        ):
            continue
        if (
            effective_target.budgetMax < 5000
            and candidate.budgetMax < 5000
            and candidate.budgetMax > effective_target.budgetMax * 2
        ):
            continue

        shared_segments: list[MatchedSegment] = []
        covered_hubs: set[str] = set()
        matched_target_leg_ids: set[str] = set()

        for leg_a in effective_target.legs:
            for leg_b in candidate.legs:
                seg = _compare_legs(leg_a, leg_b, effective_tol)
                if seg is not None:
                    shared_segments.append(seg)
                    matched_target_leg_ids.add(leg_a.legId)
                    f_id, _ = normalize_location(seg.from_loc)
                    t_id, _ = normalize_location(seg.to_loc)
                    covered_hubs.add(f_id)
                    covered_hubs.add(t_id)

        transfer_hubs = _find_transfer_hub_overlaps(effective_target, candidate, covered_hubs)
        shared_segments.extend(transfer_hubs)

        if not shared_segments:
            continue

        leg_summaries = [
            f"{leg.from_loc} → {leg.to_loc} ({leg.mode.title()})"
            for leg in candidate.legs
        ]

        primary = shared_segments[0]
        if primary.matchType == "transfer_hub":
            summary = f"Shared transfer at {primary.from_loc} around {primary.overlapStart}"
        else:
            summary = (
                f"Share {primary.from_loc} → {primary.to_loc} by {primary.mode.title()}"
                + (f" ({len(shared_segments)} overlapping segments)" if len(shared_segments) > 1 else "")
            )

        # Deterministic 100-point rule breakdown
        non_hub_segs = [s for s in shared_segments if s.matchType != "transfer_hub"]
        leg_ratio = min(1.0, len(matched_target_leg_ids) / max(1, len(effective_target.legs)))
        route_pts = round(45.0 * leg_ratio, 1)

        # Measure actual departure time proximity for finer ranking
        min_dep_diff = effective_tol
        for leg_a in effective_target.legs:
            for leg_b in candidate.legs:
                if leg_a.mode == leg_b.mode:
                    diff = abs(_to_minutes(leg_a.departureTime) - _to_minutes(leg_b.departureTime))
                    if diff < min_dep_diff:
                        min_dep_diff = diff

        exact_count = sum(1 for s in non_hub_segs if s.matchType == "exact_service")
        if exact_count > 0:
            time_pts = round(25.0 - min(5.0, min_dep_diff * 0.2), 1)
        elif non_hub_segs:
            closeness = max(0.0, 1.0 - (min_dep_diff / max(1, effective_tol)))
            time_pts = round(14.0 + 9.0 * closeness, 1)
        else:
            time_pts = 11.0

        mode_pts = 15.0 if non_hub_segs else 5.0
        has_transfer_evidence = bool(transfer_hubs) or len(matched_target_leg_ids) >= 2
        transfer_pts = 15.0 if (bool(transfer_hubs) and len(matched_target_leg_ids) >= 2) else (12.0 if has_transfer_evidence else 7.0)
        total_score = int(round(route_pts + time_pts + mode_pts + transfer_pts))

        breakdown = [
            RuleBreakdownItem(
                key="route",
                label="Route overlap",
                score=route_pts,
                maxScore=45,
                detail=f"{len(matched_target_leg_ids)} of {len(effective_target.legs)} legs match",
            ),
            RuleBreakdownItem(
                key="time",
                label="Time match",
                score=time_pts,
                maxScore=25,
                detail=f"Same service · {min_dep_diff}m apart" if exact_count > 0 else f"{min_dep_diff}m apart",
            ),
            RuleBreakdownItem(
                key="mode",
                label="Transport mode",
                score=mode_pts,
                maxScore=15,
                detail="Same transport mode",
            ),
            RuleBreakdownItem(
                key="transfer",
                label="Transfer point",
                score=transfer_pts,
                maxScore=15,
                detail="Shared transfer stop" if has_transfer_evidence else "Single leg match",
            ),
        ]

        public_handle = candidate.publicHandle or candidate.travellerName
        results.append(
            MatchResult(
                matchId=f"match_{effective_target.journeyId}_{candidate.journeyId}",
                otherJourneyId=candidate.journeyId,
                otherUserId=candidate.userId,
                otherTravellerName=public_handle,
                otherPublicHandle=public_handle,
                otherTravellerTag=candidate.travellerTag,
                otherOrigin=candidate.origin,
                otherDestination=candidate.destination,
                otherLegsSummary=leg_summaries,
                sharedSegments=shared_segments,
                overallSummary=summary,
                matchScore=total_score,
                rulesHash="wl-1.0.0-45.25.15.15",
                ruleBreakdown=breakdown,
            )
        )

    results.sort(key=lambda r: (r.matchScore, sum(s.estimatedMinutes for s in r.sharedSegments)), reverse=True)
    # Keep best match per otherUserId so duplicate saved trips don't clutter results
    deduped: list[MatchResult] = []
    seen_users: set[str] = set()
    for r in results:
        if r.otherUserId not in seen_users:
            seen_users.add(r.otherUserId)
            deduped.append(r)
    return deduped


def compute_transfer_layovers(journey: Journey, delay_minutes: int = 0) -> list[dict]:
    """
    Deterministically compute transfer hubs and available layover minutes
    between consecutive legs of a multi-modal journey.
    """
    effective = _shift_journey_by_delay(journey, delay_minutes)
    layovers: list[dict] = []
    for idx in range(len(effective.legs) - 1):
        current_leg = effective.legs[idx]
        next_leg = effective.legs[idx + 1]
        arr_min = _to_minutes(current_leg.arrivalTime)
        dep_min = _to_minutes(next_leg.departureTime)
        if dep_min < arr_min:
            dep_min += 24 * 60
        layover_mins = dep_min - arr_min
        loc_id, loc_name = normalize_location(current_leg.to_loc)
        layovers.append(
            {
                "locationId": loc_id,
                "locationName": loc_name,
                "arrivingMode": current_leg.mode,
                "departingMode": next_leg.mode,
                "arrivalTime": current_leg.arrivalTime,
                "departureTime": next_leg.departureTime,
                "layoverMinutes": layover_mins,
            }
        )
    return layovers

