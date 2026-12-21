-- MD Global Market : codes de réinitialisation du mot de passe client
CREATE TABLE reinitialisations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  expire_le TEXT NOT NULL,
  essais INTEGER NOT NULL DEFAULT 0,
  cree_par TEXT,
  cree_le TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_reinit_client ON reinitialisations(client_id);
