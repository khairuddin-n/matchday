CREATE TABLE IF NOT EXISTS subs (
  endpoint TEXT PRIMARY KEY,
  sub TEXT NOT NULL,
  team TEXT NOT NULL,
  comps TEXT NOT NULL,
  prefs TEXT NOT NULL,
  name TEXT,
  created INTEGER
);
CREATE INDEX IF NOT EXISTS subs_team ON subs (team);
CREATE TABLE IF NOT EXISTS state (
  event TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  text TEXT NOT NULL,
  contact TEXT,
  meta TEXT,
  who TEXT,
  created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS feedback_created ON feedback (created);
