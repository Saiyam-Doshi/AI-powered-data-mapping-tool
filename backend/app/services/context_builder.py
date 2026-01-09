"""
Context Builder Service
========================
Loads knowledge base YAML files and assembles AI prompts dynamically.
Implements the knowledge-based architecture for Phase 1 (ER Diagram & Schema Analysis).
"""

import yaml
import logging
from pathlib import Path
from typing import Dict, Optional, Tuple
from datetime import datetime

logger = logging.getLogger(__name__)


class ContextBuilder:
    """Builds AI prompts by loading and assembling knowledge base content."""
    
    def __init__(self, knowledge_base_path: Optional[Path] = None):
        """
        Initialize the context builder.
        
        Args:
            knowledge_base_path: Path to knowledge base directory. 
                               If None, uses backend/Knowledge/
        """
        if knowledge_base_path is None:
            # Default to backend/Knowledge/
            backend_dir = Path(__file__).resolve().parent.parent.parent
            self.knowledge_base_path = backend_dir / "Knowledge"
        else:
            self.knowledge_base_path = Path(knowledge_base_path)
        
        logger.info(f"Context Builder initialized with knowledge base: {self.knowledge_base_path}")
    
    def load_yaml(self, source_system: str, filename: str) -> Optional[str]:
        """
        Load a YAML file from the knowledge base.
        
        Args:
            source_system: Source system name (e.g., 'Stripe', 'Square')
            filename: YAML filename (e.g., 'overview.yaml', 'relationships.yaml')
        
        Returns:
            YAML content as string, or None if file not found
        """
        # Try source-specific file first
        file_path = self.knowledge_base_path / source_system / filename
        
        if not file_path.exists():
            # Try shared folder
            file_path = self.knowledge_base_path / "Shared" / filename
        
        if not file_path.exists():
            logger.warning(f"Knowledge file not found: {filename} for {source_system}")
            return None
        
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                content = f.read()
            logger.info(f"Loaded knowledge file: {file_path.name} ({len(content)} chars)")
            return content
        except Exception as e:
            logger.error(f"Error loading {file_path}: {str(e)}")
            return None
    
    def load_yaml_data(self, source_system: str, filename: str) -> Optional[Dict]:
        """
        Load and parse a YAML file from the knowledge base.
        
        Args:
            source_system: Source system name
            filename: YAML filename
        
        Returns:
            Parsed YAML data as dict, or None if file not found
        """
        content = self.load_yaml(source_system, filename)
        if content is None:
            return None
        
        try:
            data = yaml.safe_load(content)
            return data
        except yaml.YAMLError as e:
            logger.error(f"Error parsing YAML {filename}: {str(e)}")
            return None
    
    def build_phase1_context(
        self,
        source_system: str,
        user_ddl: str,
        prompt_template_path: Optional[Path] = None
    ) -> Tuple[str, Dict]:
        """
        Build Phase 1 prompt by assembling knowledge base content.
        
        Args:
            source_system: Source system name (e.g., 'Stripe')
            user_ddl: User's DDL script
            prompt_template_path: Path to phase1.md template. If None, uses default.
        
        Returns:
            Tuple of (assembled_prompt, metadata)
        """
        logger.info(f"Building Phase 1 context for {source_system}")
        
        # Load knowledge base files
        overview = self.load_yaml(source_system, "overview.yaml")
        relationships = self.load_yaml(source_system, "relationships.yaml")
        
        # Load prompt template
        if prompt_template_path is None:
            docs_dir = Path(__file__).resolve().parent.parent.parent.parent / "docs" / "knowledge_base.md"
            prompt_template_path = docs_dir / "phase1.md"
        
        if not prompt_template_path.exists():
            logger.error(f"Phase 1 prompt template not found: {prompt_template_path}")
            raise FileNotFoundError(f"Phase 1 prompt template not found: {prompt_template_path}")
        
        with open(prompt_template_path, 'r', encoding='utf-8') as f:
            prompt_template = f.read()
        
        # Replace template variables
        assembled_prompt = prompt_template.replace("{{source_system}}", source_system)
        assembled_prompt = assembled_prompt.replace("{{knowledge_overview}}", overview or "No overview available")
        assembled_prompt = assembled_prompt.replace("{{knowledge_relationships}}", relationships or "No relationships available")
        assembled_prompt = assembled_prompt.replace("{{user_ddl}}", user_ddl)
        
        # Build metadata
        metadata = {
            "source_system": source_system,
            "knowledge_files_loaded": [],
            "prompt_size_chars": len(assembled_prompt),
            "ddl_size_chars": len(user_ddl),
            "generated_at": datetime.now().isoformat()
        }
        
        if overview:
            metadata["knowledge_files_loaded"].append("overview.yaml")
        if relationships:
            metadata["knowledge_files_loaded"].append("relationships.yaml")
        
        logger.info(f"Phase 1 context built: {len(assembled_prompt)} chars, {len(metadata['knowledge_files_loaded'])} knowledge files")
        
        return assembled_prompt, metadata
    
    def get_available_sources(self) -> list:
        """
        Get list of available source systems in knowledge base.
        
        Returns:
            List of source system names
        """
        sources = []
        if not self.knowledge_base_path.exists():
            return sources
        
        for item in self.knowledge_base_path.iterdir():
            if item.is_dir() and item.name != "Shared":
                sources.append(item.name)
        
        return sorted(sources)
    
    def validate_knowledge_base(self, source_system: str) -> Dict:
        """
        Validate that required knowledge files exist for a source system.
        
        Args:
            source_system: Source system name
        
        Returns:
            Dict with validation results
        """
        required_files = ["overview.yaml", "relationships.yaml"]
        results = {
            "source_system": source_system,
            "valid": True,
            "files": {}
        }
        
        for filename in required_files:
            file_path = self.knowledge_base_path / source_system / filename
            exists = file_path.exists()
            results["files"][filename] = {
                "exists": exists,
                "path": str(file_path) if exists else None
            }
            if not exists:
                results["valid"] = False
        
        return results


# Global instance
_context_builder = None

def get_context_builder() -> ContextBuilder:
    """Get or create the global context builder instance."""
    global _context_builder
    if _context_builder is None:
        _context_builder = ContextBuilder()
    return _context_builder
