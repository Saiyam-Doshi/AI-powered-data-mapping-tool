#!/bin/bash

echo "=========================================="
echo "   PHASE 3 WORKFLOW PROOF CHECK"
echo "=========================================="
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

check_pass() {
    echo -e "${GREEN}✓${NC} $1"
}

check_fail() {
    echo -e "${RED}✗${NC} $1"
}

check_warn() {
    echo -e "${YELLOW}⚠${NC} $1"
}

echo "1. BACKEND COMPONENTS"
echo "---------------------"

# Check backend files
if [ -f "backend/app/routes/mapping.py" ]; then
    check_pass "Backend API route exists (mapping.py)"
else
    check_fail "Backend API route missing (mapping.py)"
fi

if [ -f "backend/MASTER_PROMPT_FIELD_MAPPING.txt" ]; then
    check_pass "Prompt file exists in backend/"
    wc -l backend/MASTER_PROMPT_FIELD_MAPPING.txt | awk '{print "   → " $1 " lines"}'
else
    check_fail "Prompt file missing in backend/"
fi

# Check if backend is running
if curl -s http://localhost:8000/health > /dev/null 2>&1; then
    check_pass "Backend server is running"
    
    # Check mapping health endpoint
    HEALTH=$(curl -s http://localhost:8000/api/mapping/health)
    if echo "$HEALTH" | grep -q "healthy"; then
        check_pass "Mapping API health check passed"
        
        # Check API key
        if echo "$HEALTH" | grep -q '"anthropic_api_configured":true'; then
            check_pass "Anthropic API key configured"
        else
            check_fail "Anthropic API key NOT configured"
        fi
        
        # Check prompt file
        if echo "$HEALTH" | grep -q '"prompt_file_exists":true'; then
            check_pass "Prompt file detected by backend"
        else
            check_fail "Prompt file NOT detected by backend"
        fi
    else
        check_fail "Mapping API health check failed"
    fi
else
    check_fail "Backend server is NOT running"
    echo "   → Start with: cd backend && bash run.sh"
fi

echo ""
echo "2. FRONTEND COMPONENTS"
echo "---------------------"

# Check frontend files
if [ -f "src/App.js" ]; then
    check_pass "Frontend App.js exists"
    
    # Check for import of targetDDL
    if grep -q "import.*getTargetDDL.*from.*targetDDL" src/App.js; then
        check_pass "App.js imports targetDDL configuration"
    else
        check_fail "App.js missing targetDDL import"
    fi
    
    # Check for startAIMapping function
    if grep -q "startAIMapping" src/App.js; then
        check_pass "startAIMapping function exists"
    else
        check_fail "startAIMapping function missing"
    fi
    
    # Check for API call to mapping endpoint
    if grep -q "/api/mapping/generate" src/App.js; then
        check_pass "API call to /api/mapping/generate exists"
    else
        check_fail "API call to mapping endpoint missing"
    fi
else
    check_fail "Frontend App.js missing"
fi

echo ""
echo "3. TARGET DDL CONFIGURATION"
echo "---------------------------"

if [ -f "src/config/targetDDL.js" ]; then
    check_pass "Target DDL config exists"
    
    # Count lines
    LINES=$(wc -l < src/config/targetDDL.js)
    echo "   → $LINES lines"
    
    # Check for all 32 tables
    TABLE_COUNT=$(grep -c "^  '[a-z_]*':" src/config/targetDDL.js)
    if [ "$TABLE_COUNT" -eq 32 ]; then
        check_pass "All 32 tables configured"
    else
        check_warn "Found $TABLE_COUNT tables (expected 32)"
    fi
    
    # Check for helper functions
    if grep -q "export const getTargetDDL" src/config/targetDDL.js; then
        check_pass "getTargetDDL helper function exists"
    else
        check_fail "getTargetDDL helper function missing"
    fi
else
    check_fail "Target DDL config missing"
fi

echo ""
echo "4. SOURCE SCHEMA"
echo "----------------"

# Check for schema analysis files
SCHEMA_COUNT=$(find storage/schema_analysis -name "*.yaml" 2>/dev/null | wc -l)
if [ "$SCHEMA_COUNT" -gt 0 ]; then
    check_pass "Source schema YAML found ($SCHEMA_COUNT file(s))"
    find storage/schema_analysis -name "*.yaml" -exec ls -lh {} \; | awk '{print "   → " $9 " (" $5 ")"}'
else
    check_warn "No source schema YAML found in storage/schema_analysis/"
    echo "   → Run Phase 2 first to generate schema"
fi

echo ""
echo "5. DATA FLOW CHECK"
echo "------------------"

# Check MOCK_TARGET_TABLES
if grep -q "const MOCK_TARGET_TABLES = \[" src/App.js; then
    check_pass "MOCK_TARGET_TABLES array exists"
    
    # Count tables in array
    MOCK_COUNT=$(grep -c "{ name: '[a-z_]*'" src/App.js)
    if [ "$MOCK_COUNT" -eq 32 ]; then
        check_pass "MOCK_TARGET_TABLES has all 32 tables"
    else
        check_warn "MOCK_TARGET_TABLES has $MOCK_COUNT tables (expected 32)"
    fi
else
    check_fail "MOCK_TARGET_TABLES array missing"
fi

# Check state management
if grep -q "const \[mappings, setMappings\]" src/App.js; then
    check_pass "Mappings state variable exists"
else
    check_fail "Mappings state variable missing"
fi

if grep -q "const \[mappingPhase, setMappingPhase\]" src/App.js; then
    check_pass "Mapping phase state variable exists"
else
    check_fail "Mapping phase state variable missing"
fi

echo ""
echo "6. STORAGE & PERSISTENCE"
echo "------------------------"

if [ -d "storage/mappings" ]; then
    check_pass "Mappings storage directory exists"
else
    check_warn "Mappings storage directory missing"
    echo "   → Will be created when needed"
fi

# Check for save endpoint
if grep -q "@router.post(\"/save\")" backend/app/routes/mapping.py 2>/dev/null; then
    check_pass "Save mappings endpoint exists"
else
    check_warn "Save mappings endpoint NOT implemented"
    echo "   → Mappings will only be stored in memory"
fi

echo ""
echo "7. UI COMPONENTS"
echo "----------------"

# Check for Phase 3 rendering functions
if grep -q "const renderStep3" src/App.js; then
    check_pass "renderStep3 function exists"
else
    check_fail "renderStep3 function missing"
fi

if grep -q "renderInitial\|renderLoading\|renderSelectTable\|renderMappings" src/App.js; then
    check_pass "Phase 3 sub-render functions exist"
else
    check_fail "Phase 3 sub-render functions missing"
fi

# Check for edit functionality
if grep -q "startEdit\|saveEdit\|cancelEdit" src/App.js; then
    check_pass "Mapping edit functions exist"
else
    check_fail "Mapping edit functions missing"
fi

echo ""
echo "8. ENVIRONMENT"
echo "--------------"

# Check for .env file
if [ -f "backend/.env" ]; then
    check_pass "Backend .env file exists"
    
    if grep -q "ANTHROPIC_API_KEY" backend/.env; then
        check_pass "ANTHROPIC_API_KEY defined in .env"
    else
        check_fail "ANTHROPIC_API_KEY missing from .env"
    fi
else
    check_warn "Backend .env file missing"
    echo "   → API key might be set in environment"
fi

echo ""
echo "=========================================="
echo "   SUMMARY"
echo "=========================================="
echo ""

# Count checks
TOTAL_CHECKS=$(grep -c "check_pass\|check_fail\|check_warn" "$0")
echo "Total checks performed: $TOTAL_CHECKS"
echo ""

# Check if backend is running
if curl -s http://localhost:8000/health > /dev/null 2>&1; then
    echo -e "${GREEN}Backend Status: RUNNING ✓${NC}"
else
    echo -e "${RED}Backend Status: NOT RUNNING ✗${NC}"
    echo "Start with: cd backend && bash run.sh"
fi

echo ""
echo "Next Steps:"
echo "1. Ensure backend is running"
echo "2. Open http://localhost:3000"
echo "3. Complete Phase 1 & 2"
echo "4. Click 'Start AI Mapping' in Phase 3"
echo ""
