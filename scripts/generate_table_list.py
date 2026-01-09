#!/usr/bin/env python3
"""
Generate MOCK_TARGET_TABLES array for App.js with all 32 tables
"""

import re

# Read the SQL file
with open('aris_vsaas_db.sql', 'r') as f:
    content = f.read()

# Split by 'create table' to get individual tables
tables = re.split(r'(?=create table aris_vsaas_db\.)', content)

# Extract table info
table_info = []
for table_text in tables:
    if not table_text.strip():
        continue
    
    # Extract table name
    name_match = re.search(r'create table aris_vsaas_db\.(\w+)', table_text)
    if not name_match:
        continue
    
    table_name = name_match.group(1)
    
    # Extract comment/description
    comment_match = re.search(r"COMMENT '([^']+)'", table_text)
    description = comment_match.group(1) if comment_match else f"{table_name} table"
    
    # Count columns (lines with 'comment' that are column definitions)
    column_lines = re.findall(r'^\s+\w+\s+\w+.*comment', table_text, re.MULTILINE)
    column_count = len(column_lines)
    
    table_info.append({
        'name': table_name,
        'description': description[:80],  # Truncate long descriptions
        'column_count': column_count
    })

# Sort by name
table_info.sort(key=lambda x: x['name'])

# Generate JavaScript array
js_array = "const MOCK_TARGET_TABLES = [\n"
for table in table_info:
    js_array += f"  {{\n"
    js_array += f"    name: '{table['name']}',\n"
    js_array += f"    description: '{table['description']}',\n"
    js_array += f"    columns: [] // {table['column_count']} columns - will be populated from DDL\n"
    js_array += f"  }},\n"
js_array += "];\n"

print(js_array)
print(f"\n✅ Generated array with {len(table_info)} tables")
print(f"Total columns across all tables: {sum(t['column_count'] for t in table_info)}")

# Save to file
with open('MOCK_TARGET_TABLES.js', 'w') as f:
    f.write(js_array)

print("\n📝 Saved to MOCK_TARGET_TABLES.js")
