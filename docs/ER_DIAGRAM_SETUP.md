# ER Diagram Generation Setup Guide

## Overview

This feature uses OpenAI's GPT-4 to automatically generate:
1. **Mermaid ER Diagram** - A clean, visual representation of table relationships
2. **YAML Schema Analysis** - Comprehensive schema documentation for the mapping phase

## Setup Instructions

### 1. Install Backend Dependencies

```bash
cd backend
pip install -r requirements.txt
```

This will install the new `openai` package along with existing dependencies.

### 2. Set OpenAI API Key

You need to set your OpenAI API key as an environment variable:

**On macOS/Linux:**
```bash
export OPENAI_API_KEY="your-api-key-here"
```

**On Windows:**
```cmd
set OPENAI_API_KEY=your-api-key-here
```

**Or create a `.env` file in the backend directory:**
```
OPENAI_API_KEY=your-api-key-here
```

### 3. Start the Backend Server

```bash
cd backend
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 4. Start the Frontend

```bash
npm start
```

## How It Works

### User Flow

1. **Step 1: Connect to Database**
   - User enters ClickHouse connection details
   - System extracts DDL scripts from all tables
   - User clicks "Generate ER Diagram" button

2. **AI Processing**
   - Backend combines all DDL scripts
   - Sends to OpenAI with the master prompt
   - AI analyzes schema and generates:
     - Mermaid ER diagram showing relationships
     - YAML schema analysis with metadata

3. **Step 2: View ER Diagram**
   - Mermaid diagram displayed in UI
   - Schema analysis shown below
   - Both stored for next phase

4. **Storage**
   - Schema analysis saved to: `storage/schema_analysis/`
   - Filename format: `schema_analysis_{source_name}_{timestamp}.yaml`
   - Metadata saved for tracking

### API Endpoints

#### Generate ER Diagram
```
POST /api/er-diagram/generate
```

**Request Body:**
```json
{
  "ddl_script": "CREATE TABLE users (id String, name String);",
  "source_name": "Stripe"
}
```

**Response:**
```json
{
  "status": "success",
  "mermaid_diagram": "erDiagram\n    users ||--o{ orders : has",
  "schema_analysis": "metadata:\n  source_name: Stripe\n  ...",
  "error": null
}
```

#### Health Check
```
GET /api/er-diagram/health
```

Returns the status of the AI service and whether OpenAI is configured.

## Master Prompt

The system uses the master prompt from:
```
MASTER_PROMPT_ER_DIAGRAM_ENHANCED.txt
```

This prompt instructs the AI to:
- Parse all CREATE TABLE statements
- Identify primary and foreign keys
- Classify tables (Primary Entity, Dimension, Transaction)
- Generate clean Mermaid ER diagram
- Create comprehensive YAML schema analysis

## Troubleshooting

### "OpenAI API key not configured"
- Ensure `OPENAI_API_KEY` environment variable is set
- Restart the backend server after setting the variable

### "Cannot reach backend server"
- Check if backend is running on `http://localhost:8000`
- Verify no firewall is blocking the connection

### "Master prompt file not found"
- Ensure `MASTER_PROMPT_ER_DIAGRAM_ENHANCED.txt` exists in project root
- Check file permissions

### AI Generation Errors
- Verify your OpenAI API key is valid and has credits
- Check backend logs for detailed error messages
- Ensure DDL script is valid SQL

## File Structure

```
backend/
├── app/
│   ├── models/
│   │   └── er_diagram.py          # Request/Response models
│   ├── routes/
│   │   └── er_diagram.py          # API endpoints
│   └── services/
│       └── ai_service.py          # OpenAI integration
└── requirements.txt               # Updated with openai package

storage/
└── schema_analysis/               # Generated schema analyses
    ├── schema_analysis_*.yaml
    └── metadata_*.json

MASTER_PROMPT_ER_DIAGRAM_ENHANCED.txt  # AI prompt template
```

## Next Steps

The schema analysis file will be used in the next phase for:
- AI-powered field mapping
- Confidence scoring
- dbt model generation

The stored YAML contains all necessary metadata including:
- Table classifications
- Column types and descriptions
- Relationship mappings
- Foreign key references
