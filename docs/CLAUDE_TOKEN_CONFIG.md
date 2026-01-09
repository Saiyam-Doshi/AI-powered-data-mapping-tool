# Claude Token Configuration

## ✅ Environment Variable Support Added

The code now supports configuring max output tokens via environment variable.

---

## 🔧 How to Set Max Tokens

### Option 1: Add to backend/.env file (Recommended)

```bash
# Edit backend/.env
echo "CLAUDE_MAX_OUTPUT_TOKENS=8192" >> backend/.env
```

### Option 2: Export in terminal before starting backend

```bash
export CLAUDE_MAX_OUTPUT_TOKENS=8192
cd backend
bash run.sh
```

### Option 3: Set inline when starting backend

```bash
cd backend
CLAUDE_MAX_OUTPUT_TOKENS=8192 bash run.sh
```

---

## ⚠️ Important Limits

**The API enforces a hard maximum of 8,192 tokens.**

Even if you set:
```bash
export CLAUDE_MAX_OUTPUT_TOKENS=64000
```

The code will **automatically cap it at 8,192** to prevent API errors:

```python
max_tokens = min(int(os.getenv("CLAUDE_MAX_OUTPUT_TOKENS", "8192")), 8192)
```

---

## 📊 What Happens with Different Values

| Environment Variable | Actual Value Used | Result |
|---------------------|-------------------|---------|
| Not set | 8,192 | Default (maximum) |
| `CLAUDE_MAX_OUTPUT_TOKENS=4096` | 4,096 | Uses your value |
| `CLAUDE_MAX_OUTPUT_TOKENS=8192` | 8,192 | Maximum allowed |
| `CLAUDE_MAX_OUTPUT_TOKENS=16000` | 8,192 | Capped at API max |
| `CLAUDE_MAX_OUTPUT_TOKENS=64000` | 8,192 | Capped at API max |

---

## 🎯 Recommended Settings

### For Phase 2 (Schema Analysis):
```bash
CLAUDE_MAX_OUTPUT_TOKENS=8192  # Use maximum for complete schemas
```

### For Phase 3 (Field Mapping):
```bash
CLAUDE_MAX_OUTPUT_TOKENS=8192  # Use maximum for more mappings per table
```

---

## 🧪 Testing the Configuration

### 1. Set the environment variable:
```bash
export CLAUDE_MAX_OUTPUT_TOKENS=8192
```

### 2. Restart the backend:
```bash
cd backend
bash run.sh
```

### 3. Check the logs:
When you run Phase 2 or Phase 3, you'll see:
```
⏳ Calling Claude API (model: claude-sonnet-4-5-20250929, max_tokens=8192)...
```

This confirms the setting is being used.

---

## 🔍 Verifying Current Setting

Check what value is being used:

```bash
# Check if variable is set
echo $CLAUDE_MAX_OUTPUT_TOKENS

# Check backend .env file
cat backend/.env | grep CLAUDE_MAX_OUTPUT_TOKENS
```

---

## ⚙️ How It Works

### Phase 2 (ai_service.py):
```python
# Get max tokens from env or use default (API max is 8192)
max_tokens = min(int(os.getenv("CLAUDE_MAX_OUTPUT_TOKENS", "8192")), 8192)
print(f"⏳ Calling Claude API (model: claude-sonnet-4-5-20250929, max_tokens={max_tokens})...")
```

### Phase 3 (mapping.py):
```python
# Get max tokens from env or use default (API max is 8192)
max_tokens = min(int(os.getenv("CLAUDE_MAX_OUTPUT_TOKENS", "8192")), 8192)
print(f"   Using max_tokens={max_tokens}")
```

---

## 💡 Why 8,192 is the Maximum

**Claude API Limits (as of Dec 2024):**

| Model | Max Output Tokens |
|-------|------------------|
| Claude Sonnet 4.5 | 8,192 |
| Claude Sonnet 4 | 8,192 |
| Claude Opus 3 | 4,096 |
| Claude Haiku 3 | 4,096 |

**These are hard API limits.** Anthropic's API will reject requests with higher values.

---

## 🚀 Current Setup

After my changes:
- ✅ Both Phase 2 and Phase 3 read from `CLAUDE_MAX_OUTPUT_TOKENS`
- ✅ Default is 8,192 (maximum allowed)
- ✅ Automatically capped at 8,192 to prevent errors
- ✅ Value is logged so you can verify it's being used

---

## 📝 Summary

**To use the maximum allowed tokens:**
```bash
# Add to backend/.env
CLAUDE_MAX_OUTPUT_TOKENS=8192

# Or export before starting
export CLAUDE_MAX_OUTPUT_TOKENS=8192
cd backend
bash run.sh
```

**The code will:**
- Read the environment variable
- Cap it at 8,192 (API maximum)
- Log the value being used
- Use it for all API calls

**You cannot exceed 8,192 tokens** - this is an Anthropic API limitation, not a code limitation.
