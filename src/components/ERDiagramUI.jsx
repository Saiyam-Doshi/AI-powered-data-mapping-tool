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
  
  console.log('🔍 Parsing Mermaid diagram...');
  console.log('Total lines:', lines.length);
  console.log('Lines:', lines);
  
  let currentTable = null;
  let inTableBlock = false;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // Skip erDiagram declaration
    if (line.toLowerCase() === 'erdiagram') {
      console.log('✓ Found erDiagram declaration');
      continue;
    }
    
    // Check for table definition start: "tableName {" or "schema.tableName {"
    const tableStartMatch = line.match(/^([\w.]+)\s*\{$/);
    if (tableStartMatch) {
      // Extract just the table name without schema prefix
      const fullName = tableStartMatch[1];
      const tableName = fullName.includes('.') ? fullName.split('.').pop() : fullName;
      console.log('✓ Found table start:', tableName, '(full:', fullName + ')');
      currentTable = {
        name: tableName,
        fullName: fullName,
        columns: [],
        rowCount: 0
      };
      inTableBlock = true;
      continue;
    }
    
    // Check for table definition end: "}"
    if (line === '}' && inTableBlock) {
      if (currentTable) {
        console.log('✓ Completed table:', currentTable.name, 'with', currentTable.columns.length, 'columns');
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
    // Format: table1 ||--o{ table2 : "label" or schema.table1 ||--o{ schema.table2 : "label"
    // or: table1 }o--|| table2 : "label"
    const relationshipMatch = line.match(/^([\w.]+)\s*([|}{o]+--[|}{o]+)\s*([\w.]+)\s*:\s*"?([^"]*)"?$/);
    if (relationshipMatch) {
      const [, fromTableFull, relationType, toTableFull, label] = relationshipMatch;
      
      // Extract just table names without schema prefix
      const fromTable = fromTableFull.includes('.') ? fromTableFull.split('.').pop() : fromTableFull;
      const toTable = toTableFull.includes('.') ? toTableFull.split('.').pop() : toTableFull;
      
      console.log('✓ Found relationship:', fromTable, '->', toTable, '(', label, ')');
      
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
  
  console.log('✅ Parsing complete:', {
    tablesFound: tables.length,
    relationshipsFound: relationships.length,
    tableNames: tables.map(t => t.name)
  });
  
  return { tables, relationships };
}

export default function ERDiagramPlatform({ 
  mermaidDiagram, 
  sourceName, 
  databaseName,
  ddlData,
  onConfirm,
  onStartMapping,
  onBack
}) {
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
  const [showRelationships, setShowRelationships] = useState(true);
  const [schemaConfirmed, setSchemaConfirmed] = useState(false);
  const [mappingLoading, setMappingLoading] = useState(false);
  const canvasRef = useRef(null);

  // Load schema data when mermaidDiagram is provided
  useEffect(() => {
    if (mermaidDiagram) {
      loadSchemaData();
    }
  }, [mermaidDiagram]);

  const loadSchemaData = () => {
    try {
      setLoading(true);
      setError(null);
      
      if (!mermaidDiagram) {
        throw new Error('No Mermaid diagram provided');
      }

      console.log('=== ERDiagramUI Debug ===');
      console.log('Mermaid diagram received:', mermaidDiagram);
      console.log('Mermaid diagram length:', mermaidDiagram?.length);
      console.log('First 500 chars:', mermaidDiagram?.substring(0, 500));

      // Parse the Mermaid script (already generated in Step 1)
      const { tables: mermaidTables, relationships: parsedRelationships } = parseMermaidERDiagram(mermaidDiagram);
      
      console.log('Parsed Mermaid tables:', mermaidTables);
      console.log('Parsed relationships:', parsedRelationships);
      console.log('DDL Data available:', ddlData);
      
      if (mermaidTables.length === 0) {
        console.error('No tables found in Mermaid diagram');
        console.error('Full mermaid diagram:', mermaidDiagram);
        throw new Error('No tables found in Mermaid diagram');
      }
      
      // Merge Mermaid structure with actual DDL data for real column metadata
      let tables = mermaidTables;
      
      if (ddlData && ddlData.tables) {
        console.log('Merging with DDL data for real column metadata...');
        tables = mermaidTables.map(mermaidTable => {
          // Find matching table in DDL data
          const ddlTable = ddlData.tables.find(t => 
            t.name === mermaidTable.name || 
            t.name === mermaidTable.fullName
          );
          
          if (ddlTable) {
            console.log(`✓ Found DDL data for ${mermaidTable.name}:`, ddlTable.columns?.length, 'columns');
            return {
              ...mermaidTable,
              columns: ddlTable.columns || mermaidTable.columns,
              rowCount: ddlTable.rowCount || 0,
              engine: ddlTable.engine || null,
              ddl: ddlTable.ddl || null
            };
          }
          
          console.log(`⚠ No DDL data found for ${mermaidTable.name}, using Mermaid columns`);
          return mermaidTable;
        });
      }
      
      // Create schema data structure
      const schema = {
        name: databaseName || sourceName || 'Database Schema',
        source: sourceName || 'Source Database',
        tables: tables
      };
      
      setSchemaData(schema);
      setRelationships(parsedRelationships);
      
      // Initialize table positions using hierarchical layout
      const positions = {};
      
      // Group tables by prefix (e.g., "connected_account_")
      const tableGroups = {};
      const ungrouped = [];
      
      tables.forEach(table => {
        const parts = table.name.split('_');
        if (parts.length > 2) {
          const prefix = parts.slice(0, 2).join('_'); // e.g., "connected_account"
          if (!tableGroups[prefix]) tableGroups[prefix] = [];
          tableGroups[prefix].push(table);
        } else {
          ungrouped.push(table);
        }
      });
      
      // Layout groups in a hierarchical structure
      let currentY = 50;
      const groupSpacing = 400;
      const tableSpacing = 280;
      
      // Place main/root tables first (tables with no prefix or short names)
      ungrouped.forEach((table, idx) => {
        positions[table.name] = {
          x: 50 + (idx * tableSpacing),
          y: currentY
        };
      });
      
      if (ungrouped.length > 0) currentY += groupSpacing;
      
      // Place grouped tables in rows
      Object.entries(tableGroups).forEach(([prefix, groupTables], groupIdx) => {
        const tablesPerRow = Math.min(4, groupTables.length);
        const rows = Math.ceil(groupTables.length / tablesPerRow);
        
        groupTables.forEach((table, idx) => {
          const row = Math.floor(idx / tablesPerRow);
          const col = idx % tablesPerRow;
          positions[table.name] = {
            x: 50 + (col * tableSpacing),
            y: currentY + (row * 200)
          };
        });
        
        currentY += (rows * 200) + groupSpacing;
      });
      setTablePositions(positions);
      
      setLoading(false);
    } catch (err) {
      console.error('Error loading schema:', err);
      setError(err.message || 'Failed to parse Mermaid diagram');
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

  // Render relationship lines between tables with smart routing
  const renderRelationshipLines = useCallback(() => {
    if (!relationships || Object.keys(tablePositions).length === 0) return null;
    
    return relationships.map((rel, idx) => {
      const fromPos = tablePositions[rel.from];
      const toPos = tablePositions[rel.to];
      if (!fromPos || !toPos) return null;
      
      // Calculate connection points (center of cards)
      const cardWidth = 240;
      const cardHeight = 100;
      const fromX = fromPos.x + cardWidth / 2;
      const fromY = fromPos.y + cardHeight / 2;
      const toX = toPos.x + cardWidth / 2;
      const toY = toPos.y + cardHeight / 2;
      
      const dx = toX - fromX;
      const dy = toY - fromY;
      const distance = Math.sqrt(dx * dx + dy * dy);
      
      // Use bezier curves for smoother, less cluttered lines
      const midX = (fromX + toX) / 2;
      const midY = (fromY + toY) / 2;
      
      // Create control points that route around obstacles
      const controlOffset = Math.min(distance * 0.3, 100);
      const angle = Math.atan2(dy, dx);
      const perpAngle = angle + Math.PI / 2;
      
      // Offset control points perpendicular to the line
      const offsetDirection = (idx % 2 === 0) ? 1 : -1;
      const cx1 = fromX + Math.cos(perpAngle) * controlOffset * offsetDirection;
      const cy1 = fromY + Math.sin(perpAngle) * controlOffset * offsetDirection;
      const cx2 = toX + Math.cos(perpAngle) * controlOffset * offsetDirection;
      const cy2 = toY + Math.sin(perpAngle) * controlOffset * offsetDirection;
      
      // Use cubic bezier for smoother curves
      const path = `M ${fromX} ${fromY} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${toX} ${toY}`;
      
      // Determine if this relationship should be highlighted
      const isHighlighted = selectedTable === rel.from || selectedTable === rel.to;
      
      return (
        <g key={idx} opacity={isHighlighted ? 1 : 0.3}>
          <path
            d={path}
            fill="none"
            stroke={isHighlighted ? "#3b82f6" : "#cbd5e1"}
            strokeWidth={isHighlighted ? "2" : "1.5"}
            strokeDasharray="4,4"
          />
          {/* Arrow marker at end */}
          <circle 
            cx={toX} 
            cy={toY} 
            r="3" 
            fill={isHighlighted ? "#3b82f6" : "#cbd5e1"}
          />
        </g>
      );
    });
  }, [relationships, tablePositions, selectedTable]);

  if (loading) {
    return (
      <div style={styles.loadingContainer}>
        <div style={styles.loadingSpinner}></div>
        <p>Loading schema data from backend...</p>
        <p style={{fontSize: '12px', color: '#9ca3af'}}>Generating ER diagram with AI...</p>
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
          {onBack && (
            <button style={styles.backButton} onClick={onBack} title="Back to Connection">
              ← Back
            </button>
          )}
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

          {/* Action Buttons */}
          <div style={styles.sidebarFooter}>
            {!schemaConfirmed ? (
              <button 
                style={styles.confirmButton} 
                onClick={() => {
                  setSchemaConfirmed(true);
                  if (onConfirm) onConfirm();
                }}
              >
                <span>Confirm Schema</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="9 18 15 12 9 6"/>
                </svg>
              </button>
            ) : (
              <button 
                style={{...styles.startMappingButton, opacity: mappingLoading ? 0.7 : 1}}
                onClick={async () => {
                  setMappingLoading(true);
                  if (onStartMapping) {
                    await onStartMapping();
                  }
                  setMappingLoading(false);
                }}
                disabled={mappingLoading}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
                  <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
                </svg>
                <span>Start Mapping with Aris</span>
                {mappingLoading ? (
                  <div style={styles.buttonSpinner}></div>
                ) : (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
                  </svg>
                )}
              </button>
            )}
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
              <div style={styles.zoomControls}>
                <button 
                  style={styles.zoomButton} 
                  onClick={() => setZoom(prev => Math.min(prev + 0.1, 2))}
                  title="Zoom In"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="8"/>
                    <path d="M21 21l-4.35-4.35"/>
                    <line x1="11" y1="8" x2="11" y2="14"/>
                    <line x1="8" y1="11" x2="14" y2="11"/>
                  </svg>
                </button>
                <span style={styles.zoomLevel}>{Math.round(zoom * 100)}%</span>
                <button 
                  style={styles.zoomButton} 
                  onClick={() => setZoom(prev => Math.max(prev - 0.1, 0.3))}
                  title="Zoom Out"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="8"/>
                    <path d="M21 21l-4.35-4.35"/>
                    <line x1="8" y1="11" x2="14" y2="11"/>
                  </svg>
                </button>
              </div>
              <button 
                style={{...styles.resetButton, backgroundColor: showRelationships ? '#eff6ff' : '#ffffff'}}
                onClick={() => setShowRelationships(!showRelationships)}
                title={showRelationships ? "Hide Relationships" : "Show Relationships"}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M17 18a2 2 0 0 0-2-2H9a2 2 0 0 0-2 2"/>
                  <rect x="3" y="4" width="7" height="7"/>
                  <rect x="14" y="4" width="7" height="7"/>
                  <line x1="6.5" y1="11" x2="6.5" y2="16"/>
                  <line x1="17.5" y1="11" x2="17.5" y2="16"/>
                </svg>
                {showRelationships ? 'Hide' : 'Show'} Links
              </button>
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
                {showRelationships && (
                  <svg style={styles.relationshipSvg}>
                    {renderRelationshipLines()}
                  </svg>
                )}

                {/* Table Cards - Compact with key columns preview */}
                {schemaData?.tables.map((table, idx) => {
                  const pos = tablePositions[table.name] || { x: 0, y: 0 };
                  const pkColumns = table.columns.filter(c => c.isPrimary);
                  const fkColumns = table.columns.filter(c => c.isForeign && !c.isPrimary);
                  
                  return (
                    <div
                      key={idx}
                      style={{
                        ...styles.erTableCard,
                        left: pos.x,
                        top: pos.y,
                        width: '240px',
                        ...(selectedTable === table.name ? styles.erTableSelected : {}),
                        ...(draggingTable === table.name ? styles.erTableDragging : {})
                      }}
                      onMouseDown={(e) => handleTableDragStart(e, table.name)}
                      onTouchStart={(e) => handleTableDragStart(e, table.name)}
                    >
                      {/* Table Header */}
                      <div style={styles.erTableHeaderCompact}>
                        <span style={styles.erTableNameCompact}>{table.name}</span>
                        <button 
                          style={styles.closeButton}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTable(null);
                          }}
                        >×</button>
                      </div>
                      
                      {/* Stats Row */}
                      <div style={styles.erTableStats}>
                        <span style={styles.statItem}>
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <line x1="4" y1="9" x2="20" y2="9"/>
                            <line x1="4" y1="15" x2="20" y2="15"/>
                            <line x1="10" y1="3" x2="8" y2="21"/>
                            <line x1="16" y1="3" x2="14" y2="21"/>
                          </svg>
                          {table.columns.length}
                        </span>
                        <span style={styles.statItem}>
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
                          </svg>
                          {fkColumns.length}
                        </span>
                      </div>
                      
                      {/* Key Columns Preview */}
                      <div style={styles.erTableBody}>
                        {pkColumns.slice(0, 2).map((col, colIdx) => (
                          <div key={`pk-${colIdx}`} style={styles.columnPreview}>
                            <span style={styles.columnName}>{col.name}</span>
                            <div style={styles.columnIcons}>
                              <span style={styles.pkIcon} title="Primary Key">⭐</span>
                              <span style={styles.infoIcon} title={col.type}>ⓘ</span>
                            </div>
                          </div>
                        ))}
                        {fkColumns.slice(0, 1).map((col, colIdx) => (
                          <div key={`fk-${colIdx}`} style={styles.columnPreview}>
                            <span style={styles.columnName}>{col.name}</span>
                            <div style={styles.columnIcons}>
                              <span style={styles.infoIcon} title={col.type}>ⓘ</span>
                            </div>
                          </div>
                        ))}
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
              <span style={{letterSpacing: '-2px', color: '#94a3b8', fontWeight: '700'}}>- - -</span>
              <span>Relationship</span>
            </div>
            <div style={styles.legendItem}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
              </svg>
              <span>Table</span>
            </div>
            <div style={styles.legendItem}>
              <span style={{fontSize: '10px', color: '#6b7280'}}>Ctrl+Scroll to zoom • Click & drag tables</span>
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
    gap: '16px',
  },
  backButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '8px 16px',
    backgroundColor: '#ffffff',
    color: '#374151',
    border: '1px solid #e5e7eb',
    borderRadius: '6px',
    fontSize: '14px',
    fontWeight: '500',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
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
  startMappingButton: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    padding: '10px 16px',
    backgroundColor: '#059669',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  mappingButtonsContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    width: '100%',
  },
  knowledgeBaseButton: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    padding: '10px 16px',
    backgroundColor: '#7c3aed',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    background: 'linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%)',
  },
  buttonSpinner: {
    width: '16px',
    height: '16px',
    border: '2px solid rgba(255, 255, 255, 0.3)',
    borderTop: '2px solid white',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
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
  zoomControls: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '4px 8px',
    backgroundColor: '#f3f4f6',
    borderRadius: '6px',
    border: '1px solid #d1d5db',
  },
  zoomButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '28px',
    height: '28px',
    padding: '0',
    backgroundColor: '#ffffff',
    border: '1px solid #d1d5db',
    borderRadius: '4px',
    color: '#374151',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  zoomLevel: {
    fontSize: '12px',
    fontWeight: '600',
    color: '#374151',
    minWidth: '45px',
    textAlign: 'center',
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
  erTableHeaderCompact: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '10px 12px',
    backgroundColor: '#ffffff',
    borderBottom: '1px solid #e5e7eb',
    cursor: 'grab',
  },
  erTableNameCompact: {
    fontSize: '13px',
    fontWeight: '600',
    color: '#1f2937',
    flex: 1,
    wordBreak: 'break-word',
    lineHeight: '1.3',
  },
  closeButton: {
    width: '20px',
    height: '20px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    border: 'none',
    borderRadius: '4px',
    color: '#9ca3af',
    fontSize: '18px',
    cursor: 'pointer',
    flexShrink: 0,
    marginLeft: '8px',
  },
  erTableStats: {
    display: 'flex',
    gap: '12px',
    padding: '6px 12px',
    backgroundColor: '#f9fafb',
    borderBottom: '1px solid #e5e7eb',
  },
  statItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: '11px',
    color: '#6b7280',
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
    padding: '8px 0',
  },
  columnPreview: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '6px 12px',
    fontSize: '11px',
    borderBottom: '1px solid #f3f4f6',
  },
  columnName: {
    color: '#374151',
    fontFamily: "'Consolas', 'Monaco', monospace",
    flex: 1,
  },
  columnIcons: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
  },
  pkIcon: {
    fontSize: '12px',
    color: '#f59e0b',
  },
  infoIcon: {
    fontSize: '12px',
    color: '#9ca3af',
    cursor: 'help',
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
