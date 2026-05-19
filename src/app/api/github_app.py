import os
import time
import jwt
import requests
from typing import Dict, Any, List, Optional
from datetime import datetime, timedelta

# GitHub App configuration from environment variables
GITHUB_APP_ID = os.getenv("GITHUB_APP_ID", "")
GITHUB_PRIVATE_KEY = os.getenv("GITHUB_PRIVATE_KEY", "")
GITHUB_APP_CLIENT_ID = os.getenv("GITHUB_APP_CLIENT_ID", "")
GITHUB_APP_CLIENT_SECRET = os.getenv("GITHUB_APP_CLIENT_SECRET", "")

class GitHubApp:
    """Handle GitHub App authentication and API operations."""
    
    def __init__(self):
        self.app_id = GITHUB_APP_ID
        self.private_key = GITHUB_PRIVATE_KEY
        self.client_id = GITHUB_APP_CLIENT_ID
        self.client_secret = GITHUB_APP_CLIENT_SECRET
        self.base_url = "https://api.github.com"
    
    def generate_jwt(self) -> str:
        """Generate a JWT for GitHub App authentication."""
        if not self.app_id or not self.private_key:
            raise ValueError("GitHub App ID and private key are required")
            
        # JWT expires in 10 minutes (maximum allowed by GitHub)
        now = int(time.time())
        expiration = now + 600
        
        payload = {
            "iat": now - 60,  # Issued 60 seconds ago to account for clock drift
            "exp": expiration,
            "iss": self.app_id
        }
        
        # Generate the JWT
        return jwt.encode(payload, self.private_key, algorithm="RS256")
    
    def get_installation_access_token(self, installation_id: str) -> Dict[str, Any]:
        """Get an installation access token for a specific installation."""
        jwt_token = self.generate_jwt()
        
        headers = {
            "Authorization": f"Bearer {jwt_token}",
            "Accept": "application/vnd.github.v3+json"
        }
        
        response = requests.post(
            f"{self.base_url}/app/installations/{installation_id}/access_tokens",
            headers=headers
        )
        
        if response.status_code == 201:
            return response.json()
        else:
            raise Exception(f"Failed to get installation token: {response.status_code} - {response.text}")
    
    def get_installations(self) -> List[Dict[str, Any]]:
        """Get all installations for this GitHub App."""
        jwt_token = self.generate_jwt()
        
        headers = {
            "Authorization": f"Bearer {jwt_token}",
            "Accept": "application/vnd.github.v3+json"
        }
        
        response = requests.get(f"{self.base_url}/app/installations", headers=headers)
        
        if response.status_code == 200:
            return response.json()
        else:
            raise Exception(f"Failed to get installations: {response.status_code} - {response.text}")
    
    def get_installation_repositories(self, installation_token: str) -> List[Dict[str, Any]]:
        """Get repositories accessible to an installation."""
        headers = {
            "Authorization": f"token {installation_token}",
            "Accept": "application/vnd.github.v3+json"
        }
        
        response = requests.get(
            f"{self.base_url}/installation/repositories",
            headers=headers
        )
        
        if response.status_code == 200:
            return response.json().get("repositories", [])
        else:
            raise Exception(f"Failed to get repositories: {response.status_code} - {response.text}")
    
    def create_check_run(self, installation_token: str, owner: str, repo: str, 
                        head_sha: str, check_data: Dict[str, Any]) -> Dict[str, Any]:
        """Create a check run for a commit."""
        headers = {
            "Authorization": f"token {installation_token}",
            "Accept": "application/vnd.github.v3+json"
        }
        
        response = requests.post(
            f"{self.base_url}/repos/{owner}/{repo}/check-runs",
            headers=headers,
            json=check_data
        )
        
        if response.status_code == 201:
            return response.json()
        else:
            raise Exception(f"Failed to create check run: {response.status_code} - {response.text}")
    
    def update_check_run(self, installation_token: str, owner: str, repo: str,
                        check_run_id: int, update_data: Dict[str, Any]) -> Dict[str, Any]:
        """Update an existing check run."""
        headers = {
            "Authorization": f"token {installation_token}",
            "Accept": "application/vnd.github.v3+json"
        }
        
        response = requests.patch(
            f"{self.base_url}/repos/{owner}/{repo}/check-runs/{check_run_id}",
            headers=headers,
            json=update_data
        )
        
        if response.status_code == 200:
            return response.json()
        else:
            raise Exception(f"Failed to update check run: {response.status_code} - {response.text}")

# Create a singleton instance
github_app = GitHubApp()