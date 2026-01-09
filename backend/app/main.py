"""
Data Transformation Mapping Platform - Backend API

FastAPI application for managing data source connections,
schema extraction, AI-powered mappings, and dbt generation.
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routes import connections, er_diagram, mapping, phase35, knowledge_mapping
import logging
from dotenv import load_dotenv
import os
from pathlib import Path

# Load environment variables from .env file
# Get the backend directory path (where .env is located)
backend_dir = Path(__file__).resolve().parent.parent
env_path = backend_dir / '.env'
load_dotenv(dotenv_path=env_path)
print(f"Loading .env from: {env_path}")
print(f"File exists: {env_path.exists()}")

# Log if API key is loaded
if os.getenv('ANTHROPIC_API_KEY'):
    logging.info("✓ ANTHROPIC_API_KEY loaded successfully")
else:
    logging.warning("✗ ANTHROPIC_API_KEY not found")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Create FastAPI app
app = FastAPI(
    title="Data Transformation Mapping Platform",
    description="""
    Backend API for the Data Transformation Mapping Platform.
    
    ## Features
    
    * **Source Connections** - Test and manage database connections
    * **Schema Extraction** - Extract DDL and schema information (coming soon)
    * **AI Mappings** - Generate field mappings with confidence scores (coming soon)
    * **dbt Generation** - Generate dbt models from mappings (coming soon)
    
    ## Supported Databases
    
    * ClickHouse (primary)
    * PostgreSQL (coming soon)
    * MySQL (coming soon)
    """,
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# Configure CORS for frontend development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for local development (including file://)
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(connections.router)
app.include_router(er_diagram.router)
app.include_router(mapping.router)
app.include_router(phase35.router)
app.include_router(knowledge_mapping.router)


@app.get("/")
async def root():
    """Root endpoint - API information."""
    return {
        "name": "Data Transformation Mapping Platform API",
        "version": "1.0.0",
        "status": "running",
        "docs": "/docs",
        "endpoints": {
            "connections": "/api/connections",
            "er_diagram": "/api/er-diagram",
            "mapping": "/api/mapping",
            "phase35": "/api/phase35",
            "knowledge_mapping": "/api/knowledge-mapping"
        }
    }


@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "healthy"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
