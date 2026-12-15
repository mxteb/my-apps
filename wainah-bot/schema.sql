CREATE TABLE IF NOT EXISTS shops (
  chat_id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  username TEXT,
  maps_url TEXT,
  lat REAL,
  lon REAL,
  status TEXT NOT NULL DEFAULT 'pending', -- active | blocked (pending = legacy, before auto-signup)
  created_at INTEGER NOT NULL,
  phone TEXT,          -- verified Saudi mobile, 9665XXXXXXXX (Telegram contact of the sender)
  verified_at INTEGER  -- when the live location + phone checks passed
);
-- One shop per phone number.
CREATE UNIQUE INDEX IF NOT EXISTS shops_phone ON shops(phone) WHERE phone IS NOT NULL;

CREATE TABLE IF NOT EXISTS requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  customer_name TEXT,
  from_shop INTEGER NOT NULL DEFAULT 0,
  text TEXT,
  photo_file_id TEXT,
  status TEXT NOT NULL DEFAULT 'open', -- open | found | closed
  sent_to INTEGER NOT NULL DEFAULT 0,
  followup_sent INTEGER NOT NULL DEFAULT 0,
  outcome TEXT, -- bought | not_found
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS offers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id INTEGER NOT NULL,
  shop_id INTEGER NOT NULL,
  available INTEGER NOT NULL,
  price TEXT,
  created_at INTEGER NOT NULL,
  UNIQUE (request_id, shop_id)
);

CREATE TABLE IF NOT EXISTS state (
  chat_id INTEGER PRIMARY KEY,
  kind TEXT NOT NULL,
  data TEXT,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT
);
