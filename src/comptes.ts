// Suppression définitive d'un compte client et de ses données.

// Une commande payée ou dont le colis est chez MD doit d'abord être livrée ou annulée.
export async function commandeEnCours(db: D1Database, clientId: number): Promise<string | null> {
  const r = await db.prepare(
    `SELECT id FROM demandes WHERE client_id = ? AND statut NOT IN ('livree', 'annulee')
     AND NOT (site != 'shein' AND statut IN ('recue', 'devis')) LIMIT 1`
  ).bind(clientId).first<{ id: number }>();
  return r ? `MD-${1000 + r.id}` : null;
}

export function supprimerClientStmts(db: D1Database, id: number): D1PreparedStatement[] {
  const sous = "SELECT id FROM demandes WHERE client_id = ?";
  return [
    db.prepare(`DELETE FROM paiements WHERE demande_id IN (${sous})`).bind(id),
    db.prepare(`DELETE FROM articles WHERE demande_id IN (${sous})`).bind(id),
    db.prepare(`DELETE FROM historique WHERE demande_id IN (${sous})`).bind(id),
    db.prepare(`DELETE FROM messages WHERE demande_id IN (${sous})`).bind(id),
    db.prepare(`DELETE FROM fichiers WHERE demande_id IN (${sous})`).bind(id),
    db.prepare("DELETE FROM alertes WHERE client_id = ? OR demande_id IN (SELECT id FROM demandes WHERE client_id = ?)").bind(id, id),
    db.prepare("DELETE FROM push_abonnements WHERE client_id = ?").bind(id),
    db.prepare("DELETE FROM demandes WHERE client_id = ?").bind(id),
    db.prepare("DELETE FROM sessions WHERE client_id = ?").bind(id),
    db.prepare("DELETE FROM reinitialisations WHERE client_id = ?").bind(id),
    db.prepare("UPDATE evenements_app SET client_id = NULL WHERE client_id = ?").bind(id),
    db.prepare("UPDATE journal SET acteur_nom = 'Compte supprimé', ip = NULL WHERE acteur_type = 'client' AND acteur_id = ?").bind(id),
    db.prepare("DELETE FROM clients WHERE id = ?").bind(id),
  ];
}
