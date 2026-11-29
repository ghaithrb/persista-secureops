-- Alert rules for service availability monitoring
CREATE TABLE alert_rules (
    id BIGSERIAL PRIMARY KEY,
    service_id BIGINT NOT NULL REFERENCES services(id) ON DELETE CASCADE,

    name VARCHAR(150) NOT NULL,
    rule_type VARCHAR(30) NOT NULL DEFAULT 'AVAILABILITY',
    condition_type VARCHAR(40) NOT NULL DEFAULT 'CONSECUTIVE_FAILURES',

    threshold INTEGER NOT NULL DEFAULT 3,
    severity VARCHAR(20) NOT NULL DEFAULT 'WARNING',

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT alert_rules_type_check
        CHECK (rule_type IN ('AVAILABILITY')),

    CONSTRAINT alert_rules_condition_check
        CHECK (condition_type IN ('CONSECUTIVE_FAILURES')),

    CONSTRAINT alert_rules_threshold_check
        CHECK (threshold BETWEEN 1 AND 100),

    CONSTRAINT alert_rules_severity_check
        CHECK (severity IN ('INFO', 'WARNING', 'CRITICAL'))
);

-- Incident history
CREATE TABLE incidents (
    id BIGSERIAL PRIMARY KEY,

    rule_id BIGINT REFERENCES alert_rules(id) ON DELETE SET NULL,
    service_id BIGINT REFERENCES services(id) ON DELETE SET NULL,
    host_id BIGINT REFERENCES hosts(id) ON DELETE SET NULL,

    title VARCHAR(200) NOT NULL,
    description TEXT,

    severity VARCHAR(20) NOT NULL DEFAULT 'WARNING',
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN',

    occurrence_count INTEGER NOT NULL DEFAULT 1,

    opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    acknowledged_at TIMESTAMPTZ,
    resolved_at TIMESTAMPTZ,

    CONSTRAINT incidents_severity_check
        CHECK (severity IN ('INFO', 'WARNING', 'CRITICAL')),

    CONSTRAINT incidents_status_check
        CHECK (status IN ('OPEN', 'ACKNOWLEDGED', 'RESOLVED')),

    CONSTRAINT incidents_occurrence_check
        CHECK (occurrence_count >= 1)
);

-- Prevent multiple active incidents for the same rule and service
CREATE UNIQUE INDEX idx_incidents_active_rule_service
ON incidents (rule_id, service_id)
WHERE status IN ('OPEN', 'ACKNOWLEDGED');

CREATE INDEX idx_alert_rules_service
ON alert_rules(service_id);

CREATE INDEX idx_incidents_status
ON incidents(status);

CREATE INDEX idx_incidents_opened_at
ON incidents(opened_at DESC);
