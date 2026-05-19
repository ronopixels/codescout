from fastapi import FastAPI, Request, HTTPException, Header
from fastapi.responses import HTMLResponse, JSONResponse
from pydantic import BaseModel
from typing import Optional, Dict, Any
import json
import os
import sys

# Add the current directory to Python path for imports
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

try:
    from github_webhook import verify_webhook_signature, handle_webhook
except ImportError:
    # Fallback if webhook module doesn't exist yet
    def verify_webhook_signature(body, signature):
        return True
    async def handle_webhook(event, payload):
        return {"status": "webhook received"}

try:
    from github_integration import router as github_router
    HAS_GITHUB_ROUTER = True
except ImportError:
    HAS_GITHUB_ROUTER = False

app = FastAPI()

# Include GitHub integration routes if available
if HAS_GITHUB_ROUTER:
    app.include_router(github_router)

class HelloResponse(BaseModel):
    message: str
    status: str = "success"

@app.get("/api/python", response_class=HTMLResponse)
async def hello_world():
    return "<p>Hello, World!</p>"

@app.get("/api/hello", response_model=HelloResponse)
async def hello_json():
    return HelloResponse(message="Hello from FastAPI!")

@app.post("/webhook/github")
async def github_webhook(
    request: Request,
    x_hub_signature_256: Optional[str] = Header(None),
    x_github_event: Optional[str] = Header(None)
):
    """Receive and process GitHub webhooks."""
    try:
        # Get the raw body for signature verification
        body = await request.body()
        
        # Verify webhook signature
        if not verify_webhook_signature(body, x_hub_signature_256 or ""):
            raise HTTPException(status_code=401, detail="Invalid signature")
        
        # Parse the payload
        payload = json.loads(body)
        
        # Handle the webhook event
        result = await handle_webhook(x_github_event or "unknown", payload)
        
        return JSONResponse(content=result, status_code=200)
    
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Invalid JSON payload")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))