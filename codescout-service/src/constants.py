#!/usr/bin/env python3
"""
SecBot Constants and Configuration
All constants, patterns, and configuration data used across the application.
"""

# =============================================================================
# API AND MODEL CONFIGURATION
# =============================================================================

DEFAULT_MODEL = "claude-3-5-sonnet-20241022"
PRODUCTION_MODEL = "claude-sonnet-4-20250514"
FAST_MODEL = "claude-3-haiku-20240307"
MAX_TOKENS = 4096
DEFAULT_TEMPERATURE = 0
MAX_CONCURRENT_ANALYSES = 10
MAX_COST_USD = 10.0

# Token Pricing (per million tokens)
TOKEN_COSTS = {
    "claude-3-5-sonnet-20241022": {"input": 3.00, "output": 15.00},
    "claude-3-haiku-20240307": {"input": 0.25, "output": 1.25},
    "claude-sonnet-4-20250514": {"input": 3.00, "output": 15.00}
}

# =============================================================================
# FILE PROCESSING CONFIGURATION
# =============================================================================

SUPPORTED_EXTENSIONS = {
    '.py', '.js', '.ts', '.jsx', '.tsx', '.java', '.php', '.rb', 
    '.go', '.rs', '.cs', '.cpp', '.c', '.h', '.hpp', '.swift', 
    '.kt', '.scala', '.clj', '.hs', '.ml', '.fs', '.pas', '.ada',
    '.sh', '.bash', '.zsh', '.ps1', '.bat', '.cmd', '.sql', '.pl',
    '.r', '.m', '.lua', '.dart', '.elm', '.ex', '.exs', '.erl',
    '.nim', '.cr', '.d', '.zig', '.v', '.odin', '.pony', '.red',
    '.factor', '.forth', '.asm', '.s', '.S', '.nasm', '.masm'
}

SKIP_DIRECTORIES = {
    'node_modules', 'build', 'dist', 'target', 'bin', 'obj', '__pycache__',
    '.git', '.svn', '.hg', '.bzr', 'customtypes', 'coverage', '.coverage',
    '.pytest_cache', '.tox', '.venv', 'venv', 'env', '.env', 'vendor',
    'deps', '_build', '.stack-work', 'elm-stuff', '.parcel-cache',
    '.cache', '.tmp', 'tmp', 'temp', '.temp', 'logs', 'log'
}

SKIP_FILES = {
    '.DS_Store', 'Thumbs.db', '.gitignore', '.gitkeep', '.gitattributes',
    'package-lock.json', 'yarn.lock', 'composer.lock', 'Pipfile.lock',
    'poetry.lock'
}

MAX_FILE_SIZE_MB = 5
MAX_LINES_PER_FILE = 10000

# =============================================================================
# VULNERABILITY PATTERNS
# =============================================================================

CWE_PATTERNS = {
    'CWE-79': {
        'name': 'Cross-site Scripting (XSS)',
        'patterns': [
            'innerHTML', 'outerHTML', 'document.write', 'eval(', 'setTimeout(',
            'setInterval(', 'Function(', 'dangerouslySetInnerHTML', 'v-html',
            'html(', '.html(', 'render_template_string', 'Markup(', 'safe_filter'
        ],
        'severity': 'high',
        'owasp': 'A03:2021 – Injection'
    },
    'CWE-89': {
        'name': 'SQL Injection',
        'patterns': [
            'SELECT * FROM', 'INSERT INTO', 'UPDATE ', 'DELETE FROM',
            'DROP TABLE', 'CREATE TABLE', 'ALTER TABLE', 'UNION SELECT',
            'ORDER BY', 'GROUP BY', '%s', 'format(', 'f"', "f'",
            'cursor.execute(', 'query(', 'raw(', 'extra('
        ],
        'severity': 'critical',
        'owasp': 'A03:2021 – Injection'
    },
    'CWE-78': {
        'name': 'OS Command Injection',
        'patterns': [
            'os.system(', 'subprocess.call(', 'subprocess.run(', 'subprocess.Popen(',
            'os.popen(', 'commands.getoutput(', 'shell=True', 'exec(',
            'eval(', 'compile(', 'system(', 'popen(', 'Runtime.getRuntime()'
        ],
        'severity': 'critical',
        'owasp': 'A03:2021 – Injection'
    },
    'CWE-22': {
        'name': 'Path Traversal',
        'patterns': [
            '../', '..\\', '%2e%2e%2f', '%2e%2e\\', '....///',
            'file://', 'path.join(', 'os.path.join(', 'Path(',
            'open(', 'file(', 'readFile(', 'writeFile('
        ],
        'severity': 'high',
        'owasp': 'A01:2021 – Broken Access Control'
    },
    'CWE-502': {
        'name': 'Deserialization of Untrusted Data',
        'patterns': [
            'pickle.loads(', 'pickle.load(', 'cPickle.loads(', 'cPickle.load(',
            'yaml.load(', 'json.loads(', 'eval(', 'exec(', 'compile(',
            'marshal.loads(', 'shelve.', 'dill.loads(', 'cloudpickle.loads('
        ],
        'severity': 'critical',
        'owasp': 'A08:2021 – Software and Data Integrity Failures'
    },
    'CWE-798': {
        'name': 'Hard-coded Credentials',
        'patterns': [
            'password =', 'passwd =', 'pwd =', 'secret =', 'key =',
            'api_key =', 'token =', 'auth =', 'credential =', 'pass =',
            'SECRET_KEY =', 'API_KEY =', 'DATABASE_PASSWORD ='
        ],
        'severity': 'high',
        'owasp': 'A07:2021 – Identification and Authentication Failures'
    }
}

# =============================================================================
# SECURITY ANALYSIS PROMPTS
# =============================================================================

SECURITY_PROMPT_TEMPLATE = """You are a security expert analyzing code for vulnerabilities. Focus on OWASP Top 10 and CWE categories.

ANALYSIS CONTEXT:
{context}

FILE: {file_path}
LANGUAGE: {language}

CODE TO ANALYZE:
```{language}
{code}
```

IMPORTANT INSTRUCTIONS:
1. Only report actual, exploitable vulnerabilities
2. Focus on high-severity issues that pose real security risks
3. Provide specific line numbers and code snippets
4. Map findings to OWASP Top 10 and CWE categories
5. If no vulnerabilities found, respond with: NO_VULNERABILITIES_FOUND

For each vulnerability found, use this EXACT format:
VULNERABILITY_START
SEVERITY: [critical|high|medium|low]
VULNERABILITY_TYPE: [CWE-XXX or descriptive name]
OWASP_CATEGORY: [OWASP category]
LINE_NUMBER: [line number]
DESCRIPTION: [Clear description of the vulnerability]
CODE_SNIPPET: [Relevant code snippet]
SUGGESTION: [How to fix the vulnerability]
CONFIDENCE: [0.0-1.0 confidence score]
VULNERABILITY_END

Analyze the code now:"""

AGENTIC_REFINEMENT_PROMPT = """Based on similar vulnerability patterns found in the codebase:
{refined_context}

Please re-examine this code for additional subtle vulnerabilities that might have been missed:

```{language}
{code}
```

Focus on patterns similar to those found in the similar files. Look for:
1. Subtle injection vulnerabilities
2. Logic flaws that could lead to security issues
3. Input validation bypasses
4. Authentication/authorization weaknesses

Use the same format as before for any new vulnerabilities found."""

SELF_REFINE_PROMPT = """You previously analyzed this code and found these vulnerabilities:

{findings_summary}

Now critically review your analysis. Look for:
1. False positives that should be removed
2. Additional vulnerabilities you might have missed
3. Severity adjustments needed

Code to re-examine:
```{language}
{code}
```

Provide your refined analysis using the same format. Be more conservative and only report high-confidence findings."""

# =============================================================================
# FUNCTION EXTRACTION PATTERNS
# =============================================================================

FUNCTION_PATTERNS = {
    'python': [
        r'(?:async\s+)?def\s+(\w+)\s*\([^)]*\):',
        r'class\s+(\w+)(?:\([^)]*\))?:',
        r'(\w+)\s*=\s*(?:async\s+)?lambda\s*[^:]*:'
    ],
    'javascript': [
        r'function\s+(\w+)\s*\([^)]*\)\s*{',
        r'(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s+)?(?:\([^)]*\)|[^=\s]+)\s*=>\s*{',
        r'(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s+)?function\s*\([^)]*\)\s*{',
        r'class\s+(\w+)(?:\s+extends\s+\w+)?\s*{',
        r'(\w+)\s*:\s*(?:async\s+)?function\s*\([^)]*\)\s*{'
    ],
    'typescript': [
        r'(?:export\s+)?(?:async\s+)?function\s+(\w+)(?:<[^>]*>)?\s*\([^)]*\)\s*:\s*[^{]*{',
        r'(?:export\s+)?class\s+(\w+)(?:<[^>]*>)?(?:\s+extends\s+\w+(?:<[^>]*>)?)?\s*{',
        r'(?:const|let)\s+(\w+)\s*:\s*[^=]*=\s*(?:async\s+)?\([^)]*\)\s*=>\s*{',
        r'(?:public|private|protected)?\s*(?:static\s+)?(?:async\s+)?(\w+)\s*\([^)]*\)\s*:\s*[^{]*{'
    ],
    'java': [
        r'(?:public|private|protected)?\s*(?:static\s+)?(?:final\s+)?(?:\w+\s+)*(\w+)\s*\([^)]*\)\s*(?:throws\s+[^{]+)?\s*{',
        r'(?:public|private|protected)?\s*(?:abstract\s+)?(?:final\s+)?class\s+(\w+)(?:\s+extends\s+\w+)?(?:\s+implements\s+[^{]+)?\s*{',
        r'(?:public|private|protected)?\s*interface\s+(\w+)(?:\s+extends\s+[^{]+)?\s*{',
        r'(?:public|private|protected)?\s*enum\s+(\w+)\s*{'
    ]
}

# =============================================================================
# DISPLAY MESSAGES AND FORMATTING
# =============================================================================

ANALYSIS_HEADER = """
🚀 SecBot Advanced Security Analyzer v3.0
Complete pipeline with GitHub integration, DeepWiki context, agentic search, and OWASP Top 10 coverage
"""

GITHUB_SETUP_MESSAGE = """
❌ GitHub App integration setup required

📱 Setup Steps:
   1. Create a GitHub App at: https://github.com/settings/apps/new
   2. Generate a private key for your app
   3. Set environment variables:
      GITHUB_APP_ID=your_app_id
      GITHUB_PRIVATE_KEY='your_private_key'

💡 Note: Personal access tokens are not supported for security reasons.
   GitHub Apps provide better security and granular permissions.
"""

PERFORMANCE_ESTIMATES = {
    'pr_analysis': {
        'small': {'files': '<10', 'time': '~30s', 'cost': '$0.05'},
        'medium': {'files': '10-50', 'time': '~2min', 'cost': '$0.15'},
        'large': {'files': '50+', 'time': '~5min', 'cost': '$0.30'}
    },
    'full_repo': {
        'small': {'files': '<1000', 'time': '10-30min', 'cost': '$0.50-$2.00'},
        'medium': {'files': '1000-5000', 'time': '30-60min', 'cost': '$2.00-$5.00'},
        'large': {'files': '>5000', 'time': '1-3hrs', 'cost': '$5.00+'}
    }
}

# =============================================================================
# GRAPH DATABASE CONFIGURATION
# =============================================================================

GRAPH_BACKEND_CONFIG = {
    'memory': {
        'class': 'NetworkXGraph',
        'options': {'directed': True}
    },
    'neo4j': {
        'class': 'Neo4jGraph',
        'options': {
            'uri': 'bolt://localhost:7687',
            'user': 'neo4j',
            'password': 'password'
        }
    }
}

# =============================================================================
# EXIT CODES
# =============================================================================

EXIT_SUCCESS = 0
EXIT_GENERAL_ERROR = 1
EXIT_CRITICAL_VULNERABILITIES = 2
EXIT_INTERRUPTED = 130

# =============================================================================
# ADDITIONAL VULNERABILITY PATTERNS (from VulnerabilityPatterns class)
# =============================================================================

VULNERABILITY_PATTERNS = {
    # OWASP A01: Broken Access Control
    'CWE-22': {
        'patterns': ['../', '..\\\\', 'path.join', 'os.path.join', 'file_get_contents', 'readFile'],
        'owasp': 'A01:2021-Broken_Access_Control',
        'description': 'Path Traversal',
        'severity': 'high'
    },
    'CWE-79': {
        'patterns': ['innerHTML', 'document.write', 'eval', 'dangerouslySetInnerHTML', 'v-html'],
        'owasp': 'A01:2021-Broken_Access_Control',
        'description': 'Cross-site Scripting (XSS)',
        'severity': 'high'
    },
    
    # OWASP A02: Cryptographic Failures
    'CWE-327': {
        'patterns': ['MD5', 'SHA1', 'DES', 'RC4', 'ECB', 'md5', 'sha1'],
        'owasp': 'A02:2021-Cryptographic_Failures',
        'description': 'Use of Broken Cryptographic Algorithm',
        'severity': 'high'
    },
    'CWE-798': {
        'patterns': ['password', 'secret', 'key', 'token', 'api_key', 'private_key', 'SECRET_KEY'],
        'owasp': 'A02:2021-Cryptographic_Failures',
        'description': 'Hardcoded Credentials',
        'severity': 'critical'
    },
    'CWE-338': {
        'patterns': ['rand()', 'random()', 'Math.random', 'srand', 'Random()'],
        'owasp': 'A02:2021-Cryptographic_Failures',
        'description': 'Weak Random Number Generation',
        'severity': 'medium'
    },
    
    # OWASP A03: Injection
    'CWE-89': {
        'patterns': ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'DROP', 'query', 'execute', 'rawQuery'],
        'owasp': 'A03:2021-Injection',
        'description': 'SQL Injection',
        'severity': 'critical'
    },
    'CWE-78': {
        'patterns': ['system(', 'exec(', 'popen(', 'shell_exec', 'eval(', 'subprocess.call'],
        'owasp': 'A03:2021-Injection',
        'description': 'Command Injection',
        'severity': 'critical'
    },
    'CWE-91': {
        'patterns': ['SimpleXMLElement', 'DOMDocument', 'xml.etree', 'XMLParser', 'loadXML'],
        'owasp': 'A03:2021-Injection',
        'description': 'XML Injection',
        'severity': 'high'
    },
    'CWE-95': {
        'patterns': ['eval(', 'exec(', 'Function(', 'setTimeout(', 'setInterval(', 'execSync'],
        'owasp': 'A03:2021-Injection',
        'description': 'Code Injection',
        'severity': 'critical'
    },
    
    # OWASP A04: Insecure Design
    'CWE-209': {
        'patterns': ['printStackTrace', 'print_r', 'var_dump', 'console.log', 'error_log'],
        'owasp': 'A04:2021-Insecure_Design',
        'description': 'Information Exposure Through Error Messages',
        'severity': 'medium'
    },
    
    # OWASP A05: Security Misconfiguration
    'CWE-614': {
        'patterns': ['secure=false', 'httpOnly=false', 'sameSite=none', 'cookie.setSecure(false)'],
        'owasp': 'A05:2021-Security_Misconfiguration',
        'description': 'Insecure Cookie Configuration',
        'severity': 'medium'
    },
    'CWE-16': {
        'patterns': ['DEBUG=True', 'debug=true', 'RAILS_ENV=development', 'NODE_ENV=development'],
        'owasp': 'A05:2021-Security_Misconfiguration',
        'description': 'Configuration Issues',
        'severity': 'medium'
    },
    
    # OWASP A06: Vulnerable and Outdated Components
    'CWE-1104': {
        'patterns': ['outdated', 'deprecated', 'legacy', 'unmaintained'],
        'owasp': 'A06:2021-Vulnerable_and_Outdated_Components',
        'description': 'Use of Unmaintained Third Party Components',
        'severity': 'medium'
    },
    
    # OWASP A07: Identification and Authentication Failures
    'CWE-287': {
        'patterns': ['authenticate', 'login', 'password', 'session', 'token', 'jwt'],
        'owasp': 'A07:2021-Identification_and_Authentication_Failures',
        'description': 'Improper Authentication',
        'severity': 'high'
    },
    'CWE-306': {
        'patterns': ['no authentication', 'bypass', 'skip auth', 'anonymous'],
        'owasp': 'A07:2021-Identification_and_Authentication_Failures',
        'description': 'Missing Authentication',
        'severity': 'critical'
    },
    
    # OWASP A08: Software and Data Integrity Failures
    'CWE-502': {
        'patterns': ['pickle.loads', 'unserialize', 'deserialize', 'JSON.parse', 'yaml.load'],
        'owasp': 'A08:2021-Software_and_Data_Integrity_Failures',
        'description': 'Insecure Deserialization',
        'severity': 'high'
    },
    
    # OWASP A09: Security Logging and Monitoring Failures
    'CWE-778': {
        'patterns': ['no logging', 'log.disable', 'logging=false', 'audit=false'],
        'owasp': 'A09:2021-Security_Logging_and_Monitoring_Failures',
        'description': 'Insufficient Logging',
        'severity': 'low'
    },
    
    # OWASP A10: Server-Side Request Forgery (SSRF)
    'CWE-918': {
        'patterns': ['requests.get', 'urllib.request', 'fetch(', 'axios.get', 'curl_exec', 'file_get_contents'],
        'owasp': 'A10:2021-Server-Side_Request_Forgery',
        'description': 'Server-Side Request Forgery',
        'severity': 'high'
    },
    
    # Additional Buffer Overflow patterns
    'CWE-120': {
        'patterns': ['strcpy', 'strcat', 'sprintf', 'gets', 'scanf'],
        'owasp': 'Other',
        'description': 'Buffer Overflow',
        'severity': 'critical'
    },
    'CWE-121': {
        'patterns': ['buffer', 'overflow', 'bounds', 'memcpy', 'memset'],
        'owasp': 'Other',
        'description': 'Stack-based Buffer Overflow',
        'severity': 'critical'
    },
    'CWE-676': {
        'patterns': ['gets', 'strcpy', 'strcat', 'sprintf'],
        'owasp': 'Other',
        'description': 'Use of Dangerous Function',
        'severity': 'high'
    },
    'CWE-119': {
        'patterns': ['memcpy', 'memmove', 'memset', 'strcpy'],
        'owasp': 'Other',
        'description': 'Memory Corruption',
        'severity': 'high'
    }
}

# =============================================================================
# PR ANALYSIS PATTERNS
# =============================================================================

PR_SECURITY_KEYWORDS = {
    'sql_injection': ['sql injection', 'sqli', 'prepared statement', 'parameterized query', 'raw sql', 'query injection'],
    'xss': ['xss', 'cross-site scripting', 'script injection', 'html escape', 'sanitize', 'dangerouslysetinnerhtml'],
    'auth_issues': ['authentication', 'authorization', 'auth bypass', 'session', 'jwt', 'token', 'permission'],
    'crypto_weaknesses': ['encryption', 'crypto', 'hash', 'md5', 'sha1', 'weak cipher', 'random', 'salt'],
    'input_validation': ['validation', 'sanitization', 'input check', 'untrusted', 'user input', 'boundary check'],
    'access_control': ['access control', 'permission check', 'privilege', 'unauthorized', 'rbac', 'acl'],
    'sensitive_data': ['sensitive', 'password', 'secret', 'api key', 'credential', 'pii', 'private key'],
    'dependency_vulns': ['dependency', 'vulnerability', 'cve', 'outdated', 'security update', 'patch']
}

# =============================================================================
# OWASP FOCUS AREAS
# =============================================================================

OWASP_FOCUS_AREAS = {
    'A01': {
        'name': 'Broken Access Control',
        'focus': ['SQL injection', 'command injection', 'hardcoded secrets', 'authentication bypass'],
        'description': 'Missing or ineffective access controls'
    },
    'A03': {
        'name': 'Injection',
        'focus': ['SQL injection', 'NoSQL injection', 'LDAP injection', 'XPath injection', 'template injection'],
        'description': 'Untrusted data sent to interpreter'
    },
    'A07': {
        'name': 'Identification and Authentication Failures',
        'focus': ['auth bypass', 'session issues', 'CSRF', 'privilege escalation'],
        'description': 'Authentication and session management issues'
    },
    'A02': {
        'name': 'Cryptographic Failures',
        'focus': ['weak algorithms', 'key management', 'plaintext storage', 'weak PRNG'],
        'description': 'Cryptographic failures and weak encryption'
    },
    'A04': {
        'name': 'Insecure Design',
        'focus': ['race conditions', 'workflow bypass', 'API issues', 'state management'],
        'description': 'Design flaws and architectural issues'
    },
    'A06': {
        'name': 'Vulnerable and Outdated Components',
        'focus': ['supply chain', 'AI/ML security', 'cloud misconfigs', 'container security'],
        'description': 'Components with known vulnerabilities'
    }
}

# =============================================================================
# FRAMEWORK DETECTION PATTERNS
# =============================================================================

FRAMEWORK_INDICATORS = {
    'react': ['react', 'jsx', 'usestate', 'useeffect'],
    'vue': ['vue', '@click', 'v-if', 'v-for'],
    'angular': ['angular', '@component', 'ngmodule'],
    'django': ['django', 'models.model', 'request.'],
    'flask': ['flask', '@app.route', 'render_template'],
    'express': ['express', 'app.get', 'req.', 'res.'],
    'spring': ['spring', '@controller', '@service']
}

LIBRARY_PATTERNS = {
    'react': ['React', 'useState', 'useEffect', 'jsx'],
    'spring': ['@Controller', '@Service', '@RestController', 'springframework']
}

# =============================================================================
# SECURITY PATTERN DETECTION
# =============================================================================

VALIDATION_PATTERNS = ['validate', 'sanitize', 'filter', 'clean', 'escape']
ENCODING_PATTERNS = ['encode', 'escape', 'htmlentities', 'urlencode']
AUTH_PATTERNS = ['login', 'authenticate', 'password', 'token', 'session']
AUTHZ_PATTERNS = ['authorize', 'permission', 'role', 'access', 'allow', 'deny']
ERROR_PATTERNS = ['try', 'catch', 'except', 'error', 'exception']
LOG_PATTERNS = ['log', 'audit', 'record', 'track']
CRYPTO_PATTERNS = ['encrypt', 'decrypt', 'hash', 'cipher', 'crypto', 'ssl', 'tls']
SECURE_PATTERNS = ['https', 'ssl', 'tls', 'secure']

# =============================================================================
# USER INPUT SOURCES
# =============================================================================

USER_INPUT_PATTERNS = ['input(', 'request.', 'argv', 'getenv(', 'form[']
DANGEROUS_FUNCTIONS = ['system(', 'eval(', 'exec(', 'query(']
SQL_INJECTION_PATTERNS = ['%s', '.format(', 'f"', "f'"]

# =============================================================================
# MITIGATION PATTERNS
# =============================================================================

STRONG_MITIGATIONS = ['parameterized', 'prepared_statement', 'escape_string', 'bind_param']
VALIDATION_KEYWORDS = ['validate', 'sanitize', 'filter', 'clean', 'check']
USER_INPUT_SOURCES = ['request.', 'input(', 'argv', 'form[', 'query_params']

# =============================================================================
# FALSE POSITIVE REDUCTION PATTERNS
# =============================================================================

FALSE_POSITIVE_PATTERNS = {
    'config_files': ['config', 'development', 'test', 'spec'],
    'extensions': ['.yml', '.yaml', '.json', '.md'],
    'uncertainty_words': ['potentially', 'could', 'might', 'may'],
    'test_files': ['test', 'spec', '_test', '_spec'],
    'doc_files': ['.md', '.txt', '.rst', '.adoc'],
    'generated_files': ['generated', 'auto', 'build', 'dist', 'node_modules'],
    'frontend_extensions': ['.tsx', '.jsx', '.vue', '.svelte']
}

# =============================================================================
# LANGUAGE SPECIFIC PATTERNS
# =============================================================================

JAVASCRIPT_EXTENSIONS = ['.js', '.jsx', '.ts', '.tsx']
PYTHON_KEYWORDS = ['class ', 'def ', 'import ', 'from ', 'async def ']
GENERIC_KEYWORDS = ['class ', 'def ', 'module ', 'require ', 'include ']

# =============================================================================
# MITIGATION FRAMEWORKS
# =============================================================================

RUBY_MITIGATIONS = {
    'CWE-79': ['html_safe', 'sanitize', 'escape_html', 'CGI.escapeHTML', 'content_security_policy'],
    'CWE-20': ['validate', 'strong_parameters', 'permit_params', 'whitelist', 'sanitize'],
    'CWE-89': ['parameterized_query', 'prepared_statement', 'sql_safe'],
    'CWE-200': ['encrypt', 'secure', 'http_only', 'secure_cookie'],
    'CWE-209': ['error_handling', 'logger', 'try_catch', 'rescue']
}

PYTHON_MITIGATIONS = {
    'CWE-79': ['html_safe', 'sanitize', 'escape_html', 'cgi.escapehtml', 'content_security_policy'],
    'CWE-20': ['validate', 'strong_parameters', 'permit_params', 'whitelist'],
    'CWE-89': ['parameterized_query', 'prepared_statement'],
    'CWE-200': ['encrypt', 'secure', 'http_only', 'secure_cookie'],
    'CWE-209': ['error_handling', 'logger', 'try_catch', 'rescue']
}

# =============================================================================
# DEPENDENCY FILES
# =============================================================================

DEPENDENCY_FILES = {
    'python': ['requirements.txt', 'setup.py', 'pyproject.toml', 'Pipfile', 'environment.yml']
}

# =============================================================================
# DANGEROUS COMMANDS
# =============================================================================

DANGEROUS_COMMANDS = ['rm -rf', 'curl', 'wget', 'eval', 'exec']

# =============================================================================
# SUPPORTED LANGUAGES
# =============================================================================

DEFAULT_SUPPORTED_LANGUAGES = ['python', 'javascript', 'typescript', 'java', 'c', 'cpp', 'php', 'go', 'rust']

# =============================================================================
# SKIP PATTERNS FOR FILE PROCESSING
# =============================================================================

SKIP_DIRECTORIES_EXTENDED = ['node_modules', '.git', '.vscode', '.idea', 'build', 'dist']
SKIP_WORDS = ['type', 'schema', 'config', 'setting']
CODE_INDICATORS = ['import ', 'from ', 'function ', 'class ', 'def ', 'var ', 'const ']

# =============================================================================
# ADDITIONAL EXTRACTED PATTERNS
# =============================================================================

# Import patterns for different languages
IMPORT_PATTERNS = {
    'python': [r'import\s+(\w+)', r'from\s+(\w+)', r'import\s+([^;\n]+)'],
    'javascript': [r'import\s+.*?\s+from\s+[\'"]([^\'"]+)[\'"]', r'require\([\'"]([^\'"]+)[\'"]\)'],
    'java': [r'import\s+([^;\n]+);'],
    'c': [r'#include\s*[<"]([^>"]+)[>"]'],
    'cpp': [r'#include\s*[<"]([^>"]+)[>"]'],
    'go': [r'import\s+[\'"]([^\'"]+)[\'"]'],
    'rust': [r'use\s+([^;\n]+);']
}

# Complete dependency files mapping
DEPENDENCY_FILES_COMPLETE = {
    'python': ['requirements.txt', 'setup.py', 'pyproject.toml', 'Pipfile', 'environment.yml'],
    'node': ['package.json', 'package-lock.json', 'yarn.lock'],
    'ruby': ['Gemfile', 'Gemfile.lock'],
    'java': ['pom.xml', 'build.gradle', 'build.gradle.kts'],
    'go': ['go.mod', 'go.sum'],
    'rust': ['Cargo.toml', 'Cargo.lock'],
    'php': ['composer.json', 'composer.lock'],
    'dotnet': ['*.csproj', '*.fsproj', '*.vbproj', 'packages.config'],
    'cpp': ['CMakeLists.txt', 'Makefile', 'conanfile.txt'],
    'swift': ['Package.swift', 'Cartfile', 'Podfile']
}

# Module prefixes to remove
MODULE_PREFIXES = ['src.', 'lib.', 'app.']

# CLI model choices
CLI_MODEL_CHOICES = ["claude-sonnet-4-20250514", "claude-3-5-sonnet-20241022", "claude-3-haiku-20240307"]

# Dangerous functions for AST analysis  
DANGEROUS_AST_FUNCTIONS = ['eval', 'exec', 'compile']

# Language groups for exploitability analysis
JAVASCRIPT_LANGUAGES = ['javascript', 'typescript', 'jsx', 'tsx']
PYTHON_LANGUAGES = ['python', 'py']

# Business logic keywords (for false positive reduction)
BUSINESS_LOGIC_KEYWORDS = ['business logic', 'compliance', 'requirements']

# Code detection keywords by language
LANGUAGE_CODE_KEYWORDS = {
    'generic': ['class ', 'def ', 'module ', 'require ', 'include '],
    'python': ['import ', 'from ', 'class ', 'def ', 'async def ']
}

# TypeScript/Definition file extensions
TYPESCRIPT_DEF_EXTENSIONS = ['.d.ts', '.types.ts']

# Frontend framework extensions (for CWE filtering)
FRONTEND_FRAMEWORK_EXTENSIONS = ['.tsx', '.jsx', '.vue', '.svelte']

# Graph backend configuration choices
GRAPH_BACKEND_CHOICES = ['memory', 'neo4j']

# File processing extensions
CONFIG_FILE_EXTENSIONS = ['.yml', '.yaml', '.json', '.md']
DOC_FILE_EXTENSIONS = ['.md', '.txt', '.rst', '.adoc']

# Security pattern categories for false positive reduction
SECURITY_KEYWORDS_CATEGORIES = {
    'uncertainty': ['potentially', 'could', 'might', 'may'],
    'test_indicators': ['test', 'spec', '_test', '_spec'],
    'generated_indicators': ['generated', 'auto', 'build', 'dist', 'node_modules'],
    'config_indicators': ['config', 'development', 'test', 'spec']
}

# Language-specific mitigation patterns
RAILS_MITIGATIONS = {
    'CWE-79': ['html_safe', 'sanitize', 'escape_html', 'CGI.escapeHTML', 'content_security_policy'],
    'CWE-20': ['validate', 'strong_parameters', 'permit_params', 'whitelist', 'sanitize'],
    'CWE-89': ['parameterized_query', 'prepared_statement', 'sql_safe'],
    'CWE-200': ['encrypt', 'secure', 'http_only', 'secure_cookie'],
    'CWE-209': ['error_handling', 'logger', 'try_catch', 'rescue'],
    'CWE-352': ['csrf_token', 'authenticity_token', 'same_site']
}

DJANGO_MITIGATIONS = {
    'CWE-79': ['html_safe', 'sanitize', 'escape_html', 'cgi.escapehtml', 'content_security_policy'],
    'CWE-20': ['validate', 'strong_parameters', 'permit_params', 'whitelist'],
    'CWE-89': ['parameterized_query', 'prepared_statement'],
    'CWE-200': ['encrypt', 'secure', 'http_only', 'secure_cookie'],
    'CWE-209': ['error_handling', 'logger', 'try_catch', 'rescue'],
    'CWE-352': ['csrf_token', 'authenticity_token', 'same_site']
}

# Enhanced library detection patterns
LIBRARY_DETECTION_PATTERNS = {
    'flask': ['Flask', '@app.route', 'flask'],
    'django': ['Django', 'django.', 'models.Model'],
    'express': ['express', 'app.get', 'app.post'],
    'react': ['React', 'useState', 'useEffect', 'jsx'],
    'spring': ['@Controller', '@Service', '@RestController', 'springframework'],
    'rails': ['Rails', 'ActiveRecord', 'render']
}

# Additional constants that were previously hardcoded
ANALYSIS_HEADER_FULL = """
🚀 SecBot Advanced Security Analyzer v3.0
Complete pipeline with GitHub integration, DeepWiki context, agentic search, and OWASP Top 10 coverage
"""

# Installation packages for dynamic imports
REQUIRED_PACKAGES = ["rank-bm25", "sentence-transformers", "scikit-learn"] 