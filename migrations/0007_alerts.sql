-- When each kind of alert was last sent, so a problem that repeats sends one message an hour, not hundreds.
CREATE TABLE alerts (
  kind TEXT PRIMARY KEY,
  sent_at INTEGER NOT NULL
);
