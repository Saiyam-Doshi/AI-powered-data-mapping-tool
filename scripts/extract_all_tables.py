#!/usr/bin/env python3
"""
Extract all table DDLs from aris_vsaas_db.sql and create JavaScript config
"""

import re

# Read the SQL file
with open('aris_vsaas_db.sql', 'r') as f:
    content = f.read()

# Split by 'create table' to get individual tables
tables = re.split(r'(?=create table aris_vsaas_db\.)', content)

# Extract each table's DDL
table_ddls = {}
for table_text in tables:
    if not table_text.strip():
        continue
    
    # Extract table name
    match = re.search(r'create table aris_vsaas_db\.(\w+)', table_text)
    if match:
        table_name = match.group(1)
        
        # Find the end of the table definition (semicolon after COMMENT)
        end_match = re.search(r"COMMENT.*?comment.*?';", table_text, re.DOTALL)
        if end_match:
            table_ddl = table_text[:end_match.end()].strip()
            table_ddls[table_name] = table_ddl

print(f"Found {len(table_ddls)} tables")
print("\nTable names:")
for i, name in enumerate(sorted(table_ddls.keys()), 1):
    print(f"{i}. {name}")

# Generate JavaScript config
js_config = """/**
 * Target DDL Scripts Configuration
 * 
 * SOURCE: aris_vsaas_db.sql
 * AUTO-GENERATED: Contains all {} tables from the SQL file
 */

export const TARGET_DDL_SCRIPTS = {{
""".format(len(table_ddls))

for table_name in sorted(table_ddls.keys()):
    ddl = table_ddls[table_name]
    # Escape backticks in DDL
    ddl_escaped = ddl.replace('`', '\\`').replace('${', '\\${')
    js_config += f"  '{table_name}': `\n{ddl_escaped}\n`,\n\n"

js_config += """}};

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
"""

# Write to file
with open('src/config/targetDDL_ALL.js', 'w') as f:
    f.write(js_config)

print(f"\n✅ Generated src/config/targetDDL_ALL.js with {len(table_ddls)} tables")
print("\nTo use this configuration:")
print("1. Backup current: mv src/config/targetDDL.js src/config/targetDDL_backup.js")
print("2. Use new config: mv src/config/targetDDL_ALL.js src/config/targetDDL.js")
