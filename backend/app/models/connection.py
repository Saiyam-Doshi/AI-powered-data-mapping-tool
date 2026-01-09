"""
Pydantic models for database connection requests and responses.
"""
from pydantic import BaseModel, Field
from typing import Optional
from enum import Enum


class DatabaseType(str, Enum):
    """Supported database types."""
    CLICKHOUSE = "clickhouse"
    # Future: POSTGRES = "postgres"
    # Future: MYSQL = "mysql"


class ConnectionRequest(BaseModel):
    """Request model for testing a database connection."""
    
    database_type: DatabaseType = Field(
        default=DatabaseType.CLICKHOUSE,
        description="Type of database to connect to"
    )
    host: str = Field(
        ...,
        description="Database host address",
        examples=["localhost", "192.168.1.100", "clickhouse.example.com"]
    )
    port: int = Field(
        default=8123,
        description="Database port (8123 for ClickHouse HTTP, 9000 for native)",
        ge=1,
        le=65535
    )
    database: str = Field(
        ...,
        description="Database/schema name",
        examples=["default", "Stripe_Staging_V2"]
    )
    username: str = Field(
        default="default",
        description="Database username"
    )
    password: Optional[str] = Field(
        default="",
        description="Database password (optional for some setups)"
    )
    use_ssl: bool = Field(
        default=False,
        description="Use SSL/TLS for connection"
    )

    class Config:
        json_schema_extra = {
            "example": {
                "database_type": "clickhouse",
                "host": "localhost",
                "port": 8123,
                "database": "Stripe_Staging_V2",
                "username": "default",
                "password": "",
                "use_ssl": False
            }
        }


class ConnectionStatus(str, Enum):
    """Connection test result status."""
    SUCCESS = "success"
    FAILED = "failed"
    ERROR = "error"


class ConnectionResponse(BaseModel):
    """Response model for connection test results."""
    
    status: ConnectionStatus = Field(
        ...,
        description="Connection test result"
    )
    message: str = Field(
        ...,
        description="Human-readable status message"
    )
    database_type: DatabaseType = Field(
        ...,
        description="Type of database tested"
    )
    host: str = Field(
        ...,
        description="Host that was tested"
    )
    database: str = Field(
        ...,
        description="Database that was tested"
    )
    server_version: Optional[str] = Field(
        default=None,
        description="Database server version (if connection successful)"
    )
    error_details: Optional[str] = Field(
        default=None,
        description="Detailed error message (if connection failed)"
    )

    class Config:
        json_schema_extra = {
            "example": {
                "status": "success",
                "message": "Connection acquired successfully",
                "database_type": "clickhouse",
                "host": "localhost",
                "database": "Stripe_Staging_V2",
                "server_version": "23.8.2.7",
                "error_details": None
            }
        }
