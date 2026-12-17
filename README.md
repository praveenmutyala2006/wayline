# Wayline

### Find people travelling your way. Make every connection easier.

> A multi-modal travel companion platform that helps people discover others travelling along overlapping parts of their journey and access useful, location-specific knowledge at their stops and transfer points.

**Event:** Winter Hacks 2026 — WeMakeDevs × AWS Builder Center  
**Hackathon dates:** December 17–20, 2026  
**Project status:** Active prototype development  
**Working project name:** Wayline

---

## 1. Project Overview

### 1.1 The Problem
Travelling isn't always difficult because of the distance — sometimes the most inconvenient parts are the connections in between.

Consider someone travelling from **Hyderabad → Amritapuri**:
- Flight: Hyderabad → Kochi
- Train: Kochi → Kayamkulam
- Local Bus / Auto: Kayamkulam → Amritapuri

Along the way, travellers face:
- Travelling alone for long distances without knowing anyone on the same route.
- Long waiting periods between connections.
- Difficulty coordinating shared autos or cabs.
- Not knowing where to eat, wait comfortably, or charge devices at unfamiliar stations.

### 1.2 Our Proposed Solution
Wayline brings two things together:
1. **Partial-Journey Overlap Matching:** Deterministic, explainable matching across individual travel legs (Flight, Train, Bus/Auto) even when starting points or final destinations differ.
2. **Context-Aware Transfer-Point Knowledge:** Practical local tips (food, waiting areas, charging, restrooms, local transport) filtered by location, category, available layover time, and freshness.

---

## 2. Architecture & AWS Integration

```text
                  USER
                    |
                    v
      React + TypeScript + Vite Frontend
    (Lenis · GSAP · Vanta/Three · Tailwind)
                    |
                    v
              AWS Amplify
              (Web Hosting)
                    |
                    v
             Amazon API Gateway
                    |
                    v
              AWS Lambda (Python)
          /        |         \
         v         v          v
  Journey       Matching     Local Tips
  Services      Engine       Services
        \          |          /
         v         v         v
            Amazon DynamoDB
                    |
             Amazon Cognito
            (Authentication)
```

---

## 3. Repository Structure

```text
wayline/
├── frontend/               # React + TypeScript + Vite + Lenis + GSAP + Vanta + Three.js
├── backend/
│   ├── models/             # Pydantic/dataclass schemas & curated route registry
│   ├── services/           # Deterministic matching_engine.py, journey, connection & tip services
│   ├── handlers/           # FastAPI local dev server + AWS Lambda API Gateway handlers
│   └── tests/              # Comprehensive unit tests for matching & tips
├── infrastructure/
│   └── template.yaml       # AWS SAM template (API Gateway, Lambda, DynamoDB, Cognito)
└── docs/                   # Architecture & API specs
```

---

## 4. Local Development Quickstart

### Backend (Python)
```bash
cd wayline/backend
pip install -r requirements.txt
pytest tests/ -v
uvicorn handlers.local_api:app --reload --port 8002
```

### Frontend (React + Vite)
```bash
cd wayline/frontend
npm install
npm run dev
```

---

## 5. Core Principle

**You don't have to be going to the same place to be travelling together.**
