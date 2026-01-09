#!/bin/bash

echo "=========================================="
echo "   PHASE 3 ERROR DIAGNOSTICS"
echo "=========================================="
echo ""

# Check backend health
echo "1. Backend Health Check:"
echo "------------------------"
curl -s http://localhost:8000/health | python3 -m json.tool 2>/dev/null || echo "❌ Backend not responding"
echo ""

# Check mapping API health
echo "2. Mapping API Health:"
echo "----------------------"
curl -s http://localhost:8000/api/mapping/health | python3 -m json.tool 2>/dev/null || echo "❌ Mapping API not responding"
echo ""

# Check if prompt file exists
echo "3. Prompt File Check:"
echo "---------------------"
if [ -f "backend/MASTER_PROMPT_FIELD_MAPPING.txt" ]; then
    echo "✅ Prompt file exists"
    wc -l backend/MASTER_PROMPT_FIELD_MAPPING.txt
else
    echo "❌ Prompt file missing"
fi
echo ""

# Check if source schema exists
echo "4. Source Schema Check:"
echo "-----------------------"
SCHEMA_FILE=$(find storage/schema_analysis -name "*.yaml" 2>/dev/null | head -1)
if [ -n "$SCHEMA_FILE" ]; then
    echo "✅ Schema file found: $SCHEMA_FILE"
    ls -lh "$SCHEMA_FILE"
else
    echo "❌ No schema YAML file found"
fi
echo ""

# Check API key
echo "5. API Key Check:"
echo "-----------------"
if [ -f "backend/.env" ]; then
    if grep -q "ANTHROPIC_API_KEY" backend/.env; then
        echo "✅ ANTHROPIC_API_KEY found in .env"
        # Don't print the actual key
    else
        echo "❌ ANTHROPIC_API_KEY not in .env"
    fi
else
    echo "⚠️  No .env file found"
fi
echo ""

# Test a simple mapping API call
echo "6. Test API Call:"
echo "-----------------"
echo "Testing with minimal payload..."

TEST_RESPONSE=$(curl -s -X POST http://localhost:8000/api/mapping/generate \
  -H "Content-Type: application/json" \
  -d '{
    "source_schema_yaml": "test",
    "target_ddl": "CREATE TABLE test (id String)",
    "target_table": "test"
  }' 2>&1)

if echo "$TEST_RESPONSE" | grep -q "error\|Error\|ERROR"; then
    echo "❌ API call failed:"
    echo "$TEST_RESPONSE" | head -20
else
    echo "✅ API endpoint is responding"
fi
echo ""

# Check targetDDL.js syntax
echo "7. Target DDL Syntax Check:"
echo "---------------------------"
if node -c src/config/targetDDL.js 2>/dev/null; then
    echo "✅ targetDDL.js syntax is valid"
else
    echo "❌ targetDDL.js has syntax errors"
    node -c src/config/targetDDL.js 2>&1
fi
echo ""

echo "=========================================="
echo "   COMMON ISSUES & SOLUTIONS"
echo "=========================================="
echo ""
echo "Issue 1: 'API key not configured'"
echo "  → Check backend/.env has ANTHROPIC_API_KEY"
echo ""
echo "Issue 2: 'Prompt file not found'"
echo "  → Run: cp MASTER_PROMPT_FIELD_MAPPING.txt backend/"
echo ""
echo "Issue 3: 'Source schema not available'"
echo "  → Go back to Phase 2 and regenerate ER diagram"
echo ""
echo "Issue 4: 'Rate limit exceeded'"
echo "  → Wait a few minutes and try again"
echo ""
echo "Issue 5: 'Invalid DDL'"
echo "  → Check src/config/targetDDL.js for syntax errors"
echo ""
