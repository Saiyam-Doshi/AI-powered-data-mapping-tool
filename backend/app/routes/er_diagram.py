"""
API routes for ER diagram generation.
"""
from fastapi import APIRouter, HTTPException
from app.models.er_diagram import ERDiagramRequest, ERDiagramResponse
from app.services.ai_service import ai_service
import logging
import os
import json
import yaml
from datetime import datetime

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/er-diagram", tags=["er-diagram"])


def _filter_schema_analysis_tables(schema_analysis_yaml: str, allowed_table_names: list[str]) -> str:
    if not schema_analysis_yaml or not allowed_table_names:
        return schema_analysis_yaml

    try:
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


@router.post("/generate", response_model=ERDiagramResponse)
async def generate_er_diagram(request: ERDiagramRequest) -> ERDiagramResponse:
    """
    Generate ER diagram and schema analysis from DDL script using AI.
    
    This endpoint:
    1. Takes a DDL script and source name
    2. Uses Claude AI to generate a Mermaid ER diagram
    3. Generates a comprehensive YAML schema analysis
    4. Stores the schema analysis for later use
    
    Supports both knowledge-based (default) and legacy approaches.
    Knowledge-based approach uses pre-existing domain knowledge from YAML files.
    """
    logger.info(f"Generating ER diagram for source: {request.source_name}")
    logger.info(f"DDL script length: {len(request.ddl_script)} characters")
    
    # Determine whether to use knowledge-based approach
    use_knowledge_base = request.use_knowledge_base
    
    print(f"\n{'='*60}")
    print(f"📥 ER DIAGRAM REQUEST RECEIVED")
    print(f"   Source: {request.source_name}")
    print(f"   DDL Length: {len(request.ddl_script)} chars")
    print(f"   Knowledge Base: {'Enabled' if use_knowledge_base else 'Disabled (Legacy)'}")
    print(f"{'='*60}")
    
    # Generate ER diagram and schema analysis using AI
    # Use knowledge-based approach if enabled
    if use_knowledge_base:
        success, mermaid_diagram, schema_analysis, ai_metadata, error = ai_service.generate_er_diagram_with_knowledge(
            ddl_script=request.ddl_script,
            source_system=request.source_name,
            use_knowledge_base=True
        )
    else:
        # Legacy approach
        success, mermaid_diagram, schema_analysis, error = ai_service.generate_er_diagram(
            ddl_script=request.ddl_script,
            source_name=request.source_name
        )
        ai_metadata = None

    selected_tables = []
    if isinstance(request.ddl_data, dict) and isinstance(request.ddl_data.get('tables'), list):
        for t in request.ddl_data['tables']:
            if isinstance(t, dict) and t.get('name'):
                selected_tables.append(t['name'])

    if selected_tables:
        schema_analysis = _filter_schema_analysis_tables(schema_analysis, selected_tables)
    
    if not success:
        logger.error(f"Failed to generate ER diagram: {error}")
        print(f"\n{'='*60}")
        print(f"❌ ER DIAGRAM GENERATION FAILED")
        print(f"{'='*60}")
        print(f"Error: {error}")
        print(f"{'='*60}\n")
        raise HTTPException(
            status_code=500,
            detail=error or "Failed to generate ER diagram"
        )
    
    # Store the schema analysis for later use
    try:
        # Create storage directory if it doesn't exist
        storage_dir = os.path.join(
            os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))),
            "storage",
            "schema_analysis"
        )
        os.makedirs(storage_dir, exist_ok=True)
        
        # Generate filename with timestamp
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        safe_source_name = "".join(c if c.isalnum() else "_" for c in request.source_name)
        filename = f"schema_analysis_{safe_source_name}_{timestamp}.yaml"
        filepath = os.path.join(storage_dir, filename)
        
        # Save schema analysis
        with open(filepath, 'w') as f:
            f.write(schema_analysis)
        
        logger.info(f"Schema analysis saved to: {filepath}")
        
        # Also save metadata about this generation
        metadata = {
            "source_name": request.source_name,
            "generated_at": datetime.now().isoformat(),
            "ddl_length": len(request.ddl_script),
            "schema_analysis_file": filename,
            "mermaid_diagram_length": len(mermaid_diagram),
            "selected_tables": selected_tables,
            "knowledge_base_used": use_knowledge_base
        }
        
        # Add AI metadata if available (from knowledge-based approach)
        if ai_metadata:
            metadata["ai_metadata"] = ai_metadata
            if "tokens" in ai_metadata:
                logger.info(f"Token usage: {ai_metadata['tokens']}")
                print(f"💰 Token Usage:")
                print(f"   Input: {ai_metadata['tokens']['input']}")
                print(f"   Output: {ai_metadata['tokens']['output']}")
                print(f"   Total: {ai_metadata['tokens']['total']}")
        
        metadata_file = os.path.join(storage_dir, f"metadata_{safe_source_name}_{timestamp}.json")
        with open(metadata_file, 'w') as f:
            json.dump(metadata, f, indent=2)
        
        logger.info(f"Metadata saved to: {metadata_file}")
        
    except Exception as e:
        logger.error(f"Failed to save schema analysis: {e}")
        # Don't fail the request if storage fails, just log it
    
    return ERDiagramResponse(
        status="success",
        mermaid_diagram=mermaid_diagram,
        schema_analysis=schema_analysis,
        error=None
    )


@router.get("/health")
async def health_check():
    """
    Health check endpoint for ER diagram service.
    
    Checks if the AI service is properly configured.
    """
    if not ai_service.client:
        return {
            "status": "degraded",
            "message": "Anthropic API key not configured",
            "configured": False
        }
    
    return {
        "status": "healthy",
        "message": "ER diagram service is ready (Claude API)",
        "configured": True
    }
