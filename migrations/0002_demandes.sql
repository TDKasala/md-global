-- MD Global Market, étape 2 : demandes, articles, tarifs, historique
CREATE TABLE tarifs (
  service TEXT NOT NULL,            -- 'shein' ou 'chine' (Alibaba et Pinduoduo)
  ville TEXT NOT NULL,
  prix_kg REAL NOT NULL,            -- USD par kilo
  livraison_domicile REAL,          -- USD, NULL = à définir
  PRIMARY KEY (service, ville)
);
INSERT INTO tarifs (service, ville, prix_kg) VALUES
  ('shein', 'Lubumbashi', 12), ('shein', 'Kolwezi', 14), ('shein', 'Kipushi', 12),
  ('chine', 'Lubumbashi', 22), ('chine', 'Kolwezi', 24), ('chine', 'Kipushi', 22);

CREATE TABLE demandes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id INTEGER NOT NULL REFERENCES clients(id),
  site TEXT NOT NULL,               -- shein, alibaba, pinduoduo
  ville TEXT NOT NULL,
  mode TEXT NOT NULL,               -- retrait, domicile
  ref_shein TEXT,                   -- numéro de commande Shein
  note TEXT,                        -- message du client
  poids_g INTEGER,                  -- saisi par l'admin
  prix_articles REAL,               -- USD, saisi par l'admin (Alibaba / Pinduoduo)
  frais_livraison REAL,
  total REAL,
  statut TEXT NOT NULL DEFAULT 'recue',
  cree_le TEXT NOT NULL DEFAULT (datetime('now')),
  maj_le TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_demandes_client ON demandes(client_id, id DESC);
CREATE INDEX idx_demandes_statut ON demandes(statut);

CREATE TABLE articles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  demande_id INTEGER NOT NULL REFERENCES demandes(id) ON DELETE CASCADE,
  lien TEXT NOT NULL,
  options TEXT,                     -- taille, couleur
  quantite INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX idx_articles_demande ON articles(demande_id);

CREATE TABLE historique (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  demande_id INTEGER NOT NULL REFERENCES demandes(id) ON DELETE CASCADE,
  statut TEXT NOT NULL,
  note TEXT,
  par TEXT,                         -- 'client' ou nom de l'admin
  le TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_historique_demande ON historique(demande_id);
