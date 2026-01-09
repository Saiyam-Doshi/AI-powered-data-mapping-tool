# ER Diagram Generation - Architecture

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         FRONTEND (React)                         │
│                         src/App.js                               │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  Step 1: Connect Source                                          │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ 1. User enters ClickHouse credentials                   │    │
│  │ 2. Click "Connect & Extract DDL"                        │    │
│  │ 3. Backend extracts all table DDL scripts               │    │
│  │ 4. Display extracted tables                             │    │
│  │ 5. Click "Generate ER Diagram" ──────────────────┐     │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                           │      │
│  Step 2: ER Diagram                                       │      │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ • Display Mermaid ER Diagram                           │    │
│  │ • Display YAML Schema Analysis                         │    │
│  │ • Show Schema Details                                  │    │
│  │ • Click "Confirm Schema" to proceed                    │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                           │      │
└───────────────────────────────────────────────────────────┼──────┘
                                                            │
                                    HTTP POST               │
                                    /api/er-diagram/generate│
                                                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                      BACKEND (FastAPI)                           │
│                   backend/app/main.py                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  Routes: backend/app/routes/er_diagram.py                        │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ POST /api/er-diagram/generate                           │    │
│  │ ├─ Receive DDL script + source name                     │    │
│  │ ├─ Call AI Service ────────────────────────┐           │    │
│  │ ├─ Store schema analysis to file           │           │    │
│  │ └─ Return Mermaid + YAML                    │           │    │
│  │                                              │           │    │
│  │ GET /api/er-diagram/health                  │           │    │
│  │ └─ Check OpenAI configuration               │           │    │
│  └────────────────────────────────────────────────────────┘    │
│                                              │                   │
│  Services: backend/app/services/ai_service.py│                  │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ AIService.generate_er_diagram()            │           │    │
│  │ ├─ Load master prompt                      │           │    │
│  │ ├─ Prepare messages for OpenAI             │           │    │
│  │ ├─ Call OpenAI API ────────────────────────┼─────┐     │    │
│  │ ├─ Parse Mermaid diagram                   │     │     │    │
│  │ └─ Parse YAML schema analysis              │     │     │    │
│  └────────────────────────────────────────────────────────┘    │
│                                              │           │      │
└──────────────────────────────────────────────┼───────────┼──────┘
                                               │           │
                                               │           │
                                               ▼           │
┌─────────────────────────────────────────────────────────┐      │
│              STORAGE (File System)                      │      │
│         storage/schema_analysis/                        │      │
├─────────────────────────────────────────────────────────┤      │
│                                                          │      │
│  schema_analysis_{source}_{timestamp}.yaml              │      │
│  ├─ metadata: source, date, counts                      │      │
│  ├─ tables: complete definitions                        │      │
│  ├─ columns: types, descriptions                        │      │
│  ├─ relationships: mappings                             │      │
│  └─ mermaid_diagram: embedded                           │      │
│                                                          │      │
│  metadata_{source}_{timestamp}.json                     │      │
│  └─ Generation metadata for tracking                    │      │
│                                                          │      │
└─────────────────────────────────────────────────────────┘      │
                                                                  │
                                                                  │
                                                OpenAI API        │
                                                                  │
┌─────────────────────────────────────────────────────────────────┐
│                      OPENAI (GPT-4)                              │
│                   platform.openai.com                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  Input:                                                           │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ System: Master Prompt (519 lines)                      │    │
│  │ ├─ Instructions for analysis                           │    │
│  │ ├─ Output format specifications                        │    │
│  │ ├─ Examples and validation rules                       │    │
│  │ └─ Quality checks                                      │    │
│  │                                                         │    │
│  │ User: DDL Script + Source Name                         │    │
│  │ └─ All CREATE TABLE statements                         │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                   │
│  Processing:                                                      │
│  • Parse all tables and columns                                  │
│  • Identify primary and foreign keys                             │
│  • Classify tables by role                                       │
│  • Map relationships                                             │
│  • Generate descriptions                                         │
│                                                                   │
│  Output:                                                          │
│  ┌────────────────────────────────────────────────────────┐    │
│  │ Deliverable 1: Mermaid ER Diagram                      │    │
│  │ ├─ Table relationships only                            │    │
│  │ ├─ Clean, simple format                                │    │
│  │ └─ Grouped by domain                                   │    │
│  │                                                         │    │
│  │ Deliverable 2: YAML Schema Analysis                    │    │
│  │ ├─ Complete table definitions                          │    │
│  │ ├─ All columns with metadata                           │    │
│  │ ├─ Relationship mappings                               │    │
│  │ └─ Embedded Mermaid diagram                            │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
```

## Data Flow

### 1. User Initiates Generation

```
User Action → Frontend State Update → API Call
```

**Frontend (App.js):**
```javascript
handleGenerateERDiagram() {
  setIsGeneratingERDiagram(true)
  
  // Combine DDL scripts
  const ddlScript = ddlData.tables
    .map(table => table.ddl)
    .join('\n\n')
  
  // Call backend API
  fetch('/api/er-diagram/generate', {
    method: 'POST',
    body: JSON.stringify({
      ddl_script: ddlScript,
      source_name: connectionConfig.database
    })
  })
}
```

### 2. Backend Processes Request

```
API Endpoint → AI Service → OpenAI → Parse Response → Store Files
```

**Backend (er_diagram.py):**
```python
@router.post("/generate")
async def generate_er_diagram(request: ERDiagramRequest):
    # Call AI service
    success, mermaid, yaml, error = ai_service.generate_er_diagram(
        ddl_script=request.ddl_script,
        source_name=request.source_name
    )
    
    # Store schema analysis
    save_to_file(yaml, source_name)
    
    # Return response
    return ERDiagramResponse(
        status="success",
        mermaid_diagram=mermaid,
        schema_analysis=yaml
    )
```

### 3. AI Service Calls OpenAI

```
Load Prompt → Prepare Messages → API Call → Parse Response
```

**AI Service (ai_service.py):**
```python
def generate_er_diagram(ddl_script, source_name):
    # Load master prompt
    master_prompt = load_file('MASTER_PROMPT_ER_DIAGRAM_ENHANCED.txt')
    
    # Call OpenAI
    response = client.chat.completions.create(
        model="gpt-4o",
        messages=[
            {"role": "system", "content": master_prompt},
            {"role": "user", "content": f"DDL: {ddl_script}"}
        ],
        temperature=0.3,
        max_tokens=16000
    )
    
    # Parse response
    mermaid = extract_mermaid(response.content)
    yaml = extract_yaml(response.content)
    
    return (True, mermaid, yaml, None)
```

### 4. Response Returns to Frontend

```
Backend Response → Frontend State Update → UI Render
```

**Frontend Display:**
```javascript
// Store in state
setMermaidDiagram(data.mermaid_diagram)
setSchemaAnalysis(data.schema_analysis)

// Render in UI
<pre>{mermaidDiagram}</pre>
<pre>{schemaAnalysis}</pre>
```

## Component Interaction

```
┌──────────────┐
│   User       │
└──────┬───────┘
       │ Clicks "Generate ER Diagram"
       ▼
┌──────────────────────────────────┐
│   React Component (App.js)       │
│   • handleGenerateERDiagram()    │
│   • State management             │
└──────┬───────────────────────────┘
       │ HTTP POST
       ▼
┌──────────────────────────────────┐
│   FastAPI Router                 │
│   • /api/er-diagram/generate     │
│   • Request validation           │
└──────┬───────────────────────────┘
       │ Call service
       ▼
┌──────────────────────────────────┐
│   AI Service                     │
│   • Load master prompt           │
│   • Call OpenAI API              │
│   • Parse response               │
└──────┬───────────────────────────┘
       │ API call
       ▼
┌──────────────────────────────────┐
│   OpenAI GPT-4                   │
│   • Analyze DDL                  │
│   • Generate outputs             │
└──────┬───────────────────────────┘
       │ Return results
       ▼
┌──────────────────────────────────┐
│   File Storage                   │
│   • Save YAML analysis           │
│   • Save metadata                │
└──────┬───────────────────────────┘
       │ Return to frontend
       ▼
┌──────────────────────────────────┐
│   UI Display                     │
│   • Show Mermaid diagram         │
│   • Show YAML analysis           │
│   • Enable next step             │
└──────────────────────────────────┘
```

## Error Handling Flow

```
Error Occurs → Catch → Log → User-Friendly Message → UI Display

Examples:
• OpenAI API key missing → "OpenAI not configured"
• Network error → "Cannot reach backend server"
• Invalid DDL → "Failed to parse DDL script"
• AI generation fails → "AI generation error: {details}"
```

## Security Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     Security Layers                      │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  1. Environment Variables                                │
│     • OPENAI_API_KEY stored in .env                     │
│     • Never committed to git                            │
│     • Not exposed to frontend                           │
│                                                          │
│  2. Input Validation                                     │
│     • Pydantic models validate requests                 │
│     • Type checking enforced                            │
│     • SQL injection prevention                          │
│                                                          │
│  3. CORS Configuration                                   │
│     • Whitelist specific origins                        │
│     • Localhost only for development                    │
│                                                          │
│  4. File System Security                                 │
│     • Safe filename generation                          │
│     • Directory traversal prevention                    │
│     • Proper permissions                                │
│                                                          │
│  5. Error Handling                                       │
│     • No sensitive data in error messages               │
│     • Detailed logs server-side only                    │
│     • Generic messages to client                        │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

## Scalability Considerations

### Current Implementation
- Synchronous API calls
- Single OpenAI request per generation
- File-based storage
- In-memory state management

### Future Enhancements
- **Async Processing**: Queue-based generation
- **Caching**: Cache generated diagrams
- **Database Storage**: Replace file storage
- **Rate Limiting**: Prevent API abuse
- **Load Balancing**: Multiple backend instances
- **CDN**: Serve static assets

## Technology Stack

```
Frontend:
├── React 18.2.0
├── Lucide Icons
└── CSS (custom)

Backend:
├── FastAPI 0.104.1
├── Uvicorn 0.24.0
├── Pydantic 2.5.2
├── OpenAI 1.54.0
└── ClickHouse Connect 0.6.22

AI:
└── OpenAI GPT-4 (gpt-4o)

Storage:
└── File System (YAML + JSON)
```

## Performance Metrics

| Operation | Time | Notes |
|-----------|------|-------|
| DDL Extraction | 1-3s | Depends on table count |
| AI Generation | 10-30s | Depends on complexity |
| File Storage | <100ms | Local file system |
| UI Render | <500ms | React re-render |
| **Total** | **12-35s** | End-to-end |

## Monitoring Points

1. **API Response Times**: Track generation duration
2. **Error Rates**: Monitor failed generations
3. **OpenAI Usage**: Track token consumption
4. **Storage Growth**: Monitor file system usage
5. **User Actions**: Track button clicks and navigation
