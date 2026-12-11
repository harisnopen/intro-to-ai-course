-- Companies that buy codes and gift them to their customers.
CREATE TABLE sponsors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  logo_url TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

-- One row per access code. A code is the learner's only credential.
CREATE TABLE codes (
  code TEXT PRIMARY KEY,
  sponsor_id TEXT NOT NULL REFERENCES sponsors(id),
  batch TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  redeemed_at INTEGER
);
CREATE INDEX codes_sponsor ON codes(sponsor_id);

-- Created the first time a code is entered.
CREATE TABLE learners (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE REFERENCES codes(code),
  sponsor_id TEXT NOT NULL REFERENCES sponsors(id),
  name TEXT,
  prefs TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  last_seen INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL REFERENCES learners(id),
  expires_at INTEGER NOT NULL
);

-- item looks like "m3.lesson", "m3.task", "m3.playground".
CREATE TABLE progress (
  learner_id TEXT NOT NULL REFERENCES learners(id),
  item TEXT NOT NULL,
  score INTEGER,
  done_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (learner_id, item)
);

-- Daily AI allowance per learner.
CREATE TABLE ai_usage (
  learner_id TEXT NOT NULL,
  day TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (learner_id, day)
);

-- Slows down guessing of codes: attempts per address per minute.
CREATE TABLE redeem_attempts (
  ip TEXT NOT NULL,
  minute INTEGER NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (ip, minute)
);
