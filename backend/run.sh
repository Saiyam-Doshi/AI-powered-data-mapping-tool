#!/bin/bash
# Run the Data Transformation Platform Backend

cd "$(dirname "$0")"

# Check if virtual environment exists
if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
fi

# Activate virtual environment
source venv/bin/activate

# Install dependencies
echo "Installing dependencies..."
pip install -r requirements.txt

# Run the server
echo ""
echo "=========================================="
echo "  Starting Backend Server"
echo "  API: http://localhost:8000"
echo "  Docs: http://localhost:8000/docs"
echo "=========================================="
echo ""

uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
