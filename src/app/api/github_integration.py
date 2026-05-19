from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from .github_app import github_app

router = APIRouter(prefix="/api/github", tags=["github"])

class Repository(BaseModel):
    id: str
    name: str
    full_name: str
    description: Optional[str] = ""
    visibility: str
    prScanningEnabled: bool = True

class GitHubInstallation(BaseModel):
    id: int
    account: Dict[str, Any]
    repositories: List[Repository]

class UpdateRepositorySettings(BaseModel):
    repositories: List[Repository]

@router.get("/installations")
async def get_github_installations():
    """Get all GitHub App installations."""
    try:
        installations = github_app.get_installations()
        
        result = []
        for installation in installations:
            # Get repositories for each installation
            token_data = github_app.get_installation_access_token(str(installation["id"]))
            repos = github_app.get_installation_repositories(token_data["token"])
            
            # Format repositories
            formatted_repos = []
            for repo in repos:
                formatted_repos.append({
                    "id": str(repo["id"]),
                    "name": repo["name"],
                    "full_name": repo["full_name"],
                    "description": repo.get("description", ""),
                    "visibility": repo["visibility"],
                    "prScanningEnabled": True  # Default to enabled
                })
            
            result.append({
                "id": installation["id"],
                "account": installation["account"],
                "repositories": formatted_repos
            })
        
        return {"installations": result}
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/repositories")
async def get_github_repositories():
    """Get all repositories accessible to the GitHub App."""
    try:
        installations = github_app.get_installations()
        all_repos = []
        
        for installation in installations:
            token_data = github_app.get_installation_access_token(str(installation["id"]))
            repos = github_app.get_installation_repositories(token_data["token"])
            
            for repo in repos:
                all_repos.append({
                    "id": str(repo["id"]),
                    "name": repo["name"],
                    "full_name": repo["full_name"],
                    "description": repo.get("description", ""),
                    "visibility": repo["visibility"],
                    "prScanningEnabled": True,
                    "installation_id": installation["id"]
                })
        
        return {"repositories": all_repos}
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/repositories/settings")
async def update_repository_settings(settings: UpdateRepositorySettings):
    """Update repository settings for PR scanning."""
    try:
        # In a real implementation, you would save these settings to a database
        # For now, we'll just return success
        return {
            "status": "success",
            "message": "Repository settings updated",
            "updated_count": len(settings.repositories)
        }
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/app/info")
async def get_github_app_info():
    """Get GitHub App information."""
    try:
        jwt_token = github_app.generate_jwt()
        
        import requests
        headers = {
            "Authorization": f"Bearer {jwt_token}",
            "Accept": "application/vnd.github.v3+json"
        }
        
        response = requests.get("https://api.github.com/app", headers=headers)
        
        if response.status_code == 200:
            app_info = response.json()
            
            # Import the webhook URL function
            from .github_webhook import get_webhook_url
            
            return {
                "id": app_info["id"],
                "name": app_info["name"],
                "slug": app_info["slug"],
                "description": app_info.get("description", ""),
                "webhook_url": get_webhook_url() or app_info.get("webhook_url", ""),
                "configured_webhook_url": app_info.get("webhook_url", ""),
                "installations_count": app_info.get("installations_count", 0)
            }
        else:
            raise HTTPException(status_code=response.status_code, detail="Failed to get app info")
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/webhook-url")
async def get_webhook_url_endpoint():
    """Get the current webhook URL for this environment."""
    from .github_webhook import get_webhook_url
    
    webhook_url = get_webhook_url()
    if not webhook_url:
        raise HTTPException(status_code=500, detail="Unable to determine webhook URL")
    
    return {
        "webhook_url": webhook_url,
        "environment": "production" if "vercel" in webhook_url.lower() else "development"
    }