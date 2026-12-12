-- The admin dashboard: request statuses, a short log of events, and the result of each health check.
ALTER TABLE requests ADD COLUMN status TEXT NOT NULL DEFAULT 'new';   -- new, replied or sponsor
ALTER TABLE requests ADD COLUMN sponsor_id TEXT;                      -- set when the request became a sponsor

CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL DEFAULT (unixepoch()),
  kind TEXT NOT NULL,               -- what happened, e.g. request, sponsor, codes, daily, reminders, alert
  tone TEXT NOT NULL,               -- ok, info or bad
  vars TEXT NOT NULL DEFAULT '{}'   -- the details, as JSON; never anything a learner typed
);
CREATE INDEX events_at ON events(at);

CREATE TABLE checks (
  name TEXT PRIMARY KEY,
  state TEXT NOT NULL,              -- ok, bad or off (not set up)
  at INTEGER NOT NULL,
  detail TEXT NOT NULL
);
