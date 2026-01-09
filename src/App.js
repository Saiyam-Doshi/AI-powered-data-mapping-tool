import React, { useState } from 'react';
import { 
  Database, Table2, CheckCircle, Download, ChevronRight, ChevronDown, 
  Loader2, FileCode, Link2, Layers, GitBranch, Zap, RefreshCw,
  FolderOpen, Server, Activity, BarChart3
} from 'lucide-react';
import './styles/App.css';
import { getTargetDDL, getTargetTableNames, getAllTargetDDL } from './config/targetDDL';
import ERDiagramUI from './components/ERDiagramUI';
import DataMappingUI from './components/DataMappingUI';
import DataIntegrationLanding from './components/DataIntegrationLanding';
import MappingSummaryDashboard from './components/MappingSummaryDashboard';


// ============================================================================
// MOCK DATA - Will be replaced with actual API calls
// ============================================================================

const MOCK_DDL_RESULT = {
  tables: [
    {
      name: 'connected_account_subscriptions',
      ddl: `CREATE TABLE connected_account_subscriptions (
  id String,
  connected_account_id String,
  customer String,
  status String,
  \`plan.id\` String,
  \`plan.amount\` Int64,
  \`plan.interval\` String,
  quantity Int32,
  created DateTime,
  start_date DateTime,
  trial_start Nullable(DateTime),
  cancel_at_period_end Boolean,
  discount String
) ENGINE = MergeTree() ORDER BY id`,
      columns: [
        { name: 'id', type: 'String', nullable: false, sample: 'sub_1234567890' },
        { name: 'connected_account_id', type: 'String', nullable: false, sample: 'acct_ABC123' },
        { name: 'customer', type: 'String', nullable: false, sample: 'cus_XYZ789' },
        { name: 'status', type: 'String', nullable: false, sample: 'active' },
        { name: 'plan.id', type: 'String', nullable: true, sample: 'plan_monthly' },
        { name: 'plan.amount', type: 'Int64', nullable: true, sample: '2999' },
        { name: 'plan.interval', type: 'String', nullable: true, sample: 'month' },
        { name: 'quantity', type: 'Int32', nullable: true, sample: '1' },
        { name: 'created', type: 'DateTime', nullable: false, sample: '2024-01-15 10:30:00' },
        { name: 'trial_start', type: 'DateTime', nullable: true, sample: '2024-01-15' },
        { name: 'cancel_at_period_end', type: 'Boolean', nullable: false, sample: 'false' },
        { name: 'discount', type: 'JSON', nullable: true, sample: '{"coupon":{"percent_off":20}}' },
      ],
      rowCount: 45230,
      primaryKey: 'id',
      foreignKeys: [
        { column: 'connected_account_id', references: 'connected_accounts.id' },
        { column: 'customer', references: 'connected_account_customers.id' }
      ]
    },
    {
      name: 'connected_account_customers',
      ddl: `CREATE TABLE connected_account_customers (
  id String,
  connected_account_id String,
  name Nullable(String),
  email Nullable(String),
  created DateTime
) ENGINE = MergeTree() ORDER BY id`,
      columns: [
        { name: 'id', type: 'String', nullable: false, sample: 'cus_XYZ789' },
        { name: 'connected_account_id', type: 'String', nullable: false, sample: 'acct_ABC123' },
        { name: 'name', type: 'String', nullable: true, sample: 'John Smith' },
        { name: 'email', type: 'String', nullable: true, sample: 'john@example.com' },
        { name: 'created', type: 'DateTime', nullable: false, sample: '2024-01-10' },
      ],
      rowCount: 38450,
      primaryKey: 'id',
      foreignKeys: [
        { column: 'connected_account_id', references: 'connected_accounts.id' }
      ]
    },
    {
      name: 'connected_account_charges',
      ddl: `CREATE TABLE connected_account_charges (
  id String,
  connected_account_id String,
  amount Int64,
  currency String,
  status String,
  \`payment_method_details.card.brand\` Nullable(String),
  created DateTime
) ENGINE = MergeTree() ORDER BY id`,
      columns: [
        { name: 'id', type: 'String', nullable: false, sample: 'ch_CHARGE123' },
        { name: 'connected_account_id', type: 'String', nullable: false, sample: 'acct_ABC123' },
        { name: 'amount', type: 'Int64', nullable: false, sample: '5000' },
        { name: 'status', type: 'String', nullable: false, sample: 'succeeded' },
        { name: 'payment_method_details.card.brand', type: 'String', nullable: true, sample: 'visa' },
        { name: 'created', type: 'DateTime', nullable: false, sample: '2024-01-20' },
      ],
      rowCount: 892340,
      primaryKey: 'id',
      foreignKeys: [
        { column: 'connected_account_id', references: 'connected_accounts.id' }
      ]
    },
    {
      name: 'connected_accounts',
      ddl: `CREATE TABLE connected_accounts (
  id String,
  business_profile String,
  charges_enabled Boolean,
  payouts_enabled Boolean,
  created DateTime
) ENGINE = MergeTree() ORDER BY id`,
      columns: [
        { name: 'id', type: 'String', nullable: false, sample: 'acct_ABC123' },
        { name: 'business_profile', type: 'JSON', nullable: true, sample: '{"name":"Acme Corp"}' },
        { name: 'charges_enabled', type: 'Boolean', nullable: false, sample: 'true' },
        { name: 'payouts_enabled', type: 'Boolean', nullable: false, sample: 'true' },
        { name: 'created', type: 'DateTime', nullable: false, sample: '2023-06-01' },
      ],
      rowCount: 1250,
      primaryKey: 'id',
      foreignKeys: []
    }
  ],
  relationships: [
    { from: 'connected_account_subscriptions.connected_account_id', to: 'connected_accounts.id', type: 'many-to-one' },
    { from: 'connected_account_subscriptions.customer', to: 'connected_account_customers.id', type: 'many-to-one' },
    { from: 'connected_account_customers.connected_account_id', to: 'connected_accounts.id', type: 'many-to-one' },
    { from: 'connected_account_charges.connected_account_id', to: 'connected_accounts.id', type: 'many-to-one' }
  ]
};

// All 32 target tables from aris_vsaas_db.sql
// Note: columns array is populated with placeholder objects to enable UI percentage calculations
// The actual column definitions are in targetDDL.js
const MOCK_TARGET_TABLES = [
  { name: 'client_product_subscriptions', description: 'Client product subscriptions', columns: new Array(40).fill({}) },
  { name: 'crm_opportunities', description: 'Sales opportunities', columns: new Array(30).fill({}) },
  { name: 'daily_payment_aggregates', description: 'Daily payment aggregates', columns: new Array(25).fill({}) },
  { name: 'disbursements', description: 'Disbursement transactions', columns: new Array(20).fill({}) },
  { name: 'hardware_lease_payments', description: 'Hardware lease payments', columns: new Array(15).fill({}) },
  { name: 'hardware_leases', description: 'Hardware device leases', columns: new Array(20).fill({}) },
  { name: 'hardware_sales', description: 'Hardware device sales', columns: new Array(18).fill({}) },
  { name: 'implementation_projects', description: 'Implementation projects', columns: new Array(22).fill({}) },
  { name: 'lending_loans', description: 'Merchant capital loans', columns: new Array(25).fill({}) },
  { name: 'lending_monthly_revenue', description: 'Lending monthly revenue', columns: new Array(15).fill({}) },
  { name: 'location_region', description: 'Geographic reference data', columns: new Array(10).fill({}) },
  { name: 'mcc_codes', description: 'Merchant Category Codes', columns: new Array(8).fill({}) },
  { name: 'merchant_locations', description: 'Merchant locations', columns: new Array(30).fill({}) },
  { name: 'merchant_sub_mids', description: 'Sub-merchant IDs', columns: new Array(12).fill({}) },
  { name: 'monthly_payment_residuals', description: 'Monthly payment residuals', columns: new Array(20).fill({}) },
  { name: 'monthly_residual_mid_details', description: 'Monthly residual details', columns: new Array(18).fill({}) },
  { name: 'monthly_subscription_revenue', description: 'Monthly subscription revenue', columns: new Array(16).fill({}) },
  { name: 'payment_devices', description: 'Payment devices/terminals', columns: new Array(22).fill({}) },
  { name: 'platform_clients', description: 'Platform clients', columns: new Array(35).fill({}) },
  { name: 'platform_processor_relationships', description: 'Platform-processor relationships', columns: new Array(12).fill({}) },
  { name: 'platform_product_catalog', description: 'Product catalog', columns: new Array(20).fill({}) },
  { name: 'platforms', description: 'Product platforms', columns: new Array(15).fill({}) },
  { name: 'processors', description: 'Payment processors', columns: new Array(18).fill({}) },
  { name: 'product_bundles', description: 'Product bundles', columns: new Array(14).fill({}) },
  { name: 'product_revenue', description: 'Product revenue', columns: new Array(16).fill({}) },
  { name: 'saas_clients_unattached', description: 'SaaS clients without payments', columns: new Array(20).fill({}) },
  { name: 'saas_company', description: 'SaaS company entity', columns: new Array(12).fill({}) },
  { name: 'sales_teams', description: 'Sales team members', columns: new Array(15).fill({}) },
  { name: 'vsaas_entity_directory', description: 'Entity directory', columns: new Array(25).fill({}) },
  { name: 'vsaas_performance_snapshot', description: 'Performance snapshot', columns: new Array(30).fill({}) },
  { name: 'vsaas_relationship_map', description: 'Relationship graph', columns: new Array(18).fill({}) },
  { name: 'vsaas_search_index', description: 'Search index', columns: new Array(20).fill({}) },
];

// Generate AI mappings based on target table
const generateMappings = (tableName) => {
  const mappingRules = {
    'client_product_subscriptions': [
      { destination: 'subscription_id', source: 'connected_account_subscriptions.id', transform: null, confidence: 0.98, reasoning: 'Direct ID mapping - field names indicate same entity' },
      { destination: 'client_id', source: 'connected_account_subscriptions.customer', transform: null, confidence: 0.95, reasoning: 'Stripe uses "customer" for client identifier' },
      { destination: 'client_name', source: 'connected_account_customers.name', transform: { type: 'coalesce', expression: "COALESCE(customers.name, 'Unknown')" }, confidence: 0.88, reasoning: 'Name from joined customers table with null handling' },
      { destination: 'subscription_status', source: 'connected_account_subscriptions.status', transform: { type: 'value_map', expression: "CASE status WHEN 'trialing' THEN 'trial' WHEN 'canceled' THEN 'cancelled' ELSE status END" }, confidence: 0.92, reasoning: 'Status values need normalization to canonical values' },
      { destination: 'monthly_fee', source: 'connected_account_subscriptions.plan.amount', transform: { type: 'expression', expression: "toDecimal32(plan_amount / 100.0, 2)" }, confidence: 0.85, reasoning: 'Convert cents to dollars with decimal type' },
      { destination: 'monthly_recurring_revenue', source: 'connected_account_subscriptions.plan.amount', transform: { type: 'expression', expression: "toDecimal32(plan_amount / 100.0 * COALESCE(quantity, 1), 2)" }, confidence: 0.78, reasoning: 'MRR = monthly fee × quantity, may need interval normalization' },
      { destination: 'subscription_date', source: 'connected_account_subscriptions.start_date', transform: { type: 'date_parse', expression: "toDate(parseDateTimeBestEffort(start_date))" }, confidence: 0.95, reasoning: 'Date parsing with ClickHouse functions' },
      { destination: 'is_trial', source: 'connected_account_subscriptions.status', transform: { type: 'derived', expression: "IF(status = 'trialing' OR trial_start IS NOT NULL, 1, 0)" }, confidence: 0.90, reasoning: 'Derived boolean from trial indicators' },
      { destination: 'auto_renew', source: 'connected_account_subscriptions.cancel_at_period_end', transform: { type: 'expression', expression: "IF(cancel_at_period_end = 'true', 0, 1)" }, confidence: 0.88, reasoning: 'Boolean negation - cancel_at_period_end=false means auto_renew' },
      { destination: 'discount_percentage', source: 'connected_account_subscriptions.discount', transform: { type: 'json_extract', expression: "JSONExtractFloat(discount, 'coupon', 'percent_off')" }, confidence: 0.82, reasoning: 'Extract from nested JSON coupon structure' },
      { destination: 'platform_id', source: null, transform: { type: 'constant', expression: "'platform_stripe'" }, confidence: 1.00, reasoning: 'Constant value - Aris platform concept not in Stripe' },
      { destination: 'created_at', source: 'connected_account_subscriptions.created', transform: { type: 'date_parse', expression: "parseDateTimeBestEffort(created)" }, confidence: 0.95, reasoning: 'Direct timestamp mapping' },
    ],
    'platform_clients': [
      { destination: 'client_id', source: 'connected_accounts.id', transform: null, confidence: 0.98, reasoning: 'Direct ID mapping' },
      { destination: 'client_name', source: 'connected_accounts.business_profile', transform: { type: 'json_extract', expression: "JSONExtractString(business_profile, 'name')" }, confidence: 0.85, reasoning: 'Extract business name from JSON' },
      { destination: 'mcc_code', source: 'connected_accounts.business_profile', transform: { type: 'json_extract', expression: "JSONExtractString(business_profile, 'mcc')" }, confidence: 0.90, reasoning: 'MCC from business profile' },
      { destination: 'status', source: 'connected_accounts.charges_enabled', transform: { type: 'derived', expression: "IF(charges_enabled, 'active', 'inactive')" }, confidence: 0.82, reasoning: 'Derive status from enabled flags' },
      { destination: 'platform_id', source: null, transform: { type: 'constant', expression: "'platform_stripe'" }, confidence: 1.00, reasoning: 'Constant value' },
      { destination: 'created_at', source: 'connected_accounts.created', transform: { type: 'date_parse', expression: "parseDateTimeBestEffort(created)" }, confidence: 0.95, reasoning: 'Timestamp mapping' },
    ],
    'daily_payment_aggregates': [
      { destination: 'aggregate_date', source: 'connected_account_charges.created', transform: { type: 'date_parse', expression: "toDate(created)" }, confidence: 0.98, reasoning: 'Group by date from timestamp' },
      { destination: 'client_id', source: 'connected_account_charges.connected_account_id', transform: null, confidence: 0.95, reasoning: 'Account ID = client ID' },
      { destination: 'card_network', source: 'connected_account_charges.payment_method_details.card.brand', transform: { type: 'coalesce', expression: "COALESCE(brand, 'unknown')" }, confidence: 0.92, reasoning: 'Card brand with null handling' },
      { destination: 'transaction_count', source: 'connected_account_charges', transform: { type: 'aggregation', expression: "countIf(status = 'succeeded')" }, confidence: 0.95, reasoning: 'Count successful transactions' },
      { destination: 'gross_volume', source: 'connected_account_charges.amount', transform: { type: 'aggregation', expression: "sumIf(amount, status = 'succeeded') / 100.0" }, confidence: 0.92, reasoning: 'Sum amounts, convert cents' },
      { destination: 'avg_ticket_size', source: 'connected_account_charges.amount', transform: { type: 'aggregation', expression: "avgIf(amount, status = 'succeeded') / 100.0" }, confidence: 0.90, reasoning: 'Average amount' },
      { destination: 'platform_id', source: null, transform: { type: 'constant', expression: "'platform_stripe'" }, confidence: 1.00, reasoning: 'Constant' },
    ]
  };
  return mappingRules[tableName] || [];
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

const getConfidenceClass = (confidence) => {
  if (confidence >= 0.9) return 'high';
  if (confidence >= 0.8) return 'good';
  if (confidence >= 0.7) return 'medium';
  return 'low';
};

// ============================================================================
// MAIN APP COMPONENT
// ============================================================================

function App() {
  // State
  const [currentStep, setCurrentStep] = useState(1);
  const [connectionConfig, setConnectionConfig] = useState({
    host: 'localhost',
    port: '8123',
    database: 'Stripe_Staging_V2',
    username: 'default',
    password: ''
  });
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [ddlData, setDdlData] = useState(null);
  const [erDiagramConfirmed, setErDiagramConfirmed] = useState(false);
  const [selectedTargetTable, setSelectedTargetTable] = useState(null);
  const [mappings, setMappings] = useState({});
  const [mappingsConfirmed, setMappingsConfirmed] = useState(false);
  const [isGeneratingMappings, setIsGeneratingMappings] = useState(false);
  const [expandedTables, setExpandedTables] = useState({});
  const [generatedFiles, setGeneratedFiles] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [expandedFiles, setExpandedFiles] = useState({});
  const [mermaidDiagram, setMermaidDiagram] = useState(null);
  const [schemaAnalysis, setSchemaAnalysis] = useState(null);
  const [isGeneratingERDiagram, setIsGeneratingERDiagram] = useState(false);
  const [erDiagramError, setErDiagramError] = useState(null);
  
  // Phase 3 mapping state
  const [editingRow, setEditingRow] = useState(null);
  const [editData, setEditData] = useState({});
  const [unsavedCount, setUnsavedCount] = useState(0);
  const [mappingPhase, setMappingPhase] = useState('initial'); // 'initial', 'loading', 'select_table', 'show_mappings'
  
  // Steps definition
  const steps = [
    { id: 1, name: 'Connect Source', icon: Database },
    { id: 2, name: 'ER Diagram', icon: Layers },
    { id: 3, name: 'Summary', icon: BarChart3 },
    { id: 4, name: 'Edit Mapping', icon: GitBranch },
    { id: 5, name: 'Generate dbt', icon: FileCode }
  ];

  // State for connection error
  const [connectionError, setConnectionError] = useState(null);
  const [serverVersion, setServerVersion] = useState(null);

  // Handler: Connect and extract DDL
  const handleConnect = async () => {
    setIsConnecting(true);
    setConnectionError(null);
    
    try {
      const connectionPayload = {
        database_type: 'clickhouse',
        host: connectionConfig.host,
        port: parseInt(connectionConfig.port),
        database: connectionConfig.database,
        username: connectionConfig.username,
        password: connectionConfig.password,
        use_ssl: false
      };
      
      // Step 1: Test connection
      const testResponse = await fetch('http://localhost:8000/api/connections/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(connectionPayload)
      });
      
      const testData = await testResponse.json();
      
      if (testData.status === 'success') {
        setServerVersion(testData.server_version);
        
        // Step 2: Extract schema (tables and DDL)
        const schemaResponse = await fetch('http://localhost:8000/api/connections/extract-schema', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(connectionPayload)
        });
        
        const schemaData = await schemaResponse.json();
        
        if (schemaData.status === 'success') {
          // Transform backend data to match UI format
          const transformedData = {
            tables: schemaData.tables.map(table => ({
              name: table.name,
              engine: table.engine,
              ddl: table.ddl,
              columns: table.columns,
              rowCount: 0, // Backend doesn't provide row count yet
              primaryKey: 'id', // Could be extracted from DDL
              foreignKeys: [] // Could be extracted from DDL
            })),
            relationships: [] // Could be derived from foreign keys
          };
          
          setDdlData(transformedData);
          setIsConnected(true);
        } else {
          setConnectionError('Failed to extract schema');
        }
      } else {
        setConnectionError(testData.message || 'Connection failed');
      }
    } catch (error) {
      console.error('Connection error:', error);
      setConnectionError(
        error.message === 'Failed to fetch' 
          ? 'Cannot reach backend server. Is it running on http://localhost:8000?' 
          : error.message
      );
    } finally {
      setIsConnecting(false);
    }
  };

  // Handler: Disconnect
  const handleDisconnect = () => {
    setIsConnected(false);
    setDdlData(null);
    setErDiagramConfirmed(false);
    setMappings({});
    setMappingsConfirmed(false);
    setGeneratedFiles(null);
    setCurrentStep(1);
    setConnectionError(null);
    setServerVersion(null);
  };

  // Handler: Generate ER Diagram
  const handleGenerateERDiagram = async (providedDdlData = null) => {
    setIsGeneratingERDiagram(true);
    setErDiagramError(null);
    
    try {
      // Use provided data or fall back to state
      const dataToUse = providedDdlData || ddlData;
      
      // Check if ddlData exists
      if (!dataToUse || !dataToUse.tables || dataToUse.tables.length === 0) {
        console.error('❌ No DDL data available');
        setErDiagramError('No table data available. Please connect to database first.');
        setIsGeneratingERDiagram(false);
        return;
      }
      
      // Combine all DDL scripts from tables
      const ddlScript = dataToUse.tables.map(table => table.ddl).join('\n\n');
      
      console.log('📊 DDL Data:', {
        tableCount: dataToUse.tables.length,
        tables: dataToUse.tables.map(t => t.name),
        ddlLength: ddlScript.length
      });
      
      const endpoint = 'http://localhost:8000/api/er-diagram/generate';
      
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ddl_script: ddlScript,
          source_name: connectionConfig.database,
          ddl_data: dataToUse  // Pass structured DDL data for FK extraction
        })
      });
      
      const data = await response.json();
      
      if (data.status === 'success') {
        setMermaidDiagram(data.mermaid_diagram);
        setSchemaAnalysis(data.schema_analysis);
      } else {
        throw new Error(data.detail || 'Failed to generate ER diagram');
      }
    } catch (error) {
      console.error('Error generating ER diagram:', error);
      setErDiagramError(
        error.message === 'Failed to fetch' 
          ? 'Cannot reach backend server. Is it running on http://localhost:8000?' 
          : error.message
      );
    } finally {
      setIsGeneratingERDiagram(false);
    }
  };

  // Handler: Confirm ER Diagram
  const handleConfirmERDiagram = () => {
    setErDiagramConfirmed(true);
    setCurrentStep(3);
  };

  // Handler: Generate AI Mappings
  const handleGenerateMappings = async (tableName) => {
    setIsGeneratingMappings(true);
    await new Promise(resolve => setTimeout(resolve, 1500));
    const newMappings = generateMappings(tableName);
    setMappings(prev => ({ ...prev, [tableName]: newMappings }));
    setIsGeneratingMappings(false);
  };

  // Handler: Confirm Mappings
  const handleConfirmMappings = () => {
    setMappingsConfirmed(true);
    setCurrentStep(4);
  };

  // Phase 3 Editing Handlers
  const startEdit = (tableName, columnName) => {
    const mapping = mappings[tableName]?.find(m => m.destination === columnName);
    setEditingRow(`${tableName}_${columnName}`);
    setEditData({
      sourceTable: mapping?.source?.split('.')[0] || '',
      sourceColumn: mapping?.source?.split('.')[1] || '',
      transformation: mapping?.transform?.expression || '',
      joins: '', // TODO: Extract from mapping if needed
      reasoning: mapping?.reasoning || ''
    });
  };

  const cancelEdit = () => {
    setEditingRow(null);
    setEditData({});
  };

  const saveEdit = (tableName, columnName) => {
    const tableMapping = mappings[tableName] || [];
    const existingIndex = tableMapping.findIndex(m => m.destination === columnName);
    
    const newMapping = {
      destination: columnName,
      source: editData.sourceTable && editData.sourceColumn 
        ? `${editData.sourceTable}.${editData.sourceColumn}` 
        : null,
      transform: editData.transformation ? {
        type: 'custom',
        expression: editData.transformation
      } : null,
      confidence: existingIndex >= 0 ? tableMapping[existingIndex].confidence : 0.80,
      reasoning: editData.reasoning || 'Manually mapped',
      edited: true
    };

    const updatedTableMapping = existingIndex >= 0
      ? tableMapping.map((m, i) => i === existingIndex ? newMapping : m)
      : [...tableMapping, newMapping];

    setMappings(prev => ({
      ...prev,
      [tableName]: updatedTableMapping
    }));

    setUnsavedCount(prev => prev + 1);
    setEditingRow(null);
    setEditData({});
  };

  const handleSourceTableChange = (tableName) => {
    setEditData(prev => ({
      ...prev,
      sourceTable: tableName,
      sourceColumn: '' // Reset column when table changes
    }));
  };

  const updateEditField = (field, value) => {
    setEditData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const startMapping = (tableName, columnName) => {
    setEditingRow(`${tableName}_${columnName}`);
    setEditData({
      sourceTable: '',
      sourceColumn: '',
      transformation: '',
      joins: '',
      reasoning: ''
    });
  };

  const exportMappingsCSV = (tableName) => {
    const tableMapping = mappings[tableName] || [];
    const rows = tableMapping.map(m => {
      return [
        tableName,
        m.destination,
        m.source?.split('.')[0] || 'NULL',
        m.source?.split('.')[1] || 'NULL',
        m.transform?.expression || 'NULL',
        'NULL', // joins
        m.reasoning || 'NULL',
        m.confidence || 'NULL'
      ].join('|');
    });
    
    const csv = 'target_table|target_column|source_table|source_column|transformation_required|joins_required|explanation|confidence_score\n' + rows.join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mappings_${tableName}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Handler: Generate dbt Models
  const handleGenerateDBT = async () => {
    setIsGenerating(true);
    await new Promise(resolve => setTimeout(resolve, 2500));
    
    setGeneratedFiles({
      'dbt_project.yml': `name: 'stripe_to_aris'
version: '1.0.0'
config-version: 2
profile: 'aris_clickhouse'

models:
  stripe_to_aris:
    staging:
      +materialized: view
    marts:
      +materialized: incremental
      +incremental_strategy: merge`,

      'models/sources/src_stripe.yml': `version: 2

sources:
  - name: stripe_staging
    database: ${connectionConfig.database}
    schema: default
    tables:
      - name: connected_account_subscriptions
        description: "Stripe subscription data"
        freshness:
          warn_after: {count: 1, period: hour}
          error_after: {count: 6, period: hour}
      - name: connected_account_customers
        description: "Stripe customer data"
      - name: connected_account_charges
        description: "Stripe charge/payment data"
      - name: connected_accounts
        description: "Stripe connected accounts (merchants)"`,

      'models/staging/stg_stripe__subscriptions.sql': `-- Staging: Stripe Subscriptions
-- Generated by Data Mapping Platform
{{ config(materialized='view') }}

SELECT
    id AS subscription_id,
    connected_account_id,
    customer AS customer_id,
    status,
    \`plan.id\` AS plan_id,
    \`plan.amount\` AS plan_amount_cents,
    \`plan.interval\` AS plan_interval,
    quantity,
    created,
    start_date,
    trial_start,
    trial_end,
    cancel_at_period_end,
    discount
FROM {{ source('stripe_staging', 'connected_account_subscriptions') }}`,

      'models/marts/client_product_subscriptions.sql': `-- Mart: Client Product Subscriptions
-- Generated by Data Mapping Platform
-- Mapping Confidence: 89% average

{{ config(
    materialized='incremental',
    unique_key='subscription_id',
    incremental_strategy='merge'
) }}

WITH subs AS (
    SELECT * FROM {{ ref('stg_stripe__subscriptions') }}
    {% if is_incremental() %}
    WHERE created > (SELECT max(created_at) - INTERVAL 1 DAY FROM {{ this }})
    {% endif %}
),

customers AS (
    SELECT * FROM {{ ref('stg_stripe__customers') }}
),

transformed AS (
    SELECT
        -- Primary Key (confidence: 98%)
        subs.subscription_id,
        
        -- Foreign Key (confidence: 95%)
        subs.customer_id AS client_id,
        
        -- Lookup with null handling (confidence: 88%)
        COALESCE(customers.name, 'Unknown') AS client_name,
        
        -- Status normalization (confidence: 92%)
        CASE subs.status
            WHEN 'trialing' THEN 'trial'
            WHEN 'active' THEN 'active'
            WHEN 'canceled' THEN 'cancelled'
            WHEN 'past_due' THEN 'suspended'
            WHEN 'unpaid' THEN 'suspended'
            ELSE subs.status
        END AS subscription_status,
        
        -- Financial: cents to dollars (confidence: 85%)
        toDecimal32(subs.plan_amount_cents / 100.0, 2) AS monthly_fee,
        
        -- MRR calculation (confidence: 78%)
        toDecimal32(
            subs.plan_amount_cents / 100.0 * COALESCE(subs.quantity, 1), 
            2
        ) AS monthly_recurring_revenue,
        
        -- Date parsing (confidence: 95%)
        toDate(parseDateTimeBestEffort(subs.start_date)) AS subscription_date,
        
        -- Derived boolean (confidence: 90%)
        IF(subs.status = 'trialing' OR subs.trial_start IS NOT NULL, 1, 0) AS is_trial,
        
        -- Boolean negation (confidence: 88%)
        IF(subs.cancel_at_period_end = 'true', 0, 1) AS auto_renew,
        
        -- JSON extraction (confidence: 82%)
        JSONExtractFloat(subs.discount, 'coupon', 'percent_off') AS discount_percentage,
        
        -- Constant (confidence: 100%)
        'platform_stripe' AS platform_id,
        
        -- Timestamp (confidence: 95%)
        parseDateTimeBestEffort(subs.created) AS created_at
        
    FROM subs
    LEFT JOIN customers ON subs.customer_id = customers.id
)

SELECT * FROM transformed`,

      'models/marts/schema.yml': `version: 2

models:
  - name: client_product_subscriptions
    description: "Canonical subscription data model for VSaaS analytics"
    columns:
      - name: subscription_id
        description: "Unique subscription identifier"
        tests:
          - unique
          - not_null
      - name: client_id
        description: "Customer/client identifier"
        tests:
          - not_null
          - relationships:
              to: ref('platform_clients')
              field: client_id
      - name: subscription_status
        description: "Normalized status"
        tests:
          - not_null
          - accepted_values:
              values: ['active', 'trial', 'cancelled', 'suspended', 'pending']
      - name: monthly_fee
        description: "Monthly fee in dollars"
        tests:
          - not_null
      - name: monthly_recurring_revenue
        description: "MRR = monthly_fee * quantity"
        tests:
          - not_null
      - name: platform_id
        tests:
          - not_null`
    });
    
    setIsGenerating(false);
  };

  // Handler: Download ZIP
  const handleDownloadZip = () => {
    const content = Object.entries(generatedFiles)
      .map(([name, code]) => `${'='.repeat(70)}\n FILE: ${name}\n${'='.repeat(70)}\n\n${code}`)
      .join('\n\n\n');
    
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dbt_stripe_to_aris.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  // ============================================================================
  // RENDER: STEP 1 - CONNECT SOURCE (Phase 1 UI)
  // ============================================================================
  const renderStep1 = () => (
    <DataIntegrationLanding 
      onComplete={async (data) => {
        console.log('📥 Phase 1 Complete - Data received:', {
          tables: data.ddlData?.tables?.length || 0,
          database: data.connectionConfig.database
        });
        
        // Update connection config with the data from Phase 1
        setConnectionConfig({
          host: data.connectionConfig.host,
          port: data.connectionConfig.port.toString(),
          database: data.connectionConfig.database,
          username: data.connectionConfig.username,
          password: data.connectionConfig.password
        });
        
        // Set DDL data FIRST before generating ER diagram
        setDdlData(data.ddlData);
        setIsConnected(true);
        
        // Move to step 2 first to show loading state
        setCurrentStep(2);
        
        // Pass the data directly to avoid state timing issues
        await handleGenerateERDiagram(data.ddlData);
      }}
    />
  );

  // Old Step 1 render (kept for reference, can be removed)
  const renderStep1Old = () => (
    <div>
      <div className="card">
        <div className="card-header">
          <div className="card-icon cyan">
            <Server size={24} />
          </div>
          <div>
            <h3 className="card-title">ClickHouse Connection</h3>
            <p className="card-subtitle">Connect to extract DDL scripts from source database</p>
          </div>
        </div>

        <div className="form-grid">
          <div className="form-group">
            <label className="form-label">Host</label>
            <input
              type="text"
              className="form-input"
              value={connectionConfig.host}
              onChange={(e) => setConnectionConfig(prev => ({ ...prev, host: e.target.value }))}
              placeholder="localhost"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Port</label>
            <input
              type="text"
              className="form-input"
              value={connectionConfig.port}
              onChange={(e) => setConnectionConfig(prev => ({ ...prev, port: e.target.value }))}
              placeholder="8123"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Database</label>
            <input
              type="text"
              className="form-input"
              value={connectionConfig.database}
              onChange={(e) => setConnectionConfig(prev => ({ ...prev, database: e.target.value }))}
              placeholder="default"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Username</label>
            <input
              type="text"
              className="form-input"
              value={connectionConfig.username}
              onChange={(e) => setConnectionConfig(prev => ({ ...prev, username: e.target.value }))}
              placeholder="default"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              type="password"
              className="form-input"
              value={connectionConfig.password}
              onChange={(e) => setConnectionConfig(prev => ({ ...prev, password: e.target.value }))}
              placeholder="••••••••"
            />
          </div>
        </div>

        <div className="btn-group">
          <button 
            className="btn btn-primary" 
            onClick={handleConnect}
            disabled={isConnecting || isConnected}
          >
            {isConnecting ? (
              <><Loader2 size={18} className="spinning" /> Testing Connection...</>
            ) : isConnected ? (
              <><CheckCircle size={18} /> Connected</>
            ) : (
              <><Link2 size={18} /> Test Connection</>
            )}
          </button>
          {isConnected && (
            <button className="btn btn-secondary" onClick={handleDisconnect}>
              <RefreshCw size={18} /> Disconnect
            </button>
          )}
        </div>

        {/* Connection Error */}
        {connectionError && (
          <div style={{
            marginTop: '16px',
            padding: '16px',
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px'
          }}>
            <div style={{
              width: '40px',
              height: '40px',
              background: 'rgba(239, 68, 68, 0.2)',
              borderRadius: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#f87171'
            }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10"/>
                <line x1="15" y1="9" x2="9" y2="15"/>
                <line x1="9" y1="9" x2="15" y2="15"/>
              </svg>
            </div>
            <div>
              <div style={{ color: '#f87171', fontWeight: '600' }}>Connection Failed</div>
              <div style={{ color: '#94a3b8', fontSize: '13px' }}>{connectionError}</div>
            </div>
          </div>
        )}
      </div>

      {/* Show extracted DDL results */}
      {isConnected && ddlData && (
        <div className="card">
          <div className="success-banner">
            <div className="success-icon">
              <CheckCircle size={24} />
            </div>
            <div className="success-text">
              <h4>Connection Acquired</h4>
              <p>
                Connected to {connectionConfig.database} on {connectionConfig.host}
                {serverVersion && <span> • ClickHouse v{serverVersion}</span>}
              </p>
            </div>
            <button 
              className="btn btn-primary" 
              onClick={async () => {
                await handleGenerateERDiagram();
                setCurrentStep(2);
              }}
              disabled={isGeneratingERDiagram}
              style={{ marginLeft: 'auto' }}
            >
              {isGeneratingERDiagram ? (
                <>
                  <Loader2 size={18} className="spinner" />
                  Generating ER Diagram...
                </>
              ) : (
                <>
                  Generate ER Diagram <ChevronRight size={18} />
                </>
              )}
            </button>
          </div>

          <h4 style={{ marginBottom: '16px', color: '#e2e8f0' }}>
            Extracted Tables ({ddlData.tables.length})
          </h4>
          <div className="table-grid">
            {ddlData.tables.map(table => (
              <div key={table.name} className="table-checkbox selected">
                <input type="checkbox" checked readOnly />
                <div className="table-info">
                  <div className="table-name">{table.name}</div>
                  <div className="table-meta">
                    {table.columns?.length || 0} columns
                    {table.engine && <span> • {table.engine}</span>}
                    {table.rowCount > 0 && <span> • {table.rowCount.toLocaleString()} rows</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  // ============================================================================
  // RENDER: STEP 2 - ER DIAGRAM (Phase 2 Full Page Component)
  // ============================================================================
  const renderStep2 = () => {
    // Phase 2 is a complete standalone page - render it directly
    if (!mermaidDiagram) {
      return (
        <div style={{ 
          minHeight: '100vh', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center',
          backgroundColor: '#f8fafc'
        }}>
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            padding: '48px',
            textAlign: 'center',
            boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)',
            maxWidth: '500px'
          }}>
            <Loader2 size={48} className="spinning" style={{ 
              margin: '0 auto 24px',
              color: '#2563eb'
            }} />
            <h2 style={{ 
              fontSize: '24px', 
              fontWeight: '600', 
              color: '#111827',
              marginBottom: '12px'
            }}>
              {isGeneratingERDiagram ? 'Generating ER Diagram...' : 'Loading ER Diagram...'}
            </h2>
            <p style={{ color: '#6b7280', fontSize: '14px', lineHeight: '1.6' }}>
              {isGeneratingERDiagram 
                ? 'Analyzing your database schema and generating an interactive ER diagram using AI. This may take a few moments.'
                : 'Preparing your ER diagram visualization.'}
            </p>
            {erDiagramError && (
              <div style={{
                marginTop: '24px',
                padding: '16px',
                backgroundColor: '#fef2f2',
                border: '1px solid #fecaca',
                borderRadius: '8px',
                color: '#dc2626',
                fontSize: '13px'
              }}>
                <strong>Error:</strong> {erDiagramError}
              </div>
            )}
          </div>
        </div>
      );
    }

    return (
      <ERDiagramUI
        mermaidDiagram={mermaidDiagram}
        sourceName={connectionConfig.database}
        databaseName={connectionConfig.database}
        ddlData={ddlData}
        onConfirm={handleConfirmERDiagram}
        onStartMapping={handleStartMapping}
        onBack={() => setCurrentStep(1)}
      />
    );
  };

  // Handler: Start mapping process (uses Knowledge Base with AI)
  const handleStartMapping = async () => {
    try {
      console.log('🧠 Starting Knowledge-Based Mapping...');
      console.log('📚 Using AI Knowledge Base with proven patterns for higher accuracy');
      
      // Call the knowledge-based mapping API
      const response = await fetch('http://localhost:8000/api/knowledge-mapping/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          batch_size: 5,
          source_system: 'stripe_connect'
        }),
      });

      const result = await response.json();
      
      if (result.status === 'success') {
        console.log('✅ Knowledge-Based Mapping Complete!');
        console.log(`   📊 Total rows: ${result.total_rows}`);
        console.log(`   ✓ Mapped columns: ${result.mapped_columns}`);
        console.log(`   ✗ Unmapped columns: ${result.unmapped_columns}`);
        console.log(`   📈 Average confidence: ${Math.round(result.average_confidence * 100)}%`);
        
        // Navigate to Step 3 (Summary Dashboard) which will load the new mappings
        setCurrentStep(3);
      } else {
        console.error('Mapping generation failed:', result.message || result);
        alert('Failed to generate mappings. Please check the console for details.');
      }
    } catch (error) {
      console.error('Error starting mapping:', error);
      alert('Failed to start mapping process. Please ensure the backend is running on port 8000.');
    }
  };

  // ============================================================================
  // RENDER: STEP 3 - MAPPING SUMMARY DASHBOARD
  // ============================================================================
  const renderStep3 = () => {
    return (
      <MappingSummaryDashboard 
        onProceed={() => setCurrentStep(4)}
        onBack={() => setCurrentStep(2)}
      />
    );
  };

  // ============================================================================
  // RENDER: STEP 4 - EDIT MAPPING (Phase 3.5 Full Page Component)
  // ============================================================================
  const renderStep4 = () => {
    // Phase 3.5 is a complete standalone page with chatbot
    return <DataMappingUI onBack={() => setCurrentStep(3)} />;
  };

  // ============================================================================
  // RENDER: STEP 3 OLD - MAPPING (BACKUP - NOT USED)
  // ============================================================================
  const renderStep3OLD = () => {
    // Check if all tables have been mapped
    const allTablesMapped = Object.keys(mappings).length === MOCK_TARGET_TABLES.length;
    
    // Helper to truncate text
    const truncate = (text, maxLength = 50) => {
      if (!text || text === 'null' || text === 'NULL') return '-';
      return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
    };

    // Start AI Mapping for all tables - SINGLE API CALL!
    const startAIMapping = async () => {
      setMappingPhase('loading');
      setIsGeneratingMappings(true);
      
      try {
        console.log('🚀 Generating AI mappings for ALL tables in one call...');
        
        // Load target schema YAML file
        const targetYamlResponse = await fetch('/aris_vsaas_target_schema_v2_source_style.yaml');
        const targetSchemaYaml = await targetYamlResponse.text();
        
        console.log('📄 Loaded target schema YAML:', targetSchemaYaml.substring(0, 200) + '...');
        
        // Single API call for ALL tables
        const response = await fetch('http://localhost:8000/api/mapping/generate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            source_schema_yaml: schemaAnalysis || 'No schema analysis available',
            target_schema_yaml: targetSchemaYaml,  // ← YAML target schema!
            batch_size: 5
          })
        });
        
        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.detail || 'Failed to generate mappings');
        }
        
        const data = await response.json();
        console.log(`✅ Generated ${data.total_mapped_fields} mappings across ${data.tables_mapped} tables`);
        console.log('Table statistics:', data.table_statistics);
        console.log('📊 Raw API response:', data);
        console.log('📊 Mappings array:', data.mappings);
        console.log('📊 Mappings count:', data.mappings?.length);
        
        // Group mappings by table
        const allMappings = {};
        
        // Convert API response to internal format grouped by table
        // ONLY include MAPPED columns (confidence_score is not null)
        for (const mapping of data.mappings) {
          // Skip unmapped columns (where confidence_score is null)
          if (mapping.confidence_score === null || mapping.confidence_score === undefined) {
            console.log(`⚠️ Skipping unmapped column: ${mapping.target_table}.${mapping.target_column}`);
            continue;
          }
          
          const tableName = mapping.target_table;
          
          if (!allMappings[tableName]) {
            allMappings[tableName] = [];
          }
          
          allMappings[tableName].push({
            destination: mapping.target_column,
            source: mapping.source_table && mapping.source_column 
              ? `${mapping.source_table}.${mapping.source_column}` 
              : null,
            transform: mapping.transformation_required ? {
              type: 'custom',
              expression: mapping.transformation_required
            } : null,
            confidence: mapping.confidence_score,
            reasoning: mapping.explanation,
            joins: mapping.joins_required
          });
        }
        
        // Add empty arrays for tables with no mappings
        for (const table of MOCK_TARGET_TABLES) {
          if (!allMappings[table.name]) {
            allMappings[table.name] = [];
            console.log(`ℹ️ No mappings found for table: ${table.name}`);
          }
        }
        
        console.log('📊 Final allMappings object:', allMappings);
        console.log('📊 Tables with mappings:', Object.keys(allMappings).filter(t => allMappings[t].length > 0));
        console.log('📊 Total mappings by table:', Object.entries(allMappings).map(([table, maps]) => `${table}: ${maps.length}`));
        
        setMappings(allMappings);
        setMappingPhase('select_table');
        
        // Show success message
        alert(`✅ Successfully generated ${data.total_mapped_fields} mappings across ${data.tables_mapped} tables!\n\nAverage confidence: ${data.average_confidence}`);
        
      } catch (error) {
        console.error('Error generating AI mappings:', error);
        alert(`Error generating mappings: ${error.message}\n\nFalling back to mock data.`);
        
        // Fallback to mock data
        const allMappings = {};
        for (const table of MOCK_TARGET_TABLES) {
          allMappings[table.name] = generateMappings(table.name);
        }
        setMappings(allMappings);
        setMappingPhase('select_table');
      } finally {
        setIsGeneratingMappings(false);
      }
    };
    
    // Note: getTargetDDL is imported from src/config/targetDDL.js

    // Render initial state
    const renderInitial = () => (
      <div className="card">
        <div className="card-header">
          <div className="card-icon orange">
            <GitBranch size={24} />
          </div>
          <div>
            <h3 className="card-title">Phase 3: Field Mapping</h3>
            <p className="card-subtitle">AI-powered automatic field mapping from source to target schemas</p>
          </div>
        </div>
        
        <div style={{ padding: '60px', textAlign: 'center', borderTop: '1px solid #334155' }}>
          <div style={{ fontSize: '64px', marginBottom: '16px' }}>🤖</div>
          <h2 style={{ fontSize: '24px', marginBottom: '12px', fontWeight: '600' }}>Ready to Start AI Mapping</h2>
          <p style={{ color: '#94a3b8', marginBottom: '24px', maxWidth: '600px', marginLeft: 'auto', marginRight: 'auto' }}>
            Click the button below to analyze your source schema and automatically generate 
            field mappings for all target tables with confidence scores.
          </p>
          <button 
            onClick={startAIMapping} 
            className="btn btn-purple" 
            style={{ fontSize: '18px', padding: '16px 32px' }}
          >
            <Zap size={20} /> Start AI Mapping
          </button>
        </div>

        <div style={{ 
          background: 'rgba(6, 182, 212, 0.1)', 
          border: '1px solid #06b6d4', 
          borderRadius: '8px', 
          padding: '16px', 
          marginTop: '24px' 
        }}>
          <div style={{ fontWeight: '600', marginBottom: '8px' }}>ℹ️ What will happen:</div>
          <ol style={{ fontSize: '14px', color: '#94a3b8', paddingLeft: '20px', margin: 0 }}>
            <li>AI will analyze your source schema (Stripe tables)</li>
            <li>AI will generate mappings for all target tables ({MOCK_TARGET_TABLES.length} tables)</li>
            <li>You'll select which table to view from a dropdown</li>
            <li>Review, edit, and confirm mappings for each table</li>
          </ol>
        </div>
      </div>
    );

    // Render loading state
    const renderLoading = () => (
      <div className="card">
        <div style={{ textAlign: 'center', padding: '60px' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>
            <Loader2 size={48} className="spinning" style={{ color: '#8b5cf6' }} />
          </div>
          <div style={{ fontSize: '20px', fontWeight: '600', marginBottom: '8px' }}>
            AI is analyzing schemas and generating mappings...
          </div>
          <div style={{ color: '#94a3b8', fontSize: '14px', marginBottom: '16px' }}>
            This may take 10-30 seconds
          </div>
          <div style={{ color: '#94a3b8', fontSize: '14px' }}>
            Mapping {MOCK_TARGET_TABLES.length} tables: {MOCK_TARGET_TABLES.map(t => t.name).join(', ')}
          </div>
        </div>
      </div>
    );

    // Render table selection
    const renderTableSelection = () => (
      <div className="card">
        <div className="card-header">
          <div className="card-icon green">
            <CheckCircle size={24} />
          </div>
          <div>
            <h3 className="card-title">✓ AI Mapping Complete!</h3>
            <p className="card-subtitle">All tables have been mapped. Select a table to view and edit mappings.</p>
          </div>
        </div>

        <div style={{ marginBottom: '24px' }}>
          <label style={{ display: 'block', fontWeight: '600', marginBottom: '8px', fontSize: '14px', color: '#94a3b8' }}>
            Select Target Table:
          </label>
          <select 
            onChange={(e) => {
              if (e.target.value) {
                setSelectedTargetTable(e.target.value);
                setMappingPhase('show_mappings');
              }
            }}
            style={{ 
              width: '100%', 
              maxWidth: '400px', 
              padding: '12px', 
              background: '#334155', 
              border: '2px solid #475569', 
              borderRadius: '6px', 
              color: '#e2e8f0', 
              fontSize: '16px' 
            }}
          >
            <option value="">Choose a table...</option>
            {MOCK_TARGET_TABLES.map(table => {
              const tableMappings = mappings[table.name] || [];
              const mappedCount = tableMappings.length;
              const totalCount = table.columns.length;
              const percentage = Math.round((mappedCount / totalCount) * 100);
              return (
                <option key={table.name} value={table.name}>
                  {table.name} ({mappedCount}/{totalCount} mapped - {percentage}%)
                </option>
              );
            })}
          </select>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
          {MOCK_TARGET_TABLES.map(table => {
            const tableMappings = mappings[table.name] || [];
            const mappedCount = tableMappings.length;
            const totalCount = table.columns.length;
            const percentage = Math.round((mappedCount / totalCount) * 100);
            return (
              <div key={table.name} style={{ background: '#334155', padding: '20px', borderRadius: '8px', textAlign: 'center' }}>
                <div style={{ fontWeight: '600', marginBottom: '8px', fontSize: '14px' }}>{table.name}</div>
                <div style={{ fontSize: '36px', fontWeight: 'bold', marginBottom: '8px', color: '#06b6d4' }}>
                  {mappedCount}/{totalCount}
                </div>
                <div style={{ color: '#94a3b8', fontSize: '14px' }}>{percentage}% Mapped</div>
              </div>
            );
          })}
        </div>

        <div style={{ 
          background: 'rgba(6, 182, 212, 0.1)', 
          border: '1px solid #06b6d4', 
          borderRadius: '8px', 
          padding: '16px' 
        }}>
          <div style={{ fontWeight: '600', marginBottom: '8px' }}>✓ Mapping Summary:</div>
          <ul style={{ fontSize: '14px', color: '#94a3b8', paddingLeft: '20px', margin: 0 }}>
            {MOCK_TARGET_TABLES.map(table => {
              const tableMappings = mappings[table.name] || [];
              const mappedCount = tableMappings.length;
              const totalCount = table.columns.length;
              const percentage = Math.round((mappedCount / totalCount) * 100);
              return (
                <li key={table.name}>
                  <strong style={{ color: '#06b6d4' }}>{table.name}:</strong> {mappedCount}/{totalCount} columns mapped ({percentage}%)
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    );

    // Render mappings table
    const renderMappings = () => {
      if (!selectedTargetTable) return null;
      
      const targetTable = MOCK_TARGET_TABLES.find(t => t.name === selectedTargetTable);
      const tableMappings = mappings[selectedTargetTable] || [];
      // Count only MAPPED columns (confidence is not null)
      const mappedCount = tableMappings.filter(m => m.confidence).length;
      const unmappedCount = tableMappings.filter(m => !m.confidence).length;

      const renderRow = (mapping) => {
        const columnName = mapping.destination;
        const confClass = mapping.confidence ? getConfidenceClass(mapping.confidence) : '';
        const isEditing = editingRow === `${selectedTargetTable}_${columnName}`;
        
        if (isEditing) {
          const availableColumns = editData.sourceTable 
            ? ddlData?.tables.find(t => t.name === editData.sourceTable)?.columns.map(c => c.name) || []
            : [];
          
          return (
            <tr key={columnName} style={{ background: 'rgba(6, 182, 212, 0.1)', border: '2px solid #06b6d4' }}>
              <td>
                <div style={{ fontWeight: '600' }}>{columnName}</div>
              </td>
              <td>
                <select 
                  onChange={(e) => handleSourceTableChange(e.target.value)} 
                  value={editData.sourceTable}
                  style={{ width: '100%', padding: '8px', background: '#1e293b', border: '1px solid #475569', borderRadius: '4px', color: '#e2e8f0' }}
                >
                  <option value="">Select table...</option>
                  {ddlData?.tables.map(t => (
                    <option key={t.name} value={t.name}>{t.name}</option>
                  ))}
                </select>
              </td>
              <td>
                <select 
                  onChange={(e) => updateEditField('sourceColumn', e.target.value)} 
                  value={editData.sourceColumn}
                  disabled={!editData.sourceTable}
                  style={{ width: '100%', padding: '8px', background: '#1e293b', border: '1px solid #475569', borderRadius: '4px', color: '#e2e8f0' }}
                >
                  <option value="">Select column...</option>
                  {availableColumns.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </td>
              <td>
                <textarea 
                  onChange={(e) => updateEditField('transformation', e.target.value)} 
                  value={editData.transformation}
                  placeholder="SQL transformation..." 
                  rows="2"
                  style={{ 
                    width: '100%', 
                    padding: '8px', 
                    background: '#1e293b', 
                    border: '1px solid #475569', 
                    borderRadius: '4px', 
                    color: '#e2e8f0', 
                    fontSize: '13px', 
                    fontFamily: 'inherit', 
                    resize: 'vertical' 
                  }}
                />
              </td>
              <td>
                <textarea 
                  onChange={(e) => updateEditField('reasoning', e.target.value)} 
                  value={editData.reasoning}
                  placeholder="Business reasoning..." 
                  rows="2"
                  style={{ 
                    width: '100%', 
                    padding: '8px', 
                    background: '#1e293b', 
                    border: '1px solid #475569', 
                    borderRadius: '4px', 
                    color: '#e2e8f0', 
                    fontSize: '13px', 
                    fontFamily: 'inherit', 
                    resize: 'vertical' 
                  }}
                />
              </td>
              <td style={{ textAlign: 'center' }}>-</td>
              <td>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button 
                    onClick={() => saveEdit(selectedTargetTable, columnName)} 
                    className="btn btn-primary" 
                    style={{ padding: '6px 12px', fontSize: '13px' }}
                  >
                    Save
                  </button>
                  <button 
                    onClick={cancelEdit} 
                    className="btn btn-secondary" 
                    style={{ padding: '6px 12px', fontSize: '13px' }}
                  >
                    Cancel
                  </button>
                </div>
              </td>
            </tr>
          );
        }
        
        return (
          <tr key={columnName} className="hover-row">
            <td>
              <div style={{ fontWeight: '600' }}>
                {columnName}
                {mapping.edited && (
                  <span style={{ 
                    display: 'inline-block', 
                    padding: '2px 8px', 
                    borderRadius: '4px', 
                    fontSize: '11px', 
                    fontWeight: '600', 
                    background: '#f59e0b', 
                    color: 'white', 
                    marginLeft: '8px' 
                  }}>EDITED</span>
                )}
              </div>
              <div style={{ fontSize: '12px', color: '#94a3b8' }}>{mapping.reasoning || 'No explanation'}</div>
            </td>
            <td>{mapping.source?.split('.')[0] || '-'}</td>
            <td>{mapping.source?.split('.')[1] || '-'}</td>
            <td style={{ fontSize: '13px' }}>{truncate(mapping.transform?.expression)}</td>
            <td style={{ fontSize: '13px' }}>{truncate(mapping.reasoning)}</td>
            <td style={{ textAlign: 'center' }}>
              {mapping.confidence ? (
                <span className={`confidence-badge ${confClass}`}>
                  {Math.round(mapping.confidence * 100)}%
                </span>
              ) : (
                <span style={{ color: '#ef4444' }}>⚠️ UNMAPPED</span>
              )}
            </td>
            <td>
              <button 
                onClick={() => mapping.confidence ? startEdit(selectedTargetTable, columnName) : startMapping(selectedTargetTable, columnName)} 
                className="btn btn-secondary" 
                style={{ padding: '6px 12px', fontSize: '13px' }}
              >
                {mapping.confidence ? 'Edit' : '+ Add'}
              </button>
            </td>
          </tr>
        );
      };

      return (
        <div>
          <div style={{ marginBottom: '24px' }}>
            <h2 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '8px' }}>
              Field Mapping: {selectedTargetTable}
            </h2>
            <p style={{ color: '#94a3b8' }}>{tableMappings.length} columns total ({mappedCount} mapped, {unmappedCount} unmapped)</p>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
              <button onClick={() => setMappingPhase('select_table')} className="btn btn-secondary">
                ← Change Table
              </button>
              <select 
                onChange={(e) => setSelectedTargetTable(e.target.value)} 
                value={selectedTargetTable}
                style={{ 
                  maxWidth: '300px', 
                  padding: '12px', 
                  background: '#334155', 
                  border: '2px solid #475569', 
                  borderRadius: '6px', 
                  color: '#e2e8f0', 
                  fontSize: '16px' 
                }}
              >
                {MOCK_TARGET_TABLES.map(table => (
                  <option key={table.name} value={table.name}>{table.name}</option>
                ))}
              </select>
            </div>
            <div>
              {unsavedCount > 0 && (
                <span style={{ color: '#f59e0b', marginRight: '16px' }}>
                  {unsavedCount} unsaved change{unsavedCount > 1 ? 's' : ''}
                </span>
              )}
              <button onClick={handleConfirmMappings} className="btn btn-primary">
                ✓ Confirm Mappings
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
            <div style={{ background: '#334155', padding: '20px', borderRadius: '8px', textAlign: 'center' }}>
              <div style={{ fontSize: '36px', fontWeight: 'bold', marginBottom: '8px', color: '#10b981' }}>
                {mappedCount}
              </div>
              <div style={{ color: '#94a3b8', fontSize: '14px' }}>Mapped Fields</div>
            </div>
            <div style={{ background: '#334155', padding: '20px', borderRadius: '8px', textAlign: 'center' }}>
              <div style={{ fontSize: '36px', fontWeight: 'bold', marginBottom: '8px', color: '#f59e0b' }}>
                {unmappedCount}
              </div>
              <div style={{ color: '#94a3b8', fontSize: '14px' }}>Unmapped Fields</div>
            </div>
            <div style={{ background: '#334155', padding: '20px', borderRadius: '8px', textAlign: 'center' }}>
              <div style={{ fontSize: '36px', fontWeight: 'bold', marginBottom: '8px', color: '#06b6d4' }}>
                {Math.round((mappedCount / targetTable.columns.length) * 100)}%
              </div>
              <div style={{ color: '#94a3b8', fontSize: '14px' }}>Coverage</div>
            </div>
          </div>

          <div className="card">
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>Target Column</th>
                    <th>Source Table</th>
                    <th>Source Column</th>
                    <th>Transformation</th>
                    <th>Reasoning</th>
                    <th style={{ textAlign: 'center' }}>Confidence</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {tableMappings.map(mapping => renderRow(mapping))}
                </tbody>
              </table>
            </div>
          </div>

          <div style={{ 
            background: 'rgba(6, 182, 212, 0.1)', 
            border: '1px solid #06b6d4', 
            borderRadius: '8px', 
            padding: '16px', 
            marginTop: '24px' 
          }}>
            <div style={{ fontWeight: '600', marginBottom: '8px' }}>ℹ️ How to Use:</div>
            <ol style={{ fontSize: '14px', color: '#94a3b8', paddingLeft: '20px', margin: 0 }}>
              <li>Review the AI-generated mappings above</li>
              <li>Click <strong style={{ color: '#06b6d4' }}>"Edit"</strong> to modify any mapping</li>
              <li>Click <strong style={{ color: '#06b6d4' }}>"+ Add"</strong> to map unmapped fields</li>
              <li>Use the dropdown above to switch between tables</li>
              <li>Click <strong style={{ color: '#06b6d4' }}>"✓ Confirm Mappings"</strong> when ready</li>
            </ol>
          </div>
        </div>
      );
    };

    // Main render logic
    return (
      <div>
        {mappingPhase === 'initial' && renderInitial()}
        {mappingPhase === 'loading' && renderLoading()}
        {mappingPhase === 'select_table' && renderTableSelection()}
        {mappingPhase === 'show_mappings' && renderMappings()}
      </div>
    );
  };

  // ============================================================================
  // RENDER: STEP 5 - GENERATE DBT
  // ============================================================================
  const renderStep5 = () => (
    <div>
      <div className="card">
        <div className="card-header">
          <div className="card-icon green">
            <FileCode size={24} />
          </div>
          <div>
            <h3 className="card-title">Generate dbt Models</h3>
            <p className="card-subtitle">Generate transformation code from confirmed mappings</p>
          </div>
        </div>

        {/* Summary */}
        <div className="summary-grid">
          {Object.entries(mappings).map(([tableName, tableMappings]) => {
            const target = MOCK_TARGET_TABLES.find(t => t.name === tableName);
            const highConf = tableMappings.filter(m => m.confidence >= 0.8).length;
            const pct = Math.round((highConf / (target?.columns.length || 1)) * 100);
            
            return (
              <div key={tableName} className="summary-card">
                <div className="summary-card-title">{tableName}</div>
                <div className="summary-progress">
                  <div className="progress-bar">
                    <div 
                      className={`progress-fill ${pct >= 80 ? 'high' : pct >= 50 ? 'medium' : 'low'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="progress-text">{pct}%</span>
                </div>
                <div className="summary-meta">{highConf} of {target?.columns.length} fields (≥80% conf)</div>
              </div>
            );
          })}
        </div>

        <div className="btn-group">
          <button 
            className="btn btn-green"
            onClick={handleGenerateDBT}
            disabled={isGenerating || Object.keys(mappings).length === 0}
          >
            {isGenerating ? (
              <><Loader2 size={18} className="spinning" /> Generating...</>
            ) : (
              <><FileCode size={18} /> Generate dbt Models</>
            )}
          </button>
          
          {generatedFiles && (
            <button className="btn btn-primary" onClick={handleDownloadZip}>
              <Download size={18} /> Download ZIP
            </button>
          )}
        </div>
      </div>

      {/* Generated Files */}
      {generatedFiles && (
        <div className="card">
          <div className="card-header">
            <div className="card-icon cyan">
              <FolderOpen size={24} />
            </div>
            <div>
              <h3 className="card-title">Generated Files</h3>
              <p className="card-subtitle">{Object.keys(generatedFiles).length} files ready for download</p>
            </div>
          </div>

          <div className="file-list">
            {Object.entries(generatedFiles).map(([filename, content]) => (
              <div key={filename} className="file-item">
                <div 
                  className="file-header"
                  onClick={() => setExpandedFiles(prev => ({ ...prev, [filename]: !prev[filename] }))}
                >
                  <div className="file-header-left">
                    {expandedFiles[filename] ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                    <FileCode size={18} className="file-icon" />
                    <span className="file-name">{filename}</span>
                  </div>
                  <span className="file-lines">{content.split('\n').length} lines</span>
                </div>
                
                {expandedFiles[filename] && (
                  <div className="file-content">
                    <pre>{content}</pre>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  // ============================================================================
  // MAIN RENDER
  // ============================================================================
  return (
    <div className="app-container">
      {/* Phase 1, Phase 2, Phase 3 (Summary), and Phase 4 (Edit Mapping) are full-page components */}
      {currentStep === 1 ? (
        renderStep1()
      ) : currentStep === 2 ? (
        renderStep2()
      ) : currentStep === 3 ? (
        renderStep3()
      ) : currentStep === 4 ? (
        renderStep4()
      ) : (
        <>
          {/* Header - only show for Step 5 */}
          <header className="header">
            <div className="header-content">
              <div className="logo-section">
                <div className="logo-icon">
                  <Activity size={22} />
                </div>
                <div className="logo-text">
                  <h1>Data Transformation Platform</h1>
                  <p>Stripe → Aris VSaaS Mapping</p>
                </div>
              </div>

              <nav className="steps-nav">
                {steps.map((step, idx) => {
                  const isClickable = 
                    step.id === 1 || 
                    (step.id === 2 && isConnected) ||
                    (step.id === 3 && erDiagramConfirmed) ||
                    (step.id === 4 && erDiagramConfirmed) ||
                    (step.id === 5 && mappingsConfirmed);
                  
                  return (
                    <React.Fragment key={step.id}>
                      <button
                        className={`step-button ${currentStep === step.id ? 'active' : ''} ${currentStep > step.id ? 'completed' : ''}`}
                        onClick={() => isClickable && setCurrentStep(step.id)}
                        disabled={!isClickable}
                      >
                        <step.icon size={18} />
                        <span>{step.name}</span>
                        {currentStep > step.id && <CheckCircle size={16} />}
                      </button>
                      {idx < steps.length - 1 && <ChevronRight size={18} className="step-separator" />}
                    </React.Fragment>
                  );
                })}
              </nav>
            </div>
          </header>

          {/* Main Content - for Step 5 only (Steps 1-4 are full-page) */}
          <main className="main-content">
            {currentStep === 5 && renderStep5()}
          </main>
        </>
      )}

      {/* Footer - hide for Phase 1, Phase 2, Phase 3 (Summary), and Phase 4 (Edit Mapping) full-page components */}
      {currentStep !== 1 && !(currentStep === 2 && mermaidDiagram) && currentStep !== 3 && currentStep !== 4 && (
        <footer className="footer">
          <div className="footer-content">
            <span>Data Transformation Mapping Platform v1.0</span>
            <span>Powered by AI-driven schema analysis</span>
          </div>
        </footer>
      )}
    </div>
  );
}

export default App;
