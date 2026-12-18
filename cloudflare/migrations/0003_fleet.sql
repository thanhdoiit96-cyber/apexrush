-- Retain existing results and widen the vehicle range for the five new models.
CREATE TABLE fleet_results (
  race_id TEXT NOT NULL REFERENCES races(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  car INTEGER NOT NULL CHECK(car BETWEEN 0 AND 12),
  finish_ms INTEGER NOT NULL CHECK(finish_ms > 0),
  PRIMARY KEY(race_id,user_id)
);
INSERT INTO fleet_results SELECT race_id,user_id,car,finish_ms FROM results;
DROP TABLE results;
ALTER TABLE fleet_results RENAME TO results;
CREATE INDEX results_by_user ON results(user_id);
