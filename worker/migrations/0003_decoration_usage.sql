CREATE TABLE decoration_usage (
  day TEXT NOT NULL,
  client_hash TEXT NOT NULL,
  theme_id TEXT NOT NULL,
  placements INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, client_hash, theme_id)
) WITHOUT ROWID;
