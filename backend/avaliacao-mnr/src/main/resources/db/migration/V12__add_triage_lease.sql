ALTER TABLE events ADD COLUMN triage_heartbeat_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE events ADD COLUMN triage_attempt_id VARCHAR(36);

UPDATE events SET triage_status = 'FAILED' WHERE triage_status = 'PROCESSING';
