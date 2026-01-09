# =============================================================================
# ARIS DATA INTEGRATION PLATFORM - AI SERVICE ARCHITECTURE
# =============================================================================
#
# Two-Phase AI Approach with Knowledge Base
#
# =============================================================================

"""
================================================================================
SYSTEM OVERVIEW
================================================================================

┌─────────────────────────────────────────────────────────────────────────────┐
│                         KNOWLEDGE BASE (YAML Files)                         │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  /knowledge/                                                                │
│  ├── _shared/                                                               │
│  │   └── mapping-rules.yaml          ← Global rules for all sources        │
│  │                                                                          │
│  ├── stripe/                                                                │
│  │   ├── overview.yaml               ← 31 tables with descriptions         │
│  │   ├── relationships.yaml          ← Table relationships & cardinality   │
│  │   └── mapping-patterns.yaml       ← Proven field mappings               │
│  │                                                                          │
│  ├── square/                         ← Future                               │
│  │   ├── overview.yaml                                                      │
│  │   ├── relationships.yaml                                                 │
│  │   └── mapping-patterns.yaml                                              │
│  │                                                                          │
│  └── paypal/                         ← Future                               │
│      └── ...                                                                │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ Loaded by
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         CONTEXT BUILDER SERVICE                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  Functions:                                                                 │
│  • load_yaml(source, filename)      - Load knowledge file                  │
│  • build_phase1_context(...)        - Assemble Phase 1 prompt              │
│  • build_phase2_context(...)        - Assemble Phase 2 prompt              │
│  • load_feedback_for_context(...)   - Load corrections from DB             │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ Provides context to
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              AI SERVICE                                     │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌───────────────────────────────────────────────────────────────────────┐ │
│  │ PHASE 1: SCHEMA VALIDATION & ENRICHMENT                               │ │
│  ├───────────────────────────────────────────────────────────────────────┤ │
│  │                                                                       │ │
│  │  Input:                         Output:                               │ │
│  │  • User DDL                     • validated_tables.yaml              │ │
│  │  • overview.yaml                • validated_relationships.yaml       │ │
│  │  • relationships.yaml           • Mermaid ER Diagram                 │ │
│  │                                                                       │ │
│  │  Purpose:                                                             │ │
│  │  • Match DDL tables to knowledge base                                │ │
│  │  • Enrich with descriptions, hints                                   │ │
│  │  • Validate relationships                                            │ │
│  │  • Flag unknown tables/columns                                       │ │
│  │                                                                       │ │
│  └───────────────────────────────────────────────────────────────────────┘ │
│                                    │                                       │
│                                    │ Phase 1 output feeds into             │
│                                    ▼                                       │
│  ┌───────────────────────────────────────────────────────────────────────┐ │
│  │ PHASE 2: FIELD MAPPING                                                │ │
│  ├───────────────────────────────────────────────────────────────────────┤ │
│  │                                                                       │ │
│  │  Input:                         Output:                               │ │
│  │  • validated_tables.yaml        • field_mappings.yaml                │ │
│  │  • validated_relationships.yaml   (for specific target table)        │ │
│  │  • mapping-patterns.yaml                                              │ │
│  │  • mapping-rules.yaml                                                 │ │
│  │  • Target table schema                                                │ │
│  │  • Previous feedback                                                  │ │
│  │                                                                       │ │
│  │  Purpose:                                                             │ │
│  │  • Apply proven patterns (confidence 1.00)                           │ │
│  │  • Generate AI mappings (confidence < 1.00)                          │ │
│  │  • Mark unmappable columns                                           │ │
│  │                                                                       │ │
│  └───────────────────────────────────────────────────────────────────────┘ │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ Stored in
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              DATABASE                                       │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  mapping_projects         ← Project container                              │
│  table_mappings           ← Source → Target table                          │
│  field_mappings           ← ALL column mappings (pattern + AI)             │
│  mapping_feedback         ← Corrections for AI learning                    │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘


================================================================================
DATA FLOW - COMPLETE EXAMPLE
================================================================================

USER ACTION: "Map Stripe to daily_payment_aggregates"

┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 1: User uploads Stripe DDL                                            │
└─────────────────────────────────────────────────────────────────────────────┘
        │
        │  CREATE TABLE connected_account_charges (id STRING, ...)
        │  CREATE TABLE connected_account_refunds (id STRING, ...)
        │
        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 2: Context Builder assembles Phase 1 prompt                           │
└─────────────────────────────────────────────────────────────────────────────┘
        │
        │  context_builder.build_phase1_context(
        │      source_system='stripe',
        │      user_ddl=ddl
        │  )
        │
        │  Loads: overview.yaml + relationships.yaml
        │  Injects: Into prompt template
        │
        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 3: AI generates Phase 1 output                                        │
└─────────────────────────────────────────────────────────────────────────────┘
        │
        │  Output:
        │  • validated_tables.yaml (tables enriched with KB descriptions)
        │  • validated_relationships.yaml (confirmed relationships)
        │  • Mermaid ER diagram
        │
        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 4: User selects target table (daily_payment_aggregates)               │
└─────────────────────────────────────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 5: Context Builder assembles Phase 2 prompt                           │
└─────────────────────────────────────────────────────────────────────────────┘
        │
        │  context_builder.build_phase2_context(
        │      source_system='stripe',
        │      validated_tables=phase1_tables,
        │      validated_relationships=phase1_rels,
        │      target_table='daily_payment_aggregates',
        │      target_schema=aris_schema,
        │      previous_feedback=feedback_from_db
        │  )
        │
        │  Loads: mapping-rules.yaml + mapping-patterns.yaml + feedback
        │
        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 6: AI generates field mappings                                        │
└─────────────────────────────────────────────────────────────────────────────┘
        │
        │  Output:
        │  • 15 pattern-based mappings (confidence: 1.00, status: approved)
        │  • 33 AI-generated mappings (confidence: 0.70-0.95, status: draft)
        │  • 2 unmapped columns (confidence: 0.00, status: unmapped)
        │
        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 7: Store in database                                                  │
└─────────────────────────────────────────────────────────────────────────────┘
        │
        │  mapping_service.store_ai_mappings(ai_response, project_id)
        │
        │  • Pattern mappings → status: 'approved', generated_by: 'pattern'
        │  • AI mappings → status: 'draft', generated_by: 'ai'
        │
        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 8: Human reviews AI mappings in UI                                    │
└─────────────────────────────────────────────────────────────────────────────┘
        │
        │  For each draft mapping:
        │  • Approve → status: 'approved'
        │  • Modify → status: 'approved', human_override: true
        │  • Reject → status: 'rejected'
        │
        │  Corrections stored in mapping_feedback table
        │
        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ STEP 9: Export to DBT models                                               │
└─────────────────────────────────────────────────────────────────────────────┘
        │
        │  dbt_service.generate_model(table_mapping_id)
        │
        │  Output: SQL transformation model
        │


================================================================================
PROMPT SIZE COMPARISON
================================================================================

CURRENT (Single large prompt):
┌───────────────────────────────────────────────────────────────┐
│ Full prompt: ~8,000 tokens                                   │
│ • Domain knowledge: ~4,000 tokens (embedded)                 │
│ • Instructions: ~2,000 tokens                                │
│ • Examples: ~2,000 tokens                                    │
│                                                              │
│ Every call: 8,000 tokens × $0.003 = $0.024                  │
└───────────────────────────────────────────────────────────────┘

NEW (Knowledge-based, Phase 1):
┌───────────────────────────────────────────────────────────────┐
│ Phase 1 prompt: ~4,000 tokens                                │
│ • overview.yaml (selective): ~1,500 tokens                   │
│ • relationships.yaml: ~500 tokens                            │
│ • Instructions: ~1,000 tokens                                │
│ • User DDL: ~1,000 tokens                                    │
│                                                              │
│ With caching: ~$0.004 per call (83% savings!)               │
└───────────────────────────────────────────────────────────────┘

NEW (Knowledge-based, Phase 2):
┌───────────────────────────────────────────────────────────────┐
│ Phase 2 prompt: ~5,000 tokens                                │
│ • Phase 1 output: ~1,500 tokens                              │
│ • mapping-patterns.yaml: ~1,500 tokens                       │
│ • mapping-rules.yaml: ~500 tokens                            │
│ • Target schema: ~500 tokens                                 │
│ • Instructions: ~1,000 tokens                                │
│                                                              │
│ With caching: ~$0.005 per call                              │
└───────────────────────────────────────────────────────────────┘


================================================================================
FILE STRUCTURE
================================================================================

/knowledge/
├── _shared/
│   └── mapping-rules.yaml              # Global transformation rules
│
└── stripe/
    ├── overview.yaml                   # 31 tables, descriptions, hints
    ├── relationships.yaml              # Table relationships, cardinality
    └── mapping-patterns.yaml           # Proven field mappings

/prompts/
├── phase1_schema_validation.md         # Phase 1 prompt template
└── phase2_field_mapping.md             # Phase 2 prompt template

/services/
├── context_builder.py                  # Assembles prompts from knowledge
├── ai_service.py                       # Calls AI API
├── mapping_service.py                  # Stores/retrieves mappings
└── feedback_service.py                 # Manages AI corrections

/db/migrations/
├── V001__create_mapping_projects.sql
├── V002__create_table_mappings.sql
├── V003__create_field_mappings.sql
└── V004__create_mapping_feedback.sql


================================================================================
KEY DIFFERENCES FROM CURRENT APPROACH
================================================================================

| Aspect                | Current                  | New (Knowledge-Based)        |
|-----------------------|--------------------------|------------------------------|
| Domain knowledge      | Embedded in prompt       | Loaded from YAML files       |
| Relationship detection| AI guesses every time    | Validated against known list |
| Column descriptions   | AI generates fresh       | Pre-written, consistent      |
| Proven patterns       | None                     | Applied automatically        |
| Feedback loop         | None                     | Corrections improve AI       |
| Maintenance           | Edit 500-line prompt     | Edit focused YAML files      |
| New sources           | Duplicate entire prompt  | Add new YAML folder          |
| Token efficiency      | Full prompt every time   | Selective loading + caching  |
| Output consistency    | Varies per call          | Consistent (same knowledge)  |
| Human validation      | All mappings             | Only AI-generated (not patterns) |

"""