BEGIN;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM users) OR
       EXISTS (SELECT 1 FROM metric_samples) OR
       EXISTS (SELECT 1 FROM alert_events) OR
       EXISTS (SELECT 1 FROM alert_rules WHERE rule_type <> 'AVAILABILITY') OR
       EXISTS (SELECT 1 FROM hosts WHERE agent_token_hash IS NOT NULL) THEN
        RAISE EXCEPTION 'Cannot roll back migration 003 while its data is in use';
    END IF;
END
$$;

DROP TABLE alert_events;
ALTER TABLE incidents DROP COLUMN last_alert_at;
DROP INDEX idx_incidents_active_rule_target;
CREATE UNIQUE INDEX idx_incidents_active_rule_service
    ON incidents(rule_id, service_id)
    WHERE status IN ('OPEN', 'ACKNOWLEDGED');

ALTER TABLE alert_rules DROP CONSTRAINT alert_rules_cooldown_check;
ALTER TABLE alert_rules DROP CONSTRAINT alert_rules_target_check;
ALTER TABLE alert_rules DROP CONSTRAINT alert_rules_condition_check;
ALTER TABLE alert_rules DROP CONSTRAINT alert_rules_type_check;
ALTER TABLE alert_rules DROP COLUMN cooldown_seconds;
ALTER TABLE alert_rules DROP COLUMN host_id;
ALTER TABLE alert_rules ALTER COLUMN service_id SET NOT NULL;
ALTER TABLE alert_rules ADD CONSTRAINT alert_rules_type_check
    CHECK (rule_type IN ('AVAILABILITY'));
ALTER TABLE alert_rules ADD CONSTRAINT alert_rules_condition_check
    CHECK (condition_type IN ('CONSECUTIVE_FAILURES'));

DROP TABLE metric_samples;
ALTER TABLE hosts DROP COLUMN agent_token_hash;
DROP TABLE sessions;
DROP TABLE users;

COMMIT;
