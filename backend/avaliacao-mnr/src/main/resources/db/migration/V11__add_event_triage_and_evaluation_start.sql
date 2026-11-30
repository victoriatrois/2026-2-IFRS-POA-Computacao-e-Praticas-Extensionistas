ALTER TABLE events ADD COLUMN triage_status VARCHAR(20);
ALTER TABLE events ADD COLUMN evaluation_start_at TIMESTAMP WITH TIME ZONE;

UPDATE events
SET triage_status = CASE
    WHEN EXISTS (SELECT 1 FROM projects WHERE projects.event_id = events.id)
        THEN 'COMPLETED'
    ELSE 'NOT_STARTED'
END;

ALTER TABLE events ALTER COLUMN triage_status SET DEFAULT 'NOT_STARTED';
ALTER TABLE events ALTER COLUMN triage_status SET NOT NULL;
ALTER TABLE events ADD CONSTRAINT ck_events_triage_status
    CHECK (triage_status IN ('NOT_STARTED', 'PROCESSING', 'COMPLETED', 'FAILED'));
