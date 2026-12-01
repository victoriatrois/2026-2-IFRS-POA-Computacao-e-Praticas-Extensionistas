ALTER TABLE events ADD COLUMN auto_assigned_project_count INTEGER;
ALTER TABLE events ADD COLUMN auto_assignment_notice_dismissed BOOLEAN NOT NULL DEFAULT FALSE;
