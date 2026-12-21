-- MD Global Market, étape 1 : clients et sessions
CREATE TABLE clients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL,
  post_nom TEXT NOT NULL,
  telephone TEXT NOT NULL UNIQUE,      -- format +243XXXXXXXXX
  email TEXT,
  ville TEXT,                          -- Lubumbashi, Kolwezi, Kipushi
  mot_de_passe TEXT NOT NULL,          -- pbkdf2$iterations$sel$hash
  cree_le TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,                 -- jeton aléatoire
  client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  expire_le TEXT NOT NULL
);
CREATE INDEX idx_sessions_client ON sessions(client_id);
