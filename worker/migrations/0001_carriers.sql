-- Carrier IDs registered by app users. Nothing else is stored (no IPs, devices or accounts).
CREATE TABLE IF NOT EXISTS carriers (
  id TEXT PRIMARY KEY,
  last_seen INTEGER NOT NULL -- unix seconds
);
CREATE INDEX IF NOT EXISTS carriers_last_seen ON carriers (last_seen);
