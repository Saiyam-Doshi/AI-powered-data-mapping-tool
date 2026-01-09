"""
Phase 3.5 Routes - Data Mapping UI Backend
Provides endpoints for:
- Loading mappings and metadata
- Chatbot with context from CSV, schema analysis, and Aris schema
- Editing mappings
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Optional
import anthropic
import os
import logging
import yaml
import csv
import json
from pathlib import Path
from datetime import datetime
from collections import defaultdict

router = APIRouter(prefix="/api/phase35", tags=["phase35"])
logger = logging.getLogger(__name__)


# ============================================================================
# REQUEST/RESPONSE MODELS
# ============================================================================

class ChatMessage(BaseModel):
    """Single chat message"""
    role: str
    content: str


class ChatRequest(BaseModel):
    """Request payload for chatbot"""
    message: str
    conversation_history: Optional[List[ChatMessage]] = []
    selected_table: Optional[str] = None


class ChatResponse(BaseModel):
    """Response from chatbot"""
    message: str
    sources_used: List[str]


class MappingUpdate(BaseModel):
    """Request to update a mapping"""
    target_table: str
    target_column: str
    source_table: Optional[str]
    source_column: Optional[str]
    transformation_required: Optional[str]
    joins_required: Optional[str]
    explanation: Optional[str]
    confidence_score: Optional[float]
    reviewed: Optional[bool] = False


# ============================================================================
# HELPER FUNCTIONS - DATA LOADING
# ============================================================================

def load_schema_analysis_files() -> Dict[str, Dict]:
    """Load all schema analysis YAML files and Aris target schema, extract column descriptions."""
    try:
        all_descriptions = {}
        
        # Load source schema analysis files from storage
        schema_dir = Path(__file__).resolve().parent.parent.parent.parent / "storage" / "schema_analysis"
        
        if schema_dir.exists():
            schema_files = list(schema_dir.glob("schema_analysis_*.yaml"))
            
            for schema_file in schema_files:
                try:
                    with open(schema_file, 'r', encoding='utf-8') as f:
                        schema_data = yaml.safe_load(f)
                    
                    if not schema_data or 'tables' not in schema_data:
                        continue
                    
                    # Extract column descriptions from each table
                    for table_name, table_def in schema_data['tables'].items():
                        if 'columns' not in table_def:
                            continue
                        
                        table_columns = {}
                        for column_name, column_def in table_def['columns'].items():
                            if isinstance(column_def, dict) and 'desc' in column_def:
                                table_columns[column_name] = column_def['desc']
                        
                        if table_columns:
                            all_descriptions[table_name] = table_columns
                    
                    logger.info(f"Loaded descriptions from {schema_file.name}: {len(all_descriptions)} tables")
                    
                except Exception as e:
                    logger.error(f"Error loading schema file {schema_file.name}: {e}")
                    continue
        else:
            logger.warning(f"Schema analysis directory not found: {schema_dir}")
        
        # Load Aris target schema file - check multiple locations
        backend_dir = Path(__file__).resolve().parent.parent.parent.parent
        knowledge_dir = backend_dir / "Knowledge_based_mapping "
        
        # Try Knowledge_based_mapping folder first (has enhanced descriptions)
        target_schema_paths = [
            knowledge_dir / "target_schema_enhanced_complete.yaml",
            backend_dir / "aris_vsaas_target_schema_v2_source_style.yaml",
        ]
        
        for aris_schema_file in target_schema_paths:
            if aris_schema_file.exists():
                try:
                    with open(aris_schema_file, 'r', encoding='utf-8') as f:
                        aris_data = yaml.safe_load(f)
                    
                    if aris_data and 'tables' in aris_data:
                        for table_name, table_def in aris_data['tables'].items():
                            if 'columns' not in table_def:
                                continue
                            
                            table_columns = {}
                            for column_name, column_def in table_def['columns'].items():
                                if isinstance(column_def, dict) and 'desc' in column_def:
                                    table_columns[column_name] = column_def['desc']
                            
                            if table_columns:
                                all_descriptions[table_name] = table_columns
                        
                        logger.info(f"Loaded target schema descriptions from {aris_schema_file.name}: {len([t for t in aris_data['tables']])} tables")
                        break  # Stop after finding first valid file
                except Exception as e:
                    logger.error(f"Error loading target schema {aris_schema_file.name}: {e}")
                    continue
        else:
            logger.warning(f"No target schema file found in any location")
        
        logger.info(f"Total tables with descriptions loaded: {len(all_descriptions)}")
        return all_descriptions
        
    except Exception as e:
        logger.error(f"Error loading schema analysis files: {str(e)}")
        return {}


def load_source_schema_structure() -> Dict[str, List[str]]:
    """Load source schema structure (tables and columns) from schema analysis files."""
    try:
        source_schema = {}
        
        # Load source schema analysis files from storage
        schema_dir = Path(__file__).resolve().parent.parent.parent.parent / "storage" / "schema_analysis"
        
        if schema_dir.exists():
            schema_files = list(schema_dir.glob("schema_analysis_*.yaml"))
            
            for schema_file in schema_files:
                try:
                    with open(schema_file, 'r', encoding='utf-8') as f:
                        schema_data = yaml.safe_load(f)
                    
                    if not schema_data or 'tables' not in schema_data:
                        continue
                    
                    # Extract table names and column names
                    for table_name, table_def in schema_data['tables'].items():
                        if 'columns' not in table_def:
                            continue
                        
                        # Get list of column names for this table
                        columns = list(table_def['columns'].keys())
                        source_schema[table_name] = sorted(columns)
                    
                    logger.info(f"Loaded source schema structure from {schema_file.name}: {len(source_schema)} tables")
                    
                except Exception as e:
                    logger.error(f"Error loading schema file {schema_file.name}: {e}")
                    continue
        else:
            logger.warning(f"Schema analysis directory not found: {schema_dir}")
        
        logger.info(f"Total source tables loaded: {len(source_schema)}")
        return source_schema
        
    except Exception as e:
        logger.error(f"Error loading source schema structure: {str(e)}")
        return {}


def load_latest_csv_mappings() -> tuple[List[Dict], str]:
    """Load the latest CSV mappings file from storage."""
    try:
        storage_dir = Path(__file__).resolve().parent.parent.parent.parent / "storage" / "field_mappings"
        
        if not storage_dir.exists():
            logger.warning(f"Storage directory not found: {storage_dir}")
            return [], "No mappings file found"
        
        csv_files = list(storage_dir.glob("mappings_all_tables_*.csv"))
        
        if not csv_files:
            logger.warning("No CSV mapping files found")
            return [], "No mappings file found"
        
        latest_csv = max(csv_files, key=lambda p: p.stat().st_mtime)
        
        mappings = []
        with open(latest_csv, 'r', encoding='utf-8') as f:
            csv_reader = csv.DictReader(f)
            for row in csv_reader:
                processed_row = {}
                for key, value in row.items():
                    if value == "NULL" or value == "":
                        processed_row[key] = None
                    else:
                        processed_row[key] = value
                
                if processed_row.get('confidence_score'):
                    try:
                        processed_row['confidence_score'] = float(processed_row['confidence_score'])
                    except (ValueError, TypeError):
                        processed_row['confidence_score'] = None
                
                mappings.append(processed_row)
        
        logger.info(f"Loaded {len(mappings)} mappings from {latest_csv.name}")
        return mappings, latest_csv.name
        
    except Exception as e:
        logger.error(f"Error loading CSV mappings: {str(e)}")
        return [], f"Error: {str(e)}"


def generate_metadata_from_mappings(mappings: List[Dict]) -> Dict:
    """Generate metadata from mappings list."""
    mappings_by_table = defaultdict(list)
    for mapping in mappings:
        table = mapping.get("target_table")
        if table:
            mappings_by_table[table].append(mapping)
    
    table_stats = {}
    all_tables = set()
    tables_with_any_mapping = 0
    
    for table, table_mappings in mappings_by_table.items():
        all_tables.add(table)
        
        mapped_in_table = [m for m in table_mappings if m.get("confidence_score") is not None]
        unmapped_in_table = [m for m in table_mappings if m.get("confidence_score") is None]

        if len(mapped_in_table) > 0:
            tables_with_any_mapping += 1
        
        confidences = [m["confidence_score"] for m in mapped_in_table]
        avg_conf = sum(confidences) / len(confidences) if confidences else 0
        
        table_stats[table] = {
            "total_columns": len(table_mappings),
            "mapped_count": len(mapped_in_table),
            "unmapped_count": len(unmapped_in_table),
            "average_confidence": round(avg_conf, 2)
        }
    
    total_mapped = sum(stats["mapped_count"] for stats in table_stats.values())
    total_target_columns = len(mappings)
    all_confidences = [m["confidence_score"] for m in mappings if m.get("confidence_score") is not None]
    overall_avg_confidence = sum(all_confidences) / len(all_confidences) if all_confidences else 0
    
    return {
        "generated_at": datetime.now().isoformat(),
        "total_tables": len(all_tables),
        "tables_mapped": tables_with_any_mapping,
        "tables_not_mapped": len(all_tables) - tables_with_any_mapping,
        "total_mappings": total_target_columns,
        "total_mapped_fields": total_mapped,
        "average_confidence": round(overall_avg_confidence, 2),
        "table_statistics": table_stats,
        "all_tables": sorted(list(all_tables))
    }


def load_latest_schema_analysis() -> tuple[str, str]:
    """Load the latest schema analysis YAML from storage."""
    try:
        storage_dir = Path(__file__).resolve().parent.parent.parent.parent / "storage" / "schema_analysis"
        
        if not storage_dir.exists():
            return "", "No schema analysis found"
        
        yaml_files = list(storage_dir.glob("schema_analysis_*.yaml"))
        
        if not yaml_files:
            return "", "No schema analysis found"
        
        latest_yaml = max(yaml_files, key=lambda p: p.stat().st_mtime)
        
        with open(latest_yaml, 'r', encoding='utf-8') as f:
            yaml_content = f.read()
        
        logger.info(f"Loaded schema analysis from {latest_yaml.name}")
        return yaml_content, latest_yaml.name
        
    except Exception as e:
        logger.error(f"Error loading schema analysis: {str(e)}")
        return "", f"Error: {str(e)}"


def load_aris_target_schema() -> tuple[str, str]:
    """Load the Aris VSaaS target schema YAML."""
    try:
        backend_dir = Path(__file__).resolve().parent.parent.parent.parent
        schema_file = backend_dir / "aris_vsaas_target_schema_v2_source_style.yaml"
        
        if not schema_file.exists():
            return "", "No Aris schema found"
        
        with open(schema_file, 'r', encoding='utf-8') as f:
            yaml_content = f.read()
        
        logger.info(f"Loaded Aris schema from {schema_file.name}")
        return yaml_content, schema_file.name
        
    except Exception as e:
        logger.error(f"Error loading Aris schema: {str(e)}")
        return "", f"Error: {str(e)}"


def build_chatbot_context(
    mappings: List[Dict],
    schema_analysis: str,
    aris_schema: str,
    selected_table: Optional[str] = None
) -> str:
    """Build comprehensive context for chatbot from all data sources."""
    context_parts = []
    
    if mappings:
        if selected_table:
            table_mappings = [m for m in mappings if m.get('target_table') == selected_table]
            context_parts.append(f"=== CURRENT TABLE: {selected_table} ===")
        else:
            table_mappings = mappings
            context_parts.append(f"=== ALL MAPPINGS ===")
        
        mapped_count = len([m for m in table_mappings if m.get('confidence_score') is not None])
        unmapped_count = len(table_mappings) - mapped_count
        
        context_parts.append(f"Total columns: {len(table_mappings)}")
        context_parts.append(f"Mapped: {mapped_count}, Unmapped: {unmapped_count}")
        
        if mapped_count > 0:
            avg_confidence = sum(m['confidence_score'] for m in table_mappings if m.get('confidence_score')) / mapped_count
            context_parts.append(f"Average confidence: {avg_confidence:.2f}")
        
        context_parts.append("\nSample Mappings (first 15):")
        for mapping in table_mappings[:15]:
            target_col = mapping.get('target_column', 'N/A')
            source_table = mapping.get('source_table', 'UNMAPPED')
            source_col = mapping.get('source_column', 'N/A')
            confidence = mapping.get('confidence_score', 'N/A')
            transform = mapping.get('transformation_required', 'None')
            
            context_parts.append(
                f"  • {target_col} <- {source_table}.{source_col} | confidence: {confidence} | transform: {transform}"
            )
    
    if schema_analysis:
        context_parts.append("\n=== SOURCE SCHEMA ANALYSIS ===")
        try:
            schema_data = yaml.safe_load(schema_analysis)
            if schema_data and 'tables' in schema_data:
                context_parts.append(f"Source tables available: {len(schema_data['tables'])}")
        except:
            pass
    
    if aris_schema:
        context_parts.append("\n=== ARIS TARGET SCHEMA ===")
        try:
            schema_data = yaml.safe_load(aris_schema)
            if schema_data and 'tables' in schema_data:
                context_parts.append(f"Target tables: {len(schema_data['tables'])}")
                
                if selected_table and selected_table in schema_data['tables']:
                    table_def = schema_data['tables'][selected_table]
                    context_parts.append(f"\nCurrent Table Details:")
                    context_parts.append(f"  Description: {table_def.get('description', 'N/A')}")
                    context_parts.append(f"  Columns: {len(table_def.get('columns', {}))}")
        except:
            pass
    
    return "\n".join(context_parts)


# ============================================================================
# ENDPOINTS - DATA LOADING
# ============================================================================

@router.get("/source-schema")
async def get_source_schema():
    """
    Get source schema structure (tables and columns) from schema analysis files.
    Returns all available source tables and their columns.
    """
    try:
        source_schema = load_source_schema_structure()
        
        return {
            "status": "success",
            "source_schema": source_schema,
            "total_tables": len(source_schema),
            "tables": sorted(list(source_schema.keys()))
        }
        
    except Exception as e:
        logger.error(f"Error getting source schema: {str(e)}")
        raise HTTPException(500, f"Error getting source schema: {str(e)}")


@router.get("/data")
async def get_all_data():
    """
    Get all data needed for Phase 3.5 UI: mappings and metadata.
    Enriches mappings with column descriptions from schema analysis files.
    """
    try:
        mappings, csv_filename = load_latest_csv_mappings()
        
        if not mappings:
            return {
                "status": "success",
                "mappings": [],
                "metadata": {
                    "generated_at": datetime.now().isoformat(),
                    "total_tables": 0,
                    "tables_mapped": 0,
                    "tables_not_mapped": 0,
                    "total_mappings": 0,
                    "average_confidence": 0,
                    "table_statistics": {},
                    "all_tables": []
                },
                "message": "No mappings found. Please run Phase 2 mapping generation first."
            }
        
        # Load schema analysis files to get column descriptions
        schema_descriptions = load_schema_analysis_files()
        logger.info(f"Loaded descriptions for {len(schema_descriptions)} tables")
        
        # Enrich mappings with column descriptions
        for mapping in mappings:
            target_table = mapping.get('target_table')
            target_column = mapping.get('target_column')
            source_table = mapping.get('source_table')
            source_column = mapping.get('source_column')
            
            # Add target column description
            if target_table and target_column:
                if target_table in schema_descriptions:
                    mapping['target_description'] = schema_descriptions[target_table].get(target_column, 'No description available')
                else:
                    mapping['target_description'] = 'No description available'
            
            # Add source column description
            if source_table and source_column:
                if source_table in schema_descriptions:
                    mapping['source_description'] = schema_descriptions[source_table].get(source_column, 'No description available')
                else:
                    mapping['source_description'] = 'No description available'
        
        metadata = generate_metadata_from_mappings(mappings)
        
        return {
            "status": "success",
            "mappings": mappings,
            "metadata": metadata,
            "csv_filename": csv_filename
        }
        
    except Exception as e:
        logger.error(f"Error getting data: {str(e)}")
        raise HTTPException(500, f"Error getting data: {str(e)}")


@router.post("/generate-mappings")
async def generate_mappings(batch_size: int = 5):
    try:
        schema_analysis, schema_filename = load_latest_schema_analysis()
        if not schema_analysis:
            raise HTTPException(400, f"No schema analysis found ({schema_filename}). Run ER diagram generation first.")

        aris_schema, aris_filename = load_aris_target_schema()
        if not aris_schema:
            raise HTTPException(500, f"Aris target schema not found ({aris_filename}).")

        try:
            from app.routes.mapping import generate_mapping, MappingRequest
        except Exception as e:
            raise HTTPException(500, f"Could not load mapping generator: {str(e)}")

        request = MappingRequest(
            source_schema_yaml=schema_analysis,
            target_schema_yaml=aris_schema,
            batch_size=batch_size
        )

        result = await generate_mapping(request)
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error generating mappings: {str(e)}", exc_info=True)
        raise HTTPException(500, f"Error generating mappings: {str(e)}")


@router.get("/mappings")
async def get_mappings(table: Optional[str] = None):
    """Get mappings, optionally filtered by table."""
    try:
        mappings, csv_filename = load_latest_csv_mappings()
        
        if table:
            mappings = [m for m in mappings if m.get("target_table") == table]
        
        return {
            "status": "success",
            "mappings": mappings,
            "count": len(mappings),
            "csv_filename": csv_filename
        }
        
    except Exception as e:
        logger.error(f"Error getting mappings: {str(e)}")
        raise HTTPException(500, f"Error getting mappings: {str(e)}")


@router.get("/metadata")
async def get_metadata():
    """Get metadata about all mappings."""
    try:
        mappings, _ = load_latest_csv_mappings()
        
        if not mappings:
            return {
                "status": "success",
                "metadata": {},
                "message": "No mappings found"
            }
        
        metadata = generate_metadata_from_mappings(mappings)
        
        return {
            "status": "success",
            "metadata": metadata
        }
        
    except Exception as e:
        logger.error(f"Error getting metadata: {str(e)}")
        raise HTTPException(500, f"Error getting metadata: {str(e)}")


# ============================================================================
# ENDPOINTS - CHATBOT
# ============================================================================

@router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """
    Process chat message with context from CSV, schema analysis, and Aris schema.
    """
    try:
        logger.info(f"Processing chat: {request.message[:100]}...")
        
        # Load all data sources
        mappings, csv_filename = load_latest_csv_mappings()
        schema_analysis, schema_filename = load_latest_schema_analysis()
        aris_schema, aris_filename = load_aris_target_schema()
        
        sources_used = []
        if mappings:
            sources_used.append(f"CSV Mappings ({csv_filename})")
        if schema_analysis:
            sources_used.append(f"Source Schema ({schema_filename})")
        if aris_schema:
            sources_used.append(f"Aris Schema ({aris_filename})")
        
        # Build context
        context = build_chatbot_context(
            mappings,
            schema_analysis,
            aris_schema,
            request.selected_table
        )
        
        # Initialize Anthropic
        api_key = os.getenv("ANTHROPIC_API_KEY")
        if not api_key:
            raise HTTPException(500, "ANTHROPIC_API_KEY not configured")
        
        client = anthropic.Anthropic(api_key=api_key)
        
        # Build messages
        messages = []
        for msg in request.conversation_history:
            messages.append({"role": msg.role, "content": msg.content})
        
        user_message = f"""CONTEXT:
{context}

USER QUESTION:
{request.message}"""
        
        messages.append({"role": "user", "content": user_message})
        
        # System prompt
        system_prompt = """You are an AI assistant for the Aris Data Integration Platform, specialized in data mapping and schema analysis.

You have access to:
1. **CSV Mappings**: Current field mappings with confidence scores, transformations, and explanations
2. **Source Schema Analysis**: Detailed YAML of the source database schema
3. **Aris Target Schema**: Complete YAML of the Aris VSaaS target schema

Your role:
- Help users understand field mappings and confidence scores
- Suggest improvements for unmapped or low-confidence fields
- Explain transformation requirements and data types
- Identify potential data quality issues
- Clarify relationships between tables

Be specific, reference actual field names, and keep responses concise but informative."""
        
        # Call Claude
        response = client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=2000,
            temperature=0.3,
            system=system_prompt,
            messages=messages
        )
        
        ai_message = response.content[0].text
        logger.info(f"Chat response: {len(ai_message)} chars")
        
        return ChatResponse(
            message=ai_message,
            sources_used=sources_used
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in chat: {str(e)}", exc_info=True)
        raise HTTPException(500, f"Error processing chat: {str(e)}")


@router.get("/context-info")
async def get_context_info():
    """Get information about available data sources for chatbot."""
    try:
        mappings, csv_filename = load_latest_csv_mappings()
        schema_analysis, schema_filename = load_latest_schema_analysis()
        aris_schema, aris_filename = load_aris_target_schema()
        
        return {
            "status": "success",
            "data_sources": {
                "csv_mappings": {
                    "available": len(mappings) > 0,
                    "filename": csv_filename,
                    "row_count": len(mappings)
                },
                "source_schema": {
                    "available": len(schema_analysis) > 0,
                    "filename": schema_filename,
                    "size_chars": len(schema_analysis)
                },
                "aris_schema": {
                    "available": len(aris_schema) > 0,
                    "filename": aris_filename,
                    "size_chars": len(aris_schema)
                }
            }
        }
        
    except Exception as e:
        logger.error(f"Error getting context info: {str(e)}")
        raise HTTPException(500, f"Error: {str(e)}")


# ============================================================================
# ENDPOINTS - EDITING
# ============================================================================

@router.put("/mapping")
async def update_mapping(update: MappingUpdate):
    """
    Update a specific mapping (placeholder - does not persist to CSV).
    """
    try:
        logger.info(f"Mapping update request: {update.target_table}.{update.target_column}")
        logger.info(f"  - Reviewed: {update.reviewed}, Confidence: {update.confidence_score}")
        
        # Placeholder - just acknowledge the update without persisting
        return {
            "status": "success",
            "message": "Mapping update acknowledged (not persisted to CSV)",
            "updated": {
                "target_table": update.target_table,
                "target_column": update.target_column,
                "confidence_score": update.confidence_score,
                "reviewed": update.reviewed
            }
        }
        
    except Exception as e:
        logger.error(f"Error updating mapping: {str(e)}")
        raise HTTPException(500, f"Error updating mapping: {str(e)}")


@router.get("/health")
async def health_check():
    """Health check for Phase 3.5 service."""
    api_key = os.getenv("ANTHROPIC_API_KEY")
    mappings, _ = load_latest_csv_mappings()
    
    return {
        "status": "healthy",
        "version": "3.5",
        "anthropic_configured": bool(api_key),
        "data_available": len(mappings) > 0,
        "mappings_count": len(mappings),
        "features": {
            "data_loading": True,
            "chatbot": True,
            "context_integration": True,
            "edit_mappings": "placeholder"
        }
    }
