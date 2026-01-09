import anthropic
import os
from dotenv import load_dotenv
from pathlib import Path

# Load .env file
env_path = Path(__file__).resolve().parent / '.env'
load_dotenv(dotenv_path=env_path)

api_key = os.getenv("ANTHROPIC_API_KEY")

if not api_key:
    print("❌ ANTHROPIC_API_KEY not found in .env file")
    exit(1)

print(f"✓ API key loaded (starts with: {api_key[:10]}...)")
print(f"✓ Full key length: {len(api_key)} characters\n")

# Initialize client
client = anthropic.Anthropic(api_key=api_key)

# First, test the specific model you want
print("Testing Claude 3.5 Sonnet 20240620 specifically...\n")
try:
    response = client.messages.create(
        model="claude-3-5-sonnet-20240620",
        max_tokens=100,
        messages=[{"role": "user", "content": "Say hello"}]
    )
    print("✅ Claude 3.5 Sonnet 20240620 WORKS!")
    print(f"   Model: {response.model}")
    print(f"   Response: {response.content[0].text}\n")
except anthropic.NotFoundError as e:
    print(f"❌ Claude 3.5 Sonnet 20240620 - NOT FOUND")
    print(f"   This model is not available on your account\n")
except anthropic.PermissionDeniedError as e:
    print(f"❌ Claude 3.5 Sonnet 20240620 - PERMISSION DENIED")
    print(f"   Your account doesn't have access to this model\n")
except Exception as e:
    print(f"⚠️  Claude 3.5 Sonnet 20240620 - ERROR: {str(e)}\n")

# Test with a simple message to see which models work
test_models = [
    "claude-3-5-sonnet-latest",
    "claude-3-5-sonnet-20241022", 
    "claude-3-5-sonnet-20240620",
    "claude-3-opus-20240229",
    "claude-3-sonnet-20240229",
    "claude-3-haiku-20240307",
    "claude-2.1",
    "claude-2.0",
]

print("\nTesting available models...\n")

for model in test_models:
    try:
        response = client.messages.create(
            model=model,
            max_tokens=10,
            messages=[{"role": "user", "content": "Hi"}]
        )
        print(f"✅ {model} - WORKS")
    except anthropic.NotFoundError as e:
        print(f"❌ {model} - NOT FOUND")
    except Exception as e:
        print(f"⚠️  {model} - ERROR: {str(e)[:50]}")

print("\n✓ Test complete!")
