"""
Mapping Generation Routes - Phase 2 Implementation
Handles AI-powered field mapping generation using Anthropic Claude
with batched processing to avoid token limits.
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional, Dict
import anthropic
import os
import logging
import json
import csv
import io
import re
from pathlib import Path
from datetime import datetime
from collections import defaultdict

router = APIRouter(prefix="/api/mapping", tags=["mapping"])
logger = logging.getLogger(__name__)


# ============================================================================
# REQUEST/RESPONSE MODELS
# ============================================================================

class MappingRequest(BaseModel):
    """Request payload for mapping generation"""
    source_schema_yaml: str
    target_schema_yaml: str  # Target schema in YAML format (same structure as source)
    batch_size: Optional[int] = 5  # Number of tables per batch


# ============================================================================
# HELPER FUNCTIONS
# ============================================================================

def extract_tables_from_yaml(yaml_content: str) -> List[Dict[str, str]]:
    """
    Extract individual table definitions from YAML target schema.
    
    Args:
        yaml_content: Target schema in YAML format
        
    Returns:
        List of dicts with 'table_name' and 'yaml_snippet' keys
        
    Example:
        Returns list of tables with their YAML definitions
    """
    try:
        import yaml
        
        # Parse YAML
        schema = yaml.safe_load(yaml_content)
        
        if not schema or 'tables' not in schema:
            logger.error("Invalid YAML: missing 'tables' key")
            return []
        
        tables = []
        for table_name, table_def in schema['tables'].items():
            # Create a YAML snippet for this table
            table_yaml = yaml.dump(
                {table_name: table_def},
                default_flow_style=False,
                sort_keys=False
            )
            
            tables.append({
                "table_name": table_name,
                "yaml_snippet": table_yaml
            })
            
            logger.debug(f"Extracted table: {table_name}")
        
        logger.info(f"Extracted {len(tables)} tables from YAML")
        return tables
        
    except Exception as e:
        logger.error(f"Error extracting tables from YAML: {str(e)}")
        return []


def batch_tables(tables: List[Dict[str, str]], batch_size: int = 5) -> List[List[Dict[str, str]]]:
    """
    Batch tables into groups.
    
    Args:
        tables: List of table definitions
        batch_size: Number of tables per batch
        
    Returns:
        List of batches, each containing up to batch_size tables
        
    Example:
        Input: 12 tables, batch_size=5
        Output: [[table1-5], [table6-10], [table11-12]]
    """
    batches = []
    
    for i in range(0, len(tables), batch_size):
        batch = tables[i:i + batch_size]
        batches.append(batch)
    
    logger.info(f"Created {len(batches)} batches from {len(tables)} tables (batch_size={batch_size})")
    return batches


def parse_mapping_csv(text: str) -> List[dict]:
    """
    Parse the comma-delimited CSV output from AI.
    
    Args:
        text: AI response text containing CSV
        
    Returns:
        List of mapping dictionaries
        
    Handles:
    - Quoted fields with commas
    - Escaped quotes ("")
    - Markdown code fences (```csv ... ```)
    - Both comma and pipe delimiters (auto-detect)
    - Empty rows
    - NULL string conversion to None
    """
    try:
        # Remove markdown code fences if present
        text = re.sub(r'```csv\s*\n', '', text)
        text = re.sub(r'```\s*$', '', text)
        text = text.strip()
        
        # Find the start of CSV (header row)
        lines = text.split('\n')
        csv_start_idx = -1
        
        for idx, line in enumerate(lines):
            if 'target_table' in line.lower() and 'target_column' in line.lower():
                csv_start_idx = idx
                break
        
        if csv_start_idx == -1:
            logger.warning("Could not find CSV header in AI response")
            return []
        
        # Find the end of CSV (look for markers like "UNMAPPED" or "===")
        csv_end_idx = len(lines)
        for idx in range(csv_start_idx + 1, len(lines)):
            line = lines[idx].strip()
            if line.startswith('===') or 'UNMAPPED' in line.upper() or line.startswith('---'):
                csv_end_idx = idx
                break
        
        # Extract CSV content
        csv_lines = lines[csv_start_idx:csv_end_idx]
        csv_text = '\n'.join(csv_lines)
        
        # Auto-detect delimiter (prefer comma, fallback to pipe)
        delimiter = ','
        if '|' in csv_lines[0] and csv_lines[0].count('|') >= 7:
            delimiter = '|'
        
        logger.debug(f"Detected delimiter: '{delimiter}'")
        
        # Parse CSV using Python's csv module
        csv_reader = csv.DictReader(io.StringIO(csv_text), delimiter=delimiter)
        
        mappings = []
        for row in csv_reader:
            # Skip empty rows
            if not any(row.values()):
                continue
            
            # Convert NULL strings to None
            processed_row = {}
            for key, value in row.items():
                # Handle case where value might be a list or other non-string type
                if isinstance(value, list):
                    value = ','.join(str(v) for v in value) if value else None
                elif not isinstance(value, str):
                    value = str(value) if value is not None else None
                
                # Now safely process the string value
                if value and value.strip().upper() == 'NULL':
                    processed_row[key] = None
                elif value:
                    processed_row[key] = value.strip()
                else:
                    processed_row[key] = None
            
            # Convert confidence_score to float
            if processed_row.get('confidence_score'):
                try:
                    processed_row['confidence_score'] = float(processed_row['confidence_score'])
                except (ValueError, TypeError):
                    processed_row['confidence_score'] = None
            
            mappings.append(processed_row)
        
        logger.info(f"Successfully parsed {len(mappings)} mappings from CSV")
        return mappings
        
    except Exception as e:
        logger.error(f"Error parsing CSV: {str(e)}")
        logger.error(f"CSV text preview: {text[:500]}...")
        return []


# ============================================================================
# MAIN ENDPOINT
# ============================================================================

@router.post("/generate")
async def generate_mapping(request: MappingRequest):
    """
    Generate field mappings using Anthropic Claude AI with batched processing.
    
    Process flow:
    1. Validate inputs
    2. Load system prompt from file
    3. Extract tables from target DDL
    4. Batch tables (5 per batch)
    5. Process each batch:
       - Build user message (source YAML + batch DDL)
       - Call Claude API
       - Parse CSV response
       - Collect mappings
    6. Aggregate results
    7. Save CSV + metadata
    8. Return JSON response
    """
    try:
        # ========================================
        # STEP 1: VALIDATE INPUTS
        # ========================================
        if not request.source_schema_yaml:
            raise HTTPException(400, "source_schema_yaml is required")
        if not request.target_schema_yaml:
            raise HTTPException(400, "target_schema_yaml is required")
        
        logger.info("=" * 60)
        logger.info("🚀 PHASE 2: Field Mapping Generation Started")
        logger.info(f"   Source YAML length: {len(request.source_schema_yaml)} chars")
        logger.info(f"   Target YAML length: {len(request.target_schema_yaml)} chars")
        logger.info(f"   Batch size: {request.batch_size}")
        logger.info("=" * 60)
        
        print(f"\n{'='*60}")
        print(f"🚀 PHASE 2: Field Mapping Generation")
        print(f"   Source YAML: {len(request.source_schema_yaml)} chars")
        print(f"   Target YAML: {len(request.target_schema_yaml)} chars")
        print(f"   Batch size: {request.batch_size} tables")
        print(f"{'='*60}\n")
        
        # ========================================
        # STEP 2: LOAD SYSTEM PROMPT
        # ========================================
        backend_dir = Path(__file__).resolve().parent.parent.parent
        prompt_path = backend_dir / "MASTER_PROMPT_FIELD_MAPPING_V8.txt"
        
        if not prompt_path.exists():
            # Try parent directory
            prompt_path = backend_dir.parent / "MASTER_PROMPT_FIELD_MAPPING_V8.txt"
        
        if not prompt_path.exists():
            raise HTTPException(500, f"Prompt file not found at: {prompt_path}")
        
        with open(prompt_path, "r", encoding="utf-8") as f:
            system_prompt = f.read()
        
        logger.info(f"✅ Loaded system prompt from: {prompt_path}")
        print(f"✅ Loaded system prompt ({len(system_prompt)} chars)")
        
        # ========================================
        # STEP 3: EXTRACT TABLES FROM YAML
        # ========================================
        tables = extract_tables_from_yaml(request.target_schema_yaml)
        
        if not tables:
            raise HTTPException(400, "No tables found in target YAML")
        
        table_names = [t["table_name"] for t in tables]
        logger.info(f"📊 Extracted {len(tables)} tables: {', '.join(table_names[:5])}...")
        print(f"📊 Extracted {len(tables)} tables: {', '.join(table_names[:5])}...")
        
        # ========================================
        # STEP 4: BATCH TABLES
        # ========================================
        batches = batch_tables(tables, request.batch_size)
        logger.info(f"📦 Created {len(batches)} batches ({request.batch_size} tables per batch)")
        print(f"📦 Created {len(batches)} batches\n")
        
        # ========================================
        # STEP 5: INITIALIZE ANTHROPIC CLIENT
        # ========================================
        api_key = os.getenv("ANTHROPIC_API_KEY")
        if not api_key:
            raise HTTPException(500, "ANTHROPIC_API_KEY not configured")
        
        client = anthropic.Anthropic(api_key=api_key)
        max_tokens = min(int(os.getenv("CLAUDE_MAX_OUTPUT_TOKENS", "8192")), 20000)
        
        logger.info(f"🤖 Anthropic client initialized (max_tokens={max_tokens})")
        
        # ========================================
        # STEP 6: PROCESS EACH BATCH
        # ========================================
        all_mappings = []
        batch_stats = []
        
        for batch_idx, batch in enumerate(batches, 1):
            batch_table_names = [t["table_name"] for t in batch]
            
            print(f"⏳ Processing batch {batch_idx}/{len(batches)}: {', '.join(batch_table_names)}")
            logger.info(f"Processing batch {batch_idx}/{len(batches)}: {batch_table_names}")
            
            # Combine YAML snippets for this batch only
            batch_yaml = "\n\n".join([t["yaml_snippet"] for t in batch])
            
            # Build user message
            user_message = f"""Read and analyze the MASTER PROMPT provided in the system message carefully. Follow ALL instructions, rules, and requirements specified in that prompt.

CRITICAL: Your response must contain ONLY the CSV data. Do NOT include:
- Explanatory text or preambles
- Markdown code fences (```)
- Summaries or conclusions
- Any text before or after the CSV

Start your response immediately with the CSV header row.

SOURCE SCHEMA ANALYSIS (YAML from Phase 1):
{request.source_schema_yaml}

TARGET SCHEMA (YAML for this batch):
{batch_yaml}

TARGET TABLES IN THIS BATCH: {', '.join(batch_table_names)}

Output the complete CSV now with every target column appearing exactly once (mapped or unmapped). Begin with the header row."""
            
            try:
                # Call Anthropic API
                logger.debug(f"Calling Claude API for batch {batch_idx}...")
                response = client.messages.create(
                    model="claude-sonnet-4-20250514",
                    max_tokens=max_tokens,
                    temperature=0.0,
                    system=system_prompt,
                    messages=[{"role": "user", "content": user_message}]
                )
                
                ai_output = response.content[0].text
                input_tokens = response.usage.input_tokens
                output_tokens = response.usage.output_tokens
                
                logger.info(f"✅ Batch {batch_idx} response: {len(ai_output)} chars, tokens: in={input_tokens}, out={output_tokens}")
                print(f"   ✅ Response: {output_tokens} output tokens")
                
                # Parse CSV
                batch_mappings = parse_mapping_csv(ai_output)
                
                if batch_mappings:
                    all_mappings.extend(batch_mappings)
                    mapped_tables = set(m["target_table"] for m in batch_mappings)
                    
                    logger.info(f"   Found {len(batch_mappings)} mappings for tables: {mapped_tables}")
                    print(f"   📝 Found {len(batch_mappings)} mappings")
                    
                    batch_stat = {
                        "batch_number": batch_idx,
                        "tables_in_batch": batch_table_names,
                        "mappings_found": len(batch_mappings),
                        "tables_mapped": list(mapped_tables),
                        "input_tokens": input_tokens,
                        "output_tokens": output_tokens
                    }
                else:
                    logger.info(f"   No mappings found for batch {batch_idx}")
                    print(f"   ℹ️  No mappings found (semantic mismatch)")
                    
                    batch_stat = {
                        "batch_number": batch_idx,
                        "tables_in_batch": batch_table_names,
                        "mappings_found": 0,
                        "tables_mapped": [],
                        "input_tokens": input_tokens,
                        "output_tokens": output_tokens
                    }
                
                batch_stats.append(batch_stat)
                
            except Exception as e:
                logger.error(f"❌ Error processing batch {batch_idx}: {str(e)}", exc_info=True)
                print(f"   ❌ Error: {str(e)}")
                
                batch_stat = {
                    "batch_number": batch_idx,
                    "tables_in_batch": batch_table_names,
                    "mappings_found": 0,
                    "tables_mapped": [],
                    "error": str(e)
                }
                batch_stats.append(batch_stat)
                continue
        
        # ========================================
        # STEP 7: AGGREGATE RESULTS
        # ========================================
        total_target_columns = len(all_mappings)

        # Count only MAPPED columns (confidence_score is not NULL)
        mapped_columns = [m for m in all_mappings if m.get("confidence_score") is not None]
        unmapped_columns = [m for m in all_mappings if m.get("confidence_score") is None]
        total_mappings = len(mapped_columns)
        
        print(f"\n{'='*60}")
        print(f"📊 RESULTS SUMMARY")
        print(f"   Total rows: {len(all_mappings)}")
        print(f"   Mapped columns: {len(mapped_columns)}")
        print(f"   Unmapped columns: {len(unmapped_columns)}")
        print(f"{'='*60}\n")
        
        if total_mappings == 0:
            logger.warning("No high-confidence mappings found")
            return {
                "status": "success",
                "mappings": [],
                "total_mapped_fields": 0,
                "tables_mapped": 0,
                "total_tables": len(tables),
                "average_confidence": 0.0,
                "table_statistics": {},
                "batch_statistics": batch_stats,
                "message": "No high-confidence mappings found. Semantic mismatch between schemas."
            }
        
        # Group by table
        mappings_by_table = defaultdict(list)
        for mapping in all_mappings:
            table = mapping.get("target_table")
            if table:
                mappings_by_table[table].append(mapping)
        
        # Calculate statistics (only for MAPPED columns)
        table_stats = {}
        tables_with_any_mapping = 0
        for table, table_mappings in mappings_by_table.items():
            # Count only mapped columns (confidence_score is not NULL)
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
        
        # Overall average (only for MAPPED columns)
        all_confidences = [m["confidence_score"] for m in mapped_columns]
        overall_avg_confidence = sum(all_confidences) / len(all_confidences) if all_confidences else 0
        
        logger.info(f"📊 Statistics: {len(mappings_by_table)} tables mapped, avg confidence: {overall_avg_confidence:.2f}")
        
        # ========================================
        # STEP 8: SAVE FILES
        # ========================================
        try:
            storage_dir = Path(__file__).resolve().parent.parent.parent.parent / "storage" / "field_mappings"
            storage_dir.mkdir(parents=True, exist_ok=True)
            
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            
            # Save CSV
            csv_filename = f"mappings_all_tables_{timestamp}.csv"
            csv_filepath = storage_dir / csv_filename
            
            with open(csv_filepath, 'w', encoding='utf-8', newline='') as f:
                fieldnames = [
                    "target_table", "target_column", "source_table", "source_column",
                    "transformation_required", "joins_required", "explanation", "confidence_score"
                ]
                csv_writer = csv.DictWriter(f, fieldnames=fieldnames, quoting=csv.QUOTE_MINIMAL)
                csv_writer.writeheader()
                
                for m in all_mappings:
                    row = {
                        "target_table": m.get("target_table") or "NULL",
                        "target_column": m.get("target_column") or "NULL",
                        "source_table": m.get("source_table") or "NULL",
                        "source_column": m.get("source_column") or "NULL",
                        "transformation_required": m.get("transformation_required") or "NULL",
                        "joins_required": m.get("joins_required") or "NULL",
                        "explanation": m.get("explanation") or "NULL",
                        "confidence_score": str(m.get("confidence_score")) if m.get("confidence_score") is not None else "NULL"
                    }
                    csv_writer.writerow(row)
            
            logger.info(f"💾 Saved CSV: {csv_filepath}")
            print(f"💾 Saved CSV: {csv_filename}")
            
            # Save metadata
            metadata = {
                "generated_at": datetime.now().isoformat(),
                "total_tables": len(tables),
                "tables_mapped": tables_with_any_mapping,
                "tables_not_mapped": len(tables) - tables_with_any_mapping,
                "total_mappings": total_target_columns,
                "total_mapped_fields": total_mappings,
                "average_confidence": round(overall_avg_confidence, 2),
                "batch_count": len(batches),
                "batch_size": request.batch_size,
                "batch_statistics": batch_stats,
                "table_statistics": table_stats,
                "all_tables": table_names,
                "mapped_tables": [t for t, s in table_stats.items() if s.get("mapped_count", 0) > 0],
                "csv_file": csv_filename
            }
            
            metadata_filename = f"metadata_all_tables_{timestamp}.json"
            metadata_filepath = storage_dir / metadata_filename
            
            with open(metadata_filepath, 'w', encoding='utf-8') as f:
                json.dump(metadata, f, indent=2)
            
            logger.info(f"💾 Saved metadata: {metadata_filepath}")
            print(f"💾 Saved metadata: {metadata_filename}")
            
        except Exception as e:
            logger.error(f"⚠️  Failed to save files: {e}")
            print(f"⚠️  Warning: Could not save files to disk")
        
        # ========================================
        # STEP 9: RETURN RESPONSE
        # ========================================
        logger.info("✅ Phase 2 mapping generation completed successfully")
        print(f"\n{'='*60}")
        print(f"✅ PHASE 2 COMPLETE")
        print(f"{'='*60}\n")
        
        return {
            "status": "success",
            "total_mapped_fields": total_mappings,
            "total_target_columns": total_target_columns,
            "tables_mapped": tables_with_any_mapping,
            "total_tables": len(tables),
            "average_confidence": round(overall_avg_confidence, 2),
            "table_statistics": table_stats,
            "batch_statistics": batch_stats,
            "mappings": all_mappings
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error generating mappings: {str(e)}", exc_info=True)
        raise HTTPException(500, f"Error generating mappings: {str(e)}")


# ============================================================================
# UTILITY ENDPOINTS
# ============================================================================

@router.get("/health")
async def health_check():
    """
    Health check endpoint for mapping service
    
    Returns:
        Status information about the mapping service
    """
    api_key = os.getenv("ANTHROPIC_API_KEY")
    
    backend_dir = Path(__file__).resolve().parent.parent.parent
    prompt_path = backend_dir / "MASTER_PROMPT_FIELD_MAPPING_V3.txt"
    
    if not prompt_path.exists():
        prompt_path = backend_dir.parent / "MASTER_PROMPT_FIELD_MAPPING_V3.txt"
    
    return {
        "status": "healthy",
        "anthropic_api_configured": bool(api_key),
        "prompt_file_exists": prompt_path.exists(),
        "prompt_file_path": str(prompt_path),
        "version": "3.0",
        "features": {
            "batched_processing": True,
            "semantic_mismatch_handling": True,
            "confidence_threshold": 0.80
        }
    }
