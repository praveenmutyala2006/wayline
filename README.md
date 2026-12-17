# Wayline

### Find people travelling your way. Make every connection easier.

> A multi-modal travel companion platform that helps people discover others travelling along overlapping parts of their journey and access time-filtered, location-specific knowledge at their stops and transfer points.

**Event:** Winter Hacks 2026 — WeMakeDevs × AWS Builder Center  
**Hackathon dates:** December 17–20, 2026  
**Repository:** https://github.com/praveenmutyala2006/wayline

---

## 1. Core Idea & Differentiation

**You don't have to be going to the same place to be travelling together.**

Instead of matching only by final destination, Wayline decomposes each trip into individual legs (`Flight`, `Train`, `Bus`, `Auto`, `Cab`) and runs a **100-point deterministic, explainable matching engine**:

- **Route overlap (45 pts):** Counts distinct overlapping legs along directed corridors.
- **Time fit (25 pts):** Checks exact service matches and compatible departure/arrival windows (with a live `+15m` / `+30m` delay simulator).
- **Same mode (15 pts):** Never merges different transport modes into a single shared leg.
- **Transfer fit (15 pts):** Identifies shared transfer hubs and computes exact layover minutes to surface time-filtered station tips.

### Competitor Comparison
| Product | What it does | How Wayline differentiates |
|---|---|---|
| **Neruvi** | Partial-route matching with route/origin restrictions | Multi-modal leg decomposition + layover-aware transfer-point tips |
| **Raahi / Floo** | Destination & travel-date matching | Exact intermediate leg overlap + deterministic 100-pt rule breakdown |

---

## 2. AWS Architecture

```text
                  USER
                    |
                    v
      React + TypeScript + Vite Frontend
     (Newsreader · Manrope · Geist Mono)
                    |
                    v
          AWS Amplify Hosting
                    |
                    v
      Amazon API Gateway (HTTP API v2)
                    |
                    v
         AWS Lambda (Python 3.12)
       /            |            \
      v             v             v
  Journeys      Matching       Layover &
  Service       Engine        Tips Service
       \            |            /
        v           v           v
      Amazon DynamoDB (PAY_PER_REQUEST)
   (JourneysTable · ConnectionsTable · TipsTable)

   IAM (Least Privilege) · CloudWatch (Logs)
```

---

## 3. Local Development Quickstart

### One-Command Start (Windows PowerShell)
```powershell
cd wayline
powershell -ExecutionPolicy Bypass -File scripts/run_dev.ps1
```

### Manual Start
```powershell
# Terminal 1 — Backend API (SQLite persistent store, port 8002)
cd wayline/backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m pytest tests/ -v
.\.venv\Scripts\python.exe -m uvicorn handlers.local_api:app --host 127.0.0.1 --port 8002

# Terminal 2 — Frontend (port 5174, proxies /api -> :8002)
cd wayline/frontend
npm install
npm run dev
```

---

## 4. AWS Deployment Guide (Day 3)

1. **Deploy Backend (`API Gateway + Lambda + DynamoDB`):**
   ```powershell
   cd wayline/infrastructure
   sam build
   sam deploy --guided
   ```
2. **Seed DynamoDB Tables:**
   ```powershell
   cd wayline/backend
   $env:JOURNEYS_TABLE="<JourneysTable>"
   $env:CONNECTIONS_TABLE="<ConnectionsTable>"
   $env:TIPS_TABLE="<TipsTable>"
   .\.venv\Scripts\python.exe scripts/seed_dynamo.py
   ```
3. **Deploy Frontend (`AWS Amplify Hosting`):**
   - Connect `https://github.com/praveenmutyala2006/wayline` in AWS Amplify.
   - Set app root to `frontend` and environment variable `VITE_API_URL` to your API Gateway endpoint.

---

## 5. Third-Party Credits & AI Tools Disclosure

### Open-Source Libraries
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, React Router, Lenis, GSAP, Three.js, Lucide Icons, `@fontsource/newsreader`, `@fontsource/manrope`, `@fontsource/geist-mono`.
- **Backend:** Python, FastAPI, Uvicorn, Pydantic, Boto3, Pytest, HTTPX.

### AI Coding Tools Used
- **Antigravity** (architecture, full-stack implementation, browser & test verification)
- **CodeRabbit** (automated PR review & code quality checks)
