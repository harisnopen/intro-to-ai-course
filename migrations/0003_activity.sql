-- One row per learner per day they did something, for the learning streak.
CREATE TABLE activity (
  learner_id TEXT NOT NULL REFERENCES learners(id),
  day TEXT NOT NULL,
  PRIMARY KEY (learner_id, day)
);
