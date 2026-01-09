# MOCK_TARGET_TABLES - Complete Explanation

## 🎯 What is MOCK_TARGET_TABLES?

`MOCK_TARGET_TABLES` is a **JavaScript array** in `App.js` that defines the **list of target tables** that Phase 3 will generate mappings for.

## 📋 Structure

```javascript
const MOCK_TARGET_TABLES = [
  { 
    name: 'client_product_subscriptions', 
    description: 'Client product subscriptions', 
    columns: [] 
  },
  { 
    name: 'daily_payment_aggregates', 
    description: 'Daily payment aggregates', 
    columns: [] 
  },
  // ... 30 more tables
];
```

### Each Entry Contains:
- **`name`**: The exact table name from your SQL file
- **`description`**: Human-readable description for UI
- **`columns`**: Array of column definitions (currently empty)

## 🤔 Why is it Called "MOCK"?

The name is **misleading** - it's not actually "mock" data anymore!

### Historical Context:
1. **Originally**: It contained mock/fake data for testing UI
2. **Now**: It contains **real table names** from your `aris_vsaas_db.sql`
3. **Should be renamed**: `TARGET_TABLES` or `TARGET_TABLE_LIST`

### The "Mock" Part:
- ✅ **Table names**: REAL (from your SQL file)
- ✅ **Descriptions**: REAL
- ❌ **Columns array**: EMPTY (not used)

The `columns: []` is empty because the actual column definitions come from the **DDL in `targetDDL.js`**, not from this array.

## 🔄 How It's Used

### 1. **Loop Through Tables for AI Mapping**
```javascript
for (const table of MOCK_TARGET_TABLES) {
  // Call AI API for each table
  const response = await fetch('/api/mapping/generate', {
    body: JSON.stringify({
      target_table: table.name,  // ← Uses table name
      target_ddl: getTargetDDL(table.name)  // ← Gets DDL from targetDDL.js
    })
  });
}
```

### 2. **Populate Dropdown Selector**
```javascript
<select>
  {MOCK_TARGET_TABLES.map(table => (
    <option value={table.name}>
      {table.name} ({mappedCount} mapped)
    </option>
  ))}
</select>
```

### 3. **Display Statistics Cards**
```javascript
{MOCK_TARGET_TABLES.map(table => {
  const tableMappings = mappings[table.name] || [];
  return (
    <div>
      <h3>{table.name}</h3>
      <p>{tableMappings.length} mappings</p>
    </div>
  );
})}
```

### 4. **Check Completion Status**
```javascript
const allTablesMapped = Object.keys(mappings).length === MOCK_TARGET_TABLES.length;
// Checks if all 32 tables have been processed
```

## 📊 Current Configuration

### Your MOCK_TARGET_TABLES has:
- **32 unique tables** (correct!)
- **All table names** match `aris_vsaas_db.sql`
- **Empty columns arrays** (not used)

### Example Entry:
```javascript
{
  name: 'client_product_subscriptions',  // ← Used to call API
  description: 'Client product subscriptions',  // ← Shown in UI
  columns: []  // ← Not used (DDL comes from targetDDL.js)
}
```

## 🔗 Relationship with targetDDL.js

### MOCK_TARGET_TABLES vs targetDDL.js:

| Aspect | MOCK_TARGET_TABLES | targetDDL.js |
|--------|-------------------|--------------|
| **Purpose** | List of tables to process | Complete DDL for each table |
| **Contains** | Table names + descriptions | Full CREATE TABLE statements |
| **Used For** | Looping, UI display | Sent to AI for analysis |
| **Size** | ~30 lines | ~1200 lines |

### How They Work Together:

```javascript
// 1. Loop through table list
for (const table of MOCK_TARGET_TABLES) {
  
  // 2. Get DDL for this table
  const ddl = getTargetDDL(table.name);
  
  // 3. Send to AI
  await fetch('/api/mapping/generate', {
    body: JSON.stringify({
      target_table: table.name,      // From MOCK_TARGET_TABLES
      target_ddl: ddl                 // From targetDDL.js
    })
  });
}
```

## 🎯 Why Do We Need Both?

### MOCK_TARGET_TABLES:
- ✅ **Lightweight** - Just names and descriptions
- ✅ **Easy to iterate** - Simple array to loop through
- ✅ **UI-friendly** - Clean structure for rendering
- ✅ **Order control** - Defines processing order

### targetDDL.js:
- ✅ **Complete schema** - Full DDL with all columns
- ✅ **AI input** - What the AI analyzes
- ✅ **Type information** - Data types, constraints, comments
- ✅ **Reusable** - Can be used in other parts of app

## 🔄 Data Flow Example

```
User clicks "Start AI Mapping"
         ↓
Loop through MOCK_TARGET_TABLES
         ↓
For table "client_product_subscriptions":
         ↓
Get DDL from targetDDL.js:
  "CREATE TABLE client_product_subscriptions (
    subscription_id String,
    client_id String,
    ...
  )"
         ↓
Send to AI API:
  {
    target_table: "client_product_subscriptions",
    target_ddl: "CREATE TABLE...",
    source_schema_yaml: "..."
  }
         ↓
AI returns mappings
         ↓
Store in state: mappings["client_product_subscriptions"] = [...]
         ↓
UI displays results
```

## 🐛 Current Issue: Empty Columns Array

### The Problem:
```javascript
{ name: 'client_product_subscriptions', columns: [] }
//                                      ↑ Empty!
```

### Why It's Empty:
- Originally, this array was supposed to contain column definitions
- Now, columns come from the DDL in `targetDDL.js`
- The empty array is **not used** anywhere

### Impact:
- ⚠️ **Minor UI bug**: Some statistics might show "0/0 columns"
- ✅ **No functional impact**: Mappings still work correctly
- ✅ **AI gets correct data**: Uses DDL from `targetDDL.js`

### Should We Fix It?
**Option 1**: Leave it empty (current)
- Pro: Simple, works fine
- Con: Slightly confusing

**Option 2**: Parse DDL to extract columns
- Pro: More accurate UI stats
- Con: Extra complexity, not really needed

**Option 3**: Remove columns property entirely
- Pro: Cleaner code
- Con: Might break some UI code

**Recommendation**: Leave as-is for now, it's not causing problems.

## 📝 Summary

### What MOCK_TARGET_TABLES Is:
- ✅ A list of 32 target table names
- ✅ Used to loop through tables for AI mapping
- ✅ Used to populate UI dropdowns and displays
- ✅ Defines which tables to process

### What It's NOT:
- ❌ Not "mock" data (real table names)
- ❌ Not the source of DDL (that's in `targetDDL.js`)
- ❌ Not the source of column definitions (empty array)
- ❌ Not where mappings are stored (that's in `mappings` state)

### Key Takeaway:
**MOCK_TARGET_TABLES is the "table of contents"** - it lists what tables to process, but the actual content (DDL) comes from `targetDDL.js`.

Think of it like:
- **MOCK_TARGET_TABLES** = Index/menu
- **targetDDL.js** = Full book content
- **mappings state** = Your notes/annotations

---

## 🔧 If You Want to Add/Remove Tables

### To Add a Table:
1. Add DDL to `targetDDL.js`
2. Add entry to `MOCK_TARGET_TABLES`:
   ```javascript
   { name: 'new_table', description: 'New table', columns: [] }
   ```

### To Remove a Table:
1. Remove from `MOCK_TARGET_TABLES`
2. (Optional) Remove from `targetDDL.js`

### To Change Order:
Just reorder the array in `MOCK_TARGET_TABLES` - AI will process in that order.

---

**Bottom Line**: It's the master list that tells Phase 3 which tables to generate mappings for. The name "MOCK" is historical and misleading - these are your real target tables! 🎯
