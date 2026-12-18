-- Keep existing race times and allow the three additional car IDs.
CREATE TABLE expanded_results (
  race_id TEXT NOT NULL REFERENCES races(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  car INTEGER NOT NULL CHECK(car BETWEEN 0 AND 15),
  finish_ms INTEGER NOT NULL CHECK(finish_ms > 0),
  PRIMARY KEY(race_id,user_id)
);
INSERT INTO expanded_results SELECT race_id,user_id,car,finish_ms FROM results;
DROP TABLE results;
ALTER TABLE expanded_results RENAME TO results;
CREATE INDEX results_by_user ON results(user_id);

CREATE TABLE player_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL,
  data TEXT NOT NULL CHECK(json_valid(data)),
  updated_at INTEGER NOT NULL
);
