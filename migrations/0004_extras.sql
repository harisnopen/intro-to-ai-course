-- A short welcome from the sponsor, shown and spoken by Mira after a learner enters their code.
ALTER TABLE sponsors ADD COLUMN welcome TEXT;

-- Two-question survey at the end of the course. One answer per learner.
CREATE TABLE feedback (
  learner_id TEXT PRIMARY KEY REFERENCES learners(id),
  rating INTEGER NOT NULL,          -- 1 to 5: how useful was the course
  recommend INTEGER NOT NULL,       -- 1 yes, 0 no
  comment TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

-- "Request codes" form on the page for companies.
CREATE TABLE requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  codes INTEGER,
  message TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
