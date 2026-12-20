-- Public links contain a random alias, never the account ID or session.
CREATE TABLE invite_codes (
  owner TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE
);
CREATE TABLE referrals (
  friend TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  qualified INTEGER NOT NULL DEFAULT 0,
  receipt TEXT UNIQUE,
  CHECK (friend <> owner)
);
CREATE INDEX referral_status ON referrals(owner,qualified,receipt);
