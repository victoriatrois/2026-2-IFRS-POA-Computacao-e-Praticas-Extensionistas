ALTER TABLE projects ADD COLUMN validation_status VARCHAR(20);
ALTER TABLE projects ADD COLUMN pdf_validation_status VARCHAR(20);
ALTER TABLE projects ADD COLUMN pdf_validation_message TEXT;
ALTER TABLE projects ADD COLUMN video_validation_status VARCHAR(20);
ALTER TABLE projects ADD COLUMN video_validation_message TEXT;

UPDATE projects
SET validation_status = CASE
        WHEN validated = TRUE THEN 'VALIDATED'
        ELSE 'PENDING'
    END,
    pdf_validation_status = CASE
        WHEN validated = TRUE THEN 'VALIDATED'
        ELSE 'PENDING'
    END,
    video_validation_status = CASE
        WHEN validated = TRUE THEN 'VALIDATED'
        ELSE 'PENDING'
    END;

ALTER TABLE projects ALTER COLUMN validation_status SET DEFAULT 'PENDING';
ALTER TABLE projects ALTER COLUMN validation_status SET NOT NULL;
ALTER TABLE projects ALTER COLUMN pdf_validation_status SET DEFAULT 'PENDING';
ALTER TABLE projects ALTER COLUMN pdf_validation_status SET NOT NULL;
ALTER TABLE projects ALTER COLUMN video_validation_status SET DEFAULT 'PENDING';
ALTER TABLE projects ALTER COLUMN video_validation_status SET NOT NULL;

ALTER TABLE projects ADD CONSTRAINT ck_projects_validation_status
    CHECK (validation_status IN ('VALIDATED', 'PENDING', 'REJECTED'));
ALTER TABLE projects ADD CONSTRAINT ck_projects_pdf_validation_status
    CHECK (pdf_validation_status IN ('VALIDATED', 'PENDING', 'REJECTED'));
ALTER TABLE projects ADD CONSTRAINT ck_projects_video_validation_status
    CHECK (video_validation_status IN ('VALIDATED', 'PENDING', 'REJECTED'));
