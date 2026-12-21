-- Alertes (son, vibration, push), abonnements push, messages par commande, fichiers (preuves, photos du colis)
CREATE TABLE alertes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pour TEXT NOT NULL,                 -- client ou equipe
  client_id INTEGER,                  -- destinataire si pour = client
  demande_id INTEGER,
  titre TEXT NOT NULL,
  texte TEXT,
  url TEXT,
  le TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_alertes_client ON alertes(client_id, id);
CREATE INDEX idx_alertes_pour ON alertes(pour, id);

CREATE TABLE push_abonnements (
  endpoint TEXT PRIMARY KEY,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  client_id INTEGER,
  admin_id INTEGER,
  cree_le TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_push_client ON push_abonnements(client_id);
CREATE INDEX idx_push_admin ON push_abonnements(admin_id);

CREATE TABLE messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  demande_id INTEGER NOT NULL REFERENCES demandes(id) ON DELETE CASCADE,
  de TEXT NOT NULL,                   -- client ou equipe
  auteur TEXT,
  texte TEXT NOT NULL,
  le TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_messages_demande ON messages(demande_id, id);

CREATE TABLE fichiers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  demande_id INTEGER NOT NULL REFERENCES demandes(id) ON DELETE CASCADE,
  type TEXT NOT NULL,                 -- preuve ou colis
  cle TEXT NOT NULL,                  -- clé dans R2
  mime TEXT NOT NULL,
  taille INTEGER,
  par TEXT,
  le TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_fichiers_demande ON fichiers(demande_id, type);
