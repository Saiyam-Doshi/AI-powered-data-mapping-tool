import React, { useState, useMemo } from 'react';

// ============ DATA SOURCE CONFIGURATIONS ============
const dataSources = [
  {
    id: 'stripe',
    name: 'Stripe',
    description: 'Payment processing & billing',
    icon: 'stripe',
    color: '#635bff',
    popular: true,
  },
  {
    id: 'salesforce',
    name: 'Salesforce',
    description: 'CRM & sales data',
    icon: 'salesforce',
    color: '#00a1e0',
    comingSoon: true,
  },
  {
    id: 'paypal',
    name: 'PayPal',
    description: 'Payment & transaction data',
    icon: 'paypal',
    color: '#003087',
    comingSoon: true,
  },
];

const rdbmsDestinations = [
  {
    id: 'snowflake',
    name: 'Snowflake',
    description: 'Cloud data warehouse',
    icon: 'snowflake',
    color: '#29b5e8',
    fields: [
      { id: 'account', label: 'Account Identifier', placeholder: 'xy12345.us-east-1', type: 'text', required: true },
      { id: 'warehouse', label: 'Warehouse', placeholder: 'COMPUTE_WH', type: 'text', required: true },
      { id: 'database', label: 'Database', placeholder: 'MY_DATABASE', type: 'text', required: true },
      { id: 'schema', label: 'Schema', placeholder: 'PUBLIC', type: 'text', required: true },
      { id: 'username', label: 'Username', placeholder: 'Enter username', type: 'text', required: true },
      { id: 'password', label: 'Password', placeholder: 'Enter password', type: 'password', required: true },
    ],
  },
  {
    id: 'redshift',
    name: 'Amazon Redshift',
    description: 'AWS data warehouse',
    icon: 'redshift',
    color: '#8c4fff',
    fields: [
      { id: 'host', label: 'Host', placeholder: 'cluster.region.redshift.amazonaws.com', type: 'text', required: true },
      { id: 'port', label: 'Port', placeholder: '5439', type: 'text', required: true },
      { id: 'database', label: 'Database', placeholder: 'dev', type: 'text', required: true },
      { id: 'schema', label: 'Schema', placeholder: 'public', type: 'text', required: true },
      { id: 'username', label: 'Username', placeholder: 'Enter username', type: 'text', required: true },
      { id: 'password', label: 'Password', placeholder: 'Enter password', type: 'password', required: true },
    ],
  },
  {
    id: 'clickhouse',
    name: 'ClickHouse',
    description: 'OLAP database',
    icon: 'clickhouse',
    color: '#ffcc00',
    fields: [
      { id: 'host', label: 'Host', placeholder: 'localhost or cloud URL', type: 'text', required: true },
      { id: 'port', label: 'Port', placeholder: '8443', type: 'text', required: true },
      { id: 'database', label: 'Database', placeholder: 'default', type: 'text', required: true },
      { id: 'username', label: 'Username', placeholder: 'default', type: 'text', required: true },
      { id: 'password', label: 'Password', placeholder: 'Enter password', type: 'password', required: true },
    ],
  },
  {
    id: 'databricks',
    name: 'Databricks',
    description: 'Lakehouse platform',
    icon: 'databricks',
    color: '#ff3621',
    fields: [
      { id: 'host', label: 'Server Hostname', placeholder: 'adb-xxx.azuredatabricks.net', type: 'text', required: true },
      { id: 'http_path', label: 'HTTP Path', placeholder: '/sql/1.0/warehouses/xxx', type: 'text', required: true },
      { id: 'catalog', label: 'Catalog', placeholder: 'main', type: 'text', required: true },
      { id: 'schema', label: 'Schema', placeholder: 'default', type: 'text', required: true },
      { id: 'token', label: 'Access Token', placeholder: 'dapi...', type: 'password', required: true },
    ],
  },
];

// Sample tables that would come from Stripe
const stripeTables = [
  { name: 'balance_transactions', description: 'Balance transaction history', fields: 17, selected: true },
  { name: 'charges', description: 'Payment charges', fields: 26, selected: true },
  { name: 'customers', description: 'Customer records', fields: 18, selected: true },
  { name: 'disputes', description: 'Payment disputes', fields: 12, selected: true },
  { name: 'invoices', description: 'Invoice records', fields: 31, selected: true },
  { name: 'invoice_items', description: 'Individual invoice line items', fields: 14, selected: true },
  { name: 'payment_intents', description: 'Payment intent objects', fields: 22, selected: true },
  { name: 'payment_methods', description: 'Stored payment methods', fields: 21, selected: true },
  { name: 'payouts', description: 'Payout records', fields: 15, selected: true },
  { name: 'plans', description: 'Subscription plans', fields: 12, selected: true },
  { name: 'products', description: 'Product catalog', fields: 10, selected: true },
  { name: 'refunds', description: 'Refund records', fields: 11, selected: true },
  { name: 'subscriptions', description: 'Active subscriptions', fields: 24, selected: true },
  { name: 'subscription_items', description: 'Subscription line items', fields: 9, selected: true },
];

// ============ ICON COMPONENTS ============
const StripeIcon = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.591-7.305z"/>
  </svg>
);

const SalesforceIcon = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M10.006 5.415a4.195 4.195 0 0 1 3.045-1.306c1.56 0 2.954.9 3.69 2.205.63-.3 1.35-.45 2.1-.45 2.85 0 5.159 2.34 5.159 5.22s-2.31 5.22-5.16 5.22c-.45 0-.884-.06-1.305-.165a3.818 3.818 0 0 1-3.33 1.965c-.6 0-1.17-.135-1.68-.389a4.777 4.777 0 0 1-4.035 2.235c-2.34 0-4.32-1.665-4.75-3.87A4.343 4.343 0 0 1 0 12.12c0-2.43 1.98-4.395 4.41-4.395.405 0 .795.06 1.17.15.63-1.395 2.01-2.37 3.63-2.46h.015c.27 0 .54.03.78.075v-.075z"/>
  </svg>
);

const PayPalIcon = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M7.076 21.337H2.47a.641.641 0 0 1-.633-.74L4.944.901C5.026.382 5.474 0 5.998 0h7.46c2.57 0 4.578.543 5.69 1.81 1.01 1.15 1.304 2.42 1.012 4.287-.023.143-.047.288-.077.437-.983 5.05-4.349 6.797-8.647 6.797h-2.19c-.524 0-.968.382-1.05.9l-1.12 7.106zm14.146-14.42a3.35 3.35 0 0 0-.607-.541c-.013.076-.026.175-.041.254-.93 4.778-4.005 7.201-9.138 7.201h-2.19a.563.563 0 0 0-.556.479l-1.187 7.527h-.506l-.24 1.516a.56.56 0 0 0 .554.647h3.882c.46 0 .85-.334.922-.788.06-.26.76-4.852.816-5.09a.932.932 0 0 1 .923-.788h.58c3.76 0 6.705-1.528 7.565-5.946.36-1.847.174-3.388-.777-4.471z"/>
  </svg>
);

const SnowflakeIcon = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M12.462 1.5l.537 2.89 1.203-.633.322 1.49-1.203.633.537 2.89-2.62-.965.108 1.344-1.346-.107.965 2.62-2.89-.537.633 1.203-1.49.322-.633-1.203-2.89.537.965-2.62-1.344.108.107-1.346-2.62.965.537-2.89-1.203.633-.322-1.49 1.203-.633-.537-2.89 2.62.965-.108-1.344 1.346.107-.965-2.62 2.89.537-.633-1.203 1.49-.322.633 1.203 2.89-.537-.965 2.62 1.344-.108-.107 1.346 2.62-.965zM12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7z"/>
  </svg>
);

const RedshiftIcon = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2L3 7v10l9 5 9-5V7l-9-5zm0 2.18l6.9 3.82L12 11.82 5.1 8 12 4.18zM5 9.82l6 3.33v6.67l-6-3.33V9.82zm8 10v-6.67l6-3.33v6.67l-6 3.33z"/>
  </svg>
);

const ClickHouseIcon = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M21.333 10H24v4h-2.667v-4zM16 0h2.667v24H16V0zm-5.333 0H13.333v24h-2.666V0zM5.333 0H8v24H5.333V0zM0 0h2.667v24H0V0z"/>
  </svg>
);

const DatabricksIcon = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 0L1.5 6v12L12 24l10.5-6V6L12 0zm0 2.4l8.1 4.65L12 11.7 3.9 7.05 12 2.4zM3 8.55l8.25 4.725v8.175L3 16.725V8.55zm9.75 12.9v-8.175L21 8.55v8.175l-8.25 4.725z"/>
  </svg>
);

const getIcon = (iconName, size = 24) => {
  const icons = {
    stripe: <StripeIcon size={size} />,
    salesforce: <SalesforceIcon size={size} />,
    paypal: <PayPalIcon size={size} />,
    snowflake: <SnowflakeIcon size={size} />,
    redshift: <RedshiftIcon size={size} />,
    clickhouse: <ClickHouseIcon size={size} />,
    databricks: <DatabricksIcon size={size} />,
  };
  return icons[iconName] || null;
};

// ============ MAIN COMPONENT ============
export default function DataIntegrationLanding({ onComplete }) {
  // Flow state: 'source' | 'destination' | 'credentials' | 'tables'
  const [step, setStep] = useState('source');
  const [selectedSource, setSelectedSource] = useState(null);
  const [selectedDestination, setSelectedDestination] = useState(null);
  const [credentials, setCredentials] = useState({});
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState(null);
  const [tables, setTables] = useState([]);
  const [aiContext, setAiContext] = useState('');
  const [showAiContext, setShowAiContext] = useState(true);
  const [ddlData, setDdlData] = useState(null);

  const currentDestination = useMemo(() => {
    return rdbmsDestinations.find(d => d.id === selectedDestination);
  }, [selectedDestination]);

  const currentSource = useMemo(() => {
    return dataSources.find(s => s.id === selectedSource);
  }, [selectedSource]);

  const selectedTablesCount = useMemo(() => {
    return tables.filter(t => t.selected).length;
  }, [tables]);

  const totalFields = useMemo(() => {
    return tables.filter(t => t.selected).reduce((sum, t) => sum + t.fields, 0);
  }, [tables]);

  const handleSourceSelect = (sourceId) => {
    const source = dataSources.find(s => s.id === sourceId);
    if (source && !source.comingSoon) {
      setSelectedSource(sourceId);
      setStep('destination');
    }
  };

  const handleDestinationSelect = (destId) => {
    setSelectedDestination(destId);
    
    // Preload credentials for ClickHouse
    if (destId === 'clickhouse') {
      setCredentials({
        host: 'ezd8zfzv90.us-east-2.aws.clickhouse.cloud',
        port: '8443',
        database: 'Stripe_Staging_V2',
        username: 'default',
        password: '',
        schema: 'default'
      });
    } else {
      setCredentials({});
    }
    
    setConnectionError(null);
    setStep('credentials');
  };

  const handleCredentialChange = (fieldId, value) => {
    setCredentials(prev => ({
      ...prev,
      [fieldId]: value
    }));
    setConnectionError(null);
  };

  const handleConnect = async () => {
    // Validate required fields
    const missingFields = currentDestination?.fields
      .filter(f => f.required && !credentials[f.id])
      .map(f => f.label);

    if (missingFields?.length > 0) {
      setConnectionError(`Please fill in: ${missingFields.join(', ')}`);
      return;
    }

    setIsConnecting(true);
    setConnectionError(null);

    try {
      const connectionPayload = {
        database_type: selectedDestination,
        host: credentials.host,
        port: parseInt(credentials.port || credentials.http_path || '8443'),
        database: credentials.database || credentials.catalog,
        username: credentials.username,
        password: credentials.password || credentials.token,
        use_ssl: selectedDestination !== 'clickhouse'
      };

      if (selectedDestination === 'snowflake') {
        connectionPayload.account = credentials.account;
        connectionPayload.warehouse = credentials.warehouse;
        connectionPayload.schema = credentials.schema;
      } else if (selectedDestination === 'databricks') {
        connectionPayload.http_path = credentials.http_path;
        connectionPayload.catalog = credentials.catalog;
        connectionPayload.schema = credentials.schema;
      } else {
        connectionPayload.schema = credentials.schema;
      }
      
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
              rowCount: 0,
              primaryKey: 'id',
              foreignKeys: []
            })),
            relationships: []
          };
          
          setDdlData(transformedData);
          
          // Convert to table selection format
          const tableList = schemaData.tables.map(table => ({
            name: table.name,
            description: `${table.columns.length} columns`,
            fields: table.columns.length,
            selected: true
          }));
          
          setTables(tableList);
          setStep('tables');
        } else {
          setConnectionError('Failed to extract schema: ' + (schemaData.message || 'Unknown error'));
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

  const handleTableToggle = (tableName) => {
    setTables(prev => prev.map(t => 
      t.name === tableName ? { ...t, selected: !t.selected } : t
    ));
  };

  const handleSelectAll = () => {
    const allSelected = tables.every(t => t.selected);
    setTables(prev => prev.map(t => ({ ...t, selected: !allSelected })));
  };

  const handleProceed = () => {
    const selectedTableNames = tables.filter(t => t.selected).map(t => t.name);
    
    // Filter DDL data to only include selected tables
    const filteredDdlData = {
      ...ddlData,
      tables: ddlData.tables.filter(t => selectedTableNames.includes(t.name))
    };
    
    if (onComplete) {
      onComplete({
        source: selectedSource,
        destination: selectedDestination,
        credentials: credentials,
        selectedTables: selectedTableNames,
        aiContext: aiContext,
        ddlData: filteredDdlData,
        connectionConfig: {
          database_type: selectedDestination,
          host: credentials.host,
          port: parseInt(credentials.port || credentials.http_path || '8443'),
          database: credentials.database || credentials.catalog,
          username: credentials.username,
          password: credentials.password || credentials.token,
          schema: credentials.schema
        }
      });
    }
  };

  const handleBack = () => {
    if (step === 'destination') {
      setStep('source');
      setSelectedSource(null);
    } else if (step === 'credentials') {
      setStep('destination');
      setSelectedDestination(null);
      setCredentials({});
    } else if (step === 'tables') {
      setStep('credentials');
      setTables([]);
    }
  };

  return (
    <div style={styles.container}>
      {/* Header */}
      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <div style={styles.logo}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2.5">
              <path d="M12 2L2 7l10 5 10-5-10-5z"/>
              <path d="M2 17l10 5 10-5"/>
              <path d="M2 12l10 5 10-5"/>
            </svg>
            <span style={styles.logoText}>Aris</span>
          </div>
        </div>

        {/* Workflow Steps */}
        <div style={styles.workflowSteps}>
          <div style={{...styles.workflowStep, ...styles.stepActive}}>
            <div style={styles.stepNumber}>1</div>
            <span>Connect</span>
          </div>
          <div style={styles.stepArrow}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="9 18 15 12 9 6"/>
            </svg>
          </div>
          <div style={styles.workflowStep}>
            <div style={styles.stepNumberInactive}>2</div>
            <span>ER Diagram</span>
          </div>
          <div style={styles.stepArrow}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="9 18 15 12 9 6"/>
            </svg>
          </div>
          <div style={styles.workflowStep}>
            <div style={styles.stepNumberInactive}>3</div>
            <span>Mapping</span>
          </div>
          <div style={styles.stepArrow}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="9 18 15 12 9 6"/>
            </svg>
          </div>
          <div style={styles.workflowStep}>
            <div style={styles.stepNumberInactive}>4</div>
            <span>Generate dbt</span>
          </div>
        </div>

        <div style={styles.headerRight}>
          <button style={styles.helpButton}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10"/>
              <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
              <line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
            Help
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main style={styles.main}>
        {/* Main Panel */}
        <div style={styles.mainPanel}>
          {/* Back Button */}
          {step !== 'source' && (
            <button style={styles.backButton} onClick={handleBack}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="19" y1="12" x2="5" y2="12"/>
                <polyline points="12 19 5 12 12 5"/>
              </svg>
              Back
            </button>
          )}

          {/* Step 1: Select Source */}
          {step === 'source' && (
            <div style={styles.stepContent}>
              <div style={styles.stepHeader}>
                <div style={styles.stepIcon}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <ellipse cx="12" cy="5" rx="9" ry="3"/>
                    <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/>
                    <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>
                  </svg>
                </div>
                <div>
                  <h1 style={styles.stepTitle}>Select Data Source</h1>
                  <p style={styles.stepSubtitle}>Choose where your data is coming from</p>
                </div>
              </div>

              <div style={styles.sourceGrid}>
                {dataSources.map((source) => (
                  <div
                    key={source.id}
                    style={{
                      ...styles.sourceCard,
                      ...(source.comingSoon ? styles.sourceCardDisabled : {}),
                    }}
                    onClick={() => handleSourceSelect(source.id)}
                  >
                    <div style={{...styles.sourceCardIcon, backgroundColor: `${source.color}12`, color: source.color}}>
                      {getIcon(source.icon, 36)}
                    </div>
                    <div style={styles.sourceCardInfo}>
                      <div style={styles.sourceCardNameRow}>
                        <span style={styles.sourceCardName}>{source.name}</span>
                        {source.popular && <span style={styles.popularBadge}>Popular</span>}
                        {source.comingSoon && <span style={styles.comingSoonBadge}>Coming Soon</span>}
                      </div>
                      <span style={styles.sourceCardDescription}>{source.description}</span>
                    </div>
                    <div style={styles.sourceCardArrow}>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="9 18 15 12 9 6"/>
                      </svg>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Step 2: Select Destination */}
          {step === 'destination' && (
            <div style={styles.stepContent}>
              <div style={styles.stepHeader}>
                <div style={{...styles.stepIcon, backgroundColor: `${currentSource?.color}12`, color: currentSource?.color}}>
                  {getIcon(currentSource?.icon, 24)}
                </div>
                <div>
                  <h1 style={styles.stepTitle}>Select Destination</h1>
                  <p style={styles.stepSubtitle}>Where should we send your {currentSource?.name} data?</p>
                </div>
              </div>

              <div style={styles.destinationGrid}>
                {rdbmsDestinations.map((dest) => (
                  <div
                    key={dest.id}
                    style={styles.destinationCard}
                    onClick={() => handleDestinationSelect(dest.id)}
                  >
                    <div style={{...styles.destinationCardIcon, backgroundColor: `${dest.color}12`, color: dest.color}}>
                      {getIcon(dest.icon, 40)}
                    </div>
                    <span style={styles.destinationCardName}>{dest.name}</span>
                    <span style={styles.destinationCardDescription}>{dest.description}</span>
                    <div style={styles.destinationCardArrow}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="9 18 15 12 9 6"/>
                      </svg>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Step 3: Credentials */}
          {step === 'credentials' && (
            <div style={styles.stepContent}>
              <div style={styles.stepHeader}>
                <div style={{...styles.stepIcon, backgroundColor: `${currentDestination?.color}12`, color: currentDestination?.color}}>
                  {getIcon(currentDestination?.icon, 24)}
                </div>
                <div>
                  <h1 style={styles.stepTitle}>Connect to {currentDestination?.name}</h1>
                  <p style={styles.stepSubtitle}>Enter your connection credentials</p>
                </div>
              </div>

              <div style={styles.credentialsForm}>
                <div style={styles.connectionInfo}>
                  <div style={styles.connectionFlow}>
                    <div style={{...styles.flowNodeSmall, backgroundColor: `${currentSource?.color}12`, color: currentSource?.color}}>
                      {getIcon(currentSource?.icon, 20)}
                    </div>
                    <div style={styles.flowArrowSmall}>
                      <svg width="24" height="12" viewBox="0 0 24 12">
                        <line x1="0" y1="6" x2="18" y2="6" stroke="#cbd5e1" strokeWidth="2" strokeDasharray="3,2"/>
                        <polygon points="18,2 24,6 18,10" fill="#cbd5e1"/>
                      </svg>
                    </div>
                    <div style={{...styles.flowNodeSmall, backgroundColor: `${currentDestination?.color}12`, color: currentDestination?.color}}>
                      {getIcon(currentDestination?.icon, 20)}
                    </div>
                  </div>
                </div>

                <div style={styles.formFields}>
                  {currentDestination?.fields.map((field) => (
                    <div key={field.id} style={styles.formField}>
                      <label style={styles.fieldLabel}>
                        {field.label}
                        {field.required && <span style={styles.requiredStar}>*</span>}
                      </label>
                      <input
                        type={field.type}
                        placeholder={field.placeholder}
                        value={credentials[field.id] || ''}
                        onChange={(e) => handleCredentialChange(field.id, e.target.value)}
                        style={styles.fieldInput}
                      />
                    </div>
                  ))}
                </div>

                {connectionError && (
                  <div style={styles.errorMessage}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="12" r="10"/>
                      <line x1="12" y1="8" x2="12" y2="12"/>
                      <line x1="12" y1="16" x2="12.01" y2="16"/>
                    </svg>
                    {connectionError}
                  </div>
                )}

                <button 
                  style={{
                    ...styles.connectButton,
                    ...(isConnecting ? styles.connectButtonLoading : {})
                  }}
                  onClick={handleConnect}
                  disabled={isConnecting}
                >
                  {isConnecting ? (
                    <>
                      <div style={styles.spinner}></div>
                      Connecting...
                    </>
                  ) : (
                    <>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/>
                        <polyline points="10 17 15 12 10 7"/>
                        <line x1="15" y1="12" x2="3" y2="12"/>
                      </svg>
                      Test Connection & Continue
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Step 4: Tables Selection */}
          {step === 'tables' && (
            <div style={styles.stepContent}>
              <div style={styles.stepHeader}>
                <div style={styles.stepIconSuccess}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                </div>
                <div>
                  <h1 style={styles.stepTitle}>Connection Successful!</h1>
                  <p style={styles.stepSubtitle}>Select the tables you want to sync from {currentSource?.name}</p>
                </div>
              </div>

              {/* Stats Bar */}
              <div style={styles.statsBar}>
                <div style={styles.statItem}>
                  <span style={styles.statValue}>{selectedTablesCount}</span>
                  <span style={styles.statLabel}>Tables Selected</span>
                </div>
                <div style={styles.statDivider}></div>
                <div style={styles.statItem}>
                  <span style={styles.statValue}>{totalFields}</span>
                  <span style={styles.statLabel}>Total Fields</span>
                </div>
                <div style={styles.selectAllWrapper}>
                  <button style={styles.selectAllButton} onClick={handleSelectAll}>
                    {tables.every(t => t.selected) ? 'Deselect All' : 'Select All'}
                  </button>
                </div>
              </div>

              {/* Tables List */}
              <div style={styles.tablesList}>
                {tables.map((table) => (
                  <div 
                    key={table.name} 
                    style={{
                      ...styles.tableItem,
                      ...(table.selected ? styles.tableItemSelected : {})
                    }}
                    onClick={() => handleTableToggle(table.name)}
                  >
                    <div style={styles.tableCheckbox}>
                      {table.selected ? (
                        <div style={styles.checkboxChecked}>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3">
                            <polyline points="20 6 9 17 4 12"/>
                          </svg>
                        </div>
                      ) : (
                        <div style={styles.checkboxUnchecked}></div>
                      )}
                    </div>
                    <div style={styles.tableInfo}>
                      <div style={styles.tableName}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2">
                          <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                          <line x1="3" y1="9" x2="21" y2="9"/>
                          <line x1="9" y1="21" x2="9" y2="9"/>
                        </svg>
                        <span>{currentSource?.id}_{table.name}</span>
                      </div>
                      <span style={styles.tableDescription}>{table.description}</span>
                    </div>
                    <div style={styles.tableFields}>
                      <span style={styles.fieldCount}>{table.fields} fields</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Proceed Button */}
              <div style={styles.proceedSection}>
                <button 
                  style={{
                    ...styles.proceedButton,
                    ...(selectedTablesCount === 0 ? styles.proceedButtonDisabled : {})
                  }}
                  onClick={handleProceed}
                  disabled={selectedTablesCount === 0}
                >
                  Continue to ER Diagram
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="5" y1="12" x2="19" y2="12"/>
                    <polyline points="12 5 19 12 12 19"/>
                  </svg>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* AI Context Panel - Fixed to bottom right */}
        {step === 'tables' && (
          <div style={styles.aiContextPanel}>
            <div 
              style={styles.aiContextHeader}
              onClick={() => setShowAiContext(!showAiContext)}
            >
              <div style={styles.aiContextTitle}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 2a10 10 0 1 0 10 10H12V2z"/>
                  <path d="M12 2a10 10 0 0 1 10 10"/>
                  <circle cx="12" cy="12" r="4"/>
                </svg>
                <span>AI Context</span>
                <span style={styles.optionalBadge}>Optional</span>
              </div>
              <svg 
                width="16" 
                height="16" 
                viewBox="0 0 24 24" 
                fill="none" 
                stroke="currentColor" 
                strokeWidth="2"
                style={{
                  transform: showAiContext ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.2s ease'
                }}
              >
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </div>
            {showAiContext && (
              <div style={styles.aiContextBody}>
                <p style={styles.aiContextDescription}>
                  Add context about your data or mapping requirements to help AI generate better field mappings.
                </p>
                <textarea
                  style={styles.aiContextTextarea}
                  placeholder="Example: We use customer_id as the main identifier. Revenue should be calculated from successful charges only. Exclude test transactions..."
                  value={aiContext}
                  onChange={(e) => setAiContext(e.target.value)}
                  rows={5}
                />
                <div style={styles.aiContextHint}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="16" x2="12" y2="12"/>
                    <line x1="12" y1="8" x2="12.01" y2="8"/>
                  </svg>
                  This context will be used in the AI mapping step
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

// ============ STYLES ============
const styles = {
  container: {
    minHeight: '100vh',
    backgroundColor: '#f8fafc',
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  
  // Header
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 24px',
    backgroundColor: '#ffffff',
    borderBottom: '1px solid #e5e7eb',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
  },
  logo: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  logoText: {
    fontSize: '20px',
    fontWeight: '700',
    color: '#111827',
    letterSpacing: '-0.5px',
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  helpButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '8px 12px',
    fontSize: '13px',
    fontWeight: '500',
    backgroundColor: 'transparent',
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
    color: '#6b7280',
    cursor: 'pointer',
  },
  
  // Workflow Steps
  workflowSteps: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  workflowStep: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '6px 12px',
    fontSize: '13px',
    color: '#9ca3af',
    fontWeight: '500',
  },
  stepActive: {
    color: '#2563eb',
  },
  stepNumber: {
    width: '22px',
    height: '22px',
    borderRadius: '50%',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '11px',
    fontWeight: '600',
  },
  stepNumberInactive: {
    width: '22px',
    height: '22px',
    borderRadius: '50%',
    backgroundColor: '#e5e7eb',
    color: '#9ca3af',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '11px',
    fontWeight: '600',
  },
  stepArrow: {
    color: '#d1d5db',
    display: 'flex',
    alignItems: 'center',
  },
  
  // Main Content
  main: {
    position: 'relative',
    minHeight: 'calc(100vh - 65px)',
    padding: '32px',
  },
  
  // Main Panel
  mainPanel: {
    maxWidth: '800px',
    margin: '0 auto',
  },
  
  backButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '8px 12px',
    marginBottom: '24px',
    fontSize: '13px',
    fontWeight: '500',
    backgroundColor: 'transparent',
    border: 'none',
    color: '#6b7280',
    cursor: 'pointer',
    borderRadius: '6px',
  },
  
  // Step Content
  stepContent: {
    backgroundColor: '#ffffff',
    borderRadius: '16px',
    border: '1px solid #e5e7eb',
    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)',
    overflow: 'hidden',
  },
  stepHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    padding: '24px 28px',
    borderBottom: '1px solid #f3f4f6',
    backgroundColor: '#fafafa',
  },
  stepIcon: {
    width: '48px',
    height: '48px',
    borderRadius: '12px',
    backgroundColor: '#eff6ff',
    color: '#2563eb',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  stepIconSuccess: {
    width: '48px',
    height: '48px',
    borderRadius: '12px',
    backgroundColor: '#dcfce7',
    color: '#16a34a',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  stepTitle: {
    fontSize: '20px',
    fontWeight: '600',
    color: '#111827',
    margin: '0 0 4px 0',
  },
  stepSubtitle: {
    fontSize: '14px',
    color: '#6b7280',
    margin: 0,
  },
  
  // Source Grid
  sourceGrid: {
    padding: '24px',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  sourceCard: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    padding: '20px',
    backgroundColor: '#ffffff',
    border: '1px solid #e5e7eb',
    borderRadius: '12px',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  sourceCardDisabled: {
    opacity: 0.6,
    cursor: 'not-allowed',
  },
  sourceCardIcon: {
    width: '60px',
    height: '60px',
    borderRadius: '14px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  sourceCardInfo: {
    flex: 1,
  },
  sourceCardNameRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '4px',
  },
  sourceCardName: {
    fontSize: '16px',
    fontWeight: '600',
    color: '#111827',
  },
  popularBadge: {
    padding: '3px 10px',
    fontSize: '10px',
    fontWeight: '600',
    backgroundColor: '#dcfce7',
    color: '#16a34a',
    borderRadius: '12px',
    textTransform: 'uppercase',
    letterSpacing: '0.03em',
  },
  comingSoonBadge: {
    padding: '3px 10px',
    fontSize: '10px',
    fontWeight: '600',
    backgroundColor: '#f3f4f6',
    color: '#6b7280',
    borderRadius: '12px',
    textTransform: 'uppercase',
    letterSpacing: '0.03em',
  },
  sourceCardDescription: {
    fontSize: '13px',
    color: '#6b7280',
  },
  sourceCardArrow: {
    color: '#d1d5db',
    flexShrink: 0,
  },
  
  // Destination Grid
  destinationGrid: {
    padding: '24px',
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: '16px',
  },
  destinationCard: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    padding: '28px 20px',
    backgroundColor: '#ffffff',
    border: '1px solid #e5e7eb',
    borderRadius: '12px',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    textAlign: 'center',
  },
  destinationCardIcon: {
    width: '72px',
    height: '72px',
    borderRadius: '16px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '16px',
  },
  destinationCardName: {
    fontSize: '16px',
    fontWeight: '600',
    color: '#111827',
    marginBottom: '4px',
  },
  destinationCardDescription: {
    fontSize: '12px',
    color: '#6b7280',
  },
  destinationCardArrow: {
    position: 'absolute',
    top: '16px',
    right: '16px',
    color: '#d1d5db',
  },
  
  // Credentials Form
  credentialsForm: {
    padding: '24px 28px',
  },
  connectionInfo: {
    display: 'flex',
    justifyContent: 'center',
    marginBottom: '24px',
  },
  connectionFlow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '12px 20px',
    backgroundColor: '#f9fafb',
    borderRadius: '10px',
  },
  flowNodeSmall: {
    width: '40px',
    height: '40px',
    borderRadius: '10px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flowArrowSmall: {
    display: 'flex',
    alignItems: 'center',
  },
  formFields: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: '16px',
    marginBottom: '20px',
  },
  formField: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  fieldLabel: {
    fontSize: '13px',
    fontWeight: '500',
    color: '#374151',
  },
  requiredStar: {
    color: '#ef4444',
    marginLeft: '2px',
  },
  fieldInput: {
    padding: '10px 14px',
    fontSize: '14px',
    border: '1px solid #d1d5db',
    borderRadius: '8px',
    outline: 'none',
    transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
  },
  errorMessage: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '12px 16px',
    marginBottom: '16px',
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    borderRadius: '8px',
    color: '#dc2626',
    fontSize: '13px',
  },
  connectButton: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '10px',
    padding: '14px 24px',
    fontSize: '15px',
    fontWeight: '600',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: '10px',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  connectButtonLoading: {
    backgroundColor: '#93c5fd',
    cursor: 'not-allowed',
  },
  spinner: {
    width: '18px',
    height: '18px',
    border: '2px solid transparent',
    borderTopColor: '#ffffff',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  
  // Stats Bar
  statsBar: {
    display: 'flex',
    alignItems: 'center',
    padding: '16px 24px',
    backgroundColor: '#f9fafb',
    borderBottom: '1px solid #f3f4f6',
  },
  statItem: {
    display: 'flex',
    alignItems: 'baseline',
    gap: '8px',
  },
  statValue: {
    fontSize: '24px',
    fontWeight: '700',
    color: '#111827',
    fontFamily: "'Consolas', 'Monaco', monospace",
  },
  statLabel: {
    fontSize: '13px',
    color: '#6b7280',
  },
  statDivider: {
    width: '1px',
    height: '32px',
    backgroundColor: '#e5e7eb',
    margin: '0 24px',
  },
  selectAllWrapper: {
    marginLeft: 'auto',
  },
  selectAllButton: {
    padding: '8px 16px',
    fontSize: '13px',
    fontWeight: '500',
    backgroundColor: '#ffffff',
    border: '1px solid #d1d5db',
    borderRadius: '8px',
    color: '#374151',
    cursor: 'pointer',
  },
  
  // Tables List
  tablesList: {
    maxHeight: '400px',
    overflowY: 'auto',
    padding: '12px',
  },
  tableItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    padding: '14px 16px',
    borderRadius: '10px',
    cursor: 'pointer',
    transition: 'background-color 0.15s ease',
    marginBottom: '4px',
  },
  tableItemSelected: {
    backgroundColor: '#eff6ff',
  },
  tableCheckbox: {
    flexShrink: 0,
  },
  checkboxChecked: {
    width: '22px',
    height: '22px',
    borderRadius: '6px',
    backgroundColor: '#2563eb',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxUnchecked: {
    width: '22px',
    height: '22px',
    borderRadius: '6px',
    border: '2px solid #d1d5db',
    backgroundColor: '#ffffff',
  },
  tableInfo: {
    flex: 1,
    minWidth: 0,
  },
  tableName: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '14px',
    fontWeight: '500',
    color: '#111827',
    fontFamily: "'Consolas', 'Monaco', monospace",
    marginBottom: '2px',
  },
  tableDescription: {
    fontSize: '12px',
    color: '#6b7280',
  },
  tableFields: {
    flexShrink: 0,
  },
  fieldCount: {
    padding: '4px 10px',
    fontSize: '11px',
    fontWeight: '500',
    backgroundColor: '#f3f4f6',
    color: '#6b7280',
    borderRadius: '6px',
  },
  
  // Proceed Section
  proceedSection: {
    padding: '20px 24px',
    borderTop: '1px solid #f3f4f6',
  },
  proceedButton: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '10px',
    padding: '14px 24px',
    fontSize: '15px',
    fontWeight: '600',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: '10px',
    cursor: 'pointer',
  },
  proceedButtonDisabled: {
    backgroundColor: '#e5e7eb',
    color: '#9ca3af',
    cursor: 'not-allowed',
  },
  
  // AI Context Panel
  aiContextPanel: {
    position: 'fixed',
    bottom: '24px',
    right: '24px',
    width: '340px',
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    border: '1px solid #e5e7eb',
    boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.05)',
    overflow: 'hidden',
    zIndex: 100,
  },
  aiContextHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '14px 16px',
    backgroundColor: '#f9fafb',
    borderBottom: '1px solid #f3f4f6',
    cursor: 'pointer',
  },
  aiContextTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '13px',
    fontWeight: '600',
    color: '#374151',
  },
  optionalBadge: {
    padding: '2px 8px',
    fontSize: '10px',
    fontWeight: '500',
    backgroundColor: '#e5e7eb',
    color: '#6b7280',
    borderRadius: '10px',
  },
  aiContextBody: {
    padding: '16px',
  },
  aiContextDescription: {
    fontSize: '12px',
    color: '#6b7280',
    lineHeight: 1.5,
    marginTop: 0,
    marginBottom: '12px',
  },
  aiContextTextarea: {
    width: '100%',
    padding: '12px',
    fontSize: '13px',
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
    resize: 'vertical',
    outline: 'none',
    fontFamily: 'inherit',
    lineHeight: 1.5,
    minHeight: '100px',
    boxSizing: 'border-box',
  },
  aiContextHint: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    marginTop: '10px',
    fontSize: '11px',
    color: '#9ca3af',
  },
};

// Add CSS animations
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
  
  input:focus {
    border-color: #2563eb !important;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1) !important;
  }
  
  textarea:focus {
    border-color: #2563eb !important;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1) !important;
  }
`;
document.head.appendChild(styleSheet);
