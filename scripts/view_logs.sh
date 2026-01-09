#!/bin/bash

echo "=========================================="
echo "   BACKEND LOG VIEWER"
echo "=========================================="
echo ""

# Find backend process
BACKEND_PID=$(ps aux | grep "uvicorn app.main:app" | grep -v grep | awk '{print $2}')

if [ -z "$BACKEND_PID" ]; then
    echo "❌ Backend not running!"
    echo ""
    echo "Start the backend with:"
    echo "  cd backend"
    echo "  bash run.sh"
    exit 1
fi

echo "✅ Backend is running (PID: $BACKEND_PID)"
TERMINAL_INFO=$(ps -p $BACKEND_PID -o tty=)
echo "   Terminal: $TERMINAL_INFO"
echo ""

echo "📍 Where to see logs:"
echo "   1. Look for terminal/tab with 'uvicorn' in the title"
echo "   2. Or look for terminal showing: $TERMINAL_INFO"
echo "   3. Logs appear there in real-time"
echo ""

echo "🔍 What you'll see when Phase 2 runs:"
echo ""
echo "   ============================================================"
echo "   📥 ER DIAGRAM REQUEST RECEIVED"
echo "   ============================================================"
echo "   🔍 PHASE 2: Generating ER Diagram"
echo "   ⏳ Calling Claude API..."
echo "   ✅ Received response: XXXX chars"
echo "   ✅ SUCCESS: Extracted both deliverables"
echo "   ============================================================"
echo ""

echo "❌ If there's an error, you'll see:"
echo ""
echo "   ============================================================"
echo "   ❌ EXCEPTION OCCURRED"
echo "   ============================================================"
echo "   Error: [detailed error message]"
echo "   Type: [exception type]"
echo "   Full traceback: [stack trace]"
echo "   ============================================================"
echo ""

echo "💡 Tips:"
echo "   - Keep the backend terminal visible while testing"
echo "   - All errors will show full details including:"
echo "     • Error message"
echo "     • Exception type"
echo "     • Full stack trace"
echo "     • AI response content (if extraction fails)"
echo ""

echo "🧪 Test it now:"
echo "   1. Find your backend terminal (terminal $TERMINAL_INFO)"
echo "   2. Go to Phase 2 in the browser"
echo "   3. Click 'Generate ER Diagram'"
echo "   4. Watch the backend terminal for detailed logs"
echo ""
