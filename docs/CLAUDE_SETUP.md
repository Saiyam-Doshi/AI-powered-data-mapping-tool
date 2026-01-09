# Claude API Setup Guide

## Overview

This application uses **Anthropic's Claude 3.5 Sonnet** for AI-powered ER diagram generation. Claude provides excellent schema analysis and structured output generation.

## Getting Your Claude API Key

### 1. Create Anthropic Account

1. Go to https://console.anthropic.com/
2. Sign up or log in
3. Navigate to **Settings** → **API Keys**
4. Click **Create Key**
5. Copy your API key (starts with `sk-ant-`)

### 2. Set Environment Variable

**On macOS/Linux:**
```bash
export ANTHROPIC_API_KEY="sk-ant-your-key-here"
```

**On Windows (Command Prompt):**
```cmd
set ANTHROPIC_API_KEY=sk-ant-your-key-here
```

**On Windows (PowerShell):**
```powershell
$env:ANTHROPIC_API_KEY="sk-ant-your-key-here"
```

**Or create a `.env` file:**
```bash
cd backend
echo "ANTHROPIC_API_KEY=sk-ant-your-key-here" > .env
```

## Installation

### 1. Install Backend Dependencies

```bash
cd backend
pip install -r requirements.txt
```

This will install:
- `anthropic==0.39.0` - Claude API client
- Other required packages

### 2. Verify Installation

```bash
python -c "import anthropic; print('Claude API client installed successfully')"
```

### 3. Test API Connection

```bash
# Start the backend
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# In another terminal, test health check
curl http://localhost:8000/api/er-diagram/health
```

**Expected Response:**
```json
{
  "status": "healthy",
  "message": "ER diagram service is ready (Claude API)",
  "configured": true
}
```

## Claude Model Details

### Model Used
- **Model**: `claude-3-5-sonnet-20241022`
- **Max Tokens**: 16,000
- **Temperature**: 0.3 (for consistency)

### Why Claude 3.5 Sonnet?

1. **Excellent Structured Output** - Great at following complex formatting instructions
2. **Large Context Window** - Can handle extensive DDL scripts
3. **Strong Reasoning** - Better at inferring relationships and patterns
4. **Reliable YAML/Mermaid Generation** - Produces clean, valid output

### Pricing (as of Dec 2024)

- **Input**: $3 per million tokens
- **Output**: $15 per million tokens

**Typical Cost per Generation:**
- Small schema (5-10 tables): ~$0.05-0.10
- Medium schema (20-30 tables): ~$0.15-0.25
- Large schema (50+ tables): ~$0.30-0.50

## Quick Start

### 1. Set API Key
```bash
export ANTHROPIC_API_KEY="sk-ant-your-key-here"
```

### 2. Start Backend
```bash
cd backend
python -m uvicorn app.main:app --reload --port 8000
```

### 3. Start Frontend
```bash
cd ..
npm start
```

### 4. Test the Feature
1. Open http://localhost:3000
2. Connect to your ClickHouse database
3. Click "Generate ER Diagram"
4. Wait 10-30 seconds for Claude to analyze
5. View the generated Mermaid diagram and YAML analysis

## Troubleshooting

### "Anthropic API key not configured"

**Solution:**
```bash
# Check if key is set
echo $ANTHROPIC_API_KEY

# If empty, set it
export ANTHROPIC_API_KEY="sk-ant-your-key-here"

# Restart backend
python -m uvicorn app.main:app --reload --port 8000
```

### "Authentication error"

**Possible causes:**
- Invalid API key
- API key expired
- No credits remaining

**Solution:**
1. Verify key at https://console.anthropic.com/settings/keys
2. Check billing at https://console.anthropic.com/settings/billing
3. Generate new key if needed

### "Rate limit exceeded"

**Solution:**
- Wait a few seconds and retry
- Claude has generous rate limits for most use cases
- Check your plan limits in the console

### "Content too long"

**Solution:**
- Reduce number of tables being analyzed
- Split large schemas into smaller batches
- Model supports up to 200K tokens context

## API Response Format

Claude returns structured text that we parse for:

### 1. Mermaid Diagram
```mermaid
erDiagram
    users ||--o{ orders : has
    orders ||--o{ order_items : contains
```

### 2. YAML Schema Analysis
```yaml
metadata:
  source_name: "Database"
  total_tables: 10
  
tables:
  - name: users
    classification: PRIMARY_ENTITY
    columns:
      - name: id
        type: String
        primary_key: true
```

## Comparison: Claude vs OpenAI

| Feature | Claude 3.5 Sonnet | GPT-4 |
|---------|-------------------|-------|
| Context Window | 200K tokens | 128K tokens |
| Structured Output | Excellent | Very Good |
| Schema Analysis | Excellent | Very Good |
| Cost (per 1M input) | $3 | $10 |
| Cost (per 1M output) | $15 | $30 |
| Speed | Fast | Fast |
| Reliability | High | High |

**Why we chose Claude:**
- Better cost efficiency
- Excellent at following complex instructions
- Strong structured output generation
- Large context window for big schemas

## Advanced Configuration

### Change Model

Edit `backend/app/services/ai_service.py`:

```python
response = self.client.messages.create(
    model="claude-3-5-sonnet-20241022",  # Change this
    max_tokens=16000,
    # ...
)
```

**Available Models:**
- `claude-3-5-sonnet-20241022` - Best balance (recommended)
- `claude-3-opus-20240229` - Most capable, slower, expensive
- `claude-3-sonnet-20240229` - Previous version
- `claude-3-haiku-20240307` - Fastest, cheapest, less capable

### Adjust Temperature

Lower temperature (0.1-0.3) = More consistent output
Higher temperature (0.7-1.0) = More creative output

For schema analysis, we recommend **0.3** for consistency.

### Increase Max Tokens

If you have very large schemas:

```python
max_tokens=32000  # Increase for larger outputs
```

## Monitoring Usage

### View API Usage
1. Go to https://console.anthropic.com/settings/usage
2. See token usage and costs
3. Set up billing alerts

### Backend Logs
```bash
# View generation logs
tail -f backend/logs/app.log

# Look for:
# - "Generating ER diagram for source: ..."
# - "DDL script length: X characters"
# - "Successfully generated ER diagram"
```

## Security Best Practices

1. **Never commit API keys** - Use environment variables
2. **Rotate keys regularly** - Generate new keys periodically
3. **Use separate keys** - Different keys for dev/staging/prod
4. **Monitor usage** - Set up billing alerts
5. **Restrict access** - Only authorized team members

## Support

### Anthropic Support
- Documentation: https://docs.anthropic.com/
- Support: https://support.anthropic.com/
- Status: https://status.anthropic.com/

### Application Issues
- Check backend logs for detailed errors
- Verify API key is correctly set
- Test with health check endpoint
- Review `TESTING_GUIDE.md` for troubleshooting

## Next Steps

1. ✅ Set up Claude API key
2. ✅ Install dependencies
3. ✅ Test health check
4. ✅ Generate first ER diagram
5. 📋 Review generated output
6. 🚀 Use in production workflow

## Additional Resources

- [Claude API Documentation](https://docs.anthropic.com/claude/reference/getting-started-with-the-api)
- [Prompt Engineering Guide](https://docs.anthropic.com/claude/docs/prompt-engineering)
- [Best Practices](https://docs.anthropic.com/claude/docs/best-practices)
- [Rate Limits](https://docs.anthropic.com/claude/reference/rate-limits)
