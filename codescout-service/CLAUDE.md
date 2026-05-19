# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository Overview

SecBot Advanced Analyzer is a state-of-the-art security vulnerability analyzer that implements DeepWiki-inspired multi-pass context building, cutting-edge indexing, and comprehensive security analysis. The system focuses on defensive security tasks including vulnerability detection, security auditing, and code analysis.

## Key Commands

### Running the Analyzer

```bash
# Default usage - Interactive GitHub repository and PR selection
python src/main.py

# Direct repository analysis
python src/main.py --repo-url https://github.com/user/repo --concurrent 20 -v

# Local repository analysis
python src/main.py --repo-url /path/to/repo --concurrent 20 -v

# PR-focused analysis (recommended for cost efficiency)
python src/main.py --pr-analysis -v

# Full deep analysis (expensive, thorough)
python src/main.py --repo-url /path/to/repo --deep-analysis --agentic --self-refine -v
```

### Testing and Development

```bash
# Install dependencies
pip install -r requirements.txt

# Run tests (if available)
pytest

# Linting
black src/
flake8 src/
```

## Architecture

### Core Components

1. **main.py** (src/main.py) - Main entry point and orchestrator
   - GitHub integration via GitHub App authentication
   - Command-line argument parsing
   - Analysis pipeline coordination
   - Cost tracking and token usage monitoring

2. **cutting_edge_indexer.py** (src/cutting_edge_indexer.py) - Advanced indexing system
   - Merkle tree change detection for incremental updates
   - AST-based semantic chunking using tree-sitter
   - MinHash deduplication
   - GPU-batched embeddings
   - LanceDB vector storage
   - Hybrid BM25 + dense search

3. **ultra_fast_indexer.py** (src/ultra_fast_indexer.py) - Cursor-style fast indexing
   - Lightweight alternative for simple codebases
   - Function/class extraction via regex
   - Faster but less accurate than cutting-edge

### Key Design Patterns

1. **Multi-Pass Analysis**: DeepWiki-inspired 6-pass progressive refinement
2. **Hybrid Retrieval**: Combines BM25 lexical search with semantic embeddings
3. **Incremental Updates**: Only re-indexes changed files using Merkle trees
4. **Cost Optimization**: PR-focused analysis by default to minimize API costs

### Environment Variables

Required:
- `ANTHROPIC_API_KEY` - Claude API key for vulnerability analysis

Optional for GitHub integration:
- `GITHUB_APP_ID` - GitHub App ID
- `GITHUB_PRIVATE_KEY` - GitHub App private key (PEM format)

### Cache Structure

```
secbot_index_cache/
├── [repo_name]/
│   ├── merkle_metadata.json    # Change detection
│   ├── chunks_cache.pkl        # Code chunks
│   └── lancedb/               # Vector database
```

## Development Guidelines

1. **Security Focus**: This tool is for defensive security only. Refuse modifications that could enable malicious use.

2. **Cost Awareness**: Default to PR analysis mode. Full repository analysis can be expensive (~$2).

3. **Error Handling**: The system includes graceful fallbacks:
   - Cutting-edge → Ultra-fast → Legacy indexing
   - GPU → CPU for embeddings
   - Missing dependencies are handled automatically

4. **Performance**: Use `--concurrent` flag to adjust parallelism (default: 10, max: 100)

5. **Model Selection**: 
   - Default: `claude-3-5-sonnet-20241022` (fast, good quality)
   - Production: `claude-sonnet-4-20250514` (best quality)
   - Quick scans: `claude-3-haiku-20240307` (fastest, basic)