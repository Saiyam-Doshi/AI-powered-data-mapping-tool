/**
 * Target DDL Scripts Configuration
 * 
 * SOURCE: aris_vsaas_db.sql
 * AUTO-GENERATED: Contains all 32 tables from the SQL file
 */

export const TARGET_DDL_SCRIPTS = {
  'client_product_subscriptions': `
create table aris_vsaas_db.client_product_subscriptions
(
    subscription_id           String comment 'Unique identifier for this subscription - primary key',
    client_id                 String comment 'Foreign key to platform_clients',
    client_name               String comment 'Client name - denormalized',
    platform_id               String comment 'Foreign key to platforms',
    platform_name             String comment 'Platform name - denormalized',
    product_id                String comment 'Foreign key to platform_product_catalog',
    product_name              String comment 'Product name - denormalized',
    product_category          String comment 'Product category - denormalized',
    product_type              String comment 'Product type - denormalized',
    location_merchant_id      String comment 'Specific location if product is location-level',
    location_name             String comment 'Location name - denormalized',
    subscription_date         Date comment 'Date client subscribed to product',
    activation_date           Date comment 'Date product went live',
    first_usage_date          Nullable(Date) comment 'First time client actually used product',
    cancellation_date         Nullable(Date) comment 'Date subscription was canceled',
    cancellation_reason       String comment 'Why canceled: price, not_used, switched_provider, churned',
    subscription_status       String comment 'Current status: active, cancelled, suspended, trial',
    is_trial                  UInt8 comment 'Is this a trial: 1=yes, 0=no',
    trial_end_date            Nullable(Date) comment 'When trial ends',
    monthly_fee               Decimal(10, 2) comment 'Monthly fee for this subscription',
    setup_fee_charged         Decimal(10, 2) comment 'Setup fee charged',
    transaction_fee_bps       UInt16 comment 'Transaction fee for this subscription',
    transaction_fee_flat      Decimal(8, 2) comment 'Flat transaction fee',
    discount_percentage       Decimal(5, 2) comment 'Discount applied',
    contract_term_months      UInt16 comment 'Contract length in months',
    auto_renew                UInt8 comment 'Auto-renewal enabled: 1=yes, 0=no',
    sales_channel             String comment 'How sold: inbound, outbound, self_serve, upsell, cross_sell',
    sales_rep_id              String comment 'Sales rep who sold this',
    adoption_cohort           String comment 'When adopted: onboarding, early_adopter, late_adopter',
    was_bundled               UInt8 comment 'Part of bundle: 1=yes, 0=no',
    bundle_id                 String comment 'Bundle ID if applicable',
    avg_monthly_usage_volume  Decimal(18, 2) comment 'Average monthly usage volume',
    avg_monthly_usage_count   UInt32 comment 'Average monthly usage count',
    lifetime_revenue          Decimal(18, 2) comment 'Total revenue from this subscription',
    monthly_recurring_revenue Decimal(10, 2) comment 'Current MRR',
    client_state              String comment 'Client state - denormalized',
    client_region             String comment 'Client region - denormalized',
    vertical                  String comment 'Client vertical - denormalized',
    created_at                DateTime comment 'Record creation timestamp',
    updated_at                DateTime comment 'Most recent update timestamp',
    version                   UInt32 comment 'Version for ReplacingMergeTree'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', version)
        PARTITION BY toYYYYMM(subscription_date)
        ORDER BY (client_id, product_id, subscription_id, version)
        SETTINGS index_granularity = 8192
        COMMENT 'Client product subscriptions - tracks which clients have which products activated for adoption analysis' comment 'Client product subscriptions - tracks which clients have which products activated for adoption analysis';
`,

  'crm_opportunities': `
create table aris_vsaas_db.crm_opportunities
(
    opportunity_id         UInt64 comment 'Unique identifier for this opportunity - primary key',
    platform_id            String comment 'Foreign key to platforms',
    client_id              String comment 'Foreign key to platform_clients if existing client - empty for prospects',
    prospect_id            String comment 'Foreign key to saas_clients_unattached if prospect - empty for existing clients',
    opportunity_name       String comment 'Descriptive name for this opportunity',
    opportunity_type       String comment 'Type: new_client, upsell, cross_sell, renewal, expansion',
    stage                  String comment 'Sales stage: prospect, qualified, demo, proposal, negotiation, closed_won, closed_lost',
    estimated_value_annual Decimal(10, 2) comment 'Projected annual value - pipeline value calculation',
    probability_pct        Decimal(5, 2) comment 'Percentage likelihood of closing: 75.00 = 75% - weighted pipeline',
    expected_close_date    Date comment 'Projected close date',
    actual_close_date      Nullable(Date) comment 'Actual close date if closed',
    owner_id               String comment 'Foreign key to sales_teams - opportunity owner',
    competitive_vendor     String   default '' comment 'Competing vendor if applicable',
    notes                  String   default '' comment 'Opportunity notes',
    created_at             DateTime default now() comment 'Record creation timestamp',
    updated_at             DateTime default now() comment 'Most recent update timestamp'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        ORDER BY opportunity_id
        SETTINGS index_granularity = 8192
        COMMENT 'Sales opportunities for existing clients - tracks upsells, cross-sells, and additional product opportunities' comment 'Sales opportunities for existing clients - tracks upsells, cross-sells, and additional product opportunities';
`,

  'daily_payment_aggregates': `
create table aris_vsaas_db.daily_payment_aggregates
(
    aggregate_date                   Date,
    platform_id                      String,
    platform_name                    String,
    client_id                        String,
    client_name                      String,
    location_merchant_id             String,
    location_name                    String,
    processor_mid                    String         default '',
    sub_mid_id                       String         default '',
    device_id                        String         default '',
    device_vendor                    String         default '',
    device_model                     String         default '',
    processor_id                     String         default '',
    processor_name                   String         default '',
    pricing_model_applied            String         default '',
    specific_rate_bps                Decimal(6, 2)  default 0,
    specific_flat_fee_cents          Decimal(6, 2)  default 0,
    specific_interchange_bps         Decimal(6, 2)  default 0,
    payment_method_category          String         default '',
    card_network                     String         default '',
    card_type                        String         default '',
    card_product_type                String         default '',
    card_product_tier                String         default '',
    card_regulation                  String         default '',
    ach_type                         String         default '',
    bank_account_type                String         default '',
    wallet_provider                  String         default '',
    bnpl_provider                    String         default '',
    card_presence                    String         default '',
    entry_mode                       String         default '',
    channel_type                     String         default 'unknown',
    channel_subtype                  String         default '',
    transaction_type                 String         default '',
    is_recurring                     UInt8          default 0,
    transaction_count                Nullable(UInt32),
    gross_volume                     Decimal(18, 2),
    refund_count                     Nullable(UInt32),
    refund_volume                    Decimal(18, 2) default 0,
    authorization_count              Nullable(UInt32),
    authorization_attempted_count    Nullable(UInt32),
    authorization_approved_count     Nullable(UInt32),
    authorization_declined_count     Nullable(UInt32),
    authorization_approved_volume    Decimal(18, 2) default 0,
    decline_reason_code              String         default '',
    chargeback_count                 Nullable(UInt32),
    chargeback_volume                Decimal(18, 2) default 0,
    chargeback_lost_count            Nullable(UInt32),
    chargeback_won_count             Nullable(UInt32),
    chargeback_pending_count         Nullable(UInt32),
    chargeback_fees                  Decimal(18, 4) default 0,
    chargeback_lost_volume           Decimal(18, 2) default 0,
    avg_ticket_size                  Nullable(Decimal(10, 2)),
    interchange_cost                 Nullable(Decimal(18, 4)),
    interchange_rate_bps             Nullable(Decimal(6, 2)),
    network_assessment_cost          Nullable(Decimal(18, 4)),
    network_assessment_rate_bps      Nullable(Decimal(6, 2)),
    processor_markup_cost            Nullable(Decimal(18, 4)),
    processor_markup_rate_bps        Nullable(Decimal(6, 2)),
    processor_per_txn_fee_cost       Nullable(Decimal(18, 4)),
    total_cost_to_processor          Nullable(Decimal(18, 4)),
    platform_processing_fee_rev      Decimal(18, 4),
    surcharge_enabled                UInt8          default 0,
    surcharge_collected              Decimal(18, 4) default 0,
    gross_margin_amount              Nullable(Decimal(18, 4)),
    gross_margin_bps                 Nullable(Decimal(8, 2)),
    effective_rate_to_client         Decimal(5, 4),
    downgrade_count                  Nullable(UInt32),
    downgrade_volume                 Decimal(18, 2) default 0,
    downgrade_cost                   Nullable(Decimal(18, 4)),
    interchange_data_level           String         default 'L1',
    interchange_data_level_qualified String         default 'L1',
    interchange_qualification_gap    String         default '',
    location_city                    String         default '',
    location_state                   String         default '',
    location_region                  String         default '',
    created_at                       DateTime       default now(),
    updated_at                       DateTime       default now()
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        PARTITION BY toYYYYMM(aggregate_date)
        ORDER BY (aggregate_date, platform_id, client_id, location_merchant_id, processor_mid, sub_mid_id, device_id,
                  device_vendor, device_model, processor_id, pricing_model_applied, specific_rate_bps,
                  specific_flat_fee_cents, specific_interchange_bps, payment_method_category, card_network, card_type,
                  card_product_type, card_product_tier, card_regulation, ach_type, bank_account_type, wallet_provider,
                  bnpl_provider, card_presence, entry_mode, channel_type, channel_subtype, transaction_type,
                  is_recurring, interchange_data_level, decline_reason_code, location_city, location_state,
                  location_region)
        SETTINGS index_granularity = 8192
        COMMENT 'Daily payment aggregates with specific per-transaction pricing' comment 'Daily payment aggregates with specific per-transaction pricing';
`,

  'disbursements': `
create table aris_vsaas_db.disbursements
(
    disbursement_date   Date comment 'Date disbursement was initiated',
    platform_id         String comment 'Foreign key to platforms',
    source_client_id    String comment 'Foreign key to platform_clients - originating client if applicable',
    source_client_name  String comment 'Source client name - denormalized',
    destination_type    String comment 'Recipient type: vendor, sub_merchant, affiliate, employee - categorizes disbursement purpose',
    disbursement_type   String comment 'Purpose: payout, commission, split_payment, refund, vendor_payment',
    processor_id        String comment 'Foreign key to processors - which processor handled disbursement',
    processor_name      String comment 'Processor name - denormalized',
    disbursement_method String comment 'Method: ach, wire, check, instant_transfer - determines speed and cost',
    disbursement_count  UInt32 comment 'Number of individual disbursements in this batch',
    gross_amount        Decimal(18, 2) comment 'Total disbursement amount before fees',
    processing_fee      Decimal(10, 2) comment 'Fees for processing disbursements',
    net_amount          Decimal(18, 2) comment 'Net amount disbursed: gross_amount - processing_fee',
    failed_count        UInt32   default 0 comment 'Number of failed disbursements - indicates account issues',
    returned_count      UInt32   default 0 comment 'Number of returned disbursements - indicates invalid accounts',
    created_at          DateTime default now() comment 'Record creation timestamp',
    updated_at          DateTime default now() comment 'Most recent update timestamp'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        PARTITION BY toYYYYMM(disbursement_date)
        ORDER BY (disbursement_date, platform_id, source_client_id)
        SETTINGS index_granularity = 8192
        COMMENT 'Disbursement transactions (money out) - tracks when platform sends funds to clients, vendors, or other recipients' comment 'Disbursement transactions (money out) - tracks when platform sends funds to clients, vendors, or other recipients';
`,

  'hardware_lease_payments': `
create table aris_vsaas_db.hardware_lease_payments
(
    lease_id                 String comment 'Foreign key to hardware_leases - which lease this payment belongs to',
    payment_number           UInt8 comment 'Sequential payment number: 1, 2, 3, etc. - tracks payment order',
    payment_year             UInt16 comment 'Year payment was due - used for reporting',
    payment_month            UInt8 comment 'Month (1-12) payment was due - used for reporting',
    payment_date             Date comment 'Date payment was actually received',
    payment_due_date         Date comment 'Date payment was originally due - used to calculate lateness',
    payment_received_date    Nullable(Date) comment 'Date payment was received - NULL if not yet paid',
    platform_id              String comment 'Foreign key to platforms - denormalized',
    client_id                String comment 'Foreign key to platform_clients - denormalized',
    client_name              String comment 'Client name - denormalized for reporting',
    location_merchant_id     String comment 'Foreign key to merchant_locations - denormalized',
    product_name             String comment 'Product name - denormalized for reporting',
    device_serial_number     String comment 'Device serial number - denormalized for reporting',
    scheduled_payment_amount Decimal(10, 2) comment 'Expected payment amount per lease contract',
    actual_payment_amount    Decimal(10, 2) comment 'Actual amount paid - may differ if partial payment',
    late_fee                 Decimal(10, 2) default 0 comment 'Late fee charged if payment was late - additional revenue',
    payment_status           String comment 'Status: paid, pending, late, missed, waived - tracks collection',
    days_late                UInt16         default 0 comment 'Number of days payment was late: payment_received_date - payment_due_date',
    created_at               DateTime       default now() comment 'Record creation timestamp',
    updated_at               DateTime       default now() comment 'Most recent update timestamp'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        PARTITION BY toYYYYMM(payment_date)
        ORDER BY (payment_date, lease_id, payment_number)
        SETTINGS index_granularity = 8192
        COMMENT 'Individual lease payment transactions - tracks payment history and delinquencies for hardware leases' comment 'Individual lease payment transactions - tracks payment history and delinquencies for hardware leases';
`,

  'hardware_leases': `
create table aris_vsaas_db.hardware_leases
(
    lease_id                 String comment 'Unique identifier for this lease contract - primary key',
    lease_start_date         Date comment 'Date lease contract began - start of recurring revenue',
    platform_id              String comment 'Foreign key to platforms',
    platform_name            String comment 'Platform name - denormalized',
    client_id                String comment 'Foreign key to platform_clients - lessee',
    client_name              String comment 'Client name - denormalized',
    location_merchant_id     String comment 'Foreign key to merchant_locations - where device is deployed',
    product_id               String comment 'Foreign key to product catalog - leased device SKU',
    product_name             String comment 'Product name - denormalized',
    product_category         String comment 'Product category - denormalized',
    device_serial_number     String comment 'Serial number of leased device - links to payment_devices',
    device_vendor            String comment 'Device manufacturer - denormalized',
    device_model             String comment 'Device model - denormalized',
    lease_term_months        UInt16 comment 'Length of lease contract in months - typically 12, 24, 36, or 48 months',
    monthly_lease_payment    Decimal(10, 2) comment 'Monthly payment amount - recurring revenue',
    total_lease_revenue      Decimal(10, 2) comment 'Total revenue over lease term: monthly_lease_payment × lease_term_months',
    lease_end_date           Date comment 'Date lease contract ends - calculated from start date and term',
    has_buyout_option        UInt8          default 1 comment 'Client has option to purchase at end: 1=yes, 0=no',
    buyout_amount            Decimal(10, 2) default 0 comment 'Purchase price at end of lease if buyout option exists',
    lease_status             String comment 'Status: active, completed, terminated_early, defaulted - tracks contract lifecycle',
    payments_made_count      UInt16         default 0 comment 'Number of payments received to date - tracks payment progress',
    payments_remaining_count UInt16 comment 'Number of payments remaining until lease end',
    total_paid_to_date       Decimal(10, 2) default 0 comment 'Cumulative amount paid: payments_made_count × monthly_lease_payment',
    remaining_lease_value    Decimal(10, 2) comment 'Remaining revenue: payments_remaining_count × monthly_lease_payment',
    early_termination_date   Nullable(Date) comment 'Date lease was terminated early if applicable',
    early_termination_fee    Decimal(10, 2) default 0 comment 'Fee charged for early termination',
    buyout_date              Nullable(Date) comment 'Date client exercised buyout option if applicable',
    default_date             Nullable(Date) comment 'Date lease went into default due to non-payment',
    notes                    String         default '' comment 'Additional notes about the lease',
    created_at               DateTime       default now() comment 'Record creation timestamp',
    updated_at               DateTime       default now() comment 'Most recent update timestamp'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        PARTITION BY toYYYYMM(lease_start_date)
        ORDER BY (lease_start_date, platform_id, client_id, lease_id)
        SETTINGS index_granularity = 8192
        COMMENT 'Hardware device leases - tracks recurring lease revenue and contract management' comment 'Hardware device leases - tracks recurring lease revenue and contract management';
`,

  'hardware_sales': `
create table aris_vsaas_db.hardware_sales
(
    sale_id                       String comment 'Unique identifier for this sale - primary key',
    sale_date                     Date comment 'Date sale was completed - revenue recognition date',
    platform_id                   String comment 'Foreign key to platforms',
    platform_name                 String comment 'Platform name - denormalized for reporting',
    client_id                     String comment 'Foreign key to platform_clients - which client purchased device',
    client_name                   String comment 'Client name - denormalized for reporting',
    location_merchant_id          String comment 'Foreign key to merchant_locations - where device will be deployed',
    location_name                 String         default '' comment 'Location name - denormalized for reporting',
    product_id                    String comment 'Foreign key to product catalog - which device SKU was sold',
    product_name                  String comment 'Product name - denormalized for reporting',
    product_category              String comment 'Product category: terminal, reader, pos_system - groups similar products',
    product_type                  String comment 'Specific product type - more granular classification',
    device_serial_number          String         default '' comment 'Serial number of device sold - links to payment_devices table',
    device_vendor                 String         default '' comment 'Device manufacturer - denormalized for analysis',
    device_model                  String         default '' comment 'Device model - denormalized for analysis',
    quantity                      UInt16 comment 'Number of units sold - typically 1, but can be bulk orders',
    unit_sale_price               Decimal(10, 2) comment 'Price per unit charged to client - determines revenue',
    total_sale_price              Decimal(10, 2) comment 'Total sale amount: quantity × unit_sale_price',
    unit_cost                     Decimal(10, 2) comment 'Cost per unit to platform - determines profitability',
    total_cost                    Decimal(10, 2) comment 'Total cost: quantity × unit_cost',
    gross_profit                  Decimal(10, 2) comment 'Profit before commissions: total_sale_price - total_cost',
    margin_percentage             Decimal(5, 2) comment 'Gross margin: (gross_profit / total_sale_price) × 100',
    agent_commission_pct          Decimal(5, 2)  default 0 comment 'Sales commission percentage if applicable',
    agent_commission_amount       Decimal(10, 2) default 0 comment 'Sales commission amount: gross_profit × agent_commission_pct',
    platform_net_after_commission Decimal(10, 2) comment 'Net profit after commission: gross_profit - agent_commission_amount',
    shipping_date                 Nullable(Date) comment 'Date device was shipped to client',
    delivery_date                 Nullable(Date) comment 'Date device was delivered to client',
    installation_date             Nullable(Date) comment 'Date device was installed and activated',
    sale_status                   String comment 'Status: completed, shipped, returned, refunded - tracks fulfillment',
    return_date                   Nullable(Date) comment 'Date device was returned if applicable',
    notes                         String         default '' comment 'Additional notes about the sale',
    created_at                    DateTime       default now() comment 'Record creation timestamp',
    updated_at                    DateTime       default now() comment 'Most recent update timestamp'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        PARTITION BY toYYYYMM(sale_date)
        ORDER BY (sale_date, platform_id, client_id, sale_id)
        SETTINGS index_granularity = 8192
        COMMENT 'Hardware device sales transactions - tracks one-time device sales revenue and profitability' comment 'Hardware device sales transactions - tracks one-time device sales revenue and profitability';
`,

  'implementation_projects': `
create table aris_vsaas_db.implementation_projects
(
    project_id                   UInt64,
    platform_id                  String,
    client_id                    String,
    project_name                 String,
    project_type                 String,
    project_status               String,
    is_processor_migration       UInt8          default 0,
    old_processor_id             Nullable(String),
    new_processor_id             Nullable(String),
    migration_percentage         UInt8          default 0,
    planned_start_date           Date,
    actual_start_date            Nullable(Date),
    expected_go_live_date        Date,
    actual_go_live_date          Nullable(Date),
    project_manager_id           UInt64,
    estimated_monthly_volume     Decimal(18, 2) default 0,
    old_processor_effective_rate Nullable(Decimal(5, 4)),
    new_processor_effective_rate Nullable(Decimal(5, 4)),
    projected_monthly_impact     Nullable(Decimal(18, 2)),
    notes                        String         default '',
    created_at                   DateTime       default now(),
    updated_at                   DateTime       default now()
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        ORDER BY project_id
        SETTINGS index_granularity = 8192
        COMMENT 'Implementation projects including processor migrations' comment 'Implementation projects including processor migrations';
`,

  'lending_loans': `
create table aris_vsaas_db.lending_loans
(
    loan_id                   String comment 'Unique identifier for this loan/advance - primary key',
    loan_type                 String comment 'Type of financing: merchant_cash_advance, term_loan, line_of_credit, bnpl - determines repayment structure',
    platform_id               String comment 'Foreign key to platforms',
    platform_name             String comment 'Platform name - denormalized',
    client_id                 String comment 'Foreign key to platform_clients - which client received this loan',
    client_name               String comment 'Client name - denormalized',
    location_merchant_id      String comment 'Specific location for loan if applicable - may be empty for client-level loans',
    vertical                  String comment 'Industry vertical - denormalized for vertical-specific portfolio analysis',
    client_state              String comment 'Client state - denormalized for geographic portfolio analysis',
    client_region             String comment 'Client region - denormalized for regional analysis',
    origination_date          Date comment 'Date loan application was approved',
    funding_date              Date comment 'Date funds were disbursed to merchant - start of loan term and repayment',
    first_payment_date        Date comment 'Date first payment was due or collected',
    maturity_date             Date comment 'Expected full repayment date based on terms',
    principal_amount          Decimal(18, 2) comment 'Principal amount advanced to merchant - initial loan value',
    factor_rate               Decimal(5, 4) comment 'Factor rate for MCA: 1.20 = merchant repays 120% of advance - typical range 1.10-1.50',
    total_payback_amount      Decimal(18, 2) comment 'Total amount merchant must repay - includes fees and factor rate',
    interest_rate_apr         Decimal(5, 2) comment 'Annual interest rate for term loans - alternative to factor rate',
    repayment_type            String comment 'How loan is repaid: daily_percentage, fixed_daily, weekly, monthly',
    repayment_percentage      Decimal(5, 2) comment 'Percentage of daily sales withheld for MCA repayment: 10.00 = 10% - only for MCA loans',
    daily_ach_amount          Decimal(10, 2) comment 'Fixed daily ACH amount for term loans',
    term_length_days          UInt16 comment 'Loan term in days - typical range 90-365 days for short-term capital',
    estimated_term_months     UInt16 comment 'Estimated term in months for reporting purposes',
    loan_status               String comment 'Current status: active, paid_off, defaulted, in_collections, charged_off - primary performance indicator',
    current_balance_remaining Decimal(18, 2) comment 'Remaining balance owed - decreases as payments are made',
    total_paid_to_date        Decimal(18, 2) comment 'Cumulative amount paid so far',
    total_principal_paid      Decimal(18, 2) comment 'Principal portion paid - excludes interest/fees',
    total_interest_paid       Decimal(18, 2) comment 'Interest portion paid',
    days_outstanding          UInt16 comment 'Number of days since funding - used for repayment velocity analysis',
    days_past_due             UInt16   default 0 comment 'For fixed payment loans, days since missed payment - delinquency metric',
    paid_off_date             Nullable(Date) comment 'Actual date loan was paid off - NULL for active loans',
    default_date              Nullable(Date) comment 'Date loan went into default - NULL for performing loans',
    charged_off_date          Nullable(Date) comment 'Date loan was written off as loss',
    origination_fee           Decimal(10, 2) comment 'One-time origination fee charged - upfront revenue',
    total_interest_revenue    Decimal(18, 2) comment 'Total interest revenue: total_payback_amount - principal_amount',
    gross_revenue             Decimal(18, 2) comment 'Total revenue: origination_fee + total_interest_revenue',
    cost_of_capital           Decimal(18, 2) comment 'Cost to platform of capital lent - determines profitability',
    net_revenue               Decimal(18, 2) comment 'Net profit: gross_revenue - cost_of_capital',
    underwriting_score        UInt16 comment 'Internal underwriting score (0-1000) - higher = lower risk',
    risk_tier                 String comment 'Risk classification: A, B, C, D - determines pricing',
    client_credit_score       UInt16 comment 'Business credit score at approval if used',
    default_probability       Decimal(5, 4) comment 'Predicted default probability: 0.05 = 5% chance - from model',
    is_first_loan             UInt8 comment 'First loan to this client: 1=yes, 0=no - affects risk assessment',
    is_renewal                UInt8 comment 'Renewal of previous loan: 1=yes, 0=no - lower risk than first-time',
    is_defaulted              UInt8 comment 'Loan in default: 1=yes, 0=no - quick filter',
    is_performing             UInt8 comment 'Loan performing as expected: 1=yes, 0=no - health indicator',
    notes                     String   default '' comment 'Additional notes about the loan',
    created_at                DateTime default now() comment 'Record creation timestamp',
    updated_at                DateTime default now() comment 'Most recent update timestamp'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        PARTITION BY toYYYYMM(origination_date)
        ORDER BY (origination_date, platform_id, client_id, loan_id)
        SETTINGS index_granularity = 8192
        COMMENT 'Merchant capital loans and advances (MCA, term loans, BNPL) - embedded finance product leveraging payment data for underwriting' comment 'Merchant capital loans and advances (MCA, term loans, BNPL) - embedded finance product leveraging payment data for underwriting';
`,

  'lending_monthly_revenue': `
create table aris_vsaas_db.lending_monthly_revenue
(
    revenue_year                UInt16 comment 'Year for revenue recognition',
    revenue_month               UInt8 comment 'Month (1-12) for revenue recognition',
    revenue_date                Date comment 'First day of revenue month',
    loan_id                     String comment 'Foreign key to lending_loans',
    loan_type                   String comment 'Loan type - denormalized',
    platform_id                 String comment 'Foreign key to platforms',
    platform_name               String comment 'Platform name - denormalized',
    client_id                   String comment 'Foreign key to platform_clients',
    client_name                 String comment 'Client name - denormalized',
    vertical                    String comment 'Industry vertical - denormalized',
    client_state                String comment 'Client state - denormalized',
    client_region               String comment 'Client region - denormalized',
    loan_status                 String comment 'Loan status this month - denormalized',
    balance_start_of_month      Decimal(18, 2) comment 'Loan balance at start of month - used for interest calculation',
    balance_end_of_month        Decimal(18, 2) comment 'Loan balance at end of month - tracks paydown',
    principal_collected         Decimal(18, 2) comment 'Principal payments collected this month',
    interest_collected          Decimal(18, 2) comment 'Interest payments collected this month',
    fees_collected              Decimal(10, 2) comment 'Fees collected this month (late fees, etc.)',
    total_collected             Decimal(18, 2) comment 'Total payments collected: principal + interest + fees',
    days_past_due               UInt16 comment 'Days past due at month end - delinquency tracking',
    interest_revenue_recognized Decimal(18, 2) comment 'Interest revenue recognized for P&L (may differ from collected if accrual basis)',
    fee_revenue                 Decimal(10, 2) comment 'Fee revenue recognized for P&L',
    total_revenue_this_month    Decimal(18, 2) comment 'Total revenue recognized: interest_revenue_recognized + fee_revenue',
    created_at                  DateTime default now() comment 'Record creation timestamp',
    updated_at                  DateTime default now() comment 'Most recent update timestamp'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        PARTITION BY toYYYYMM(revenue_date)
        ORDER BY (revenue_date, platform_id, client_id, loan_id)
        SETTINGS index_granularity = 8192
        COMMENT 'Monthly revenue recognition for lending portfolio - tracks interest and fee revenue by loan for P&L reporting' comment 'Monthly revenue recognition for lending portfolio - tracks interest and fee revenue by loan for P&L reporting';
`,

  'location_region': `
create table aris_vsaas_db.location_region
(
    location_id String comment 'Unique identifier for this location - primary key',
    city        String   default '' comment 'City name',
    state       String   default '' comment 'State name',
    state_code  String   default '' comment 'Two-letter state code',
    zip         String   default '' comment 'ZIP/postal code',
    country     String   default 'USA' comment 'Country',
    region      String   default '' comment 'Geographic region: Northeast, Southeast, Midwest, West',
    updated_at  DateTime default now() comment 'Last update timestamp'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        ORDER BY location_id
        SETTINGS index_granularity = 8192
        COMMENT 'Geographic reference data - maps cities/states to regions for geographic analysis' comment 'Geographic reference data - maps cities/states to regions for geographic analysis';
`,

  'mcc_codes': `
create table aris_vsaas_db.mcc_codes
(
    mcc          String comment '4-digit MCC code - primary key',
    category     String   default '' comment 'High-level category: retail, food_service, professional_services',
    vertical     String   default '' comment 'Industry vertical: restaurant, healthcare, fitness, nonprofit',
    sub_vertical String   default '' comment 'Sub-vertical for more granular classification',
    description  String   default '' comment 'Plain English description of MCC code',
    updated_at   DateTime default now() comment 'Last update timestamp'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        ORDER BY mcc
        SETTINGS index_granularity = 8192
        COMMENT 'Merchant Category Codes reference - maps MCC codes to industries and verticals for categorization' comment 'Merchant Category Codes reference - maps MCC codes to industries and verticals for categorization';
`,

  'merchant_locations': `
create table aris_vsaas_db.merchant_locations
(
    location_merchant_id        String comment 'Unique identifier for this location/MID combination - primary key used throughout schema',
    client_id                   String comment 'Foreign key to platform_clients - identifies which client owns this location',
    platform_id                 String comment 'Foreign key to platforms - denormalized for query performance, enables platform-level location analysis',
    location_name               String comment 'Descriptive location name: "Main Street Store", "Downtown Location" - used in client-facing reports',
    location_dba_name           String         default '' comment 'DBA name specific to this location if different from corporate name - important for multi-brand franchises',
    processor_mid               String comment 'Merchant ID assigned by payment processor - required for matching processor data files to locations',
    processor_id                String comment 'Identifier for which processor handles this location: stripe, braintree, fiserv - handles clients with multiple processors',
    processor_name              String comment 'Processor display name - denormalized for reporting convenience, avoids join to processor reference table',
    location_id                 String comment 'Internal location identifier for address management - may link to separate address table',
    street_address              String         default '' comment 'Street address: "123 Main St, Suite 200" - used for verification and compliance checks',
    city                        String         default '' comment 'City name - enables city-level geographic analysis and market penetration reports',
    state                       String         default '' comment 'State/province code - critical for state-specific compliance, tax rates, and market analysis',
    zip                         String         default '' comment 'ZIP/postal code - enables ZIP-level demographics and competitive analysis',
    location_type               String         default 'physical' comment 'Location type: physical (brick-and-mortar), virtual (online-only), mobile (food truck, mobile service) - determines applicable payment channels',
    mcc_code                    String         default '' comment '4-digit Merchant Category Code - can vary by location for multi-vertical businesses (e.g., restaurant + bar)',
    accepts_card_present        UInt8          default 0 comment 'Can process in-person card transactions: 1=yes, 0=no - requires physical terminal equipment',
    accepts_card_not_present    UInt8          default 0 comment 'Can process phone/mail orders: 1=yes, 0=no - different interchange rates and risk profile than card-present',
    accepts_ecommerce           UInt8          default 0 comment 'Can process online transactions: 1=yes, 0=no - requires payment gateway integration',
    status                      String         default 'active' comment 'Current status: active, inactive, suspended, closed - filters operational locations in analytics',
    location_opened_date        Nullable(Date) comment 'Date physical location opened for business - predates payment processing for established businesses',
    onboarding_date             Date comment 'Date location was onboarded to payment processing - start of relationship for payments analytics',
    first_transaction_date      Nullable(Date) comment 'Date of first successful transaction - measures onboarding effectiveness, lag indicates activation issues',
    last_transaction_date       Nullable(Date) comment 'Most recent transaction date - used to identify dormant locations and processing trends',
    closed_date                 Nullable(Date) comment 'Date location ceased operations - used for churn analysis and location tenure calculations',
    estimated_monthly_volume    Decimal(18, 2) default 0 comment 'Projected monthly processing volume in dollars - from merchant application, used for pricing and reserves',
    estimated_monthly_txn_count UInt32         default 0 comment 'Projected monthly transaction count - helps identify high-volume, low-ticket vs low-volume, high-ticket merchants',
    has_sub_mids                UInt8          default 0 comment 'Indicator if this MID has sub-MIDs beneath it: 1=yes, 0=no - common in marketplace and platform models',
    sub_mid_count               UInt8          default 0 comment 'Number of sub-MIDs under this location - tracks complexity of payment routing and reporting',
    created_at                  DateTime       default now() comment 'Record creation timestamp',
    updated_at                  DateTime       default now() comment 'Most recent update timestamp - used by ReplacingMergeTree for deduplication'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        ORDER BY location_merchant_id
        SETTINGS index_granularity = 8192
        COMMENT 'Individual merchant locations and their associated merchant IDs (MIDs) - one location per MID, critical for location-level payment processing analytics and geographic performance analysis' comment 'Individual merchant locations and their associated merchant IDs (MIDs) - one location per MID, critical for location-level payment processing analytics and geographic performance analysis';
`,

  'merchant_sub_mids': `
create table aris_vsaas_db.merchant_sub_mids
(
    sub_mid_id             String comment 'Unique identifier for this sub-merchant ID - primary key for sub-MID analytics',
    location_merchant_id   String comment 'Foreign key to parent merchant_locations - establishes MID hierarchy',
    client_id              String comment 'Foreign key to platform_clients - denormalized for query performance',
    platform_id            String comment 'Foreign key to platforms - denormalized to enable platform-level sub-merchant analysis',
    processor_sub_mid      String comment 'Sub-merchant ID assigned by payment processor - matches to transaction data for reconciliation',
    processor_id           String comment 'Payment processor handling this sub-MID - enables multi-processor marketplace scenarios',
    channel_type           String comment 'Payment channel type for this sub-MID: online, retail, mobile, etc - determines transaction characteristics',
    channel_description    String   default '' comment 'Detailed description of channel - provides context for channel type',
    card_presence_type     String comment 'Card presence: card_present, card_not_present, ecommerce - affects interchange rates and fraud risk',
    status                 String   default 'active' comment 'Sub-merchant status: active, suspended, offboarded, under_review - filters active sub-merchants',
    activation_date        Date comment 'Date sub-merchant was activated - start of sub-merchant relationship',
    first_transaction_date Nullable(Date) comment 'First transaction processed for this sub-merchant - measures time-to-first-payment',
    last_transaction_date  Nullable(Date) comment 'Most recent transaction - identifies dormant sub-merchants for engagement campaigns',
    deactivation_date      Nullable(Date) comment 'Date sub-merchant was deactivated - used for sub-merchant retention analysis',
    created_at             DateTime default now() comment 'Record creation timestamp',
    updated_at             DateTime default now() comment 'Most recent update timestamp'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        ORDER BY sub_mid_id
        SETTINGS index_granularity = 8192
        COMMENT 'Sub-merchant IDs under parent locations for marketplace and platform business models - enables sub-merchant performance tracking and channel analysis' comment 'Sub-merchant IDs under parent locations for marketplace and platform business models - enables sub-merchant performance tracking and channel analysis';
`,

  'monthly_payment_residuals': `
create table aris_vsaas_db.monthly_payment_residuals
(
    residual_year                 UInt16,
    residual_month                UInt8,
    residual_date                 Date,
    platform_id                   String,
    platform_name                 String,
    client_id                     String,
    client_name                   String,
    client_legal_name             String,
    client_status                 String,
    client_lifecycle_stage        String,
    client_tenure_months          UInt16,
    location_merchant_id          String,
    location_name                 String,
    processor_mid                 String,
    location_city                 String,
    location_state                String,
    location_region               String,
    mcc_code                      String,
    vertical                      String,
    sub_vertical                  String,
    processor_id                  String,
    processor_name                String,
    processor_type                String,
    pricing_model                 String,
    transaction_count             UInt64         default 0,
    gross_volume                  Decimal(18, 2) default 0,
    refund_count                  UInt32         default 0,
    refund_volume                 Decimal(18, 2) default 0,
    chargeback_count              UInt32         default 0,
    chargeback_volume             Decimal(18, 2) default 0,
    chargeback_fees               Decimal(18, 4) default 0,
    avg_ticket                    Decimal(10, 2) default 0,
    gross_revenue                 Decimal(18, 4),
    interchange_fees              Nullable(Decimal(18, 4)),
    network_fees                  Nullable(Decimal(18, 4)),
    processor_fees                Nullable(Decimal(18, 4)),
    other_fees                    Nullable(Decimal(18, 4)),
    total_costs                   Nullable(Decimal(18, 4)),
    net_revenue_to_platform       Decimal(18, 4),
    agent_commission_pct          Decimal(5, 2)  default 0,
    agent_commission_amount       Decimal(18, 4) default 0,
    platform_net_after_commission Decimal(18, 4),
    revenue_per_transaction       Decimal(10, 4),
    margin_percentage             Nullable(Decimal(5, 2)),
    effective_rate_bps            Decimal(6, 2),
    volume_mom_change_pct         Decimal(6, 2),
    volume_mom_change_amount      Decimal(18, 2),
    revenue_mom_change_pct        Decimal(6, 2),
    revenue_mom_change_amount     Decimal(18, 4),
    volume_yoy_change_pct         Decimal(6, 2),
    volume_yoy_change_amount      Decimal(18, 2),
    is_new_location               UInt8,
    is_declining                  UInt8,
    is_at_risk                    UInt8,
    had_chargebacks               UInt8,
    had_high_refund_rate          UInt8,
    statement_source              String         default '',
    statement_received_date       Nullable(Date),
    data_quality_score            UInt8          default 100,
    created_at                    DateTime       default now(),
    updated_at                    DateTime       default now()
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        PARTITION BY toYYYYMM(residual_date)
        ORDER BY (residual_date, platform_id, client_id, location_merchant_id, processor_id)
        SETTINGS index_granularity = 8192
        COMMENT 'Monthly payment residuals - aggregated view' comment 'Monthly payment residuals - aggregated view';
`,

  'monthly_residual_mid_details': `
create table aris_vsaas_db.monthly_residual_mid_details
(
    residual_year                   UInt16 comment 'Year for this residual period',
    residual_month                  UInt8 comment 'Month (1-12) for this residual period',
    residual_date                   Date comment 'First day of residual month',
    platform_id                     String comment 'Foreign key to platforms',
    client_id                       String comment 'Foreign key to platform_clients',
    location_merchant_id            String comment 'Foreign key to merchant_locations',
    processor_id                    String comment 'Foreign key to processors',
    processor_mid                   String comment 'Processor merchant ID',
    visa_transaction_count          UInt32         default 0 comment 'Number of Visa transactions',
    visa_gross_volume               Decimal(18, 2) default 0 comment 'Total Visa transaction volume',
    mastercard_transaction_count    UInt32         default 0 comment 'Number of Mastercard transactions',
    mastercard_gross_volume         Decimal(18, 2) default 0 comment 'Total Mastercard transaction volume',
    amex_transaction_count          UInt32         default 0 comment 'Number of American Express transactions',
    amex_gross_volume               Decimal(18, 2) default 0 comment 'Total American Express transaction volume',
    discover_transaction_count      UInt32         default 0 comment 'Number of Discover transactions',
    discover_gross_volume           Decimal(18, 2) default 0 comment 'Total Discover transaction volume',
    other_network_transaction_count UInt32         default 0 comment 'Number of other network transactions (JCB, UnionPay, etc.)',
    other_network_gross_volume      Decimal(18, 2) default 0 comment 'Total other network transaction volume',
    credit_transaction_count        UInt32         default 0 comment 'Number of credit card transactions',
    credit_gross_volume             Decimal(18, 2) default 0 comment 'Total credit card volume',
    debit_transaction_count         UInt32         default 0 comment 'Number of debit card transactions',
    debit_gross_volume              Decimal(18, 2) default 0 comment 'Total debit card volume',
    prepaid_transaction_count       UInt32         default 0 comment 'Number of prepaid card transactions',
    prepaid_gross_volume            Decimal(18, 2) default 0 comment 'Total prepaid card volume',
    card_present_count              UInt32         default 0 comment 'Number of card-present (in-person) transactions',
    card_present_volume             Decimal(18, 2) default 0 comment 'Total card-present volume',
    card_not_present_count          UInt32         default 0 comment 'Number of card-not-present (phone/mail) transactions',
    card_not_present_volume         Decimal(18, 2) default 0 comment 'Total card-not-present volume',
    card_transaction_count          UInt32         default 0 comment 'Total card transactions across all types',
    card_gross_volume               Decimal(18, 2) default 0 comment 'Total card volume across all types',
    ach_transaction_count           UInt32         default 0 comment 'Number of ACH transactions',
    ach_gross_volume                Decimal(18, 2) default 0 comment 'Total ACH volume',
    wallet_transaction_count        UInt32         default 0 comment 'Number of digital wallet transactions (Apple Pay, Google Pay)',
    wallet_gross_volume             Decimal(18, 2) default 0 comment 'Total digital wallet volume',
    total_transaction_count         UInt32 comment 'Total transactions across all payment methods',
    total_gross_volume              Decimal(18, 2) comment 'Total volume across all payment methods',
    statement_source                String         default '' comment 'Data source: processor_api, residual_report, manual_entry',
    data_quality_score              UInt8          default 100 comment 'Data completeness score (0-100)',
    has_complete_breakdown          UInt8          default 1 comment 'Has full card brand/type breakdown: 1=yes, 0=no',
    created_at                      DateTime       default now() comment 'Record creation timestamp',
    updated_at                      DateTime       default now() comment 'Most recent update timestamp'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        PARTITION BY toYYYYMM(residual_date)
        ORDER BY (residual_date, platform_id, client_id, location_merchant_id, processor_id, processor_mid)
        SETTINGS index_granularity = 8192
        COMMENT 'Detailed monthly transaction breakdown by card brand and type - enables deep-dive analysis of transaction mix and interchange optimization' comment 'Detailed monthly transaction breakdown by card brand and type - enables deep-dive analysis of transaction mix and interchange optimization';
`,

  'monthly_subscription_revenue': `
create table aris_vsaas_db.monthly_subscription_revenue
(
    revenue_month              Date comment 'First day of revenue month - monthly recurring revenue recognition date',
    platform_id                String comment 'Foreign key to platforms',
    client_id                  String comment 'Foreign key to platform_clients',
    subscription_plan_id       String comment 'Foreign key to subscription plans - which plan client is on',
    subscription_plan_name     String comment 'Plan name: Starter, Professional, Enterprise - denormalized',
    subscription_tier          String comment 'Tier classification - denormalized',
    billing_frequency          String comment 'Billing cycle: monthly, annual, quarterly',
    base_monthly_recurring_rev Decimal(10, 2) comment 'Base MRR before discounts - catalog price',
    discount_amount            Decimal(10, 2) default 0 comment 'Discount applied to base MRR - promotional pricing',
    net_monthly_recurring_rev  Decimal(10, 2) comment 'Actual MRR recognized: base_monthly_recurring_rev - discount_amount',
    is_new_subscription        UInt8          default 0 comment 'First month of subscription: 1=yes, 0=no - new MRR',
    is_upgrade                 UInt8          default 0 comment 'Client upgraded plan this month: 1=yes, 0=no - expansion MRR',
    is_downgrade               UInt8          default 0 comment 'Client downgraded plan this month: 1=yes, 0=no - contraction MRR',
    is_churned                 UInt8          default 0 comment 'Client churned this month: 1=yes, 0=no - churned MRR',
    created_at                 DateTime       default now() comment 'Record creation timestamp',
    updated_at                 DateTime       default now() comment 'Most recent update timestamp'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        PARTITION BY toYYYYMM(revenue_month)
        ORDER BY (revenue_month, platform_id, client_id)
        SETTINGS index_granularity = 8192
        COMMENT 'Monthly SaaS subscription revenue by client and plan - tracks recurring software revenue separate from payment processing' comment 'Monthly SaaS subscription revenue by client and plan - tracks recurring software revenue separate from payment processing';
`,

  'payment_devices': `
create table aris_vsaas_db.payment_devices
(
    device_id                  String,
    sub_mid_id                 String,
    location_merchant_id       String,
    client_id                  String,
    platform_id                String,
    device_serial_number       String,
    device_vendor              String,
    device_model               String,
    device_type                String,
    supports_chip              UInt8    default 1,
    supports_contactless       UInt8    default 0,
    supports_magstripe         UInt8    default 1,
    supports_pin_entry         UInt8    default 0,
    device_status              String   default 'active',
    acquisition_date           Date,
    deployment_date            Date,
    first_transaction_date     Nullable(Date),
    last_transaction_date      Nullable(Date),
    last_maintenance_date      Nullable(Date),
    warranty_expiration_date   Nullable(Date),
    ownership_type             String   default 'leased',
    lease_monthly_payment      Nullable(Decimal(8, 2)),
    lease_end_date             Nullable(Date),
    device_age_months          Nullable(UInt16) comment 'Device age in months (NULL if unknown)',
    is_upgrade_candidate       UInt8    default 0,
    recommended_replacement    String   default '',
    last_30d_transaction_count UInt32   default 0,
    last_30d_error_count       UInt32   default 0,
    last_30d_offline_hours     UInt16   default 0,
    created_at                 DateTime default now(),
    updated_at                 DateTime default now()
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        ORDER BY device_id
        SETTINGS index_granularity = 8192
        COMMENT 'Payment devices/terminals for card-present transactions' comment 'Payment devices/terminals for card-present transactions';
`,

  'platform_clients': `
create table aris_vsaas_db.platform_clients
(
    client_id                   String comment 'Unique identifier for this client - primary key used across all client-related tables',
    platform_id                 String comment 'Foreign key to platforms table - determines which product suite this client subscribed to',
    client_name                 String comment 'Primary business name - how client refers to themselves, used in dashboards and reports',
    client_legal_name           String   default '' comment 'Legal business name for contracts and compliance - may differ from DBA name',
    client_dba_name             String   default '' comment 'Doing Business As name - alternate name client operates under, important for merchant account applications',
    client_type                 String   default 'business' comment 'Entity type: individual, business, nonprofit, government - determines applicable regulations and pricing',
    client_tier                 String   default 'standard' comment 'Service tier: free, starter, standard, pro, enterprise - drives feature access and pricing',
    headquarters_location_id    String   default '' comment 'Primary business location - used for geographic revenue analysis and state tax compliance',
    industry_vertical           String   default '' comment 'Specific industry: restaurant, fitness, healthcare, retail, nonprofit - used for cohort comparisons and vertical benchmarks',
    mcc_code                    String   default '' comment 'Merchant Category Code - 4-digit payment industry classification, determines interchange rates and processing rules',
    business_size               String   default '' comment 'Company size: solopreneur, small, medium, enterprise - helps identify expansion opportunities and appropriate product tiers',
    status                      String   default 'active' comment 'Current account status: active, suspended, churned, at_risk - primary filter for active client analytics',
    lifecycle_stage             String   default 'onboarding' comment 'Current phase: onboarding, activated, mature, at_risk, churned - enables lifecycle-based analysis and intervention strategies',
    signup_date                 Date comment 'Date client created account - used as cohort date for retention and LTV analysis',
    subscription_start_date     Nullable(Date) comment 'Date first paid subscription began - may differ from signup for trial users, marks true revenue start',
    payment_enabled_date        Nullable(Date) comment 'Date client activated payment processing - critical milestone for payment revenue analysis',
    first_transaction_date      Nullable(Date) comment 'Date of first successful payment transaction - measures time from enable to active processing',
    churn_date                  Nullable(Date) comment 'Date client canceled/churned - used for churn analysis and win-back campaigns, NULL for active clients',
    tax_id                      String   default '' comment 'EIN or SSN for tax reporting - required for 1099 generation, stored as string to preserve leading zeros',
    account_executive_id        Nullable(UInt64) comment 'Sales rep who closed this client - used for commission tracking and territory analysis',
    customer_success_manager_id Nullable(UInt64) comment 'CSM assigned to this client - used for workload balancing and retention responsibility',
    location_count              UInt16   default 1 comment 'Number of physical locations client operates - identifies multi-location opportunities for location-based products',
    mid_count                   UInt16   default 0 comment 'Number of merchant IDs client has - tracks payment processing scale, 0 means not yet processing',
    created_at                  DateTime default now() comment 'Record creation timestamp',
    updated_at                  DateTime default now() comment 'Most recent update timestamp - used by ReplacingMergeTree for deduplication'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        ORDER BY client_id
        SETTINGS index_granularity = 8192
        COMMENT 'Platform clients (customers) - businesses using the SaaS platform and potentially processing payments, core table for customer analytics and churn prediction' comment 'Platform clients (customers) - businesses using the SaaS platform and potentially processing payments, core table for customer analytics and churn prediction';
`,

  'platform_processor_relationships': `
create table aris_vsaas_db.platform_processor_relationships
(
    relationship_id             String,
    platform_id                 String,
    processor_id                String,
    processor_name              String,
    relationship_type           String,
    relationship_status         String,
    handles_card_payments       UInt8          default 1,
    handles_ach_payments        UInt8          default 0,
    handles_wallet_payments     UInt8          default 0,
    data_availability_level     String,
    provides_interchange_detail UInt8,
    provides_transaction_count  UInt8,
    provides_client_detail      UInt8,
    provides_channel_detail     UInt8,
    provides_card_detail        UInt8,
    pricing_model               String,
    interchange_basis_points    Nullable(Decimal(5, 2)),
    per_transaction_cents       Nullable(Decimal(6, 2)),
    flat_rate_percentage        Nullable(Decimal(5, 4)),
    flat_per_transaction_fee    Nullable(Decimal(6, 2)),
    revenue_share_percentage    Nullable(Decimal(5, 2)),
    qualified_rate              Nullable(Decimal(5, 4)),
    mid_qualified_rate          Nullable(Decimal(5, 4)),
    non_qualified_rate          Nullable(Decimal(5, 4)),
    activation_date             Date,
    sunset_date                 Nullable(Date),
    last_30d_volume             Decimal(18, 2) default 0,
    last_30d_transaction_count  UInt32         default 0,
    created_at                  DateTime       default now(),
    updated_at                  DateTime       default now()
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        ORDER BY (platform_id, processor_id)
        SETTINGS index_granularity = 8192
        COMMENT 'Platform-processor relationships with data availability metadata' comment 'Platform-processor relationships with data availability metadata';
`,

  'platform_product_catalog': `
create table aris_vsaas_db.platform_product_catalog
(
    product_id              String comment 'Unique identifier for this product SKU - primary key',
    product_code            String comment 'Short product code for internal reference',
    product_name            String comment 'Product name shown to clients',
    product_description     String comment 'Detailed product description',
    platform_id             String comment 'Foreign key to platforms - which platform offers this product',
    platform_name           String comment 'Platform name - denormalized',
    product_category        String comment 'High-level category: payments, software, hardware, lending, analytics',
    product_type            String comment 'Specific type: payment_processing, subscription_software, terminal, integration',
    product_tier            String comment 'Tier level: starter, professional, enterprise',
    is_core_product         UInt8 comment 'Included in base platform: 1=yes, 0=no',
    is_add_on               UInt8 comment 'Available as add-on: 1=yes, 0=no',
    requires_product_id     String comment 'Prerequisite product ID if any',
    pricing_model           String comment 'Pricing structure: flat_monthly, per_transaction, percentage, tiered, usage_based',
    monthly_fee             Decimal(10, 2) comment 'Base monthly subscription fee',
    setup_fee               Decimal(10, 2) comment 'One-time setup fee',
    transaction_fee_bps     UInt16 comment 'Transaction fee in basis points: 290 = 2.9%',
    transaction_fee_flat    Decimal(8, 2) comment 'Flat fee per transaction',
    minimum_monthly_fee     Decimal(10, 2) comment 'Minimum monthly charge',
    volume_tiers            String comment 'JSON string with tier breakpoints',
    available_for_verticals String comment 'Comma-separated verticals',
    available_channels      String comment 'Comma-separated channels',
    compliance_required     String comment 'Required compliance: PCI, GDPR, AML',
    launch_date             Date comment 'Date product became available',
    sunset_date             Nullable(Date) comment 'Date product will be discontinued',
    is_active               UInt8 comment 'Currently available: 1=yes, 0=no',
    is_beta                 UInt8 comment 'Still in beta: 1=yes, 0=no',
    sales_priority          UInt8 comment 'Sales priority (1-10)',
    commission_percentage   Decimal(5, 2) comment 'Sales commission rate',
    target_attach_rate      Decimal(5, 2) comment 'Target % of clients that should have this',
    created_at              DateTime comment 'Record creation timestamp',
    updated_at              DateTime comment 'Most recent update timestamp',
    version                 UInt32 comment 'Version for ReplacingMergeTree'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', version)
        PARTITION BY toYYYYMM(launch_date)
        ORDER BY (platform_id, product_id, version)
        SETTINGS index_granularity = 8192
        COMMENT 'Master product catalog for all platform offerings - defines pricing, availability, and product relationships' comment 'Master product catalog for all platform offerings - defines pricing, availability, and product relationships';
`,

  'platforms': `
create table aris_vsaas_db.platforms
(
    platform_id              String comment 'Unique identifier for this platform/brand - used throughout schema as foreign key',
    saas_company_id          String comment 'Parent SaaS company that owns this platform - enables roll-up reporting across all platforms',
    platform_name            String comment 'Customer-facing platform name - how clients refer to your product (e.g., "DonorPerfect")',
    platform_brand           String comment 'Brand name if different from platform name - used for white-label or rebranded offerings',
    platform_legal_name      String   default '' comment 'Legal entity name if platform operates as separate LLC - needed for regulatory filings',
    vertical_focus           String comment 'Primary industry vertical this platform serves - enables vertical-specific analytics and benchmarking',
    platform_model           String comment 'Business model type: vertical_saas (industry-specific), marketplace (multi-sided), embedded_payments (API-first)',
    payment_enabled          UInt8    default 0 comment 'Flag indicating if this platform has launched payment processing: 1=enabled, 0=not yet launched',
    payment_launch_date      Nullable(Date) comment 'Date payment processing went live - used to calculate time-to-monetization and payment tenure',
    headquarters_location_id String   default '' comment 'Primary business location for this platform - used for state-specific compliance requirements',
    platform_launch_date     Date comment 'Date this platform/product first launched - used to calculate platform age and maturity cohorts',
    platform_status          String   default 'active' comment 'Current operational status: active, beta, sunset, deprecated - filters out non-active platforms in analytics',
    created_at               DateTime default now() comment 'Record creation timestamp in analytics database',
    updated_at               DateTime default now() comment 'Most recent update timestamp - used by ReplacingMergeTree for version control'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        ORDER BY platform_id
        SETTINGS index_granularity = 8192
        COMMENT 'Product platforms and brands within the SaaS company - enables multi-brand performance tracking and vertical segmentation' comment 'Product platforms and brands within the SaaS company - enables multi-brand performance tracking and vertical segmentation';
`,

  'processors': `
create table aris_vsaas_db.processors
(
    processor_id                 String comment 'Unique identifier for processor - primary key used throughout schema',
    processor_name               String comment 'Processor display name: Stripe, Braintree, Fiserv, First Data - shown in UI and reports',
    processor_type               String comment 'Processor classification: gateway, front_end, back_end, iso - determines integration approach',
    supports_cards               UInt8         default 1 comment 'Can process card payments: 1=yes, 0=no',
    supports_ach                 UInt8         default 0 comment 'Can process ACH payments: 1=yes, 0=no',
    supports_wallets             UInt8         default 0 comment 'Can process digital wallets (Apple Pay, Google Pay): 1=yes, 0=no',
    provides_daily_data          UInt8         default 1 comment 'Provides daily transaction data: 1=yes, 0=no - determines data availability',
    provides_mid_level_breakdown UInt8         default 0 comment 'Provides MID-level detail: 1=yes, 0=no - enables location-level analysis',
    is_active                    UInt8         default 1 comment 'Currently active processor: 1=yes, 0=no - filters active processors',
    integration_start_date       Date comment 'Date integration began with this processor',
    integration_end_date         Nullable(Date) comment 'Date integration ended if no longer active',
    client_percentage            Decimal(5, 2) default 0 comment 'Percentage of clients using this processor - tracks processor penetration',
    created_at                   DateTime      default now() comment 'Record creation timestamp',
    updated_at                   DateTime      default now() comment 'Most recent update timestamp'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        ORDER BY processor_id
        SETTINGS index_granularity = 8192
        COMMENT 'Payment processor master list - defines available processors and their capabilities' comment 'Payment processor master list - defines available processors and their capabilities';
`,

  'product_bundles': `
create table aris_vsaas_db.product_bundles
(
    bundle_id               String comment 'Unique identifier for this bundle - primary key',
    bundle_name             String comment 'Bundle name',
    bundle_description      String comment 'Detailed description',
    platform_id             String comment 'Foreign key to platforms',
    platform_name           String comment 'Platform name - denormalized',
    included_product_ids    String comment 'Comma-separated product IDs in bundle',
    bundle_type             String comment 'Bundle type: starter_pack, growth_pack, enterprise_suite',
    regular_price           Decimal(10, 2) comment 'Sum of individual prices',
    bundle_price            Decimal(10, 2) comment 'Discounted bundle price',
    savings_amount          Decimal(10, 2) comment 'Dollar savings',
    savings_percentage      Decimal(5, 2) comment 'Percentage savings',
    available_for_tiers     String comment 'Which tiers can purchase',
    available_for_verticals String comment 'Which verticals can purchase',
    launch_date             Date comment 'Date bundle became available',
    sunset_date             Nullable(Date) comment 'Date bundle will be discontinued',
    is_active               UInt8 comment 'Currently available: 1=yes, 0=no',
    created_at              DateTime comment 'Record creation timestamp',
    updated_at              DateTime comment 'Most recent update timestamp',
    version                 UInt32 comment 'Version for ReplacingMergeTree'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', version)
        PARTITION BY toYYYYMM(launch_date)
        ORDER BY (platform_id, bundle_id, version)
        SETTINGS index_granularity = 8192
        COMMENT 'Product bundles with promotional pricing - enables bundle performance tracking' comment 'Product bundles with promotional pricing - enables bundle performance tracking';
`,

  'product_revenue': `
create table aris_vsaas_db.product_revenue
(
    revenue_year              UInt16 comment 'Revenue year',
    revenue_month             UInt8 comment 'Revenue month (1-12)',
    revenue_date              Date comment 'First day of revenue month',
    platform_id               String comment 'Foreign key to platforms',
    platform_name             String comment 'Platform name - denormalized',
    client_id                 String comment 'Foreign key to platform_clients',
    client_name               String comment 'Client name - denormalized',
    product_id                String comment 'Foreign key to platform_product_catalog',
    product_name              String comment 'Product name - denormalized',
    product_category          String comment 'Product category - denormalized',
    subscription_id           String comment 'Foreign key to client_product_subscriptions',
    monthly_recurring_revenue Decimal(10, 2) comment 'Subscription fees for the month',
    usage_revenue             Decimal(18, 2) comment 'Transaction-based revenue',
    setup_fees                Decimal(10, 2) comment 'One-time setup fees',
    overage_fees              Decimal(10, 2) comment 'Fees for usage above tier limits',
    total_revenue             Decimal(18, 2) comment 'Sum of all revenue components',
    cost_of_goods_sold        Decimal(18, 2) comment 'Direct costs: interchange, processor fees, API costs',
    gross_profit              Decimal(18, 2) comment 'Revenue minus COGS',
    gross_margin_pct          Decimal(5, 2) comment 'Gross profit as percentage of revenue',
    active_users_count        UInt32 comment 'Number of active users',
    transaction_count         UInt32 comment 'Number of transactions',
    transaction_volume        Decimal(18, 2) comment 'Total dollar volume processed',
    client_state              String comment 'Client state - denormalized',
    client_region             String comment 'Client region - denormalized',
    vertical                  String comment 'Client vertical - denormalized',
    product_tier              String comment 'Product tier - denormalized',
    created_at                DateTime comment 'Record creation timestamp',
    updated_at                DateTime comment 'Most recent update timestamp',
    version                   UInt32 comment 'Version for ReplacingMergeTree'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', version)
        PARTITION BY toYYYYMM(revenue_date)
        ORDER BY (revenue_date, platform_id, product_id, client_id, version)
        SETTINGS index_granularity = 8192
        COMMENT 'Monthly product revenue with P&L breakdown - enables product profitability analysis' comment 'Monthly product revenue with P&L breakdown - enables product profitability analysis';
`,

  'saas_clients_unattached': `
create table aris_vsaas_db.saas_clients_unattached
(
    prospect_id                 String comment 'Unique identifier for prospect',
    platform_id                 String comment 'Foreign key to platforms table',
    prospect_name               String comment 'Business name of prospect',
    location_id                 String         default '' comment 'Geographic location identifier',
    prospect_status             String         default 'new' comment 'Current status: new, qualified, demo_scheduled, contract_sent, onboarding, lost, converted',
    prospect_type               String         default 'direct' comment 'Lead source type: direct, inbound, outbound, referral, partner',
    current_vendor              String         default '' comment 'Current payment processor name',
    current_pricing_model       String         default '' comment 'Current pricing structure (interchange_plus, flat_rate, tiered)',
    current_rate_percentage     Nullable(Float64) comment 'Current effective processing rate as percentage',
    current_flat_fee            Nullable(Float64) comment 'Current flat per-transaction fee in dollars',
    competitive_pain_points     String         default '' comment 'Reasons for considering switch',
    estimated_monthly_volume    Decimal(18, 2) default 0 comment 'Estimated monthly payment processing volume',
    estimated_monthly_txn_count UInt32         default 0 comment 'Estimated monthly transaction count',
    opportunity_value_annual    Decimal(18, 2) default 0 comment 'Projected annual revenue if converted',
    assigned_sales_rep_id       Nullable(UInt64) comment 'Sales rep ID who owns this prospect',
    discovery_date              Nullable(Date) comment 'Date prospect was first identified',
    qualification_date          Nullable(Date) comment 'Date prospect was qualified',
    expected_close_date         Nullable(Date) comment 'Projected close date',
    converted_to_client_id      Nullable(String) comment 'Client ID if converted (FK to platform_clients)',
    actual_close_date           Nullable(Date) comment 'Actual date closed (won or lost)',
    lost_reason                 String         default '' comment 'Reason if lost: price, competitor, timing, features',
    notes                       String         default '' comment 'Sales notes and context',
    created_at                  DateTime       default now() comment 'Record creation timestamp',
    updated_at                  DateTime       default now() comment 'Last update timestamp'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        ORDER BY prospect_id
        SETTINGS index_granularity = 8192
        COMMENT 'SaaS clients without payment processing - track attach rate' comment 'SaaS clients without payment processing - track attach rate';
`,

  'saas_company': `
create table aris_vsaas_db.saas_company
(
    company_id               String comment 'Unique identifier for the SaaS company - typically your company',
    company_name             String comment 'Business name used in marketing and customer-facing materials',
    company_legal_name       String comment 'Legal entity name as registered with state/country - used for contracts and compliance',
    industry_vertical        String comment 'Primary industry vertical served: nonprofit, healthcare, fitness, restaurant, retail, b2b_saas - used for cohort analysis and benchmarking',
    platform_count           UInt8 comment 'Number of distinct platforms/brands operated - tracks portfolio size for multi-brand companies',
    headquarters_location_id String   default '' comment 'Reference to locations table for HQ address - used for multi-state tax reporting',
    created_at               DateTime default now() comment 'Timestamp when company record was first created in system',
    updated_at               DateTime default now() comment 'Timestamp of most recent update - used by ReplacingMergeTree for deduplication'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        ORDER BY company_id
        SETTINGS index_granularity = 8192
        COMMENT 'Top-level SaaS company entity - represents your company using Aris Insights for payments analytics' comment 'Top-level SaaS company entity - represents your company using Aris Insights for payments analytics';
`,

  'sales_teams': `
create table aris_vsaas_db.sales_teams
(
    person_id        UInt64 comment 'Unique identifier for this person - primary key',
    full_name        String comment 'Full name of team member',
    email            String   default '' comment 'Email address',
    role             String comment 'Role: sales_rep, account_executive, customer_success_manager, sales_manager',
    title            String   default '' comment 'Job title',
    territory        String   default '' comment 'Geographic or vertical territory assigned',
    region           String   default '' comment 'Geographic region',
    manager_id       Nullable(UInt64) comment 'Foreign key to sales_teams - reports to which manager',
    start_date       Date comment 'Employment start date',
    termination_date Nullable(Date) comment 'Employment end date if no longer employed',
    status           String   default 'active' comment 'Status: active, inactive, terminated',
    created_at       DateTime default now() comment 'Record creation timestamp',
    updated_at       DateTime default now() comment 'Most recent update timestamp'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', updated_at)
        ORDER BY person_id
        SETTINGS index_granularity = 8192
        COMMENT 'Sales and customer success team members - tracks personnel for territory management and commission tracking' comment 'Sales and customer success team members - tracks personnel for territory management and commission tracking';
`,

  'vsaas_entity_directory': `
create table aris_vsaas_db.vsaas_entity_directory
(
    entity_id               String,
    entity_type             String,
    entity_name             String,
    entity_legal_name       String,
    entity_status           String,
    entity_tier             Nullable(String),
    parent_platform_id      Nullable(String),
    parent_platform_name    Nullable(String),
    parent_client_id        Nullable(String),
    parent_client_name      Nullable(String),
    account_executive_id    Nullable(UInt64),
    account_executive_name  Nullable(String),
    assigned_sales_rep_id   Nullable(UInt64),
    assigned_sales_rep_name Nullable(String),
    location_state          String   default '',
    location_region         String   default '',
    location_city           Nullable(String),
    processor_id            Nullable(String),
    processor_name          Nullable(String),
    signup_date             Nullable(Date),
    first_transaction_date  Nullable(Date),
    churn_date              Nullable(Date),
    current_monthly_volume  Nullable(Decimal(18, 2)),
    current_monthly_revenue Nullable(Decimal(18, 2)),
    current_mrr             Nullable(Decimal(8, 2)),
    client_count            Nullable(UInt32),
    location_count          Nullable(UInt32),
    search_keywords         String   default '',
    tags                    String   default '',
    last_updated            DateTime default now()
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', last_updated)
        ORDER BY entity_name
        SETTINGS index_granularity = 8192
        COMMENT 'Entity search directory for name-based and AI queries' comment 'Entity search directory for name-based and AI queries';
`,

  'vsaas_performance_snapshot': `
create table aris_vsaas_db.vsaas_performance_snapshot
(
    snapshot_date          Date,
    entity_id              String,
    entity_type            String,
    entity_name            String,
    mtd_volume             Decimal(18, 2) default 0,
    mtd_transaction_count  UInt32         default 0,
    mtd_revenue            Decimal(18, 2) default 0,
    mom_volume_growth_pct  Nullable(Float64),
    mom_revenue_growth_pct Nullable(Float64),
    volume_rank            Nullable(UInt32),
    revenue_rank           Nullable(UInt32),
    current_mrr            Nullable(Decimal(8, 2)),
    mrr_change_pct         Nullable(Float64),
    churn_risk_score       Nullable(Float64),
    nps_score              Nullable(Int8),
    health_status          String         default 'healthy',
    last_updated           DateTime       default now()
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', last_updated)
        PARTITION BY toYYYYMM(snapshot_date)
        ORDER BY (snapshot_date, entity_id)
        SETTINGS index_granularity = 8192
        COMMENT 'Current performance snapshot for quick AI queries' comment 'Current performance snapshot for quick AI queries';
`,

  'vsaas_relationship_map': `
create table aris_vsaas_db.vsaas_relationship_map
(
    source_entity_id      String,
    source_entity_type    String,
    source_entity_name    String,
    target_entity_id      String,
    target_entity_type    String,
    target_entity_name    String,
    relationship_type     String,
    relationship_strength Float64  default 0.5,
    combined_volume       Nullable(Decimal(18, 2)),
    relationship_start    Nullable(Date),
    relationship_end      Nullable(Date),
    is_active             UInt8    default 1,
    last_updated          DateTime default now()
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', last_updated)
        ORDER BY (source_entity_id, target_entity_id, relationship_type)
        SETTINGS index_granularity = 8192
        COMMENT 'Entity relationship graph for traversal queries' comment 'Entity relationship graph for traversal queries';
`,

  'vsaas_search_index': `
create table aris_vsaas_db.vsaas_search_index
(
    search_term            String comment 'Searchable term',
    search_term_normalized String comment 'Normalized term for matching',
    entity_id              String comment 'Foreign key to vsaas_entity_directory',
    entity_type            String comment 'Entity type',
    entity_name            String comment 'Entity name',
    relevance_score        UInt8    default 1. comment 'Relevance score (0-100)',
    last_updated           DateTime default now() comment 'Last update timestamp'
)
    engine = SharedReplacingMergeTree('/clickhouse/tables/{uuid}/{shard}', '{replica}', last_updated)
        ORDER BY search_term_normalized
        SETTINGS index_granularity = 8192
        COMMENT 'Search index for fast entity lookup - optimized for AI natural language search' comment 'Search index for fast entity lookup - optimized for AI natural language search';
`
};

/**
 * Get target DDL for a specific table
 * @param {string} tableName - Name of the target table
 * @returns {string} DDL script or empty string if not found
 */
export const getTargetDDL = (tableName) => {
  return TARGET_DDL_SCRIPTS[tableName] || '';
};

/**
 * Get list of all available target tables
 * @returns {Array<string>} Array of table names
 */
export const getTargetTableNames = () => {
  return Object.keys(TARGET_DDL_SCRIPTS);
};

/**
 * Check if a table has DDL configured
 * @param {string} tableName - Name of the target table
 * @returns {boolean} True if DDL exists
 */
export const hasTargetDDL = (tableName) => {
  return tableName in TARGET_DDL_SCRIPTS && TARGET_DDL_SCRIPTS[tableName].trim().length > 0;
};

/**
 * Get table count
 * @returns {number} Number of configured tables
 */
export const getTableCount = () => {
  return Object.keys(TARGET_DDL_SCRIPTS).length;
};

/**
 * Get ALL target DDL scripts combined
 * @returns {string} Combined DDL for all tables
 */
export const getAllTargetDDL = () => {
  return Object.values(TARGET_DDL_SCRIPTS).join('\n\n');
};
