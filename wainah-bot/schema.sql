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
  verified_at INTEGER, -- when the phone + sign photo + live location checks passed
  sign_text TEXT,      -- shop name read from the storefront sign photo
  sign_file_id TEXT,
  sign_unique_id TEXT,
  paused_until INTEGER,      -- /close: no requests until this time
  asleep INTEGER DEFAULT 0,  -- 1 = paused for not answering, 2 = paused until location re-verified
  reverify_due INTEGER,      -- deadline for the 90-day live-location re-check
  misses INTEGER DEFAULT 0   -- said «عندي» but the customer didn't find it (admin-only stat)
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
  created_at INTEGER NOT NULL,
  item TEXT,             -- clean item name read by the AI (weekly report)
  reminded_at INTEGER,   -- when the shops were reminded
  offers_msg_id INTEGER, -- the one offers message in the customer's chat
  lat REAL,              -- customer location, only if they asked for distances
  lon REAL
);

CREATE TABLE IF NOT EXISTS offers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id INTEGER NOT NULL,
  shop_id INTEGER NOT NULL,
  available INTEGER NOT NULL,
  price TEXT,
  created_at INTEGER NOT NULL,
  price_sar REAL,
  quality INTEGER,       -- 1 original | 2 aftermarket | 3 used
  warranty_days INTEGER, -- 0 = none
  hold_status TEXT,      -- pending | confirmed | declined | cancelled | expired | done
  hold_until INTEGER,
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

CREATE TABLE IF NOT EXISTS audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  actor TEXT,
  action TEXT NOT NULL,
  target TEXT,
  detail TEXT
);
