import React, { useState, useEffect } from 'react';

const MappingSummaryDashboard = ({ onProceed, onBack }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [metadata, setMetadata] = useState(null);
  const [mappings, setMappings] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    loadMappingData();
  }, []);

  const loadMappingData = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`http://localhost:8000/api/phase35/data?_=${Date.now()}`);
      
      if (!response.ok) {
        throw new Error(`Failed to load mapping data: ${response.statusText}`);
      }

      const data = await response.json();
      setMetadata(data.metadata);
      setMappings(data.mappings);
    } catch (err) {
      console.error('Error loading mapping data:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateMappings = async () => {
    try {
      setIsGenerating(true);
      setError(null);

      const response = await fetch('http://localhost:8000/api/phase35/generate-mappings?batch_size=5', {
        method: 'POST'
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.detail || `Failed to generate mappings: ${response.statusText}`);
      }

      await loadMappingData();
    } catch (err) {
      console.error('Error generating mappings:', err);
      setError(err.message);
    } finally {
      setIsGenerating(false);
    }
  };

  if (loading) {
    return (
      <div style={styles.container}>
        <div style={styles.loadingContainer}>
          <div style={styles.spinner}></div>
          <p style={styles.loadingText}>Loading mapping statistics...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={styles.container}>
        <div style={styles.errorContainer}>
          <div style={styles.errorIcon}>⚠️</div>
          <h2 style={styles.errorTitle}>Error Loading Data</h2>
          <p style={styles.errorMessage}>{error}</p>
          <button style={styles.retryButton} onClick={loadMappingData}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!metadata) {
    return (
      <div style={styles.container}>
        <div style={styles.errorContainer}>
          <p>No mapping data available</p>
        </div>
      </div>
    );
  }

  if ((metadata.total_mappings || 0) === 0) {
    return (
      <div style={styles.container}>
        <div style={styles.header}>
          <div>
            <h1 style={styles.title}>Mapping Summary</h1>
            <p style={styles.subtitle}>Generate AI mappings to proceed to mapping review</p>
          </div>
          <div style={styles.headerActions}>
            {onBack && (
              <button style={styles.backButton} onClick={onBack}>
                ← Back
              </button>
            )}
          </div>
        </div>

        <div style={styles.emptyContainer}>
          <h2 style={styles.emptyTitle}>No mappings found</h2>
          <p style={styles.emptySubtitle}>
            Click below to generate mappings using the latest schema analysis and the Aris target schema.
          </p>

          {error && <p style={styles.emptyError}>{error}</p>}

          <button
            style={styles.generateButton}
            onClick={handleGenerateMappings}
            disabled={isGenerating}
          >
            {isGenerating ? 'Generating…' : 'Generate Mappings'}
          </button>
        </div>
      </div>
    );
  }

  const totalColumns = metadata.total_mappings || 0;
  const mappedColumns = mappings.filter(m => m.confidence_score !== null && m.confidence_score !== undefined).length;
  const unmappedColumns = totalColumns - mappedColumns;
  const mappingPercentage = totalColumns > 0 ? Math.round((mappedColumns / totalColumns) * 100) : 0;
  const avgConfidence = metadata.average_confidence || 0;

  const tableStats = Object.entries(metadata.table_statistics || {}).map(([tableName, stats]) => ({
    name: tableName,
    ...stats
  }));

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Mapping Summary</h1>
          <p style={styles.subtitle}>Review your data mapping statistics before generating documentation</p>
        </div>
        <div style={styles.headerActions}>
          {onBack && (
            <button style={styles.backButton} onClick={onBack}>
              ← Back
            </button>
          )}
          <button
            style={styles.regenerateButton}
            onClick={handleGenerateMappings}
            disabled={isGenerating}
            title="Generates a fresh mappings CSV and reloads the latest results"
          >
            {isGenerating ? 'Regenerating…' : 'Regenerate Mappings'}
          </button>
          <button style={styles.proceedButton} onClick={onProceed}>
            Edit Mappings →
          </button>
        </div>
      </div>

      {/* Overall Statistics Cards */}
      <div style={styles.statsGrid}>
        <div style={styles.statCard}>
          <div style={styles.statIcon}>📊</div>
          <div style={styles.statContent}>
            <div style={styles.statLabel}>Total Tables</div>
            <div style={styles.statValue}>{metadata.total_tables}</div>
          </div>
        </div>

        <div style={styles.statCard}>
          <div style={styles.statIcon}>✓</div>
          <div style={styles.statContent}>
            <div style={styles.statLabel}>Mapped Columns</div>
            <div style={styles.statValue}>{mappedColumns}</div>
            <div style={styles.statSubtext}>of {totalColumns} total</div>
          </div>
        </div>

        <div style={styles.statCard}>
          <div style={styles.statIcon}>📈</div>
          <div style={styles.statContent}>
            <div style={styles.statLabel}>Mapping Progress</div>
            <div style={styles.statValue}>{mappingPercentage}%</div>
            <div style={styles.progressBar}>
              <div style={{...styles.progressFill, width: `${mappingPercentage}%`}}></div>
            </div>
          </div>
        </div>

        <div style={styles.statCard}>
          <div style={styles.statIcon}>🎯</div>
          <div style={styles.statContent}>
            <div style={styles.statLabel}>Avg Confidence</div>
            <div style={styles.statValue}>{Math.round(avgConfidence * 100)}%</div>
            <div style={styles.confidenceBadge}>
              {avgConfidence >= 0.9 ? 'Excellent' : avgConfidence >= 0.7 ? 'Good' : 'Needs Review'}
            </div>
          </div>
        </div>
      </div>

      {/* Table-by-Table Breakdown */}
      <div style={styles.tableSection}>
        <h2 style={styles.sectionTitle}>Table-by-Table Breakdown</h2>
        <div style={styles.tableGrid}>
          {tableStats.map((table, idx) => {
            const tableProgress = table.total_columns > 0 
              ? Math.round((table.mapped_count / table.total_columns) * 100) 
              : 0;
            
            return (
              <div key={idx} style={styles.tableCard}>
                <div style={styles.tableCardHeader}>
                  <div style={styles.tableName}>{table.name}</div>
                  <div style={styles.tableProgress}>{tableProgress}%</div>
                </div>
                
                <div style={styles.tableStats}>
                  <div style={styles.tableStatRow}>
                    <span style={styles.tableStatLabel}>Total Columns:</span>
                    <span style={styles.tableStatValue}>{table.total_columns}</span>
                  </div>
                  <div style={styles.tableStatRow}>
                    <span style={styles.tableStatLabel}>Mapped:</span>
                    <span style={{...styles.tableStatValue, color: '#059669'}}>{table.mapped_count}</span>
                  </div>
                  <div style={styles.tableStatRow}>
                    <span style={styles.tableStatLabel}>Unmapped:</span>
                    <span style={{...styles.tableStatValue, color: '#dc2626'}}>{table.unmapped_count}</span>
                  </div>
                  <div style={styles.tableStatRow}>
                    <span style={styles.tableStatLabel}>Avg Confidence:</span>
                    <span style={styles.tableStatValue}>{Math.round(table.average_confidence * 100)}%</span>
                  </div>
                </div>

                <div style={styles.tableProgressBar}>
                  <div style={{...styles.tableProgressFill, width: `${tableProgress}%`}}></div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer Actions */}
      <div style={styles.footer}>
        <div style={styles.footerInfo}>
          <span style={styles.footerIcon}>ℹ️</span>
          <span style={styles.footerText}>
            Review the statistics above. When ready, click "Edit Mappings" to refine and adjust the AI-generated mappings.
          </span>
        </div>
        <button style={styles.proceedButtonLarge} onClick={onProceed}>
          Edit Mappings →
        </button>
      </div>
    </div>
  );
};

const styles = {
  container: {
    minHeight: '100vh',
    backgroundColor: '#f9fafb',
    padding: '40px',
  },
  emptyContainer: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '32px',
    border: '1px solid #e5e7eb',
    maxWidth: '720px',
    margin: '0 auto',
    textAlign: 'center'
  },
  emptyTitle: {
    fontSize: '22px',
    fontWeight: '700',
    color: '#111827',
    margin: '0 0 12px 0'
  },
  emptySubtitle: {
    fontSize: '14px',
    color: '#6b7280',
    margin: '0 0 16px 0'
  },
  emptyError: {
    fontSize: '13px',
    color: '#dc2626',
    margin: '0 0 16px 0'
  },
  generateButton: {
    padding: '12px 24px',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'background-color 0.15s ease'
  },
  loadingContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '60vh',
    gap: '20px',
  },
  spinner: {
    width: '50px',
    height: '50px',
    border: '4px solid #e5e7eb',
    borderTop: '4px solid #2563eb',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  loadingText: {
    fontSize: '16px',
    color: '#6b7280',
  },
  errorContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '60vh',
    gap: '20px',
  },
  errorIcon: {
    fontSize: '48px',
  },
  errorTitle: {
    fontSize: '24px',
    fontWeight: '600',
    color: '#111827',
    margin: 0,
  },
  errorMessage: {
    fontSize: '14px',
    color: '#6b7280',
    textAlign: 'center',
    maxWidth: '500px',
  },
  retryButton: {
    padding: '10px 24px',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '500',
    cursor: 'pointer',
    transition: 'background-color 0.15s ease',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '40px',
  },
  title: {
    fontSize: '32px',
    fontWeight: '700',
    color: '#111827',
    margin: '0 0 8px 0',
  },
  subtitle: {
    fontSize: '16px',
    color: '#6b7280',
    margin: 0,
  },
  headerActions: {
    display: 'flex',
    gap: '12px',
  },
  backButton: {
    padding: '10px 20px',
    backgroundColor: '#ffffff',
    color: '#374151',
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '500',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  proceedButton: {
    padding: '10px 24px',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '500',
    cursor: 'pointer',
    transition: 'background-color 0.15s ease',
  },
  regenerateButton: {
    padding: '10px 20px',
    backgroundColor: '#ffffff',
    color: '#2563eb',
    border: '1px solid #93c5fd',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.15s ease'
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
    gap: '24px',
    marginBottom: '48px',
  },
  statCard: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '24px',
    border: '1px solid #e5e7eb',
    display: 'flex',
    gap: '16px',
    alignItems: 'flex-start',
    transition: 'box-shadow 0.15s ease',
  },
  statIcon: {
    fontSize: '32px',
    lineHeight: 1,
  },
  statContent: {
    flex: 1,
  },
  statLabel: {
    fontSize: '12px',
    fontWeight: '600',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    marginBottom: '8px',
  },
  statValue: {
    fontSize: '36px',
    fontWeight: '700',
    color: '#111827',
    lineHeight: 1,
    marginBottom: '4px',
  },
  statSubtext: {
    fontSize: '13px',
    color: '#9ca3af',
  },
  progressBar: {
    height: '6px',
    backgroundColor: '#e5e7eb',
    borderRadius: '3px',
    marginTop: '8px',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#2563eb',
    borderRadius: '3px',
    transition: 'width 0.3s ease',
  },
  confidenceBadge: {
    display: 'inline-block',
    fontSize: '11px',
    fontWeight: '600',
    padding: '4px 8px',
    borderRadius: '6px',
    backgroundColor: '#dcfce7',
    color: '#059669',
    marginTop: '4px',
  },
  tableSection: {
    marginBottom: '48px',
  },
  sectionTitle: {
    fontSize: '20px',
    fontWeight: '600',
    color: '#111827',
    marginBottom: '24px',
  },
  tableGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
    gap: '20px',
  },
  tableCard: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '20px',
    border: '1px solid #e5e7eb',
    transition: 'box-shadow 0.15s ease',
  },
  tableCardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '16px',
    paddingBottom: '12px',
    borderBottom: '1px solid #f3f4f6',
  },
  tableName: {
    fontSize: '16px',
    fontWeight: '600',
    color: '#111827',
    fontFamily: "'Consolas', 'Monaco', monospace",
  },
  tableProgress: {
    fontSize: '18px',
    fontWeight: '700',
    color: '#2563eb',
  },
  tableStats: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    marginBottom: '12px',
  },
  tableStatRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tableStatLabel: {
    fontSize: '13px',
    color: '#6b7280',
  },
  tableStatValue: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#111827',
    fontFamily: "'Consolas', 'Monaco', monospace",
  },
  tableProgressBar: {
    height: '4px',
    backgroundColor: '#e5e7eb',
    borderRadius: '2px',
    overflow: 'hidden',
  },
  tableProgressFill: {
    height: '100%',
    backgroundColor: '#2563eb',
    borderRadius: '2px',
    transition: 'width 0.3s ease',
  },
  footer: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '24px',
    border: '1px solid #e5e7eb',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '24px',
  },
  footerInfo: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    flex: 1,
  },
  footerIcon: {
    fontSize: '24px',
  },
  footerText: {
    fontSize: '14px',
    color: '#6b7280',
    lineHeight: '1.5',
  },
  proceedButtonLarge: {
    padding: '14px 32px',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '15px',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'background-color 0.15s ease',
    whiteSpace: 'nowrap',
  },
};

export default MappingSummaryDashboard;
