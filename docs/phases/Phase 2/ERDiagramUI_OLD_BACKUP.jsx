import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';

// ============ API CONFIGURATION ============
const API_BASE_URL = 'http://localhost:8000';

// ============ MERMAID PARSER ============
// Parses Mermaid ER diagram script and extracts tables, columns, and relationships
function parseMermaidERDiagram(mermaidScript) {
  const tables = [];
  const relationships = [];
  
  if (!mermaidScript) return { tables, relationships };
  
  const lines = mermaidScript.split('\n').map(line => line.trim()).filter(line => line);
  
  let currentTable = null;
  let inTableBlock = false;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // Skip erDiagram declaration
    if (line.toLowerCase() === 'erdiagram') continue;
    
    // Check for table definition start: "tableName {"
    const tableStartMatch = line.match(/^(\w+)\s*\{$/);
    if (tableStartMatch) {
      currentTable = {
        name: tableStartMatch[1],
        columns: [],
        rowCount: 0
      };
      inTableBlock = true;
      continue;
    }
    
    // Check for table definition end: "}"
    if (line === '}' && inTableBlock) {
      if (currentTable) {
        tables.push(currentTable);
      }
      currentTable = null;
      inTableBlock = false;
      continue;
    }
    
    // Parse column definition inside table block
    // Format: TYPE column_name PK/FK "comment"
    if (inTableBlock && currentTable) {
      const columnMatch = line.match(/^(\w+(?:\(\d+\))?)\s+(\w+)(?:\s+(PK|FK|PK,FK|FK,PK))?(?:\s+"([^"]*)")?$/);
      if (columnMatch) {
        const [, type, name, keyType, comment] = columnMatch;
        const column = {
          name: name,
          type: type,
          isPrimary: keyType?.includes('PK') || false,
          isForeign: keyType?.includes('FK') || false,
          isNullable: true,
          comment: comment || null
        };
        currentTable.columns.push(column);
      }
      continue;
    }
    
    // Parse relationship definitions
    // Format: table1 ||--o{ table2 : "label"
    // or: table1 }o--|| table2 : "label"
    const relationshipMatch = line.match(/^(\w+)\s*([|}{o]+--[|}{o]+)\s*(\w+)\s*:\s*"?([^"]*)"?$/);
    if (relationshipMatch) {
      const [, fromTable, relationType, toTable, label] = relationshipMatch;
      
      // Determine relationship type from symbols
      // ||--o{ = one-to-many
      // ||--|| = one-to-one
      // }o--o{ = many-to-many
      let type = 'one-to-many';
      if (relationType.includes('||') && relationType.includes('||')) {
        type = 'one-to-one';
      } else if (relationType.includes('}') && relationType.includes('{')) {
        type = 'many-to-many';
      }
      
      relationships.push({
        from: fromTable,
        to: toTable,
        type: type,
        label: label
      });
      continue;
    }
  }
  
  return { tables, relationships };
}

export default function ERDiagramPlatform() {
  // State management
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [schemaData, setSchemaData] = useState(null);
  const [selectedTable, setSelectedTable] = useState(null);
  const [expandedTables, setExpandedTables] = useState({});
  const [zoom, setZoom] = useState(1);
  const [tablePositions, setTablePositions] = useState({});
  const [draggingTable, setDraggingTable] = useState(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [relationships, setRelationships] = useState([]);
  const canvasRef = useRef(null);

  // Load schema data on mount
  useEffect(() => {
    loadSchemaData();
  }, []);

  const loadSchemaData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Fetch from your backend API
      // const response = await fetch(`${API_BASE_URL}/api/schema/er-diagram`);
      // const data = await response.json();
      
      // Sample Mermaid script from backend - replace with actual API response
      const mermaidScript = `erDiagram
    connected_account_customers {
        VARCHAR id PK
        VARCHAR account_id FK
        VARCHAR email
        VARCHAR name
        TIMESTAMP created
        BOOLEAN delinquent
        VARCHAR phone
    }
    
    connected_account_charges {
        VARCHAR id PK
        VARCHAR account_id FK
        BIGINT amount
        VARCHAR balance_transaction_id FK
        VARCHAR customer_id FK
        VARCHAR invoice_id FK
        VARCHAR payment_method_id FK
        VARCHAR status
        BOOLEAN captured
        TIMESTAMP created
        VARCHAR currency
    }
    
    connected_account_balance_transactions {
        VARCHAR id PK
        VARCHAR account_id FK
        BIGINT amount
        VARCHAR currency
        TIMESTAMP created
        VARCHAR status
        VARCHAR type
        BIGINT fee
        BIGINT net
    }
    
    connected_account_invoices {
        VARCHAR id PK
        VARCHAR customer_id FK
        VARCHAR charge_id FK
        BIGINT amount_due
        BIGINT amount_paid
        VARCHAR status
        TIMESTAMP created
        VARCHAR currency
    }
    
    connected_account_payment_methods {
        VARCHAR id PK
        VARCHAR customer_id FK
        VARCHAR type
        VARCHAR card_brand
        VARCHAR card_last4
        TIMESTAMP created
    }
    
    connected_account_subscriptions {
        VARCHAR id PK
        VARCHAR customer_id FK
        VARCHAR default_payment_method_id FK
        VARCHAR status
        TIMESTAMP created
        TIMESTAMP current_period_start
        TIMESTAMP current_period_end
    }
    
    connected_account_refunds {
        VARCHAR id PK
        VARCHAR charge_id FK
        VARCHAR balance_transaction_id FK
        BIGINT amount
        VARCHAR status
        TIMESTAMP created
    }
    
    connected_account_disputes {
        VARCHAR id PK
        VARCHAR charge_id FK
        BIGINT amount
        VARCHAR status
        VARCHAR reason
        TIMESTAMP created
    }
    
    connected_account_customers ||--o{ connected_account_charges : "has"
    connected_account_customers ||--o{ connected_account_invoices : "has"
    connected_account_customers ||--o{ connected_account_payment_methods : "has"
    connected_account_customers ||--o{ connected_account_subscriptions : "has"
    connected_account_charges ||--o| connected_account_balance_transactions : "creates"
    connected_account_charges ||--o| connected_account_invoices : "pays"
    connected_account_charges ||--o{ connected_account_refunds : "has"
    connected_account_charges ||--o{ connected_account_disputes : "has"
    connected_account_subscriptions ||--o| connected_account_payment_methods : "uses"
    connected_account_refunds ||--o| connected_account_balance_transactions : "creates"`;

      // Parse the Mermaid script
      const { tables, relationships: parsedRelationships } = parseMermaidERDiagram(mermaidScript);
      
      // Create schema data structure
      const schema = {
        name: 'Stripe Connected Accounts',
        source: 'Stripe API',
        tables: tables
      };
      
      setSchemaData(schema);
      setRelationships(parsedRelationships);
      
      // Initialize table positions for ER diagram
      const positions = {};
      const cols = 3;
      const spacingX = 320;
      const spacingY = 280;
      
      tables.forEach((table, idx) => {
        const row = Math.floor(idx / cols);
        const col = idx % cols;
        positions[table.name] = {
          x: 40 + col * spacingX,
          y: 40 + row * spacingY
        };
      });
      setTablePositions(positions);
      
      setLoading(false);
    } catch (err) {
      console.error('Error loading schema:', err);
      setError('Failed to load schema data. Make sure the backend is running.');
      setLoading(false);
    }
  };

  // Toggle table expansion in sidebar
  const toggleTableExpand = (tableName) => {
    setExpandedTables(prev => ({
      ...prev,
      [tableName]: !prev[tableName]
    }));
  };

  // Handle mouse wheel zoom (pinch on trackpad)
  const handleWheel = useCallback((e) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      setZoom(prev => Math.min(Math.max(prev + delta, 0.3), 2));
    }
  }, []);

  // Handle table drag start
  const handleTableDragStart = (e, tableName) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    
    // Get client coordinates (works for both mouse and touch)
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    
    setDraggingTable(tableName);
    setDragOffset({
      x: (clientX - rect.left),
      y: (clientY - rect.top)
    });
    setSelectedTable(tableName);
  };

  // Handle table drag move
  const handleMouseMove = useCallback((e) => {
    if (!draggingTable || !canvasRef.current) return;
    
    // Get client coordinates (works for both mouse and touch)
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    
    const canvasRect = canvasRef.current.getBoundingClientRect();
    const scrollLeft = canvasRef.current.scrollLeft;
    const scrollTop = canvasRef.current.scrollTop;
    
    const newX = (clientX - canvasRect.left + scrollLeft - dragOffset.x) / zoom;
    const newY = (clientY - canvasRect.top + scrollTop - dragOffset.y) / zoom;
    
    setTablePositions(prev => ({
      ...prev,
      [draggingTable]: {
        x: Math.max(0, newX),
        y: Math.max(0, newY)
      }
    }));
  }, [draggingTable, dragOffset, zoom]);

  // Handle table drag end
  const handleMouseUp = useCallback(() => {
    setDraggingTable(null);
  }, []);

  // Add wheel event listener
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.addEventListener('wheel', handleWheel, { passive: false });
      return () => canvas.removeEventListener('wheel', handleWheel);
    }
  }, [handleWheel]);

  // Calculate table statistics
  const tableStats = useMemo(() => {
    if (!schemaData) return { totalTables: 0, totalColumns: 0, totalRelationships: 0 };
    return {
      totalTables: schemaData.tables.length,
      totalColumns: schemaData.tables.reduce((sum, t) => sum + t.columns.length, 0),
      totalRelationships: relationships.length
    };
  }, [schemaData, relationships]);

  // Render relationship lines between tables
  const renderRelationshipLines = useCallback(() => {
    if (!relationships || Object.keys(tablePositions).length === 0) return null;
    
    return relationships.map((rel, idx) => {
      const fromPos = tablePositions[rel.from];
      const toPos = tablePositions[rel.to];
      if (!fromPos || !toPos) return null;
      
      const fromX = fromPos.x + 140;
      const fromY = fromPos.y + 60;
      const toX = toPos.x + 140;
      const toY = toPos.y + 60;
      
      // Calculate control points for curved path
      const dx = toX - fromX;
      const dy = toY - fromY;
      const midX = (fromX + toX) / 2;
      const midY = (fromY + toY) / 2;
      
      // Curve perpendicular to the line
      const curvature = Math.min(50, Math.abs(dx) * 0.3);
      const curveOffset = dy > 0 ? -curvature : curvature;
      
      const path = `M ${fromX} ${fromY} Q ${midX + curveOffset} ${midY} ${toX} ${toY}`;
      
      return (
        <g key={idx}>
          <path
            d={path}
            fill="none"
            stroke="#94a3b8"
            strokeWidth="1.5"
            strokeDasharray="5,5"
            opacity="0.7"
          />
          {/* Relationship label */}
          <text 
            x={midX + curveOffset/2} 
            y={midY - 8} 
            fill="#64748b" 
            fontSize="10" 
            textAnchor="middle"
          >
            {rel.label}
          </text>
          {/* Arrow/marker at end */}
          <circle cx={toX} cy={toY} r="4" fill="#94a3b8" opacity="0.8" />
        </g>
      );
    });
  }, [relationships, tablePositions]);

  if (loading) {
    return (
      <div style={styles.loadingContainer}>
        <div style={styles.loadingSpinner}></div>
        <p>Loading schema data...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={styles.errorContainer}>
        <h2>⚠️ Error Loading Schema</h2>
        <p>{error}</p>
        <button onClick={loadSchemaData} style={styles.retryButton}>Retry</button>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      {/* ============ TOP HEADER BAR ============ */}
      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <div style={styles.logoSection}>
            <div style={styles.logo}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
                <polyline points="3.27 6.96 12 12.01 20.73 6.96"/>
                <line x1="12" y1="22.08" x2="12" y2="12"/>
              </svg>
            </div>
            <span style={styles.brandName}>Data Transformation Platform</span>
            <span style={styles.subBrand}>Stripe → Aris VSaaS Mapping</span>
          </div>
        </div>

        {/* Workflow Steps */}
        <div style={styles.workflowSteps}>
          <div style={{...styles.workflowStep, ...styles.stepComplete}}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
              <polyline points="22 4 12 14.01 9 11.01"/>
            </svg>
            <span>Connect Source</span>
          </div>
          <div style={styles.stepArrow}>›</div>
          <div style={{...styles.workflowStep, ...styles.stepActive}}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="7" height="7"/>
              <rect x="14" y="3" width="7" height="7"/>
              <rect x="14" y="14" width="7" height="7"/>
              <rect x="3" y="14" width="7" height="7"/>
            </svg>
            <span>ER Diagram</span>
          </div>
          <div style={styles.stepArrow}>›</div>
          <div style={styles.workflowStep}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="16 18 22 12 16 6"/>
              <polyline points="8 6 2 12 8 18"/>
            </svg>
            <span>Mapping</span>
          </div>
          <div style={styles.stepArrow}>›</div>
          <div style={styles.workflowStep}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
              <line x1="16" y1="13" x2="8" y2="13"/>
              <line x1="16" y1="17" x2="8" y2="17"/>
            </svg>
            <span>Generate dbt</span>
          </div>
        </div>

        {/* Stats */}
        <div style={styles.statsContainer}>
          <div style={styles.statCard}>
            <div style={styles.statLabel}>Tables</div>
            <div style={styles.statValue}>
              <span style={styles.statNumber}>{tableStats.totalTables}</span>
            </div>
          </div>
          <div style={styles.statDivider}></div>
          <div style={styles.statCard}>
            <div style={styles.statLabel}>Columns</div>
            <div style={styles.statValue}>
              <span style={styles.statNumber}>{tableStats.totalColumns}</span>
            </div>
          </div>
          <div style={styles.statDivider}></div>
          <div style={styles.statCard}>
            <div style={styles.statLabel}>Relationships</div>
            <div style={styles.statValue}>
              <span style={{...styles.statNumber, color: '#2563eb'}}>{tableStats.totalRelationships}</span>
            </div>
          </div>
        </div>
      </header>

      {/* ============ MAIN CONTENT AREA ============ */}
      <main style={styles.mainContent}>
        {/* LEFT SIDEBAR - Schema Details */}
        <aside style={styles.sidebar}>
          <div style={styles.sidebarHeader}>
            <div style={styles.schemaIcon}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <ellipse cx="12" cy="5" rx="9" ry="3"/>
                <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/>
                <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>
              </svg>
            </div>
            <div>
              <h2 style={styles.schemaName}>{schemaData?.name || 'Schema'}</h2>
              <span style={styles.schemaSource}>{schemaData?.source || 'Source'}</span>
            </div>
          </div>

          <div style={styles.sidebarStats}>
            <div style={styles.sidebarStatItem}>
              <span style={styles.sidebarStatValue}>{tableStats.totalTables}</span>
              <span style={styles.sidebarStatLabel}>Tables</span>
            </div>
            <div style={styles.sidebarStatItem}>
              <span style={styles.sidebarStatValue}>{tableStats.totalColumns}</span>
              <span style={styles.sidebarStatLabel}>Columns</span>
            </div>
          </div>

          <div style={styles.tableListHeader}>
            <span>Tables</span>
            <button 
              style={styles.expandAllButton}
              onClick={() => {
                const allExpanded = schemaData?.tables.every(t => expandedTables[t.name]);
                const newState = {};
                schemaData?.tables.forEach(t => { newState[t.name] = !allExpanded; });
                setExpandedTables(newState);
              }}
            >
              {schemaData?.tables.every(t => expandedTables[t.name]) ? 'Collapse All' : 'Expand All'}
            </button>
          </div>

          <div style={styles.tableList}>
            {schemaData?.tables.map((table, idx) => (
              <div key={idx} style={styles.tableItem}>
                <div 
                  style={{
                    ...styles.tableItemHeader,
                    ...(selectedTable === table.name ? styles.tableItemSelected : {})
                  }}
                  onClick={() => {
                    toggleTableExpand(table.name);
                    setSelectedTable(table.name);
                  }}
                >
                  <div style={styles.tableItemLeft}>
                    <span style={{
                      ...styles.expandIcon,
                      transform: expandedTables[table.name] ? 'rotate(90deg)' : 'rotate(0deg)'
                    }}>
                      ›
                    </span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{color: '#6b7280'}}>
                      <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                      <line x1="3" y1="9" x2="21" y2="9"/>
                      <line x1="9" y1="21" x2="9" y2="9"/>
                    </svg>
                    <span style={styles.tableItemName}>{table.name}</span>
                  </div>
                  <span style={styles.columnCount}>{table.columns.length} cols</span>
                </div>
                
                {expandedTables[table.name] && (
                  <div style={styles.columnList}>
                    {table.columns.map((col, colIdx) => (
                      <div key={colIdx} style={styles.columnItem}>
                        <div style={styles.columnLeft}>
                          {col.isPrimary && (
                            <span style={styles.keyIcon} title="Primary Key">
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M7 14C5.9 14 5 13.1 5 12S5.9 10 7 10 9 10.9 9 12 8.1 14 7 14M12.6 10C11.8 7.7 9.6 6 7 6C3.7 6 1 8.7 1 12S3.7 18 7 18C9.6 18 11.8 16.3 12.6 14H16V18H20V14H23V10H12.6Z"/>
                              </svg>
                            </span>
                          )}
                          {col.isForeign && !col.isPrimary && (
                            <span style={styles.fkIcon} title="Foreign Key">
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M21,4H18V3A1,1 0 0,0 17,2H7A1,1 0 0,0 6,3V4H3A1,1 0 0,0 2,5V8L11,13V22H13V13L22,8V5A1,1 0 0,0 21,4Z"/>
                              </svg>
                            </span>
                          )}
                          <span style={styles.columnName}>{col.name}</span>
                        </div>
                        <span style={styles.columnType}>{col.type}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Confirm Schema Button */}
          <div style={styles.sidebarFooter}>
            <button style={styles.confirmButton}>
              <span>Confirm Schema</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </button>
          </div>
        </aside>

        {/* RIGHT SIDE - ER Diagram Canvas */}
        <section style={styles.diagramPanel}>
          <div style={styles.diagramHeader}>
            <h2 style={styles.diagramTitle}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="7" height="7"/>
                <rect x="14" y="3" width="7" height="7"/>
                <rect x="14" y="14" width="7" height="7"/>
                <rect x="3" y="14" width="7" height="7"/>
                <line x1="10" y1="6.5" x2="14" y2="6.5"/>
                <line x1="6.5" y1="10" x2="6.5" y2="14"/>
                <line x1="17.5" y1="10" x2="17.5" y2="14"/>
              </svg>
              Entity Relationship Diagram
            </h2>
            <div style={styles.diagramActions}>
              <button style={styles.resetButton} onClick={() => { 
                setZoom(1); 
                if (canvasRef.current) {
                  canvasRef.current.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
                }
              }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
                  <path d="M3 3v5h5"/>
                </svg>
                Reset View
              </button>
              <button style={styles.exportButton}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="7 10 12 15 17 10"/>
                  <line x1="12" y1="15" x2="12" y2="3"/>
                </svg>
                Export PNG
              </button>
            </div>
          </div>

          <div 
            ref={canvasRef}
            className={`er-diagram-scroll${draggingTable ? ' dragging' : ''}`}
            style={styles.diagramCanvas}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onTouchMove={handleMouseMove}
            onTouchEnd={handleMouseUp}
          >
            {/* Zoom wrapper - maintains scrollable dimensions */}
            <div style={{
              width: `${Math.max(1200, ...Object.values(tablePositions).map(p => p.x + 350)) * zoom}px`,
              height: `${Math.max(900, ...Object.values(tablePositions).map(p => p.y + 300)) * zoom}px`,
              minWidth: '100%',
              minHeight: '100%',
            }}>
              {/* Scaled content */}
              <div 
                className="er-canvas-bg"
                style={{
                  ...styles.canvasInner,
                  transform: `scale(${zoom})`,
                  transformOrigin: 'top left',
                }}
              >
                {/* SVG for relationship lines */}
                <svg style={styles.relationshipSvg}>
                  {renderRelationshipLines()}
                </svg>

                {/* Table Cards */}
                {schemaData?.tables.map((table, idx) => {
                  const pos = tablePositions[table.name] || { x: 0, y: 0 };
                  const pkColumns = table.columns.filter(c => c.isPrimary);
                  const fkColumns = table.columns.filter(c => c.isForeign && !c.isPrimary);
                  const regularColumns = table.columns.filter(c => !c.isPrimary && !c.isForeign);
                  
                  return (
                    <div
                      key={idx}
                      style={{
                        ...styles.erTableCard,
                        left: pos.x,
                        top: pos.y,
                        ...(selectedTable === table.name ? styles.erTableSelected : {}),
                        ...(draggingTable === table.name ? styles.erTableDragging : {})
                      }}
                      onMouseDown={(e) => handleTableDragStart(e, table.name)}
                      onTouchStart={(e) => handleTableDragStart(e, table.name)}
                    >
                      <div style={styles.erTableHeader}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                          <line x1="3" y1="9" x2="21" y2="9"/>
                          <line x1="9" y1="21" x2="9" y2="9"/>
                        </svg>
                        <span style={styles.erTableName}>{table.name}</span>
                        <span style={styles.dragHandle} title="Drag to move">
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                            <circle cx="5" cy="5" r="2"/>
                            <circle cx="12" cy="5" r="2"/>
                            <circle cx="19" cy="5" r="2"/>
                            <circle cx="5" cy="12" r="2"/>
                            <circle cx="12" cy="12" r="2"/>
                            <circle cx="19" cy="12" r="2"/>
                            <circle cx="5" cy="19" r="2"/>
                            <circle cx="12" cy="19" r="2"/>
                            <circle cx="19" cy="19" r="2"/>
                          </svg>
                        </span>
                      </div>
                      <div style={styles.erTableBody}>
                        {/* Primary Keys */}
                        {pkColumns.map((col, colIdx) => (
                          <div key={`pk-${colIdx}`} style={{...styles.erColumn, ...styles.erColumnPk}}>
                            <span style={styles.erColumnKey}>🔑</span>
                            <span style={styles.erColumnName}>{col.name}</span>
                            <span style={styles.erColumnType}>{col.type}</span>
                          </div>
                        ))}
                        {/* Foreign Keys */}
                        {fkColumns.slice(0, 3).map((col, colIdx) => (
                          <div key={`fk-${colIdx}`} style={{...styles.erColumn, ...styles.erColumnFk}}>
                            <span style={styles.erColumnFkIcon}>↗</span>
                            <span style={styles.erColumnName}>{col.name}</span>
                            <span style={styles.erColumnType}>{col.type}</span>
                          </div>
                        ))}
                        {fkColumns.length > 3 && (
                          <div style={styles.erColumnMore}>+{fkColumns.length - 3} more FK</div>
                        )}
                        {/* Regular columns preview */}
                        {regularColumns.slice(0, 2).map((col, colIdx) => (
                          <div key={`reg-${colIdx}`} style={styles.erColumn}>
                            <span style={styles.erColumnDot}>•</span>
                            <span style={styles.erColumnName}>{col.name}</span>
                            <span style={styles.erColumnType}>{col.type}</span>
                          </div>
                        ))}
                        {regularColumns.length > 2 && (
                          <div style={styles.erColumnMore}>+{regularColumns.length - 2} more columns</div>
                        )}
                      </div>
                      <div style={styles.erTableFooter}>
                        <span>{table.columns.length} columns</span>
                        <span>{table.rowCount || 0} rows</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Legend */}
          <div style={styles.legend}>
            <span style={styles.legendTitle}>Legend:</span>
            <div style={styles.legendItem}>
              <span style={{...styles.legendDot, backgroundColor: '#fbbf24'}}>🔑</span>
              <span>Primary Key</span>
            </div>
            <div style={styles.legendItem}>
              <span style={{...styles.legendDot, backgroundColor: '#60a5fa'}}>↗</span>
              <span>Foreign Key</span>
            </div>
            <div style={styles.legendItem}>
              <span style={styles.legendLine}>- - -</span>
              <span>Relationship</span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

// ============ STYLES ============
const styles = {
  container: {
    minHeight: '100vh',
    backgroundColor: '#f3f4f6',
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  loadingContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100vh',
    color: '#6b7280',
    gap: '16px',
  },
  loadingSpinner: {
    width: '40px',
    height: '40px',
    border: '3px solid #e5e7eb',
    borderTopColor: '#2563eb',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  errorContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100vh',
    color: '#dc2626',
    gap: '16px',
    textAlign: 'center',
    padding: '20px',
  },
  retryButton: {
    padding: '10px 20px',
    backgroundColor: '#2563eb',
    color: 'white',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: '500',
  },
  // Header
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '10px 24px',
    backgroundColor: '#ffffff',
    borderBottom: '1px solid #e5e7eb',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '28px',
  },
  logoSection: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  logo: {
    width: '34px',
    height: '34px',
    backgroundColor: '#2563eb',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'white',
  },
  brandName: {
    fontSize: '16px',
    fontWeight: '600',
    color: '#111827',
  },
  subBrand: {
    fontSize: '12px',
    color: '#6b7280',
    marginLeft: '8px',
    paddingLeft: '8px',
    borderLeft: '1px solid #e5e7eb',
  },
  // Workflow steps
  workflowSteps: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  workflowStep: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: '500',
    color: '#9ca3af',
    backgroundColor: 'transparent',
  },
  stepComplete: {
    color: '#059669',
  },
  stepActive: {
    color: '#2563eb',
    backgroundColor: '#eff6ff',
  },
  stepArrow: {
    color: '#d1d5db',
    fontSize: '16px',
  },
  // Stats
  statsContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
  },
  statCard: {
    minWidth: '70px',
    textAlign: 'center',
  },
  statLabel: {
    fontSize: '10px',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    fontWeight: '600',
    marginBottom: '2px',
  },
  statValue: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: '3px',
  },
  statNumber: {
    fontSize: '20px',
    fontWeight: '700',
    color: '#111827',
    fontFamily: "'Consolas', 'Monaco', monospace",
  },
  statDivider: {
    width: '1px',
    height: '32px',
    backgroundColor: '#e5e7eb',
  },
  // Main Content
  mainContent: {
    display: 'flex',
    height: 'calc(100vh - 57px)',
  },
  // Sidebar
  sidebar: {
    width: '320px',
    backgroundColor: '#ffffff',
    borderRight: '1px solid #e5e7eb',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  sidebarHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '16px 16px 12px 16px',
    borderBottom: '1px solid #e5e7eb',
  },
  schemaIcon: {
    width: '36px',
    height: '36px',
    backgroundColor: '#eff6ff',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#2563eb',
  },
  schemaName: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#111827',
    margin: 0,
  },
  schemaSource: {
    fontSize: '11px',
    color: '#6b7280',
  },
  sidebarStats: {
    display: 'flex',
    padding: '12px 16px',
    gap: '24px',
    borderBottom: '1px solid #e5e7eb',
    backgroundColor: '#f9fafb',
  },
  sidebarStatItem: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  sidebarStatValue: {
    fontSize: '18px',
    fontWeight: '700',
    color: '#111827',
    fontFamily: "'Consolas', 'Monaco', monospace",
  },
  sidebarStatLabel: {
    fontSize: '10px',
    color: '#6b7280',
    textTransform: 'uppercase',
  },
  tableListHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '10px 16px',
    fontSize: '11px',
    fontWeight: '600',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    borderBottom: '1px solid #e5e7eb',
  },
  expandAllButton: {
    fontSize: '10px',
    color: '#2563eb',
    backgroundColor: 'transparent',
    border: 'none',
    cursor: 'pointer',
    fontWeight: '500',
  },
  tableList: {
    flex: 1,
    overflowY: 'auto',
  },
  tableItem: {
    borderBottom: '1px solid #f3f4f6',
  },
  tableItemHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '10px 16px',
    cursor: 'pointer',
    transition: 'background-color 0.15s ease',
  },
  tableItemSelected: {
    backgroundColor: '#eff6ff',
  },
  tableItemLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    flex: 1,
    minWidth: 0,
  },
  expandIcon: {
    fontSize: '14px',
    color: '#9ca3af',
    transition: 'transform 0.2s ease',
    width: '14px',
  },
  tableItemName: {
    fontSize: '12px',
    fontWeight: '500',
    color: '#111827',
    fontFamily: "'Consolas', 'Monaco', monospace",
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  columnCount: {
    fontSize: '10px',
    color: '#9ca3af',
    backgroundColor: '#f3f4f6',
    padding: '2px 6px',
    borderRadius: '4px',
    flexShrink: 0,
  },
  columnList: {
    backgroundColor: '#f9fafb',
    borderTop: '1px solid #e5e7eb',
    maxHeight: '200px',
    overflowY: 'auto',
  },
  columnItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '6px 16px 6px 40px',
    fontSize: '11px',
    borderBottom: '1px solid #f3f4f6',
  },
  columnLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  keyIcon: {
    color: '#f59e0b',
    display: 'flex',
    alignItems: 'center',
  },
  fkIcon: {
    color: '#3b82f6',
    display: 'flex',
    alignItems: 'center',
  },
  columnName: {
    fontFamily: "'Consolas', 'Monaco', monospace",
    color: '#374151',
  },
  columnType: {
    fontFamily: "'Consolas', 'Monaco', monospace",
    color: '#9ca3af',
    fontSize: '10px',
  },
  sidebarFooter: {
    padding: '12px 16px',
    borderTop: '1px solid #e5e7eb',
    backgroundColor: '#f9fafb',
  },
  confirmButton: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    padding: '10px 16px',
    backgroundColor: '#2563eb',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'background-color 0.15s ease',
  },
  // Diagram Panel
  diagramPanel: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: '#f3f4f6',
    overflow: 'hidden',
  },
  diagramHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px 20px',
    backgroundColor: '#ffffff',
    borderBottom: '1px solid #e5e7eb',
  },
  diagramTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    fontSize: '14px',
    fontWeight: '600',
    color: '#111827',
    margin: 0,
  },
  diagramActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  resetButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '6px 12px',
    fontSize: '12px',
    fontWeight: '500',
    backgroundColor: '#ffffff',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    color: '#374151',
    cursor: 'pointer',
  },
  exportButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '6px 12px',
    fontSize: '12px',
    fontWeight: '500',
    backgroundColor: '#2563eb',
    border: 'none',
    borderRadius: '6px',
    color: 'white',
    cursor: 'pointer',
  },
  // Canvas
  diagramCanvas: {
    flex: 1,
    overflow: 'auto',
    position: 'relative',
    backgroundColor: '#f8fafc',
    backgroundImage: `
      linear-gradient(to right, #e5e7eb 1px, transparent 1px),
      linear-gradient(to bottom, #e5e7eb 1px, transparent 1px)
    `,
    backgroundSize: '20px 20px',
  },
  canvasInner: {
    position: 'relative',
    transformOrigin: 'top left',
    padding: '40px',
    minWidth: '1400px',
    minHeight: '1000px',
  },
  relationshipSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '2000px',
    height: '1500px',
    pointerEvents: 'none',
    overflow: 'visible',
  },
  // ER Table Cards
  erTableCard: {
    position: 'absolute',
    width: '280px',
    backgroundColor: '#ffffff',
    borderRadius: '8px',
    boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
    border: '1px solid #e5e7eb',
    overflow: 'hidden',
    cursor: 'grab',
    transition: 'box-shadow 0.2s ease, border-color 0.2s ease',
    userSelect: 'none',
  },
  erTableSelected: {
    borderColor: '#2563eb',
    boxShadow: '0 4px 12px rgba(37, 99, 235, 0.15)',
  },
  erTableDragging: {
    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.2)',
    zIndex: 100,
    cursor: 'grabbing',
  },
  erTableHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '10px 12px',
    backgroundColor: '#1e293b',
    color: '#ffffff',
    cursor: 'grab',
  },
  dragHandle: {
    marginLeft: 'auto',
    color: '#64748b',
    display: 'flex',
    alignItems: 'center',
    opacity: 0.6,
  },
  erTableName: {
    fontSize: '11px',
    fontWeight: '600',
    fontFamily: "'Consolas', 'Monaco', monospace",
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  erTableBody: {
    padding: '4px 0',
    maxHeight: '160px',
    overflowY: 'auto',
  },
  erColumn: {
    display: 'flex',
    alignItems: 'center',
    padding: '4px 12px',
    fontSize: '10px',
    gap: '6px',
  },
  erColumnPk: {
    backgroundColor: '#fef3c7',
  },
  erColumnFk: {
    backgroundColor: '#dbeafe',
  },
  erColumnKey: {
    fontSize: '10px',
  },
  erColumnFkIcon: {
    fontSize: '10px',
    color: '#3b82f6',
  },
  erColumnDot: {
    color: '#9ca3af',
    fontSize: '8px',
  },
  erColumnName: {
    flex: 1,
    fontFamily: "'Consolas', 'Monaco', monospace",
    color: '#374151',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  erColumnType: {
    fontFamily: "'Consolas', 'Monaco', monospace",
    color: '#9ca3af',
    fontSize: '9px',
    flexShrink: 0,
  },
  erColumnMore: {
    padding: '4px 12px',
    fontSize: '10px',
    color: '#6b7280',
    fontStyle: 'italic',
  },
  erTableFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '8px 12px',
    backgroundColor: '#f9fafb',
    borderTop: '1px solid #e5e7eb',
    fontSize: '10px',
    color: '#6b7280',
  },
  // Legend
  legend: {
    display: 'flex',
    alignItems: 'center',
    gap: '20px',
    padding: '10px 20px',
    backgroundColor: '#ffffff',
    borderTop: '1px solid #e5e7eb',
    fontSize: '11px',
    color: '#6b7280',
  },
  legendTitle: {
    fontWeight: '600',
    color: '#374151',
  },
  legendItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  legendDot: {
    width: '16px',
    height: '16px',
    borderRadius: '4px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '10px',
  },
  legendLine: {
    letterSpacing: '-2px',
    color: '#94a3b8',
    fontWeight: '700',
  },
};

// Add CSS animation for spinner and custom scrollbars
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
  
  /* Custom scrollbar for ER diagram canvas */
  .er-diagram-scroll::-webkit-scrollbar {
    width: 10px;
    height: 10px;
  }
  
  .er-diagram-scroll::-webkit-scrollbar-track {
    background: #f1f5f9;
    border-radius: 5px;
  }
  
  .er-diagram-scroll::-webkit-scrollbar-thumb {
    background: #cbd5e1;
    border-radius: 5px;
    border: 2px solid #f1f5f9;
  }
  
  .er-diagram-scroll::-webkit-scrollbar-thumb:hover {
    background: #94a3b8;
  }
  
  .er-diagram-scroll::-webkit-scrollbar-corner {
    background: #f1f5f9;
  }
  
  /* Prevent text selection during drag */
  .er-diagram-scroll.dragging {
    cursor: grabbing !important;
    user-select: none;
  }
  
  .er-diagram-scroll.dragging * {
    cursor: grabbing !important;
  }
`;
document.head.appendChild(styleSheet);
