-- Apply once on an existing wainah-db (safe: adds columns/tables only, keeps all data).
ALTER TABLE shops ADD COLUMN sign_text TEXT;
ALTER TABLE shops ADD COLUMN sign_file_id TEXT;
ALTER TABLE shops ADD COLUMN sign_unique_id TEXT;
CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, actor TEXT, action TEXT NOT NULL, target TEXT, detail TEXT);
