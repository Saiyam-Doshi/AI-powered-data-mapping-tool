"""
Knowledge-Based Mapping Routes - New AI Framework Implementation
Handles AI-powered field mapping generation using the knowledge-based approach
with proven patterns, enhanced schemas, and batched processing (5 tables per batch).
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
import anthropic
import os
import logging
import json
import csv
import io
import re
import yaml
from pathlib import Path
from datetime import datetime
from collections import defaultdict

router = APIRouter(prefix="/api/knowledge-mapping", tags=["knowledge-mapping"])
logger = logging.getLogger(__name__)

# Path to Knowledge_based_mapping folder
KNOWLEDGE_FOLDER = Path(__file__).resolve().parent.parent.parent.parent / "Knowledge_based_mapping "
MAPPING_PATTERNS_FOLDER = KNOWLEDGE_FOLDER / "mapping_patterns"
# Path to Stripe Knowledge folder (contains relationships.yaml)
STRIPE_KNOWLEDGE_FOLDER = Path(__file__).resolve().parent.parent.parent / "Knowledge" / "Stripe_Staging_V2"


# ============================================================================
# REQUEST/RESPONSE MODELS
# ============================================================================

class KnowledgeMappingRequest(BaseModel):
    """Request payload for knowledge-based mapping generation"""
    target_tables: Optional[List[str]] = None  # Specific tables to map, or None for all
    batch_size: Optional[int] = 5  # Number of tables per batch (default 5)
    source_system: Optional[str] = "stripe_connect"  # Source system name


class KnowledgeMappingTestRequest(BaseModel):
    """Request for testing with custom inputs"""
    source_schema_yaml: Optional[str] = None  # Override source schema
    target_schema_yaml: Optional[str] = None  # Override target schema
    mapping_patterns_yaml: Optional[str] = None  # Override mapping patterns
    prompt_template: Optional[str] = None  # Override prompt template
    target_tables: Optional[List[str]] = None
    batch_size: Optional[int] = 5


# ============================================================================
# HELPER FUNCTIONS
# ============================================================================

def load_knowledge_files() -> Dict[str, Any]:
    """
    Load all knowledge files from the Knowledge_based_mapping folder.
    Table-specific patterns are loaded from the mapping_patterns/ subfolder.
    
    Returns:
        Dictionary containing:
        - prompt_template: The mapping prompt template (markdown)
        - source_schema: Enhanced source schema (YAML parsed)
        - target_schema: Enhanced target schema (YAML parsed)
        - available_pattern_tables: List of tables that have specific pattern files
    """
    knowledge = {}
    
    # Define required file paths
    required_files = {
        "prompt_template": KNOWLEDGE_FOLDER / "mapping_prompt_template (1).md",
        "source_schema": KNOWLEDGE_FOLDER / "source_schema_enhanced (1).yaml",
        "target_schema": KNOWLEDGE_FOLDER / "target_schema_enhanced_complete.yaml"
    }
    
    # Load required files
    for key, filepath in required_files.items():
        if not filepath.exists():
            logger.error(f"Knowledge file not found: {filepath}")
            raise FileNotFoundError(f"Knowledge file not found: {filepath}")
        
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
        
        # Parse YAML files, keep markdown as-is
        if filepath.suffix in ['.yaml', '.yml']:
            knowledge[key] = yaml.safe_load(content)
            knowledge[f"{key}_raw"] = content
        else:
            knowledge[key] = content
        
        logger.info(f"✅ Loaded {key}: {len(content)} chars")
    
    # Scan mapping_patterns folder for available table patterns
    available_pattern_tables = []
    if MAPPING_PATTERNS_FOLDER.exists():
        for pattern_file in MAPPING_PATTERNS_FOLDER.glob("*.yaml"):
            # Extract table name from filename
            filename = pattern_file.stem
            if filename.startswith("mapping_patterns_"):
                table_name = filename.replace("mapping_patterns_", "")
            else:
                table_name = filename
            available_pattern_tables.append(table_name)
            logger.info(f"📋 Found pattern file for: {table_name}")
    
    knowledge["available_pattern_tables"] = available_pattern_tables
    logger.info(f"✅ Found {len(available_pattern_tables)} table-specific pattern files")
    
    # Load relationships.yaml from Stripe Knowledge folder
    relationships_file = STRIPE_KNOWLEDGE_FOLDER / "relationships.yaml"
    if relationships_file.exists():
        with open(relationships_file, 'r', encoding='utf-8') as f:
            content = f.read()
        knowledge["relationships"] = yaml.safe_load(content)
        knowledge["relationships_raw"] = content
        logger.info(f"✅ Loaded relationships: {len(content)} chars")
    else:
        knowledge["relationships"] = {"relationships": []}
        knowledge["relationships_raw"] = ""
        logger.warning(f"⚠️ Relationships file not found: {relationships_file}")
    
    return knowledge


def load_table_specific_patterns(target_table: str) -> Optional[str]:
    """
    Load table-specific pattern file from mapping_patterns folder if it exists.
    
    Args:
        target_table: Name of the target table
        
    Returns:
        Formatted string of table-specific patterns, or None if not found
    """
    if not MAPPING_PATTERNS_FOLDER.exists():
        logger.debug(f"Mapping patterns folder not found: {MAPPING_PATTERNS_FOLDER}")
        return None
    
    # Try different naming conventions
    possible_names = [
        f"{target_table}.yaml",
        f"mapping_patterns_{target_table}.yaml",
        f"{target_table}_patterns.yaml"
    ]
    
    for filename in possible_names:
        filepath = MAPPING_PATTERNS_FOLDER / filename
        if filepath.exists():
            try:
                with open(filepath, 'r', encoding='utf-8') as f:
                    content = f.read()
                    patterns = yaml.safe_load(content)
                
                logger.info(f"✅ Loaded table-specific patterns for {target_table}: {filepath.name}")
                
                # Format the patterns for the prompt
                formatted = format_table_specific_patterns(patterns, target_table)
                return formatted
                
            except Exception as e:
                logger.error(f"Error loading pattern file {filepath}: {e}")
                return None
    
    logger.debug(f"No table-specific pattern file found for {target_table}")
    return None


def format_table_specific_patterns(patterns: Dict, target_table: str) -> str:
    """
    Format table-specific patterns into a readable string for the AI prompt.
    
    Args:
        patterns: Parsed YAML patterns for the table
        target_table: Name of the target table
        
    Returns:
        Formatted string of patterns
    """
    sections = []
    
    # Add header with metadata
    sections.append(f"""
## TABLE-SPECIFIC MAPPING REFERENCE: {target_table}
**Grain Type**: {patterns.get('grain_type', 'N/A')}
**Grain**: {patterns.get('grain', 'N/A')}
**Primary Source**: {patterns.get('primary_source', 'N/A')}

> ⚠️ IMPORTANT: Use this as a reference but VERIFY all source tables/columns exist in the SOURCE SCHEMA before mapping.
""")
    
    # Process each category of patterns
    for category, category_patterns in patterns.items():
        if category in ['target_table', 'grain_type', 'grain', 'primary_source']:
            continue  # Skip metadata fields
            
        if isinstance(category_patterns, dict):
            sections.append(f"\n### {category.upper().replace('_', ' ')}")
            
            for pattern_name, pattern_def in category_patterns.items():
                if isinstance(pattern_def, dict):
                    target_col = pattern_def.get('target', pattern_name)
                    source_table = pattern_def.get('source_table', 'N/A')
                    source_column = pattern_def.get('source_column', 'N/A')
                    transformation = pattern_def.get('transformation', 'Direct mapping')
                    confidence = pattern_def.get('confidence', 0)
                    explanation = pattern_def.get('explanation', '')
                    join_path = pattern_def.get('join', '')
                    status = pattern_def.get('status', 'UNKNOWN')
                    default = pattern_def.get('default', '')
                    
                    entry = f"""
**{target_col}** (Confidence: {confidence})
- Source: `{source_table}.{source_column}`
- Transformation: `{transformation}`
- Join: {join_path or 'N/A'}
- Status: {status}
- Explanation: {explanation}
- Default: {default or 'NULL'}
"""
                    sections.append(entry)
    
    return "\n".join(sections)


def extract_target_tables(target_schema: Dict) -> List[Dict[str, Any]]:
    """
    Extract individual table definitions from the target schema.
    
    Args:
        target_schema: Parsed YAML target schema
        
    Returns:
        List of dicts with table_name and column definitions
    """
    tables = []
    
    if 'tables' not in target_schema:
        logger.error("No 'tables' key in target schema")
        return []
    
    for table_name, table_def in target_schema['tables'].items():
        columns = table_def.get('columns', {})
        
        tables.append({
            "table_name": table_name,
            "table_type": table_def.get('type', 'UNKNOWN'),
            "domain": table_def.get('domain', 'UNKNOWN'),
            "grain": table_def.get('grain', {}),
            "columns": columns,
            "column_count": len(columns)
        })
        
        logger.debug(f"Extracted table: {table_name} with {len(columns)} columns")
    
    logger.info(f"Extracted {len(tables)} tables from target schema")
    return tables


def extract_proven_patterns(mapping_patterns: Dict, target_table: str) -> str:
    """
    Extract proven patterns relevant to a specific target table.
    
    Args:
        mapping_patterns: Parsed mapping patterns YAML
        target_table: Name of target table
        
    Returns:
        Formatted string of proven patterns for the prompt
    """
    patterns = mapping_patterns.get('patterns', {})
    proven_list = []
    
    # Flatten all pattern categories
    for category, category_patterns in patterns.items():
        if isinstance(category_patterns, dict):
            for pattern_name, pattern_def in category_patterns.items():
                if isinstance(pattern_def, dict) and pattern_def.get('target'):
                    target_col = pattern_def.get('target')
                    confidence = pattern_def.get('confidence', 0)
                    
                    # Include high-confidence patterns
                    if confidence >= 0.70:
                        source = pattern_def.get('source', {})
                        transformation = pattern_def.get('transformation') or pattern_def.get('formula') or pattern_def.get('constant_value')
                        explanation = pattern_def.get('explanation', '')
                        filter_clause = pattern_def.get('filter', '')
                        aggregation = pattern_def.get('aggregation', '')
                        pre_agg = pattern_def.get('pre_aggregation', '')
                        
                        # Build complete transformation including filter
                        full_transformation = transformation or 'Direct mapping'
                        if filter_clause:
                            full_transformation = f"{full_transformation} {filter_clause}"
                        
                        pattern_entry = f"""
### {target_col}
- **Source Table**: {source.get('table', 'N/A') if isinstance(source, dict) else 'DERIVED'}
- **Source Column**: {source.get('column', 'N/A') if isinstance(source, dict) else 'N/A'}
- **Transformation**: {full_transformation}
- **Aggregation**: {aggregation or 'N/A'}
- **Filter**: {filter_clause or 'N/A'}
- **Confidence**: {confidence}
- **Explanation**: {explanation}
- **Classification**: {pattern_def.get('classification', 'UNKNOWN')}
- **Pre-aggregation Note**: {pre_agg or 'N/A'}
"""
                        proven_list.append(pattern_entry)
    
    if proven_list:
        return "\n".join(proven_list)
    else:
        return "No proven patterns available for this table. Generate AI mappings for all columns."


def build_target_columns_section(columns: Dict) -> str:
    """
    Build formatted target columns section for the prompt.
    
    Args:
        columns: Dictionary of column definitions
        
    Returns:
        Formatted string of target columns with guidance
    """
    sections = []
    
    for col_name, col_def in columns.items():
        col_type = col_def.get('type', 'String')
        classification = col_def.get('classification', 'UNKNOWN')
        required = col_def.get('required', False)
        guidance = col_def.get('mapping_guidance', {})
        
        section = f"""
### {col_name}
- **Type**: {col_type}
- **Classification**: {classification}
- **Required**: {required}
- **Description**: {guidance.get('description', 'N/A')}
- **Source Candidates**: {', '.join(guidance.get('source_candidates', ['N/A']))}
- **Transformation Hint**: {guidance.get('transformation', 'N/A')}
- **Default if Unmapped**: {guidance.get('default_if_unmapped', 'NULL')}
"""
        sections.append(section)
    
    return "\n".join(sections)


def build_prompt_for_batch(
    prompt_template: str,
    source_schema: Dict,
    target_tables: List[Dict],
    available_pattern_tables: List[str],
    relationships: Dict,
    source_system: str = "stripe_connect"
) -> str:
    """
    Build the complete prompt for a batch of target tables.
    Table-specific patterns are loaded from mapping_patterns/ folder.
    
    Args:
        prompt_template: The base prompt template
        source_schema: Parsed source schema
        target_tables: List of target table definitions for this batch
        available_pattern_tables: List of tables that have pattern files
        relationships: Parsed relationships YAML with all join definitions
        source_system: Source system name
        
    Returns:
        Complete prompt string ready for AI
    """
    # Build source tables summary
    source_tables = source_schema.get('tables', {})
    source_summary = []
    for table_name, table_def in source_tables.items():
        table_type = table_def.get('type', 'UNKNOWN')
        domain = table_def.get('domain', 'UNKNOWN')
        description = table_def.get('description', 'No description')[:100]
        source_summary.append(f"- **{table_name}** ({table_type}, {domain}): {description}...")
    
    # Build join graph from source schema (basic)
    join_graph = source_schema.get('join_graph', {})
    join_summary = []
    for flow_name, flow_def in join_graph.items():
        if isinstance(flow_def, dict) and 'path' in flow_def:
            for join in flow_def['path']:
                if isinstance(join, dict):
                    join_summary.append(f"- {join.get('from', '?')} → {join.get('to', '?')}: {join.get('join', 'N/A')}")
    
    # Build comprehensive relationships section from relationships.yaml
    relationships_list = relationships.get('relationships', [])
    relationships_section = ""
    if relationships_list:
        rel_lines = ["## COMPREHENSIVE JOIN REFERENCE (Use for all joins)"]
        rel_lines.append("**CRITICAL: Refer to this section when determining joins_required field**\n")
        
        # Group by source table for easier lookup
        by_source = {}
        for rel in relationships_list:
            src = rel.get('source_table', '')
            if src not in by_source:
                by_source[src] = []
            by_source[src].append(rel)
        
        for src_table, rels in sorted(by_source.items()):
            rel_lines.append(f"### {src_table}")
            for rel in rels:
                tgt = rel.get('target_table', '')
                col = rel.get('join_column', '')
                card = rel.get('cardinality', '')
                rel_lines.append(f"  - → **{tgt}** ON {src_table}.{col} = {tgt}.id ({card})")
            rel_lines.append("")
        
        relationships_section = "\n".join(rel_lines)
    
    # Build target tables section
    target_sections = []
    tables_with_specific_patterns = []
    tables_without_patterns = []
    
    for table in target_tables:
        table_name = table['table_name']
        columns = table.get('columns', {})
        grain = table.get('grain', {})
        
        # Load table-specific patterns from mapping_patterns/ folder
        table_specific_patterns = load_table_specific_patterns(table_name)
        
        # Build columns section
        columns_section = build_target_columns_section(columns)
        
        # Determine pattern section based on whether we have table-specific patterns
        if table_specific_patterns:
            tables_with_specific_patterns.append(table_name)
            pattern_section = f"""
### 📋 TABLE-SPECIFIC MAPPING REFERENCE (Use as guide, but VERIFY sources)
{table_specific_patterns}
"""
        else:
            tables_without_patterns.append(table_name)
            # List tables that DO have patterns so AI can learn from them
            pattern_section = f"""
### ⚠️ NO TABLE-SPECIFIC PATTERNS AVAILABLE
Learn from tables that have patterns and apply similar logic.
**Tables with patterns available**: {', '.join(available_pattern_tables) if available_pattern_tables else 'None'}

Use the same transformation approaches for similar column types (dates, amounts, IDs, etc.).
"""
        
        target_sections.append(f"""
## TARGET TABLE: {table_name}
**Type**: {table.get('table_type', 'FACT')}
**Domain**: {table.get('domain', 'payments')}
**Column Count**: {table.get('column_count', 0)}
**Has Specific Patterns**: {'✅ YES' if table_specific_patterns else '❌ NO - Use general patterns and learn from other tables'}

### Grain Definition
{yaml.dump(grain, default_flow_style=False) if grain else 'Not specified'}

### Target Columns
{columns_section}

{pattern_section}
""")
    
    # Log pattern coverage
    if tables_with_specific_patterns:
        logger.info(f"📋 Tables with specific patterns: {tables_with_specific_patterns}")
    if tables_without_patterns:
        logger.info(f"⚠️ Tables without specific patterns (AI will infer): {tables_without_patterns}")
    
    # Fill in the prompt template
    filled_prompt = prompt_template
    
    # Replace placeholders
    # Add relationships section after join_graph
    full_join_info = "\n".join(join_summary) if join_summary else "No basic join graph available"
    if relationships_section:
        full_join_info += f"\n\n{relationships_section}"
    
    replacements = {
        "{source_system_name}": source_system.replace('_', ' ').title(),
        "{source_data_model}": source_schema.get('metadata', {}).get('data_model', 'Unknown'),
        "{source_tables_summary}": "\n".join(source_summary),
        "{join_graph}": full_join_info,
        "{target_table_name}": ", ".join([t['table_name'] for t in target_tables]),
        "{target_table_type}": target_tables[0].get('table_type', 'FACT') if target_tables else 'FACT',
        "{target_domain}": target_tables[0].get('domain', 'payments') if target_tables else 'payments',
        "{grain_definition}": yaml.dump(target_tables[0].get('grain', {}), default_flow_style=False) if target_tables else 'N/A',
        "{target_columns_with_guidance}": "\n\n---\n\n".join(target_sections),
        "{proven_patterns}": "See individual table sections above",
        "{previous_feedback}": "No previous corrections available for this session.",
        "{source_system_limitations}": """- BIN database enrichment not available (card_product_type, card_product_tier)
- Traditional MIDs not exposed
- Interchange qualification levels not available
- Statement-level data not included"""
    }
    
    for placeholder, value in replacements.items():
        filled_prompt = filled_prompt.replace(placeholder, str(value))
    
    return filled_prompt


def parse_mapping_csv(text: str) -> List[dict]:
    """
    Parse the CSV output from AI response.
    
    Args:
        text: AI response text containing CSV
        
    Returns:
        List of mapping dictionaries
    """
    try:
        # Remove markdown code fences if present
        text = re.sub(r'```csv\s*\n?', '', text)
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
            # Try to find any CSV-like content
            for idx, line in enumerate(lines):
                if ',' in line and len(line.split(',')) >= 6:
                    csv_start_idx = idx
                    break
        
        if csv_start_idx == -1:
            return []
        
        # Extract CSV content
        csv_lines = lines[csv_start_idx:]
        
        # Filter out non-CSV lines
        filtered_lines = []
        for line in csv_lines:
            line = line.strip()
            if not line:
                continue
            if line.startswith('===') or line.startswith('---') or line.startswith('#'):
                break
            filtered_lines.append(line)
        
        csv_text = '\n'.join(filtered_lines)
        
        # Parse CSV
        csv_reader = csv.DictReader(io.StringIO(csv_text))
        
        mappings = []
        for row in csv_reader:
            if not any(row.values()):
                continue
            
            processed_row = {}
            for key, value in row.items():
                if key is None:
                    continue
                key = key.strip()
                
                if isinstance(value, str):
                    value = value.strip()
                    if value.upper() == 'NULL' or value == '':
                        processed_row[key] = None
                    else:
                        processed_row[key] = value
                else:
                    processed_row[key] = value
            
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
        return []


def batch_tables(tables: List[Dict], batch_size: int = 5) -> List[List[Dict]]:
    """Batch tables into groups of batch_size."""
    batches = []
    for i in range(0, len(tables), batch_size):
        batches.append(tables[i:i + batch_size])
    return batches


# ============================================================================
# MAIN ENDPOINTS
# ============================================================================

@router.post("/generate")
async def generate_knowledge_mapping(request: KnowledgeMappingRequest):
    """
    Generate field mappings using the knowledge-based AI framework.
    
    Process flow:
    1. Load knowledge files (prompt, patterns, schemas)
    2. Extract target tables
    3. Batch tables (5 per batch)
    4. For each batch:
       - Build prompt with proven patterns
       - Call Claude API
       - Parse CSV response
    5. Aggregate and save results
    """
    try:
        logger.info("=" * 60)
        logger.info("🚀 KNOWLEDGE-BASED MAPPING: Generation Started")
        logger.info(f"   Batch size: {request.batch_size}")
        logger.info(f"   Source system: {request.source_system}")
        logger.info("=" * 60)
        
        print(f"\n{'='*60}")
        print(f"🚀 KNOWLEDGE-BASED MAPPING FRAMEWORK")
        print(f"   Source System: {request.source_system}")
        print(f"   Batch Size: {request.batch_size} tables")
        print(f"{'='*60}\n")
        
        # ========================================
        # STEP 1: LOAD KNOWLEDGE FILES
        # ========================================
        print(f"📚 Loading knowledge files...")
        knowledge = load_knowledge_files()
        
        prompt_template = knowledge['prompt_template']
        source_schema = knowledge['source_schema']
        target_schema = knowledge['target_schema']
        available_pattern_tables = knowledge['available_pattern_tables']
        relationships = knowledge['relationships']
        
        print(f"✅ Loaded all knowledge files")
        print(f"   Prompt template: {len(prompt_template)} chars")
        print(f"   Source schema: {len(knowledge['source_schema_raw'])} chars")
        print(f"   Target schema: {len(knowledge['target_schema_raw'])} chars")
        print(f"   Tables with patterns: {available_pattern_tables}")
        print(f"   Relationships: {len(relationships.get('relationships', []))} join definitions")
        
        # ========================================
        # STEP 2: EXTRACT TARGET TABLES
        # ========================================
        all_target_tables = extract_target_tables(target_schema)
        
        if not all_target_tables:
            raise HTTPException(400, "No tables found in target schema")
        
        # Filter tables if specific ones requested
        if request.target_tables:
            all_target_tables = [t for t in all_target_tables if t['table_name'] in request.target_tables]
            if not all_target_tables:
                raise HTTPException(400, f"None of the requested tables found: {request.target_tables}")
        
        table_names = [t['table_name'] for t in all_target_tables]
        total_columns = sum(t['column_count'] for t in all_target_tables)
        
        print(f"📊 Target tables to process: {len(all_target_tables)}")
        print(f"   Tables: {', '.join(table_names)}")
        print(f"   Total columns: {total_columns}")
        
        # ========================================
        # STEP 3: BATCH TABLES
        # ========================================
        batches = batch_tables(all_target_tables, request.batch_size)
        print(f"📦 Created {len(batches)} batches ({request.batch_size} tables per batch)\n")
        
        # ========================================
        # STEP 4: INITIALIZE ANTHROPIC CLIENT
        # ========================================
        api_key = os.getenv("ANTHROPIC_API_KEY")
        if not api_key:
            raise HTTPException(500, "ANTHROPIC_API_KEY not configured")
        
        client = anthropic.Anthropic(api_key=api_key)
        max_tokens = min(int(os.getenv("CLAUDE_MAX_OUTPUT_TOKENS", "16000")), 32000)
        
        logger.info(f"🤖 Anthropic client initialized (max_tokens={max_tokens})")
        
        # ========================================
        # STEP 5: PROCESS EACH BATCH
        # ========================================
        all_mappings = []
        batch_stats = []
        
        for batch_idx, batch in enumerate(batches, 1):
            batch_table_names = [t['table_name'] for t in batch]
            batch_column_count = sum(t['column_count'] for t in batch)
            
            print(f"⏳ Processing batch {batch_idx}/{len(batches)}: {', '.join(batch_table_names)}")
            print(f"   Columns in batch: {batch_column_count}")
            logger.info(f"Processing batch {batch_idx}/{len(batches)}: {batch_table_names}")
            
            # Build the prompt for this batch
            system_prompt = build_prompt_for_batch(
                prompt_template=prompt_template,
                source_schema=source_schema,
                target_tables=batch,
                available_pattern_tables=available_pattern_tables,
                relationships=relationships,
                source_system=request.source_system
            )
            
            user_message = f"""Generate the complete CSV mapping for the following target tables: {', '.join(batch_table_names)}

CRITICAL REQUIREMENTS:
1. Output ONLY the CSV data - no explanatory text, no preambles, no summaries
2. Start immediately with the CSV header row
3. Do NOT include markdown code fences
4. Every target column must appear exactly once (mapped or unmapped)
5. Use proven patterns EXACTLY where available (confidence = 1.00)
6. For AI-generated mappings, set honest confidence scores (0.01-0.99)
7. Only mark as UNMAPPED (NULL values) if data truly doesn't exist in source

Begin with the header row now:
target_table,target_column,source_table,source_column,transformation_required,joins_required,explanation,confidence_score"""
            
            try:
                # Call Anthropic API with streaming (required for long prompts)
                logger.debug(f"Calling Claude API for batch {batch_idx} with streaming...")
                print(f"   📤 System prompt size: {len(system_prompt)} chars")
                
                ai_output = ""
                input_tokens = 0
                output_tokens = 0
                
                with client.messages.stream(
                    model="claude-sonnet-4-20250514",
                    max_tokens=max_tokens,
                    temperature=0.0,
                    system=system_prompt,
                    messages=[{"role": "user", "content": user_message}]
                ) as stream:
                    for text in stream.text_stream:
                        ai_output += text
                    
                    # Get final message for token usage
                    final_message = stream.get_final_message()
                    input_tokens = final_message.usage.input_tokens
                    output_tokens = final_message.usage.output_tokens
                
                logger.info(f"✅ Batch {batch_idx} response: {len(ai_output)} chars, tokens: in={input_tokens}, out={output_tokens}")
                print(f"   ✅ Response: {output_tokens} output tokens")
                
                # Save debug output
                try:
                    debug_dir = Path(__file__).resolve().parent.parent.parent / "debug"
                    debug_dir.mkdir(exist_ok=True)
                    debug_file = debug_dir / f"knowledge_mapping_batch{batch_idx}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.txt"
                    with open(debug_file, 'w', encoding='utf-8') as f:
                        f.write(f"=== SYSTEM PROMPT ===\n{system_prompt}\n\n")
                        f.write(f"=== USER MESSAGE ===\n{user_message}\n\n")
                        f.write(f"=== AI OUTPUT ===\n{ai_output}")
                    print(f"   💾 Debug saved: {debug_file.name}")
                except Exception as e:
                    logger.warning(f"Could not save debug file: {e}")
                
                # Parse CSV
                batch_mappings = parse_mapping_csv(ai_output)
                
                if batch_mappings:
                    all_mappings.extend(batch_mappings)
                    mapped_tables = set(m.get("target_table") for m in batch_mappings if m.get("target_table"))
                    
                    logger.info(f"   Found {len(batch_mappings)} mappings for tables: {mapped_tables}")
                    print(f"   📝 Found {len(batch_mappings)} mappings")
                    
                    batch_stat = {
                        "batch_number": batch_idx,
                        "tables_in_batch": batch_table_names,
                        "columns_in_batch": batch_column_count,
                        "mappings_found": len(batch_mappings),
                        "tables_mapped": list(mapped_tables),
                        "input_tokens": input_tokens,
                        "output_tokens": output_tokens
                    }
                else:
                    logger.warning(f"   No mappings found for batch {batch_idx}")
                    print(f"   ⚠️  No mappings parsed from response")
                    
                    batch_stat = {
                        "batch_number": batch_idx,
                        "tables_in_batch": batch_table_names,
                        "columns_in_batch": batch_column_count,
                        "mappings_found": 0,
                        "tables_mapped": [],
                        "input_tokens": input_tokens,
                        "output_tokens": output_tokens,
                        "warning": "No mappings parsed from AI response"
                    }
                
                batch_stats.append(batch_stat)
                
            except Exception as e:
                logger.error(f"❌ Error processing batch {batch_idx}: {str(e)}", exc_info=True)
                print(f"   ❌ Error: {str(e)}")
                
                batch_stat = {
                    "batch_number": batch_idx,
                    "tables_in_batch": batch_table_names,
                    "columns_in_batch": batch_column_count,
                    "mappings_found": 0,
                    "tables_mapped": [],
                    "error": str(e)
                }
                batch_stats.append(batch_stat)
                continue
        
        # ========================================
        # STEP 6: AGGREGATE RESULTS
        # ========================================
        total_rows = len(all_mappings)
        # A column is UNMAPPED if source_table is NULL/None (not just confidence_score)
        mapped_columns = [m for m in all_mappings if m.get("source_table") and m.get("source_table") != "NULL"]
        unmapped_columns = [m for m in all_mappings if not m.get("source_table") or m.get("source_table") == "NULL"]
        
        print(f"\n{'='*60}")
        print(f"📊 RESULTS SUMMARY")
        print(f"   Total rows: {total_rows}")
        print(f"   Mapped columns: {len(mapped_columns)}")
        print(f"   Unmapped columns: {len(unmapped_columns)}")
        print(f"{'='*60}\n")
        
        # Group by table
        mappings_by_table = defaultdict(list)
        for mapping in all_mappings:
            table = mapping.get("target_table")
            if table:
                mappings_by_table[table].append(mapping)
        
        # Calculate statistics
        table_stats = {}
        for table, table_mappings in mappings_by_table.items():
            # A column is UNMAPPED if source_table is NULL/None
            mapped_in_table = [m for m in table_mappings if m.get("source_table") and m.get("source_table") != "NULL"]
            unmapped_in_table = [m for m in table_mappings if not m.get("source_table") or m.get("source_table") == "NULL"]
            
            confidences = [m["confidence_score"] for m in mapped_in_table if m.get("confidence_score") is not None]
            avg_conf = sum(confidences) / len(confidences) if confidences else 0
            
            # Count by confidence tier
            high_conf = len([c for c in confidences if c >= 0.80])
            medium_conf = len([c for c in confidences if 0.60 <= c < 0.80])
            low_conf = len([c for c in confidences if c < 0.60])
            
            table_stats[table] = {
                "total_columns": len(table_mappings),
                "mapped_count": len(mapped_in_table),
                "unmapped_count": len(unmapped_in_table),
                "average_confidence": round(avg_conf, 2),
                "high_confidence_count": high_conf,
                "medium_confidence_count": medium_conf,
                "low_confidence_count": low_conf
            }
        
        # Overall statistics (filter out None confidence scores)
        all_confidences = [m["confidence_score"] for m in mapped_columns if m.get("confidence_score") is not None]
        overall_avg_confidence = sum(all_confidences) / len(all_confidences) if all_confidences else 0
        
        # ========================================
        # STEP 7: SAVE FILES (same location as phase35 for UI compatibility)
        # ========================================
        csv_filename = ""
        metadata_filename = ""
        try:
            # Save to same location as phase35 for UI compatibility
            storage_dir = Path(__file__).resolve().parent.parent.parent.parent / "storage" / "field_mappings"
            storage_dir.mkdir(parents=True, exist_ok=True)
            
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            
            # Save CSV with same naming convention as phase35
            csv_filename = f"mappings_all_tables_{timestamp}.csv"
            csv_filepath = storage_dir / csv_filename
            
            with open(csv_filepath, 'w', encoding='utf-8', newline='') as f:
                fieldnames = [
                    "target_table", "target_column", "source_table", "source_column",
                    "transformation_required", "filter_clause", "joins_required", "explanation", "confidence_score"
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
                        "filter_clause": m.get("filter_clause") or "NULL",
                        "joins_required": m.get("joins_required") or "NULL",
                        "explanation": m.get("explanation") or "NULL",
                        "confidence_score": str(m.get("confidence_score")) if m.get("confidence_score") is not None else "NULL"
                    }
                    csv_writer.writerow(row)
            
            logger.info(f"💾 Saved CSV: {csv_filepath}")
            print(f"💾 Saved CSV: {csv_filename}")
            
            # Save metadata in phase35-compatible format
            # This format matches what the DataMappingUI expects
            metadata = {
                "generated_at": datetime.now().isoformat(),
                "framework": "knowledge-based-mapping",
                "source_system": request.source_system,
                # Phase35-compatible fields
                "total_tables": len(all_target_tables),
                "tables_mapped": len([t for t, s in table_stats.items() if s.get("mapped_count", 0) > 0]),
                "tables_not_mapped": len(all_target_tables) - len([t for t, s in table_stats.items() if s.get("mapped_count", 0) > 0]),
                "total_mappings": total_rows,
                "total_mapped_fields": len(mapped_columns),
                "average_confidence": round(overall_avg_confidence, 2),
                "batch_count": len(batches),
                "batch_size": request.batch_size,
                "batch_statistics": batch_stats,
                "table_statistics": table_stats,
                "all_tables": list(mappings_by_table.keys()),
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
            print(f"⚠️  Warning: Could not save files to disk: {e}")
        
        # ========================================
        # STEP 8: RETURN RESPONSE
        # ========================================
        logger.info("✅ Knowledge-based mapping generation completed")
        print(f"\n{'='*60}")
        print(f"✅ KNOWLEDGE-BASED MAPPING COMPLETE")
        print(f"{'='*60}\n")
        
        return {
            "status": "success",
            "framework": "knowledge-based-mapping",
            "source_system": request.source_system,
            "total_tables": len(all_target_tables),
            "total_rows": total_rows,
            "mapped_columns": len(mapped_columns),
            "unmapped_columns": len(unmapped_columns),
            "average_confidence": round(overall_avg_confidence, 2),
            "table_statistics": table_stats,
            "batch_statistics": batch_stats,
            "mappings": all_mappings
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in knowledge-based mapping: {str(e)}", exc_info=True)
        raise HTTPException(500, f"Error generating knowledge-based mappings: {str(e)}")


@router.get("/health")
async def health_check():
    """
    Health check endpoint for knowledge-based mapping service.
    Validates that all knowledge files are present and readable.
    """
    api_key = os.getenv("ANTHROPIC_API_KEY")
    
    # Check knowledge files
    files_status = {}
    files = {
        "prompt_template": KNOWLEDGE_FOLDER / "mapping_prompt_template (1).md",
        "mapping_patterns": KNOWLEDGE_FOLDER / "mapping_patterns_optimized.yaml",
        "source_schema": KNOWLEDGE_FOLDER / "source_schema_enhanced (1).yaml",
        "target_schema": KNOWLEDGE_FOLDER / "target_schema_enhanced_complete.yaml"
    }
    
    all_files_exist = True
    for name, filepath in files.items():
        exists = filepath.exists()
        files_status[name] = {
            "path": str(filepath),
            "exists": exists,
            "size": filepath.stat().st_size if exists else 0
        }
        if not exists:
            all_files_exist = False
    
    return {
        "status": "healthy" if all_files_exist and api_key else "degraded",
        "anthropic_api_configured": bool(api_key),
        "knowledge_folder": str(KNOWLEDGE_FOLDER),
        "knowledge_folder_exists": KNOWLEDGE_FOLDER.exists(),
        "knowledge_files": files_status,
        "all_files_present": all_files_exist,
        "version": "1.0",
        "features": {
            "batched_processing": True,
            "default_batch_size": 5,
            "proven_patterns": True,
            "grain_aware_mappings": True
        }
    }


@router.get("/knowledge-info")
async def get_knowledge_info():
    """
    Get information about the loaded knowledge base.
    Returns statistics about patterns, schemas, and available tables.
    """
    try:
        knowledge = load_knowledge_files()
        
        # Extract statistics
        source_schema = knowledge['source_schema']
        target_schema = knowledge['target_schema']
        available_pattern_tables = knowledge['available_pattern_tables']
        
        # Source tables
        source_tables = list(source_schema.get('tables', {}).keys())
        
        # Target tables and columns
        target_tables = target_schema.get('tables', {})
        target_table_info = {}
        total_target_columns = 0
        for table_name, table_def in target_tables.items():
            col_count = len(table_def.get('columns', {}))
            total_target_columns += col_count
            has_pattern = table_name in available_pattern_tables
            target_table_info[table_name] = {
                "type": table_def.get('type'),
                "domain": table_def.get('domain'),
                "column_count": col_count,
                "has_specific_pattern": has_pattern
            }
        
        return {
            "status": "success",
            "knowledge_base": {
                "source_system": source_schema.get('metadata', {}).get('source_system', 'stripe_connect'),
                "pattern_folder": "mapping_patterns/",
                "tables_with_patterns": len(available_pattern_tables)
            },
            "patterns": {
                "tables_with_specific_patterns": available_pattern_tables,
                "total_pattern_files": len(available_pattern_tables)
            },
            "source_schema": {
                "table_count": len(source_tables),
                "tables": source_tables
            },
            "target_schema": {
                "table_count": len(target_tables),
                "total_columns": total_target_columns,
                "tables": target_table_info
            }
        }
        
    except Exception as e:
        logger.error(f"Error getting knowledge info: {str(e)}")
        raise HTTPException(500, f"Error loading knowledge base: {str(e)}")
