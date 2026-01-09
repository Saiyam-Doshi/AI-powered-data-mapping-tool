"""
Mock/Pseudo AI endpoint for ER diagram generation using cached schema analysis files.
This allows testing Phase 2 and Phase 3 without making real AI calls.
"""
from fastapi import APIRouter, HTTPException
from app.models.er_diagram import ERDiagramRequest, ERDiagramResponse
import logging
import os
from pathlib import Path
from datetime import datetime

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/er-diagram", tags=["er-diagram-mock"])


def _filter_schema_analysis_tables(schema_analysis_yaml: str, allowed_table_names: list[str]) -> str:
    if not schema_analysis_yaml or not allowed_table_names:
        return schema_analysis_yaml

    try:
        import yaml

        parsed = yaml.safe_load(schema_analysis_yaml)
        if not isinstance(parsed, dict) or 'tables' not in parsed or not isinstance(parsed['tables'], dict):
            return schema_analysis_yaml

        allowed = set(allowed_table_names)
        parsed['tables'] = {k: v for k, v in parsed['tables'].items() if k in allowed}

        if isinstance(parsed.get('metadata'), dict):
            parsed['metadata']['selected_tables'] = sorted(allowed)
            parsed['metadata']['tables'] = len(parsed['tables'])

        return yaml.safe_dump(parsed, sort_keys=False)
    except Exception:
        return schema_analysis_yaml


def extract_fk_from_schema_analysis(schema_yaml: str) -> list:
    """
    Extract foreign key relationships from schema analysis YAML.
    Returns list of tuples: (from_table, to_table, fk_column)
    """
    import yaml
    relationships = []
    
    try:
        schema = yaml.safe_load(schema_yaml)
        if not schema or 'tables' not in schema:
            return relationships
        
        for table_name, table_def in schema['tables'].items():
            if 'fk' in table_def and table_def['fk']:
                for fk_column, ref_path in table_def['fk'].items():
                    # ref_path format: "referenced_table.id"
                    if '.' in ref_path:
                        ref_table = ref_path.split('.')[0]
                        relationships.append((ref_table, table_name, fk_column))
                        logger.info(f"Found FK from schema: {table_name}.{fk_column} -> {ref_table}")
    except Exception as e:
        logger.error(f"Error parsing schema YAML for FK relationships: {e}")
    
    return relationships


def generate_mermaid_from_ddl(ddl_script: str, source_name: str, ddl_data: dict = None, schema_yaml: str = None) -> str:
    """
    Generate a simple Mermaid ER diagram from DDL script.
    This is a pseudo/mock implementation that extracts table names and creates a basic diagram.
    If schema_yaml is provided, extracts foreign key relationships from the schema analysis.
    """
    lines = ddl_script.split('\n')
    tables = []
    relationships = []
    
    # Extract table names from CREATE TABLE statements
    for line in lines:
        line = line.strip()
        if line.upper().startswith('CREATE TABLE'):
            # Extract table name
            parts = line.split()
            for i, part in enumerate(parts):
                if part.upper() == 'TABLE':
                    if i + 1 < len(parts):
                        table_name = parts[i + 1].strip('`"\'();')
                        tables.append(table_name)
                        break
    
    # Extract foreign key relationships from schema analysis YAML
    if schema_yaml:
        logger.info("Extracting FK relationships from schema analysis YAML")
        relationships = extract_fk_from_schema_analysis(schema_yaml)
    
    # Generate Mermaid diagram
    mermaid = "erDiagram\n"
    
    # Add tables with basic structure
    for table in tables:
        mermaid += f"    {source_name}.{table} {{\n"
        mermaid += f"        string id PK\n"
        mermaid += f"        string created\n"
        mermaid += f"        string updated\n"
        mermaid += f"    }}\n"
    
    # Add foreign key relationships
    for ref_table, table, col_name in relationships:
        mermaid += f"    {source_name}.{ref_table} ||--o{{ {source_name}.{table} : \"{col_name}\"\n"
    
    return mermaid


def get_latest_schema_analysis(source_name: str = None) -> tuple[str, str]:
    """
    Get the latest schema analysis file from storage.
    Returns (schema_analysis_content, filepath)
    """
    storage_dir = Path(__file__).resolve().parent.parent.parent.parent / "storage" / "schema_analysis"
    
    if not storage_dir.exists():
        raise FileNotFoundError(f"Schema analysis directory not found: {storage_dir}")
    
    # Get all schema analysis files
    schema_files = list(storage_dir.glob("schema_analysis_*.yaml"))
    
    if not schema_files:
        raise FileNotFoundError("No schema analysis files found in storage")
    
    # Sort by modification time and get the latest
    latest_file = max(schema_files, key=lambda p: p.stat().st_mtime)
    
    logger.info(f"Using cached schema analysis: {latest_file.name}")
    
    with open(latest_file, 'r', encoding='utf-8') as f:
        content = f.read()
    
    return content, str(latest_file)


@router.post("/generate-mock", response_model=ERDiagramResponse)
async def generate_er_diagram_mock(request: ERDiagramRequest) -> ERDiagramResponse:
    """
    Mock/Pseudo AI endpoint that uses pre-generated schema analysis files.
    This allows testing without making real AI calls.
    
    This endpoint:
    1. Generates a simple Mermaid diagram from DDL
    2. Uses the latest cached schema analysis file
    3. Returns immediately without AI processing
    """
    logger.info(f"[MOCK] Generating ER diagram for source: {request.source_name}")
    logger.info(f"[MOCK] DDL script length: {len(request.ddl_script)} characters")
    
    print(f"\n{'='*60}")
    print(f"🔄 MOCK ER DIAGRAM GENERATION (Using Cached Files)")
    print(f"   Source: {request.source_name}")
    print(f"   DDL Length: {len(request.ddl_script)} chars")
    print(f"{'='*60}")
    
    try:
        # Get latest cached schema analysis first
        schema_analysis, filepath = get_latest_schema_analysis(request.source_name)

        selected_tables = []
        if isinstance(request.ddl_data, dict) and isinstance(request.ddl_data.get('tables'), list):
            for t in request.ddl_data['tables']:
                if isinstance(t, dict) and t.get('name'):
                    selected_tables.append(t['name'])

        if selected_tables:
            schema_analysis = _filter_schema_analysis_tables(schema_analysis, selected_tables)
        
        # Generate simple Mermaid diagram from DDL with FK relationships from schema
        mermaid_diagram = generate_mermaid_from_ddl(
            request.ddl_script, 
            request.source_name,
            ddl_data=request.ddl_data,
            schema_yaml=schema_analysis  # Pass schema YAML for FK extraction
        )
        
        print(f"✅ Using cached schema analysis: {Path(filepath).name}")
        print(f"✅ Generated Mermaid diagram with {len(mermaid_diagram)} characters")
        print(f"{'='*60}\n")
        
        return ERDiagramResponse(
            status="success",
            mermaid_diagram=mermaid_diagram,
            schema_analysis=schema_analysis,
            error=None
        )
        
    except FileNotFoundError as e:
        logger.error(f"[MOCK] Schema analysis file not found: {e}")
        print(f"❌ Error: {e}")
        print(f"{'='*60}\n")
        raise HTTPException(
            status_code=404,
            detail=f"No cached schema analysis found: {str(e)}"
        )
    except Exception as e:
        logger.error(f"[MOCK] Failed to generate mock ER diagram: {e}")
        print(f"❌ Error: {e}")
        print(f"{'='*60}\n")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate mock ER diagram: {str(e)}"
        )


@router.get("/health-mock")
async def health_check_mock():
    """Health check for mock endpoint."""
    storage_dir = Path(__file__).resolve().parent.parent.parent.parent / "storage" / "schema_analysis"
    schema_files = list(storage_dir.glob("schema_analysis_*.yaml")) if storage_dir.exists() else []
    
    return {
        "status": "healthy",
        "message": "Mock ER diagram service (using cached files)",
        "mode": "mock",
        "cached_files": len(schema_files),
        "storage_dir": str(storage_dir)
    }
