// Journal d'activité : qui a fait quoi, et quand.
export type Acteur = { type: "admin" | "client" | "visiteur"; id?: number | null; nom?: string | null };

export function ipDe(c: any): string | null {
  return c.req.header("cf-connecting-ip") ?? null;
}

// Résumé court de l'appareil, à partir du navigateur.
export function appareilDe(c: any): string {
  const ua = c.req.header("user-agent") ?? "";
  const os = /android/i.test(ua) ? "Android" : /iphone|ipad|ipod/i.test(ua) ? "iPhone" : /windows/i.test(ua) ? "Windows" : /mac os/i.test(ua) ? "Mac" : /linux/i.test(ua) ? "Linux" : "Autre";
  const nav = /edg\//i.test(ua) ? "Edge" : /samsungbrowser/i.test(ua) ? "Samsung" : /opr\/|opera/i.test(ua) ? "Opera" : /chrome|crios/i.test(ua) ? "Chrome" : /firefox|fxios/i.test(ua) ? "Firefox" : /safari/i.test(ua) ? "Safari" : "";
  return nav ? `${os} · ${nav}` : os;
}

export function journalStmt(db: D1Database, c: any, a: Acteur, action: string, detail?: string | null): D1PreparedStatement {
  return db.prepare("INSERT INTO journal (acteur_type, acteur_id, acteur_nom, action, detail, ip) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(a.type, a.id ?? null, a.nom ?? null, action, detail ? detail.slice(0, 300) : null, ipDe(c));
}

export async function journaliser(c: any, a: Acteur, action: string, detail?: string | null) {
  try { await journalStmt(c.env.DB, c, a, action, detail).run(); } catch { /* le journal ne doit jamais bloquer l'app */ }
}

export const ACTIONS: Record<string, string> = {
  inscription: "Inscription",
  connexion: "Connexion",
  connexion_echouee: "Connexion refusée",
  connexion_bloquee: "Connexion d'un compte bloqué",
  deconnexion: "Déconnexion",
  mdp_reinitialise: "Mot de passe réinitialisé",
  mdp_change: "Mot de passe changé",
  profil: "Profil modifié",
  compte_supprime: "Compte supprimé par le client",
  client_supprime: "Client supprimé",
  parametres: "Paramètres modifiés",
  demande: "Nouvelle demande",
  devis: "Devis envoyé",
  paiement: "Paiement enregistré",
  statut: "Statut changé",
  code_client: "Code de réinitialisation créé",
  client_bloque: "Client bloqué",
  client_debloque: "Client débloqué",
  tarifs: "Tarifs ou réglages modifiés",
  admin_ajoute: "Administrateur ajouté",
  admin_etat: "Administrateur activé ou désactivé",
  admin_mdp: "Mot de passe d'un admin changé",
  session_fermee: "Session fermée par le super admin",
  export: "Export de données",
  installation: "Installation de l'app",
  partage: "Partage de l'app",
};
