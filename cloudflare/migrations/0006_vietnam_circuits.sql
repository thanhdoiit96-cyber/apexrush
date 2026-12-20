-- Keep race IDs and finish times. Rebuild the parent and its referencing
-- table together so foreign keys remain enabled during the migration.
CREATE TABLE expanded_races (
  id TEXT PRIMARY KEY,
  room_code TEXT NOT NULL,
  host_id TEXT NOT NULL REFERENCES users(id),
  track INTEGER NOT NULL CHECK(track BETWEEN 0 AND 10),
  laps INTEGER NOT NULL CHECK(laps BETWEEN 1 AND 3),
  start_at INTEGER NOT NULL
);
INSERT INTO expanded_races SELECT id,room_code,host_id,track,laps,start_at FROM races;
CREATE TABLE expanded_results (
  race_id TEXT NOT NULL REFERENCES expanded_races(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  car INTEGER NOT NULL CHECK(car BETWEEN 0 AND 23),
  finish_ms INTEGER NOT NULL CHECK(finish_ms > 0),
  PRIMARY KEY(race_id,user_id)
);
INSERT INTO expanded_results SELECT race_id,user_id,car,finish_ms FROM results;
DROP TABLE results;
DROP TABLE races;
ALTER TABLE expanded_races RENAME TO races;
ALTER TABLE expanded_results RENAME TO results;
CREATE INDEX results_by_user ON results(user_id);
