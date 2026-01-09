#!/bin/bash

echo "=========================================="
echo "   BACKEND LOG LOCATION"
echo "=========================================="
echo ""

# Get backend process info
BACKEND_PID=$(ps aux | grep "uvicorn app.main:app" | grep -v grep | awk '{print $2}')

if [ -z "$BACKEND_PID" ]; then
    echo "❌ Backend not running!"
    exit 1
fi

TERMINAL_INFO=$(ps -p $BACKEND_PID -o tty=)

echo "✅ Backend is running"
echo ""
echo "📍 LOGS ARE IN THIS TERMINAL:"
echo "   Terminal: $TERMINAL_INFO"
echo "   Process ID: $BACKEND_PID"
echo ""
echo "🔍 HOW TO FIND IT:"
echo "   1. Look through your terminal windows/tabs"
echo "   2. Find the one showing: $TERMINAL_INFO"
echo "   3. Or look for 'uvicorn' in window title"
echo "   4. That's where ALL logs appear!"
echo ""
echo "📝 WHAT YOU'LL SEE WHEN PHASE 2 RUNS:"
echo "   ============================================================"
echo "   📥 ER DIAGRAM REQUEST RECEIVED"
echo "   🔍 PHASE 2: Generating ER Diagram"
echo "   ⏳ Calling Claude API (model: claude-sonnet-4-5-20250929, max_tokens=8192)..."
echo "   ✅ Received response: XXXX chars"
echo "   ✅ SUCCESS: Extracted both deliverables"
echo "   ============================================================"
echo ""
echo "📝 WHAT YOU'LL SEE WHEN PHASE 3 RUNS:"
echo "   ============================================================"
echo "   🚀 GENERATING MAPPINGS FOR: client_product_subscriptions"
echo "   ⏳ Calling Claude AI API..."
echo "      Using max_tokens=8192"
echo "   ✅ Received response: XXXX chars"
echo "      Tokens used: input=5000, output=8000"
echo "   ✅ SUCCESS: Generated 35 mappings (avg confidence: 0.87)"
echo "   💾 Saved mappings to: mappings_client_product_subscriptions_YYYYMMDD_HHMMSS.csv"
echo "   ============================================================"
echo ""
echo "❌ IF THERE'S AN ERROR, YOU'LL SEE:"
echo "   ============================================================"
echo "   ❌ EXCEPTION OCCURRED"
echo "   ============================================================"
echo "   Error: [detailed error message]"
echo "   Type: [exception type]"
echo "   Full traceback: [complete stack trace]"
echo "   ============================================================"
echo ""
echo "💡 TIP: Keep that terminal visible while testing!"
echo ""
