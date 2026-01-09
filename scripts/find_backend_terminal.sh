#!/bin/bash

echo "🔍 Finding Backend Terminal..."
echo ""

# Get backend process info
BACKEND_PID=$(ps aux | grep "uvicorn app.main:app" | grep -v grep | awk '{print $2}')

if [ -z "$BACKEND_PID" ]; then
    echo "❌ Backend not running!"
    exit 1
fi

echo "✅ Backend is running"
echo "   Process ID: $BACKEND_PID"
echo "   Port: 8000"
echo ""

# Get terminal info
TERMINAL_INFO=$(ps -p $BACKEND_PID -o tty=)
echo "   Terminal: $TERMINAL_INFO"
echo ""

# Show the command
COMMAND=$(ps -p $BACKEND_PID -o command=)
echo "   Command: $COMMAND"
echo ""

echo "📍 To see logs:"
echo "   1. Look for terminal/tab with 'uvicorn' in the title"
echo "   2. Or look for terminal showing: $TERMINAL_INFO"
echo "   3. The logs will appear there when you run Phase 3"
echo ""

echo "🧪 Test it now:"
echo "   Run this command and watch the backend terminal:"
echo ""
echo "   curl -X POST http://localhost:8000/api/mapping/health"
echo ""
echo "   You should see output in the backend terminal!"
echo ""
