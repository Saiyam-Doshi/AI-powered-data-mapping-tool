#!/bin/bash

# Phase 3.5 Quick Start Script
# This script starts the backend and opens the UI in your browser

echo "=========================================="
echo "🚀 Starting Phase 3.5 - Aris Data Mapper"
echo "=========================================="
echo ""

# Check if backend is already running
if lsof -Pi :8000 -sTCP:LISTEN -t >/dev/null ; then
    echo "✅ Backend already running on port 8000"
else
    echo "🔧 Starting backend server..."
    cd ../backend
    
    # Check if virtual environment exists
    if [ ! -d "venv" ]; then
        echo "❌ Virtual environment not found. Please run:"
        echo "   cd backend && python -m venv venv && source venv/bin/activate && pip install -r requirements.txt"
        exit 1
    fi
    
    # Activate virtual environment and start server in background
    source venv/bin/activate
    nohup python -m uvicorn app.main:app --reload --port 8000 > ../Phase\ 3.5\ /backend.log 2>&1 &
    BACKEND_PID=$!
    
    echo "✅ Backend started (PID: $BACKEND_PID)"
    echo "📝 Logs: Phase 3.5 /backend.log"
    
    # Wait for backend to be ready
    echo "⏳ Waiting for backend to be ready..."
    sleep 3
    
    cd "../Phase 3.5 "
fi

# Check if backend is responding
echo ""
echo "🔍 Checking backend health..."
if curl -s http://localhost:8000/api/phase35/health > /dev/null; then
    echo "✅ Backend is healthy and ready!"
else
    echo "⚠️  Backend may not be fully ready yet. Check backend.log for details."
fi

echo ""
echo "=========================================="
echo "📊 Opening UI in browser..."
echo "=========================================="
echo ""
echo "Backend API: http://localhost:8000"
echo "API Docs: http://localhost:8000/docs"
echo "Phase 3.5 UI: file://$(pwd)/index.html"
echo ""

# Open the HTML file in default browser
if [[ "$OSTYPE" == "darwin"* ]]; then
    # macOS
    open index.html
elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
    # Linux
    xdg-open index.html
elif [[ "$OSTYPE" == "msys" || "$OSTYPE" == "cygwin" ]]; then
    # Windows
    start index.html
fi

echo "✅ UI opened in browser"
echo ""
echo "=========================================="
echo "📖 Usage Tips:"
echo "=========================================="
echo "1. Select a table from the dropdown"
echo "2. View mappings in the scrollable table"
echo "3. Ask the AI chatbot questions about mappings"
echo "4. Click edit button to modify mappings"
echo ""
echo "To stop the backend: kill \$(lsof -t -i:8000)"
echo "To view logs: tail -f backend.log"
echo ""
