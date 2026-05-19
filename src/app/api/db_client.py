"""
Database client for Python backend to interact with Next.js Prisma database layer.
This allows the Python backend to perform database operations through the Next.js API.
"""

import os
import httpx
from typing import Dict, List, Optional, Any
from urllib.parse import urljoin

class DatabaseClient:
    """Client for interacting with the database through Next.js internal APIs."""
    
    def __init__(self):
        # Use the internal Next.js URL
        self.base_url = os.getenv("NEXTAUTH_URL_INTERNAL", "http://localhost:3000")
        self.client = httpx.AsyncClient(timeout=30.0)
    
    async def __aenter__(self):
        return self
    
    async def __aexit__(self, exc_type, exc_val, exc_tb):
        await self.client.aclose()
    
    # Integration methods
    async def get_integration(self, organization_id: str) -> Optional[Dict[str, Any]]:
        """Get GitHub integration for an organization."""
        url = urljoin(self.base_url, f"/api/internal/db/integrations?organizationId={organization_id}")
        response = await self.client.get(url)
        
        if response.status_code == 200:
            data = response.json()
            return data.get("integration")
        return None
    
    async def save_integration(
        self,
        user_id: str,
        organization_id: str,
        installation_id: str,
        is_connected: bool = True,
        metadata: Optional[Dict] = None
    ) -> Dict[str, Any]:
        """Save or update a GitHub integration."""
        url = urljoin(self.base_url, "/api/internal/db/integrations")
        data = {
            "userId": user_id,
            "organizationId": organization_id,
            "installationId": installation_id,
            "isConnected": is_connected,
            "metadata": metadata or {}
        }
        
        response = await self.client.post(url, json=data)
        response.raise_for_status()
        return response.json()["integration"]
    
    async def remove_integration(self, organization_id: str) -> bool:
        """Remove a GitHub integration."""
        url = urljoin(self.base_url, f"/api/internal/db/integrations?organizationId={organization_id}")
        response = await self.client.delete(url)
        return response.status_code == 200
    
    # Repository methods
    async def get_repositories(self, organization_id: str) -> List[Dict[str, Any]]:
        """Get all repositories for an organization."""
        url = urljoin(self.base_url, f"/api/internal/db/repositories?organizationId={organization_id}")
        response = await self.client.get(url)
        
        if response.status_code == 200:
            data = response.json()
            return data.get("repositories", [])
        return []
    
    async def save_repository(
        self,
        organization_id: str,
        repository: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Save or update a single repository."""
        url = urljoin(self.base_url, "/api/internal/db/repositories")
        data = {
            "organizationId": organization_id,
            "repository": repository
        }
        
        response = await self.client.post(url, json=data)
        response.raise_for_status()
        return response.json()["repository"]
    
    async def save_repositories(
        self,
        organization_id: str,
        repositories: List[Dict[str, Any]]
    ) -> Dict[str, Any]:
        """Save or update multiple repositories."""
        url = urljoin(self.base_url, "/api/internal/db/repositories")
        data = {
            "organizationId": organization_id,
            "repositories": repositories
        }
        
        response = await self.client.put(url, json=data)
        response.raise_for_status()
        return response.json()
    
    # Pull Request methods
    async def get_pull_requests(self, organization_id: str) -> List[Dict[str, Any]]:
        """Get all pull requests for an organization."""
        url = urljoin(self.base_url, f"/api/internal/db/pull-requests?organizationId={organization_id}")
        response = await self.client.get(url)
        
        if response.status_code == 200:
            data = response.json()
            return data.get("pullRequests", [])
        return []
    
    async def save_pull_request(
        self,
        repository_id: str,
        pull_request: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Save or update a pull request."""
        url = urljoin(self.base_url, "/api/internal/db/pull-requests")
        data = {
            "repositoryId": repository_id,
            "pullRequest": pull_request
        }
        
        response = await self.client.post(url, json=data)
        response.raise_for_status()
        return response.json()["pullRequest"]
    
    # Security check methods
    async def create_security_check(
        self,
        organization_id: str,
        repository_id: str,
        pull_request_id: Optional[str] = None,
        scan_type: str = "pr_scan",
        triggered_by: Optional[str] = None
    ) -> Dict[str, Any]:
        """Create a new security check."""
        url = urljoin(self.base_url, "/api/internal/db/security-checks")
        data = {
            "organizationId": organization_id,
            "repositoryId": repository_id,
            "pullRequestId": pull_request_id,
            "scanType": scan_type,
            "triggeredBy": triggered_by,
            "status": "queued"
        }
        
        response = await self.client.post(url, json=data)
        response.raise_for_status()
        return response.json()["securityCheck"]
    
    async def update_security_check(
        self,
        check_id: str,
        status: Optional[str] = None,
        issues_found: Optional[int] = None,
        scan_result: Optional[Dict] = None,
        error_message: Optional[str] = None
    ) -> Dict[str, Any]:
        """Update a security check."""
        url = urljoin(self.base_url, f"/api/internal/db/security-checks/{check_id}")
        data = {}
        
        if status is not None:
            data["status"] = status
        if issues_found is not None:
            data["issuesFound"] = issues_found
        if scan_result is not None:
            data["scanResult"] = scan_result
        if error_message is not None:
            data["errorMessage"] = error_message
        
        response = await self.client.patch(url, json=data)
        response.raise_for_status()
        return response.json()["securityCheck"]
    
    # Helper methods
    async def get_organization_by_user(self, user_id: str) -> Optional[str]:
        """Get the organization ID for a user."""
        url = urljoin(self.base_url, f"/api/internal/db/users/{user_id}/organization")
        response = await self.client.get(url)
        
        if response.status_code == 200:
            data = response.json()
            return data.get("organizationId")
        return None


# Singleton instance
db_client = DatabaseClient()