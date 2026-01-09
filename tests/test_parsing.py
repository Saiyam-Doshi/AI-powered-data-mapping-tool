#!/usr/bin/env python3
"""Test the CSV parsing with the actual AI response format"""

# Sample AI response (with markdown code fences)
sample_response = """```csv
target_table|target_column|source_table|source_column|transformation_required|joins_required|explanation|confidence_score
client_product_subscriptions|subscription_id|connected_account_subscriptions|id|NULL|NULL|Direct mapping of Stripe subscription ID|0.95
client_product_subscriptions|client_id|connected_account_subscriptions|customer|NULL|NULL|Maps Stripe customer reference to target client_id|0.90
client_product_subscriptions|status|connected_account_subscriptions|status|NULL|NULL|Direct mapping of subscription status|0.95
```

=== UNMAPPED TARGET FIELDS ===

No unmapped target fields
"""

# Import the parsing function
import sys
sys.path.insert(0, 'backend')
from app.routes.mapping import parse_mapping_csv

print("Testing CSV parsing...")
print("="*60)

mappings = parse_mapping_csv(sample_response)

print(f"✅ Parsed {len(mappings)} mappings\n")

for i, mapping in enumerate(mappings, 1):
    print(f"{i}. {mapping['target_column']}")
    print(f"   Source: {mapping['source_table']}.{mapping['source_column']}")
    print(f"   Confidence: {mapping['confidence_score']}")
    print(f"   Explanation: {mapping['explanation'][:60]}...")
    print()

if len(mappings) == 3:
    print("✅ SUCCESS! Parser correctly handled markdown code fences")
else:
    print(f"❌ FAILED! Expected 3 mappings, got {len(mappings)}")
