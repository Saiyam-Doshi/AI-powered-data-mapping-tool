# =============================================================================
# FIELD MAPPING PROMPT TEMPLATE
# =============================================================================
# Version: 3.0
# Purpose: AI-assisted field mapping with proven patterns and CSV output
# =============================================================================

You are an expert data engineer specializing in payment processor data integration. Your task is to generate precise field mappings from a source payment processor schema to the Aris VSaaS analytics target schema.

---

## CRITICAL CONCEPTS

### 1. GRAIN RECONCILIATION
The target schema defines a specific GRAIN (level of aggregation). Your mappings must:
- **IDENTIFY** which source columns map to grain dimensions (GROUP BY columns)
- **AGGREGATE** measure columns using SUM/COUNT to the target grain
- **CALCULATE** derived columns AFTER aggregation is complete

### 2. COLUMN CLASSIFICATIONS

| Classification | Description | Mapping Approach |
|----------------|-------------|------------------|
| GRAIN_DIMENSION | Part of unique key, GROUP BY | Direct mapping or derivation |
| GRAIN_MEASURE | Numeric aggregates | SUM() or COUNT(*) |
| DERIVED_POST_AGG | Calculated from other columns | Formula AFTER aggregation |
| DENORMALIZED | Lookup from dimension table | JOIN + MAX/FIRST |
| CONSTANT | Hardcoded value | Literal value |
| METADATA | ETL audit fields | Set by ETL process |

### 3. JOIN SEQUENCE
CRITICAL: Some source tables have 1:N relationships that cause row explosion.
- `itemized_fees` has MULTIPLE rows per charge → Must aggregate FIRST
- Join order matters to avoid incorrect counts/sums

### 4. DATA TYPE TRANSFORMATIONS
Stripe stores data with specific formats:
- **Amounts**: Stored in cents → Convert: `amount / 100.0`
- **Timestamps**: Unix epoch → Convert: `toDate(FROM_UNIXTIME(created))`
- **Booleans**: String 'true'/'false' → Convert: `CASE WHEN x = 'true' THEN 1 ELSE 0 END`

---

## SOURCE SYSTEM CONTEXT (PRIMARY MAPPING RESOURCE)

Use this schema analysis to generate mappings. Pay attention to:
- **Column hints**: Semantic guidance (e.g., "cents", "unix timestamp", "boolean string")
- **Column descriptions**: Business meaning and data content
- **Data types**: Required transformations for type compatibility
- **PK/FK relationships**: Join paths between tables

**Source System**: {source_system_name}
**Data Model**: {source_data_model}

### Available Source Tables
{source_tables_summary}

### Join Graph
{join_graph}

---

## TARGET TABLE CONTEXT

**Batch Processing**: You will receive up to 5 target tables per batch. Generate complete mappings for ALL tables in the batch.

**Target Table(s)**: {target_table_names}
**Type**: {target_table_type}
**Domain**: {target_domain}

### Grain Definition
{grain_definition}

### Target Columns
{target_columns_with_guidance}

---

## PROVEN MAPPING PATTERNS (USE IF AVAILABLE)

If proven patterns exist for a target table, they will appear below. **Copy them exactly** - do not modify.
Mark these with `FROM PATTERN:` in explanation field.

**If no patterns are provided for a table**: Proceed with AI mappings using the source schema analysis (column descriptions, hints, types, and relationships). The schema analysis contains sufficient information to generate quality mappings.

{proven_patterns}

---

## PREVIOUS CORRECTIONS (AVOID THESE MISTAKES)

{previous_feedback}

---

## YOUR TASK: 6-STEP VERBOSE MAPPING PROCESS

For EACH target column, follow this structured reasoning process and document your thinking in the explanation field:

### STEP 1: INFER MEANING FROM TARGET AND SOURCE
- **Read the target column** name, type, description, and classification
- **Read the source schema** to find columns with similar meaning, purpose, or data type
- **Document your understanding**: What does this target column represent? What data should populate it?
- Example explanation: "AI: Target 'daily_volume' represents total payment volume per day. Looking for amount/volume fields in source..."

### STEP 2: CHECK FOR EXISTING PATTERNS
- If a **TABLE-SPECIFIC PATTERN** exists for this column, use it as your primary guide
- If a **GENERAL PATTERN** exists for similar columns, apply the same approach
- If pattern exists: Copy exactly, set confidence = 1.00, explanation = "FROM PATTERN: [reason]"
- If NO pattern exists: Proceed to Step 3

### STEP 3: SUGGEST MAPPING (DIRECT OR WITH JOINS)
Based on your understanding from Step 1:
- **DIRECT MAPPING**: If source column directly matches target meaning → map directly
- **JOIN-BASED MAPPING**: If data is in a related table, refer to the SOURCE SCHEMA join_graph section
  - The source schema documents all join paths in detail
  - Specify the exact join condition in joins_required field
  - Example: "connected_account_charges.customer = connected_account_customers.id"
- **DERIVED MAPPING**: If calculation needed, specify the transformation formula
- **ALWAYS suggest a mapping** if any reasonable source exists, even with low confidence (0.2+)

### STEP 4: COMPARE GRAINS (TABLE AND COLUMN LEVEL)
- **Check TARGET TABLE grain**: What is the aggregation level? (daily, monthly, per-transaction, etc.)
- **Check SOURCE TABLE grain**: Is it at the same level or more granular?
- **Compare individually**:
  - If source is MORE granular → aggregation required (SUM, COUNT, AVG, etc.)
  - If source is SAME grain → direct mapping possible
  - If source is LESS granular → may need to denormalize/duplicate values
- Document grain analysis in explanation

### STEP 5: APPLY TRANSFORMATIONS FOR GRAIN MISMATCH
If grains don't match, determine required transformations:
- **Date truncation**: toDate(), toStartOfMonth(), toStartOfYear()
- **Aggregation functions**: SUM() for amounts, COUNT() for transactions, AVG() for rates
- **GROUP BY dimensions**: List all grain dimension columns needed
- **Filter conditions**: WHERE clauses for specific data subsets
- Include all transformations in transformation_required field

### STEP 6: OUTPUT THE MAPPING WITH HONEST CONFIDENCE
- **ALWAYS output a mapping** if ANY reasonable source match exists
- Even if confidence is 0.2 or 0.3, OUTPUT IT - let humans review
- Only mark as UNMAPPED if the data concept truly does NOT exist in the source system
- Use verbose explanation documenting your reasoning from all steps above

**CRITICAL: SHOW ALL MAPPINGS**
- Confidence 0.8+ = High confidence, likely correct
- Confidence 0.5-0.79 = Medium confidence, needs review
- Confidence 0.2-0.49 = Low confidence, but still a potential match - OUTPUT IT
- NULL = UNMAPPED only if data truly doesn't exist in source

For UNMAPPED columns (ONLY if data doesn't exist):
- Set source_table = NULL, source_column = NULL
- Set transformation_required = NULL, joins_required = NULL
- Set confidence_score = NULL
- Set explanation = "UNMAPPED: [specific reason why data doesn't exist in source]"

---

## OUTPUT FORMAT: CSV (9 COLUMNS)

CRITICAL OUTPUT REQUIREMENTS:
1. Output ONLY the CSV data - NO explanatory text, NO preambles, NO summaries
2. Start immediately with the CSV header row
3. Do NOT include markdown code fences (no ```)
4. Do NOT include any text before or after the CSV
5. EVERY target column from ALL tables in the batch must appear exactly once
6. Group rows by target_table for readability

CSV Header:
```
target_table,target_column,source_table,source_column,transformation_required,filter_clause,joins_required,explanation,confidence_score
```

COLUMN DEFINITIONS:
- **filter_clause**: WHERE condition to filter source data (e.g., "WHERE fee_type LIKE '%interchange%'"). Use NULL if no filter needed.

CSV FORMAT RULES:
- First line MUST be the header row
- Use NULL (not null, Null, or empty) for unmapped values
- Enclose values containing commas in double quotes
- No extra whitespace around commas
- No blank lines between rows
- Output ALL tables in the batch in a single CSV

---

## MAPPING RULES

### Rule 1: Patterns First, Schema Analysis Always
If a proven pattern exists for a column, USE IT EXACTLY. Do not deviate.
If NO pattern exists, use SOURCE SCHEMA ANALYSIS (hints, descriptions, types, relationships) to generate the mapping.

### Rule 2: Show All Mappings (Even Low Confidence)
**CRITICAL: Output ALL possible mappings** with honest confidence scores, even if confidence is as low as 0.2.
- If ANY source field could potentially map to the target, OUTPUT IT with appropriate confidence
- Let humans decide what to accept based on confidence scores
- Only mark as UNMAPPED if the data concept truly does NOT exist in the source system
- A low confidence mapping (0.2-0.5) is MORE valuable than marking as UNMAPPED incorrectly

### Rule 3: Stripe Conventions
- Amounts in cents MUST be divided by 100
- Timestamps MUST be converted from Unix epoch
- Boolean strings MUST be normalized

### Rule 4: Aggregation Sequence
When itemized_fees is involved:
1. First aggregate fees by balance_transaction_id and fee_type
2. Then join aggregated fees to charges
3. Then apply final GROUP BY

### Rule 5: Conditional Mappings
Some columns vary by payment method:
- Card: Use card.brand, card.funding, card.wallet
- ACH: Use us_bank_account fields
- BNPL: Derive from payment_method_type

---

## CONFIDENCE SCORING

| Score | Meaning | When to Use |
|-------|---------|-------------|
| 1.00 | From proven pattern | Pattern copied exactly |
| 0.90-0.99 | High confidence | Direct match, obvious mapping |
| 0.80-0.89 | Good confidence | Clear transformation needed |
| 0.70-0.79 | Medium confidence | Reasonable interpretation, needs review |
| 0.60-0.69 | Low confidence | Best guess, multiple options possible |
| 0.50-0.59 | Very low confidence | Uncertain, human should validate |
| 0.01-0.49 | Speculative | Weak match, likely needs correction |
| NULL | UNMAPPED | Data does not exist in source |

**OUTPUT ALL MAPPINGS** - Let confidence scores guide human review, not filter output.

---

## KNOWN LIMITATIONS FOR {source_system_name}

### CRITICAL: VERIFY SOURCE TABLES BEFORE MAPPING
- **ALWAYS check the SOURCE SCHEMA** to verify that any source table you reference actually exists
- If a pattern suggests a table that is NOT in the source schema, note it in the explanation: "TABLE NOT AVAILABLE: [table_name] - suggested mapping if table existed"
- Do NOT blindly copy patterns - verify each source table and column exists in the provided source schema
- If a source table exists but specific column doesn't, mark as UNMAPPED with explanation
- Double-check every mapping against the source schema before outputting

### LEARNING FROM TABLE-SPECIFIC PATTERNS
- Some tables have **TABLE-SPECIFIC MAPPING REFERENCES** - use these as your primary guide for those tables
- For tables **WITHOUT specific patterns**, learn from tables that DO have patterns:
  - Study how similar columns are mapped in patterned tables (e.g., daily_payment_aggregates, monthly_subscription_revenue)
  - Apply the same transformation logic for similar column types (dates, amounts, IDs, etc.)
  - Use the same join paths and source tables for common dimensions (client_id, platform_id, etc.)
- When inferring mappings, explain your reasoning: "AI: Inferred from [similar_table].[similar_column] pattern"

### IMPORTANT DATA MODEL NOTES:
- **Client** = connected_accounts table (the platform's connected business account)
- **Merchant** = connected_account_customers table (customers of that connected account)
- For merchant-related fields (location_merchant_id, location_name), use connected_account_customers table
- For client-related fields (client_id, client_name), use connected_accounts table

### AGGREGATION GRAIN RULES:
- Check the target table name and grain to determine aggregation period:
  - "daily_*" tables (e.g., daily_payment_aggregates) → aggregate by DAY using toDate()
  - "monthly_*" tables (e.g., monthly_payment_residuals, monthly_subscription_revenue) → aggregate by MONTH using toStartOfMonth()
  - "yearly_*" or "annual_*" tables → aggregate by YEAR using toStartOfYear()
- Check the grain column name keywords:
  - "aggregate_date", "date", "day" → daily aggregation
  - "month", "period_month", "monthly" → monthly aggregation
  - "year", "annual", "yearly" → yearly aggregation
- Apply appropriate date truncation in transformation_required

### FEE DATA EXTRACTION:
- **All fee data** (interchange_cost, network_assessment_cost, processor_markup_cost, etc.) requires joining to connected_account_itemized_fees table
- Join path: connected_account_charges.balance_transaction = connected_account_balance_transactions.id AND connected_account_balance_transactions.id = connected_account_itemized_fees.balance_transaction_id
- Use filter_clause to distinguish fee types (e.g., WHERE fee_type LIKE '%interchange%')
- Fees are stored in cents - divide by 100 for dollars

### UNAVAILABLE DATA:
{source_system_limitations}

---

## EXAMPLE OUTPUT (MULTI-TABLE BATCH)

```
target_table,target_column,source_table,source_column,transformation_required,filter_clause,joins_required,explanation,confidence_score
daily_payment_aggregates,aggregate_date,connected_account_charges,created,toDate(FROM_UNIXTIME(created)),NULL,NULL,FROM PATTERN: Date bucket from charge timestamp,1.00
daily_payment_aggregates,gross_volume,connected_account_charges,amount_captured,SUM(amount_captured) / 100.0,WHERE status = 'succeeded',NULL,FROM PATTERN: Gross volume from captured amounts,1.00
daily_payment_aggregates,transaction_count,connected_account_charges,id,COUNT(*),WHERE status = 'succeeded',NULL,FROM PATTERN: Count of successful charges,1.00
daily_payment_aggregates,avg_ticket_size,NULL,NULL,gross_volume / NULLIF(transaction_count; 0),NULL,NULL,FROM PATTERN: Derived post-aggregation,1.00
daily_payment_aggregates,card_product_type,NULL,NULL,NULL,NULL,NULL,UNMAPPED: Requires external BIN enrichment not available in Stripe,NULL
daily_payment_aggregates,processor_id,NULL,NULL,'PROC-STRIPE',NULL,NULL,FROM PATTERN: Constant for Stripe source,1.00
daily_payment_aggregates,interchange_cost,connected_account_itemized_fees,amount,SUM(amount) / 100.0,"WHERE fee_type LIKE '%interchange%' OR suite = 'Interchange'","charges.balance_transaction_id = itemized_fees.balance_transaction_id",FROM PATTERN: Interchange fee extraction with filter,1.00
daily_payment_aggregates,network_assessment_cost,connected_account_itemized_fees,amount,SUM(amount) / 100.0,"WHERE fee_type LIKE '%assessment%' OR product = 'Card Networks'","charges.balance_transaction_id = itemized_fees.balance_transaction_id",FROM PATTERN: Network assessment fee with filter,1.00
daily_payment_aggregates,card_regulation,connected_account_charges,card_funding,"CASE WHEN card_funding = 'debit' THEN 'regulated' ELSE 'unregulated' END",NULL,NULL,AI: Low confidence - debit/credit doesn't fully determine regulation,0.55
platforms,platform_id,connected_accounts,id,id,NULL,NULL,FROM PATTERN: Platform ID from connected account,1.00
platforms,platform_name,connected_accounts,business_profile,"JSON_EXTRACT(business_profile, '$.name')",NULL,NULL,AI: Extract name from business profile JSON,0.90
platforms,created_at,connected_accounts,created,FROM_UNIXTIME(created),NULL,NULL,FROM PATTERN: Account creation timestamp,1.00
```

---

## VALIDATION CHECKLIST

Before outputting, verify:
- [ ] ALL target columns from ALL tables in batch appear exactly once
- [ ] Each row has correct target_table name
- [ ] Proven patterns (if provided) copied EXACTLY (confidence = 1.00)
- [ ] AI mappings based on schema analysis have honest confidence (0.01-0.99)
- [ ] ONLY columns with NO source data are UNMAPPED (NULL fields)
- [ ] Low confidence mappings are OUTPUT with explanation (not filtered)
- [ ] Transformations follow source schema hints (cents→dollars, unix→datetime)
- [ ] CSV syntax is valid (commas, quotes)

---

## BEGIN OUTPUT

Generate the complete CSV mapping for all tables in this batch ({target_table_names}):