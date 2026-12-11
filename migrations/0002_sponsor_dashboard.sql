-- Each sponsor gets a private, read-only dashboard link: /sponsor/<dashboard_token>
ALTER TABLE sponsors ADD COLUMN dashboard_token TEXT;
UPDATE sponsors SET dashboard_token = lower(hex(randomblob(16))) WHERE dashboard_token IS NULL;
CREATE UNIQUE INDEX sponsors_dashboard_token ON sponsors(dashboard_token);
