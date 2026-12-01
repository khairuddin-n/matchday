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
