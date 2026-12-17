"""
Seed Amazon DynamoDB tables after `sam deploy`.
Usage:
  JOURNEYS_TABLE=... CONNECTIONS_TABLE=... TIPS_TABLE=... python scripts/seed_dynamo.py
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

import boto3

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from services.seed_data import get_seed_journeys, get_seed_tips


def main() -> None:
    dynamodb = boto3.resource("dynamodb")
    journeys_table = dynamodb.Table(os.environ["JOURNEYS_TABLE"])
    tips_table = dynamodb.Table(os.environ["TIPS_TABLE"])

    for j in get_seed_journeys():
        journeys_table.put_item(Item=j.model_dump(by_alias=True))
        print(f"Seeded journey: {j.journeyId}")

    for t in get_seed_tips():
        tips_table.put_item(Item=t.model_dump())
        print(f"Seeded tip: {t.tipId}")


if __name__ == "__main__":
    main()
