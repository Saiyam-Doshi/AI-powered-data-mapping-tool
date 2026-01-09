# Phase 3.5 - Data Mapping UI with AI Chatbot

Phase 3.5 provides an interactive UI for viewing and managing data mappings with an integrated AI chatbot that has context from your CSV mappings, source schema analysis, and Aris target schema.

## Features

✅ **Real-time Data Loading**: Loads latest mappings and metadata from backend
✅ **Interactive Table Selector**: Dropdown to switch between tables with mapping statistics
✅ **Scrollable Mapping Table**: View all field mappings with status indicators
✅ **Edit Functionality**: Click edit button to modify mappings (placeholder for now)
✅ **AI Chatbot**: Ask questions about mappings with full context from:
   - CSV mappings file
   - Source schema analysis (YAML)
   - Aris target schema (YAML)
✅ **Metadata Display**: Real-time statistics on mapping progress and confidence scores

## Architecture

```
Phase 3.5/
├── DataMappingUI.jsx          # Main React component (NEW - use this)
├── data-mapping-ui.jsx        # Original with sample data (for reference)
└── README.md                  # This file

Backend:
├── app/routes/phase35.py      # Phase 3.5 API endpoints
└── app/main.py                # Updated with phase35 router
```

## Setup Instructions

### 1. Backend Setup

The backend is already configured. Make sure it's running:

```bash
cd backend
source venv/bin/activate  # or venv\Scripts\activate on Windows
python -m uvicorn app.main:app --reload --port 8000
```

Verify the backend is running:
```bash
curl http://localhost:8000/api/phase35/health
```

### 2. Frontend Setup

#### Option A: Using React App (Recommended)

If you have a React app set up:

```bash
# Install dependencies if needed
npm install react react-dom

# Copy the new UI component
cp "Phase 3.5 /DataMappingUI.jsx" src/

# Import and use in your App.js
```

In your `src/App.js`:
```javascript
import DataMappingUI from './DataMappingUI';

function App() {
  return <DataMappingUI />;
}

export default App;
```

Then start the React dev server:
```bash
npm start
```

#### Option B: Standalone HTML (Quick Test)

Create `index.html` in the Phase 3.5 folder:

```html
<!DOCTYPE html>
<html>
<head>
  <title>Aris Data Mapper - Phase 3.5</title>
  <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
</head>
<body>
  <div id="root"></div>
  <script type="text/babel" src="DataMappingUI.jsx"></script>
  <script type="text/babel">
    ReactDOM.render(<DataMappingPlatform />, document.getElementById('root'));
  </script>
</body>
</html>
```

## API Endpoints

### Data Loading

**GET** `/api/phase35/data`
- Returns all mappings and metadata
- Response includes: mappings array, metadata object, csv_filename

**GET** `/api/phase35/mappings?table={table_name}`
- Get mappings for specific table (optional filter)

**GET** `/api/phase35/metadata`
- Get metadata only (statistics, table info)

### Chatbot

**POST** `/api/phase35/chat`
```json
{
  "message": "Why is the confidence score low for platform_name?",
  "conversation_history": [],
  "selected_table": "client_product_subscriptions"
}
```

Response:
```json
{
  "message": "The platform_name field has no mapping because...",
  "sources_used": ["CSV Mappings (mappings_all_tables_20251216_180640.csv)", ...]
}
```

**GET** `/api/phase35/context-info`
- Get information about available data sources for chatbot

### Editing (Placeholder)

**PUT** `/api/phase35/mapping`
```json
{
  "target_table": "client_product_subscriptions",
  "target_column": "platform_name",
  "source_table": "new_source_table",
  "source_column": "new_column",
  "transformation_required": "UPPER(new_column)",
  "confidence_score": 0.85
}
```

## Usage Guide

### 1. Viewing Mappings

- **Select Table**: Use the dropdown in the header to switch between tables
- **View Statistics**: Top bar shows mapping progress, confidence scores, and field counts
- **Scroll Table**: The mapping table is scrollable to view all fields
- **Status Indicators**: 
  - ✓ (green) = Mapped
  - ? (yellow) = Unmapped

### 2. Using the Chatbot

The AI assistant has access to three data sources:
1. **CSV Mappings**: Your current field mappings with confidence scores
2. **Source Schema Analysis**: Detailed YAML of your source database
3. **Aris Target Schema**: Complete Aris VSaaS schema definition

Example questions:
- "Why is the confidence score low for platform_name?"
- "What fields are unmapped in this table?"
- "How should I transform the subscription_date field?"
- "What's the relationship between client_id and customer?"
- "Show me all fields with confidence below 0.85"
- "Explain the transformation for subscription_status"

### 3. Editing Mappings

Click the edit button (pencil icon) on any row to open the edit modal:
- Modify source table/column
- Update transformation logic
- Change confidence score (manual override)
- Save changes (currently a placeholder - will be implemented)

## Data Flow

```
1. User opens UI
   ↓
2. UI calls /api/phase35/data
   ↓
3. Backend loads:
   - Latest CSV from storage/field_mappings/
   - Generates metadata from mappings
   ↓
4. UI displays data with statistics
   ↓
5. User asks chatbot question
   ↓
6. Backend loads context:
   - CSV mappings
   - Source schema (storage/schema_analysis/)
   - Aris schema (aris_vsaas_target_schema_v2_source_style.yaml)
   ↓
7. Claude API processes with full context
   ↓
8. Response displayed in chat
```

## Troubleshooting

### Backend Not Running
```
Error: Failed to load data. Make sure the backend is running on port 8000.
```
**Solution**: Start the backend with `uvicorn app.main:app --reload --port 8000`

### No Data Available
```
No mappings found. Please run Phase 2 mapping generation first.
```
**Solution**: Run Phase 2 to generate mappings:
```bash
# Use the Phase 2 UI or API to generate mappings
curl -X POST http://localhost:8000/api/mapping/generate \
  -H "Content-Type: application/json" \
  -d '{"source_schema_yaml": "...", "target_schema_yaml": "..."}'
```

### CORS Errors
If you see CORS errors in the browser console:
1. Check that backend CORS is configured for your frontend URL
2. Verify `API_BASE_URL` in DataMappingUI.jsx matches your backend URL

### Chatbot Not Responding
1. Check that `ANTHROPIC_API_KEY` is set in backend/.env
2. Verify API key is valid
3. Check backend logs for errors

## Next Steps

### Immediate Enhancements
- [ ] Implement actual CSV editing (save changes back to file)
- [ ] Add export functionality (download CSV)
- [ ] Add filtering/search in mapping table
- [ ] Implement dbt generation button

### Future Features
- [ ] Bulk edit multiple mappings
- [ ] Mapping validation rules
- [ ] Confidence score recalculation
- [ ] Mapping history/versioning
- [ ] Collaborative editing with conflict resolution

## File Locations

- **CSV Mappings**: `storage/field_mappings/mappings_all_tables_YYYYMMDD_HHMMSS.csv`
- **Metadata**: `storage/field_mappings/metadata_all_tables_YYYYMMDD_HHMMSS.json`
- **Source Schema**: `storage/schema_analysis/schema_analysis_*.yaml`
- **Target Schema**: `aris_vsaas_target_schema_v2_source_style.yaml`

## Support

For issues or questions:
1. Check backend logs: Look for errors in the terminal running uvicorn
2. Check browser console: Look for JavaScript errors or failed API calls
3. Verify data files exist in storage/ directories
4. Test API endpoints directly with curl or Postman

## Version History

- **v3.5.0** (Current): Initial Phase 3.5 release
  - Real-time data loading from backend
  - AI chatbot with full context integration
  - Scrollable mapping table
  - Edit modal (placeholder)
  - Comprehensive metadata display
