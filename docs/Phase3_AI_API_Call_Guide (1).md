# Phase 3 AI API Call - Complete Guide
## Exact Flow, Timing, and Output Format Specification

---

## **🎯 When to Make the AI API Call**

### **Trigger Point:**
The AI API call happens when the user clicks **"AI Auto-Map"** button in the UI.

```
User Journey:
1. User completes Phase 1 (schema analysis) ✓
2. User completes Phase 2 (ER diagram review) ✓
3. User lands on Phase 3 (mapping screen)
4. User sees empty table with "AI Auto-Map" button
5. User clicks "AI Auto-Map" ← THIS TRIGGERS THE API CALL
6. Loading spinner appears
7. AI generates mappings (10-30 seconds)
8. Mappings display in 7-column table
```

---

## **📡 Complete API Call Flow**

### **Architecture Overview**

```
┌──────────────┐
│   Frontend   │
│   (React)    │
└──────┬───────┘
       │ 1. User clicks "AI Auto-Map"
       │
       ↓ POST /api/generate-mapping
┌──────────────┐
│   Backend    │
│   (FastAPI)  │
└──────┬───────┘
       │ 2. Load Phase 3 prompt from file
       │
       ↓ 3. Build complete message
┌──────────────┐
│  Anthropic   │
│   Claude     │
└──────┬───────┘
       │ 4. AI generates CSV mappings
       │
       ↓ 5. Parse CSV response
┌──────────────┐
│   Backend    │
│   (Parse)    │
└──────┬───────┘
       │ 6. Return JSON to frontend
       │
       ↓ Response
┌──────────────┐
│   Frontend   │
│  (Display)   │
└──────────────┘
```

---

## **🔧 Step-by-Step Implementation**

### **Step 1: Frontend Triggers API Call**

```javascript
// In Phase3MappingEditor.jsx

const handleAutoMap = async () => {
  setLoading(true);  // Show loading spinner
  setError(null);    // Clear previous errors
  
  try {
    // Make API call to backend
    const response = await fetch('/api/generate-mapping', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Add auth header if needed
        // 'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        source_schema_yaml: sourceSchemaYaml,  // From Phase 1
        target_ddl: targetDdl,                  // Your target schema
        target_table: targetTable               // e.g., "client_product_subscriptions"
      })
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    const data = await response.json();
    
    // Convert API response to internal state format
    const mappingsObj = {};
    data.mappings.forEach(m => {
      mappingsObj[m.target_column] = {
        sourceTable: m.source_table,
        sourceColumn: m.source_column,
        transformation: m.transformation_required,
        joins: m.joins_required,
        confidence: m.confidence_score,
        reasoning: m.explanation,
        edited: false
      };
    });
    
    setMappings(mappingsObj);  // Update state, UI re-renders
    
  } catch (err) {
    console.error('Error generating mappings:', err);
    setError(err.message);
  } finally {
    setLoading(false);  // Hide loading spinner
  }
};
```

---

### **Step 2: Backend Receives Request**

```python
# backend/api/routes/mapping.py

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional
import anthropic
import os

router = APIRouter()

class MappingRequest(BaseModel):
    """Request payload from frontend"""
    source_schema_yaml: str   # Phase 1 output
    target_ddl: str            # Target schema DDL
    target_table: str          # Target table name

class MappingResponse(BaseModel):
    """Individual mapping response"""
    target_table: str
    target_column: str
    source_table: Optional[str]
    source_column: Optional[str]
    transformation_required: Optional[str]
    joins_required: Optional[str]
    explanation: str
    confidence_score: Optional[float]

@router.post("/api/generate-mapping")
async def generate_mapping(request: MappingRequest):
    """
    Generate field mappings using Anthropic Claude
    
    This is where the AI magic happens!
    """
    try:
        # IMPORTANT: Validate inputs first
        if not request.source_schema_yaml:
            raise HTTPException(400, "source_schema_yaml is required")
        if not request.target_ddl:
            raise HTTPException(400, "target_ddl is required")
        if not request.target_table:
            raise HTTPException(400, "target_table is required")
        
        # Continue to Step 3...
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
```

---

### **Step 3: Load Phase 3 Prompt**

```python
# Continuing in generate_mapping() function...

# Load the Phase 3 system prompt
prompt_path = "prompts/MASTER_PROMPT_FIELD_MAPPING.txt"

try:
    with open(prompt_path, "r") as f:
        system_prompt = f.read()
except FileNotFoundError:
    raise HTTPException(500, f"Prompt file not found: {prompt_path}")

print(f"✓ Loaded Phase 3 prompt ({len(system_prompt)} chars)")
```

---

### **Step 4: Build the User Message**

```python
# Build the complete user message for Claude

user_message = f"""Please generate field mappings for the following:

SOURCE SCHEMA ANALYSIS (YAML from Phase 1):
{request.source_schema_yaml}

TARGET SCHEMA (DDL):
{request.target_ddl}

TARGET TABLE TO MAP: {request.target_table}

INSTRUCTIONS:
Generate field mappings following the 7-column CSV format with pipe delimiter (|).
Only suggest mappings with confidence >= 0.80.
Use NULL for empty values.
Include business reasoning in the explanation column.

Output format:
target_table|target_column|source_table|source_column|transformation_required|joins_required|explanation|confidence_score
"""

print(f"✓ Built user message ({len(user_message)} chars)")
```

---

### **Step 5: Make the Anthropic API Call**

```python
# Call Anthropic Claude API

# Initialize client
api_key = os.getenv("ANTHROPIC_API_KEY")
if not api_key:
    raise HTTPException(500, "ANTHROPIC_API_KEY not configured")

client = anthropic.Anthropic(api_key=api_key)

print("→ Calling Anthropic API...")

# Make the API call
response = client.messages.create(
    model="claude-sonnet-4-20250514",  # Or claude-3-5-sonnet-20240620
    max_tokens=16000,                   # Enough for large schemas
    temperature=0.0,                    # Deterministic output
    system=system_prompt,               # Phase 3 prompt
    messages=[
        {
            "role": "user",
            "content": user_message
        }
    ]
)

print(f"✓ API call complete (usage: {response.usage})")

# Extract AI's response
ai_output = response.content[0].text

print(f"✓ Received {len(ai_output)} chars from AI")
```

---

### **Step 6: Parse AI Output (CSV Format)**

```python
def parse_mapping_csv(text: str) -> List[dict]:
    """
    Parse the pipe-delimited CSV output from AI
    
    Expected format:
    target_table|target_column|source_table|source_column|transformation|joins|explanation|confidence
    """
    mappings = []
    lines = text.strip().split('\n')
    
    # Find where the CSV starts (skip preamble)
    csv_start = None
    for i, line in enumerate(lines):
        if '|' in line and 'target_table' in line.lower():
            csv_start = i + 1  # Start after header row
            break
    
    if csv_start is None:
        print("⚠️ Warning: Could not find CSV header in AI output")
        return []
    
    # Parse each mapping row
    for line in lines[csv_start:]:
        line = line.strip()
        
        # Skip empty lines and section headers
        if not line or not '|' in line:
            continue
        
        # Skip unmapped section
        if 'UNMAPPED' in line.upper():
            break
        
        # Split by pipe delimiter
        parts = [p.strip() for p in line.split('|')]
        
        # Need at least 8 columns
        if len(parts) < 8:
            continue
        
        # Convert NULL strings to None
        mapping = {
            "target_table": parts[0],
            "target_column": parts[1],
            "source_table": None if parts[2] == 'NULL' else parts[2],
            "source_column": None if parts[3] == 'NULL' else parts[3],
            "transformation_required": None if parts[4] == 'NULL' else parts[4],
            "joins_required": None if parts[5] == 'NULL' else parts[5],
            "explanation": parts[6],
            "confidence_score": None if parts[7] == 'NULL' else float(parts[7])
        }
        
        mappings.append(mapping)
    
    print(f"✓ Parsed {len(mappings)} mappings")
    return mappings

# Use the parser
mappings = parse_mapping_csv(ai_output)

if not mappings:
    raise HTTPException(500, "No mappings found in AI response")
```

---

### **Step 7: Return Response to Frontend**

```python
# Return the parsed mappings as JSON

return {
    "status": "success",
    "mappings": mappings,
    "mapped_count": len([m for m in mappings if m["confidence_score"]]),
    "unmapped_count": 0,  # Calculate if needed
    "average_confidence": sum(m["confidence_score"] for m in mappings if m["confidence_score"]) / len(mappings) if mappings else 0
}
```

---

## **📋 Complete Backend Function**

```python
# backend/api/routes/mapping.py - COMPLETE VERSION

@router.post("/api/generate-mapping")
async def generate_mapping(request: MappingRequest):
    """Generate field mappings using Anthropic Claude"""
    
    try:
        # 1. Validate inputs
        if not all([request.source_schema_yaml, request.target_ddl, request.target_table]):
            raise HTTPException(400, "Missing required fields")
        
        # 2. Load Phase 3 prompt
        with open("prompts/MASTER_PROMPT_FIELD_MAPPING.txt", "r") as f:
            system_prompt = f.read()
        
        # 3. Build user message
        user_message = f"""Please generate field mappings for the following:

SOURCE SCHEMA ANALYSIS (YAML from Phase 1):
{request.source_schema_yaml}

TARGET SCHEMA (DDL):
{request.target_ddl}

TARGET TABLE TO MAP: {request.target_table}

Generate field mappings following the 7-column CSV format with pipe delimiter (|).
Only suggest mappings with confidence >= 0.80.
"""
        
        # 4. Call Anthropic API
        client = anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))
        response = client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=16000,
            temperature=0.0,
            system=system_prompt,
            messages=[{"role": "user", "content": user_message}]
        )
        
        # 5. Parse AI output
        ai_output = response.content[0].text
        mappings = parse_mapping_csv(ai_output)
        
        # 6. Return response
        return {
            "status": "success",
            "mappings": mappings,
            "mapped_count": len(mappings),
            "average_confidence": sum(m["confidence_score"] for m in mappings if m["confidence_score"]) / len(mappings) if mappings else 0
        }
        
    except Exception as e:
        print(f"❌ Error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))
```

---

## **📊 Output Format Specification**

### **What to Tell the AI (In Your Prompt)**

The Phase 3 prompt (`MASTER_PROMPT_FIELD_MAPPING.txt`) already specifies:

```
OUTPUT FORMAT:
Generate mappings in a pipe-delimited CSV format with exactly 7 columns:

target_table|target_column|source_table|source_column|transformation_required|joins_required|explanation|confidence_score

RULES:
1. Use NULL for empty/missing values (not empty strings)
2. confidence_score must be a decimal between 0.80 and 1.00
3. transformation_required contains SQL code or NULL
4. joins_required contains JOIN clause or NULL
5. explanation must explain the business logic
6. Each row represents one field mapping

EXAMPLE OUTPUT:
client_product_subscriptions|subscription_id|connected_account_subscriptions|id|NULL|NULL|Direct mapping of subscription ID|0.95
client_product_subscriptions|monthly_recurring_revenue|connected_account_subscriptions|amount|CAST(amount AS DECIMAL) / 100.0|NULL|Converts cents to dollars|0.85
```

---

### **Expected AI Response Format**

```
[AI may write some preamble text here...]

Based on the analysis, here are the field mappings:

target_table|target_column|source_table|source_column|transformation_required|joins_required|explanation|confidence_score
client_product_subscriptions|subscription_id|connected_account_subscriptions|id|NULL|NULL|Direct mapping of Stripe subscription ID to target subscription ID. Both uniquely identify a subscription.|0.95
client_product_subscriptions|client_id|connected_account_subscriptions|customer|NULL|NULL|Maps Stripe customer reference to target client_id. Both represent the customer who owns the subscription.|0.90
client_product_subscriptions|client_name|connected_account_customers|name|NULL|LEFT JOIN connected_account_customers AS customers ON subscriptions.customer = customers.id|Customer name is in the customers table. Requires join using customer foreign key from subscriptions table.|0.90
client_product_subscriptions|monthly_recurring_revenue|connected_account_subscriptions|amount|CAST(amount AS DECIMAL) / 100.0|NULL|Converts Stripe amount stored as string in cents to target MRR as Decimal in dollars. Stripe stores amounts in smallest currency unit (cents for USD).|0.85
client_product_subscriptions|subscription_status|connected_account_subscriptions|status|CASE WHEN LOWER(status) IN ('active', 'trialing') THEN 'active' WHEN LOWER(status) = 'canceled' THEN 'cancelled' ELSE 'pending' END|NULL|Normalizes Stripe subscription status values to target allowed values.|0.85

=== UNMAPPED TARGET FIELDS ===
[Any unmapped fields would appear here...]
```

---

## **⚙️ Configuration Options**

### **Model Selection**

```python
# Choose model based on your needs

# Option 1: Claude Sonnet 4 (Latest, most capable)
model="claude-sonnet-4-20250514"

# Option 2: Claude 3.5 Sonnet (Previous generation)
model="claude-3-5-sonnet-20240620"

# Option 3: Claude Opus (Most powerful, slower)
model="claude-opus-4-20250514"
```

### **Temperature Setting**

```python
# Temperature controls randomness

temperature=0.0   # Deterministic (recommended for mapping)
temperature=0.3   # Slightly creative
temperature=1.0   # Very creative (not recommended)
```

### **Token Limits**

```python
# Max tokens controls response length

max_tokens=4000   # Small schemas (~10 columns)
max_tokens=8000   # Medium schemas (~20 columns)
max_tokens=16000  # Large schemas (~50 columns)
max_tokens=32000  # Very large schemas (100+ columns)
```

---

## **🎯 When Exactly to Call the API**

### **Primary Trigger: "AI Auto-Map" Button**

```javascript
<button 
  onClick={handleAutoMap}  // ← API call happens here
  disabled={loading || hasMappings}
>
  {loading ? '⚡ AI Mapping...' : '⚡ AI Auto-Map'}
</button>
```

### **Optional: Auto-trigger on Load**

```javascript
// If you want to auto-generate on page load:

useEffect(() => {
  if (sourceSchemaYaml && targetDdl && !hasMappings) {
    handleAutoMap();  // Auto-trigger
  }
}, [sourceSchemaYaml, targetDdl]);
```

### **Optional: Re-generate Button**

```javascript
// Allow users to re-generate if needed:

{hasMappings && (
  <button onClick={handleAutoMap}>
    🔄 Re-generate Mappings
  </button>
)}
```

---

## **⏱️ Timing & Performance**

### **Expected Response Times**

| Schema Size | Target Columns | Response Time |
|-------------|----------------|---------------|
| Small | 5-10 columns | 5-10 seconds |
| Medium | 10-20 columns | 10-20 seconds |
| Large | 20-50 columns | 20-40 seconds |
| Very Large | 50+ columns | 40-60 seconds |

### **Loading State Management**

```javascript
const [loading, setLoading] = useState(false);

// Show loading indicator
if (loading) {
  return (
    <div className="text-center py-12">
      <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" />
      <p>AI is analyzing schema and generating mappings...</p>
      <p className="text-sm text-slate-400 mt-2">This may take 10-30 seconds</p>
    </div>
  );
}
```

---

## **🐛 Error Handling**

### **Common Errors & Solutions**

```python
# Error 1: Missing API key
try:
    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        raise HTTPException(500, "ANTHROPIC_API_KEY not configured in .env")
except:
    # Handle error

# Error 2: Prompt file not found
try:
    with open("prompts/MASTER_PROMPT_FIELD_MAPPING.txt") as f:
        prompt = f.read()
except FileNotFoundError:
    raise HTTPException(500, "Phase 3 prompt file not found")

# Error 3: API call failed
try:
    response = client.messages.create(...)
except anthropic.APIError as e:
    raise HTTPException(500, f"Anthropic API error: {str(e)}")

# Error 4: Parsing failed
try:
    mappings = parse_mapping_csv(ai_output)
    if not mappings:
        raise ValueError("No mappings found in AI response")
except:
    raise HTTPException(500, "Failed to parse AI response")
```

---

## **✅ Complete Flow Summary**

```
1. User clicks "AI Auto-Map"
   └─> Frontend: setLoading(true)

2. Frontend sends POST request
   └─> /api/generate-mapping
   └─> Body: { source_schema_yaml, target_ddl, target_table }

3. Backend receives request
   └─> Validates inputs
   └─> Loads Phase 3 prompt file

4. Backend calls Anthropic API
   └─> Model: claude-sonnet-4-20250514
   └─> Max tokens: 16000
   └─> Temperature: 0.0
   └─> System: Phase 3 prompt
   └─> User message: Schema + DDL + instructions

5. Claude generates mappings
   └─> Analyzes source schema (YAML)
   └─> Analyzes target schema (DDL)
   └─> Finds semantic matches
   └─> Generates transformations
   └─> Calculates confidence scores
   └─> Outputs pipe-delimited CSV

6. Backend parses CSV response
   └─> Extracts mappings
   └─> Converts NULL strings to None
   └─> Formats as JSON array

7. Backend returns JSON response
   └─> { status, mappings[], mapped_count, average_confidence }

8. Frontend receives response
   └─> Updates state: setMappings(data.mappings)
   └─> UI re-renders with 7-column table
   └─> User can now edit mappings

9. User confirms mappings
   └─> onComplete(mappings) called
   └─> Proceed to Phase 4
```

---

## **🎓 Key Takeaways**

✅ **When**: API call triggered by "AI Auto-Map" button click
✅ **What**: Sends Phase 1 YAML + Target DDL to backend
✅ **How**: Backend calls Anthropic with Phase 3 prompt
✅ **Output**: Pipe-delimited CSV (7 columns)
✅ **Format**: JSON array of mapping objects returned to frontend
✅ **Result**: UI displays editable 7-column table

---

**Now you know exactly when and how the AI API call works!** 🚀
