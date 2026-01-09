# Error Logging Guide - Phase 2 AI Queries

## ✅ Enhanced Error Logging is Now Active

I've added comprehensive error logging with clear visual output to help you debug AI query failures.

---

## 📍 Where to See Error Logs

### Backend Terminal Location:
- **Terminal ID**: `ttys038`
- **Process ID**: `66173`
- **Look for**: Terminal/tab with "uvicorn" in the title

### How to Find It:
1. Look through your open terminal windows/tabs
2. Find the one where you ran `cd backend && bash run.sh`
3. That's where all logs will appear in real-time

---

## 🔍 What You'll See During Normal Operation

When Phase 2 runs successfully, you'll see:

```
============================================================
📥 ER DIAGRAM REQUEST RECEIVED
   Source: Stripe_Staging_V2
   DDL Length: 45678 chars
============================================================
🔍 PHASE 2: Generating ER Diagram
   Source: Stripe_Staging_V2
   DDL Length: 45678 chars
============================================================
⏳ Calling Claude API (model: claude-sonnet-4-5-20250929)...
✅ Received response: 12345 chars
   Tokens used: input=5000, output=8000
✅ SUCCESS: Extracted both deliverables
   Mermaid diagram: 2500 chars
   YAML analysis: 9500 chars
============================================================
```

---

## ❌ What You'll See When Errors Occur

### Error Type 1: Extraction Failure

If the AI response doesn't contain expected format:

```
============================================================
❌ EXTRACTION FAILED
============================================================
Full AI Response:
[The entire AI response will be printed here so you can see what went wrong]
============================================================
```

**What this means:**
- AI responded but didn't use the expected format
- Missing ```mermaid or ```yaml code blocks
- You'll see the full response to diagnose the issue

### Error Type 2: API Exception

If the API call itself fails:

```
============================================================
❌ EXCEPTION OCCURRED
============================================================
Error: Rate limit exceeded
Type: RateLimitError

Full traceback:
  File "/path/to/ai_service.py", line 103, in generate_er_diagram
    response = self.client.messages.create(...)
  [Full stack trace here]
============================================================
```

**What this means:**
- The API call failed before getting a response
- Could be: rate limits, API key issues, network problems, etc.
- Full traceback helps identify the exact failure point

### Error Type 3: Partial Extraction

If only one deliverable is extracted:

```
❌ ERROR: Failed to extract Mermaid diagram
   Response length: 12345 chars
   Looking for: ```mermaid
   First 500 chars: [preview of response]

✅ Received response: 12345 chars
   Tokens used: input=5000, output=8000
```

**What this means:**
- AI responded and one part was extracted successfully
- The other part is missing or malformed
- You'll see what was found and what's missing

---

## 🐛 Common Error Scenarios

### 1. Token Limit Truncation

**Symptoms:**
```
✅ Received response: 8192 chars
   Tokens used: input=5000, output=8192
❌ ERROR: Failed to extract YAML schema analysis
```

**Cause:** Response hit the 8192 token limit and was cut off mid-YAML

**Solution:** Your compact format prompt should prevent this

### 2. Format Not Followed

**Symptoms:**
```
❌ EXTRACTION FAILED
Full AI Response:
Here's my analysis...
[No code blocks found]
```

**Cause:** AI didn't use code block markers (```mermaid, ```yaml)

**Solution:** Prompt needs to be more explicit about format requirements

### 3. API Rate Limit

**Symptoms:**
```
❌ EXCEPTION OCCURRED
Error: Rate limit exceeded
Type: RateLimitError
```

**Cause:** Too many API calls in short time

**Solution:** Wait a few minutes and try again

### 4. API Key Issue

**Symptoms:**
```
❌ EXCEPTION OCCURRED
Error: Invalid API key
Type: AuthenticationError
```

**Cause:** API key not set or invalid

**Solution:** Check `backend/.env` has valid `ANTHROPIC_API_KEY`

---

## 📊 Understanding Token Usage

The logs now show token usage:

```
Tokens used: input=5000, output=8192
```

**What this means:**
- **input tokens**: Size of your prompt + DDL
- **output tokens**: Size of AI's response
- **Max output**: 8192 tokens for Claude Sonnet 4.5

**If output = 8192 exactly:**
- ⚠️ Response was likely truncated
- The AI hit the token limit mid-generation
- YAML or Mermaid might be incomplete

---

## 🔧 How to Use This for Debugging

### Step 1: Reproduce the Error
1. Find your backend terminal (ttys038)
2. Keep it visible on screen
3. Go to Phase 2 in browser
4. Click "Generate ER Diagram"

### Step 2: Watch the Logs
- Look for the emoji indicators (🔍 ⏳ ✅ ❌)
- Note where it fails
- Read the error details

### Step 3: Analyze the Output

**If you see "EXTRACTION FAILED":**
- Check the full AI response
- Look for missing code block markers
- Verify prompt is being followed

**If you see "EXCEPTION OCCURRED":**
- Check the error type
- Review the stack trace
- Verify API key and network

**If tokens = 8192:**
- Response was truncated
- Need more compact format
- Or split into multiple calls

### Step 4: Share the Logs

When asking for help, copy the entire error block including:
- The error type
- Full error message
- Token usage stats
- AI response (if shown)

---

## 🎯 Quick Reference

| What You See | What It Means | What To Do |
|--------------|---------------|------------|
| 📥 REQUEST RECEIVED | API call started | Wait for result |
| 🔍 PHASE 2 | Processing started | Normal operation |
| ⏳ Calling API | Waiting for AI | Be patient (30-60s) |
| ✅ Received response | Got AI response | Check token count |
| ✅ SUCCESS | Everything worked | Continue to Phase 3 |
| ❌ EXTRACTION FAILED | Format issue | Check AI response |
| ❌ EXCEPTION | API/system error | Check error details |
| output=8192 | Truncated response | Need compact format |

---

## 🚀 Testing the Logging

Run this to verify logging is working:

```bash
# In a new terminal
curl -X POST http://localhost:8000/api/er-diagram/generate \
  -H "Content-Type: application/json" \
  -d '{
    "source_name": "Test",
    "ddl_script": "CREATE TABLE test (id String);"
  }'
```

Then **immediately check your backend terminal** - you should see the logs!

---

## 📝 Summary

**Logging Features Added:**
- ✅ Clear emoji indicators for status
- ✅ Token usage tracking
- ✅ Full error messages with stack traces
- ✅ Complete AI responses on extraction failure
- ✅ Visual separators for easy reading

**Where to Look:**
- Backend terminal (ttys038)
- Real-time output as Phase 2 runs

**What You Get:**
- Detailed error information
- Token usage stats
- Full AI responses when needed
- Stack traces for exceptions

**Next Steps:**
1. Find your backend terminal
2. Run Phase 2
3. Watch the logs
4. Share any errors you see

---

## 🎉 You're All Set!

The enhanced logging is now active. Run Phase 2 and you'll see detailed logs in your backend terminal!
