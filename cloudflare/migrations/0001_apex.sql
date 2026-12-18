CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  credential TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_expiry ON sessions(expires_at);
CREATE TABLE races (
  id TEXT PRIMARY KEY,
  room_code TEXT NOT NULL,
  host_id TEXT NOT NULL REFERENCES users(id),
  track INTEGER NOT NULL CHECK(track BETWEEN 0 AND 7),
  laps INTEGER NOT NULL CHECK(laps BETWEEN 1 AND 3),
  start_at INTEGER NOT NULL
);
CREATE TABLE results (
  race_id TEXT NOT NULL REFERENCES races(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  car INTEGER NOT NULL CHECK(car BETWEEN 0 AND 7),
  finish_ms INTEGER NOT NULL CHECK(finish_ms > 0),
  PRIMARY KEY(race_id,user_id)
);
CREATE INDEX results_by_user ON results(user_id);
