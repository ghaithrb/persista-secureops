CREATE TABLE hosts (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    hostname VARCHAR(255) NOT NULL,
    ip_address VARCHAR(45),
    environment VARCHAR(50) NOT NULL DEFAULT 'development',
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT hosts_hostname_unique UNIQUE (hostname)
);

CREATE TABLE services (
    id BIGSERIAL PRIMARY KEY,
    host_id BIGINT NOT NULL REFERENCES hosts(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    service_type VARCHAR(10) NOT NULL,
    target VARCHAR(500) NOT NULL,
    port INTEGER,
    labels JSONB NOT NULL DEFAULT '{}'::jsonb,
    check_interval_seconds INTEGER NOT NULL DEFAULT 60,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT services_type_check
        CHECK (service_type IN ('HTTP', 'TCP')),
    CONSTRAINT services_port_check
        CHECK (port IS NULL OR (port BETWEEN 1 AND 65535)),
    CONSTRAINT services_interval_check
        CHECK (check_interval_seconds >= 60)
);

CREATE TABLE probe_results (
    id BIGSERIAL PRIMARY KEY,
    service_id BIGINT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL,
    response_time_ms INTEGER,
    status_code INTEGER,
    error_message TEXT,
    checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT probe_results_status_check
        CHECK (status IN ('UP', 'DOWN', 'ERROR')),
    CONSTRAINT probe_results_response_time_check
        CHECK (response_time_ms IS NULL OR response_time_ms >= 0)
);

CREATE INDEX idx_services_host_id ON services(host_id);
CREATE INDEX idx_probe_results_service_checked
    ON probe_results(service_id, checked_at DESC);