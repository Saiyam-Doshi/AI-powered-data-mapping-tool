#!/usr/bin/env python3
"""
Test script to see what the AI is actually returning
"""
import anthropic
import os
from pathlib import Path

# Load API key
from dotenv import load_dotenv
load_dotenv('backend/.env')

api_key = os.getenv("ANTHROPIC_API_KEY")
if not api_key:
    print("❌ ANTHROPIC_API_KEY not found")
    exit(1)

print("✅ API key loaded")

# Load prompt
prompt_path = Path("backend/MASTER_PROMPT_FIELD_MAPPING.txt")
with open(prompt_path, 'r') as f:
    system_prompt = f.read()

print(f"✅ Loaded prompt ({len(system_prompt)} chars)")

# Simple test message
user_message = """Please generate field mappings for the following:

SOURCE SCHEMA ANALYSIS (YAML from Phase 1):
database: Stripe_Staging_V2
tables:
  - name: connected_account_subscriptions
    columns:
      - name: id
        type: String
      - name: customer
        type: String
      - name: status
        type: String

TARGET SCHEMA (DDL):
create table aris_vsaas_db.client_product_subscriptions
(
    subscription_id String comment 'Unique identifier',
    client_id String comment 'Foreign key to platform_clients',
    status String comment 'Subscription status'
)

TARGET TABLE TO MAP: client_product_subscriptions

INSTRUCTIONS:
Generate field mappings following the 7-column CSV format with pipe delimiter (|).
Only suggest mappings with confidence >= 0.80.
Use NULL for empty values.

Output format:
target_table|target_column|source_table|source_column|transformation_required|joins_required|explanation|confidence_score
"""

print("\n" + "="*60)
print("Calling Anthropic API...")
print("="*60)

client = anthropic.Anthropic(api_key=api_key)

try:
    response = client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=16000,
        temperature=0.0,
        system=system_prompt,
        messages=[{
            "role": "user",
            "content": user_message
        }]
    )
    
    ai_output = response.content[0].text
    
    print("\n" + "="*60)
    print("AI RESPONSE:")
    print("="*60)
    print(ai_output)
    print("\n" + "="*60)
    print(f"Response length: {len(ai_output)} chars")
    print(f"Number of lines: {len(ai_output.split(chr(10)))}")
    print(f"Contains pipes: {'|' in ai_output}")
    print(f"Pipe count: {ai_output.count('|')}")
    print("="*60)
    
    # Try to find CSV section
    lines = ai_output.split('\n')
    csv_lines = [l for l in lines if '|' in l and l.count('|') >= 7]
    
    print(f"\nFound {len(csv_lines)} lines with 7+ pipes:")
    for i, line in enumerate(csv_lines[:5]):  # Show first 5
        print(f"  {i+1}. {line[:80]}...")
    
except Exception as e:
    print(f"\n❌ Error: {e}")
    import traceback
    traceback.print_exc()
