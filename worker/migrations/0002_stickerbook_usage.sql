CREATE TABLE stickerbook_usage (
  day TEXT NOT NULL,
  client_hash TEXT NOT NULL,
  theme_id TEXT NOT NULL DEFAULT '',
  opens INTEGER NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 0,
  acquisitions INTEGER NOT NULL DEFAULT 0,
  completions INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, client_hash, theme_id)
) WITHOUT ROWID;
