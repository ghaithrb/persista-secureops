BEGIN;

CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    username VARCHAR(80) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'READ_ONLY',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT users_role_check CHECK (role IN ('ADMIN', 'READ_ONLY'))
);

CREATE TABLE sessions (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash CHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_sessions_expiry ON sessions(expires_at);

ALTER TABLE hosts ADD COLUMN agent_token_hash CHAR(64);

CREATE TABLE metric_samples (
    id BIGSERIAL PRIMARY KEY,
    host_id BIGINT NOT NULL REFERENCES hosts(id) ON DELETE CASCADE,
    cpu_percent NUMERIC(5, 2) NOT NULL,
    memory_percent NUMERIC(5, 2) NOT NULL,
    disk_percent NUMERIC(5, 2) NOT NULL,
    disk_details JSONB NOT NULL DEFAULT '[]'::jsonb,
    availability_status VARCHAR(16) NOT NULL DEFAULT 'UP',
    sampled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT metric_samples_cpu_check CHECK (cpu_percent BETWEEN 0 AND 100),
    CONSTRAINT metric_samples_memory_check CHECK (memory_percent BETWEEN 0 AND 100),
    CONSTRAINT metric_samples_disk_check CHECK (disk_percent BETWEEN 0 AND 100),
    CONSTRAINT metric_samples_availability_check
        CHECK (availability_status IN ('UP', 'DOWN', 'UNKNOWN'))
);
CREATE INDEX idx_metric_samples_host_sampled
    ON metric_samples(host_id, sampled_at DESC);

ALTER TABLE alert_rules ALTER COLUMN service_id DROP NOT NULL;
ALTER TABLE alert_rules ADD COLUMN host_id BIGINT REFERENCES hosts(id) ON DELETE CASCADE;
ALTER TABLE alert_rules ADD COLUMN cooldown_seconds INTEGER NOT NULL DEFAULT 300;
ALTER TABLE alert_rules DROP CONSTRAINT alert_rules_type_check;
ALTER TABLE alert_rules DROP CONSTRAINT alert_rules_condition_check;
ALTER TABLE alert_rules ADD CONSTRAINT alert_rules_type_check
    CHECK (rule_type IN ('AVAILABILITY', 'CPU', 'RAM', 'DISK'));
ALTER TABLE alert_rules ADD CONSTRAINT alert_rules_condition_check
    CHECK (condition_type IN ('CONSECUTIVE_FAILURES', 'GREATER_THAN'));
ALTER TABLE alert_rules ADD CONSTRAINT alert_rules_target_check
    CHECK (
        (rule_type = 'AVAILABILITY' AND service_id IS NOT NULL AND host_id IS NULL
            AND condition_type = 'CONSECUTIVE_FAILURES') OR
        (rule_type IN ('CPU', 'RAM', 'DISK') AND service_id IS NULL AND host_id IS NOT NULL
            AND condition_type = 'GREATER_THAN')
    );
ALTER TABLE alert_rules ADD CONSTRAINT alert_rules_cooldown_check
    CHECK (cooldown_seconds BETWEEN 0 AND 86400);

DROP INDEX idx_incidents_active_rule_service;
CREATE UNIQUE INDEX idx_incidents_active_rule_target
    ON incidents(rule_id, COALESCE(service_id, 0), COALESCE(host_id, 0))
    WHERE rule_id IS NOT NULL AND status IN ('OPEN', 'ACKNOWLEDGED');

ALTER TABLE incidents ADD COLUMN last_alert_at TIMESTAMPTZ;

CREATE TABLE alert_events (
    id BIGSERIAL PRIMARY KEY,
    incident_id BIGINT NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
    rule_id BIGINT REFERENCES alert_rules(id) ON DELETE SET NULL,
    actor_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    event_type VARCHAR(20) NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT alert_events_type_check
        CHECK (event_type IN ('TRIGGERED', 'REPEATED', 'ACKNOWLEDGED', 'RESOLVED'))
);
CREATE INDEX idx_alert_events_incident_created
    ON alert_events(incident_id, created_at DESC);

COMMIT;
