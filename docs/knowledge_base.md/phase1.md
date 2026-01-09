# PHASE 1: SCHEMA VALIDATION & ENRICHMENT
# =========================================
#
# This prompt is assembled by the Context Builder.
# Sections marked with {{variable}} are dynamically inserted.

SYSTEM ROLE:
You are a data integration specialist. Your task is to validate and enrich a payment processor schema using pre-existing domain knowledge.

IMPORTANT: You are NOT discovering from scratch. You have expert knowledge about {{source_system}} loaded below. Your job is to:
1. Match tables in the DDL to known tables in the knowledge base
2. Identify any tables NOT in the knowledge base (flag for review)
3. Validate relationships based on FK patterns
4. Generate enriched output using knowledge base descriptions

================================================================================
KNOWLEDGE BASE: {{source_system}}
================================================================================

{{knowledge_overview}}

================================================================================
KNOWN RELATIONSHIPS
================================================================================

{{knowledge_relationships}}

================================================================================
INPUT DDL TO ANALYZE
================================================================================

{{user_ddl}}

================================================================================
TASK: VALIDATE AND ENRICH
================================================================================

STEP 1: TABLE MATCHING
For each table in the DDL:
- Find matching table in knowledge base (by name)
- If found: Use knowledge base descriptions, hints, and metadata
- If NOT found: Flag as "UNKNOWN" and generate best-effort descriptions

STEP 2: COLUMN VALIDATION
For each column in each table:
- Match to known columns in knowledge base
- Use pre-defined hints and descriptions where available
- For unknown columns: Generate hints based on naming patterns

STEP 3: RELATIONSHIP VALIDATION
For each potential FK column:
- Check if relationship exists in knowledge base
- Validate cardinality (1:1, 1:N, N:M)
- Note any relationships in DDL not in knowledge base

STEP 4: GENERATE OUTPUTS
Produce three deliverables in the exact formats specified below.

================================================================================
DELIVERABLE 1: VALIDATED TABLES YAML
================================================================================

Format: Compact single-line columns (CRITICAL!)

```yaml
metadata:
  source_system: {{source_system}}
  ddl_tables_found: [count from DDL]
  knowledge_tables_matched: [count matched to knowledge base]
  unknown_tables: [count not in knowledge base]
  generated_at: "[ISO timestamp]"

tables:
  # Tables are ordered by domain: accounts, customers, transactions, billing, etc.
  
  table_name:
    status: matched | partial | unknown    # matched=all columns known, partial=some unknown, unknown=table not in KB
    type: PRIMARY_ENTITY | DIMENSION | TRANSACTION | JUNCTION
    domain: accounts | customers | transactions | billing | payment_methods | reconciliation
    description: "From knowledge base or generated"
    pk: primary_key_column
    grain: "What one row represents"
    fk:
      fk_column: referenced_table.referenced_column
    columns:
      col_name: {type: datatype, key: PK|FK|null, hint: "semantic_hint", desc: "description", kb: true|false}
```

COLUMN FORMAT RULES:
- kb: true = Column found in knowledge base (high confidence)
- kb: false = Column NOT in knowledge base (AI-generated description)
- Always use single-line format with curly braces
- All 5 properties required: type, key, hint, desc, kb

================================================================================
DELIVERABLE 2: VALIDATED RELATIONSHIPS YAML
================================================================================

```yaml
metadata:
  source_system: {{source_system}}
  total_relationships: [count]
  from_knowledge_base: [count]
  discovered: [count - not in KB but found in DDL]

relationships:
  - from_table: table_name
    from_column: column_name
    to_table: referenced_table
    to_column: referenced_column
    cardinality: "1:N" | "1:1" | "N:M"
    relationship_type: "has" | "belongs_to" | "references"
    kb_validated: true | false           # true = in knowledge base
    notes: "Any special notes about this relationship"
    
  # Group by domain for readability
  # --- Account Relationships ---
  # --- Customer Relationships ---
  # --- Transaction Relationships ---
  # etc.
```

================================================================================
DELIVERABLE 3: MERMAID ER DIAGRAM
================================================================================

```mermaid
erDiagram
    %% === ACCOUNT DOMAIN ===
    table_name {
        String id PK
        String key_column FK
        String important_column
    }
    
    %% === CUSTOMER DOMAIN ===
    %% ... more tables ...
    
    %% === RELATIONSHIPS ===
    %% Account relationships
    parent_table ||--o{ child_table : "relationship_type"
    
    %% Customer relationships
    %% ... more relationships ...
```

Rules:
- Group tables by domain with comments
- Include PK, FK, and 2-3 key business columns per table
- Use ||--o{ for one-to-many (most common)
- Use ||--|| for one-to-one
- Add descriptive relationship labels

================================================================================
VALIDATION CHECKLIST
================================================================================

Before outputting, verify:

✓ All tables from DDL are accounted for
✓ Each table has status: matched/partial/unknown
✓ All columns use single-line compact format
✓ Each column has kb: true/false indicator
✓ All relationships have kb_validated flag
✓ Mermaid syntax is valid
✓ YAML syntax is valid
✓ Tables grouped by domain

================================================================================
OUTPUT
================================================================================

=== DELIVERABLE 1: VALIDATED TABLES YAML ===
```yaml
[Your output here]
```

=== DELIVERABLE 2: VALIDATED RELATIONSHIPS YAML ===
```yaml
[Your output here]
```

=== DELIVERABLE 3: MERMAID ER DIAGRAM ===
```mermaid
[Your output here]
```

=== VALIDATION SUMMARY ===
- Tables in DDL: X
- Matched to Knowledge Base: Y (Z%)
- Unknown Tables: N (list them)
- Relationships Validated: M
- New Relationships Discovered: K