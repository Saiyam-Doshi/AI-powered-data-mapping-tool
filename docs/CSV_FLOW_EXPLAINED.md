# 📊 CSV Flow - Complete Explanation

## 🔄 **How the CSV Works (Complete Flow)**

### **Step-by-Step Process:**

```
1. Frontend sends request
   ↓
2. Backend calls Claude AI
   ↓
3. AI returns CSV text
   ↓
4. Backend parses CSV → JSON
   ↓
5. Backend saves CSV to file (for records)
   ↓
6. Backend returns JSON to frontend
   ↓
7. Frontend populates UI from JSON
```

---

## 📍 **Where the CSV is Stored**

### **File Location:**
```
/Users/saiyamdoshi/Documents/Aris/Aris_data_integration/storage/field_mappings/
├── mappings_all_tables_20231215_153045.csv  ← The CSV file
└── metadata_all_tables_20231215_153045.json ← Metadata
```

### **CSV Content Example:**
```csv
target_table,target_column,source_table,source_column,transformation_required,joins_required,explanation,confidence_score
client_product_subscriptions,subscription_id,connected_account_subscriptions,id,NULL,NULL,"Direct mapping of Stripe subscription ID to target subscription ID. Source hint shows 'sub_xxx' format. Both uniquely identify a subscription.",0.95
client_product_subscriptions,client_id,connected_account_subscriptions,customer,NULL,NULL,"Maps Stripe customer reference (FK to customers table) to target client_id. Source hint shows 'cus_xxx' format. Both represent the customer who owns the subscription.",0.90
client_product_subscriptions,monthly_recurring_revenue,connected_account_subscriptions,amount,CAST(amount AS DECIMAL) / 100.0,NULL,"Converts Stripe amount to MRR. Source hint 'cents' indicates integer in smallest currency unit. Transformation divides by 100 to convert cents to dollars as Decimal.",0.85
platform_clients,client_id,connected_account_customers,id,NULL,NULL,"Direct mapping of Stripe customer ID to platform client ID.",0.95
platform_clients,email,connected_account_customers,email,NULL,NULL,"Direct mapping of customer email address.",1.00
disbursements,amount,connected_account_balance_transactions,net,CAST(net AS DECIMAL) / 100.0,NULL,"Converts net amount from cents to dollars.",0.90
```

---

## 🎯 **Current Implementation (How It Actually Works)**

### **Backend (mapping.py):**

```python
# Line 245: AI returns CSV text
ai_output = response.content[0].text

# Line 252: Parse CSV text → JSON
mappings = parse_mapping_csv(ai_output)
# mappings = [
#   {"target_table": "client_product_subscriptions", "target_column": "subscription_id", ...},
#   {"target_table": "client_product_subscriptions", "target_column": "client_id", ...},
#   {"target_table": "platform_clients", "target_column": "client_id", ...},
#   ...
# ]

# Lines 289-329: Save CSV to file (for records)
with open(csv_filepath, 'w', encoding='utf-8', newline='') as f:
    csv_writer = csv.DictWriter(f, fieldnames=fieldnames)
    csv_writer.writeheader()
    for m in mappings:
        csv_writer.writerow(row)

# Line 360: Return JSON (not CSV file)
return {
    "status": "success",
    "mappings": mappings,  # ← JSON array
    "total_mapped_fields": 38,
    "tables_mapped": 5,
    "table_statistics": {...}
}
```

### **Frontend (App.js):**

```javascript
// Line 1094: Send request
const response = await fetch('/api/mapping/generate', {
  body: JSON.stringify({
    source_schema_yaml: schemaAnalysis,
    target_ddl: getAllTargetDDL(),
    target_table: null
  })
});

// Line 1111: Receive JSON response (not CSV file)
const data = await response.json();
// data = {
//   "mappings": [...],  ← Array of objects
//   "table_statistics": {...}
// }

// Lines 1119-1139: Group mappings by table
for (const mapping of data.mappings) {
  const tableName = mapping.target_table;
  allMappings[tableName].push({
    destination: mapping.target_column,
    source: `${mapping.source_table}.${mapping.source_column}`,
    transform: mapping.transformation_required ? {...} : null,
    confidence: mapping.confidence_score,
    reasoning: mapping.explanation
  });
}

// Line 1149: Set state to populate UI
setMappings(allMappings);
```

---

## ✅ **The CSV is Already Being Used!**

**The CSV is used in the flow:**
```
AI generates CSV text
    ↓
Backend parses it
    ↓
Backend converts to JSON
    ↓
Backend saves CSV to file (for records) ← Saved here!
    ↓
Backend returns JSON to frontend
    ↓
Frontend populates UI from JSON
```

**The CSV file is saved for:**
- ✅ **Record keeping** - Permanent storage
- ✅ **Manual review** - Can open in Excel
- ✅ **Export/download** - Users can download
- ✅ **Audit trail** - Track what was generated
- ✅ **Backup** - In case database fails

**But the frontend uses the JSON response directly, not the CSV file.**

---

## 📥 **New Feature: Download CSV**

I just added two new endpoints so users can download the CSV:

### **1. Download Latest CSV**

**Endpoint:** `GET /api/mapping/download/latest`

**Usage:**
```javascript
// Frontend download button
const downloadCSV = async () => {
  const response = await fetch('http://localhost:8000/api/mapping/download/latest');
  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'field_mappings.csv';
  a.click();
};
```

**What it does:**
- Finds the most recent CSV file in `storage/field_mappings/`
- Returns it as a downloadable file
- Browser prompts user to save

---

### **2. List All Generated CSVs**

**Endpoint:** `GET /api/mapping/list`

**Usage:**
```javascript
// Frontend list all mappings
const response = await fetch('http://localhost:8000/api/mapping/list');
const data = await response.json();
// data = {
//   "files": [
//     {
//       "filename": "mappings_all_tables_20231215_153045.csv",
//       "size": 15234,
//       "created": "2023-12-15T15:30:45",
//       "metadata": {
//         "total_mapped_fields": 38,
//         "tables_mapped": 5,
//         "overall_average_confidence": 0.87
//       }
//     },
//     ...
//   ]
// }
```

**What it does:**
- Lists all CSV files in `storage/field_mappings/`
- Includes file size, creation date
- Includes metadata (field count, confidence, etc.)
- Sorted by newest first

---

## 🎨 **Frontend UI Enhancement (Optional)**

You can add a download button to the UI:

```javascript
// Add to your Phase 3 UI
const renderMappingResults = () => (
  <div>
    <h2>Field Mappings Generated</h2>
    <p>Total: {data.total_mapped_fields} fields across {data.tables_mapped} tables</p>
    
    {/* Download CSV Button */}
    <button onClick={downloadCSV}>
      📥 Download CSV
    </button>
    
    {/* Table view */}
    <table>
      {/* ... your existing table UI ... */}
    </table>
  </div>
);

const downloadCSV = async () => {
  try {
    const response = await fetch('http://localhost:8000/api/mapping/download/latest');
    if (!response.ok) throw new Error('Failed to download CSV');
    
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'field_mappings.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  } catch (error) {
    alert('Error downloading CSV: ' + error.message);
  }
};
```

---

## 📊 **Data Flow Diagram**

```
┌─────────────┐
│  Frontend   │
│  (App.js)   │
└──────┬──────┘
       │ POST /api/mapping/generate
       │ { source_schema_yaml, target_ddl, target_table: null }
       ↓
┌─────────────────────────────────────────────────────────┐
│  Backend (mapping.py)                                   │
│                                                         │
│  1. Call Claude AI                                      │
│     ↓                                                   │
│  2. AI returns CSV text:                                │
│     "target_table,target_column,source_table,..."       │
│     ↓                                                   │
│  3. Parse CSV → JSON array                              │
│     mappings = [{...}, {...}, ...]                      │
│     ↓                                                   │
│  4. Save CSV to file ─────────────────┐                │
│     storage/field_mappings/*.csv      │                │
│     ↓                                 │                │
│  5. Return JSON response              │                │
│     { mappings: [...], stats: {...} } │                │
└─────────────┬─────────────────────────┼────────────────┘
              │                         │
              ↓                         ↓
       ┌──────────────┐         ┌──────────────┐
       │  Frontend    │         │  CSV File    │
       │  Populates   │         │  (Stored)    │
       │  UI Tables   │         │              │
       └──────────────┘         └──────┬───────┘
                                       │
                                       │ GET /api/mapping/download/latest
                                       ↓
                                ┌──────────────┐
                                │  User        │
                                │  Downloads   │
                                │  CSV         │
                                └──────────────┘
```

---

## 🎯 **Summary**

### **How the CSV is Used:**

1. **AI generates it** - Claude returns CSV text
2. **Backend parses it** - Converts to JSON for API response
3. **Backend saves it** - Stores to `storage/field_mappings/` for records
4. **Frontend uses JSON** - Populates UI from JSON response (not CSV file)
5. **Users can download it** - Via new download endpoint

### **Why Save the CSV?**

Even though the frontend uses JSON, the CSV file is valuable for:
- ✅ **Permanent record** - Survives server restarts
- ✅ **Manual inspection** - Open in Excel/Google Sheets
- ✅ **Data export** - Share with other teams
- ✅ **Audit trail** - Track what was generated when
- ✅ **Backup** - In case you need to re-import

### **The CSV Contains ALL Tables:**

```csv
client_product_subscriptions,subscription_id,...  ← Table 1
client_product_subscriptions,client_id,...
platform_clients,client_id,...                    ← Table 2
platform_clients,email,...
disbursements,amount,...                          ← Table 3
...
```

One CSV file with all 32 tables' mappings! 🎉

---

## 🚀 **New Endpoints Available**

1. **`GET /api/mapping/download/latest`** - Download most recent CSV
2. **`GET /api/mapping/list`** - List all generated CSVs with metadata

Both endpoints are ready to use! Just restart the backend and they'll be available.
