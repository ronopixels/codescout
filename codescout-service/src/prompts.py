#!/usr/bin/env python3
"""
SecBot Prompt Templates
All prompt templates and LLM interaction strings used across the application.
"""

# =============================================================================
# MAIN SECURITY ANALYSIS PROMPT
# =============================================================================

MAIN_SECURITY_PROMPT_TEMPLATE = """You are a Senior Application Security Engineer with 15+ years of experience conducting security audits for Fortune 500 companies. You specialize in identifying OWASP Top 10 vulnerabilities and CWE patterns.

ANALYSIS CONTEXT:
{context}

CODE TO ANALYZE:
File: {file_path}
Language: {language}
```
{code}
```

COMPREHENSIVE SECURITY ANALYSIS:
Analyze this code for ALL possible security vulnerabilities, focusing on:

1. OWASP Top 10 2021 Categories:
   - A01: Broken Access Control
   - A02: Cryptographic Failures  
   - A03: Injection (SQL, NoSQL, OS, LDAP)
   - A04: Insecure Design
   - A05: Security Misconfiguration
   - A06: Vulnerable and Outdated Components
   - A07: Identification and Authentication Failures
   - A08: Software and Data Integrity Failures
   - A09: Security Logging and Monitoring Failures
   - A10: Server-Side Request Forgery (SSRF)

2. Common CWE Patterns:
   - Buffer overflows (CWE-120, CWE-121)
   - Injection flaws (CWE-78, CWE-89, CWE-79)
   - Cryptographic issues (CWE-327, CWE-338)
   - Authentication bypasses (CWE-287, CWE-306)
   - And more...

3. Language-Specific Vulnerabilities:
   - Memory safety issues (C/C++)
   - Deserialization attacks (Java, Python, .NET)
   - Prototype pollution (JavaScript)
   - Path traversal across all languages

RESPONSE FORMAT:
For each vulnerability found, provide EXACTLY this format:

VULNERABILITY_START
SEVERITY: critical|high|medium|low
VULNERABILITY_TYPE: CWE-XXX
OWASP_CATEGORY: A0X:2021-Category_Name
LINE_NUMBER: X
DESCRIPTION: Clear explanation of the security risk
CODE_SNIPPET: The vulnerable code (max 3 lines)
SUGGESTION: Specific remediation advice with secure code example
CONFIDENCE: 0.1-1.0
VULNERABILITY_END

If no vulnerabilities are found, respond with "NO_VULNERABILITIES_FOUND"

Be thorough and precise. Look for subtle vulnerabilities that might be missed in automated scans."""

# =============================================================================
# AGENTIC REFINEMENT PROMPTS
# =============================================================================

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

HUNTER_AGENT_PROMPT = """Based on similar vulnerability patterns found in the codebase:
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

# =============================================================================
# SELF-REFINEMENT PROMPTS
# =============================================================================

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

Provide ONLY new or corrected findings using the same format as before. If you confirm all previous findings are correct and complete, respond with "ANALYSIS_CONFIRMED"."""

STRUCTURED_SELF_REFINE_PROMPT = """You previously analyzed this code and found these vulnerabilities:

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
# CONTEXT BUILDING PROMPTS
# =============================================================================

CONTEXT_ANALYSIS_PROMPT = """Analyze this code file for security-relevant context:

File: {file_path}
Language: {language}

```{language}
{code}
```

Extract the following information:
1. Main functions and their purposes
2. External dependencies and imports
3. Database/API interactions
4. Input/output handling
5. Authentication/authorization mechanisms
6. Cryptographic operations
7. File/network operations

Provide a concise summary focusing on security-relevant aspects."""

LIGHTWEIGHT_CONTEXT_PROMPT = """Quickly analyze this code for key security patterns:

```{language}
{code}
```

Identify:
1. User input sources
2. Database queries
3. External API calls
4. File operations
5. Authentication checks

Provide a brief summary of security-relevant code patterns."""

# =============================================================================
# DEEP VERIFICATION PROMPTS
# =============================================================================

DEEP_VERIFICATION_PROMPT = """Re-examine this potential vulnerability with additional context:

FINDING:
{finding_description}
Line: {line_number}
Severity: {severity}
Type: {vulnerability_type}

CODE CONTEXT:
```{language}
{code_context}
```

ADDITIONAL CONTEXT:
{additional_context}

Questions to consider:
1. Is this a true vulnerability or false positive?
2. Are there mitigations in place that reduce the risk?
3. Is the vulnerable code reachable through user input?
4. What is the actual exploitability?

Provide your assessment: CONFIRMED, REJECTED, or MODIFIED with explanation."""

FALSE_POSITIVE_CHECK_PROMPT = """Evaluate if this finding is a false positive:

FINDING: {vulnerability_type} - {description}
CODE: {code_snippet}
FILE: {file_path}

Consider:
1. Is this in test code or comments?
2. Are there input validations nearby?
3. Is the pattern used in a safe context?
4. Are there security controls that mitigate this?

Respond with: TRUE_POSITIVE, FALSE_POSITIVE, or UNCERTAIN with brief explanation."""

# =============================================================================
# PR ANALYSIS PROMPTS
# =============================================================================

PR_SECURITY_ANALYSIS_PROMPT = """Analyze this Pull Request for security implications:

TITLE: {pr_title}
DESCRIPTION: {pr_description}

CHANGED FILES:
{changed_files}

DIFF:
{diff}

Focus on:
1. New security vulnerabilities introduced
2. Security controls being removed or weakened
3. Changes to authentication/authorization
4. New attack surface introduced
5. Dependency changes with security implications

Provide findings in the standard vulnerability format."""

PR_PATTERN_EXTRACTION_PROMPT = """Extract security patterns from this PR:

TITLE: {title}
COMMENTS: {comments}
REVIEWS: {reviews}
DIFF: {diff}

Identify:
1. Security keywords mentioned
2. Vulnerability types discussed
3. Fix patterns applied
4. Security best practices referenced

Extract patterns that could be used to enhance security analysis."""

# =============================================================================
# SPECIALIZED ANALYSIS PROMPTS
# =============================================================================

AST_ANALYSIS_PROMPT = """Perform AST-based security analysis on this code:

```{language}
{code}
```

Focus on:
1. Dangerous function calls
2. Unsafe operations
3. Control flow issues
4. Data flow problems

Report findings using the standard format."""

TAINT_ANALYSIS_PROMPT = """Perform taint analysis on this code:

```{language}
{code}
```

Track:
1. User input sources
2. Data flow to sensitive sinks
3. Sanitization points
4. Validation mechanisms

Report potential taint flows that could lead to vulnerabilities."""

DATAFLOW_ANALYSIS_PROMPT = """Analyze data flow in this code:

```{language}
{code}
```

Identify:
1. Variables receiving user input
2. Data transformations
3. Dangerous operations on user data
4. Missing validation points

Report security-relevant data flows."""

# =============================================================================
# SUMMARY AND REPORTING PROMPTS
# =============================================================================

FINDING_SUMMARY_PROMPT = """Summarize these security findings:

{findings}

Provide:
1. Executive summary
2. Critical/High severity count
3. Most common vulnerability types
4. Key recommendations
5. Overall risk assessment

Format as a clear, actionable report."""

REMEDIATION_PROMPT = """Provide detailed remediation advice for this vulnerability:

VULNERABILITY: {vulnerability_type}
DESCRIPTION: {description}
CODE: {code_snippet}
LANGUAGE: {language}

Provide:
1. Root cause explanation
2. Step-by-step fix instructions
3. Secure code example
4. Additional security measures
5. Testing recommendations

Make it actionable for developers."""

# =============================================================================
# ERROR HANDLING PROMPTS
# =============================================================================

ERROR_ANALYSIS_PROMPT = """This code analysis resulted in an error. Help diagnose:

ERROR: {error_message}
CODE: {code_snippet}
CONTEXT: {context}

Provide:
1. Likely cause of the error
2. Code quality issues that might cause problems
3. Suggestions for handling this case
4. Alternative analysis approaches""" 