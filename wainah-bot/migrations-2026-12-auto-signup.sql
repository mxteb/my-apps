-- Apply once on an existing wainah-db (safe: adds columns/index only, keeps all data).
ALTER TABLE shops ADD COLUMN phone TEXT;
ALTER TABLE shops ADD COLUMN verified_at INTEGER;
CREATE UNIQUE INDEX IF NOT EXISTS shops_phone ON shops(phone) WHERE phone IS NOT NULL;
