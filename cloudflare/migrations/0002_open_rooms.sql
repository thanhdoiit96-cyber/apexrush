-- Short-lived directory only. RaceRoom still authorizes every join.
CREATE TABLE open_rooms (
  code TEXT PRIMARY KEY,
  match_id TEXT NOT NULL,
  track INTEGER NOT NULL,
  laps INTEGER NOT NULL,
  host_name TEXT NOT NULL,
  members TEXT NOT NULL,
  valid_until INTEGER NOT NULL
);
CREATE INDEX open_rooms_expiry ON open_rooms(valid_until);
