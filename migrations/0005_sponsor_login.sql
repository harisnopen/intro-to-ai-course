-- Sponsors sign in by email: the address we send their sign-in link to, and the one-time links themselves.
ALTER TABLE sponsors ADD COLUMN email TEXT;
CREATE INDEX sponsors_email ON sponsors(email);

CREATE TABLE sponsor_logins (
  token_hash TEXT PRIMARY KEY,      -- SHA-256 of the token in the emailed link
  sponsor_id TEXT NOT NULL REFERENCES sponsors(id),
  expires_at INTEGER NOT NULL
);
