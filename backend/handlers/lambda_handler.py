from __future__ import annotations

from mangum import Mangum
from handlers.local_api import app

# Expose ASGI FastAPI app to AWS Lambda + HTTP API Gateway v2
handler = Mangum(app, lifespan="off")
