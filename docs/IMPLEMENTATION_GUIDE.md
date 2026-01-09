# Knowledge-Based AI Framework - Implementation Guide

## Overview

This guide explains how to implement the knowledge-based AI framework for Phase 1 (ER Diagram & Schema Analysis) as described in `System_architecture.md`.

---

## What We're Building

### Current Approach (Legacy)
- Single large prompt with embedded domain knowledge
- ~8,000 tokens per API call
- No reusability across sources
- Inconsistent outputs

### New Approach (Knowledge-Based)
- Domain knowledge stored in YAML files
- Context Builder assembles prompts dynamically
- ~4,000 tokens per API call (50% reduction)
- Consistent, validated outputs
- Easy to add new sources

---

## Architecture Components

```
┌─────────────────────────────────────────────────────────────┐
│                    Knowledge Base (YAML)                    │
│  backend/Knowledge/                                         │
│  ├── Shared/                                                │
│  │   └── mapping_rules.yaml                                │
│  └── Stripe/                                                │
│      ├── overview.yaml          (31 tables, descriptions)  │
│      ├── relationships.yaml     (FK relationships)         │
│      └── mapping_patterns.yaml  (proven mappings)          │
└─────────────────────────────────────────────────────────────┘
                         │
                         │ Loaded by
                         ▼
┌─────────────────────────────────────────────────────────────┐
│              Context Builder Service                        │
│  backend/app/services/context_builder.py                   │
│  • load_yaml()                                              │
│  • build_phase1_context()                                   │
│  • validate_knowledge_base()                                │
└─────────────────────────────────────────────────────────────┘
                         │
                         │ Provides context to
                         ▼
┌─────────────────────────────────────────────────────────────┐
│                   AI Service                                │
│  backend/app/services/ai_service.py                         │
│  • generate_er_diagram_with_knowledge() [NEW]               │
│  • generate_er_diagram() [LEGACY - kept for fallback]       │
└─────────────────────────────────────────────────────────────┘
                         │
                         │ Called by
                         ▼
┌─────────────────────────────────────────────────────────────┐
│                   ER Diagram Route                          │
│  backend/app/routes/er_diagram.py                           │
│  POST /api/er-diagram/generate                              │
└─────────────────────────────────────────────────────────────┘
```

---

## Implementation Steps

### ✅ Step 1: Context Builder Service (COMPLETED)

**File:** `backend/app/services/context_builder.py`

**What it does:**
- Loads YAML files from knowledge base
- Validates knowledge base completeness
- Assembles Phase 1 prompt by injecting knowledge into template
- Returns assembled prompt + metadata

**Key methods:**
```python
context_builder = get_context_builder()

# Load a knowledge file
content = context_builder.load_yaml('Stripe', 'overview.yaml')

# Validate knowledge base exists
validation = context_builder.validate_knowledge_base('Stripe')

# Build Phase 1 prompt
prompt, metadata = context_builder.build_phase1_context(
    source_system='Stripe',
    user_ddl=ddl_script
)
```

---

### ✅ Step 2: Enhanced AI Service (COMPLETED)

**File:** `backend/app/services/ai_service.py`

**What changed:**
- Added `generate_er_diagram_with_knowledge()` method
- Integrates with Context Builder
- Falls back to legacy approach if knowledge base missing
- Returns metadata including token usage

**Usage:**
```python
success, mermaid, yaml, metadata, error = ai_service.generate_er_diagram_with_knowledge(
    ddl_script=ddl,
    source_system='Stripe',
    use_knowledge_base=True
)
```

---

### 🔄 Step 3: Update ER Diagram Route (TODO)

**File:** `backend/app/routes/er_diagram.py`

**Changes needed:**

```python
@router.post("/generate", response_model=ERDiagramResponse)
async def generate_er_diagram(request: ERDiagramRequest) -> ERDiagramResponse:
    # Add optional parameter to enable knowledge-based approach
    use_knowledge_base = request.use_knowledge_base if hasattr(request, 'use_knowledge_base') else True
    
    # Use new method
    success, mermaid_diagram, schema_analysis, metadata, error = ai_service.generate_er_diagram_with_knowledge(
        ddl_script=request.ddl_script,
        source_name=request.source_name,
        use_knowledge_base=use_knowledge_base
    )
    
    # ... rest of the code
    
    # Store metadata alongside schema analysis
    metadata_filename = f"metadata_{safe_source_name}_{timestamp}.json"
    metadata_path = os.path.join(storage_dir, metadata_filename)
    with open(metadata_path, 'w') as f:
        json.dump(metadata, f, indent=2)
```

**Update request model:**
```python
# In backend/app/models/er_diagram.py
class ERDiagramRequest(BaseModel):
    ddl_script: str
    source_name: str
    ddl_data: Optional[Dict] = None
    use_knowledge_base: bool = True  # NEW: Enable knowledge-based approach
```

---

### 🔄 Step 4: Update Phase 1 Prompt Template (TODO)

**File:** `docs/knowledge_base.md/phase1.md`

**Current status:** Template exists but needs minor adjustments

**Required changes:**
1. Remove the incomplete example at line 363-366 (blank lines)
2. Add more complete table examples in compact format
3. Strengthen format validation warnings

**Example improvement:**
```markdown
CRITICAL FORMAT REQUIREMENT:
❌ WRONG - Multi-line format will be REJECTED:
columns:
  id:
    type: string
    key: PK

✅ CORRECT - Single-line format REQUIRED:
columns:
  id: {type: string, key: PK, hint: "acct_xxx", desc: "Unique account ID", kb: true}
```

---

### 🔄 Step 5: Test with Stripe Knowledge Base (TODO)

**Test script:**
```python
# backend/test_knowledge_base.py
from app.services.context_builder import get_context_builder
from app.services.ai_service import ai_service

# Test 1: Validate knowledge base
context_builder = get_context_builder()
validation = context_builder.validate_knowledge_base('Stripe')
print(f"Knowledge base valid: {validation['valid']}")
print(f"Files found: {validation['files']}")

# Test 2: Build Phase 1 context
sample_ddl = """
CREATE TABLE connected_accounts (
    id STRING,
    business_type STRING,
    email STRING
);
"""

prompt, metadata = context_builder.build_phase1_context(
    source_system='Stripe',
    user_ddl=sample_ddl
)

print(f"Prompt size: {len(prompt)} chars")
print(f"Knowledge files loaded: {metadata['knowledge_files_loaded']}")

# Test 3: Generate ER diagram with knowledge
success, mermaid, yaml_output, metadata, error = ai_service.generate_er_diagram_with_knowledge(
    ddl_script=sample_ddl,
    source_system='Stripe',
    use_knowledge_base=True
)

print(f"Success: {success}")
print(f"Tokens used: {metadata['tokens']}")
```

---

## Benefits of Knowledge-Based Approach

### 1. **Token Efficiency**
- **Before:** 8,000 tokens per call
- **After:** 4,000 tokens per call (50% reduction)
- **Savings:** With prompt caching, ~83% cost reduction

### 2. **Consistency**
- Same knowledge base = consistent outputs
- Pre-validated relationships
- Standardized descriptions

### 3. **Maintainability**
- Edit focused YAML files instead of 500-line prompts
- Easy to review and update domain knowledge
- Version control friendly

### 4. **Scalability**
- Add new source: Just create new YAML folder
- No need to duplicate entire prompt
- Knowledge reusable across phases

### 5. **Quality**
- Claude validates against known schema
- Flags unknown tables/columns
- Higher confidence mappings

---

## Knowledge Base Structure

### Required Files per Source

```
backend/Knowledge/
└── {SourceName}/
    ├── overview.yaml          # REQUIRED for Phase 1
    ├── relationships.yaml     # REQUIRED for Phase 1
    └── mapping_patterns.yaml  # REQUIRED for Phase 2 (future)
```

### overview.yaml Format
```yaml
metadata:
  source: Stripe
  version: "2024-01"
  tables: 31
  
tables:
  connected_accounts:
    type: PRIMARY_ENTITY
    domain: accounts
    description: "Top-level Stripe connected account entities..."
    pk: id
    grain: "One row per connected account"
    columns:
      - name: id
        type: STRING
        description: "Unique account identifier in format acct_xxx"
        hint: "acct_xxx"
        nullable: false
      # ... more columns
```

### relationships.yaml Format
```yaml
relationships:
  - from_table: connected_account_charges
    from_column: connected_account_id
    to_table: connected_accounts
    to_column: id
    cardinality: "N:1"
    relationship_type: "belongs_to"
    description: "Each charge belongs to one connected account"
```

---

## Migration Path

### Phase 1: Parallel Running (Current)
- Keep legacy `generate_er_diagram()` method
- Add new `generate_er_diagram_with_knowledge()` method
- Default to knowledge-based, fallback to legacy
- Compare outputs for validation

### Phase 2: Knowledge-Base Default
- Make knowledge-based approach the default
- Keep legacy as fallback only
- Add UI toggle for testing

### Phase 3: Full Migration
- Remove legacy method
- Require knowledge base for all sources
- Add validation checks

---

## Next Steps

1. **Update ER Diagram Route** (Step 3)
   - Modify `backend/app/routes/er_diagram.py`
   - Add `use_knowledge_base` parameter
   - Store metadata alongside schema analysis

2. **Refine Phase 1 Prompt** (Step 4)
   - Fix incomplete examples in `phase1.md`
   - Add stronger format validation
   - Test with Claude

3. **Test End-to-End** (Step 5)
   - Run test script with Stripe
   - Compare legacy vs knowledge-based outputs
   - Validate token usage reduction

4. **Update Frontend** (Future)
   - Add knowledge base selector in UI
   - Show validation status
   - Display token usage metrics

5. **Add More Sources** (Future)
   - Create Square knowledge base
   - Create PayPal knowledge base
   - Validate each with test data

---

## Troubleshooting

### Issue: Knowledge base not found
**Solution:** Check that YAML files exist in `backend/Knowledge/{SourceName}/`

### Issue: Prompt template not found
**Solution:** Ensure `docs/knowledge_base.md/phase1.md` exists

### Issue: Claude not following compact format
**Solution:** 
1. Increase `CLAUDE_MAX_OUTPUT_TOKENS` to 50000
2. Strengthen format warnings in prompt
3. Add post-processing to convert multi-line to compact

### Issue: Token usage not reduced
**Solution:** Enable prompt caching in Anthropic API settings

---

## Success Metrics

Track these metrics to validate the implementation:

- ✅ Token usage reduced by 50%+
- ✅ API cost reduced by 80%+ (with caching)
- ✅ Output consistency improved (same KB = same output)
- ✅ Time to add new source reduced from days to hours
- ✅ Knowledge base validation catches errors before API call

---

## Questions?

Contact the development team or refer to:
- `docs/knowledge_base.md/System_architecture.md` - Full architecture
- `docs/knowledge_base.md/phase1.md` - Phase 1 prompt template
- `backend/Knowledge/Stripe/` - Example knowledge base
