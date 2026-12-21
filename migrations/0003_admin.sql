-- MD Global Market, étape 3 : administrateurs, paiements, réglages
CREATE TABLE admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL,
  telephone TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'admin',   -- super_admin ou admin
  actif INTEGER NOT NULL DEFAULT 1,
  mot_de_passe TEXT NOT NULL,
  cree_le TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE admin_sessions (
  id TEXT PRIMARY KEY,
  admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  expire_le TEXT NOT NULL
);

CREATE TABLE paiements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  demande_id INTEGER NOT NULL REFERENCES demandes(id) ON DELETE CASCADE,
  montant REAL NOT NULL,
  devise TEXT NOT NULL,                  -- USD ou CDF
  moyen TEXT NOT NULL,                   -- M-Pesa, Orange Money, Airtel Money, Cash
  reference TEXT,
  admin_id INTEGER REFERENCES admins(id),
  le TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_paiements_demande ON paiements(demande_id);

CREATE TABLE reglages (
  cle TEXT PRIMARY KEY,
  valeur TEXT
);
INSERT INTO reglages (cle, valeur) VALUES
  ('adresse_afrique_sud', ''),
  ('instructions_paiement', ''),
  ('taux_cdf', '');
