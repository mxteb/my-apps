-- Apply once on an existing wainah-db (safe: adds columns only, keeps all data).
ALTER TABLE shops ADD COLUMN paused_until INTEGER;
ALTER TABLE shops ADD COLUMN asleep INTEGER DEFAULT 0;
ALTER TABLE shops ADD COLUMN reverify_due INTEGER;
ALTER TABLE shops ADD COLUMN misses INTEGER DEFAULT 0;
