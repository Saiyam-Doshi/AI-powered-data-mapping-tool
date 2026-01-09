"""
AI service for Phase 1 & 2: ER Diagram and Schema Analysis generation using Claude (Anthropic).
Supports both legacy (embedded prompt) and knowledge-based approaches.
"""
import os
import logging
from typing import Tuple, Optional, Dict
from anthropic import Anthropic
from pathlib import Path
from datetime import datetime

logger = logging.getLogger(__name__)


class AIService:
    """Service for AI-powered schema analysis and ER diagram generation (Phase 2 only)."""
    
    def __init__(self):
        """Initialize the AI service with Claude (Anthropic) client."""
        self._client = None
        self._api_key = None
    
    @property
    def client(self):
        """Lazy load the Anthropic client when first accessed."""
        if self._client is None:
            self._api_key = os.getenv("ANTHROPIC_API_KEY")
            if not self._api_key:
                logger.warning("ANTHROPIC_API_KEY not found in environment variables")
                return None
            else:
                logger.info("Initializing Anthropic client with API key")
                self._client = Anthropic(api_key=self._api_key)
        return self._client
    
    def generate_er_diagram(
        self,
        ddl_script: str,
        source_name: str = "Database Schema",
        master_prompt_path: str = None
    ) -> Tuple[bool, Optional[str], Optional[str], Optional[str]]:
        """
        Generate ER diagram and schema analysis from DDL script.
        
        Args:
            ddl_script: SQL DDL script containing CREATE TABLE statements
            source_name: Name of the source system
            master_prompt_path: Optional path to master prompt file
            
        Returns:
            Tuple of (success, mermaid_diagram, schema_analysis, error_message)
        """
        if not self.client:
            return False, None, None, "Anthropic API key not configured"
        
        try:
            logger.info(f"Generating ER diagram for source: {source_name}")
            logger.info(f"DDL script length: {len(ddl_script)} characters")
            
            print(f"\n{'='*60}")
            print(f"🔍 PHASE 2: Generating ER Diagram")
            print(f"   Source: {source_name}")
            print(f"   DDL Length: {len(ddl_script)} chars")
            print(f"{'='*60}")
            
            # Load master prompt
            if master_prompt_path and os.path.exists(master_prompt_path):
                prompt_file = master_prompt_path
            else:
                # Try default location
                backend_dir = Path(__file__).resolve().parent.parent.parent
                prompt_file = backend_dir / "MASTER_PROMPT_ER_DIAGRAM_ENHANCED.txt"
                
                if not prompt_file.exists():
                    prompt_file = backend_dir.parent / "MASTER_PROMPT_ER_DIAGRAM_ENHANCED.txt"
            
            if not os.path.exists(prompt_file):
                logger.warning(f"Master prompt not found at {prompt_file}, using default prompt")
                print(f"⚠️  Prompt file not found: {prompt_file}")
                print(f"⚠️  Using minimal default prompt")
                master_prompt = self._get_default_prompt()
            else:
                with open(prompt_file, 'r', encoding='utf-8') as f:
                    master_prompt = f.read()
                logger.info(f"Loaded master prompt from {prompt_file}")
                print(f"✅ Loaded master prompt: {prompt_file}")
                print(f"   Prompt size: {len(master_prompt)} chars")
            
            # Build user message
            user_message = f"""Please generate an ER diagram and schema analysis for the following database.

SOURCE SYSTEM: {source_name}

DDL SCRIPT:
{ddl_script}

Generate both deliverables as specified in the system prompt."""
            
            # Get max tokens from env
            max_tokens = int(os.getenv("CLAUDE_MAX_OUTPUT_TOKENS", "8192"))
            
            print(f"📤 API Request Details:")
            print(f"   System prompt: {len(master_prompt)} chars")
            print(f"   User message: {len(user_message)} chars")
            print(f"   DDL script: {len(ddl_script)} chars")
            print(f"   Source name: {source_name}")
            print(f"   Max tokens: {max_tokens}")
            print(f"⏳ Calling Claude API with streaming (model: claude-sonnet-4-5-20250929)...")
            
            # Call Claude API with streaming
            ai_output = ""
            input_tokens = 0
            output_tokens = 0
            
            with self.client.messages.stream(
                model="claude-sonnet-4-5-20250929",
                max_tokens=max_tokens,
                temperature=0.3,
                system=master_prompt,
                messages=[
                    {
                        "role": "user",
                        "content": user_message
                    }
                ]
            ) as stream:
                for text in stream.text_stream:
                    ai_output += text
                
                # Get final message for token usage
                final_message = stream.get_final_message()
                input_tokens = final_message.usage.input_tokens
                output_tokens = final_message.usage.output_tokens
            
            logger.info(f"AI response preview: {ai_output[:200]}...")
            
            print(f"✅ Received response: {len(ai_output)} chars")
            print(f"   Tokens used: input={input_tokens}, output={output_tokens}")
            
            # Parse the two deliverables
            print(f"🔍 Parsing AI response...")
            
            # Save response to debug file
            try:
                debug_dir = Path(__file__).resolve().parent.parent.parent / "debug"
                debug_dir.mkdir(exist_ok=True)
                debug_file = debug_dir / f"ai_response_{datetime.now().strftime('%Y%m%d_%H%M%S')}.txt"
                with open(debug_file, 'w', encoding='utf-8') as f:
                    f.write(ai_output)
                print(f"💾 Saved AI response to: {debug_file}")
            except Exception as e:
                print(f"⚠️  Could not save debug file: {e}")
            
            mermaid_diagram = self._extract_mermaid_diagram(ai_output)
            schema_analysis = self._extract_yaml_analysis(ai_output)
            
            if not mermaid_diagram or not schema_analysis:
                logger.error("Failed to extract both deliverables from AI response")
                print(f"❌ Extraction failed:")
                print(f"   Mermaid diagram: {'✅ Found' if mermaid_diagram else '❌ Missing'}")
                print(f"   YAML analysis: {'✅ Found' if schema_analysis else '❌ Missing'}")
                print(f"   Response preview (first 1000 chars):")
                print(f"{ai_output[:1000]}")
                print(f"\n   Response end (last 500 chars):")
                print(f"{ai_output[-500:]}")
                return False, None, None, "Failed to parse AI response - missing mermaid diagram or YAML analysis"
            
            logger.info("Successfully generated ER diagram and schema analysis")
            print(f"✅ SUCCESS: Extracted both deliverables")
            print(f"   Mermaid diagram: {len(mermaid_diagram)} chars")
            print(f"   YAML analysis: {len(schema_analysis)} chars")
            print(f"{'='*60}\n")
            
            return True, mermaid_diagram, schema_analysis, None
            
        except Exception as e:
            logger.error(f"Error generating ER diagram: {str(e)}", exc_info=True)
            return False, None, None, str(e)
    
    def _extract_mermaid_diagram(self, text: str) -> Optional[str]:
        """Extract Mermaid diagram from AI response."""
        try:
            # Look for mermaid code block
            start_marker = "```mermaid"
            end_marker = "```"
            
            start_idx = text.find(start_marker)
            if start_idx == -1:
                logger.warning("Mermaid start marker not found")
                return None
            
            # Skip past the marker and any newline
            start_idx += len(start_marker)
            if start_idx < len(text) and text[start_idx] == '\n':
                start_idx += 1
            
            end_idx = text.find(end_marker, start_idx)
            
            if end_idx == -1:
                logger.warning("Mermaid end marker not found")
                return None
            
            diagram = text[start_idx:end_idx].strip()
            logger.info(f"✅ Extracted mermaid diagram: {len(diagram)} chars")
            return diagram
            
        except Exception as e:
            logger.error(f"Error extracting mermaid diagram: {str(e)}")
            return None
    
    def _extract_yaml_analysis(self, text: str) -> Optional[str]:
        """Extract YAML schema analysis from AI response."""
        try:
            # Look for YAML code block (should be after mermaid)
            start_marker = "```yaml"
            end_marker = "```"
            
            # Find first ```yaml
            start_idx = text.find(start_marker)
            if start_idx == -1:
                logger.warning("YAML start marker '```yaml' not found")
                # Try to find metadata: or tables: directly
                metadata_idx = text.find("metadata:")
                tables_idx = text.find("tables:")
                
                if metadata_idx != -1:
                    start_idx = metadata_idx
                    end_idx = len(text)
                    logger.info("Found 'metadata:' without code block")
                elif tables_idx != -1:
                    start_idx = tables_idx
                    end_idx = len(text)
                    logger.info("Found 'tables:' without code block")
                else:
                    logger.error("No YAML markers found")
                    return None
            else:
                # Skip the ```yaml marker and any newline
                start_idx += len(start_marker)
                if start_idx < len(text) and text[start_idx] == '\n':
                    start_idx += 1
                
                # Find closing ```
                end_idx = text.find(end_marker, start_idx)
                if end_idx == -1:
                    logger.warning("YAML end marker not found, using end of text")
                    end_idx = len(text)
            
            yaml_content = text[start_idx:end_idx].strip()
            
            # Clean up if needed
            if yaml_content.startswith("```yaml"):
                yaml_content = yaml_content[7:].strip()
            if yaml_content.endswith("```"):
                yaml_content = yaml_content[:-3].strip()
            
            logger.info(f"✅ Extracted YAML analysis: {len(yaml_content)} chars")
            return yaml_content
            
        except Exception as e:
            logger.error(f"Error extracting YAML analysis: {str(e)}")
            return None
    
    def generate_er_diagram_with_knowledge(
        self,
        ddl_script: str,
        source_system: str,
        use_knowledge_base: bool = True
    ) -> Tuple[bool, Optional[str], Optional[str], Optional[Dict], Optional[str]]:
        """
        Generate ER diagram and schema analysis using knowledge-based approach (Phase 1).
        
        Args:
            ddl_script: SQL DDL script containing CREATE TABLE statements
            source_system: Source system name (e.g., 'Stripe', 'Square')
            use_knowledge_base: If True, uses knowledge base; if False, uses legacy approach
            
        Returns:
            Tuple of (success, mermaid_diagram, schema_analysis, metadata, error_message)
        """
        if not self.client:
            return False, None, None, None, "Anthropic API key not configured"
        
        try:
            logger.info(f"Generating ER diagram with knowledge base for: {source_system}")
            
            print(f"\n{'='*60}")
            print(f"🔍 PHASE 1: Knowledge-Based Schema Analysis")
            print(f"   Source: {source_system}")
            print(f"   DDL Length: {len(ddl_script)} chars")
            print(f"   Knowledge Base: {'Enabled' if use_knowledge_base else 'Disabled'}")
            print(f"{'='*60}")
            
            if use_knowledge_base:
                # Use context builder to assemble prompt
                from app.services.context_builder import get_context_builder
                
                context_builder = get_context_builder()
                
                # Validate knowledge base exists
                validation = context_builder.validate_knowledge_base(source_system)
                if not validation["valid"]:
                    logger.warning(f"Knowledge base incomplete for {source_system}, falling back to legacy")
                    print(f"⚠️  Knowledge base incomplete for {source_system}")
                    print(f"   Missing files: {[f for f, v in validation['files'].items() if not v['exists']]}")
                    print(f"   Falling back to legacy approach")
                    use_knowledge_base = False
                else:
                    print(f"✅ Knowledge base validated for {source_system}")
                    for filename, info in validation["files"].items():
                        print(f"   • {filename}: ✓")
            
            if use_knowledge_base:
                # Build knowledge-based prompt
                from app.services.context_builder import get_context_builder
                context_builder = get_context_builder()
                
                system_prompt, metadata = context_builder.build_phase1_context(
                    source_system=source_system,
                    user_ddl=ddl_script
                )
                
                print(f"✅ Knowledge-based prompt assembled")
                print(f"   System prompt: {len(system_prompt)} chars")
                print(f"   Knowledge files: {', '.join(metadata['knowledge_files_loaded'])}")
                
                user_message = "Please analyze the DDL and generate the three deliverables as specified."
            else:
                # Fall back to legacy approach
                return self.generate_er_diagram(ddl_script, source_system)
            
            # Get max tokens from env
            max_tokens = int(os.getenv("CLAUDE_MAX_OUTPUT_TOKENS", "50000"))
            
            print(f"📤 API Request Details:")
            print(f"   System prompt: {len(system_prompt)} chars")
            print(f"   User message: {len(user_message)} chars")
            print(f"   Max tokens: {max_tokens}")
            print(f"⏳ Calling Claude API with streaming...")
            
            # Call Claude API with streaming
            ai_output = ""
            input_tokens = 0
            output_tokens = 0
            
            with self.client.messages.stream(
                model="claude-sonnet-4-5-20250929",
                max_tokens=max_tokens,
                temperature=0.3,
                system=system_prompt,
                messages=[
                    {
                        "role": "user",
                        "content": user_message
                    }
                ]
            ) as stream:
                for text in stream.text_stream:
                    ai_output += text
                
                # Get final message for token usage
                final_message = stream.get_final_message()
                input_tokens = final_message.usage.input_tokens
                output_tokens = final_message.usage.output_tokens
            
            logger.info(f"AI response preview: {ai_output[:200]}...")
            
            print(f"✅ Received response: {len(ai_output)} chars")
            print(f"   Tokens used: input={input_tokens}, output={output_tokens}")
            
            # Parse the deliverables
            print(f"🔍 Parsing AI response...")
            
            # Save response to debug file
            try:
                debug_dir = Path(__file__).resolve().parent.parent.parent / "debug"
                debug_dir.mkdir(exist_ok=True)
                debug_file = debug_dir / f"ai_response_kb_{datetime.now().strftime('%Y%m%d_%H%M%S')}.txt"
                with open(debug_file, 'w', encoding='utf-8') as f:
                    f.write(ai_output)
                print(f"💾 Saved AI response to: {debug_file}")
            except Exception as e:
                print(f"⚠️  Could not save debug file: {e}")
            
            mermaid_diagram = self._extract_mermaid_diagram(ai_output)
            schema_analysis = self._extract_yaml_analysis(ai_output)
            
            if not mermaid_diagram or not schema_analysis:
                logger.error("Failed to extract both deliverables from AI response")
                print(f"❌ Extraction failed:")
                print(f"   Mermaid diagram: {'✅ Found' if mermaid_diagram else '❌ Missing'}")
                print(f"   YAML analysis: {'✅ Found' if schema_analysis else '❌ Missing'}")
                return False, None, None, None, "Failed to parse AI response"
            
            logger.info("Successfully generated ER diagram and schema analysis with knowledge base")
            print(f"✅ SUCCESS: Extracted both deliverables")
            print(f"   Mermaid diagram: {len(mermaid_diagram)} chars")
            print(f"   YAML analysis: {len(schema_analysis)} chars")
            print(f"{'='*60}\n")
            
            # Add token usage to metadata
            if use_knowledge_base:
                metadata["tokens"] = {
                    "input": input_tokens,
                    "output": output_tokens,
                    "total": input_tokens + output_tokens
                }
            else:
                metadata = {
                    "source_system": source_system,
                    "knowledge_base_used": False,
                    "tokens": {
                        "input": input_tokens,
                        "output": output_tokens,
                        "total": input_tokens + output_tokens
                    }
                }
            
            return True, mermaid_diagram, schema_analysis, metadata, None
            
        except Exception as e:
            logger.error(f"Error generating ER diagram with knowledge: {str(e)}", exc_info=True)
            return False, None, None, None, str(e)
    
    def _get_default_prompt(self) -> str:
        """Return a default prompt if master prompt file is not found."""
        return """You are an expert database architect. Generate two deliverables:

1. A Mermaid ER diagram showing table relationships
2. A YAML schema analysis with tables, columns, types, and relationships

Format your response with:
- Mermaid diagram in ```mermaid code block
- YAML analysis in ```yaml code block

Focus on:
- Primary and foreign key relationships
- Data types
- Table purposes
- Semantic hints for payment/financial data"""


# Create singleton instance
ai_service = AIService()
