-- SecureBot Database Schema
-- PostgreSQL database schema for security monitoring and bot detection platform

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =====================================================
-- USER MANAGEMENT
-- =====================================================

-- Users table (NextAuth compatible)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255),
    image TEXT,
    email_verified TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- OAuth accounts (NextAuth compatible)
CREATE TABLE accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL,
    provider VARCHAR(50) NOT NULL,
    provider_account_id VARCHAR(255) NOT NULL,
    access_token TEXT,
    refresh_token TEXT,
    expires_at INTEGER,
    token_type VARCHAR(50),
    scope TEXT,
    id_token TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(provider, provider_account_id)
);

-- Sessions (NextAuth compatible)
CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_token VARCHAR(255) UNIQUE NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires TIMESTAMP NOT NULL
);

-- =====================================================
-- ORGANIZATION & TEAM MANAGEMENT
-- =====================================================

-- Organizations
CREATE TABLE organizations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    owner_id UUID NOT NULL REFERENCES users(id),
    subscription_plan VARCHAR(50) DEFAULT 'free',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Organization members
CREATE TABLE organization_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(50) NOT NULL DEFAULT 'member', -- owner, admin, member
    status VARCHAR(50) NOT NULL DEFAULT 'active', -- active, invited, suspended
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    invited_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(organization_id, user_id)
);

-- Team invitations
CREATE TABLE invitations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'member',
    invited_by UUID NOT NULL REFERENCES users(id),
    token VARCHAR(255) UNIQUE NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    accepted_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- SECURITY RULES & CONFIGURATIONS
-- =====================================================

-- Global security rules
CREATE TABLE global_rules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    rules_text TEXT,
    block_labels TEXT, -- Comma-separated labels
    trigger_setting VARCHAR(50) DEFAULT 'all-updates', -- all-updates, first-commit
    custom_instructions TEXT,
    comment_prefix VARCHAR(255),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Repository-specific rules
CREATE TABLE repository_rules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    repository_id UUID NOT NULL, -- Will reference repositories table
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    rules_text TEXT,
    is_enabled BOOLEAN DEFAULT true,
    priority INTEGER DEFAULT 0, -- Higher priority overrides lower
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- INTEGRATIONS
-- =====================================================

-- Integration connections
CREATE TABLE integrations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    vendor VARCHAR(50) NOT NULL, -- github, gitlab, bitbucket, azure-devops
    is_connected BOOLEAN DEFAULT false,
    installation_id VARCHAR(255), -- GitHub App installation ID
    access_token_encrypted TEXT, -- Encrypted OAuth token
    refresh_token_encrypted TEXT,
    webhook_secret VARCHAR(255),
    webhook_url TEXT,
    permissions JSONB, -- Store granted permissions
    metadata JSONB, -- Vendor-specific data
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(organization_id, vendor)
);

-- Connected repositories
CREATE TABLE repositories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    integration_id UUID NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    external_id VARCHAR(255) NOT NULL, -- GitHub/GitLab repo ID
    name VARCHAR(255) NOT NULL, -- Repository name
    full_name VARCHAR(500) NOT NULL, -- owner/repo format
    url TEXT NOT NULL,
    default_branch VARCHAR(255) DEFAULT 'main',
    visibility VARCHAR(50), -- public, private, internal
    description TEXT,
    pr_scanning_enabled BOOLEAN DEFAULT true,
    auto_fix_enabled BOOLEAN DEFAULT false,
    settings JSONB, -- Repository-specific settings
    last_synced_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(integration_id, external_id)
);

-- Add foreign key for repository_rules
ALTER TABLE repository_rules 
ADD CONSTRAINT fk_repository_rules_repository 
FOREIGN KEY (repository_id) REFERENCES repositories(id) ON DELETE CASCADE;

-- =====================================================
-- PULL REQUESTS & WEBHOOKS
-- =====================================================

-- Pull requests
CREATE TABLE pull_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    repository_id UUID NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
    external_id VARCHAR(255) NOT NULL, -- GitHub PR ID
    number INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    state VARCHAR(50) NOT NULL, -- open, closed, merged
    author_username VARCHAR(255),
    author_avatar TEXT,
    head_ref VARCHAR(255), -- Source branch
    base_ref VARCHAR(255), -- Target branch
    head_sha VARCHAR(255), -- Latest commit SHA
    changed_files INTEGER,
    additions INTEGER,
    deletions INTEGER,
    mergeable BOOLEAN,
    url TEXT NOT NULL,
    github_created_at TIMESTAMP,
    github_updated_at TIMESTAMP,
    github_merged_at TIMESTAMP,
    github_closed_at TIMESTAMP,
    last_synced_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(repository_id, external_id)
);

-- Webhook events
CREATE TABLE webhook_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    integration_id UUID NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
    repository_id UUID REFERENCES repositories(id) ON DELETE CASCADE,
    event_type VARCHAR(100) NOT NULL, -- pull_request, push, installation, etc.
    delivery_id VARCHAR(255) UNIQUE,
    payload JSONB NOT NULL,
    processed BOOLEAN DEFAULT false,
    processed_at TIMESTAMP,
    error_message TEXT,
    retry_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- SECURITY CHECKS & SCANS
-- =====================================================

-- Security checks/scans
CREATE TABLE security_checks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    repository_id UUID NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
    pull_request_id UUID REFERENCES pull_requests(id) ON DELETE CASCADE,
    triggered_by UUID REFERENCES users(id),
    scan_type VARCHAR(50) NOT NULL, -- pr_scan, manual_scan, scheduled_scan
    status VARCHAR(50) NOT NULL, -- queued, running, completed, failed, cancelled
    issues_found INTEGER DEFAULT 0,
    severity_counts JSONB, -- {"critical": 0, "high": 2, "medium": 5, "low": 10}
    scan_result JSONB, -- Full scan results
    ai_model VARCHAR(50), -- gpt-4o, gpt-3.5-turbo, etc.
    tokens_used INTEGER,
    scan_duration_ms INTEGER,
    comment_posted BOOLEAN DEFAULT false,
    comment_url TEXT,
    error_message TEXT,
    started_at TIMESTAMP,
    completed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Individual security issues
CREATE TABLE security_issues (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    security_check_id UUID NOT NULL REFERENCES security_checks(id) ON DELETE CASCADE,
    severity VARCHAR(20) NOT NULL, -- critical, high, medium, low
    category VARCHAR(100) NOT NULL, -- hardcoded-secrets, injection, auth, etc.
    rule_id VARCHAR(255), -- Which rule detected this
    title VARCHAR(500) NOT NULL,
    description TEXT,
    file_path TEXT,
    line_start INTEGER,
    line_end INTEGER,
    code_snippet TEXT,
    suggested_fix TEXT,
    confidence_score DECIMAL(3,2), -- 0.00 to 1.00
    false_positive BOOLEAN DEFAULT false,
    resolution_status VARCHAR(50), -- open, fixed, ignored, false_positive
    resolved_by UUID REFERENCES users(id),
    resolved_at TIMESTAMP,
    resolution_note TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- BILLING & USAGE
-- =====================================================

-- Subscriptions
CREATE TABLE subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    plan VARCHAR(50) NOT NULL, -- free, pro, enterprise
    status VARCHAR(50) NOT NULL, -- active, canceled, past_due, trialing
    current_period_start TIMESTAMP,
    current_period_end TIMESTAMP,
    trial_ends_at TIMESTAMP,
    cancel_at TIMESTAMP,
    canceled_at TIMESTAMP,
    stripe_subscription_id VARCHAR(255) UNIQUE,
    stripe_customer_id VARCHAR(255),
    metadata JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Usage tracking
CREATE TABLE usage_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    security_check_id UUID REFERENCES security_checks(id) ON DELETE CASCADE,
    usage_type VARCHAR(100) NOT NULL, -- scan, api_call, webhook
    resource_type VARCHAR(100), -- pr_scan, manual_scan, rule_check
    ai_model VARCHAR(50),
    tokens_used INTEGER,
    cost_cents INTEGER, -- Cost in cents for this usage
    metadata JSONB,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Invoices
CREATE TABLE invoices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    subscription_id UUID REFERENCES subscriptions(id),
    invoice_number VARCHAR(50) UNIQUE,
    amount_cents INTEGER NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    status VARCHAR(50) NOT NULL, -- draft, open, paid, void, uncollectible
    due_date DATE,
    paid_at TIMESTAMP,
    stripe_invoice_id VARCHAR(255) UNIQUE,
    line_items JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- AUDIT & ACTIVITY LOGS
-- =====================================================

-- Audit logs for compliance and debugging
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL, -- rule.created, scan.triggered, member.invited, etc.
    resource_type VARCHAR(50),
    resource_id UUID,
    changes JSONB, -- before/after values
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- ENHANCED SESSION & LOGIN TRACKING
-- =====================================================

-- Login attempts tracking for security
CREATE TABLE login_attempts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) NOT NULL,
    ip_address INET NOT NULL,
    user_agent TEXT,
    success BOOLEAN NOT NULL,
    failure_reason VARCHAR(100), -- invalid_password, account_locked, mfa_failed, etc.
    provider VARCHAR(50), -- google, github, email_password
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Active sessions with device tracking
CREATE TABLE user_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_token VARCHAR(255) UNIQUE NOT NULL,
    ip_address INET,
    user_agent TEXT,
    device_name VARCHAR(255), -- "Chrome on MacOS", "Mobile Safari", etc.
    device_type VARCHAR(50), -- desktop, mobile, tablet
    location_city VARCHAR(255),
    location_country VARCHAR(2), -- ISO country code
    last_activity TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    revoked_at TIMESTAMP,
    revoke_reason VARCHAR(100), -- user_logout, admin_revoke, password_change, suspicious_activity
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- ENTERPRISE AUDIT ENHANCEMENTS
-- =====================================================

-- Data export tracking for compliance
CREATE TABLE data_exports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    requested_by UUID NOT NULL REFERENCES users(id),
    export_type VARCHAR(50) NOT NULL, -- gdpr_request, compliance_audit, backup
    status VARCHAR(50) NOT NULL, -- pending, processing, completed, failed
    file_url TEXT,
    expires_at TIMESTAMP,
    metadata JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP
);

-- API key management for programmatic access
CREATE TABLE api_keys (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id),
    name VARCHAR(255) NOT NULL,
    key_hash VARCHAR(255) NOT NULL, -- Hashed API key
    key_prefix VARCHAR(20) NOT NULL, -- First few chars for identification
    permissions JSONB, -- Granular permissions
    last_used_at TIMESTAMP,
    last_used_ip INET,
    expires_at TIMESTAMP,
    revoked_at TIMESTAMP,
    revoked_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Permission changes audit
CREATE TABLE permission_audit (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id),
    changed_by UUID NOT NULL REFERENCES users(id),
    change_type VARCHAR(50) NOT NULL, -- role_change, permission_grant, permission_revoke
    old_value JSONB,
    new_value JSONB,
    reason TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- BILLING ENHANCEMENTS
-- =====================================================

-- Payment methods for Stripe
CREATE TABLE payment_methods (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    stripe_payment_method_id VARCHAR(255) UNIQUE NOT NULL,
    type VARCHAR(50) NOT NULL, -- card, bank_account, etc.
    last4 VARCHAR(4),
    brand VARCHAR(50), -- visa, mastercard, etc.
    exp_month INTEGER,
    exp_year INTEGER,
    is_default BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Billing contacts
CREATE TABLE billing_contacts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    name VARCHAR(255),
    role VARCHAR(100), -- billing_admin, finance_contact
    receives_invoices BOOLEAN DEFAULT true,
    receives_usage_alerts BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Usage alerts configuration
CREATE TABLE usage_alerts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    alert_type VARCHAR(50) NOT NULL, -- cost_threshold, token_threshold, scan_count
    threshold_value INTEGER NOT NULL,
    threshold_period VARCHAR(50), -- daily, weekly, monthly
    is_enabled BOOLEAN DEFAULT true,
    last_triggered_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- INTEGRATION FLEXIBILITY
-- =====================================================

-- Vendor-specific configuration templates
CREATE TABLE integration_configs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    vendor VARCHAR(50) NOT NULL UNIQUE, -- github, gitlab, bitbucket
    auth_type VARCHAR(50) NOT NULL, -- oauth2, app_installation, personal_token
    required_scopes JSONB, -- Required OAuth scopes
    webhook_events JSONB, -- Supported webhook events
    api_endpoints JSONB, -- API endpoint mappings
    feature_support JSONB, -- Which features this vendor supports
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- COMPLIANCE & SECURITY
-- =====================================================

-- Compliance certifications tracking
CREATE TABLE compliance_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    compliance_type VARCHAR(100) NOT NULL, -- soc2, iso27001, gdpr, hipaa
    status VARCHAR(50) NOT NULL, -- active, expired, pending
    certificate_url TEXT,
    expires_at TIMESTAMP,
    metadata JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Security events for SIEM integration
CREATE TABLE security_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id),
    event_type VARCHAR(100) NOT NULL, -- suspicious_login, privilege_escalation, data_access
    severity VARCHAR(20) NOT NULL, -- info, warning, critical
    source_ip INET,
    target_resource VARCHAR(255),
    details JSONB,
    investigated BOOLEAN DEFAULT false,
    investigated_by UUID REFERENCES users(id),
    investigation_notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- INDEXES FOR PERFORMANCE
-- =====================================================

-- User lookups
CREATE INDEX idx_users_email ON users(email);

-- Organization access
CREATE INDEX idx_org_members_user ON organization_members(user_id);
CREATE INDEX idx_org_members_org ON organization_members(organization_id);

-- Repository lookups
CREATE INDEX idx_repositories_org ON repositories(organization_id);
CREATE INDEX idx_repositories_external ON repositories(integration_id, external_id);

-- Pull request queries
CREATE INDEX idx_pull_requests_repo ON pull_requests(repository_id);
CREATE INDEX idx_pull_requests_state ON pull_requests(repository_id, state);
CREATE INDEX idx_pull_requests_number ON pull_requests(repository_id, number);

-- Security checks
CREATE INDEX idx_security_checks_org ON security_checks(organization_id);
CREATE INDEX idx_security_checks_repo ON security_checks(repository_id);
CREATE INDEX idx_security_checks_pr ON security_checks(pull_request_id);
CREATE INDEX idx_security_checks_status ON security_checks(status);
CREATE INDEX idx_security_checks_created ON security_checks(created_at DESC);

-- Usage tracking
CREATE INDEX idx_usage_records_org ON usage_records(organization_id);
CREATE INDEX idx_usage_records_timestamp ON usage_records(organization_id, timestamp DESC);

-- Webhook processing
CREATE INDEX idx_webhook_events_processed ON webhook_events(processed, created_at);

-- Audit logs
CREATE INDEX idx_audit_logs_org ON audit_logs(organization_id, created_at DESC);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id, created_at DESC);

-- Login tracking
CREATE INDEX idx_login_attempts_email ON login_attempts(email, created_at DESC);
CREATE INDEX idx_login_attempts_ip ON login_attempts(ip_address, created_at DESC);

-- Session management
CREATE INDEX idx_user_sessions_user ON user_sessions(user_id, expires_at);
CREATE INDEX idx_user_sessions_token ON user_sessions(session_token);
CREATE INDEX idx_user_sessions_activity ON user_sessions(last_activity DESC);

-- API keys
CREATE INDEX idx_api_keys_org ON api_keys(organization_id);
CREATE INDEX idx_api_keys_prefix ON api_keys(key_prefix);

-- Compliance
CREATE INDEX idx_compliance_records_org ON compliance_records(organization_id, compliance_type);

-- Security events
CREATE INDEX idx_security_events_org ON security_events(organization_id, created_at DESC);
CREATE INDEX idx_security_events_severity ON security_events(severity, created_at DESC);

-- =====================================================
-- TRIGGERS FOR UPDATED_AT
-- =====================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_organizations_updated_at BEFORE UPDATE ON organizations FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_organization_members_updated_at BEFORE UPDATE ON organization_members FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_global_rules_updated_at BEFORE UPDATE ON global_rules FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_repository_rules_updated_at BEFORE UPDATE ON repository_rules FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_integrations_updated_at BEFORE UPDATE ON integrations FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_repositories_updated_at BEFORE UPDATE ON repositories FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_pull_requests_updated_at BEFORE UPDATE ON pull_requests FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_security_checks_updated_at BEFORE UPDATE ON security_checks FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON invoices FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_billing_contacts_updated_at BEFORE UPDATE ON billing_contacts FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_usage_alerts_updated_at BEFORE UPDATE ON usage_alerts FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_integration_configs_updated_at BEFORE UPDATE ON integration_configs FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_compliance_records_updated_at BEFORE UPDATE ON compliance_records FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- EXAMPLE AUDIT LOG TRIGGERS
-- =====================================================

-- Trigger to log all organization membership changes
CREATE OR REPLACE FUNCTION audit_org_membership_changes()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO audit_logs (
        organization_id,
        user_id,
        action,
        resource_type,
        resource_id,
        changes,
        created_at
    ) VALUES (
        NEW.organization_id,
        NEW.user_id,
        CASE 
            WHEN TG_OP = 'INSERT' THEN 'member.added'
            WHEN TG_OP = 'UPDATE' THEN 'member.updated'
            WHEN TG_OP = 'DELETE' THEN 'member.removed'
        END,
        'organization_member',
        NEW.id,
        jsonb_build_object(
            'operation', TG_OP,
            'old', to_jsonb(OLD),
            'new', to_jsonb(NEW)
        ),
        CURRENT_TIMESTAMP
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_org_membership
AFTER INSERT OR UPDATE OR DELETE ON organization_members
FOR EACH ROW EXECUTE FUNCTION audit_org_membership_changes();

-- Trigger to track high-value actions
CREATE OR REPLACE FUNCTION audit_security_rule_changes()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO audit_logs (
        organization_id,
        user_id,
        action,
        resource_type,
        resource_id,
        changes,
        created_at
    ) VALUES (
        NEW.organization_id,
        NEW.user_id,
        CASE 
            WHEN TG_OP = 'INSERT' THEN 'rule.created'
            WHEN TG_OP = 'UPDATE' THEN 'rule.updated'
            WHEN TG_OP = 'DELETE' THEN 'rule.deleted'
        END,
        TG_TABLE_NAME,
        NEW.id,
        jsonb_build_object(
            'operation', TG_OP,
            'old_rules', OLD.rules_text,
            'new_rules', NEW.rules_text
        ),
        CURRENT_TIMESTAMP
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_global_rules
AFTER INSERT OR UPDATE OR DELETE ON global_rules
FOR EACH ROW EXECUTE FUNCTION audit_security_rule_changes();

CREATE TRIGGER audit_repository_rules
AFTER INSERT OR UPDATE OR DELETE ON repository_rules
FOR EACH ROW EXECUTE FUNCTION audit_security_rule_changes();