-- Apply once on an existing wainah-db (safe: adds columns only, keeps all data).
ALTER TABLE requests ADD COLUMN item TEXT;
ALTER TABLE requests ADD COLUMN reminded_at INTEGER;
ALTER TABLE requests ADD COLUMN offers_msg_id INTEGER;
ALTER TABLE requests ADD COLUMN lat REAL;
ALTER TABLE requests ADD COLUMN lon REAL;
ALTER TABLE offers ADD COLUMN price_sar REAL;
ALTER TABLE offers ADD COLUMN quality INTEGER;
ALTER TABLE offers ADD COLUMN warranty_days INTEGER;
ALTER TABLE offers ADD COLUMN hold_status TEXT;
ALTER TABLE offers ADD COLUMN hold_until INTEGER;
