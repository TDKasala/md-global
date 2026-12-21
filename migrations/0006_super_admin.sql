-- Super admin : journal d'activité, présence, installations, blocage de clients
CREATE TABLE journal (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  le TEXT NOT NULL DEFAULT (datetime('now')),
  acteur_type TEXT NOT NULL,          -- admin, client, visiteur
  acteur_id INTEGER,
  acteur_nom TEXT,
  action TEXT NOT NULL,               -- code court, ex. connexion, devis
  detail TEXT,
  ip TEXT
);
CREATE INDEX idx_journal_le ON journal(le);
CREATE INDEX idx_journal_action ON journal(action);

CREATE TABLE evenements_app (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  le TEXT NOT NULL DEFAULT (datetime('now')),
  type TEXT NOT NULL,                 -- installee, ouverte_app, partage
  appareil TEXT NOT NULL,             -- identifiant anonyme de l'appareil
  client_id INTEGER,
  plateforme TEXT
);
CREATE INDEX idx_evt_type ON evenements_app(type, appareil);

ALTER TABLE clients ADD COLUMN actif INTEGER NOT NULL DEFAULT 1;
ALTER TABLE clients ADD COLUMN vu_le TEXT;
ALTER TABLE admins ADD COLUMN vu_le TEXT;
ALTER TABLE sessions ADD COLUMN cree_le TEXT;
ALTER TABLE sessions ADD COLUMN vu_le TEXT;
ALTER TABLE sessions ADD COLUMN appareil TEXT;
ALTER TABLE admin_sessions ADD COLUMN cree_le TEXT;
ALTER TABLE admin_sessions ADD COLUMN vu_le TEXT;
ALTER TABLE admin_sessions ADD COLUMN appareil TEXT;
