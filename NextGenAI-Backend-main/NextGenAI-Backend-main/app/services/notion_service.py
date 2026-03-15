import os
import logging
from typing import Optional, List, Dict, Any
from notion_client import Client

logger = logging.getLogger(__name__)

class NotionService:
    """Service for interacting with Notion API."""
    
    def __init__(self):
        self.api_key = os.getenv("NOTION_API_KEY")
        self.database_id = os.getenv("NOTION_DATABASE_ID")
        
        if not self.api_key:
            logger.warning("NOTION_API_KEY not found in environment variables.")
            self.client = None
        else:
            self.client = Client(auth=self.api_key)
            
        if not self.database_id:
            logger.warning("NOTION_DATABASE_ID not found in environment variables.")

    def is_configured(self) -> bool:
        """Check if Notion service is properly configured."""
        return bool(self.client and self.database_id)

    def get_tasks(self, status_filter: Optional[str] = None) -> str:
        """
        Fetch tasks from Notion database.
        
        Args:
            status_filter: Optional status to filter by (e.g., "Done", "Not started")
            
        Returns:
            Formatted string of tasks
        """
        if not self.is_configured():
            return "Notion integration is not configured. Please set NOTION_API_KEY and NOTION_DATABASE_ID environment variables."
        
        try:
            query_params = {
                "database_id": self.database_id,
            }
            
            if status_filter:
                # This assumes a standard 'Status' property. Adjust if needed based on user's Notion schema.
                query_params["filter"] = {
                    "property": "Status",
                    "status": {
                        "equals": status_filter
                    }
                }
            
            response = self.client.databases.query(**query_params)
            results = response.get("results", [])
            
            if not results:
                return "No tasks found in Notion."
            
            formatted_tasks = []
            for page in results:
                props = page.get("properties", {})
                
                # Try to find the title property (usually 'Name', 'Title', or 'Task')
                title = "Untitled"
                for key, value in props.items():
                    if value["type"] == "title" and value["title"]:
                        title = value["title"][0]["text"]["content"]
                        break
                
                # Try to find status
                status = "Unknown"
                if "Status" in props:
                    status_prop = props["Status"]
                    if status_prop["type"] == "status" and status_prop["status"]:
                        status = status_prop["status"]["name"]
                    elif status_prop["type"] == "select" and status_prop["select"]:
                        status = status_prop["select"]["name"]
                
                formatted_tasks.append(f"- {title} [{status}]")
                
            return "\n".join(formatted_tasks)
            
        except Exception as e:
            logger.error(f"Error fetching tasks from Notion: {e}")
            return f"Failed to fetch tasks from Notion: {str(e)}"
