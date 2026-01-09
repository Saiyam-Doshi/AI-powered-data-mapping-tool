# Phase 2 ER Diagram - Debug Guide

## Current Status

Phase 2 is not loading properly after Phase 1 completion. Added debug logging to trace the issue.

## What's Been Implemented

### 1. ER Diagram Generation
- **File**: `backend/app/routes/er_diagram.py`
- **Endpoint**: `POST /api/er-diagram/generate`
- **Purpose**: Uses real AI calls to generate ER diagram
- **Returns**: 
  - Simple Mermaid ER diagram generated from DDL
  - Latest schema analysis from AI

### 2. Frontend Integration
- **File**: `src/App.js`
- **Line 370**: `handleGenerateERDiagram()` uses real AI endpoint
- **Line 763**: Passes `ddlData` directly to avoid React state timing issues

### 3. Debug Logging Added
- **File**: `src/components/ERDiagramUI.jsx`
- Added console logs to trace Mermaid parsing:
  - Line 16-18: Total lines and content
  - Line 28: erDiagram declaration found
  - Line 35: Table start found
  - Line 48: Table completion with column count
  - Line 103-107: Final parsing summary

## How to Debug

### Step 1: Open Browser Console
1. Go to http://localhost:3000
2. Open Developer Tools (F12 or Cmd+Option+I)
3. Go to Console tab

### Step 2: Complete Phase 1
1. Select **Stripe** as source
2. Select **ClickHouse** as destination
3. Credentials should be pre-filled (just add password)
4. Click "Test Connection & Continue"
5. Select tables
6. Click "Continue to ER Diagram"

### Step 3: Check Console Logs
Look for these log messages in order:

```
 Phase 1 Complete - Data received: { tables: X, database: "..." }
 DDL Data: { tableCount: X, tables: [...], ddlLength: X }
 Using real AI endpoint
 ER Diagram generated using real AI
=== ERDiagramUI Debug ===
Mermaid diagram received: ...
 Parsing Mermaid diagram...
Total lines: X
 Found erDiagram declaration
 Found table start: table_name
 Completed table: table_name with X columns
 Parsing complete: { tablesFound: X, relationshipsFound: X, tableNames: [...] }
```

### Step 4: Identify the Issue

**If you see "No tables found in Mermaid diagram":**
- The Mermaid parser is not recognizing the table format
- Check the "Mermaid diagram received" output
- Verify the format matches: `tableName { ... }`

**If you see "Cannot read properties of null (reading 'tables')":**
- The `ddlData` is null when generating ER diagram
- Check if Phase 1 is passing data correctly
- Look for " Phase 1 Complete" log

**If Phase 2 shows loading forever:**
- The real AI endpoint might not be responding
- Check backend logs for errors
- Verify backend is running on port 8000

## Expected Mermaid Format

The real AI endpoint generates this format:

```
erDiagram
    connected_accounts {
        string id PK
        string created
        string updated
    }
    connected_account_customers {
        string id PK
        string created
        string updated
    }
    connected_accounts ||--o{ connected_account_customers : has
```

## Backend Verification

Test the real AI endpoint directly:

```bash
curl -X POST http://localhost:8000/api/er-diagram/generate \
  -H "Content-Type: application/json" \
  -d '{"ddl_script":"CREATE TABLE test (id INT);","source_name":"test"}' \
  | jq '.status'
```

Should return: `"success"`

## Common Issues & Fixes

### Issue 1: Frontend not reloading
**Solution**: Hard refresh the browser (Cmd+Shift+R or Ctrl+Shift+R)

### Issue 2: Backend not running
**Solution**: 
```bash
cd backend
python -m uvicorn app.main:app --reload --port 8000
```

### Issue 3: No cached schema files
**Solution**: 
- Check `/storage/schema_analysis/` directory exists
- Should have files like `schema_analysis_Stripe_Staging_V2_*.yaml`
- If missing, run a real connection to generate them

## Next Steps

Once Phase 2 loads successfully:
1. Review the ER diagram
2. Click "Start Mapping" to go to Phase 3
3. Phase 3 will also use real AI mode
4. Test the complete flow through Phase 4

## ✅ Step 1: Verify You're Using the Correct Endpoint

Your frontend should call:

```
POST http://localhost:8000/api/er-diagram/generate
```

**Phase 3 - Edit `src/App.js` line 1000-1033:**
Uncomment the real API call code block.
