const MOCK_TARGET_TABLES = [
  {
    name: 'client_product_subscriptions',
    description: 'Client product subscriptions - tracks which clients have which products activate',
    columns: [] // 41 columns - will be populated from DDL
  },
  {
    name: 'crm_opportunities',
    description: 'Sales opportunities for existing clients - tracks upsells, cross-sells, and addi',
    columns: [] // 16 columns - will be populated from DDL
  },
  {
    name: 'daily_payment_aggregates',
    description: 'Daily payment aggregates with specific per-transaction pricing',
    columns: [] // 0 columns - will be populated from DDL
  },
  {
    name: 'disbursements',
    description: 'Disbursement transactions (money out) - tracks when platform sends funds to clie',
    columns: [] // 17 columns - will be populated from DDL
  },
  {
    name: 'hardware_lease_payments',
    description: 'Individual lease payment transactions - tracks payment history and delinquencies',
    columns: [] // 20 columns - will be populated from DDL
  },
  {
    name: 'hardware_leases',
    description: 'Hardware device leases - tracks recurring lease revenue and contract management',
    columns: [] // 31 columns - will be populated from DDL
  },
  {
    name: 'hardware_sales',
    description: 'Hardware device sales transactions - tracks one-time device sales revenue and pr',
    columns: [] // 33 columns - will be populated from DDL
  },
  {
    name: 'implementation_projects',
    description: 'Implementation projects including processor migrations',
    columns: [] // 0 columns - will be populated from DDL
  },
  {
    name: 'lending_loans',
    description: 'Merchant capital loans and advances (MCA, term loans, BNPL) - embedded finance p',
    columns: [] // 49 columns - will be populated from DDL
  },
  {
    name: 'lending_monthly_revenue',
    description: 'Monthly revenue recognition for lending portfolio - tracks interest and fee reve',
    columns: [] // 25 columns - will be populated from DDL
  },
  {
    name: 'location_region',
    description: 'Geographic reference data - maps cities/states to regions for geographic analysi',
    columns: [] // 8 columns - will be populated from DDL
  },
  {
    name: 'mcc_codes',
    description: 'Merchant Category Codes reference - maps MCC codes to industries and verticals f',
    columns: [] // 6 columns - will be populated from DDL
  },
  {
    name: 'merchant_locations',
    description: 'Individual merchant locations and their associated merchant IDs (MIDs) - one loc',
    columns: [] // 30 columns - will be populated from DDL
  },
  {
    name: 'merchant_sub_mids',
    description: 'Sub-merchant IDs under parent locations for marketplace and platform business mo',
    columns: [] // 16 columns - will be populated from DDL
  },
  {
    name: 'monthly_payment_residuals',
    description: 'Monthly payment residuals - aggregated view',
    columns: [] // 0 columns - will be populated from DDL
  },
  {
    name: 'monthly_residual_mid_details',
    description: 'Detailed monthly transaction breakdown by card brand and type - enables deep-div',
    columns: [] // 41 columns - will be populated from DDL
  },
  {
    name: 'monthly_subscription_revenue',
    description: 'Monthly SaaS subscription revenue by client and plan - tracks recurring software',
    columns: [] // 16 columns - will be populated from DDL
  },
  {
    name: 'payment_devices',
    description: 'Payment devices/terminals for card-present transactions',
    columns: [] // 1 columns - will be populated from DDL
  },
  {
    name: 'platform_clients',
    description: 'Platform clients (customers) - businesses using the SaaS platform and potentiall',
    columns: [] // 25 columns - will be populated from DDL
  },
  {
    name: 'platform_processor_relationships',
    description: 'Platform-processor relationships with data availability metadata',
    columns: [] // 0 columns - will be populated from DDL
  },
  {
    name: 'platform_product_catalog',
    description: 'Master product catalog for all platform offerings - defines pricing, availabilit',
    columns: [] // 32 columns - will be populated from DDL
  },
  {
    name: 'platforms',
    description: 'Product platforms and brands within the SaaS company - enables multi-brand perfo',
    columns: [] // 14 columns - will be populated from DDL
  },
  {
    name: 'processors',
    description: 'Payment processor master list - defines available processors and their capabilit',
    columns: [] // 14 columns - will be populated from DDL
  },
  {
    name: 'product_bundles',
    description: 'Product bundles with promotional pricing - enables bundle performance tracking',
    columns: [] // 19 columns - will be populated from DDL
  },
  {
    name: 'product_revenue',
    description: 'Monthly product revenue with P&L breakdown - enables product profitability analy',
    columns: [] // 29 columns - will be populated from DDL
  },
  {
    name: 'saas_clients_unattached',
    description: 'SaaS clients without payment processing - track attach rate',
    columns: [] // 24 columns - will be populated from DDL
  },
  {
    name: 'saas_company',
    description: 'Top-level SaaS company entity - represents your company using Aris Insights for ',
    columns: [] // 8 columns - will be populated from DDL
  },
  {
    name: 'sales_teams',
    description: 'Sales and customer success team members - tracks personnel for territory managem',
    columns: [] // 13 columns - will be populated from DDL
  },
  {
    name: 'vsaas_entity_directory',
    description: 'Entity search directory for name-based and AI queries',
    columns: [] // 0 columns - will be populated from DDL
  },
  {
    name: 'vsaas_performance_snapshot',
    description: 'Current performance snapshot for quick AI queries',
    columns: [] // 0 columns - will be populated from DDL
  },
  {
    name: 'vsaas_relationship_map',
    description: 'Entity relationship graph for traversal queries',
    columns: [] // 0 columns - will be populated from DDL
  },
  {
    name: 'vsaas_search_index',
    description: 'Search index for fast entity lookup - optimized for AI natural language search',
    columns: [] // 7 columns - will be populated from DDL
  },
];
