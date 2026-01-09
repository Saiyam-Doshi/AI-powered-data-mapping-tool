import React, { useState, useMemo, useEffect } from 'react';

// ============ API CONFIGURATION ============
const API_BASE_URL = 'http://localhost:8000';

export default function DataMappingPlatform() {
  // State management
  const [selectedTableName, setSelectedTableName] = useState('');
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [chatLoading, setChatLoading] = useState(false);
  const [error, setError] = useState(null);
  
  // Data from backend
  const [metadata, setMetadata] = useState(null);
  const [allMappings, setAllMappings] = useState([]);
  const [editingRow, setEditingRow] = useState(null);

  // Load data on mount
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Load all data from backend
      const response = await fetch(`${API_BASE_URL}/api/phase35/data`);
      const data = await response.json();
      
      if (data.status === 'success') {
        setAllMappings(data.mappings);
        setMetadata(data.metadata);
        
        // Set initial table selection
        if (data.metadata.all_tables && data.metadata.all_tables.length > 0) {
          setSelectedTableName(data.metadata.all_tables[0]);
        }
        
        // Initialize chat with welcome message
        setMessages([
          { 
            id: 1, 
            type: 'assistant', 
            text: `AI Mapping Assistant initialized. I've loaded ${data.metadata.total_mappings} mappings across ${data.metadata.tables_mapped} tables. Average confidence: ${Math.round(data.metadata.average_confidence * 100)}%. How can I help you understand the mappings?` 
          }
        ]);
      } else {
        setError(data.message || 'No data available');
      }
      
      setLoading(false);
    } catch (err) {
      console.error('Error loading data:', err);
      setError('Failed to load data. Make sure the backend is running on port 8000.');
      setLoading(false);
    }
  };

  // Get tables with statistics
  const tablesWithStats = useMemo(() => {
    if (!metadata || !metadata.all_tables) return [];
    
    return metadata.all_tables.map(tableName => {
      const stats = metadata.table_statistics[tableName] || {};
      return {
        name: tableName,
        totalColumns: stats.total_columns || 0,
        mappedCount: stats.mapped_count || 0,
        unmappedCount: stats.unmapped_count || 0,
        avgConfidence: stats.average_confidence || 0,
        percentMapped: stats.total_columns > 0 
          ? Math.round((stats.mapped_count / stats.total_columns) * 100) 
          : 0
      };
    });
  }, [metadata]);

  // Get current table stats
  const currentTable = tablesWithStats.find(t => t.name === selectedTableName) || tablesWithStats[0] || {};

  // Get mappings for selected table
  const currentMappings = useMemo(() => {
    return allMappings.filter(m => m.target_table === selectedTableName);
  }, [selectedTableName, allMappings]);

  // Calculate overall stats
  const tablesWithMappings = tablesWithStats.filter(t => t.mappedCount > 0).length;

  const handleSendMessage = async () => {
    if (!inputMessage.trim()) return;
    
    const userMessage = { id: Date.now(), type: 'user', text: inputMessage };
    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');
    setChatLoading(true);
    
    try {
      const response = await fetch(`${API_BASE_URL}/api/phase35/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: inputMessage,
          conversation_history: messages.map(m => ({ role: m.type, content: m.text })),
          selected_table: selectedTableName
        })
      });
      
      const data = await response.json();
      
      if (data.message) {
        setMessages(prev => [...prev, { 
          id: Date.now(), 
          type: 'assistant', 
          text: data.message,
          sources: data.sources_used
        }]);
      }
    } catch (err) {
      console.error('Chat error:', err);
      setMessages(prev => [...prev, { 
        id: Date.now(), 
        type: 'assistant', 
        text: 'Sorry, I encountered an error. Please make sure the backend is running.' 
      }]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleEditRow = (mapping) => {
    setEditingRow({
      target_table: mapping.target_table,
      target_column: mapping.target_column,
      source_table: mapping.source_table || '',
      source_column: mapping.source_column || '',
      transformation_required: mapping.transformation_required || '',
      confidence_score: mapping.confidence_score || ''
    });
  };

  const handleSaveEdit = async () => {
    if (!editingRow) return;
    
    try {
      const response = await fetch(`${API_BASE_URL}/api/phase35/mapping`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingRow)
      });
      
      const data = await response.json();
      
      if (data.status === 'success') {
        // Update local state
        setAllMappings(prev => prev.map(m => 
          m.target_table === editingRow.target_table && m.target_column === editingRow.target_column
            ? { ...m, ...editingRow }
            : m
        ));
        setEditingRow(null);
      }
    } catch (err) {
      console.error('Error saving edit:', err);
      alert('Failed to save changes');
    }
  };

  if (loading) {
    return (
      <div style={styles.loadingContainer}>
        <div style={styles.loadingSpinner}></div>
        <p>Loading mappings data...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={styles.errorContainer}>
        <h2>⚠️ Error Loading Data</h2>
        <p>{error}</p>
        <button onClick={loadData} style={styles.retryButton}>Retry</button>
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
            <span style={styles.brandName}>Aris Data Mapper</span>
          </div>
          
          {/* Table Selector Dropdown */}
          <div style={styles.tableSelector}>
            <label style={styles.selectorLabel}>Target Table:</label>
            <select 
              style={styles.dropdown}
              value={selectedTableName}
              onChange={(e) => setSelectedTableName(e.target.value)}
            >
              {tablesWithStats.map(table => (
                <option key={table.name} value={table.name}>
                  {table.name} ({table.percentMapped}%)
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Mapping Statistics */}
        <div style={styles.statsContainer}>
          <div style={styles.statCard}>
            <div style={styles.statLabel}>Current Table</div>
            <div style={styles.statValue}>
              <span style={{
                ...styles.statNumber, 
                color: currentTable.percentMapped === 100 ? '#059669' : currentTable.percentMapped > 0 ? '#d97706' : '#dc2626'
              }}>
                {currentTable.percentMapped || 0}%
              </span>
              <span style={styles.statUnit}>mapped</span>
            </div>
            <div style={styles.progressBar}>
              <div style={{
                ...styles.progressFill, 
                width: `${currentTable.percentMapped || 0}%`, 
                backgroundColor: currentTable.percentMapped === 100 ? '#059669' : currentTable.percentMapped > 0 ? '#d97706' : '#dc2626'
              }}></div>
            </div>
          </div>

          <div style={styles.statDivider}></div>

          <div style={styles.statCard}>
            <div style={styles.statLabel}>Tables with Mappings</div>
            <div style={styles.statValue}>
              <span style={styles.statNumber}>{tablesWithMappings}</span>
              <span style={styles.statUnit}>/ {metadata?.total_tables || 0}</span>
            </div>
            <div style={styles.progressBar}>
              <div style={{...styles.progressFill, width: `${(tablesWithMappings/(metadata?.total_tables || 1))*100}%`, backgroundColor: '#2563eb'}}></div>
            </div>
          </div>

          <div style={styles.statDivider}></div>

          <div style={styles.statCard}>
            <div style={styles.statLabel}>Fields</div>
            <div style={styles.statValue}>
              <span style={{...styles.statNumber, color: '#059669'}}>{currentTable.mappedCount || 0}</span>
              <span style={styles.statUnit}>/ {currentTable.totalColumns || 0}</span>
            </div>
          </div>

          <div style={styles.statDivider}></div>

          <div style={styles.statCard}>
            <div style={styles.statLabel}>Avg Confidence</div>
            <div style={styles.statValue}>
              <span style={{
                ...styles.statNumber,
                color: currentTable.avgConfidence >= 0.85 ? '#059669' : currentTable.avgConfidence > 0 ? '#d97706' : '#9ca3af'
              }}>
                {currentTable.avgConfidence > 0 ? `${Math.round(currentTable.avgConfidence * 100)}%` : '—'}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* ============ MAIN CONTENT AREA ============ */}
      <main style={styles.mainContent}>
        {/* LEFT SIDE - Mapping Workspace */}
        <section style={styles.mappingPanel}>
          <div style={styles.panelHeader}>
            <h2 style={styles.panelTitle}>Field Mappings — {selectedTableName}</h2>
            <div style={styles.panelActions}>
              <button style={styles.actionButton}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="7 10 12 15 17 10"/>
                  <line x1="12" y1="15" x2="12" y2="3"/>
                </svg>
                Export CSV
              </button>
              <button style={{...styles.actionButton, ...styles.primaryButton}}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                Generate dbt
              </button>
            </div>
          </div>

          {/* Scrollable Mapping Table */}
          <div style={styles.tableContainer}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.tableHeaderRow}>
                  <th style={{...styles.th, width: '50px'}}>Status</th>
                  <th style={styles.th}>Target Column</th>
                  <th style={{...styles.th, width: '30px'}}></th>
                  <th style={styles.th}>Source Table</th>
                  <th style={styles.th}>Source Column</th>
                  <th style={styles.th}>Transformation</th>
                  <th style={{...styles.th, width: '80px'}}>Confidence</th>
                  <th style={{...styles.th, width: '60px'}}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {currentMappings.length > 0 ? currentMappings.map((mapping, idx) => (
                  <tr key={idx} style={styles.tableRow}>
                    <td style={styles.td}>
                      <span style={{
                        ...styles.statusBadge,
                        backgroundColor: mapping.source_table ? '#dcfce7' : '#fef3c7',
                        color: mapping.source_table ? '#059669' : '#d97706'
                      }}>
                        {mapping.source_table ? '✓' : '?'}
                      </span>
                    </td>
                    <td style={{...styles.td, ...styles.fieldName}}>{mapping.target_column}</td>
                    <td style={{...styles.td, color: '#9ca3af', fontSize: '16px'}}>←</td>
                    <td style={styles.td}>
                      {mapping.source_table ? (
                        <span style={styles.sourceTable}>{mapping.source_table}</span>
                      ) : (
                        <span style={styles.unmappedText}>—</span>
                      )}
                    </td>
                    <td style={{...styles.td, ...styles.fieldName}}>
                      {mapping.source_column || <span style={styles.unmappedText}>Unmapped</span>}
                    </td>
                    <td style={styles.td}>
                      {mapping.transformation_required ? (
                        <span style={styles.transformBadge} title={mapping.transformation_required}>
                          {mapping.transformation_required.length > 30 
                            ? mapping.transformation_required.substring(0, 30) + '...' 
                            : mapping.transformation_required}
                        </span>
                      ) : (
                        <span style={styles.directMapText}>Direct</span>
                      )}
                    </td>
                    <td style={styles.td}>
                      {mapping.confidence_score ? (
                        <span style={{
                          ...styles.confidenceBadge,
                          backgroundColor: mapping.confidence_score >= 0.9 ? '#dcfce7' : '#dbeafe',
                          color: mapping.confidence_score >= 0.9 ? '#059669' : '#2563eb'
                        }}>
                          {Math.round(mapping.confidence_score * 100)}%
                        </span>
                      ) : (
                        <span style={styles.unmappedText}>—</span>
                      )}
                    </td>
                    <td style={styles.td}>
                      <button 
                        style={styles.editButton} 
                        title="Edit mapping"
                        onClick={() => handleEditRow(mapping)}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                        </svg>
                      </button>
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={8} style={{...styles.td, textAlign: 'center', padding: '40px', color: '#6b7280'}}>
                      No mappings found for this table. Select a table with mappings or use the AI assistant to generate mappings.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* RIGHT SIDE - AI Chatbot */}
        <aside style={styles.chatPanel}>
          <div style={styles.chatHeader}>
            <div style={styles.chatHeaderContent}>
              <div style={styles.aiIcon}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 0 1 7 7h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1H2a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a7 7 0 0 1 7-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 0 1 2-2z"/>
                  <circle cx="7.5" cy="14.5" r="1.5"/>
                  <circle cx="16.5" cy="14.5" r="1.5"/>
                </svg>
              </div>
              <div>
                <h3 style={styles.chatTitle}>AI Mapping Assistant</h3>
                <span style={styles.chatSubtitle}>Ask about mappings, schemas, or transformations</span>
              </div>
            </div>
          </div>

          <div style={styles.chatMessages}>
            {messages.map(msg => (
              <div 
                key={msg.id} 
                style={{
                  ...styles.message,
                  ...(msg.type === 'user' ? styles.userMessage : styles.systemMessage)
                }}
              >
                {msg.text}
                {msg.sources && (
                  <div style={styles.sourcesInfo}>
                    <small>Sources: {msg.sources.join(', ')}</small>
                  </div>
                )}
              </div>
            ))}
            {chatLoading && (
              <div style={{...styles.message, ...styles.systemMessage}}>
                <div style={styles.typingIndicator}>
                  <span></span><span></span><span></span>
                </div>
              </div>
            )}
          </div>

          <div style={styles.chatInputContainer}>
            <input
              type="text"
              style={styles.chatInput}
              placeholder="Ask about mappings or request changes..."
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
              disabled={chatLoading}
            />
            <button 
              style={{...styles.sendButton, opacity: chatLoading ? 0.5 : 1}} 
              onClick={handleSendMessage}
              disabled={chatLoading}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="22" y1="2" x2="11" y2="13"/>
                <polygon points="22 2 15 22 11 13 2 9 22 2"/>
              </svg>
            </button>
          </div>
        </aside>
      </main>

      {/* Edit Modal */}
      {editingRow && (
        <div style={styles.modalOverlay} onClick={() => setEditingRow(null)}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <h3 style={styles.modalTitle}>Edit Mapping</h3>
            <div style={styles.modalContent}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Target Column</label>
                <input 
                  type="text" 
                  value={editingRow.target_column} 
                  disabled 
                  style={{...styles.input, backgroundColor: '#f3f4f6'}}
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Source Table</label>
                <input 
                  type="text" 
                  value={editingRow.source_table} 
                  onChange={(e) => setEditingRow({...editingRow, source_table: e.target.value})}
                  style={styles.input}
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Source Column</label>
                <input 
                  type="text" 
                  value={editingRow.source_column} 
                  onChange={(e) => setEditingRow({...editingRow, source_column: e.target.value})}
                  style={styles.input}
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Transformation</label>
                <textarea 
                  value={editingRow.transformation_required} 
                  onChange={(e) => setEditingRow({...editingRow, transformation_required: e.target.value})}
                  style={{...styles.input, minHeight: '80px'}}
                />
              </div>
            </div>
            <div style={styles.modalActions}>
              <button onClick={() => setEditingRow(null)} style={styles.cancelButton}>Cancel</button>
              <button onClick={handleSaveEdit} style={styles.saveButton}>Save Changes</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============ STYLES - Professional Light Theme ============
const styles = {
  container: {
    minHeight: '100vh',
    backgroundColor: '#ffffff',
    color: '#1f2937',
    fontFamily: "'Segoe UI', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif",
  },
  loadingContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    gap: '20px',
  },
  loadingSpinner: {
    width: '50px',
    height: '50px',
    border: '4px solid #e5e7eb',
    borderTop: '4px solid #2563eb',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  errorContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    gap: '20px',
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
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '10px 24px 10px 24px',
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
  tableSelector: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  selectorLabel: {
    fontSize: '13px',
    color: '#6b7280',
    fontWeight: '500',
  },
  dropdown: {
    padding: '7px 32px 7px 12px',
    fontSize: '13px',
    backgroundColor: '#f9fafb',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    color: '#111827',
    cursor: 'pointer',
    fontFamily: "'Consolas', 'Monaco', monospace",
    appearance: 'none',
    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
    backgroundRepeat: 'no-repeat',
    backgroundPosition: 'right 10px center',
    minWidth: '280px',
  },
  statsContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    marginLeft: 'auto',
    paddingLeft: '40px',
  },
  statCard: {
    minWidth: '110px',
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
    gap: '3px',
  },
  statNumber: {
    fontSize: '20px',
    fontWeight: '700',
    color: '#111827',
    fontFamily: "'Consolas', 'Monaco', monospace",
  },
  statUnit: {
    fontSize: '12px',
    color: '#6b7280',
  },
  progressBar: {
    height: '3px',
    backgroundColor: '#e5e7eb',
    borderRadius: '2px',
    marginTop: '4px',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: '2px',
    transition: 'width 0.3s ease',
  },
  statDivider: {
    width: '1px',
    height: '32px',
    backgroundColor: '#e5e7eb',
  },
  mainContent: {
    display: 'flex',
    height: 'calc(100vh - 65px)',
  },
  mappingPanel: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: '#ffffff',
    borderRight: '1px solid #e5e7eb',
  },
  panelHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px 24px',
    backgroundColor: '#f9fafb',
    borderBottom: '1px solid #e5e7eb',
  },
  panelTitle: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#111827',
    margin: 0,
  },
  panelActions: {
    display: 'flex',
    gap: '10px',
  },
  actionButton: {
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
    transition: 'all 0.15s ease',
  },
  primaryButton: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
    color: 'white',
  },
  tableContainer: {
    flex: 1,
    overflow: 'auto',
    padding: '12px 24px',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '13px',
  },
  tableHeaderRow: {
    backgroundColor: '#f9fafb',
    position: 'sticky',
    top: 0,
    zIndex: 10,
  },
  th: {
    padding: '8px 12px',
    textAlign: 'left',
    fontSize: '10px',
    fontWeight: '600',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    borderBottom: '1px solid #e5e7eb',
    backgroundColor: '#f9fafb',
    whiteSpace: 'nowrap',
  },
  tableRow: {
    borderBottom: '1px solid #f3f4f6',
    transition: 'background-color 0.15s ease',
  },
  td: {
    padding: '10px 12px',
    fontSize: '13px',
    color: '#374151',
    verticalAlign: 'middle',
  },
  fieldName: {
    fontFamily: "'Consolas', 'Monaco', monospace",
    color: '#111827',
    fontWeight: '500',
  },
  statusBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '22px',
    height: '22px',
    borderRadius: '6px',
    fontSize: '11px',
    fontWeight: '600',
  },
  sourceTable: {
    fontSize: '11px',
    color: '#4b5563',
    backgroundColor: '#f3f4f6',
    padding: '3px 7px',
    borderRadius: '4px',
    fontFamily: "'Consolas', 'Monaco', monospace",
  },
  unmappedText: {
    color: '#9ca3af',
    fontStyle: 'italic',
  },
  directMapText: {
    color: '#059669',
    fontSize: '11px',
  },
  transformBadge: {
    fontSize: '11px',
    color: '#7c3aed',
    backgroundColor: '#f3e8ff',
    padding: '3px 7px',
    borderRadius: '4px',
    fontFamily: "'Consolas', 'Monaco', monospace",
  },
  confidenceBadge: {
    padding: '3px 8px',
    borderRadius: '10px',
    fontSize: '11px',
    fontWeight: '600',
    fontFamily: "'Consolas', 'Monaco', monospace",
  },
  editButton: {
    width: '28px',
    height: '28px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    color: '#6b7280',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  chatPanel: {
    width: '380px',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: '#f9fafb',
  },
  chatHeader: {
    padding: '12px 16px',
    backgroundColor: '#ffffff',
    borderBottom: '1px solid #e5e7eb',
  },
  chatHeaderContent: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  aiIcon: {
    width: '36px',
    height: '36px',
    backgroundColor: '#eff6ff',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#2563eb',
  },
  chatTitle: {
    fontSize: '13px',
    fontWeight: '600',
    color: '#111827',
    margin: 0,
  },
  chatSubtitle: {
    fontSize: '11px',
    color: '#6b7280',
  },
  chatMessages: {
    flex: 1,
    padding: '14px',
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  message: {
    padding: '10px 12px',
    borderRadius: '10px',
    fontSize: '12px',
    lineHeight: '1.5',
    maxWidth: '90%',
  },
  systemMessage: {
    backgroundColor: '#ffffff',
    color: '#374151',
    alignSelf: 'flex-start',
    border: '1px solid #e5e7eb',
    borderBottomLeftRadius: '4px',
  },
  userMessage: {
    backgroundColor: '#2563eb',
    color: 'white',
    alignSelf: 'flex-end',
    borderBottomRightRadius: '4px',
  },
  sourcesInfo: {
    marginTop: '6px',
    paddingTop: '6px',
    borderTop: '1px solid #e5e7eb',
    color: '#6b7280',
  },
  typingIndicator: {
    display: 'flex',
    gap: '4px',
  },
  chatInputContainer: {
    padding: '12px 14px',
    backgroundColor: '#ffffff',
    borderTop: '1px solid #e5e7eb',
    display: 'flex',
    gap: '8px',
  },
  chatInput: {
    flex: 1,
    padding: '9px 12px',
    fontSize: '12px',
    backgroundColor: '#f9fafb',
    border: '1px solid #d1d5db',
    borderRadius: '8px',
    color: '#111827',
    outline: 'none',
  },
  sendButton: {
    width: '38px',
    height: '38px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563eb',
    border: 'none',
    borderRadius: '8px',
    color: 'white',
    cursor: 'pointer',
    transition: 'background-color 0.15s ease',
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  modal: {
    backgroundColor: 'white',
    borderRadius: '12px',
    padding: '24px',
    width: '500px',
    maxWidth: '90vw',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
  },
  modalTitle: {
    fontSize: '18px',
    fontWeight: '600',
    color: '#111827',
    marginBottom: '20px',
  },
  modalContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  label: {
    fontSize: '13px',
    fontWeight: '500',
    color: '#374151',
  },
  input: {
    padding: '8px 12px',
    fontSize: '13px',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    color: '#111827',
    outline: 'none',
  },
  modalActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '10px',
    marginTop: '20px',
  },
  cancelButton: {
    padding: '8px 16px',
    fontSize: '13px',
    fontWeight: '500',
    backgroundColor: 'white',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    color: '#374151',
    cursor: 'pointer',
  },
  saveButton: {
    padding: '8px 16px',
    fontSize: '13px',
    fontWeight: '500',
    backgroundColor: '#2563eb',
    border: 'none',
    borderRadius: '6px',
    color: 'white',
    cursor: 'pointer',
  },
};
