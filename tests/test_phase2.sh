#!/bin/bash

# Phase 2 Testing Script
# Tests the field mapping generation endpoint

echo "=========================================="
echo "Phase 2 Field Mapping - Test Script"
echo "=========================================="
echo ""

# Test 1: Health Check
echo "Test 1: Health Check"
echo "--------------------"
curl -s http://localhost:8000/api/mapping/health | python3 -m json.tool
echo ""
echo ""

# Test 2: Generate Mappings (requires sample data)
echo "Test 2: Generate Mappings"
echo "-------------------------"
echo "NOTE: This requires actual YAML and DDL data."
echo "Use the frontend or Postman to test with real data."
echo ""

# Example curl command (commented out - requires real data)
# curl -X POST http://localhost:8000/api/mapping/generate \
#   -H "Content-Type: application/json" \
#   -d '{
#     "source_schema_yaml": "...",
#     "target_ddl": "...",
#     "batch_size": 5
#   }' | python3 -m json.tool

echo "=========================================="
echo "Test Complete"
echo "=========================================="
