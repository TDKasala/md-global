import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { hacherMotDePasse, verifierMotDePasse, nouveauJeton } from "./auth";
import { normaliserTelephone, afficherTelephone } from "./phone";
import * as V from "./views";
import { commandes, libelleStatut, numero } from "./commandes";
import { admin, telAdmin, ouvrirSessionAdmin } from "./admin";
import { pwa } from "./pwa";
import { landing } from "./landing";
import { journaliser, journalStmt, appareilDe } from "./journal";
import { commandeEnCours, supprimerClientStmts } from "./comptes";
import { clesVapid, enregistrerAbonnement } from "./alertes";
import { suivi, clesFichiersClient } from "./suivi";
import { conditions, confidentialite } from "./legal";

type Env = { DB: D1Database; FICHIERS: R2Bucket; SUPER_ADMIN_TEL?: string };
type Vars = { client: V.Client | null };
const app = new Hono<{ Bindings: Env; Variables: Vars }>();

const COOKIE = "md_session";
const DUREE_JOURS = 30;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Logo, icônes, manifeste et service worker : servis sans session.
app.route("/", pwa);

// Bloque les formulaires envoyés depuis un autre site.
app.use("*", async (c, next) => {
  if (c.req.method === "POST") {
    const origin = c.req.header("origin");
    if (origin && origin !== new URL(c.req.url).origin) return c.text("Requête refusée", 403);
  }
  await next();
});

// Charge le client connecté, s'il y en a un.
app.use("*", async (c, next) => {
  c.set("client", null);
  const jeton = getCookie(c, COOKIE);
  if (jeton) {
    const row = await c.env.DB.prepare(
      `SELECT c.id, c.nom, c.post_nom, c.telephone, c.email, c.ville FROM sessions s
       JOIN clients c ON c.id = s.client_id WHERE s.id = ? AND s.expire_le > datetime('now') AND c.actif = 1`
    ).bind(jeton).first<V.Client>();
    if (row) {
      c.set("client", row);
      // Présence : au plus une écriture toutes les 5 minutes.
      c.executionCtx.waitUntil(c.env.DB.batch([
        c.env.DB.prepare("UPDATE sessions SET vu_le = datetime('now') WHERE id = ? AND (vu_le IS NULL OR vu_le < datetime('now', '-5 minutes'))").bind(jeton),
        c.env.DB.prepare("UPDATE clients SET vu_le = datetime('now') WHERE id = ? AND (vu_le IS NULL OR vu_le < datetime('now', '-5 minutes'))").bind(row.id),
      ]).catch(() => {}));
    }
  }
  await next();
});

async function ouvrirSession(c: any, clientId: number) {
  const jeton = nouveauJeton();
  await c.env.DB.prepare(`INSERT INTO sessions (id, client_id, expire_le, cree_le, vu_le, appareil) VALUES (?, ?, datetime('now', ?), datetime('now'), datetime('now'), ?)`)
    .bind(jeton, clientId, `+${DUREE_JOURS} days`, appareilDe(c)).run();
  setCookie(c, COOKIE, jeton, {
    httpOnly: true, secure: new URL(c.req.url).protocol === "https:", sameSite: "Lax", path: "/", maxAge: DUREE_JOURS * 86400,
  });
}

const txt = (v: unknown) => (typeof v === "string" ? v.trim() : "");

// Pages réservées aux clients connectés.
const prive = ["/profil", "/profil/mot-de-passe", "/profil/supprimer", "/commandes", "/commandes/*", "/shein", "/lien/*"];
for (const p of prive) {
  app.use(p, async (c, next) => {
    if (!c.get("client")) return c.redirect("/connexion");
    await next();
  });
}

app.get("/inscription", (c) => (c.get("client") ? c.redirect("/") : c.html(V.inscription())));

app.post("/inscription", async (c) => {
  const f = await c.req.parseBody();
  const v = { nom: txt(f.nom), post_nom: txt(f.post_nom), telephone: txt(f.telephone), email: txt(f.email) };
  const mdp = typeof f.mot_de_passe === "string" ? f.mot_de_passe : "";
  const err: string[] = [];
  if (!v.nom) err.push("Le nom est obligatoire.");
  if (!v.post_nom) err.push("Le post-nom est obligatoire.");
  const tel = normaliserTelephone(v.telephone);
  if (!tel) err.push("Numéro invalide : entrez un numéro congolais, par exemple 81 234 5678.");
  if (v.email && !EMAIL_RE.test(v.email)) err.push("L'email n'est pas valide.");
  if (mdp.length < 6) err.push("Le mot de passe doit avoir au moins 6 caractères.");
  if (err.length) return c.html(V.inscription(err, v), 400);

  const existe = await c.env.DB.prepare("SELECT id FROM clients WHERE telephone = ?").bind(tel).first();
  if (existe) return c.html(V.inscription(["Ce numéro a déjà un compte. Connectez-vous."], v), 409);

  const res = await c.env.DB.prepare(
    "INSERT INTO clients (nom, post_nom, telephone, email, mot_de_passe) VALUES (?, ?, ?, ?, ?) RETURNING id"
  ).bind(v.nom, v.post_nom, tel, v.email || null, await hacherMotDePasse(mdp)).first<{ id: number }>();
  await ouvrirSession(c, res!.id);
  await journaliser(c, { type: "client", id: res!.id, nom: `${v.nom} ${v.post_nom}` }, "inscription", tel);
  return c.redirect("/");
});

app.get("/connexion", (c) => (c.get("client") ? c.redirect("/") : c.html(V.connexion())));

app.post("/connexion", async (c) => {
  const f = await c.req.parseBody();
  const saisie = txt(f.telephone);
  const mdp = typeof f.mot_de_passe === "string" ? f.mot_de_passe : "";
  // Un seul bouton : un administrateur actif est envoyé vers son tableau de bord.
  const telA = telAdmin(saisie);
  if (telA) {
    const a = await c.env.DB.prepare("SELECT id, nom, mot_de_passe FROM admins WHERE telephone = ? AND actif = 1").bind(telA).first<{ id: number; nom: string; mot_de_passe: string }>();
    if (a && (await verifierMotDePasse(mdp, a.mot_de_passe))) {
      await ouvrirSessionAdmin(c, a.id);
      await journaliser(c, { type: "admin", id: a.id, nom: a.nom }, "connexion");
      return c.redirect("/admin");
    }
    if (a) {
      await journaliser(c, { type: "admin", id: a.id, nom: a.nom }, "connexion_echouee", "Mauvais mot de passe");
      return c.html(V.connexion(["Numéro ou mot de passe incorrect."], saisie), 401);
    }
  }
  const tel = normaliserTelephone(saisie);
  const row = tel
    ? await c.env.DB.prepare("SELECT id, nom, post_nom, actif, mot_de_passe FROM clients WHERE telephone = ?").bind(tel).first<{ id: number; nom: string; post_nom: string; actif: number; mot_de_passe: string }>()
    : null;
  if (!row || !(await verifierMotDePasse(mdp, row.mot_de_passe))) {
    if (row) await journaliser(c, { type: "client", id: row.id, nom: `${row.nom} ${row.post_nom}` }, "connexion_echouee", "Mauvais mot de passe");
    return c.html(V.connexion(["Numéro ou mot de passe incorrect."], saisie), 401);
  }
  if (!row.actif) {
    await journaliser(c, { type: "client", id: row.id, nom: `${row.nom} ${row.post_nom}` }, "connexion_bloquee");
    return c.html(V.connexion(["Ce compte est suspendu. Contactez le bureau MD Global."], saisie), 403);
  }
  await ouvrirSession(c, row.id);
  await journaliser(c, { type: "client", id: row.id, nom: `${row.nom} ${row.post_nom}` }, "connexion");
  return c.redirect("/");
});

// Mot de passe oublié : le client saisit le code donné par l'équipe MD.
app.get("/mot-de-passe-oublie", (c) => (c.get("client") ? c.redirect("/") : c.html(V.motDePasseOublie())));
app.post("/mot-de-passe-oublie", async (c) => {
  const f = await c.req.parseBody();
  const saisie = txt(f.telephone), code = txt(f.code);
  const mdp = typeof f.mot_de_passe === "string" ? f.mot_de_passe : "";
  if (mdp.length < 6) return c.html(V.motDePasseOublie(["Le mot de passe doit avoir au moins 6 caractères."], saisie), 400);
  const refus = () => c.html(V.motDePasseOublie(["Numéro ou code incorrect, ou code expiré. Demandez un nouveau code au bureau MD."], saisie), 400);
  if (!/^\d{6}$/.test(code)) return refus();
  const db = c.env.DB;
  // Administrateur : code donné par le super admin (ou par l'équipe technique).
  const telA = telAdmin(saisie);
  if (telA) {
    const ra = await db.prepare(
      `SELECT r.id, r.admin_id, r.code_hash, r.essais FROM reinit_admins r JOIN admins a ON a.id = r.admin_id
       WHERE a.telephone = ? AND a.actif = 1 AND r.expire_le > datetime('now') ORDER BY r.id DESC LIMIT 1`
    ).bind(telA).first<{ id: number; admin_id: number; code_hash: string; essais: number }>();
    if (ra) {
      if (ra.essais >= 5) return refus();
      if (!(await verifierMotDePasse(code, ra.code_hash))) {
        await db.prepare("UPDATE reinit_admins SET essais = essais + 1 WHERE id = ?").bind(ra.id).run();
        return refus();
      }
      if (mdp.length < 8) return c.html(V.motDePasseOublie(["Pour un administrateur, le mot de passe doit avoir au moins 8 caractères."], saisie), 400);
      await db.batch([
        db.prepare("UPDATE admins SET mot_de_passe = ? WHERE id = ?").bind(await hacherMotDePasse(mdp), ra.admin_id),
        db.prepare("DELETE FROM reinit_admins WHERE admin_id = ?").bind(ra.admin_id),
        db.prepare("DELETE FROM admin_sessions WHERE admin_id = ?").bind(ra.admin_id),
      ]);
      await ouvrirSessionAdmin(c, ra.admin_id);
      await journaliser(c, { type: "admin", id: ra.admin_id }, "mdp_reinitialise", "Avec un code");
      return c.redirect("/admin");
    }
  }
  const tel = normaliserTelephone(saisie);
  if (!tel) return refus();
  const r = await db.prepare(
    `SELECT r.id, r.client_id, r.code_hash, r.essais FROM reinitialisations r JOIN clients c ON c.id = r.client_id
     WHERE c.telephone = ? AND r.expire_le > datetime('now') ORDER BY r.id DESC LIMIT 1`
  ).bind(tel).first<{ id: number; client_id: number; code_hash: string; essais: number }>();
  if (!r || r.essais >= 5) return refus();
  if (!(await verifierMotDePasse(code, r.code_hash))) {
    await db.prepare("UPDATE reinitialisations SET essais = essais + 1 WHERE id = ?").bind(r.id).run();
    return refus();
  }
  await db.batch([
    db.prepare("UPDATE clients SET mot_de_passe = ? WHERE id = ?").bind(await hacherMotDePasse(mdp), r.client_id),
    db.prepare("DELETE FROM reinitialisations WHERE client_id = ?").bind(r.client_id),
    db.prepare("DELETE FROM sessions WHERE client_id = ?").bind(r.client_id),
  ]);
  await ouvrirSession(c, r.client_id);
  await journaliser(c, { type: "client", id: r.client_id }, "mdp_reinitialise", "Avec un code");
  return c.redirect("/");
});

app.post("/deconnexion", async (c) => {
  const jeton = getCookie(c, COOKIE);
  if (jeton) await c.env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(jeton).run();
  const cl = c.get("client");
  if (cl) await journaliser(c, { type: "client", id: cl.id, nom: `${cl.nom} ${cl.post_nom}` }, "deconnexion");
  deleteCookie(c, COOKIE, { path: "/" });
  return c.redirect("/connexion");
});

app.get("/", async (c) => {
  const cl = c.get("client");
  if (cl) return c.html(V.accueil(cl));
  const [{ results }, taux] = await Promise.all([
    c.env.DB.prepare("SELECT service, ville, prix_kg FROM tarifs").all<{ service: string; ville: string; prix_kg: number }>(),
    c.env.DB.prepare("SELECT valeur FROM reglages WHERE cle = 'taux_cdf'").first<{ valeur: string | null }>(),
  ]);
  return c.html(landing(results, false, Number(taux?.valeur) || 0));
});
app.route("/", commandes);
app.route("/", admin);
app.route("/", suivi);
app.get("/conditions", (c) => c.html(conditions(!!c.get("client"))));
app.get("/confidentialite", (c) => c.html(confidentialite(!!c.get("client"))));

app.get("/profil", (c) => {
  const cl = c.get("client")!;
  return c.html(V.profil(cl, afficherTelephone(cl.telephone), { ok: c.req.query("ok") ? "Modifications enregistrées." : undefined }));
});

app.post("/profil", async (c) => {
  const cl = c.get("client")!;
  const f = await c.req.parseBody();
  const nom = txt(f.nom), post_nom = txt(f.post_nom), email = txt(f.email), ville = txt(f.ville);
  const err: string[] = [];
  if (!nom) err.push("Le nom est obligatoire.");
  if (!post_nom) err.push("Le post-nom est obligatoire.");
  if (email && !EMAIL_RE.test(email)) err.push("L'email n'est pas valide.");
  if (ville && !(V.VILLES as readonly string[]).includes(ville)) err.push("Ville non desservie.");
  if (err.length) return c.html(V.profil({ ...cl, nom, post_nom, email, ville }, afficherTelephone(cl.telephone), { err }), 400);
  await c.env.DB.prepare("UPDATE clients SET nom = ?, post_nom = ?, email = ?, ville = ? WHERE id = ?")
    .bind(nom, post_nom, email || null, ville || null, cl.id).run();
  await journaliser(c, { type: "client", id: cl.id, nom: `${nom} ${post_nom}` }, "profil");
  return c.redirect("/profil?ok=1");
});

app.post("/profil/mot-de-passe", async (c) => {
  const cl = c.get("client")!;
  const f = await c.req.parseBody();
  const actuel = typeof f.actuel === "string" ? f.actuel : "";
  const nouveau = typeof f.nouveau === "string" ? f.nouveau : "";
  const row = await c.env.DB.prepare("SELECT mot_de_passe FROM clients WHERE id = ?").bind(cl.id).first<{ mot_de_passe: string }>();
  const tel = afficherTelephone(cl.telephone);
  if (!row || !(await verifierMotDePasse(actuel, row.mot_de_passe))) return c.html(V.profil(cl, tel, { err: ["Le mot de passe actuel est incorrect."] }), 400);
  if (nouveau.length < 6) return c.html(V.profil(cl, tel, { err: ["Le nouveau mot de passe doit avoir au moins 6 caractères."] }), 400);
  await c.env.DB.prepare("UPDATE clients SET mot_de_passe = ? WHERE id = ?").bind(await hacherMotDePasse(nouveau), cl.id).run();
  // Déconnecte les autres appareils, garde la session actuelle.
  await c.env.DB.prepare("DELETE FROM sessions WHERE client_id = ? AND id != ?").bind(cl.id, getCookie(c, COOKIE) ?? "").run();
  await journaliser(c, { type: "client", id: cl.id, nom: `${cl.nom} ${cl.post_nom}` }, "mdp_change");
  return c.redirect("/profil?ok=1");
});

// Le client supprime son compte et toutes ses données, après son mot de passe.
app.post("/profil/supprimer", async (c) => {
  const cl = c.get("client")!;
  const f = await c.req.parseBody();
  const mdp = typeof f.mdp_suppr === "string" ? f.mdp_suppr : "";
  const tel = afficherTelephone(cl.telephone);
  const row = await c.env.DB.prepare("SELECT mot_de_passe FROM clients WHERE id = ?").bind(cl.id).first<{ mot_de_passe: string }>();
  if (!row || !(await verifierMotDePasse(mdp, row.mot_de_passe))) return c.html(V.profil(cl, tel, { err: ["Mot de passe incorrect. Le compte n'a pas été supprimé."] }), 400);
  const enCours = await commandeEnCours(c.env.DB, cl.id);
  if (enCours) return c.html(V.profil(cl, tel, { err: [`Votre commande ${enCours} est en cours. Elle doit être livrée ou annulée avant de supprimer le compte.`] }), 400);
  const cles = await clesFichiersClient(c.env.DB, cl.id);
  await c.env.DB.batch([...supprimerClientStmts(c.env.DB, cl.id), journalStmt(c.env.DB, c, { type: "client", id: cl.id, nom: "Compte supprimé" }, "compte_supprime")]);
  if (cles.length) await c.env.FICHIERS.delete(cles);
  deleteCookie(c, COOKIE, { path: "/" });
  return c.html(V.page("Compte supprimé", `<h1>Compte supprimé</h1><p class="sub">Votre compte et vos commandes ont été effacés. Merci d'avoir utilisé MD Global Market.</p><a class="btn" href="/">Retour à l'accueil</a>`));
});

// Événements de l'app : installation, ouverture depuis l'écran d'accueil, partage.
app.post("/api/evt", async (c) => {
  let b: any = {};
  try { b = await c.req.json(); } catch { return c.body(null, 400); }
  const type = typeof b.type === "string" ? b.type : "";
  const appareil = typeof b.appareil === "string" && /^[a-z0-9-]{8,40}$/i.test(b.appareil) ? b.appareil : null;
  if (!appareil || !["installee", "ouverte_app", "partage"].includes(type)) return c.body(null, 400);
  const db = c.env.DB;
  const cl = c.get("client");
  // Une installation par appareil, une ouverture par appareil et par jour, 20 partages par jour au plus.
  const deja = type === "installee"
    ? await db.prepare("SELECT 1 FROM evenements_app WHERE type = 'installee' AND appareil = ?").bind(appareil).first()
    : type === "ouverte_app"
      ? await db.prepare("SELECT 1 FROM evenements_app WHERE type = 'ouverte_app' AND appareil = ? AND le > datetime('now', 'start of day')").bind(appareil).first()
      : (await db.prepare("SELECT COUNT(*) AS n FROM evenements_app WHERE type = 'partage' AND appareil = ? AND le > datetime('now', '-1 day')").bind(appareil).first<{ n: number }>())!.n >= 20;
  if (deja) return c.body(null, 204);
  const stmts = [db.prepare("INSERT INTO evenements_app (type, appareil, client_id, plateforme) VALUES (?, ?, ?, ?)").bind(type, appareil, cl?.id ?? null, appareilDe(c))];
  // Une ouverture depuis l'app installée prouve aussi l'installation.
  if (type === "ouverte_app" && !(await db.prepare("SELECT 1 FROM evenements_app WHERE type = 'installee' AND appareil = ?").bind(appareil).first()))
    stmts.push(db.prepare("INSERT INTO evenements_app (type, appareil, client_id, plateforme) VALUES ('installee', ?, ?, ?)").bind(appareil, cl?.id ?? null, appareilDe(c)));
  if (type === "installee" || type === "partage")
    stmts.push(journalStmt(db, c, cl ? { type: "client", id: cl.id, nom: `${cl.nom} ${cl.post_nom}` } : { type: "visiteur" }, type === "installee" ? "installation" : "partage", appareilDe(c)));
  await db.batch(stmts);
  return c.body(null, 204);
});

// Alertes du client (devis, paiement, statut, message, photo du colis).
app.get("/api/notifs", async (c) => {
  const cl = c.get("client");
  if (!cl) return c.json({ erreur: "connexion" }, 401);
  const db = c.env.DB;
  const q = c.req.query("depuis"), depuis = Number(q);
  const entetes = { "Cache-Control": "no-store" };
  if (!q || !Number.isInteger(depuis) || depuis < 0) {
    const r = await db.prepare("SELECT COALESCE(MAX(id), 0) AS m FROM alertes WHERE pour = 'client' AND client_id = ?").bind(cl.id).first<{ m: number }>();
    return c.json({ u: cl.id, dernier: r!.m, items: [] }, 200, entetes);
  }
  const { results } = await db.prepare("SELECT id, titre, texte, url FROM alertes WHERE pour = 'client' AND client_id = ? AND id > ? ORDER BY id LIMIT 20").bind(cl.id, depuis).all<{ id: number; titre: string; texte: string | null; url: string | null }>();
  const dernier = results.length ? results[results.length - 1].id : depuis;
  return c.json({ u: cl.id, dernier, items: results.map((a) => ({ id: a.id, titre: a.titre, texte: a.texte ?? "", url: a.url ?? "/commandes", liste: "/commandes" })) }, 200, entetes);
});

// Notifications push : clé publique et abonnement du téléphone.
app.get("/api/push/cle", async (c) => c.json({ cle: (await clesVapid(c.env.DB)).publique }, 200, { "Cache-Control": "no-store" }));
app.post("/api/push", async (c) => {
  const cl = c.get("client");
  if (!cl) return c.json({ erreur: "connexion" }, 401);
  let b: any = null; try { b = await c.req.json(); } catch { /* vide */ }
  return (await enregistrerAbonnement(c.env.DB, b, { client_id: cl.id })) ? c.body(null, 204) : c.body(null, 400);
});

app.notFound((c) => c.html(V.page("Page introuvable", `<h1>Page introuvable</h1><a class="btn ghost" href="/">Retour à l'accueil</a>`), 404));

export default app;
