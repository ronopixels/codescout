import hmac
import hashlib
import json
import os
from fastapi import Request, HTTPException
from typing import Dict, Any, Optional
from db_client import db_client

GITHUB_WEBHOOK_SECRET = os.getenv("GITHUB_WEBHOOK_SECRET", "")

def get_webhook_url():
    """Get the webhook URL based on the environment."""
    # Use NEXTAUTH_URL as the base URL, or fall back to VERCEL_URL in production
    base_url = os.getenv("NEXTAUTH_URL") or os.getenv("VERCEL_URL")
    if base_url and not base_url.startswith("http"):
        base_url = f"https://{base_url}"
    return f"{base_url}/webhook/github" if base_url else None

def verify_webhook_signature(payload_body: bytes, signature_header: str) -> bool:
    """Verify that the webhook payload was sent from GitHub."""
    if not signature_header or not GITHUB_WEBHOOK_SECRET:
        return False
    
    # GitHub sends the signature with sha256= prefix
    if signature_header.startswith('sha256='):
        hash_name = 'sha256'
        signature = signature_header[7:]  # Remove 'sha256=' prefix
    elif signature_header.startswith('sha1='):
        hash_name = 'sha1'
        signature = signature_header[5:]  # Remove 'sha1=' prefix
    else:
        return False
    
    # Calculate expected signature
    mac = hmac.new(
        GITHUB_WEBHOOK_SECRET.encode('utf-8'),
        msg=payload_body,
        digestmod=getattr(hashlib, hash_name)
    )
    expected_signature = mac.hexdigest()
    
    # Compare the signatures using constant-time comparison
    return hmac.compare_digest(expected_signature, signature)

async def handle_pull_request_event(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Handle pull request events from GitHub."""
    action = payload.get("action")
    pull_request = payload.get("pull_request", {})
    repository = payload.get("repository", {})
    installation = payload.get("installation", {})
    
    pr_number = pull_request.get("number")
    pr_title = pull_request.get("title")
    pr_url = pull_request.get("html_url")
    pr_id = str(pull_request.get("id"))
    repo_name = repository.get("full_name")
    repo_id = str(repository.get("id"))
    installation_id = str(installation.get("id"))
    
    # For now, we'll just log the event and prepare for future code scanning
    response = {
        "status": "received",
        "action": action,
        "pull_request": {
            "number": pr_number,
            "title": pr_title,
            "url": pr_url,
            "repository": repo_name
        }
    }
    
    try:
        # Get integration to find organization
        async with db_client as db:
            # First, find the integration by installation ID
            # This is a simplified approach - in production, you'd need to look up by installation_id
            # For now, we'll skip the organization lookup
            
            # Trigger code scanning for relevant actions
            if action in ["opened", "synchronize", "reopened"]:
                response["scan_status"] = "queued"
                # TODO: Implement actual code scanning logic here
                # This is where you would:
                # 1. Create a security check record
                # 2. Queue the scan job
                # 3. Run the actual security analysis
                # 4. Post results back to GitHub
                
                # Example of what the implementation would look like:
                # security_check = await db.create_security_check(
                #     organization_id=organization_id,
                #     repository_id=repo_id,
                #     pull_request_id=pr_id,
                #     scan_type="pr_scan"
                # )
                # response["scan_id"] = security_check["id"]
                # 
                # # Queue the scan job (could use Celery, RQ, or another job queue)
                # await queue_security_scan(security_check["id"], pull_request)
    
    except Exception as e:
        # Log error but don't fail the webhook
        print(f"Error handling pull request event: {e}")
        response["error"] = str(e)
    
    return response

async def handle_webhook(event_type: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    """Route webhook events to appropriate handlers."""
    if event_type == "pull_request":
        return await handle_pull_request_event(payload)
    elif event_type == "ping":
        return {"status": "pong", "message": "Webhook is configured correctly"}
    else:
        return {"status": "ignored", "event_type": event_type}