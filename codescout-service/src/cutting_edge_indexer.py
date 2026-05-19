#!/usr/bin/env python3
"""
Cutting-Edge Codebase Indexer - State-of-the-art implementation
Implements all 7 optimizations: Merkle trees, AST chunking, deduplication, 
GPU batching, LanceDB, hybrid search, and persistent caching
"""

import os
import sys
import json
import time
import hashlib
import tempfile
import threading
import asyncio
from pathlib import Path
from typing import Dict, List, Any, Optional, Set, Tuple
from dataclasses import dataclass, asdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from collections import defaultdict, deque
import pickle
import sqlite3
import re
import base64
import hmac
import jwt
import datetime
import requests
import git
from urllib.parse import urlparse
import tiktoken
import numpy as np
from rich.console import Console
from rich.table import Table
from rich.progress import Progress, SpinnerColumn, TextColumn, BarColumn, TimeElapsedColumn
from rich.panel import Panel
from rich.text import Text
from rich.syntax import Syntax
from rich.prompt import Prompt, Confirm
from rich.align import Align
from rich.columns import Columns
from rich.live import Live
from rich.layout import Layout
from rich import box
import warnings

# New imports for cutting-edge indexing
try:
    import tree_sitter
    import tree_sitter_languages
    TREE_SITTER_AVAILABLE = True
except ImportError:
    TREE_SITTER_AVAILABLE = False
    warnings.warn("tree-sitter not available, falling back to regex chunking")

try:
    import datasketch
    DEDUP_AVAILABLE = True
except ImportError:
    DEDUP_AVAILABLE = False
    warnings.warn("datasketch not available, skipping deduplication")

try:
    import lancedb
    LANCEDB_AVAILABLE = True
except ImportError:
    LANCEDB_AVAILABLE = False
    warnings.warn("lanceddb not available, falling back to in-memory storage")

try:
    from sentence_transformers import SentenceTransformer
    from rank_bm25 import BM25Okapi
    EMBEDDING_AVAILABLE = True
except ImportError:
    EMBEDDING_AVAILABLE = False
    warnings.warn("sentence-transformers/rank-bm25 not available")

console = Console()

@dataclass
class CodeChunk:
    """Enhanced code chunk with AST metadata"""
    content: str
    file_path: str
    start_line: int
    end_line: int
    language: str
    chunk_type: str  # 'function', 'class', 'file', 'block'
    function_name: Optional[str] = None
    class_name: Optional[str] = None
    cwe_tags: List[str] = None
    owasp_tags: List[str] = None
    token_count: int = 0
    ast_node_type: Optional[str] = None
    chunk_hash: Optional[str] = None
    minhash_signature: Optional[bytes] = None

@dataclass
class RetrievalResult:
    """Enhanced retrieval result with hybrid scoring"""
    chunk: CodeChunk
    bm25_score: float
    dense_score: float
    hybrid_score: float
    rank: int
    retrieval_time: float

@dataclass
class MerkleNode:
    """Merkle tree node for efficient change detection"""
    hash_value: str
    file_path: Optional[str] = None
    children: List['MerkleNode'] = None
    is_leaf: bool = False
    last_modified: float = 0.0

class MerkleTreeIndexer:
    """Merkle tree-based incremental indexing"""
    
    def __init__(self, cache_dir: str = "outputs/cache/secbot_index_cache"):
        self.cache_dir = Path(cache_dir)
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        self.metadata_file = self.cache_dir / "merkle_metadata.json"
        self.console = Console()
        
    def compute_file_hash(self, file_path: str) -> str:
        """Compute SHA-256 hash of file content"""
        try:
            with open(file_path, 'rb') as f:
                return hashlib.sha256(f.read()).hexdigest()
        except Exception:
            return ""
    
    def build_merkle_tree(self, repo_path: str) -> MerkleNode:
        """Build Merkle tree from repository files"""
        repo_path = Path(repo_path)
        files = []
        
        # Collect all code files
        for file_path in repo_path.rglob("*"):
            if file_path.is_file() and self._is_code_file(file_path):
                file_hash = self.compute_file_hash(str(file_path))
                if file_hash:
                    files.append((str(file_path), file_hash, file_path.stat().st_mtime))
        
        # Build tree bottom-up
        leaves = [
            MerkleNode(
                hash_value=file_hash,
                file_path=file_path,
                is_leaf=True,
                last_modified=mtime
            )
            for file_path, file_hash, mtime in files
        ]
        
        return self._build_tree_from_leaves(leaves)
    
    def _build_tree_from_leaves(self, leaves: List[MerkleNode]) -> MerkleNode:
        """Build Merkle tree from leaf nodes"""
        if len(leaves) == 1:
            return leaves[0]
        
        # Group leaves into pairs
        nodes = []
        for i in range(0, len(leaves), 2):
            if i + 1 < len(leaves):
                # Create parent node from two children
                combined_hash = hashlib.sha256(
                    (leaves[i].hash_value + leaves[i + 1].hash_value).encode()
                ).hexdigest()
                parent = MerkleNode(
                    hash_value=combined_hash,
                    children=[leaves[i], leaves[i + 1]]
                )
                nodes.append(parent)
            else:
                # Single leaf remains
                nodes.append(leaves[i])
        
        return self._build_tree_from_leaves(nodes)
    
    def get_changed_files(self, repo_path: str) -> List[str]:
        """Get list of files that have changed since last indexing"""
        current_tree = self.build_merkle_tree(repo_path)
        
        # Load previous tree
        if self.metadata_file.exists():
            try:
                with open(self.metadata_file, 'r') as f:
                    metadata = json.load(f)
                previous_root_hash = metadata.get('root_hash', '')
                
                if current_tree.hash_value == previous_root_hash:
                    return []  # No changes
                    
                # Find changed files by comparing leaf hashes
                return self._find_changed_leaves(current_tree, metadata.get('file_hashes', {}))
            except Exception:
                pass
        
        # First time indexing or metadata corrupted
        return self._get_all_code_files(repo_path)
    
    def _find_changed_leaves(self, tree: MerkleNode, previous_hashes: Dict[str, str]) -> List[str]:
        """Find files that have changed by comparing leaf hashes"""
        changed_files = []
        
        def traverse(node: MerkleNode):
            if node.is_leaf:
                if node.file_path and node.hash_value != previous_hashes.get(node.file_path, ''):
                    changed_files.append(node.file_path)
            elif node.children:
                for child in node.children:
                    traverse(child)
        
        traverse(tree)
        return changed_files
    
    def _get_all_code_files(self, repo_path: str) -> List[str]:
        """Get all code files in repository"""
        files = []
        for file_path in Path(repo_path).rglob("*"):
            if file_path.is_file() and self._is_code_file(file_path):
                files.append(str(file_path))
        return files
    
    def _is_code_file(self, file_path: Path) -> bool:
        """Check if file should be indexed"""
        skip_dirs = {
            'node_modules', '.git', '.vscode', '.idea', 'build', 'dist', 'target',
            '__pycache__', '.pytest_cache', 'coverage', '.coverage', 'venv', 'env',
            'customtypes', 'types', 'schemas', 'migrations', 'fixtures', 'static',
            'assets', 'public', 'uploads', 'logs', 'cache', 'tmp', 'temp'
        }
        
        # Skip hidden and build directories
        for part in file_path.parts:
            if part.startswith('.') or part in skip_dirs:
                return False
        
        # Skip specific config files
        skip_patterns = {
            'package.json', 'package-lock.json', 'yarn.lock', 'composer.lock',
            'Pipfile.lock', 'poetry.lock', 'requirements.txt', 'Gemfile.lock',
            'index.json', 'schema.json', 'config.json', 'manifest.json',
            'tsconfig.json', 'jsconfig.json', '.eslintrc.json', 'tslint.json'
        }
        
        if file_path.name in skip_patterns:
            return False
        
        # Only index actual code files
        code_extensions = {
            '.py', '.js', '.ts', '.jsx', '.tsx', '.c', '.cpp', '.cc', '.cxx',
            '.h', '.hpp', '.java', '.php', '.rb', '.go', '.rs', '.cs',
            '.sh', '.ps1', '.sql', '.html', '.xml', '.yaml', '.yml'
        }
        
        return file_path.suffix.lower() in code_extensions
    
    def save_metadata(self, tree: MerkleNode, repo_path: str):
        """Save Merkle tree metadata for future comparisons"""
        file_hashes = {}
        
        def collect_hashes(node: MerkleNode):
            if node.is_leaf and node.file_path:
                file_hashes[node.file_path] = node.hash_value
            elif node.children:
                for child in node.children:
                    collect_hashes(child)
        
        collect_hashes(tree)
        
        metadata = {
            'root_hash': tree.hash_value,
            'file_hashes': file_hashes,
            'repo_path': repo_path,
            'last_updated': time.time()
        }
        
        with open(self.metadata_file, 'w') as f:
            json.dump(metadata, f, indent=2)

class ASTChunker:
    """AST-based semantic code chunking using tree-sitter"""
    
    def __init__(self, max_tokens: int = 2000):
        self.max_tokens = max_tokens
        self.tokenizer = tiktoken.get_encoding("cl100k_base")
        self.parsers = {}
        
        if TREE_SITTER_AVAILABLE:
            self._initialize_parsers()
    
    def _initialize_parsers(self):
        """Initialize tree-sitter parsers for supported languages"""
        try:
            # Initialize parsers for common languages
            languages = {
                'python': 'tree_sitter_python',
                'javascript': 'tree_sitter_javascript', 
                'typescript': 'tree_sitter_typescript',
                'java': 'tree_sitter_java',
                'cpp': 'tree_sitter_cpp',
                'c': 'tree_sitter_c',
                'go': 'tree_sitter_go',
                'rust': 'tree_sitter_rust',
                'php': 'tree_sitter_php',
                'ruby': 'tree_sitter_ruby'
            }
            
            for lang, parser_name in languages.items():
                try:
                    parser = tree_sitter.Parser()
                    parser.set_language(getattr(tree_sitter_languages, parser_name))
                    self.parsers[lang] = parser
                except Exception:
                    continue
                    
        except Exception as e:
            console.print(f"⚠️  Tree-sitter initialization failed: {e}", style="yellow")
    
    def chunk_file(self, file_path: str, content: str, language: str) -> List[CodeChunk]:
        """Chunk file using AST-based semantic boundaries"""
        if TREE_SITTER_AVAILABLE and language in self.parsers:
            return self._chunk_with_ast(file_path, content, language)
        else:
            return self._chunk_with_regex(file_path, content, language)
    
    def _chunk_with_ast(self, file_path: str, content: str, language: str) -> List[CodeChunk]:
        """Chunk using tree-sitter AST"""
        parser = self.parsers[language]
        tree = parser.parse(content.encode())
        root_node = tree.root_node
        
        chunks = []
        
        # Define chunkable node types for each language
        chunkable_types = {
            'python': ['function_definition', 'class_definition', 'module'],
            'javascript': ['function_declaration', 'function_expression', 'class_declaration', 'method_definition'],
            'typescript': ['function_declaration', 'function_expression', 'class_declaration', 'method_definition'],
            'java': ['method_declaration', 'class_declaration', 'constructor_declaration'],
            'cpp': ['function_definition', 'class_declaration', 'method_declaration'],
            'c': ['function_definition', 'struct_declaration'],
            'go': ['function_declaration', 'type_declaration', 'method_declaration'],
            'rust': ['function_item', 'impl_item', 'struct_item'],
            'php': ['function_declaration', 'class_declaration', 'method_declaration'],
            'ruby': ['method', 'class', 'module']
        }
        
        target_types = chunkable_types.get(language, [])
        
        def extract_chunks(node, parent_name=""):
            if node.type in target_types:
                # Extract function/class content
                start_line = node.start_point[0] + 1
                end_line = node.end_point[0] + 1
                chunk_content = content[node.start_byte:node.end_byte]
                
                # Get function/class name
                name = ""
                for child in node.children:
                    if child.type in ['identifier', 'name']:
                        name = child.text.decode('utf-8')
                        break
                
                # Check token count
                token_count = len(self.tokenizer.encode(chunk_content))
                if token_count <= self.max_tokens:
                    chunk = CodeChunk(
                        content=chunk_content,
                        file_path=file_path,
                        start_line=start_line,
                        end_line=end_line,
                        language=language,
                        chunk_type=node.type,
                        function_name=name if 'function' in node.type else None,
                        class_name=name if 'class' in node.type else None,
                        token_count=token_count,
                        ast_node_type=node.type
                    )
                    chunks.append(chunk)
                else:
                    # Split large chunks recursively
                    for child in node.children:
                        extract_chunks(child, name)
            else:
                # Recursively process children
                for child in node.children:
                    extract_chunks(child, parent_name)
        
        extract_chunks(root_node)
        
        # If no chunks found, create file-level chunk
        if not chunks:
            token_count = len(self.tokenizer.encode(content))
            if token_count <= self.max_tokens:
                chunks.append(CodeChunk(
                    content=content,
                    file_path=file_path,
                    start_line=1,
                    end_line=len(content.split('\n')),
                    language=language,
                    chunk_type='file',
                    token_count=token_count
                ))
        
        return chunks
    
    def _chunk_with_regex(self, file_path: str, content: str, language: str) -> List[CodeChunk]:
        """Fallback to regex-based chunking"""
        lines = content.split('\n')
        chunks = []
        current_chunk = []
        current_start = 1
        
        for i, line in enumerate(lines, 1):
            current_chunk.append(line)
            chunk_content = '\n'.join(current_chunk)
            token_count = len(self.tokenizer.encode(chunk_content))
            
            if token_count > self.max_tokens:
                # Remove last line and create chunk
                if current_chunk:
                    current_chunk.pop()
                    chunk_content = '\n'.join(current_chunk)
                    if chunk_content.strip():
                        chunks.append(CodeChunk(
                            content=chunk_content,
                            file_path=file_path,
                            start_line=current_start,
                            end_line=i - 1,
                            language=language,
                            chunk_type='block',
                            token_count=len(self.tokenizer.encode(chunk_content))
                        ))
                
                # Start new chunk
                current_chunk = [line]
                current_start = i
        
        # Add final chunk
        if current_chunk:
            chunk_content = '\n'.join(current_chunk)
            if chunk_content.strip():
                chunks.append(CodeChunk(
                    content=chunk_content,
                    file_path=file_path,
                    start_line=current_start,
                    end_line=len(lines),
                    language=language,
                    chunk_type='block',
                    token_count=len(self.tokenizer.encode(chunk_content))
                ))
        
        return chunks

class Deduplicator:
    """MinHash-based code deduplication"""
    
    def __init__(self, num_permutations: int = 128):
        self.num_permutations = num_permutations
        if DEDUP_AVAILABLE:
            self.lsh = datasketch.MinHashLSH(threshold=0.8, num_perm=num_permutations)
        else:
            self.lsh = None
        self.chunk_hashes = {}
        
    def normalize_code(self, code: str) -> str:
        """Normalize code for deduplication (remove comments, normalize whitespace)"""
        # Remove comments
        lines = code.split('\n')
        normalized_lines = []
        
        for line in lines:
            # Remove single-line comments
            if '#' in line:
                line = line.split('#')[0]
            if '//' in line:
                line = line.split('//')[0]
            if '/*' in line and '*/' in line:
                line = line.split('/*')[0] + line.split('*/')[-1]
            
            # Normalize whitespace
            line = ' '.join(line.split())
            if line.strip():
                normalized_lines.append(line)
        
        return '\n'.join(normalized_lines)
    
    def compute_minhash(self, code: str):
        """Compute MinHash signature for code"""
        if not DEDUP_AVAILABLE:
            return None
            
        normalized = self.normalize_code(code)
        tokens = normalized.split()
        
        minhash = datasketch.MinHash(num_perm=self.num_permutations)
        for token in tokens:
            minhash.update(token.encode('utf-8'))
        
        return minhash
    
    def is_duplicate(self, chunk: CodeChunk) -> bool:
        """Check if chunk is a duplicate"""
        if not DEDUP_AVAILABLE:
            return False
        
        minhash = self.compute_minhash(chunk.content)
        if minhash is None:
            return False
        
        # Check for duplicates
        if self.lsh is None:
            return False
            
        duplicates = self.lsh.query(minhash)
        if duplicates:
            return True
        
        # Add to LSH
        chunk_hash = hashlib.sha256(chunk.content.encode()).hexdigest()
        self.lsh.insert(chunk_hash, minhash)
        self.chunk_hashes[chunk_hash] = chunk
        
        return False

class GPUEmbedder:
    """GPU-batched embedding generation"""
    
    def __init__(self, model_name: str = "microsoft/codebert-base", batch_size: int = 32):
        self.model_name = model_name
        self.batch_size = batch_size
        self.model = None
        self.tokenizer = None
        self.device = "cuda" if self._has_gpu() else "cpu"
        
        if EMBEDDING_AVAILABLE:
            self._load_model()
    
    def _has_gpu(self) -> bool:
        """Check if GPU is available"""
        try:
            import torch
            return torch.cuda.is_available()
        except ImportError:
            return False
    
    def _load_model(self):
        """Load embedding model"""
        try:
            self.model = SentenceTransformer(self.model_name, device=self.device)
            console.print(f"✅ Loaded embedding model: {self.model_name} on {self.device}", style="green")
        except Exception as e:
            console.print(f"❌ Failed to load embedding model: {e}", style="red")
            self.model = None
    
    def embed_chunks(self, chunks: List[CodeChunk]) -> List[np.ndarray]:
        """Generate embeddings for chunks in batches"""
        if not self.model:
            return [np.zeros(768) for _ in chunks]  # Fallback
        
        texts = [chunk.content for chunk in chunks]
        embeddings = []
        
        # Process in batches
        for i in range(0, len(texts), self.batch_size):
            batch_texts = texts[i:i + self.batch_size]
            try:
                batch_embeddings = self.model.encode(batch_texts, convert_to_numpy=True)
                embeddings.extend(batch_embeddings)
            except Exception as e:
                console.print(f"⚠️  Embedding batch failed: {e}", style="yellow")
                # Fallback to zeros
                embeddings.extend([np.zeros(768) for _ in batch_texts])
        
        return embeddings

class LanceDBIndex:
    """LanceDB-based vector storage with HNSW indexing"""
    
    def __init__(self, db_path: str = "secbot_lancedb"):
        self.db_path = Path(db_path)
        self.db_path.mkdir(exist_ok=True)
        self.db = None
        self.table = None
        
        if LANCEDB_AVAILABLE:
            self._initialize_db()
    
    def _initialize_db(self):
        """Initialize LanceDB connection"""
        try:
            if not LANCEDB_AVAILABLE:
                console.print("❌ LanceDB package not available", style="red")
                self.db = None
                return
                
            self.db = lancedb.connect(str(self.db_path))
            console.print(f"✅ Connected to LanceDB: {self.db_path}", style="green")
        except Exception as e:
            console.print(f"❌ Failed to connect to LanceDB: {e}", style="red")
            if hasattr(e, '__traceback__'):
                import traceback
                console.print(f"Traceback: {traceback.format_exc()}", style="red")
            self.db = None
    
    def create_table(self, table_name: str, schema: Dict[str, Any]):
        """Create or get table with schema"""
        console.print(f"🔍 create_table called with db={self.db}", style="dim")
        
        if self.db is None:
            console.print("❌ No database connection for table creation", style="red")
            return None
        
        try:
            console.print(f"🔍 Checking if table '{table_name}' exists...", style="dim")
            existing_tables = self.db.table_names()
            console.print(f"   Existing tables: {existing_tables}", style="dim")
            
            if table_name in existing_tables:
                console.print(f"   Opening existing table '{table_name}'", style="dim")
                self.table = self.db.open_table(table_name)
            else:
                console.print(f"   Creating new table '{table_name}' with schema", style="dim")
                # Convert schema to LanceDB format
                import pyarrow as pa
                
                # Build PyArrow schema
                fields = []
                for field_name, field_type in schema.items():
                    if field_type == 'int64':
                        fields.append(pa.field(field_name, pa.int64()))
                    elif field_type == 'string':
                        fields.append(pa.field(field_name, pa.string()))
                    elif field_type.startswith('float32['):
                        # Extract dimension from float32[768]
                        dim = int(field_type.split('[')[1].split(']')[0])
                        fields.append(pa.field(field_name, pa.list_(pa.float32(), dim)))
                    else:
                        console.print(f"⚠️  Unknown field type: {field_type}", style="yellow")
                        fields.append(pa.field(field_name, pa.string()))
                
                arrow_schema = pa.schema(fields)
                console.print(f"   PyArrow schema: {arrow_schema}", style="dim")
                
                # Create empty arrays for each field
                empty_arrays = []
                for field in fields:
                    if field.type == pa.int64():
                        empty_arrays.append(pa.array([], type=pa.int64()))
                    elif field.type == pa.string():
                        empty_arrays.append(pa.array([], type=pa.string()))
                    elif str(field.type).startswith('fixed_size_list'):
                        # For embedding arrays
                        empty_arrays.append(pa.array([], type=field.type))
                    else:
                        empty_arrays.append(pa.array([], type=pa.string()))
                
                # Create empty table with schema
                empty_data = pa.table(empty_arrays, schema=arrow_schema)
                self.table = self.db.create_table(table_name, empty_data)
                
            console.print(f"✅ Table ready: {self.table}", style="green")
            return self.table
        except Exception as e:
            console.print(f"❌ Failed to create table: {e}", style="red")
            import traceback
            console.print(f"Traceback: {traceback.format_exc()}", style="red")
            return None
    
    def add_embeddings(self, embeddings: List[np.ndarray], metadata: List[Dict[str, Any]]):
        """Add embeddings to table"""
        if not self.table:
            return
        
        try:
            data = []
            for i, (embedding, meta) in enumerate(zip(embeddings, metadata)):
                row = {
                    'id': i,
                    'embedding': embedding,
                    **meta
                }
                data.append(row)
            
            self.table.add(data)
        except Exception as e:
            console.print(f"❌ Failed to add embeddings: {e}", style="red")
    
    def search(self, query_embedding: np.ndarray, top_k: int = 10) -> List[Dict[str, Any]]:
        """Search for similar embeddings"""
        if not self.table:
            return []
        
        try:
            results = self.table.search(query_embedding).limit(top_k).to_pandas()
            return results.to_dict('records')
        except Exception as e:
            console.print(f"❌ Search failed: {e}", style="red")
            return []

class HybridRetriever:
    """Hybrid BM25 + Dense retrieval with two-tier search"""
    
    def __init__(self, lancedb_index: LanceDBIndex):
        self.lancedb_index = lancedb_index
        self.bm25_index = None
        self.chunks = []
        
    def build_bm25_index(self, chunks: List[CodeChunk]):
        """Build BM25 index from chunks"""
        if not chunks:
            return
        
        # Prepare documents for BM25
        documents = []
        for chunk in chunks:
            # Create document text with metadata
            doc_text = f"{chunk.content} {chunk.function_name or ''} {chunk.class_name or ''}"
            documents.append(doc_text)
        
        # Tokenize documents
        tokenized_docs = [doc.split() for doc in documents]
        self.bm25_index = BM25Okapi(tokenized_docs)
        self.chunks = chunks
    
    def search(self, query: str, query_embedding: np.ndarray, top_k: int = 10, alpha: float = 0.5) -> List[RetrievalResult]:
        """Hybrid search combining BM25 and dense retrieval"""
        results = []
        
        # Tier 1: BM25 search (cheap)
        if self.bm25_index:
            bm25_scores = self.bm25_index.get_scores(query.split())
            bm25_candidates = sorted(enumerate(bm25_scores), key=lambda x: x[1], reverse=True)[:300]
        
        # Tier 2: Dense search on candidates
        if self.lancedb_index.table:
            dense_results = self.lancedb_index.search(query_embedding, top_k=40)
            
            # Combine scores
            for i, (chunk_idx, bm25_score) in enumerate(bm25_candidates[:50]):
                if chunk_idx < len(self.chunks):
                    chunk = self.chunks[chunk_idx]
                    
                    # Find corresponding dense score
                    dense_score = 0.0
                    for dense_result in dense_results:
                        if dense_result.get('file_path') == chunk.file_path and \
                           dense_result.get('start_line') == chunk.start_line:
                            dense_score = dense_result.get('score', 0.0)
                            break
                    
                    # Normalize scores
                    bm25_norm = bm25_score / max(bm25_scores) if bm25_scores else 0.0
                    dense_norm = dense_score
                    
                    # Hybrid score
                    hybrid_score = alpha * bm25_norm + (1 - alpha) * dense_norm
                    
                    results.append(RetrievalResult(
                        chunk=chunk,
                        bm25_score=bm25_score,
                        dense_score=dense_score,
                        hybrid_score=hybrid_score,
                        rank=len(results) + 1,
                        retrieval_time=time.time()
                    ))
        
        # Sort by hybrid score
        results.sort(key=lambda x: x.hybrid_score, reverse=True)
        
        return results[:top_k]

class CuttingEdgeIndexer:
    """Complete cutting-edge indexing pipeline"""
    
    def __init__(self, cache_dir: str = "outputs/cache/secbot_index_cache", verbose: bool = False, repo_name: str = None):
        self.base_cache_dir = Path(cache_dir)
        self.base_cache_dir.mkdir(parents=True, exist_ok=True)
        
        # Use repository-specific cache directory
        if repo_name:
            # Sanitize repo name for filesystem
            safe_repo_name = repo_name.replace('/', '_').replace('\\', '_')
            self.cache_dir = self.base_cache_dir / safe_repo_name
        else:
            self.cache_dir = self.base_cache_dir / "default"
            
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        self.verbose = verbose
        
        if self.verbose:
            console.print(f"📁 Using repository-specific cache: {self.cache_dir}", style="dim")
        
        # Initialize components
        self.merkle_indexer = MerkleTreeIndexer(str(self.cache_dir))
        self.ast_chunker = ASTChunker()
        self.deduplicator = Deduplicator()
        self.gpu_embedder = GPUEmbedder()
        self.lancedb_index = LanceDBIndex(str(self.cache_dir / "lancedb"))
        self.hybrid_retriever = HybridRetriever(self.lancedb_index)
        
        # Cache for persistent storage
        self.chunks_cache_file = self.cache_dir / "chunks_cache.pkl"
        self.chunks = []
        
        if self.verbose:
            console.print("🚀 Initialized cutting-edge indexer", style="bold green")
    
    def index_repository(self, repo_path: str, force_reindex: bool = False) -> bool:
        """Index repository with incremental updates"""
        if self.verbose:
            console.print(f"🔍 Indexing repository: {repo_path}")
        
        # Step 1: Merkle tree change detection
        changed_files = self.merkle_indexer.get_changed_files(repo_path)
        
        if not changed_files and not force_reindex:
            if self.verbose:
                console.print("✅ No changes detected, using cached index", style="green")
            # Load existing chunks to ensure they're available
            self._load_cached_chunks()
            if self.verbose:
                console.print(f"📦 Loaded {len(self.chunks)} cached chunks", style="green")
            return True
        
        if self.verbose:
            if force_reindex:
                console.print("🔄 Force reindexing requested")
            console.print(f"📝 Found {len(changed_files)} changed files")
        
        # Step 2: Load existing chunks
        self._load_cached_chunks()
        
        # Step 3: Process changed files
        new_chunks = []
        with Progress() as progress:
            task = progress.add_task("Processing files...", total=len(changed_files))
            
            for file_path in changed_files:
                try:
                    with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
                        content = f.read()
                    
                    language = self._detect_language(file_path)
                    file_chunks = self.ast_chunker.chunk_file(file_path, content, language)
                    
                    # Deduplicate chunks
                    for chunk in file_chunks:
                        if not self.deduplicator.is_duplicate(chunk):
                            new_chunks.append(chunk)
                    
                    progress.advance(task)
                except Exception as e:
                    if self.verbose:
                        console.print(f"⚠️  Failed to process {file_path}: {e}", style="yellow")
                    progress.advance(task)
        
        if new_chunks:
            if self.verbose:
                console.print(f"🔧 Generated {len(new_chunks)} new chunks")
            
            # Step 4: Generate embeddings
            embeddings = self.gpu_embedder.embed_chunks(new_chunks)
            
            # Step 5: Store in LanceDB
            self._store_embeddings(new_chunks, embeddings)
            
            # Step 6: Update chunks cache
            self.chunks.extend(new_chunks)
            self._save_cached_chunks()
        else:
            if self.verbose:
                console.print("⚠️  No new chunks generated", style="yellow")
        
        # Step 7: Update Merkle tree metadata
        tree = self.merkle_indexer.build_merkle_tree(repo_path)
        self.merkle_indexer.save_metadata(tree, repo_path)
        
        # Step 8: Build hybrid retriever
        self.hybrid_retriever.build_bm25_index(self.chunks)
        
        if self.verbose:
            console.print(f"✅ Indexing complete: {len(self.chunks)} total chunks", style="green")
        
        return True
    
    def search(self, query: str, top_k: int = 10) -> List[RetrievalResult]:
        """Search indexed code"""
        if not self.chunks:
            return []
        
        # Generate query embedding
        query_embedding = self.gpu_embedder.embed_chunks([CodeChunk(content=query, file_path="", start_line=0, end_line=0, language="", chunk_type="query")])[0]
        
        # Perform hybrid search
        return self.hybrid_retriever.search(query, query_embedding, top_k)
    
    def _detect_language(self, file_path: str) -> str:
        """Detect programming language from file extension"""
        ext = Path(file_path).suffix.lower()
        language_map = {
            '.py': 'python', '.js': 'javascript', '.ts': 'typescript',
            '.jsx': 'javascript', '.tsx': 'typescript', '.java': 'java',
            '.cpp': 'cpp', '.cc': 'cpp', '.cxx': 'cpp', '.c': 'c',
            '.h': 'c', '.hpp': 'cpp', '.go': 'go', '.rs': 'rust',
            '.php': 'php', '.rb': 'ruby', '.cs': 'csharp'
        }
        return language_map.get(ext, 'text')
    
    def _store_embeddings(self, chunks: List[CodeChunk], embeddings: List[np.ndarray]):
        """Store embeddings in LanceDB"""
        if self.verbose:
            console.print(f"🗄️  Storing {len(chunks)} chunks in LanceDB...", style="dim")
            console.print(f"   LanceDB index object: {self.lancedb_index}", style="dim")
            console.print(f"   LanceDB db object: {self.lancedb_index.db}", style="dim")
            console.print(f"   LanceDB available check: {self.lancedb_index.db is not None}", style="dim")
            
        if self.lancedb_index.db is None:
            if self.verbose:
                console.print("⚠️  LanceDB not available, skipping storage", style="yellow")
            return
        
        # Create schema
        schema = {
            'id': 'int64',
            'embedding': 'float32[768]',
            'file_path': 'string',
            'start_line': 'int64',
            'end_line': 'int64',
            'language': 'string',
            'chunk_type': 'string',
            'function_name': 'string',
            'class_name': 'string',
            'token_count': 'int64'
        }
        
        if self.verbose:
            console.print(f"   Creating table with schema: {schema}", style="dim")
        
        table = self.lancedb_index.create_table("code_chunks", schema)
        if table is None:
            if self.verbose:
                console.print("⚠️  Failed to create LanceDB table", style="yellow")
            return
        
        if self.verbose:
            console.print(f"   Table created successfully: {table}", style="dim")
        
        # Prepare metadata
        metadata = []
        for chunk in chunks:
            meta = {
                'file_path': chunk.file_path,
                'start_line': chunk.start_line,
                'end_line': chunk.end_line,
                'language': chunk.language,
                'chunk_type': chunk.chunk_type,
                'function_name': chunk.function_name or '',
                'class_name': chunk.class_name or '',
                'token_count': chunk.token_count
            }
            metadata.append(meta)
        
        if self.verbose:
            console.print(f"   Prepared metadata for {len(metadata)} chunks", style="dim")
        
        # Store embeddings
        try:
            self.lancedb_index.add_embeddings(embeddings, metadata)
            if self.verbose:
                console.print(f"✅ Stored {len(chunks)} chunks in LanceDB", style="green")
        except Exception as e:
            if self.verbose:
                console.print(f"❌ Failed to store embeddings: {e}", style="red")
                import traceback
                console.print(f"Traceback: {traceback.format_exc()}", style="red")
    
    def _load_cached_chunks(self):
        """Load cached chunks from disk"""
        if self.chunks_cache_file.exists():
            try:
                with open(self.chunks_cache_file, 'rb') as f:
                    self.chunks = pickle.load(f)
                if self.verbose:
                    console.print(f"📦 Loaded {len(self.chunks)} cached chunks", style="dim")
            except Exception:
                self.chunks = []
    
    def _save_cached_chunks(self):
        """Save chunks cache to disk"""
        try:
            with open(self.chunks_cache_file, 'wb') as f:
                pickle.dump(self.chunks, f)
            if self.verbose:
                console.print(f"💾 Saved {len(self.chunks)} chunks to cache", style="dim")
        except Exception as e:
            if self.verbose:
                console.print(f"⚠️  Failed to save cache: {e}", style="yellow")
    
    def get_stats(self) -> Dict[str, Any]:
        """Get indexing statistics"""
        return {
            'total_chunks': len(self.chunks),
            'cache_dir': str(self.cache_dir),
            'lancedb_available': LANCEDB_AVAILABLE,
            'tree_sitter_available': TREE_SITTER_AVAILABLE,
            'dedup_available': DEDUP_AVAILABLE,
            'embedding_available': EMBEDDING_AVAILABLE,
            'gpu_available': self.gpu_embedder.device == "cuda"
        }

if __name__ == "__main__":
    # Test the cutting-edge indexer
    indexer = CuttingEdgeIndexer(verbose=True)
    
    # Test with current directory
    success = indexer.index_repository(".", force_reindex=True)
    
    if success:
        stats = indexer.get_stats()
        console.print(f"📊 Indexing stats: {stats}")
        
        # Test search
        results = indexer.search("security vulnerability", top_k=5)
        console.print(f"🔍 Search results: {len(results)} found")
        
        for result in results:
            console.print(f"  - {result.chunk.file_path}:{result.chunk.start_line} (score: {result.hybrid_score:.3f})") 