#!/usr/bin/env python3
"""
Ultra-Fast Codebase Indexer - Cursor-style implementation
Implements the actual fast indexing techniques used by Cursor
"""

import os
import re
import time
import hashlib
import pickle
import threading
from pathlib import Path
from typing import Dict, List, Any, Optional, Set
from dataclasses import dataclass
from concurrent.futures import ThreadPoolExecutor, as_completed
import numpy as np
from rich.console import Console
from rich.progress import Progress, SpinnerColumn, TextColumn, BarColumn
import warnings
import json

# Suppress warnings for faster execution
warnings.filterwarnings("ignore")

console = Console()

@dataclass
class FastChunk:
    """Lightweight code chunk for ultra-fast indexing"""
    content: str
    file_path: str
    start_line: int
    end_line: int
    language: str
    chunk_type: str  # 'file', 'function', 'class'
    function_name: Optional[str] = None
    token_count: int = 0

class UltraFastIndexer:
    """Ultra-fast indexing system implementing Cursor's approach"""
    
    def __init__(self, cache_dir: str = "outputs/cache/secbot_ultra_cache", verbose: bool = False, repo_name: str = None):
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
        
        # Fast file type detection
        self.code_extensions = {
            '.py', '.js', '.ts', '.jsx', '.tsx', '.java', '.c', '.cpp', '.h', '.hpp',
            '.cs', '.php', '.rb', '.go', '.rs', '.swift', '.kt', '.scala', '.clj',
            '.hs', '.ml', '.fs', '.vb', '.sql', '.sh', '.bash', '.zsh', '.fish'
        }
        
        # Skip patterns (Cursor's approach)
        self.skip_patterns = [
            r'node_modules/',
            r'\.git/',
            r'build/',
            r'dist/',
            r'target/',
            r'bin/',
            r'obj/',
            r'__pycache__/',
            r'\.pytest_cache/',
            r'\.mypy_cache/',
            r'\.venv/',
            r'venv/',
            r'env/',
            r'\.env',
            r'\.DS_Store',
            r'\.vscode/',
            r'\.idea/',
            r'coverage/',
            r'\.nyc_output/',
            r'\.next/',
            r'\.nuxt/',
            r'\.output/',
            r'public/',
            r'static/',
            r'assets/',
            r'images/',
            r'fonts/',
            r'icons/',
            r'\.svg$',
            r'\.png$',
            r'\.jpg$',
            r'\.jpeg$',
            r'\.gif$',
            r'\.ico$',
            r'\.woff$',
            r'\.woff2$',
            r'\.ttf$',
            r'\.eot$',
            r'\.pdf$',
            r'\.zip$',
            r'\.tar$',
            r'\.gz$',
            r'\.lock$',
            r'package-lock\.json$',
            r'yarn\.lock$',
            r'Cargo\.lock$',
            r'Gemfile\.lock$',
            r'Pipfile\.lock$',
            r'poetry\.lock$',
            r'\.min\.js$',
            r'\.min\.css$',
            r'\.bundle\.js$',
            r'\.chunk\.js$'
        ]
        
        self.skip_regex = re.compile('|'.join(self.skip_patterns))
        
        # Fast regex-based function extraction
        self.function_patterns = {
            'python': [
                r'def\s+(\w+)\s*\([^)]*\)\s*:',
                r'class\s+(\w+)\s*[:\(]',
                r'async\s+def\s+(\w+)\s*\([^)]*\)\s*:'
            ],
            'javascript': [
                r'function\s+(\w+)\s*\([^)]*\)\s*{',
                r'const\s+(\w+)\s*=\s*\([^)]*\)\s*=>',
                r'let\s+(\w+)\s*=\s*\([^)]*\)\s*=>',
                r'var\s+(\w+)\s*=\s*\([^)]*\)\s*=>',
                r'(\w+)\s*\([^)]*\)\s*{',
                r'class\s+(\w+)\s*{'
            ],
            'typescript': [
                r'function\s+(\w+)\s*\([^)]*\)\s*[:{<]',
                r'const\s+(\w+)\s*[:=]\s*\([^)]*\)\s*[:=]>',
                r'let\s+(\w+)\s*[:=]\s*\([^)]*\)\s*[:=]>',
                r'var\s+(\w+)\s*[:=]\s*\([^)]*\)\s*[:=]>',
                r'(\w+)\s*\([^)]*\)\s*[:{<]',
                r'class\s+(\w+)\s*[:{<]',
                r'interface\s+(\w+)\s*[:{<]',
                r'type\s+(\w+)\s*='
            ],
            'java': [
                r'(?:public|private|protected)?\s*(?:static\s+)?(?:final\s+)?(?:abstract\s+)?(?:synchronized\s+)?(?:native\s+)?(?:strictfp\s+)?(?:transient\s+)?(?:volatile\s+)?(?:default\s+)?(?:void|[\w<>\[\]]+)\s+(\w+)\s*\([^)]*\)\s*[^{]*{',
                r'class\s+(\w+)\s*[^{]*{',
                r'interface\s+(\w+)\s*[^{]*{',
                r'enum\s+(\w+)\s*[^{]*{'
            ],
            'c': [
                r'(\w+)\s+(\w+)\s*\([^)]*\)\s*{',
                r'struct\s+(\w+)\s*{',
                r'union\s+(\w+)\s*{',
                r'enum\s+(\w+)\s*{'
            ],
            'cpp': [
                r'(\w+)\s+(\w+)\s*\([^)]*\)\s*(?:const\s*)?{',
                r'class\s+(\w+)\s*[^{]*{',
                r'struct\s+(\w+)\s*[^{]*{',
                r'union\s+(\w+)\s*[^{]*{',
                r'enum\s+(\w+)\s*[^{]*{',
                r'template\s*<[^>]*>\s*(\w+)\s+(\w+)\s*\([^)]*\)\s*{'
            ]
        }
        
        # Cache for performance
        self.chunks_cache_file = self.cache_dir / "fast_chunks.pkl"
        self.metadata_file = self.cache_dir / "fast_metadata.json"
        self.chunks = []
        
    def should_skip_file(self, file_path: str) -> bool:
        """Fast file filtering - Cursor's approach"""
        # Skip by extension first (fastest)
        if not any(file_path.endswith(ext) for ext in self.code_extensions):
            return True
        
        # Skip by pattern
        return bool(self.skip_regex.search(file_path))
    
    def detect_language(self, file_path: str) -> str:
        """Fast language detection by extension"""
        ext = Path(file_path).suffix.lower()
        lang_map = {
            '.py': 'python', '.js': 'javascript', '.ts': 'typescript',
            '.jsx': 'javascript', '.tsx': 'typescript', '.java': 'java',
            '.c': 'c', '.cpp': 'cpp', '.h': 'c', '.hpp': 'cpp',
            '.cs': 'csharp', '.php': 'php', '.rb': 'ruby', '.go': 'go',
            '.rs': 'rust', '.swift': 'swift', '.kt': 'kotlin'
        }
        return lang_map.get(ext, 'unknown')
    
    def extract_functions_fast(self, content: str, language: str) -> List[FastChunk]:
        """Fast regex-based function extraction"""
        chunks = []
        lines = content.split('\n')
        
        # Get patterns for language
        patterns = self.function_patterns.get(language, [])
        
        for i, line in enumerate(lines):
            for pattern in patterns:
                match = re.search(pattern, line)
                if match:
                    func_name = match.group(1) if match.groups() else f"function_{i}"
                    
                    # Find function boundaries (simplified)
                    start_line = i
                    end_line = min(i + 50, len(lines))  # Limit function size
                    
                    # Extract function content
                    func_content = '\n'.join(lines[start_line:end_line])
                    
                    chunk = FastChunk(
                        content=func_content,
                        file_path="",  # Will be set later
                        start_line=start_line + 1,
                        end_line=end_line,
                        language=language,
                        chunk_type='function',
                        function_name=func_name,
                        token_count=len(func_content.split())
                    )
                    chunks.append(chunk)
                    break  # Only match first pattern per line
        
        return chunks
    
    def process_file_fast(self, file_path: str) -> List[FastChunk]:
        """Ultra-fast file processing"""
        try:
            with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
                content = f.read()
            
            if len(content) > 1000000:  # Skip files > 1MB
                return []
            
            language = self.detect_language(file_path)
            if language == 'unknown':
                return []
            
            chunks = []
            
            # File-level chunk
            file_chunk = FastChunk(
                content=content[:5000],  # Limit file content
                file_path=file_path,
                start_line=1,
                end_line=len(content.split('\n')),
                language=language,
                chunk_type='file',
                token_count=len(content.split())
            )
            chunks.append(file_chunk)
            
            # Function-level chunks (fast extraction)
            if language in self.function_patterns:
                func_chunks = self.extract_functions_fast(content, language)
                chunks.extend(func_chunks[:10])  # Limit to 10 functions per file
            
            return chunks
            
        except Exception as e:
            if self.verbose:
                console.print(f"⚠️  Failed to process {file_path}: {e}", style="yellow")
            return []
    
    def discover_files_fast(self, repo_path: str) -> List[str]:
        """Ultra-fast file discovery"""
        files = []
        repo_path = Path(repo_path)
        
        # Use os.walk for speed (faster than Path.rglob)
        for root, dirs, filenames in os.walk(repo_path):
            # Filter directories first (modify in place for speed)
            dirs[:] = [d for d in dirs if not d.startswith('.') and d not in {
                'node_modules', 'build', 'dist', 'target', 'bin', 'obj', '__pycache__'
            }]
            
            for filename in filenames:
                file_path = os.path.join(root, filename)
                if not self.should_skip_file(file_path):
                    files.append(file_path)
        
        return files
    
    def index_repository_fast(self, repo_path: str) -> bool:
        """Ultra-fast repository indexing"""
        start_time = time.time()
        
        if self.verbose:
            console.print(f"⚡ Ultra-fast indexing: {repo_path}")
        
        # Check cache first
        repo_hash = self._get_repo_hash(repo_path)
        if self._is_cache_valid(repo_path, repo_hash):
            self._load_cached_chunks()
            if self.verbose:
                console.print(f"📦 Loaded {len(self.chunks)} chunks from cache")
            return True
        
        # Discover files
        files = self.discover_files_fast(repo_path)
        
        if self.verbose:
            console.print(f"📁 Found {len(files)} files to process")
        
        # Process files in parallel
        all_chunks = []
        with ThreadPoolExecutor(max_workers=8) as executor:
            # Submit all files
            future_to_file = {executor.submit(self.process_file_fast, file_path): file_path 
                            for file_path in files}
            
            # Collect results with progress
            with Progress() as progress:
                task = progress.add_task("Processing files...", total=len(files))
                
                for future in as_completed(future_to_file):
                    file_path = future_to_file[future]
                    try:
                        chunks = future.result()
                        all_chunks.extend(chunks)
                    except Exception as e:
                        if self.verbose:
                            console.print(f"⚠️  Failed to process {file_path}: {e}", style="yellow")
                    progress.advance(task)
        
        # Filter and limit chunks
        self.chunks = self._filter_chunks(all_chunks)
        
        # Save cache
        self._save_cached_chunks(repo_hash)
        
        elapsed = time.time() - start_time
        if self.verbose:
            console.print(f"⚡ Ultra-fast indexing complete: {len(self.chunks)} chunks in {elapsed:.1f}s")
        
        return True
    
    def _filter_chunks(self, chunks: List[FastChunk]) -> List[FastChunk]:
        """Filter and limit chunks for performance"""
        # Remove duplicates
        seen = set()
        filtered = []
        
        for chunk in chunks:
            # Create unique key
            key = f"{chunk.file_path}:{chunk.start_line}:{chunk.end_line}:{chunk.chunk_type}"
            if key not in seen:
                seen.add(key)
                filtered.append(chunk)
        
        # Limit total chunks for performance
        if len(filtered) > 1000:
            # Keep file chunks and top functions
            file_chunks = [c for c in filtered if c.chunk_type == 'file']
            func_chunks = [c for c in filtered if c.chunk_type == 'function']
            
            # Sort functions by token count (more content = more important)
            func_chunks.sort(key=lambda x: x.token_count, reverse=True)
            
            filtered = file_chunks + func_chunks[:1000 - len(file_chunks)]
        
        return filtered
    
    def _get_repo_hash(self, repo_path: str) -> str:
        """Get repository hash for cache invalidation"""
        try:
            # Simple hash based on file count and modification times
            total_size = 0
            file_count = 0
            
            for root, dirs, files in os.walk(repo_path):
                for file in files:
                    file_path = os.path.join(root, file)
                    if not self.should_skip_file(file_path):
                        try:
                            total_size += os.path.getsize(file_path)
                            file_count += 1
                        except:
                            pass
            
            return hashlib.md5(f"{file_count}:{total_size}".encode()).hexdigest()
        except:
            return "unknown"
    
    def _is_cache_valid(self, repo_path: str, repo_hash: str) -> bool:
        """Check if cache is valid"""
        if not self.chunks_cache_file.exists():
            return False
        
        try:
            with open(self.metadata_file, 'r') as f:
                metadata = json.load(f)
            return metadata.get('repo_hash') == repo_hash
        except:
            return False
    
    def _load_cached_chunks(self):
        """Load chunks from cache"""
        try:
            with open(self.chunks_cache_file, 'rb') as f:
                self.chunks = pickle.load(f)
        except:
            self.chunks = []
    
    def _save_cached_chunks(self, repo_hash: str):
        """Save chunks to cache"""
        try:
            with open(self.chunks_cache_file, 'wb') as f:
                pickle.dump(self.chunks, f)
            
            metadata = {
                'repo_hash': repo_hash,
                'chunk_count': len(self.chunks),
                'timestamp': time.time()
            }
            
            with open(self.metadata_file, 'w') as f:
                json.dump(metadata, f)
        except Exception as e:
            if self.verbose:
                console.print(f"⚠️  Failed to save cache: {e}", style="yellow")
    
    def search(self, query: str, top_k: int = 10) -> List[FastChunk]:
        """Simple search (embeddings generated on-demand)"""
        # For ultra-fast mode, return top chunks by simple text matching
        results = []
        
        for chunk in self.chunks:
            score = 0
            query_lower = query.lower()
            content_lower = chunk.content.lower()
            
            # Simple scoring
            if query_lower in content_lower:
                score += 10
            if chunk.function_name and query_lower in chunk.function_name.lower():
                score += 5
            if chunk.language and query_lower in chunk.language.lower():
                score += 2
            
            if score > 0:
                results.append((chunk, score))
        
        # Sort by score and return top_k
        results.sort(key=lambda x: x[1], reverse=True)
        return [chunk for chunk, score in results[:top_k]]
    
    def get_stats(self) -> Dict[str, Any]:
        """Get indexing statistics"""
        return {
            'total_chunks': len(self.chunks),
            'file_chunks': len([c for c in self.chunks if c.chunk_type == 'file']),
            'function_chunks': len([c for c in self.chunks if c.chunk_type == 'function']),
            'languages': list(set(c.language for c in self.chunks)),
            'cache_dir': str(self.cache_dir)
        } 