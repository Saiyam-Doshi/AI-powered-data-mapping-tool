"""
API routes for database connections.
"""
from fastapi import APIRouter, HTTPException
from app.models.connection import (
    ConnectionRequest,
    ConnectionResponse,
    ConnectionStatus,
    DatabaseType
)
from app.services.clickhouse_service import clickhouse_service
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/connections", tags=["connections"])


@router.post("/test", response_model=ConnectionResponse)
async def test_connection(request: ConnectionRequest) -> ConnectionResponse:
    """
    Test a database connection.
    
    Attempts to connect to the specified database and returns the result.
    Does not persist any connection information.
    """
    logger.info(f"Testing connection to {request.database_type}: {request.host}:{request.port}/{request.database}")
    
    if request.database_type == DatabaseType.CLICKHOUSE:
        success, message, version = clickhouse_service.test_connection(
            host=request.host,
            port=request.port,
            database=request.database,
            username=request.username,
            password=request.password or "",
            use_ssl=request.use_ssl
        )
        
        return ConnectionResponse(
            status=ConnectionStatus.SUCCESS if success else ConnectionStatus.FAILED,
            message=message,
            database_type=request.database_type,
            host=request.host,
            database=request.database,
            server_version=version,
            error_details=None if success else message
        )
    else:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported database type: {request.database_type}"
        )


@router.post("/extract-schema")
async def extract_schema(request: ConnectionRequest):
    """
    Extract schema information (table names and DDL) from a database.
    
    After successful connection, retrieves all tables and their CREATE statements.
    """
    logger.info(f"Extracting schema from {request.database_type}: {request.host}:{request.port}/{request.database}")
    
    if request.database_type == DatabaseType.CLICKHOUSE:
        success, tables, error = clickhouse_service.extract_schema(
            host=request.host,
            port=request.port,
            database=request.database,
            username=request.username,
            password=request.password or "",
            use_ssl=request.use_ssl
        )
        
        if success:
            return {
                "status": "success",
                "database_type": request.database_type,
                "database": request.database,
                "table_count": len(tables) if tables else 0,
                "tables": tables
            }
        else:
            raise HTTPException(
                status_code=500,
                detail=error or "Failed to extract schema"
            )
    else:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported database type: {request.database_type}"
        )


@router.get("/supported-types")
async def get_supported_types():
    """
    Get list of supported database types.
    """
    return {
        "supported_types": [
            {
                "type": "clickhouse",
                "name": "ClickHouse",
                "default_port": 8123,
                "description": "Column-oriented OLAP database"
            }
        ],
        "coming_soon": [
            {
                "type": "postgres",
                "name": "PostgreSQL",
                "default_port": 5432
            },
            {
                "type": "mysql",
                "name": "MySQL",
                "default_port": 3306
            }
        ]
    }
