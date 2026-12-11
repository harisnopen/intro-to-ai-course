-- What each sponsor's learners get: which short courses (a comma-separated list; empty means all three)
-- and the sponsor's own accent colour for buttons and highlights (#RRGGBB; empty means the default indigo).
ALTER TABLE sponsors ADD COLUMN courses TEXT;
ALTER TABLE sponsors ADD COLUMN color TEXT;
