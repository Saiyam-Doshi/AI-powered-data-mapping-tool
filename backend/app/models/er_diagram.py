"""
Pydantic models for ER diagram generation.
"""
from pydantic import BaseModel, Field
from typing import Optional


class ERDiagramRequest(BaseModel):
    """Request model for ER diagram generation."""
    ddl_script: str = Field(..., description="DDL script containing CREATE TABLE statements")
    source_name: Optional[str] = Field(default="Database Schema", description="Name of the source system")
    ddl_data: Optional[dict] = Field(default=None, description="Structured DDL data with table and column metadata for FK extraction")
    use_knowledge_base: bool = Field(default=True, description="Use knowledge-based approach if available (default: True)")
    
    class Config:
        json_schema_extra = {
            "example": {
                "ddl_script": "CREATE TABLE users (id String, name String);",
                "source_name": "Stripe",
                "ddl_data": None,
                "use_knowledge_base": True
            }
        }


class ERDiagramResponse(BaseModel):
    """Response model for ER diagram generation."""
    status: str = Field(..., description="Status of the generation (success/error)")
    mermaid_diagram: Optional[str] = Field(None, description="Generated Mermaid ER diagram")
    schema_analysis: Optional[str] = Field(None, description="YAML schema analysis document")
    error: Optional[str] = Field(None, description="Error message if generation failed")
    
    class Config:
        json_schema_extra = {
            "example": {
                "status": "success",
                "mermaid_diagram": "erDiagram\n    users ||--o{ orders : has",
                "schema_analysis": "metadata:\n  source_name: Database\n  total_tables: 2",
                "error": None
            }
        }
