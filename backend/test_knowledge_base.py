"""
Test script for knowledge-based AI framework (Phase 1).
Tests Context Builder and AI Service integration.
"""
import sys
import os
from pathlib import Path

# Add backend to path
backend_dir = Path(__file__).resolve().parent
sys.path.insert(0, str(backend_dir))

from app.services.context_builder import get_context_builder
from app.services.ai_service import ai_service


def test_knowledge_base_validation():
    """Test 1: Validate knowledge base exists for Stripe."""
    print("\n" + "="*60)
    print("TEST 1: Knowledge Base Validation")
    print("="*60)
    
    context_builder = get_context_builder()
    
    # Check available sources
    sources = context_builder.get_available_sources()
    print(f"✓ Available sources: {sources}")
    
    # Validate Stripe knowledge base
    validation = context_builder.validate_knowledge_base('Stripe_Staging_V2')
    print(f"\n✓ Stripe_Staging_V2 knowledge base valid: {validation['valid']}")
    print(f"  Files:")
    for filename, info in validation['files'].items():
        status = "✓" if info['exists'] else "✗"
        print(f"    {status} {filename}")
    
    return validation['valid']


def test_context_building():
    """Test 2: Build Phase 1 context from knowledge base."""
    print("\n" + "="*60)
    print("TEST 2: Context Building")
    print("="*60)
    
    context_builder = get_context_builder()
    
    # Sample DDL
    sample_ddl = """
CREATE TABLE connected_accounts (
    id STRING,
    business_type STRING,
    email STRING,
    charges_enabled STRING,
    created STRING
);

CREATE TABLE connected_account_charges (
    id STRING,
    connected_account_id STRING,
    amount INT64,
    currency STRING,
    status STRING
);
"""
    
    try:
        prompt, metadata = context_builder.build_phase1_context(
            source_system='Stripe_Staging_V2',
            user_ddl=sample_ddl
        )
        
        print(f"✓ Prompt assembled successfully")
        print(f"  Prompt size: {metadata['prompt_size_chars']:,} chars")
        print(f"  DDL size: {metadata['ddl_size_chars']:,} chars")
        print(f"  Knowledge files loaded: {', '.join(metadata['knowledge_files_loaded'])}")
        print(f"  Generated at: {metadata['generated_at']}")
        
        # Show first 500 chars of prompt
        print(f"\n  Prompt preview (first 500 chars):")
        print(f"  {'-'*56}")
        print(f"  {prompt[:500]}...")
        print(f"  {'-'*56}")
        
        return True, prompt, metadata
        
    except Exception as e:
        print(f"✗ Failed to build context: {str(e)}")
        return False, None, None


def test_ai_generation():
    """Test 3: Generate ER diagram using knowledge-based approach."""
    print("\n" + "="*60)
    print("TEST 3: AI Generation (Knowledge-Based)")
    print("="*60)
    
    # Check if API key is configured
    if not os.getenv("ANTHROPIC_API_KEY"):
        print("⚠️  ANTHROPIC_API_KEY not set - skipping AI generation test")
        print("   Set the API key in .env to test AI generation")
        return False
    
    sample_ddl = """
CREATE TABLE connected_accounts (
    id STRING,
    business_type STRING,
    email STRING,
    charges_enabled STRING,
    created STRING
);

CREATE TABLE connected_account_charges (
    id STRING,
    connected_account_id STRING,
    amount INT64,
    currency STRING,
    status STRING,
    created STRING
);
"""
    
    try:
        print("⏳ Calling AI service (this may take 10-30 seconds)...")
        
        success, mermaid, yaml_output, metadata, error = ai_service.generate_er_diagram_with_knowledge(
            ddl_script=sample_ddl,
            source_system='Stripe_Staging_V2',
            use_knowledge_base=True
        )
        
        if not success:
            print(f"✗ AI generation failed: {error}")
            return False
        
        print(f"\n✓ AI generation successful!")
        print(f"  Mermaid diagram: {len(mermaid):,} chars")
        print(f"  YAML analysis: {len(yaml_output):,} chars")
        
        if metadata and 'tokens' in metadata:
            tokens = metadata['tokens']
            print(f"\n  Token usage:")
            print(f"    Input:  {tokens['input']:,} tokens")
            print(f"    Output: {tokens['output']:,} tokens")
            print(f"    Total:  {tokens['total']:,} tokens")
            
            # Calculate cost (approximate)
            input_cost = tokens['input'] * 0.003 / 1000
            output_cost = tokens['output'] * 0.015 / 1000
            total_cost = input_cost + output_cost
            print(f"    Cost:   ${total_cost:.4f}")
        
        if metadata and 'knowledge_files_loaded' in metadata:
            print(f"\n  Knowledge files used: {', '.join(metadata['knowledge_files_loaded'])}")
        
        # Show preview of outputs
        print(f"\n  Mermaid preview (first 300 chars):")
        print(f"  {'-'*56}")
        print(f"  {mermaid[:300]}...")
        print(f"  {'-'*56}")
        
        print(f"\n  YAML preview (first 500 chars):")
        print(f"  {'-'*56}")
        print(f"  {yaml_output[:500]}...")
        print(f"  {'-'*56}")
        
        return True
        
    except Exception as e:
        print(f"✗ AI generation failed with exception: {str(e)}")
        import traceback
        traceback.print_exc()
        return False


def test_legacy_comparison():
    """Test 4: Compare knowledge-based vs legacy approach."""
    print("\n" + "="*60)
    print("TEST 4: Legacy Comparison (Optional)")
    print("="*60)
    
    if not os.getenv("ANTHROPIC_API_KEY"):
        print("⚠️  ANTHROPIC_API_KEY not set - skipping comparison test")
        return False
    
    sample_ddl = """
CREATE TABLE connected_accounts (
    id STRING,
    business_type STRING,
    email STRING
);
"""
    
    try:
        print("⏳ Testing legacy approach...")
        
        success_legacy, mermaid_legacy, yaml_legacy, error_legacy = ai_service.generate_er_diagram(
            ddl_script=sample_ddl,
            source_name='Stripe_Staging_V2'
        )
        
        print("⏳ Testing knowledge-based approach...")
        
        success_kb, mermaid_kb, yaml_kb, metadata_kb, error_kb = ai_service.generate_er_diagram_with_knowledge(
            ddl_script=sample_ddl,
            source_system='Stripe_Staging_V2',
            use_knowledge_base=True
        )
        
        print(f"\n✓ Comparison Results:")
        print(f"  Legacy approach:")
        print(f"    Success: {success_legacy}")
        print(f"    Mermaid: {len(mermaid_legacy) if mermaid_legacy else 0:,} chars")
        print(f"    YAML: {len(yaml_legacy) if yaml_legacy else 0:,} chars")
        
        print(f"\n  Knowledge-based approach:")
        print(f"    Success: {success_kb}")
        print(f"    Mermaid: {len(mermaid_kb) if mermaid_kb else 0:,} chars")
        print(f"    YAML: {len(yaml_kb) if yaml_kb else 0:,} chars")
        
        if metadata_kb and 'tokens' in metadata_kb:
            print(f"    Tokens: {metadata_kb['tokens']['total']:,}")
        
        return True
        
    except Exception as e:
        print(f"✗ Comparison failed: {str(e)}")
        return False


def main():
    """Run all tests."""
    print("\n" + "="*60)
    print("KNOWLEDGE-BASED AI FRAMEWORK - TEST SUITE")
    print("="*60)
    
    results = {}
    
    # Test 1: Validation
    results['validation'] = test_knowledge_base_validation()
    
    # Test 2: Context Building
    if results['validation']:
        success, prompt, metadata = test_context_building()
        results['context_building'] = success
    else:
        print("\n⚠️  Skipping context building test (validation failed)")
        results['context_building'] = False
    
    # Test 3: AI Generation
    if results['context_building']:
        results['ai_generation'] = test_ai_generation()
    else:
        print("\n⚠️  Skipping AI generation test (context building failed)")
        results['ai_generation'] = False
    
    # Test 4: Comparison (optional)
    results['comparison'] = test_legacy_comparison()
    
    # Summary
    print("\n" + "="*60)
    print("TEST SUMMARY")
    print("="*60)
    
    for test_name, passed in results.items():
        status = "✓ PASS" if passed else "✗ FAIL"
        print(f"  {status}: {test_name.replace('_', ' ').title()}")
    
    total_passed = sum(1 for p in results.values() if p)
    total_tests = len(results)
    
    print(f"\n  Total: {total_passed}/{total_tests} tests passed")
    
    if total_passed == total_tests:
        print("\n🎉 All tests passed!")
    elif total_passed > 0:
        print(f"\n⚠️  Some tests failed - review output above")
    else:
        print(f"\n❌ All tests failed - check configuration")
    
    print("="*60 + "\n")


if __name__ == "__main__":
    main()
