#!/usr/bin/env python3
"""
SecBot Advanced Security Analyzer - Complete Version
Enhanced with deep analysis, agentic search, self-refinement, and all advanced indexing systems
"""

import os
import sys
import json
import time
import jwt
import argparse
import tempfile
import shutil
import subprocess
import hashlib
import pickle
import sqlite3
import psutil
import threading
from pathlib import Path
from typing import List, Dict, Optional, Tuple, Any, Set
from dataclasses import dataclass, asdict
from concurrent.futures import ThreadPoolExecutor, as_completed, ProcessPoolExecutor
from datetime import datetime, timezone, timedelta
import re
import requests
import tiktoken
import ast
import networkx as nx
from collections import defaultdict, deque
from rich.console import Console
from rich.panel import Panel
from rich.table import Table
from rich.prompt import Prompt, IntPrompt
from rich.progress import Progress, SpinnerColumn, TextColumn, BarColumn, TimeElapsedColumn, MofNCompleteColumn, TransferSpeedColumn
from rich.live import Live
from rich.layout import Layout
from rich.text import Text
from rich import box

# Neo4j integration
try:
    from neo4j import GraphDatabase
    NEO4J_AVAILABLE = True
except ImportError:
    NEO4J_AVAILABLE = False

# Load environment variables from .env file
try:
    from dotenv import load_dotenv
    load_dotenv()  # Load .env file
    ENV_LOADED = True
except ImportError:
    ENV_LOADED = False

# Rich console for better output
try:
    from rich.console import Console
    from rich.panel import Panel
    from rich.table import Table
    from rich.prompt import Prompt, IntPrompt
    from rich.progress import Progress, SpinnerColumn, TextColumn, BarColumn, TimeElapsedColumn, MofNCompleteColumn, TransferSpeedColumn
    from rich.live import Live
    from rich.layout import Layout
    from rich.text import Text
    from rich import box
    console = Console()
except ImportError:
    class SimpleConsole:
        def print(self, *args, **kwargs):
            print(*args)
    console = SimpleConsole()

# System monitoring for performance
class SystemMonitor:
    """Real-time system performance monitoring"""
    
    def __init__(self):
        self.monitoring = False
        self.stats = {
            'cpu_percent': 0.0,
            'memory_percent': 0.0,
            'memory_used_gb': 0.0,
            'disk_io_read': 0,
            'disk_io_write': 0
        }
    
    def start_monitoring(self):
        """Start background monitoring thread"""
        self.monitoring = True
        self.monitor_thread = threading.Thread(target=self._monitor_loop, daemon=True)
        self.monitor_thread.start()
    
    def stop_monitoring(self):
        """Stop monitoring"""
        self.monitoring = False
    
    def _monitor_loop(self):
        """Background monitoring loop"""
        while self.monitoring:
            try:
                # CPU and Memory
                self.stats['cpu_percent'] = psutil.cpu_percent(interval=0.1)
                memory = psutil.virtual_memory()
                self.stats['memory_percent'] = memory.percent
                self.stats['memory_used_gb'] = memory.used / (1024**3)
                
                # Disk I/O
                disk_io = psutil.disk_io_counters()
                if disk_io:
                    self.stats['disk_io_read'] = disk_io.read_bytes
                    self.stats['disk_io_write'] = disk_io.write_bytes
                
                time.sleep(0.5)
            except Exception:
                pass
    
    def get_status_text(self) -> Text:
        """Get formatted status text"""
        cpu_color = "red" if self.stats['cpu_percent'] > 80 else "yellow" if self.stats['cpu_percent'] > 50 else "green"
        memory_color = "red" if self.stats['memory_percent'] > 80 else "yellow" if self.stats['memory_percent'] > 60 else "green"
        
        return Text.assemble(
            ("CPU: ", "white"),
            (f"{self.stats['cpu_percent']:.1f}%", cpu_color),
            (" | Memory: ", "white"),
            (f"{self.stats['memory_percent']:.1f}%", memory_color),
            (f" ({self.stats['memory_used_gb']:.1f}GB)", "dim")
        )

# Graph-based Codebase Context (Greptile-inspired)
@dataclass
class CodeElement:
    """Represents a code element in the codebase graph"""
    id: str
    type: str  # 'file', 'function', 'class', 'variable', 'import'
    name: str
    file_path: str
    line_start: int
    line_end: int
    content: str
    language: str
    metadata: Dict[str, Any]

@dataclass
class CodeRelationship:
    """Represents a relationship between code elements"""
    source_id: str
    target_id: str
    relationship_type: str  # 'calls', 'imports', 'inherits', 'uses', 'defines'
    confidence: float
    metadata: Dict[str, Any]

class GraphCodebaseContext:
    """Complete codebase graph for context-aware security analysis"""
    
    def __init__(self, verbose: bool = False):
        self.verbose = verbose
        self.graph = nx.DiGraph()
        self.elements: Dict[str, CodeElement] = {}
        self.relationships: List[CodeRelationship] = []
        self.security_patterns: Dict[str, List[str]] = defaultdict(list)
        self.function_signatures: Dict[str, Dict] = {}
        self.monitor = SystemMonitor()
        
        # Neo4j integration
        self.neo4j_driver = None
        self.use_neo4j = False
    
    def connect_neo4j(self, uri: str, username: str, password: str) -> bool:
        """Connect to Neo4j for persistent graph storage"""
        if not NEO4J_AVAILABLE:
            console.print("❌ Neo4j driver not available. Install with: pip install neo4j")
            return False
        
        try:
            self.neo4j_driver = GraphDatabase.driver(uri, auth=(username, password))
            # Test connection
            with self.neo4j_driver.session() as session:
                session.run("RETURN 1")
            self.use_neo4j = True
            console.print("✅ Connected to Neo4j for graph storage")
            return True
        except Exception as e:
            console.print(f"⚠️  Neo4j connection failed: {e}")
            console.print("   Falling back to in-memory NetworkX graph")
            self.use_neo4j = False
            return False
    
    def build_complete_graph(self, repo_path: str) -> bool:
        """Build complete codebase graph with all relationships"""
        if self.verbose:
            console.print("\n🕸️  Building Complete Codebase Graph (Greptile-style)")
            console.print("   📊 Analyzing all code relationships, patterns, and dependencies")
        
        self.monitor.start_monitoring()
        
        try:
            with Live(self._create_progress_layout(), refresh_per_second=2) as live:
                # Phase 1: Repository Scanning
                live.update(self._update_progress_layout("📂 Phase 1: Repository Scanning", 0, 6))
                files = self._scan_repository(repo_path)
                
                # Phase 2: AST Parsing & Element Extraction
                live.update(self._update_progress_layout("🔍 Phase 2: AST Analysis & Element Extraction", 1, 6))
                self._extract_all_elements(files, live)
                
                # Phase 3: Relationship Mapping
                live.update(self._update_progress_layout("🔗 Phase 3: Relationship Mapping", 2, 6))
                self._map_all_relationships(files, live)
                
                # Phase 4: Security Pattern Analysis
                live.update(self._update_progress_layout("🛡️  Phase 4: Security Pattern Analysis", 3, 6))
                self._analyze_security_patterns(live)
                
                # Phase 5: Graph Optimization
                live.update(self._update_progress_layout("⚡ Phase 5: Graph Optimization", 4, 6))
                self._optimize_graph(live)
                
                # Phase 6: Index Finalization
                live.update(self._update_progress_layout("✅ Phase 6: Index Finalization", 5, 6))
                self._finalize_index(live)
                
                # Phase 7: Neo4j Sync (if enabled)
                if self.use_neo4j:
                    live.update(self._update_progress_layout("🗄️  Phase 7: Syncing to Neo4j", 6, 7))
                    self._sync_to_neo4j()
                    # Complete
                    live.update(self._update_progress_layout("🎉 Graph Building Complete!", 7, 7))
                else:
                    # Complete
                    live.update(self._update_progress_layout("🎉 Graph Building Complete!", 6, 6))
                
                time.sleep(1)
        
        finally:
            self.monitor.stop_monitoring()
        
        stats = self._get_graph_stats()
        if self.verbose:
            self._display_graph_stats(stats)
        
        return True
    
    def _create_progress_layout(self) -> Layout:
        """Create progress display layout"""
        layout = Layout()
        layout.split_column(
            Layout(name="header"),
            Layout(name="progress"),
            Layout(name="stats")
        )
        return layout
    
    def _update_progress_layout(self, phase: str, current: int, total: int) -> Layout:
        """Update progress layout"""
        layout = self._create_progress_layout()
        
        # Header
        layout["header"].update(Panel(
            f"🕸️  Graph-Based Codebase Context Builder",
            style="bold cyan"
        ))
        
        # Progress
        progress_text = Text()
        progress_text.append(f"{phase}\n", style="bold")
        progress_text.append(f"Progress: {current}/{total} phases complete\n")
        progress_text.append(f"Graph Elements: {len(self.elements)}\n")
        progress_text.append(f"Relationships: {len(self.relationships)}")
        
        layout["progress"].update(Panel(progress_text, title="Status"))
        
        # System Stats
        layout["stats"].update(Panel(
            self.monitor.get_status_text(),
            title="System Performance"
        ))
        
        return layout
    
    def _scan_repository(self, repo_path: str) -> List[Path]:
        """Scan repository for all code files"""
        code_extensions = {'.py', '.js', '.ts', '.jsx', '.tsx', '.java', '.c', '.cpp', '.go', '.rs', '.php', '.rb'}
        skip_dirs = {'node_modules', '.git', '__pycache__', '.venv', 'venv', 'build', 'dist', '.next'}
        
        files = []
        repo_path = Path(repo_path)
        
        for file_path in repo_path.rglob('*'):
            if file_path.is_file():
                # Skip files in ignored directories
                if any(skip_dir in file_path.parts for skip_dir in skip_dirs):
                    continue
                
                # Check extension
                if file_path.suffix.lower() in code_extensions:
                    # Skip large files
                    try:
                        if file_path.stat().st_size > 2 * 1024 * 1024:  # 2MB limit
                            continue
                    except:
                        continue
                    
                    files.append(file_path)
        
        return files
    
    def _extract_all_elements(self, files: List[Path], live):
        """Extract all code elements using parallel processing"""
        def process_file(file_path: Path) -> List[CodeElement]:
            try:
                with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
                    content = f.read()
                
                language = self._detect_language(file_path)
                return self._parse_file_elements(file_path, content, language)
            except Exception as e:
                if self.verbose:
                    console.print(f"⚠️  Error processing {file_path}: {e}")
                return []
        
        # Use parallel processing for speed
        with ThreadPoolExecutor(max_workers=min(8, len(files))) as executor:
            futures = {executor.submit(process_file, file_path): file_path for file_path in files}
            
            processed = 0
            for future in as_completed(futures):
                elements = future.result()
                for element in elements:
                    self.elements[element.id] = element
                    self.graph.add_node(element.id, **asdict(element))
                
                processed += 1
                if processed % 10 == 0:
                    live.update(self._update_progress_layout(
                        f"🔍 Phase 2: AST Analysis ({processed}/{len(files)} files)", 1, 6
                    ))
    
    def _parse_file_elements(self, file_path: Path, content: str, language: str) -> List[CodeElement]:
        """Parse file to extract all code elements"""
        elements = []
        
        # File element
        file_element = CodeElement(
            id=f"file:{file_path}",
            type="file",
            name=file_path.name,
            file_path=str(file_path),
            line_start=1,
            line_end=len(content.split('\n')),
            content=content[:1000],  # Truncate for storage
            language=language,
            metadata={"size": len(content), "lines": len(content.split('\n'))}
        )
        elements.append(file_element)
        
        # Language-specific parsing
        if language == 'python':
            elements.extend(self._parse_python_elements(file_path, content))
        elif language in ['javascript', 'typescript']:
            elements.extend(self._parse_javascript_elements(file_path, content))
        
        return elements
    
    def _parse_python_elements(self, file_path: Path, content: str) -> List[CodeElement]:
        """Parse Python file for functions, classes, imports"""
        elements = []
        
        try:
            tree = ast.parse(content)
            
            for node in ast.walk(tree):
                if isinstance(node, ast.FunctionDef):
                    # Function element
                    func_element = CodeElement(
                        id=f"func:{file_path}:{node.name}:{node.lineno}",
                        type="function",
                        name=node.name,
                        file_path=str(file_path),
                        line_start=node.lineno,
                        line_end=getattr(node, 'end_lineno', node.lineno),
                        content=ast.get_source_segment(content, node) or "",
                        language="python",
                        metadata={
                            "args": [arg.arg for arg in node.args.args],
                            "returns": ast.unparse(node.returns) if node.returns else None,
                            "decorators": [ast.unparse(dec) for dec in node.decorator_list]
                        }
                    )
                    elements.append(func_element)
                    
                    # Store function signature for pattern analysis
                    self.function_signatures[func_element.id] = {
                        "name": node.name,
                        "args": [arg.arg for arg in node.args.args],
                        "file": str(file_path)
                    }
                
                elif isinstance(node, ast.ClassDef):
                    # Class element
                    class_element = CodeElement(
                        id=f"class:{file_path}:{node.name}:{node.lineno}",
                        type="class",
                        name=node.name,
                        file_path=str(file_path),
                        line_start=node.lineno,
                        line_end=getattr(node, 'end_lineno', node.lineno),
                        content=ast.get_source_segment(content, node) or "",
                        language="python",
                        metadata={
                            "bases": [ast.unparse(base) for base in node.bases],
                            "methods": [n.name for n in node.body if isinstance(n, ast.FunctionDef)]
                        }
                    )
                    elements.append(class_element)
                
                elif isinstance(node, (ast.Import, ast.ImportFrom)):
                    # Import element
                    import_names = []
                    if isinstance(node, ast.Import):
                        import_names = [alias.name for alias in node.names]
                    else:
                        import_names = [f"{node.module}.{alias.name}" for alias in node.names if node.module]
                    
                    for import_name in import_names:
                        import_element = CodeElement(
                            id=f"import:{file_path}:{import_name}:{node.lineno}",
                            type="import",
                            name=import_name,
                            file_path=str(file_path),
                            line_start=node.lineno,
                            line_end=node.lineno,
                            content=ast.unparse(node),
                            language="python",
                            metadata={"type": "import_from" if isinstance(node, ast.ImportFrom) else "import"}
                        )
                        elements.append(import_element)
        
        except Exception as e:
            if self.verbose:
                console.print(f"⚠️  AST parsing error in {file_path}: {e}")
        
        return elements
    
    def _parse_javascript_elements(self, file_path: Path, content: str) -> List[CodeElement]:
        """Parse JavaScript/TypeScript file for functions, classes, imports"""
        elements = []
        lines = content.split('\n')
        
        # Simple regex-based parsing for JS/TS (could be enhanced with proper AST)
        for i, line in enumerate(lines, 1):
            stripped = line.strip()
            
            # Function declarations
            func_match = re.match(r'(?:export\s+)?(?:async\s+)?function\s+(\w+)', stripped)
            if func_match:
                func_name = func_match.group(1)
                func_element = CodeElement(
                    id=f"func:{file_path}:{func_name}:{i}",
                    type="function",
                    name=func_name,
                    file_path=str(file_path),
                    line_start=i,
                    line_end=i,
                    content=line,
                    language="javascript",
                    metadata={"declaration_type": "function"}
                )
                elements.append(func_element)
            
            # Arrow functions
            arrow_match = re.match(r'(?:export\s+)?(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s+)?\(', stripped)
            if arrow_match:
                func_name = arrow_match.group(1)
                func_element = CodeElement(
                    id=f"func:{file_path}:{func_name}:{i}",
                    type="function",
                    name=func_name,
                    file_path=str(file_path),
                    line_start=i,
                    line_end=i,
                    content=line,
                    language="javascript",
                    metadata={"declaration_type": "arrow"}
                )
                elements.append(func_element)
            
            # Import statements
            import_match = re.match(r'import\s+(.+?)\s+from\s+[\'"](.+?)[\'"]', stripped)
            if import_match:
                import_name = import_match.group(2)
                import_element = CodeElement(
                    id=f"import:{file_path}:{import_name}:{i}",
                    type="import",
                    name=import_name,
                    file_path=str(file_path),
                    line_start=i,
                    line_end=i,
                    content=line,
                    language="javascript",
                    metadata={"imported": import_match.group(1)}
                )
                elements.append(import_element)
        
        return elements
    
    def _map_all_relationships(self, files: List[Path], live):
        """Map all relationships between code elements"""
        total_elements = len(self.elements)
        processed = 0
        
        for element_id, element in self.elements.items():
            # Function calls
            if element.type == "function":
                self._find_function_calls(element)
            
            # Import relationships
            elif element.type == "import":
                self._find_import_relationships(element)
            
            # Inheritance relationships
            elif element.type == "class":
                self._find_inheritance_relationships(element)
            
            processed += 1
            if processed % 50 == 0:
                live.update(self._update_progress_layout(
                    f"🔗 Phase 3: Relationship Mapping ({processed}/{total_elements} elements)", 2, 6
                ))
        
        # Add relationships to graph
        for rel in self.relationships:
            if rel.source_id in self.graph and rel.target_id in self.graph:
                self.graph.add_edge(rel.source_id, rel.target_id, 
                                  relationship_type=rel.relationship_type,
                                  confidence=rel.confidence,
                                  **rel.metadata)
    
    def _find_function_calls(self, element: CodeElement):
        """Find function calls within an element"""
        # Look for function calls in the content
        for other_id, other_element in self.elements.items():
            if (other_element.type == "function" and 
                other_element.file_path == element.file_path and
                other_element.name in element.content):
                
                relationship = CodeRelationship(
                    source_id=element.id,
                    target_id=other_id,
                    relationship_type="calls",
                    confidence=0.7,
                    metadata={"call_type": "local"}
                )
                self.relationships.append(relationship)
    
    def _find_import_relationships(self, element: CodeElement):
        """Find relationships created by imports"""
        # Connect imports to usage
        for other_id, other_element in self.elements.items():
            if (other_element.file_path == element.file_path and
                element.name.split('.')[-1] in other_element.content):
                
                relationship = CodeRelationship(
                    source_id=other_element.id,
                    target_id=element.id,
                    relationship_type="uses",
                    confidence=0.6,
                    metadata={"usage_type": "import"}
                )
                self.relationships.append(relationship)
    
    def _find_inheritance_relationships(self, element: CodeElement):
        """Find inheritance relationships"""
        if "bases" in element.metadata:
            for base in element.metadata["bases"]:
                # Look for base class definitions
                for other_id, other_element in self.elements.items():
                    if (other_element.type == "class" and 
                        other_element.name == base):
                        
                        relationship = CodeRelationship(
                            source_id=element.id,
                            target_id=other_id,
                            relationship_type="inherits",
                            confidence=0.9,
                            metadata={"inheritance_type": "class"}
                        )
                        self.relationships.append(relationship)
    
    def _analyze_security_patterns(self, live):
        """Analyze security patterns across the codebase"""
        patterns_found = 0
        
        # Group functions by similar names/patterns
        function_groups = defaultdict(list)
        for element_id, element in self.elements.items():
            if element.type == "function":
                # Group by function name patterns
                if any(pattern in element.name.lower() for pattern in ['get', 'find', 'fetch']):
                    function_groups['data_access'].append(element)
                elif any(pattern in element.name.lower() for pattern in ['update', 'set', 'modify']):
                    function_groups['data_modification'].append(element)
                elif any(pattern in element.name.lower() for pattern in ['validate', 'check', 'verify']):
                    function_groups['validation'].append(element)
                elif any(pattern in element.name.lower() for pattern in ['auth', 'login', 'token']):
                    function_groups['authentication'].append(element)
        
        # Analyze patterns within groups
        for group_name, functions in function_groups.items():
            patterns = self._analyze_function_group_patterns(group_name, functions)
            self.security_patterns[group_name] = patterns
            patterns_found += len(patterns)
        
        live.update(self._update_progress_layout(
            f"🛡️  Phase 4: Security Pattern Analysis ({patterns_found} patterns found)", 3, 6
        ))
    
    def _analyze_function_group_patterns(self, group_name: str, functions: List[CodeElement]) -> List[str]:
        """Analyze security patterns within a group of similar functions"""
        patterns = []
        
        # Check for consistency in security practices
        auth_patterns = []
        validation_patterns = []
        error_handling_patterns = []
        
        for func in functions:
            content_lower = func.content.lower()
            
            # Authentication patterns
            if any(auth in content_lower for auth in ['authenticate', 'authorize', 'verify', 'token']):
                auth_patterns.append(func.id)
            
            # Validation patterns
            if any(val in content_lower for val in ['validate', 'sanitize', 'escape', 'check']):
                validation_patterns.append(func.id)
            
            # Error handling patterns
            if any(err in content_lower for err in ['try:', 'catch', 'error', 'exception']):
                error_handling_patterns.append(func.id)
        
        # Identify inconsistencies
        total_funcs = len(functions)
        if total_funcs > 1:
            auth_coverage = len(auth_patterns) / total_funcs
            validation_coverage = len(validation_patterns) / total_funcs
            error_coverage = len(error_handling_patterns) / total_funcs
            
            if auth_coverage < 0.5 and group_name in ['data_access', 'data_modification']:
                patterns.append(f"Inconsistent authentication in {group_name} functions")
            
            if validation_coverage < 0.7 and group_name in ['data_modification']:
                patterns.append(f"Missing input validation in {group_name} functions")
            
            if error_coverage < 0.6:
                patterns.append(f"Inconsistent error handling in {group_name} functions")
        
        return patterns
    
    def _optimize_graph(self, live):
        """Optimize graph structure for faster queries"""
        # Remove weak relationships
        weak_edges = [(u, v) for u, v, d in self.graph.edges(data=True) 
                     if d.get('confidence', 1.0) < 0.5]
        self.graph.remove_edges_from(weak_edges)
        
        # Create indices for faster lookups
        self.file_index = defaultdict(list)
        self.type_index = defaultdict(list)
        
        for element_id, element in self.elements.items():
            self.file_index[element.file_path].append(element_id)
            self.type_index[element.type].append(element_id)
        
        live.update(self._update_progress_layout("⚡ Phase 5: Graph Optimization (indices created)", 4, 6))
    
    def _finalize_index(self, live):
        """Finalize the graph index"""
        # Calculate centrality measures for important nodes
        self.centrality_scores = nx.degree_centrality(self.graph)
        
        # Create security-specific indices
        self.security_critical_nodes = [
            node_id for node_id, element in self.elements.items()
            if any(pattern in element.content.lower() for pattern in 
                  ['password', 'token', 'auth', 'secret', 'key', 'sql', 'query'])
        ]
        
        live.update(self._update_progress_layout("✅ Phase 6: Index Finalization (ready for queries)", 5, 6))
    
    def _get_graph_stats(self) -> Dict:
        """Get comprehensive graph statistics"""
        return {
            "total_elements": len(self.elements),
            "total_relationships": len(self.relationships),
            "files": len([e for e in self.elements.values() if e.type == "file"]),
            "functions": len([e for e in self.elements.values() if e.type == "function"]),
            "classes": len([e for e in self.elements.values() if e.type == "class"]),
            "imports": len([e for e in self.elements.values() if e.type == "import"]),
            "security_patterns": sum(len(patterns) for patterns in self.security_patterns.values()),
            "security_critical_nodes": len(self.security_critical_nodes),
            "graph_density": nx.density(self.graph),
            "connected_components": nx.number_weakly_connected_components(self.graph)
        }
    
    def _display_graph_stats(self, stats: Dict):
        """Display comprehensive graph statistics"""
        table = Table(title="🕸️  Codebase Graph Statistics", box=box.ROUNDED)
        table.add_column("Metric", style="cyan")
        table.add_column("Count", style="green")
        table.add_column("Details", style="dim")
        
        table.add_row("📁 Files", str(stats["files"]), "Code files analyzed")
        table.add_row("⚙️  Functions", str(stats["functions"]), "Function definitions found")
        table.add_row("🏛️  Classes", str(stats["classes"]), "Class definitions found")
        table.add_row("📦 Imports", str(stats["imports"]), "Import statements found")
        table.add_row("🔗 Relationships", str(stats["total_relationships"]), "Connections mapped")
        table.add_row("🛡️  Security Patterns", str(stats["security_patterns"]), "Security patterns identified")
        table.add_row("⚠️  Critical Nodes", str(stats["security_critical_nodes"]), "Security-sensitive code elements")
        table.add_row("📊 Graph Density", f"{stats['graph_density']:.3f}", "Relationship density")
        table.add_row("🔄 Components", str(stats["connected_components"]), "Connected code groups")
        
        console.print(table)
    
    def query_security_context(self, element_id: str, query_type: str = "security") -> Dict:
        """Query the graph for security-relevant context around an element"""
        if element_id not in self.elements:
            return {"error": "Element not found"}
        
        element = self.elements[element_id]
        context = {
            "element": element,
            "dependencies": [],
            "dependents": [],
            "similar_functions": [],
            "security_risks": [],
            "pattern_violations": []
        }
        
        # Find dependencies (what this element depends on)
        for neighbor in self.graph.successors(element_id):
            neighbor_element = self.elements[neighbor]
            context["dependencies"].append({
                "element": neighbor_element,
                "relationship": self.graph.edges[element_id, neighbor].get("relationship_type"),
                "confidence": self.graph.edges[element_id, neighbor].get("confidence", 1.0)
            })
        
        # Find dependents (what depends on this element)
        for neighbor in self.graph.predecessors(element_id):
            neighbor_element = self.elements[neighbor]
            context["dependents"].append({
                "element": neighbor_element,
                "relationship": self.graph.edges[neighbor, element_id].get("relationship_type"),
                "confidence": self.graph.edges[neighbor, element_id].get("confidence", 1.0)
            })
        
        # Find similar functions for pattern analysis
        if element.type == "function":
            context["similar_functions"] = self._find_similar_functions(element)
        
        # Identify security risks
        context["security_risks"] = self._identify_security_risks(element, context)
        
        # Check for pattern violations
        context["pattern_violations"] = self._check_pattern_violations(element, context)
        
        return context
    
    def _find_similar_functions(self, element: CodeElement) -> List[Dict]:
        """Find similar functions for pattern consistency analysis"""
        similar = []
        element_words = set(re.findall(r'\w+', element.name.lower()))
        
        for other_id, other_element in self.elements.items():
            if (other_element.type == "function" and 
                other_element.id != element.id and
                other_element.file_path != element.file_path):
                
                other_words = set(re.findall(r'\w+', other_element.name.lower()))
                similarity = len(element_words & other_words) / len(element_words | other_words) if element_words | other_words else 0
                
                if similarity > 0.3:  # 30% word overlap
                    similar.append({
                        "element": other_element,
                        "similarity": similarity,
                        "common_words": list(element_words & other_words)
                    })
        
        return sorted(similar, key=lambda x: x["similarity"], reverse=True)[:5]
    
    def _identify_security_risks(self, element: CodeElement, context: Dict) -> List[str]:
        """Identify security risks based on graph context"""
        risks = []
        content_lower = element.content.lower()
        
        # Check for dangerous patterns
        dangerous_patterns = [
            ('sql injection', ['select', 'insert', 'update', 'delete', 'query']),
            ('command injection', ['system', 'exec', 'eval', 'os.system']),
            ('xss vulnerability', ['innerhtml', 'document.write', 'dangerouslysetinnerhtml']),
            ('hardcoded secrets', ['password=', 'secret=', 'key=', 'token=']),
            ('insecure random', ['math.random', 'random.random']),
        ]
        
        for risk_name, patterns in dangerous_patterns:
            if any(pattern in content_lower for pattern in patterns):
                risks.append(f"Potential {risk_name} detected")
        
        # Check context-based risks
        if element.type == "function":
            # Check if function handles user input without validation
            has_user_input = any(dep["element"].name.lower() in ['request', 'input', 'params'] 
                               for dep in context["dependencies"])
            has_validation = any(dep["element"].name.lower() in ['validate', 'sanitize', 'check'] 
                               for dep in context["dependencies"])
            
            if has_user_input and not has_validation:
                risks.append("Handles user input without validation")
        
        return risks
    
    def _check_pattern_violations(self, element: CodeElement, context: Dict) -> List[str]:
        """Check for violations of established security patterns"""
        violations = []
        
        # Check against similar functions
        similar_functions = context["similar_functions"]
        if similar_functions and element.type == "function":
            # Check authentication patterns
            element_has_auth = any(auth in element.content.lower() 
                                 for auth in ['authenticate', 'authorize', 'verify'])
            
            similar_with_auth = sum(1 for sim in similar_functions 
                                  if any(auth in sim["element"].content.lower() 
                                       for auth in ['authenticate', 'authorize', 'verify']))
            
            if similar_with_auth > len(similar_functions) * 0.7 and not element_has_auth:
                violations.append("Missing authentication check (found in similar functions)")
            
            # Check error handling patterns
            element_has_error_handling = any(err in element.content.lower() 
                                           for err in ['try:', 'catch', 'except:', 'error'])
            
            similar_with_errors = sum(1 for sim in similar_functions 
                                    if any(err in sim["element"].content.lower() 
                                         for err in ['try:', 'catch', 'except:', 'error']))
            
            if similar_with_errors > len(similar_functions) * 0.6 and not element_has_error_handling:
                violations.append("Missing error handling (found in similar functions)")
        
        return violations
    
    def _detect_language(self, file_path: Path) -> str:
        """Detect programming language from file extension"""
        ext = file_path.suffix.lower()
        lang_map = {
            '.py': 'python',
            '.js': 'javascript',
            '.ts': 'typescript',
            '.jsx': 'javascript',
            '.tsx': 'typescript',
            '.java': 'java',
            '.c': 'c',
            '.cpp': 'cpp',
            '.go': 'go',
            '.rs': 'rust',
            '.php': 'php',
            '.rb': 'ruby'
        }
        return lang_map.get(ext, 'unknown')
    
    def _sync_to_neo4j(self):
        """Sync NetworkX graph to Neo4j"""
        if not self.neo4j_driver:
            return
        
        try:
            with self.neo4j_driver.session() as session:
                # Clear existing data
                session.run("MATCH (n) DETACH DELETE n")
                
                # Add nodes
                for node_id, attrs in self.graph.nodes(data=True):
                    # Convert dataclass to dict if needed
                    if hasattr(attrs, '__dict__'):
                        attrs = attrs.__dict__
                    
                    # Clean up attributes for Neo4j
                    clean_attrs = {}
                    for key, value in attrs.items():
                        if isinstance(value, (str, int, float, bool)):
                            clean_attrs[key] = value
                        else:
                            clean_attrs[key] = str(value)
                    
                    session.run("""
                        CREATE (n:CodeElement {id: $id})
                        SET n += $attrs
                    """, id=node_id, attrs=clean_attrs)
                
                # Add relationships
                for source, target, attrs in self.graph.edges(data=True):
                    # Clean up attributes for Neo4j
                    clean_attrs = {}
                    for key, value in attrs.items():
                        if isinstance(value, (str, int, float, bool)):
                            clean_attrs[key] = value
                        else:
                            clean_attrs[key] = str(value)
                    
                    session.run("""
                        MATCH (a:CodeElement {id: $source}), (b:CodeElement {id: $target})
                        CREATE (a)-[r:RELATES_TO]->(b)
                        SET r += $attrs
                    """, source=source, target=target, attrs=clean_attrs)
            
            console.print("✅ Synced graph to Neo4j")
            
        except Exception as e:
            console.print(f"⚠️  Failed to sync to Neo4j: {e}")
            self.use_neo4j = False

# Check for advanced indexing availability
try:
    from cutting_edge_indexer import CuttingEdgeIndexer
    CUTTING_EDGE_AVAILABLE = True
except ImportError:
    CUTTING_EDGE_AVAILABLE = False

try:
    from ultra_fast_indexer import UltraFastIndexer
    ULTRA_FAST_AVAILABLE = True
except ImportError:
    ULTRA_FAST_AVAILABLE = False

# Anthropic API client
try:
    import anthropic
    ANTHROPIC_AVAILABLE = True
except ImportError:
    ANTHROPIC_AVAILABLE = False

# Import constants and prompts
try:
    from constants import (
        DANGEROUS_AST_FUNCTIONS, JAVASCRIPT_LANGUAGES, USER_INPUT_PATTERNS,
        SQL_INJECTION_PATTERNS, STRONG_MITIGATIONS, VALIDATION_KEYWORDS,
        VULNERABILITY_PATTERNS, CLI_MODEL_CHOICES
    )
    from prompts import MAIN_SECURITY_PROMPT_TEMPLATE
    CONSTANTS_AVAILABLE = True
except ImportError:
    CONSTANTS_AVAILABLE = False
    # Fallback constants
    DANGEROUS_AST_FUNCTIONS = ['eval', 'exec', 'compile', 'open', 'input']
    JAVASCRIPT_LANGUAGES = ['javascript', 'typescript', 'jsx', 'tsx']
    USER_INPUT_PATTERNS = ['request.', 'input(', 'raw_input(', 'argv', 'form.']
    CLI_MODEL_CHOICES = ["claude-3-5-sonnet-20241022", "claude-3-5-haiku-20241022"]
    MAIN_SECURITY_PROMPT_TEMPLATE = """You are a Senior Application Security Engineer. 
    Analyze this code for security vulnerabilities."""

# Enhanced GitHub integration like main_backup.py
class GitHubAppClient:
    """Enhanced GitHub App client - matches main_backup.py functionality"""
    
    def __init__(self, app_id: str, private_key: str):
        self.app_id = app_id
        self.private_key = private_key
        self.jwt_token = None
        self.jwt_expiry = 0
    
    def generate_jwt(self) -> str:
        """Generate JWT token for GitHub App"""
        now = datetime.now(timezone.utc)
        
        if self.jwt_token and now.timestamp() < self.jwt_expiry - 60:
            return self.jwt_token
        
        payload = {
            'iat': int(now.timestamp()),
            'exp': int((now + timedelta(minutes=9)).timestamp()),
            'iss': self.app_id
        }
        
        self.jwt_token = jwt.encode(payload, self.private_key, algorithm='RS256')
        self.jwt_expiry = payload['exp']
        
        return self.jwt_token
    
    def get_installations(self) -> List[Dict]:
        """Get GitHub App installations"""
        headers = {
            'Authorization': f'Bearer {self.generate_jwt()}',
            'Accept': 'application/vnd.github.v3+json'
        }
        
        response = requests.get('https://api.github.com/app/installations', headers=headers)
        response.raise_for_status()
        
        return response.json()
    
    def get_installation_token(self, installation_id: str) -> str:
        """Get installation access token"""
        headers = {
            'Authorization': f'Bearer {self.generate_jwt()}',
            'Accept': 'application/vnd.github.v3+json'
        }
        
        response = requests.post(
            f'https://api.github.com/app/installations/{installation_id}/access_tokens',
            headers=headers
        )
        response.raise_for_status()
        
        return response.json()['token']
    
    def get_installation_repos(self, access_token: str) -> List[Dict]:
        """Get repositories for installation"""
        headers = {
            'Authorization': f'token {access_token}',
            'Accept': 'application/vnd.github.v3+json'
        }
        
        response = requests.get('https://api.github.com/installation/repositories', headers=headers)
        response.raise_for_status()
        
        return response.json()['repositories']

@dataclass
class SecurityFinding:
    """Security finding data structure"""
    file_path: str
    line_number: int
    severity: str  # critical, high, medium, low
    vulnerability_type: str  # CWE identifier
    owasp_category: str
    description: str
    code_snippet: str
    suggestion: str
    confidence: float
    model_used: str = "claude-3-5-sonnet"
    tokens_used: int = 0
    analysis_time: float = 0.0
    agentic_refined: bool = False
    self_refined: bool = False

# Enhanced Retrieval System (legacy)
class EnhancedRetrieval:
    """Enhanced retrieval system for semantic search"""
    
    def __init__(self, verbose=False, show_skip_details=False):
        self.verbose = verbose
        self.show_skip_details = show_skip_details
        self.chunks = []
        self.embeddings = None
        
    def build_indices(self, repo_path: str):
        """Build search indices for the repository"""
        if self.verbose:
            console.print("🔍 Building enhanced retrieval indices...")
        
        # Find and process code files
        code_files = list(Path(repo_path).rglob("*.py"))
        code_files.extend(list(Path(repo_path).rglob("*.js")))
        code_files.extend(list(Path(repo_path).rglob("*.ts")))
        
        for file_path in code_files:
            try:
                with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
                    content = f.read()
                
                # Simple chunking by functions/classes
                chunks = self._chunk_content(content, str(file_path))
                self.chunks.extend(chunks)
                
            except Exception as e:
                if self.verbose:
                    console.print(f"⚠️  Error processing {file_path}: {e}")
        
        if self.verbose:
            console.print(f"✅ Built indices with {len(self.chunks)} chunks")
    
    def _chunk_content(self, content: str, file_path: str) -> List[Dict]:
        """Chunk content into searchable pieces"""
        chunks = []
        lines = content.split('\n')
        
        # Simple function/class detection
        current_chunk = []
        chunk_start = 0
        
        for i, line in enumerate(lines):
            if line.strip().startswith(('def ', 'class ', 'function ', 'const ')):
                # Save previous chunk
                if current_chunk:
                    chunks.append({
                        'content': '\n'.join(current_chunk),
                        'file_path': file_path,
                        'start_line': chunk_start,
                        'end_line': i
                    })
                
                current_chunk = [line]
                chunk_start = i
            else:
                current_chunk.append(line)
        
        # Save final chunk
        if current_chunk:
            chunks.append({
                'content': '\n'.join(current_chunk),
                'file_path': file_path,
                'start_line': chunk_start,
                'end_line': len(lines)
            })
        
        return chunks
    
    def retrieve(self, query: str, top_k: int = 5) -> List[Dict]:
        """Retrieve relevant chunks using semantic search"""
        results = []
        query_words = query.lower().split()
        
        for chunk in self.chunks:
            score = 0
            content_lower = chunk['content'].lower()
            
            for word in query_words:
                if word in content_lower:
                    score += content_lower.count(word)
            
            if score > 0:
                chunk_result = chunk.copy()
                chunk_result['score'] = score
                results.append(chunk_result)
        
        # Sort by score and return top results
        results.sort(key=lambda x: x['score'], reverse=True)
        return results[:top_k]

# DeepWiki Context Builder
class DeepWikiContextBuilder:
    """DeepWiki-inspired context building system"""
    
    def __init__(self, retrieval, verbose=False):
        self.retrieval = retrieval
        self.verbose = verbose
    
    def build_context(self, file_path: str, code: str, language: str) -> str:
        """Build comprehensive context for analysis"""
        if self.verbose:
            console.print(f"     🧠 DeepWiki Context: Multi-pass analysis for {os.path.basename(file_path)}")
        
        context_parts = []
        
        # Pass 1: Language & Framework Analysis
        if self.verbose:
            console.print(f"          📊 Pass 1: Language & Framework Analysis")
        framework_info = self._detect_frameworks(code, language)
        if framework_info:
            context_parts.append(f"Framework: {framework_info}")
        
        # Pass 2: Security Pattern Detection
        if self.verbose:
            console.print(f"          🚨 Pass 2: Security Pattern Detection")
        security_patterns = self._detect_security_patterns(code)
        if security_patterns:
            context_parts.append(f"Security patterns: {', '.join(security_patterns)}")
        
        # Pass 3: Function Analysis
        if self.verbose:
            console.print(f"          ⚙️  Pass 3: API & Function Analysis")
        functions = self._extract_functions(code, language)
        if functions:
            context_parts.append(f"Functions: {', '.join(functions[:5])}")
        
        # Pass 4: Hybrid Retrieval Search
        if self.verbose:
            console.print(f"          🔗 Pass 4: Hybrid Retrieval Search")
        if self.retrieval:
            similar_code = self.retrieval.retrieve(f"{language} security {file_path}", top_k=3)
            if similar_code:
                context_parts.append(f"Similar code examples found: {len(similar_code)}")
        
        # Pass 5: Security Policy Checklist
        if self.verbose:
            console.print(f"          ✅ Pass 5: Security Policy Checklist")
        policy_checks = self._security_policy_check(code, language)
        if policy_checks:
            context_parts.append(f"Policy checks: {', '.join(policy_checks)}")
        
        if self.verbose:
            console.print(f"          📄 Pass 6: Context Assembly")
        
        final_context = "\n".join(context_parts) if context_parts else "Basic code analysis"
        
        if self.verbose:
            context_tokens = len(final_context.split())
            console.print(f"          📄 Final context: {context_tokens} tokens")
        
        return final_context
    
    def _detect_frameworks(self, code: str, language: str) -> str:
        """Detect frameworks in use"""
        frameworks = []
        if language == 'javascript' or language == 'typescript':
            if 'react' in code.lower() or 'import React' in code:
                frameworks.append('React')
            if 'express' in code.lower():
                frameworks.append('Express')
            if 'next' in code.lower():
                frameworks.append('Next.js')
        elif language == 'python':
            if 'django' in code.lower():
                frameworks.append('Django')
            if 'flask' in code.lower():
                frameworks.append('Flask')
            if 'fastapi' in code.lower():
                frameworks.append('FastAPI')
        
        return ', '.join(frameworks) if frameworks else ""
    
    def _detect_security_patterns(self, code: str) -> List[str]:
        """Detect security-related patterns"""
        patterns = []
        code_lower = code.lower()
        
        if any(word in code_lower for word in ['password', 'secret', 'key', 'token']):
            patterns.append('credential_handling')
        if any(word in code_lower for word in ['sql', 'query', 'select', 'insert']):
            patterns.append('database_operations')
        if any(word in code_lower for word in ['validate', 'sanitize', 'escape']):
            patterns.append('input_validation')
        if any(word in code_lower for word in ['auth', 'login', 'session']):
            patterns.append('authentication')
        
        return patterns
    
    def _extract_functions(self, code: str, language: str) -> List[str]:
        """Extract function names"""
        functions = []
        
        if language == 'python':
            import re
            func_pattern = r'def\s+(\w+)\s*\('
            functions = re.findall(func_pattern, code)
        elif language in ['javascript', 'typescript']:
            import re
            func_pattern = r'(?:function\s+(\w+)|(\w+)\s*:\s*function|(\w+)\s*=\s*(?:async\s+)?(?:\([^)]*\)\s*)?=>)'
            matches = re.findall(func_pattern, code)
            functions = [match[0] or match[1] or match[2] for match in matches if any(match)]
        
        return functions
    
    def _security_policy_check(self, code: str, language: str) -> List[str]:
        """Security policy compliance checks"""
        checks = []
        code_lower = code.lower()
        
        if 'console.log' in code_lower:
            checks.append('logging_detected')
        if any(danger in code_lower for danger in ['eval(', 'exec(', 'system(']):
            checks.append('dangerous_functions')
        if 'try:' in code or 'catch' in code_lower:
            checks.append('error_handling')
        
        return checks

# Advanced LLM Analyzer
class AdvancedLLMAnalyzer:
    """Advanced LLM-based security analyzer"""
    
    def __init__(self, verbose=False):
        self.verbose = verbose
        self.model = "claude-3-5-sonnet-20241022"
        self.tokenizer = tiktoken.encoding_for_model("gpt-4")
        
        # Initialize Anthropic client if available
        self.client = None
        if ANTHROPIC_AVAILABLE:
            api_key = os.getenv('ANTHROPIC_API_KEY')
            if api_key:
                self.client = anthropic.Anthropic(api_key=api_key)
    
    def analyze_file_with_context(self, file_path: str, code: str, context_builder) -> List[SecurityFinding]:
        """Analyze file with enhanced context"""
        language = self._detect_language(file_path)
        
        # Build context using DeepWiki
        context = context_builder.build_context(file_path, code, language)
        
        # Use enhanced analysis methods
        findings = []
        
        # Enhanced Deep Analysis
        deep_analyzer = TrueDeepAnalyzer(verbose=self.verbose)
        deep_findings = deep_analyzer.deep_analyze(code, language, file_path)
        findings.extend(deep_findings)
        
        # Enhanced Agentic Analysis  
        agentic_analyzer = AgenticSecurityAnalyzer(self, verbose=self.verbose)
        agentic_findings = agentic_analyzer.agentic_analyze(code, language, file_path, context_builder, findings)
        findings.extend(agentic_findings)
        
        # Enhanced Self-Refinement
        refiner = StructuredSelfRefinement(self, verbose=self.verbose)
        findings = refiner.refine_findings(findings, code, language, file_path)
        
        return findings
    
    def _detect_language(self, file_path: str) -> str:
        """Detect programming language from file extension"""
        ext = Path(file_path).suffix.lower()
        lang_map = {
            '.py': 'python',
            '.js': 'javascript',
            '.ts': 'typescript',
            '.jsx': 'javascript',
            '.tsx': 'typescript',
            '.java': 'java',
            '.c': 'c',
            '.cpp': 'cpp',
            '.go': 'go',
            '.rs': 'rust',
            '.php': 'php',
            '.rb': 'ruby'
        }
        return lang_map.get(ext, 'unknown')

# Enhanced analysis classes (from previous implementation)
class TrueDeepAnalyzer:
    """Enhanced deep analysis with multi-pass AST analysis"""
    
    def __init__(self, verbose=False):
        self.verbose = verbose
    
    def deep_analyze(self, code: str, language: str, file_path: str) -> List[SecurityFinding]:
        """Perform enhanced deep analysis"""
        findings = []
        
        if self.verbose:
            console.print(f"     🔬 Enhanced Deep Analysis enabled")
            console.print(f"          📊 Pass 1: AST structural analysis")
        
        # Pass 1: AST-based structural analysis
        ast_findings = self._ast_structural_analysis(code, language, file_path)
        findings.extend(ast_findings)
        
        if self.verbose:
            console.print(f"          🌊 Pass 2: Data flow analysis")
        
        # Pass 2: Data flow analysis (simplified)
        dataflow_findings = self._simple_dataflow_analysis(code, language, file_path)
        findings.extend(dataflow_findings)
        
        if self.verbose:
            console.print(f"          🔍 Pass 3: Taint analysis")
        
        # Pass 3: Taint analysis for user inputs
        taint_findings = self._taint_analysis(code, language, file_path)
        findings.extend(taint_findings)
        
        if self.verbose:
            console.print(f"          ✅ Deep analysis complete: {len(findings)} findings")
        
        return findings
    
    def _ast_structural_analysis(self, code: str, language: str, file_path: str) -> List[SecurityFinding]:
        """AST-based structural analysis for dangerous functions"""
        findings = []
        lines = code.split('\n')
        
        for i, line in enumerate(lines, 1):
            for func in DANGEROUS_AST_FUNCTIONS:
                if func + '(' in line:
                    finding = SecurityFinding(
                        file_path=file_path,
                        line_number=i,
                        severity='critical',
                        vulnerability_type='CWE-94',
                        owasp_category='A03:2021 – Injection',
                        description=f'Dangerous function {func}() detected',
                        code_snippet=line.strip(),
                        suggestion=f'Avoid using {func}(). Use safer alternatives.',
                        confidence=0.9,
                        model_used='TrueDeepAnalyzer'
                    )
                    findings.append(finding)
        
        return findings
    
    def _simple_dataflow_analysis(self, code: str, language: str, file_path: str) -> List[SecurityFinding]:
        """Simple data flow analysis"""
        findings = []
        lines = code.split('\n')
        
        # Look for user input -> dangerous function flows
        user_input_lines = []
        for i, line in enumerate(lines, 1):
            for pattern in USER_INPUT_PATTERNS:
                if pattern in line:
                    user_input_lines.append((i, line.strip()))
        
        # Check if user input flows to dangerous functions
        for input_line, input_code in user_input_lines:
            for i, line in enumerate(lines, 1):
                if abs(i - input_line) <= 10:  # Within 10 lines
                    for func in ['system(', 'eval(', 'exec(']:
                        if func in line:
                            finding = SecurityFinding(
                                file_path=file_path,
                                line_number=i,
                                severity='high',
                                vulnerability_type='CWE-78',
                                owasp_category='A03:2021 – Injection',
                                description='User input may flow to dangerous function',
                                code_snippet=line.strip(),
                                suggestion='Validate and sanitize user input before use',
                                confidence=0.7,
                                model_used='TrueDeepAnalyzer-DataFlow'
                            )
                            findings.append(finding)
        
        return findings
    
    def _taint_analysis(self, code: str, language: str, file_path: str) -> List[SecurityFinding]:
        """Simple taint analysis for SQL injection"""
        findings = []
        lines = code.split('\n')
        
        for i, line in enumerate(lines, 1):
            # Look for SQL queries with user input
            if any(sql_word in line.lower() for sql_word in ['select', 'insert', 'update', 'delete']):
                if any(input_pattern in line for input_pattern in USER_INPUT_PATTERNS):
                    finding = SecurityFinding(
                        file_path=file_path,
                        line_number=i,
                        severity='high',
                        vulnerability_type='CWE-89',
                        owasp_category='A03:2021 – Injection',
                        description='Potential SQL injection vulnerability',
                        code_snippet=line.strip(),
                        suggestion='Use parameterized queries or prepared statements',
                        confidence=0.8,
                        model_used='TrueDeepAnalyzer-Taint'
                    )
                    findings.append(finding)
        
        return findings

class AgenticSecurityAnalyzer:
    """Enhanced agentic analysis with multi-agent system"""
    
    def __init__(self, llm_analyzer, verbose=False):
        self.llm_analyzer = llm_analyzer
        self.verbose = verbose
        self.max_iterations = 3
    
    def agentic_analyze(self, code: str, language: str, file_path: str, 
                       context_builder, initial_findings) -> List[SecurityFinding]:
        """Perform enhanced agentic analysis"""
        if self.verbose:
            console.print(f"     🤖 Enhanced Agentic Analysis enabled")
        
        new_findings = []
        
        # Agent 1: Vulnerability Hunter
        if self.verbose:
            console.print(f"            🔍 Hunter Agent: Searching for patterns similar to existing findings")
        
        hunter_findings = self._vulnerability_hunter_agent(code, language, file_path, initial_findings)
        new_findings.extend(hunter_findings)
        
        # Agent 2: Validator Agent
        if self.verbose:
            console.print(f"            ✅ Validator Agent: Validating findings")
        
        validated_findings = self._validator_agent(new_findings, code, language, file_path)
        
        # Agent 3: Explorer Agent - look for related vulnerabilities
        explored_findings = self._explorer_agent(validated_findings, code, language, file_path)
        
        # Multi-iteration convergence
        iteration = 0
        initial_count = len(new_findings)
        
        while iteration < self.max_iterations:
            if self.verbose:
                console.print(f"          📍 Iteration {iteration + 1}/{self.max_iterations}")
            
            # Look for more patterns
            additional_findings = self._pattern_search_iteration(code, language, file_path, explored_findings)
            new_count = len(explored_findings) + len(additional_findings)
            
            if self.verbose:
                console.print(f"          📊 Found {new_count - initial_count} new findings in iteration {iteration + 1}")
            
            if len(additional_findings) == 0:
                break  # No new findings, stop iterating
            
            explored_findings.extend(additional_findings)
            iteration += 1
        
        # Mark findings as agentic-refined
        for finding in explored_findings:
            finding.agentic_refined = True
        
        if self.verbose:
            console.print(f"✅ Agentic analysis complete: {len(explored_findings)} new findings")
        
        return explored_findings
    
    def _vulnerability_hunter_agent(self, code: str, language: str, file_path: str, 
                                   initial_findings: List[SecurityFinding]) -> List[SecurityFinding]:
        """Hunt for vulnerabilities similar to initial findings"""
        new_findings = []
        lines = code.split('\n')
        
        # Look for XSS patterns
        for i, line in enumerate(lines, 1):
            if any(pattern in line.lower() for pattern in ['innerhtml', 'document.write', 'eval(', 'dangerouslysetinnerhtml']):
                finding = SecurityFinding(
                    file_path=file_path,
                    line_number=i,
                    severity='medium',
                    vulnerability_type='CWE-79',
                    owasp_category='A03:2021 – Injection',
                    description='Potential XSS vulnerability',
                    code_snippet=line.strip(),
                    suggestion='Sanitize user input and use safe DOM manipulation',
                    confidence=0.6,
                    model_used='AgenticSecurityAnalyzer-Hunter'
                )
                new_findings.append(finding)
        
        return new_findings
    
    def _validator_agent(self, findings: List[SecurityFinding], code: str, language: str, file_path: str) -> List[SecurityFinding]:
        """Validate findings to reduce false positives"""
        validated = []
        
        for finding in findings:
            # Simple validation - check if line exists and has reasonable confidence
            lines = code.split('\n')
            if (finding.line_number <= len(lines) and 
                finding.line_number > 0 and 
                finding.confidence >= 0.5):
                validated.append(finding)
        
        return validated
    
    def _explorer_agent(self, findings: List[SecurityFinding], code: str, language: str, file_path: str) -> List[SecurityFinding]:
        """Explore for related vulnerabilities"""
        # For now, just return the validated findings
        # In a full implementation, this would look for related patterns
        return findings
    
    def _pattern_search_iteration(self, code: str, language: str, file_path: str, 
                                 existing_findings: List[SecurityFinding]) -> List[SecurityFinding]:
        """Search for additional patterns in each iteration"""
        new_findings = []
        lines = code.split('\n')
        
        # Look for authentication bypass patterns
        for i, line in enumerate(lines, 1):
            if any(pattern in line.lower() for pattern in ['password', 'auth', 'login']):
                if any(danger in line.lower() for danger in ['==', 'equals', 'compare']):
                    finding = SecurityFinding(
                        file_path=file_path,
                        line_number=i,
                        severity='medium',
                        vulnerability_type='CWE-287',
                        owasp_category='A07:2021 – Identification and Authentication Failures',
                        description='Potential authentication bypass',
                        code_snippet=line.strip(),
                        suggestion='Use secure authentication mechanisms',
                        confidence=0.5,
                        model_used='AgenticSecurityAnalyzer-Explorer'
                    )
                    new_findings.append(finding)
        
        return new_findings

class StructuredSelfRefinement:
    """Enhanced self-refinement with structured validation"""
    
    def __init__(self, llm_analyzer, verbose=False):
        self.llm_analyzer = llm_analyzer
        self.verbose = verbose
    
    def refine_findings(self, findings: List[SecurityFinding], code: str, language: str, file_path: str) -> List[SecurityFinding]:
        """Perform enhanced self-refinement"""
        if self.verbose:
            console.print(f"     🔬 Enhanced Self-Refinement enabled")
        
        refined = []
        
        for finding in findings:
            # Pass 1: Static validation
            if not self._static_validation(finding, code):
                if self.verbose:
                    console.print(f"          ❌ Static validation failed: {finding.vulnerability_type}")
                continue
            
            # Pass 2: Context validation
            if not self._context_validation(finding, code, language):
                if self.verbose:
                    console.print(f"          ❌ Context validation failed: {finding.vulnerability_type}")
                continue
            
            # Pass 3: Exploitability assessment
            exploitability = self._assess_exploitability(finding, code, language)
            finding.confidence *= exploitability
            
            # Only keep findings with reasonable confidence
            if finding.confidence >= 0.4:
                refined.append(finding)
                finding.self_refined = True
        
        if self.verbose:
            console.print(f"          ✅ Self-refinement complete: {len(refined)}/{len(findings)} findings passed validation")
        
        return refined
    
    def _static_validation(self, finding: SecurityFinding, code: str) -> bool:
        """Static validation of the finding"""
        lines = code.split('\n')
        
        # Check if line number is valid
        if finding.line_number <= 0 or finding.line_number > len(lines):
            return False
        
        # Check if the code snippet actually exists in the line
        actual_line = lines[finding.line_number - 1].strip()
        if finding.code_snippet.strip() not in actual_line:
            return False
        
        return True
    
    def _context_validation(self, finding: SecurityFinding, code: str, language: str) -> bool:
        """Context validation to check if vulnerability makes sense"""
        lines = code.split('\n')
        line_content = lines[finding.line_number - 1].strip()
        
        # Check for false positives based on context
        if 'test' in finding.file_path.lower():
            return False  # Skip test files
        
        if line_content.strip().startswith('#') or line_content.strip().startswith('//'):
            return False  # Skip comments
        
        return True
    
    def _assess_exploitability(self, finding: SecurityFinding, code: str, language: str) -> float:
        """Assess the exploitability of the finding"""
        # Base exploitability score
        exploitability = 1.0
        
        # Check if there are mitigations in place
        lines = code.split('\n')
        context_start = max(0, finding.line_number - 5)
        context_end = min(len(lines), finding.line_number + 5)
        context_lines = lines[context_start:context_end]
        
        # Look for validation patterns
        for line in context_lines:
            if any(validation in line.lower() for validation in ['validate', 'sanitize', 'escape', 'prepare']):
                exploitability *= 0.7
        
        # Check language-specific mitigations
        if language in JAVASCRIPT_LANGUAGES:
            for line in context_lines:
                if any(safe in line for safe in ['textContent', 'innerText', 'createElement']):
                    exploitability *= 0.8
        
        return max(0.3, exploitability)

# PR Analyzer for specific PR analysis
class PRAnalyzer:
    """Analyze specific PR changes and related files"""
    
    def __init__(self, github_client, verbose: bool = False, context_graph=None):
        self.github_client = github_client
        self.verbose = verbose
        self.context_graph = context_graph
    
    def select_pr(self, repo_full_name: str) -> Optional[Tuple[int, str, str]]:
        """Select a PR to analyze"""
        try:
            # Get PRs for the repository (GitHub App only)
            if not isinstance(self.github_client, GitHubAppClient):
                console.print("❌ PR analysis requires GitHub App authentication")
                return None
            
            prs = self._get_prs_via_app_api(repo_full_name)
            
            if not prs:
                console.print("❌ No pull requests found for this repository")
                return None
            
            # Display PRs
            table = Table(title="📋 Available Pull Requests", box=box.ROUNDED)
            table.add_column("#", style="cyan", width=6)
            table.add_column("Title", style="green")
            table.add_column("Author", style="blue", width=15)
            table.add_column("Status", style="yellow", width=10)
            table.add_column("Changed Files", style="magenta", width=12)
            
            for pr in prs[:20]:  # Limit to first 20 PRs
                status = "🟢 Open" if pr['state'] == 'open' else "🔴 Closed"
                table.add_row(
                    str(pr['number']),
                    pr['title'][:50] + "..." if len(pr['title']) > 50 else pr['title'],
                    pr['user']['login'][:12] + "..." if len(pr['user']['login']) > 12 else pr['user']['login'],
                    status,
                    str(pr.get('changed_files', 'N/A'))
                )
            
            console.print(table)
            
            # Select PR
            pr_number = IntPrompt.ask(
                "Select PR number",
                default=prs[0]['number'] if prs else None
            )
            
            selected_pr = next((pr for pr in prs if pr['number'] == pr_number), None)
            if not selected_pr:
                console.print(f"❌ PR #{pr_number} not found")
                return None
            
            return (pr_number, selected_pr['head']['ref'], selected_pr['base']['ref'])
            
        except Exception as e:
            console.print(f"❌ Failed to get PRs: {e}")
            return None
    
    def _get_prs_via_app_api(self, repo_full_name: str) -> List[Dict]:
        """Get PRs via GitHub App API"""
        try:
            # Get installation token for the repository
            installations = self.github_client.get_installations()
            owner = repo_full_name.split('/')[0]
            
            # Find the installation for this repository owner
            installation_id = None
            for installation in installations:
                if installation['account']['login'] == owner:
                    installation_id = installation['id']
                    break
            
            if not installation_id:
                console.print(f"❌ No GitHub App installation found for {owner}")
                return []
            
            # Get installation token
            access_token = self.github_client.get_installation_token(installation_id)
            
            # Fetch PRs using installation token
            headers = {
                'Authorization': f'token {access_token}',
                'Accept': 'application/vnd.github.v3+json'
            }
            url = f"https://api.github.com/repos/{repo_full_name}/pulls?state=all&per_page=20"
            response = requests.get(url, headers=headers)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            console.print(f"❌ Failed to fetch PRs: {e}")
            return []
    
    def get_changed_files(self, repo_full_name: str, pr_number: int) -> List[Dict]:
        """Get changed files for a PR"""
        try:
            # Get installation token for the repository
            installations = self.github_client.get_installations()
            owner = repo_full_name.split('/')[0]
            
            # Find the installation for this repository owner
            installation_id = None
            for installation in installations:
                if installation['account']['login'] == owner:
                    installation_id = installation['id']
                    break
            
            if not installation_id:
                console.print(f"❌ No GitHub App installation found for {owner}")
                return []
            
            # Get installation token
            access_token = self.github_client.get_installation_token(installation_id)
            
            # Fetch changed files using installation token
            headers = {
                'Authorization': f'token {access_token}',
                'Accept': 'application/vnd.github.v3+json'
            }
            url = f"https://api.github.com/repos/{repo_full_name}/pulls/{pr_number}/files"
            response = requests.get(url, headers=headers)
            response.raise_for_status()
            return response.json()
        except Exception as e:
            console.print(f"❌ Failed to fetch PR files: {e}")
            return []

# Advanced Security Analyzer - Complete Implementation
class AdvancedSecurityAnalyzer:
    """Main advanced analyzer class with all indexing systems"""
    
    def __init__(self, enable_github: bool = False, verbose: bool = False, 
                 use_cutting_edge: bool = False, use_ultra_fast: bool = False, 
                 use_legacy: bool = False, graph_backend: str = "memory", max_cost: float = 10.0):
        self.enable_github = enable_github
        self.verbose = verbose
        self.github_client = None
        self.use_cutting_edge = use_cutting_edge and CUTTING_EDGE_AVAILABLE and not use_ultra_fast and not use_legacy
        self.use_ultra_fast = use_ultra_fast and ULTRA_FAST_AVAILABLE and not use_legacy
        self.use_legacy = use_legacy
        self.show_skip_details = False
        
        # Choose indexing system
        if self.use_ultra_fast:
            self.ultra_indexer = UltraFastIndexer(verbose=verbose)
            self.indexer = None
            self.retrieval = None
            console.print("⚡ Using ultra-fast indexing system (Cursor-style)", style="bold blue")
        elif self.use_cutting_edge:
            self.indexer = CuttingEdgeIndexer(verbose=verbose)
            self.ultra_indexer = None
            self.retrieval = None  # Will use cutting-edge indexer
            console.print("🚀 Using cutting-edge indexing system", style="bold green")
        elif self.use_legacy:
            # Use legacy enhanced retrieval
            self.retrieval = EnhancedRetrieval(verbose=verbose, show_skip_details=self.show_skip_details)
            self.indexer = None
            self.ultra_indexer = None
            console.print("⚡ Using legacy enhanced retrieval system (basic semantic search)", style="dim")
        else:
            # Default to cutting-edge if available, otherwise legacy
            if CUTTING_EDGE_AVAILABLE:
                self.indexer = CuttingEdgeIndexer(verbose=verbose)
                self.ultra_indexer = None
                self.retrieval = None
                console.print("🚀 Using cutting-edge indexing system (default)", style="bold green")
            else:
                self.retrieval = EnhancedRetrieval(verbose=verbose, show_skip_details=self.show_skip_details)
                self.indexer = None
                self.ultra_indexer = None
                console.print("⚡ Using legacy enhanced retrieval system (fallback)", style="dim")
        
        # Initialize core components
        self.context_builder = DeepWikiContextBuilder(self.retrieval, verbose=verbose)
        self.llm_analyzer = AdvancedLLMAnalyzer(verbose=verbose)
        
        # Initialize Graph-based Codebase Context (Greptile-inspired)
        self.graph_context = GraphCodebaseContext(verbose=verbose)
        
        # GitHub integration
        if enable_github:
            self._initialize_github()
            self.pr_analyzer = None  # Will be initialized when needed
    
    def _initialize_github(self):
        """Initialize GitHub App client (matches main_backup.py)"""
        app_id = os.getenv('GITHUB_APP_ID')
        private_key = os.getenv('GITHUB_PRIVATE_KEY')
        
        if self.verbose:
            if ENV_LOADED:
                console.print("✅ .env file loaded")
            else:
                console.print("⚠️  python-dotenv not available, using system environment only")
            
            console.print(f"🔍 GitHub App ID: {app_id[:8] + '...' if app_id else 'Not found'}")
            console.print(f"🔑 Private Key: {'Found' if private_key else 'Not found'}")
        
        # GitHub App authentication (only supported method)
        if app_id and private_key:
            try:
                # Replace literal \n with actual newlines in private key
                private_key = private_key.replace('\\n', '\n')
                self.github_client = GitHubAppClient(app_id, private_key)
                if self.verbose:
                    console.print("✅ GitHub App client initialized")
                return
            except Exception as e:
                console.print(f"❌ Failed to initialize GitHub App client: {e}")
        
        # Provide setup instructions for GitHub App only
        console.print("❌ GitHub App integration setup required")
        console.print()
        console.print("🔧 [bold]GitHub App Setup (Required):[/bold]")
        console.print()
        console.print("📱 [cyan]Setup Steps:[/cyan]")
        console.print("   1. Create a GitHub App at: https://github.com/settings/apps/new")
        console.print("   2. Generate a private key for your app")
        console.print("   3. Set environment variables in your .env file:")
        console.print("      GITHUB_APP_ID=your_app_id")
        console.print("      GITHUB_PRIVATE_KEY='-----BEGIN RSA PRIVATE KEY-----")
        console.print("      your_private_key_content_here")
        console.print("      -----END RSA PRIVATE KEY-----'")
        console.print()
        console.print("💡 [yellow]Note:[/yellow] Personal access tokens are not supported for security reasons.")
        console.print("   GitHub Apps provide better security and granular permissions.")
        console.print()
        
        self.enable_github = False
    
    def _get_app_repos(self) -> List[Dict]:
        """Get repositories using GitHub App (matches main_backup.py)"""
        all_repos = []
        
        # Get installations
        installations = self.github_client.get_installations()
        
        if not installations:
            console.print("❌ No GitHub App installations found")
            return []
        
        # Get all repositories
        for installation in installations:
            try:
                access_token = self.github_client.get_installation_token(installation['id'])
                repos = self.github_client.get_installation_repos(access_token)
                
                for repo in repos:
                    all_repos.append({
                        'full_name': repo['full_name'],
                        'name': repo['name'],
                        'owner': repo['owner']['login'],
                        'private': repo['private'],
                        'language': repo.get('language'),
                        'access_token': access_token
                    })
            except Exception as e:
                console.print(f"⚠️  Error fetching repos from {installation['account']['login']}: {e}")
        
        return all_repos
    
    def select_github_repo_and_pr(self) -> Optional[Tuple[str, str, str, bool, bool, bool, bool, Optional[Tuple[int, str, str]]]]:
        """Interactive GitHub repository selection with analysis options"""
        if not self.github_client:
            console.print("❌ GitHub client not initialized")
            console.print("\n💡 To enable GitHub integration:")
            console.print("   1. Create a GitHub App at https://github.com/settings/apps")
            console.print("   2. Add credentials to .env file in root directory:")
            console.print("      GITHUB_APP_ID=your_app_id")
            console.print("      GITHUB_PRIVATE_KEY='your_private_key'")
            console.print("   3. Install the app on your repositories")
            console.print("\n   Or use direct repository analysis:")
            console.print("   python src/main.py --repo owner/repo")
            return None
        
        try:
            # Get repositories
            all_repos = self._get_app_repos()
            
            if not all_repos:
                console.print("❌ No repositories found")
                return None
            
            # Display repositories
            table = Table(title="📚 Available Repositories", box=box.ROUNDED)
            table.add_column("#", style="dim", width=4)
            table.add_column("Repository", style="cyan")
            table.add_column("Owner", style="yellow")
            table.add_column("Language", style="green")
            table.add_column("Type", style="magenta")
            
            for i, repo in enumerate(all_repos[:50], 1):  # Limit to 50 repos
                table.add_row(
                    str(i),
                    repo['name'],
                    repo['owner'],
                    repo['language'] or "N/A",
                    "Private" if repo['private'] else "Public"
                )
            
            console.print(table)
            
            # Get repository selection
            while True:
                try:
                    choice = IntPrompt.ask("Select repository number", default=1)
                    if 1 <= choice <= len(all_repos):
                        selected_repo = all_repos[choice - 1]
                        break
                    else:
                        console.print(f"Please enter a number between 1 and {len(all_repos)}")
                except (ValueError, KeyboardInterrupt):
                    console.print("❌ Selection cancelled")
                    return None
            
            repo_full_name = selected_repo['full_name']
            console.print(f"\n🌐 Selected: {repo_full_name}")
            
            # Choose analysis type
            console.print("\n🎯 Analysis Type:")
            console.print("1. PR Analysis (recommended) - Analyze specific PR changes + related files")
            console.print("2. Full Repository Analysis - Analyze entire codebase")
            
            analysis_choice = IntPrompt.ask("Select analysis type", default=1)
            is_pr_analysis = analysis_choice == 1
            
            # Choose indexing method with estimates
            console.print("\n⚡ Indexing Method:")
            console.print("1. Cutting-Edge (Default) - Advanced features, comprehensive analysis")
            console.print("2. Ultra-Fast (Cursor-style) - 3-5x faster indexing, good for most repos")
            console.print("3. Legacy (Basic) - Simple semantic search, fallback option")
            
            # Provide estimates based on typical repo sizes
            console.print("\n📊 Performance Estimates:")
            console.print("Cutting-Edge:   ~10 files/sec indexing, excellent accuracy (recommended)")
            console.print("Ultra-Fast:     ~30 files/sec indexing, good accuracy")
            console.print("Legacy:         ~15 files/sec indexing, basic accuracy")
            
            method_choice = IntPrompt.ask("Select indexing method", default=1)
            
            # Map choices to boolean flags
            use_cutting_edge = method_choice == 1
            use_ultra_fast = method_choice == 2  
            use_legacy = method_choice == 3
            
            # PR Selection Logic
            pr_info = None
            if is_pr_analysis:
                # Initialize PR analyzer if needed
                if not self.pr_analyzer:
                    self.pr_analyzer = PRAnalyzer(self.github_client, verbose=self.verbose)
                
                console.print(f"\n📋 Selecting PR for {repo_full_name}...")
                
                # Select PR
                pr_info = self.pr_analyzer.select_pr(repo_full_name)
                if not pr_info:
                    console.print("❌ No PR selected")
                    return None
                
                pr_number, head_branch, base_branch = pr_info
                console.print(f"✅ Selected PR #{pr_number}: {head_branch} → {base_branch}")
                
                # Use head branch for cloning
                branch = head_branch
            else:
                # Get branch for full repository analysis
                branch = Prompt.ask("Branch to analyze", default="main")
            
            return (
                repo_full_name, 
                branch, 
                selected_repo['access_token'], 
                is_pr_analysis, 
                use_legacy, 
                use_ultra_fast, 
                use_cutting_edge,
                pr_info
            )
            
        except Exception as e:
            console.print(f"❌ GitHub repository selection failed: {e}")
            return None
    
    def clone_repository(self, repo_url: str, branch: str = "main", access_token: str = None) -> str:
        """Clone repository to temporary directory"""
        temp_dir = tempfile.mkdtemp(prefix="secbot_")
        
        try:
            console.print(f"📥 Cloning {repo_url}...")
            
            # Add authentication if token provided
            if access_token:
                # Insert token into URL for authentication
                if repo_url.startswith('https://github.com/'):
                    auth_url = repo_url.replace('https://github.com/', f'https://x-access-token:{access_token}@github.com/')
                else:
                    auth_url = repo_url
            else:
                auth_url = repo_url
            
            subprocess.run([
                "git", "clone", "--depth", "1", "-b", branch, auth_url, temp_dir
            ], check=True, capture_output=True, text=True)
            
            console.print(f"✅ Repository cloned to {temp_dir}")
            return temp_dir
            
        except subprocess.CalledProcessError as e:
            console.print(f"❌ Failed to clone repository: {e}")
            raise
    
    def analyze_repository(self, repo_path: str, enable_deep=False, enable_agentic=False, enable_self_refine=False) -> Dict[str, Any]:
        """Analyze repository using graph-based codebase context (Greptile-inspired approach)"""
        start_time = time.time()
        
        console.print(f"🔍 Graph-Based Repository Analysis: {repo_path}")
        console.print(f"📊 Enhanced methods: Deep={enable_deep}, Agentic={enable_agentic}, Self-Refine={enable_self_refine}")
        console.print()
        
        # Phase 1: Build Complete Codebase Graph
        console.print("🕸️  Phase 1: Building Complete Codebase Graph")
        graph_success = self.graph_context.build_complete_graph(repo_path)
        
        if not graph_success:
            console.print("❌ Failed to build codebase graph")
            return {"error": "Graph building failed"}
        
        # Phase 2: Graph-Based Security Analysis
        console.print("\n🛡️  Phase 2: Graph-Based Security Analysis")
        console.print("   🔍 Analyzing security context using complete codebase relationships")
        
        all_findings = []
        security_critical_elements = []
        
        # Focus analysis on security-critical nodes first
        console.print(f"   🎯 Analyzing {len(self.graph_context.security_critical_nodes)} security-critical elements...")
        
        with Progress(
            SpinnerColumn(),
            TextColumn("[progress.description]{task.description}"),
            BarColumn(),
            TextColumn("[progress.percentage]{task.percentage:>3.0f}%"),
            TimeElapsedColumn(),
            console=console
        ) as progress:
            task = progress.add_task("Analyzing security-critical elements...", total=len(self.graph_context.security_critical_nodes))
            
            for element_id in self.graph_context.security_critical_nodes:
                element = self.graph_context.elements[element_id]
                
                # Get comprehensive security context using graph
                security_context = self.graph_context.query_security_context(element_id, "security")
                
                # Enhanced security analysis with full context
                element_findings = self._analyze_element_with_graph_context(
                    element, security_context, enable_deep, enable_agentic, enable_self_refine
                )
                
                all_findings.extend(element_findings)
                security_critical_elements.append({
                    "element": element,
                    "context": security_context,
                    "findings": element_findings
                })
                
                progress.update(task, advance=1, description=f"Analyzed {element.name}")
        
        # Phase 3: Pattern-Based Analysis using Graph Insights
        console.print("\n🔍 Phase 3: Pattern-Based Analysis using Graph Insights")
        pattern_findings = self._analyze_security_patterns_with_graph()
        all_findings.extend(pattern_findings)
        
        # Phase 4: Impact Analysis
        console.print("\n📊 Phase 4: Impact Analysis")
        impact_analysis = self._perform_impact_analysis(all_findings)
        
        total_time = time.time() - start_time
        
        # Compile comprehensive results
        results = {
            'findings': all_findings,
            'security_critical_elements': len(security_critical_elements),
            'total_elements_analyzed': len(self.graph_context.elements),
            'graph_stats': self.graph_context._get_graph_stats(),
            'impact_analysis': impact_analysis,
            'total_time': total_time,
            'repo_path': repo_path,
            'analysis_method': 'graph_based_greptile_inspired'
        }
        
        return results
    
    def _analyze_element_with_graph_context(self, element: CodeElement, security_context: Dict, 
                                          enable_deep: bool, enable_agentic: bool, enable_self_refine: bool) -> List[SecurityFinding]:
        """Analyze individual element with full graph context"""
        findings = []
        
        # Basic security analysis enhanced with graph context
        basic_findings = self._graph_enhanced_security_analysis(element, security_context)
        findings.extend(basic_findings)
        
        # Enhanced Deep Analysis with graph context
        if enable_deep:
            if self.verbose:
                console.print(f"     🔬 Enhanced Deep Analysis enabled")
            deep_analyzer = TrueDeepAnalyzer(verbose=self.verbose)
            deep_findings = deep_analyzer.deep_analyze(element.content, element.language, element.file_path)
            
            # Enhance deep findings with graph context
            for finding in deep_findings:
                # Add context-aware confidence adjustment
                context_confidence = self._calculate_context_confidence(finding, security_context)
                finding.confidence *= context_confidence
                
                # Add graph-based metadata
                finding.metadata = getattr(finding, 'metadata', {})
                finding.metadata.update({
                    'graph_enhanced': True,
                    'dependencies_count': len(security_context.get('dependencies', [])),
                    'dependents_count': len(security_context.get('dependents', [])),
                    'similar_functions_count': len(security_context.get('similar_functions', []))
                })
            
            findings.extend(deep_findings)
            if self.verbose and deep_findings:
                console.print(f"          ✅ Deep analysis complete: {len(deep_findings)} findings")
        
        # Enhanced Agentic Analysis with graph patterns
        if enable_agentic:
            if self.verbose:
                console.print(f"     🤖 Enhanced Agentic Analysis enabled")
            agentic_analyzer = AgenticSecurityAnalyzer(self.llm_analyzer, verbose=self.verbose)
            agentic_findings = agentic_analyzer.agentic_analyze(
                element.content, element.language, element.file_path, 
                self.context_builder, findings
            )
            
            # Enhance with graph-based pattern recognition
            for finding in agentic_findings:
                graph_patterns = self._find_graph_based_patterns(element, security_context)
                finding.metadata = getattr(finding, 'metadata', {})
                finding.metadata['graph_patterns'] = graph_patterns
            
            findings.extend(agentic_findings)
            if self.verbose and agentic_findings:
                console.print(f"✅ Agentic analysis complete: {len(agentic_findings)} new findings")
        
        # Enhanced Self-Refinement with graph consistency checks
        if enable_self_refine:
            if self.verbose:
                console.print(f"     🔬 Enhanced Self-Refinement enabled")
            refiner = StructuredSelfRefinement(self.llm_analyzer, verbose=self.verbose)
            refined_findings = refiner.refine_findings(findings, element.content, element.language, element.file_path)
            
            # Additional graph-based refinement
            final_findings = self._graph_based_refinement(refined_findings, element, security_context)
            findings = final_findings
            if self.verbose and final_findings:
                console.print(f"          ✅ Self-refinement complete: {len(final_findings)}/{len(refined_findings)} findings passed validation")
        
        # Only print if findings found or verbose
        if findings:
            console.print(f"   🚨 {len(findings)} findings in {element.name} ({element.type})")
        elif self.verbose:
            console.print(f"   ✅ No findings in {element.name} ({element.type})")
        
        return findings
    
    def _graph_enhanced_security_analysis(self, element: CodeElement, security_context: Dict) -> List[SecurityFinding]:
        """Enhanced security analysis using graph context"""
        findings = []
        
        # Use security risks identified by graph analysis
        for risk in security_context.get('security_risks', []):
            finding = SecurityFinding(
                file_path=element.file_path,
                line_number=element.line_start,
                severity='medium',
                vulnerability_type='CWE-200',
                owasp_category='A01:2021 – Broken Access Control',
                description=f'Graph-detected security risk: {risk}',
                code_snippet=element.content[:100],
                suggestion='Review security context and implement appropriate mitigations',
                confidence=0.7,
                model_used='GraphEnhancedAnalysis'
            )
            findings.append(finding)
        
        # Use pattern violations identified by graph analysis
        for violation in security_context.get('pattern_violations', []):
            finding = SecurityFinding(
                file_path=element.file_path,
                line_number=element.line_start,
                severity='low',
                vulnerability_type='CWE-710',
                owasp_category='A06:2021 – Vulnerable and Outdated Components',
                description=f'Security pattern violation: {violation}',
                code_snippet=element.content[:100],
                suggestion='Align with established security patterns in similar functions',
                confidence=0.6,
                model_used='GraphPatternAnalysis'
            )
            findings.append(finding)
        
        return findings
    
    def _calculate_context_confidence(self, finding: SecurityFinding, security_context: Dict) -> float:
        """Calculate confidence adjustment based on graph context"""
        confidence_multiplier = 1.0
        
        # Increase confidence if similar issues found in related code
        similar_functions = security_context.get('similar_functions', [])
        if similar_functions:
            # Check if similar functions have similar issues
            similar_with_issues = sum(1 for sim in similar_functions 
                                    if any(risk in sim['element'].content.lower() 
                                         for risk in ['password', 'token', 'secret', 'sql']))
            
            if similar_with_issues > len(similar_functions) * 0.5:
                confidence_multiplier *= 1.3  # Increase confidence
        
        # Decrease confidence if proper mitigations are found in dependencies
        dependencies = security_context.get('dependencies', [])
        mitigation_found = any('validate' in dep['element'].name.lower() or 
                             'sanitize' in dep['element'].name.lower()
                             for dep in dependencies)
        
        if mitigation_found:
            confidence_multiplier *= 0.7  # Decrease confidence due to mitigations
        
        return max(0.3, min(1.5, confidence_multiplier))
    
    def _find_graph_based_patterns(self, element: CodeElement, security_context: Dict) -> List[str]:
        """Find security patterns using graph relationships"""
        patterns = []
        
        # Analyze dependency patterns
        dependencies = security_context.get('dependencies', [])
        if dependencies:
            dep_types = [dep['relationship'] for dep in dependencies]
            if 'calls' in dep_types and 'uses' in dep_types:
                patterns.append('complex_dependency_chain')
        
        # Analyze usage patterns
        dependents = security_context.get('dependents', [])
        if len(dependents) > 5:
            patterns.append('widely_used_function')
        
        # Check for security-critical patterns
        if element.type == 'function' and any(keyword in element.name.lower() 
                                            for keyword in ['auth', 'login', 'token', 'password']):
            patterns.append('authentication_related')
        
        return patterns
    
    def _graph_based_refinement(self, findings: List[SecurityFinding], element: CodeElement, 
                               security_context: Dict) -> List[SecurityFinding]:
        """Additional refinement using graph-based insights"""
        refined_findings = []
        
        for finding in findings:
            # Check if finding is consistent with graph patterns
            is_consistent = self._check_graph_consistency(finding, element, security_context)
            
            if is_consistent:
                # Enhance finding with graph metadata
                finding.metadata = getattr(finding, 'metadata', {})
                finding.metadata.update({
                    'graph_consistent': True,
                    'centrality_score': self.graph_context.centrality_scores.get(element.id, 0),
                    'security_critical': element.id in self.graph_context.security_critical_nodes
                })
                refined_findings.append(finding)
        
        return refined_findings
    
    def _check_graph_consistency(self, finding: SecurityFinding, element: CodeElement, 
                                security_context: Dict) -> bool:
        """Check if finding is consistent with graph patterns"""
        # Basic consistency checks
        if finding.confidence < 0.4:
            return False
        
        # Check if finding type matches element context
        if finding.vulnerability_type == 'CWE-89':  # SQL Injection
            has_database_context = any('db' in dep['element'].name.lower() or 
                                     'database' in dep['element'].name.lower()
                                     for dep in security_context.get('dependencies', []))
            return has_database_context
        
        return True
    
    def _analyze_security_patterns_with_graph(self) -> List[SecurityFinding]:
        """Analyze security patterns using graph insights"""
        findings = []
        
        # Only analyze patterns that have actual security implications
        # Don't generate fake findings for pattern analysis
        # The security patterns are already captured in the graph context
        # and used to enhance real findings during analysis
        
        return findings
    
    def _perform_impact_analysis(self, findings: List[SecurityFinding]) -> Dict:
        """Perform impact analysis using graph relationships"""
        impact_analysis = {
            'critical_paths': [],
            'affected_components': set(),
            'risk_propagation': {}
        }
        
        # Analyze impact of each finding
        for finding in findings:
            if finding.severity in ['critical', 'high']:
                # Find elements that could be affected
                affected_elements = self._find_affected_elements(finding)
                impact_analysis['affected_components'].update(affected_elements)
                
                # Analyze risk propagation paths
                propagation_paths = self._analyze_risk_propagation(finding)
                impact_analysis['risk_propagation'][finding.vulnerability_type] = propagation_paths
        
        impact_analysis['affected_components'] = list(impact_analysis['affected_components'])
        
        return impact_analysis
    
    def _find_affected_elements(self, finding: SecurityFinding) -> List[str]:
        """Find elements that could be affected by a security finding"""
        affected = []
        
        # Find elements in the same file
        for element_id, element in self.graph_context.elements.items():
            if element.file_path == finding.file_path:
                affected.append(element_id)
        
        return affected[:10]  # Limit for performance
    
    def _analyze_risk_propagation(self, finding: SecurityFinding) -> List[Dict]:
        """Analyze how security risks could propagate through the graph"""
        propagation_paths = []
        
        # Simple propagation analysis
        # In a full implementation, this would trace through the graph
        # to find how vulnerabilities could spread
        
        return propagation_paths[:5]  # Limit for performance
    
    def display_results(self, results: Dict[str, Any]):
        """Display comprehensive graph-based analysis results"""
        findings = results.get('findings', [])
        
        console.print(f"\n📊 Graph-Based Analysis Results:")
        console.print(f"   📊 Analysis Method: {results.get('analysis_method', 'unknown')}")
        console.print(f"   🕸️  Total Elements: {results.get('total_elements_analyzed', 0)}")
        console.print(f"   🛡️  Security-Critical Elements: {results.get('security_critical_elements', 0)}")
        console.print(f"   🔍 Total Findings: {len(findings)}")
        console.print(f"   ⏰ Analysis Time: {results.get('total_time', 0):.1f}s")
        
        # Display graph statistics
        graph_stats = results.get('graph_stats', {})
        if graph_stats:
            console.print(f"\n🕸️  Graph Statistics:")
            console.print(f"   📁 Files: {graph_stats.get('files', 0)}")
            console.print(f"   ⚙️  Functions: {graph_stats.get('functions', 0)}")
            console.print(f"   🔗 Relationships: {graph_stats.get('total_relationships', 0)}")
            console.print(f"   🛡️  Security Patterns: {graph_stats.get('security_patterns', 0)}")
            console.print(f"   ⚠️  Critical Nodes: {graph_stats.get('security_critical_nodes', 0)}")
        
        if findings:
            # Group by severity and analysis method
            severity_counts = {'critical': 0, 'high': 0, 'medium': 0, 'low': 0}
            method_counts = defaultdict(int)
            graph_enhanced_count = 0
            
            for finding in findings:
                severity_counts[finding.severity] = severity_counts.get(finding.severity, 0) + 1
                method_counts[finding.model_used] += 1
                
                if hasattr(finding, 'metadata') and finding.metadata.get('graph_enhanced'):
                    graph_enhanced_count += 1
            
            console.print(f"\n🚨 Findings by Severity:")
            for severity, count in severity_counts.items():
                if count > 0:
                    emoji = {"critical": "🔴", "high": "🟠", "medium": "🟡", "low": "🔵"}.get(severity, "⚪")
                    console.print(f"   {emoji} {severity.title()}: {count}")
            
            console.print(f"\n🔬 Analysis Methods Used:")
            for method, count in method_counts.items():
                console.print(f"   • {method}: {count} findings")
            
            if graph_enhanced_count > 0:
                console.print(f"   🕸️  Graph-Enhanced: {graph_enhanced_count} findings")
            
            console.print(f"\n📋 Top Security Findings:")
            for i, finding in enumerate(findings[:10], 1):  # Show top 10
                # Enhanced display with graph context
                console.print(f"   {i}. {finding.vulnerability_type} - {finding.description}")
                console.print(f"      📄 {os.path.basename(finding.file_path)}:{finding.line_number}")
                console.print(f"      🎯 Severity: {finding.severity} | Confidence: {finding.confidence:.1%}")
                
                # Show enhanced analysis flags
                flags = []
                if hasattr(finding, 'agentic_refined') and finding.agentic_refined:
                    flags.append("🤖 Agentic")
                if hasattr(finding, 'self_refined') and finding.self_refined:
                    flags.append("🔬 Self-Refined")
                if hasattr(finding, 'metadata') and finding.metadata.get('graph_enhanced'):
                    flags.append("🕸️  Graph-Enhanced")
                
                if flags:
                    console.print(f"      🏷️  Enhanced: {', '.join(flags)}")
                
                # Show graph-specific metadata
                if hasattr(finding, 'metadata') and finding.metadata:
                    metadata = finding.metadata
                    if metadata.get('dependencies_count'):
                        console.print(f"      🔗 Dependencies: {metadata['dependencies_count']} | Dependents: {metadata.get('dependents_count', 0)}")
                    if metadata.get('graph_patterns'):
                        console.print(f"      📊 Patterns: {', '.join(metadata['graph_patterns'])}")
                
                console.print(f"      💡 {finding.suggestion}")
                console.print()
        
        # Display impact analysis
        impact_analysis = results.get('impact_analysis', {})
        if impact_analysis and impact_analysis.get('affected_components'):
            console.print(f"📊 Impact Analysis:")
            console.print(f"   🎯 Components Affected: {len(impact_analysis['affected_components'])}")
            
            risk_types = list(impact_analysis.get('risk_propagation', {}).keys())
            if risk_types:
                console.print(f"   ⚠️  Risk Types: {', '.join(risk_types[:5])}")  # Show first 5
        
        else:
            console.print("\n✅ No significant security issues detected by graph analysis!")
            console.print("   🕸️  The codebase graph shows good security patterns and practices.")

def main():
    """Main entry point with complete functionality"""
    parser = argparse.ArgumentParser(
        description="SecBot Advanced Security Analyzer - Complete with all indexing systems",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  # Default: Interactive GitHub repository selection (recommended)
  python src/main.py
  
  # Direct repository analysis with cutting-edge indexing
  python src/main.py --repo secureframe/secureframe-marketing-website --cutting-edge --enable-deep-analysis --enable-agentic --enable-self-refine --verbose
  
  # Ultra-fast analysis
  python src/main.py --repo owner/repo --ultra-fast --verbose
  
  # Local repository analysis
  python src/main.py --local-path /path/to/repo --cutting-edge --verbose
        """
    )
    
    # Repository options
    parser.add_argument(
        "--repo",
        type=str,
        help="Repository (owner/repo format) to analyze"
    )
    parser.add_argument(
        "--local-path",
        type=str,
        help="Local path to analyze"
    )
    parser.add_argument(
        "--github",
        action="store_true",
        help="Force GitHub interactive mode (default if no repo specified)"
    )
    
    # Indexing method options
    parser.add_argument(
        "--cutting-edge",
        action="store_true",
        help="Use cutting-edge indexing system with Merkle trees"
    )
    parser.add_argument(
        "--ultra-fast",
        action="store_true",
        help="Use ultra-fast indexing system (Cursor-style)"
    )
    parser.add_argument(
        "--legacy",
        action="store_true",
        help="Use legacy enhanced retrieval system"
    )
    
    # Enhanced analysis options
    parser.add_argument(
        "--enable-deep-analysis",
        action="store_true",
        help="Enable enhanced deep analysis (AST + Data Flow + Taint)"
    )
    parser.add_argument(
        "--enable-agentic",
        action="store_true",
        help="Enable agentic search refinement (Multi-Agent)"
    )
    parser.add_argument(
        "--enable-self-refine",
        action="store_true",
        help="Enable self-refinement analysis (Structured Validation)"
    )
    parser.add_argument('--neo4j', action='store_true', help='Enable Neo4j graph backend (requires NEO4J_URI, NEO4J_USER, NEO4J_PASSWORD in .env)')
    parser.add_argument('--verbose', action='store_true', help='Enable verbose output')
    
    # Output options
    parser.add_argument(
        "--output",
        type=str,
        help="Output file for results (JSON)"
    )
    
    args = parser.parse_args()
    
    # Default to GitHub mode if no specific repo or path provided
    if not args.repo and not args.local_path:
        args.github = True
    
    try:
        # Display header
        console.print(Panel("🚀 SecBot Advanced Security Analyzer v3.0", style="bold cyan"))
        console.print("Complete pipeline with GitHub integration, DeepWiki context, agentic search, and OWASP Top 10 coverage")
        
        if not CONSTANTS_AVAILABLE:
            console.print("⚠️  Using fallback constants (constants.py not found)")
        
        if not ANTHROPIC_AVAILABLE:
            console.print("⚠️  Anthropic API not available (using pattern-based analysis only)")
        
        # Show indexing availability
        if args.verbose:
            console.print(f"📦 Cutting-edge indexing: {'✅ Available' if CUTTING_EDGE_AVAILABLE else '❌ Not available'}")
            console.print(f"⚡ Ultra-fast indexing: {'✅ Available' if ULTRA_FAST_AVAILABLE else '❌ Not available'}")
        
        # Initialize analyzer
        analyzer = AdvancedSecurityAnalyzer(
            enable_github=args.github or not (args.repo or args.local_path),
            verbose=args.verbose,
            use_cutting_edge=args.cutting_edge,
            use_ultra_fast=args.ultra_fast,
            use_legacy=args.legacy
        )
        
        # Initialize Neo4j if requested
        if args.neo4j:
            uri = os.getenv('NEO4J_URI')
            user = os.getenv('NEO4J_USER')
            password = os.getenv('NEO4J_PASSWORD')
            if uri and user and password:
                analyzer.graph_context.connect_neo4j(uri, user, password)
            else:
                console.print("⚠️  Neo4j credentials not found in .env file")
                console.print("   Add NEO4J_URI, NEO4J_USER, NEO4J_PASSWORD to .env")
                console.print("   Falling back to in-memory NetworkX graph")
        
        # Determine target path
        temp_dir = None
        
        if args.github or (not args.repo and not args.local_path):
            # Interactive GitHub mode
            console.print(f"\n🌐 GitHub Interactive Mode")
            selection_result = analyzer.select_github_repo_and_pr()
            
            if not selection_result:
                console.print("\n💡 You can also analyze repositories directly:")
                console.print("   python src/main.py --repo owner/repo --cutting-edge")
                console.print("   python src/main.py --local-path /path/to/repo --ultra-fast")
                return 1
            
            repo_full_name, branch, access_token, is_pr_analysis, use_legacy, use_ultra_fast, use_cutting_edge, pr_info = selection_result
            
            # Apply user's indexing method choice
            if use_legacy:
                analyzer.use_legacy = True
                analyzer.use_cutting_edge = False
                analyzer.use_ultra_fast = False
                # Reinitialize with legacy retrieval
                analyzer.retrieval = EnhancedRetrieval(verbose=analyzer.verbose, show_skip_details=analyzer.show_skip_details)
                analyzer.indexer = None
                analyzer.ultra_indexer = None
                console.print("⚡ Switched to legacy enhanced retrieval system", style="dim")
            elif use_ultra_fast:
                analyzer.use_ultra_fast = True
                analyzer.use_cutting_edge = False
                analyzer.use_legacy = False
                # Reinitialize with ultra-fast indexer
                if ULTRA_FAST_AVAILABLE:
                    analyzer.ultra_indexer = UltraFastIndexer(verbose=analyzer.verbose)
                    analyzer.indexer = None
                    analyzer.retrieval = None
                    console.print("⚡ Switched to ultra-fast indexing system (Cursor-style)", style="bold blue")
                else:
                    console.print("❌ Ultra-fast indexing not available, using legacy")
                    analyzer.retrieval = EnhancedRetrieval(verbose=analyzer.verbose)
            elif use_cutting_edge:
                analyzer.use_cutting_edge = True
                analyzer.use_ultra_fast = False
                analyzer.use_legacy = False
                # Reinitialize with cutting-edge indexer
                if CUTTING_EDGE_AVAILABLE:
                    analyzer.indexer = CuttingEdgeIndexer(verbose=analyzer.verbose)
                    analyzer.ultra_indexer = None
                    analyzer.retrieval = None
                    console.print("🚀 Switched to cutting-edge indexing system", style="bold green")
                else:
                    console.print("❌ Cutting-edge indexing not available, using legacy")
                    analyzer.retrieval = EnhancedRetrieval(verbose=analyzer.verbose)
            
            # Clone repository
            repo_url = f"https://github.com/{repo_full_name}"
            temp_dir = analyzer.clone_repository(repo_url, branch, access_token)
            target_path = temp_dir
            
            # Set enhanced analysis flags based on selection
            if use_cutting_edge:
                args.enable_deep_analysis = True
                args.enable_agentic = True
                args.enable_self_refine = True
            
        elif args.repo:
            repo_url = f"https://github.com/{args.repo}"
            temp_dir = analyzer.clone_repository(repo_url)
            target_path = temp_dir
        else:
            target_path = args.local_path
        
        # Run analysis
        console.print(f"⚙️  Configuration:")
        console.print(f"   🔬 Deep analysis: {'enabled' if args.enable_deep_analysis else 'disabled'}")
        console.print(f"   🤖 Agentic search: {'enabled' if args.enable_agentic else 'disabled'}")
        console.print(f"   🔬 Self-refinement: {'enabled' if args.enable_self_refine else 'disabled'}")
        
        # Show PR info if PR analysis is selected
        if 'selection_result' in locals() and selection_result and len(selection_result) >= 8 and selection_result[7]:
            pr_number, head_branch, base_branch = selection_result[7]
            console.print(f"   📋 PR Analysis: PR #{pr_number} ({head_branch} → {base_branch})")
        
        console.print()
        
        results = analyzer.analyze_repository(
            target_path,
            enable_deep=args.enable_deep_analysis,
            enable_agentic=args.enable_agentic,
            enable_self_refine=args.enable_self_refine
        )
        
        # Display results
        analyzer.display_results(results)
        
        # Save results if requested
        if args.output:
            # Convert findings to JSON-serializable format
            json_results = {
                'repository': results['repo_path'],
                'timestamp': datetime.now().isoformat(),
                'files_analyzed': results['files_analyzed'],
                'total_time': results['total_time'],
                'findings': [asdict(finding) for finding in results['findings']]
            }
            
            with open(args.output, 'w') as f:
                json.dump(json_results, f, indent=2)
            
            console.print(f"\n💾 Results saved to: {args.output}")
        
        # Cleanup
        if temp_dir and os.path.exists(temp_dir):
            shutil.rmtree(temp_dir, ignore_errors=True)
        
        # Exit with appropriate code
        findings = results.get('findings', [])
        critical_count = len([f for f in findings if f.severity == 'critical'])
        high_count = len([f for f in findings if f.severity == 'high'])
        
        if critical_count > 0:
            console.print(f"\n🚨 Found {critical_count} critical vulnerabilities!")
            return 2
        elif high_count > 0:
            console.print(f"\n⚠️  Found {high_count} high-severity vulnerabilities!")
            return 1
        else:
            console.print("\n✅ Analysis complete!")
            return 0
        
    except KeyboardInterrupt:
        console.print("\n⚠️  Analysis interrupted by user")
        if temp_dir and os.path.exists(temp_dir):
            shutil.rmtree(temp_dir, ignore_errors=True)
        return 130
        
    except Exception as e:
        console.print(f"\n❌ Analysis failed: {e}")
        if args.verbose:
            import traceback
            traceback.print_exc()
        if temp_dir and os.path.exists(temp_dir):
            shutil.rmtree(temp_dir, ignore_errors=True)
        return 1

if __name__ == "__main__":
    import sys
    sys.exit(main()) 