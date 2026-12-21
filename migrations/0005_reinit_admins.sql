-- Codes de réinitialisation pour les administrateurs
CREATE TABLE reinit_admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  expire_le TEXT NOT NULL,
  essais INTEGER NOT NULL DEFAULT 0,
  cree_par TEXT,
  cree_le TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_reinit_admin ON reinit_admins(admin_id);
