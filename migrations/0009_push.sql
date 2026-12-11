-- Reminder notifications: the address a learner's browser gave us for sending it a notification.
-- One row per device that turned reminders on. Removed when they turn them off or delete their data.
CREATE TABLE push_subs (
  endpoint TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL REFERENCES learners(id),
  lang TEXT NOT NULL DEFAULT 'en',
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  last_sent INTEGER
);
CREATE INDEX push_subs_learner ON push_subs(learner_id);
