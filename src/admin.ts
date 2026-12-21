import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { hacherMotDePasse, verifierMotDePasse, nouveauJeton } from "./auth";
import { normaliserTelephone, afficherTelephone } from "./phone";
import { esc, VILLES } from "./views";
import { HEAD_PWA, notifScript } from "./pwa";
import { libelleStatut, numero, STATUTS } from "./commandes";
import { journaliser, journalStmt, appareilDe, ACTIONS } from "./journal";
import { commandeEnCours, supprimerClientStmts } from "./comptes";
import { alerterClient, enFond, enregistrerAbonnement } from "./alertes";
import { blocsAdmin, clesFichiersClient } from "./suivi";

type Env = { DB: D1Database; FICHIERS: R2Bucket; SUPER_ADMIN_TEL?: string };
type Admin = { id: number; nom: string; telephone: string; role: string };
type Vars = { admin: Admin | null };
export const admin = new Hono<{ Bindings: Env; Variables: Vars }>();

const COOKIE = "md_admin";
const MOYENS = ["M-Pesa", "Orange Money", "Airtel Money", "Cash"];
const SITE_NOM: Record<string, string> = { shein: "Shein", alibaba: "Alibaba", pinduoduo: "Pinduoduo" };
const txt = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const nombre = (v: unknown) => { const s = txt(v).replace(",", "."); if (!s) return null; const n = Number(s); return Number.isFinite(n) && n >= 0 ? n : NaN; };
const dollars = (v: number | null | undefined) => (v == null ? "—" : `${v.toFixed(2).replace(".", ",")} $`);
const arrondi = (n: number) => Math.round(n * 100) / 100;

// Admins : numéro congolais ou numéro international commençant par +.
export function telAdmin(s: string): string | null {
  const n = s.replace(/[\s\-().]/g, "");
  if (/^\+\d{9,15}$/.test(n)) return n.startsWith("+243") ? normaliserTelephone(n) : n;
  return normaliserTelephone(n);
}
const telAff = (t: string) => (t.startsWith("+243") ? afficherTelephone(t) : t);

const CSS = `
:root{--g:#8cc63f;--ink:#111;--muted:#5f6368;--line:#e2e4e6;--bg:#f6f7f8}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:15px;line-height:1.5}
.lay{min-height:100vh}
.side{position:fixed;top:0;bottom:0;left:0;width:240px;background:#111;color:#c9cdd1;padding:18px 12px;overflow-y:auto;z-index:30;display:flex;flex-direction:column}
.side .logo{color:#fff;font-weight:800;font-size:17px;margin:0 6px 18px;text-decoration:none;display:flex;align-items:center;gap:8px}.side .logo b{color:var(--g)}
.side .grp{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#7d838a;margin:16px 10px 6px}
.side a.m{display:flex;align-items:center;gap:10px;color:#c9cdd1;text-decoration:none;padding:9px 10px;border-radius:8px;margin-bottom:2px;font-size:14px}.side a.m svg{flex:none;opacity:.85}
.side a.m:hover{background:#1e2124;color:#fff}.side a.m.on{background:var(--g);color:#111;font-weight:700}.side a.m.on svg{opacity:1}
.side .pied{margin-top:auto;border-top:1px solid #2a2d31;padding-top:12px}.side .qui{font-size:13px;color:#fff;padding:0 10px}.side .qui span{display:block;color:#7d838a;font-size:12px}.side .son{all:unset;display:block;cursor:pointer;color:#c9cdd1;font-size:13px;padding:8px 10px;margin:6px 0 2px;border-radius:8px}.side .son:hover{background:#1d2023;color:#fff}
.side form button{all:unset;cursor:pointer;color:#c9cdd1;padding:9px 10px;display:block;font-size:14px}.side form button:hover{color:#fff}
.main{margin-left:240px;padding:22px;min-width:0}
.topm{display:none}#nav{display:none}.voile{display:none}
@media (max-width:860px){.side{transform:translateX(-100%);transition:transform .2s ease;width:260px;box-shadow:4px 0 24px rgba(0,0,0,.3)}
.topm{display:flex;align-items:center;gap:12px;position:sticky;top:0;z-index:20;background:#111;color:#fff;padding:12px 14px}
.topm label{cursor:pointer;display:flex;padding:4px}.topm .t{font-weight:700}
#nav:checked~.side{transform:none}#nav:checked~.voile{display:block;position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:25}
.main{margin-left:0;padding:14px}}
.barres{display:flex;align-items:flex-end;gap:4px;height:120px;padding:8px 0}.barres div{flex:1;background:var(--g);border-radius:3px 3px 0 0;min-height:2px;position:relative}
.barres div span{position:absolute;bottom:100%;left:0;right:0;text-align:center;font-size:10px;color:var(--muted)}
.axe{display:flex;gap:4px;font-size:10px;color:var(--muted)}.axe span{flex:1;text-align:center}
.pt{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--g);margin-right:6px}h1{font-size:22px;margin:0 0 14px}h2{font-size:17px;margin:22px 0 10px}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:16px}
.kpi{background:#fff;border:1px solid var(--line);border-radius:10px;padding:12px;color:inherit;text-decoration:none}.kpi .n{font-size:26px;font-weight:800}.kpi .l{font-size:12px;color:var(--muted)}
.scroll{overflow-x:auto}table{width:100%;border-collapse:collapse;background:#fff;border:1px solid var(--line);border-radius:10px}
th,td{text-align:left;padding:10px;border-bottom:1px solid #eceef0;font-size:14px;vertical-align:top}th{color:var(--muted);font-weight:600;background:#fafafa}
.pill{display:inline-block;font-size:12px;font-weight:700;border-radius:999px;padding:2px 9px;background:#eef7e2;color:#2e4d10}.pill.gris{background:#eceef0;color:#5f6368}
.mini{display:inline-block;background:#111;color:#fff;border-radius:6px;padding:4px 10px;font-size:13px;font-weight:700;text-decoration:none}
.card{background:#fff;border:1px solid var(--line);border-radius:12px;padding:16px;margin-bottom:14px}
.grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px}
label{display:block;font-size:13px;color:var(--muted);margin:10px 0 4px}
input,select,textarea{width:100%;font:inherit;padding:10px;border:1px solid #d6d9dc;border-radius:8px;background:#fff;color:var(--ink)}
button.b{font:inherit;font-weight:700;background:var(--g);color:#111;border:0;border-radius:8px;padding:11px 16px;margin-top:14px;cursor:pointer}
button.ghost{background:#fff;border:1.5px solid #111}
.err{background:#fdecec;color:#8a1c1c;border-radius:8px;padding:10px 12px;margin-bottom:12px}.ok{background:#eef7e2;color:#2e4d10;border-radius:8px;padding:10px 12px;margin-bottom:12px}
.tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}.tabs a{padding:6px 12px;border-radius:999px;background:#fff;border:1px solid var(--line);color:#111;text-decoration:none;font-size:13px}.tabs a.on{background:#111;color:#fff}
.kv{display:flex;justify-content:space-between;gap:12px;padding:4px 0;border-bottom:1px solid #f0f1f2}.kv span:first-child{color:var(--muted)}
.muted{color:var(--muted)}a.lnk{color:#111;word-break:break-all}
.solo{max-width:400px;margin:60px auto;padding:0 16px}
`;

// Icônes du menu (traits simples).
const IC: Record<string, string> = {
  tableau: '<path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z"/>',
  demandes: '<path d="M4 4h16v16H4z"/><path d="M8 9h8M8 13h8M8 17h5"/>',
  clients: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 1 0 0-6M22 21c0-3-2-5-4-5.5"/>',
  tarifs: '<path d="M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  activite: '<path d="M3 12h4l3 8 4-16 3 8h4"/>',
  connectes: '<circle cx="12" cy="12" r="3"/><path d="M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14M8 8a5 5 0 0 0 0 8M16 8a5 5 0 0 1 0 8"/>',
  installations: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M12 7v7M9 11l3 3 3-3"/>',
  admins: '<path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/><path d="M9 12l2 2 4-4"/>',
  export: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
};
const svg = (k: string) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k] ?? ""}</svg>`;
const MENU_ADMIN: [string, string, string][] = [["/admin", "Demandes", "demandes"], ["/admin/clients", "Clients", "clients"], ["/admin/tarifs", "Paramètres", "tarifs"]];
const MENU_SUPER: [string, string, string][] = [["/admin/tableau", "Vue d'ensemble", "tableau"], ["/admin/activite", "Journal d'activité", "activite"], ["/admin/connectes", "En ligne et sessions", "connectes"], ["/admin/installations", "App et partages", "installations"], ["/admin/admins", "Administrateurs", "admins"], ["/admin/exports", "Exports", "export"]];

function cadre(titre: string, actif: string, a: Admin, corps: string) {
  const m = ([href, nom, cle]: [string, string, string]) => `<a class="m${actif === cle ? " on" : ""}" href="${href}">${svg(cle)}${nom}</a>`;
  const sup = a.role === "super_admin";
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(titre)} · Admin MD</title><meta name="robots" content="noindex">${HEAD_PWA}<style>${CSS}</style></head>
<body><div class="lay"><input type="checkbox" id="nav" aria-hidden="true">
<div class="topm"><label for="nav" aria-label="Ouvrir le menu"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M3 6h18M3 12h18M3 18h18"/></svg></label><span class="t">${esc(titre)}</span></div>
<nav class="side"><a class="logo" href="${sup ? "/admin/tableau" : "/admin"}"><img src="/icons/icon-192.png?v=2" alt="" width="30" height="30" style="border-radius:8px">MD <b>Global</b></a>
<div class="grp">Opérations</div>${MENU_ADMIN.map(m).join("")}
${sup ? `<div class="grp">Super admin</div>${MENU_SUPER.map(m).join("")}` : ""}
<div class="pied"><div class="qui">${esc(a.nom)}<span>${sup ? "Super admin" : "Administrateur"}</span></div><button type="button" class="son" data-md-son>Son et vibration : activés</button><form method="post" action="/admin/deconnexion"><button>Se déconnecter</button></form></div></nav>
<label class="voile" for="nav" aria-hidden="true"></label>
<div class="main">${corps}</div></div>${notifScript("/admin/api/notifs", "Son et vibration à chaque nouvelle demande.")}</body></html>`;
}
function solo(titre: string, corps: string) {
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(titre)} · Admin MD</title><meta name="robots" content="noindex"><style>${CSS}</style></head><body><div class="solo"><p style="font-weight:800;font-size:20px">MD <span style="color:#8cc63f">Global</span> Market · Admin</p>${corps}</div></body></html>`;
}
const errs = (e: string[]) => (e.length ? `<div class="err">${e.map(esc).join("<br>")}</div>` : "");

// ---------- Session admin ----------
async function chargerAdmin(c: any): Promise<Admin | null> {
  const jeton = getCookie(c, COOKIE);
  if (!jeton) return null;
  return (c.env.DB as D1Database).prepare(
    `SELECT a.id, a.nom, a.telephone, a.role FROM admin_sessions s JOIN admins a ON a.id = s.admin_id
     WHERE s.id = ? AND s.expire_le > datetime('now') AND a.actif = 1`
  ).bind(jeton).first<Admin>();
}
const garde = async (c: any, next: () => Promise<void>) => {
  const a = await chargerAdmin(c);
  c.set("admin", a);
  if (a) {
    const j = getCookie(c, COOKIE)!;
    c.executionCtx.waitUntil((c.env.DB as D1Database).batch([
      c.env.DB.prepare("UPDATE admin_sessions SET vu_le = datetime('now') WHERE id = ? AND (vu_le IS NULL OR vu_le < datetime('now', '-2 minutes'))").bind(j),
      c.env.DB.prepare("UPDATE admins SET vu_le = datetime('now') WHERE id = ? AND (vu_le IS NULL OR vu_le < datetime('now', '-2 minutes'))").bind(a.id),
    ]).catch(() => {}));
  }
  const p = new URL(c.req.url).pathname;
  const libre = p === "/admin/connexion" || p === "/admin/installation";
  if (!libre && !c.get("admin")) return c.redirect("/connexion");
  await next();
};
admin.use("/admin", garde);
admin.use("/admin/*", garde);
export async function ouvrirSessionAdmin(c: any, id: number) {
  const jeton = nouveauJeton();
  await c.env.DB.prepare("INSERT INTO admin_sessions (id, admin_id, expire_le, cree_le, vu_le, appareil) VALUES (?, ?, datetime('now', '+12 hours'), datetime('now'), datetime('now'), ?)").bind(jeton, id, appareilDe(c)).run();
  setCookie(c, COOKIE, jeton, { httpOnly: true, secure: new URL(c.req.url).protocol === "https:", sameSite: "Strict", path: "/", maxAge: 12 * 3600 });
}

// ---------- Premier super admin ----------
async function installationPossible(c: any) {
  const tel = c.env.SUPER_ADMIN_TEL ? telAdmin(c.env.SUPER_ADMIN_TEL) : null;
  if (!tel) return null;
  const n = await (c.env.DB as D1Database).prepare("SELECT COUNT(*) AS n FROM admins").first<{ n: number }>();
  return n!.n === 0 ? tel : null;
}
const formInstall = (e: string[] = []) => solo("Installation", `<h1>Créer le super admin</h1><p class="muted">Cette page ne sert qu'une fois.</p>${errs(e)}
<form method="post"><label>Nom</label><input name="nom" required maxlength="60"><label>Téléphone</label><input name="telephone" required inputmode="tel" placeholder="+243 81 234 5678">
<label>Mot de passe (8 caractères minimum)</label><input name="mot_de_passe" type="password" required minlength="8" autocomplete="new-password"><button class="b">Créer</button></form>`);
admin.get("/admin/installation", async (c) => ((await installationPossible(c)) ? c.html(formInstall()) : c.notFound()));
admin.post("/admin/installation", async (c) => {
  const telAttendu = await installationPossible(c);
  if (!telAttendu) return c.notFound();
  const f = await c.req.parseBody();
  const nom = txt(f.nom), tel = telAdmin(txt(f.telephone)), mdp = typeof f.mot_de_passe === "string" ? f.mot_de_passe : "";
  if (!nom || tel !== telAttendu || mdp.length < 8) return c.html(formInstall(["Vérifiez le nom, le numéro autorisé et le mot de passe (8 caractères minimum)."]), 400);
  const r = await c.env.DB.prepare("INSERT INTO admins (nom, telephone, role, mot_de_passe) VALUES (?, ?, 'super_admin', ?) RETURNING id").bind(nom, tel, await hacherMotDePasse(mdp)).first<{ id: number }>();
  await ouvrirSessionAdmin(c, r!.id);
  await journaliser(c, { type: "admin", id: r!.id, nom }, "admin_ajoute", "Premier super admin");
  return c.redirect("/admin");
});

// ---------- Connexion : même page que les clients ----------
admin.get("/admin/connexion", (c) => c.redirect(c.get("admin") ? "/admin" : "/connexion"));
admin.post("/admin/deconnexion", async (c) => {
  const j = getCookie(c, COOKIE);
  if (j) await c.env.DB.prepare("DELETE FROM admin_sessions WHERE id = ?").bind(j).run();
  const a = c.get("admin");
  if (a) await journaliser(c, { type: "admin", id: a.id, nom: a.nom }, "deconnexion");
  deleteCookie(c, COOKIE, { path: "/" });
  return c.redirect("/connexion");
});

// ---------- Tableau de bord ----------
type Ligne = { id: number; site: string; ville: string; mode: string; statut: string; total: number | null; cree_le: string; nom: string; post_nom: string; telephone: string };
const FILTRES: Record<string, { nom: string; where: string }> = {
  nouvelles: { nom: "Nouvelles", where: "d.statut = 'recue'" },
  a_payer: { nom: "Devis à payer", where: "d.statut = 'devis'" },
  chine: { nom: "À payer en Chine", where: "d.statut = 'payee' AND d.site != 'shein'" },
  en_cours: { nom: "En cours", where: "d.statut IN ('payee','achetee','recue_as','transit','arrivee','prete')" },
  terminees: { nom: "Terminées", where: "d.statut IN ('livree','annulee')" },
  toutes: { nom: "Toutes", where: "1 = 1" },
};
admin.get("/admin", async (c) => {
  const a = c.get("admin")!;
  const filtre = FILTRES[c.req.query("f") ?? ""] ? c.req.query("f")! : "nouvelles";
  const q = txt(c.req.query("q"));
  const binds: unknown[] = [];
  let where = FILTRES[filtre].where;
  if (q) {
    const num = q.toUpperCase().replace(/^MD-?/, "");
    const tel = normaliserTelephone(q);
    where = "(c.nom LIKE ? OR c.post_nom LIKE ? OR c.telephone = ? OR d.id = ?)";
    binds.push(`%${q}%`, `%${q}%`, tel ?? q, /^\d+$/.test(num) ? Number(num) - 1000 : -1);
  }
  const [{ results }, k] = await Promise.all([
    c.env.DB.prepare(`SELECT d.id, d.site, d.ville, d.mode, d.statut, d.total, d.cree_le, c.nom, c.post_nom, c.telephone FROM demandes d JOIN clients c ON c.id = d.client_id WHERE ${where} ORDER BY d.id DESC LIMIT 200`).bind(...binds).all<Ligne>(),
    c.env.DB.prepare(`SELECT SUM(statut='recue') AS n, SUM(statut='devis') AS p, SUM(statut='payee' AND site!='shein') AS ch, SUM(statut IN ('transit','arrivee')) AS t FROM demandes`).first<{ n: number; p: number; ch: number; t: number }>(),
  ]);
  const kpi = (n: number | null, l: string, f: string) => `<a class="kpi" href="/admin?f=${f}"><div class="n">${n ?? 0}</div><div class="l">${l}</div></a>`;
  const action = (s: string, site: string) => (s === "recue" ? (site === "shein" ? "Saisir le poids" : "Faire le devis") : s === "devis" ? "Enregistrer paiement" : "Ouvrir");
  const lignes = results.map((d) => `<tr><td><a class="lnk" href="/admin/demandes/${d.id}"><b>${numero(d.id)}</b></a><br><span class="muted">${esc(d.cree_le.slice(0, 16))}</span></td>
<td>${esc(d.nom)} ${esc(d.post_nom)}<br><span class="muted">${telAff(d.telephone)}</span></td><td>${SITE_NOM[d.site] ?? esc(d.site)}</td><td>${esc(d.ville)}<br><span class="muted">${d.mode === "domicile" ? "Domicile" : "Bureau"}</span></td>
<td><span class="pill${["recue", "livree", "annulee"].includes(d.statut) ? " gris" : ""}">${esc(libelleStatut(d.statut, d.site, d.mode))}</span></td><td>${dollars(d.total)}</td><td><a class="mini" href="/admin/demandes/${d.id}">${action(d.statut, d.site)}</a></td></tr>`).join("");
  return c.html(cadre("Demandes", "demandes", a, `<h1>Demandes</h1>
<div class="kpis">${kpi(k?.n ?? 0, "Nouvelles demandes", "nouvelles")}${kpi(k?.p ?? 0, "Devis à payer", "a_payer")}${kpi(k?.ch ?? 0, "À payer en Chine", "chine")}${kpi(k?.t ?? 0, "En transit", "en_cours")}</div>
<form method="get" style="display:flex;gap:8px;margin-bottom:12px"><input name="q" placeholder="Nom, téléphone ou numéro MD-…" value="${esc(q)}"><button class="b" style="margin:0">Chercher</button></form>
${q ? "" : `<div class="tabs">${Object.entries(FILTRES).map(([k2, v]) => `<a href="/admin?f=${k2}" class="${k2 === filtre ? "on" : ""}">${v.nom}</a>`).join("")}</div>`}
<div class="scroll"><table><tr><th>N°</th><th>Client</th><th>Service</th><th>Ville</th><th>Statut</th><th>Total</th><th></th></tr>${lignes || `<tr><td colspan="7" class="muted">Aucune demande ici.</td></tr>`}</table></div>`));
});

// ---------- Détail d'une demande ----------
type Demande = { id: number; client_id: number; site: string; ville: string; mode: string; ref_shein: string | null; note: string | null; poids_g: number | null; prix_articles: number | null; frais_livraison: number | null; total: number | null; statut: string; cree_le: string };

async function tarif(db: D1Database, site: string, ville: string) {
  return db.prepare("SELECT prix_kg, livraison_domicile FROM tarifs WHERE service = ? AND ville = ?").bind(site === "shein" ? "shein" : "chine", ville).first<{ prix_kg: number; livraison_domicile: number | null }>();
}

async function pageDemande(c: any, id: number, msg: { ok?: string; err?: string[] } = {}) {
  const a = c.get("admin") as Admin;
  const db = c.env.DB as D1Database;
  const d = await db.prepare("SELECT * FROM demandes WHERE id = ?").bind(id).first<Demande>();
  if (!d) return c.notFound();
  const [cl, arts, hist, pays, t] = await Promise.all([
    db.prepare("SELECT nom, post_nom, telephone, email FROM clients WHERE id = ?").bind(d.client_id).first<{ nom: string; post_nom: string; telephone: string; email: string | null }>(),
    db.prepare("SELECT lien, options, quantite FROM articles WHERE demande_id = ? ORDER BY id").bind(id).all<{ lien: string; options: string | null; quantite: number }>(),
    db.prepare("SELECT statut, note, par, le FROM historique WHERE demande_id = ? ORDER BY id").bind(id).all<{ statut: string; note: string | null; par: string | null; le: string }>(),
    db.prepare("SELECT id, montant, devise, moyen, reference, le FROM paiements WHERE demande_id = ? ORDER BY id").bind(id).all<{ id: number; montant: number; devise: string; moyen: string; reference: string | null; le: string }>(),
    tarif(db, d.site, d.ville),
  ]);
  const chine = d.site !== "shein";
  const contenu = chine
    ? arts.results.map((x, i) => `<div style="padding:6px 0;border-bottom:1px solid #f0f1f2"><b>Article ${i + 1}</b> · ${x.quantite} × ${esc(x.options ?? "")}<br><a class="lnk" href="${esc(x.lien)}" target="_blank" rel="noopener noreferrer">${esc(x.lien)}</a></div>`).join("")
    : `<div class="kv"><span>Commande Shein</span><b>${esc(d.ref_shein)}</b></div>`;
  const options = Object.entries(STATUTS).map(([k, v]) => `<option value="${k}"${k === d.statut ? " selected" : ""}>${esc(k === "recue" || k === "prete" ? libelleStatut(k, d.site, d.mode) : v)}</option>`).join("");
  return c.html(cadre(numero(id), "demandes", a, `
<p style="margin:0 0 6px"><a href="/admin" class="muted">‹ Demandes</a></p>
<h1>${SITE_NOM[d.site] ?? esc(d.site)} · ${numero(id)} <span class="pill${["recue", "livree", "annulee"].includes(d.statut) ? " gris" : ""}" style="vertical-align:middle">${esc(libelleStatut(d.statut, d.site, d.mode))}</span></h1>
${msg.ok ? `<div class="ok">${esc(msg.ok)}</div>` : ""}${errs(msg.err ?? [])}
<div class="grid2">
<div>
<div class="card"><h2 style="margin-top:0">Client</h2>
<div class="kv"><span>Nom</span><span>${esc(cl?.nom)} ${esc(cl?.post_nom)}</span></div>
<div class="kv"><span>Téléphone</span><span>${telAff(cl?.telephone ?? "")}</span></div>
${cl?.email ? `<div class="kv"><span>Email</span><span>${esc(cl.email)}</span></div>` : ""}
<div class="kv"><span>Ville</span><span>${esc(d.ville)}</span></div>
<div class="kv"><span>Réception</span><span>${d.mode === "domicile" ? "Livraison à domicile" : "Retrait au bureau MD"}</span></div>
<div class="kv"><span>Envoyée le</span><span>${esc(d.cree_le.slice(0, 16))}</span></div></div>
<div class="card"><h2 style="margin-top:0">Contenu</h2>${contenu}${d.note ? `<p><span class="muted">Message du client :</span> ${esc(d.note)}</p>` : ""}</div>
<div class="card"><h2 style="margin-top:0">Historique</h2>${hist.results.map((h) => `<div class="kv"><span>${esc(h.le.slice(0, 16))} · ${esc(h.par ?? "")}</span><span>${esc(libelleStatut(h.statut, d.site, d.mode))}${h.note ? ` · ${esc(h.note)}` : ""}</span></div>`).join("")}</div>
</div>
<div>
<div class="card"><h2 style="margin-top:0">Devis</h2>
<p class="muted" style="margin:0">Tarif ${esc(d.ville)} : ${t ? `${dollars(t.prix_kg)} par kg` : "non défini"}${d.mode === "domicile" ? ` · livraison à domicile : ${t?.livraison_domicile != null ? dollars(t.livraison_domicile) : "non définie"}` : ""}</p>
<form method="post" action="/admin/demandes/${id}/devis">
<label>Poids (kg, exact)</label><input name="poids_kg" inputmode="decimal" required placeholder="0,6" value="${d.poids_g != null ? String(d.poids_g / 1000).replace(".", ",") : ""}">
${chine ? `<label>Prix des articles en Chine (USD)</label><input name="prix_articles" inputmode="decimal" required value="${d.prix_articles != null ? String(d.prix_articles).replace(".", ",") : ""}">` : ""}
${d.mode === "domicile" ? `<label>Livraison à domicile (USD)</label><input name="frais_livraison" inputmode="decimal" value="${d.frais_livraison != null ? String(d.frais_livraison).replace(".", ",") : t?.livraison_domicile != null ? String(t.livraison_domicile).replace(".", ",") : ""}">` : ""}
<button class="b">Calculer et envoyer le devis</button></form>
${d.total != null ? `<div class="kv" style="margin-top:12px"><span>Total actuel</span><b>${dollars(d.total)}</b></div>` : ""}</div>
<div class="card"><h2 style="margin-top:0">Paiement reçu</h2>
${pays.results.map((p) => `<div class="kv"><span>${esc(p.le.slice(0, 16))} · ${esc(p.moyen)}${p.reference ? ` · ${esc(p.reference)}` : ""}</span><b>${p.montant.toFixed(2).replace(".", ",")} ${esc(p.devise)} · <a class="lnk" href="/admin/demandes/${id}/recu/${p.id}" target="_blank">Reçu</a></b></div>`).join("") || `<p class="muted" style="margin:0">Aucun paiement enregistré.</p>`}
<form method="post" action="/admin/demandes/${id}/paiement">
<div style="display:flex;gap:8px"><div style="flex:2"><label>Montant</label><input name="montant" inputmode="decimal" required value="${d.total != null && !pays.results.length ? String(d.total).replace(".", ",") : ""}"></div>
<div style="flex:1"><label>Devise</label><select name="devise"><option>USD</option><option>CDF</option></select></div></div>
<label>Moyen</label><select name="moyen">${MOYENS.map((m) => `<option>${m}</option>`).join("")}</select>
<label>Référence (facultatif)</label><input name="reference" maxlength="80">
<button class="b">Enregistrer le paiement</button></form></div>
<div class="card"><h2 style="margin-top:0">Changer le statut</h2>
<form method="post" action="/admin/demandes/${id}/statut"><select name="statut">${options}</select>
<label>Note (facultatif, visible dans l'historique)</label><input name="note" maxlength="200" placeholder="Ex. : numéro de suivi">
<button class="b">Mettre à jour</button></form></div>
</div></div>${await blocsAdmin(db, d, cl?.telephone ?? "")}`));
}

const idDemande = (c: any) => { const n = Number(c.req.param("id")); return Number.isInteger(n) && n > 0 ? n : null; };
admin.get("/admin/demandes/:id", async (c) => { const id = idDemande(c); return id ? pageDemande(c, id, { ok: c.req.query("ok") || undefined }) : c.notFound(); });

admin.post("/admin/demandes/:id/devis", async (c) => {
  const id = idDemande(c); if (!id) return c.notFound();
  const a = c.get("admin")!;
  const d = await c.env.DB.prepare("SELECT client_id, site, ville, mode, statut FROM demandes WHERE id = ?").bind(id).first<{ client_id: number; site: string; ville: string; mode: string; statut: string }>();
  if (!d) return c.notFound();
  const f = await c.req.parseBody();
  const kg = nombre(f.poids_kg), prix = d.site === "shein" ? 0 : nombre(f.prix_articles), liv = d.mode === "domicile" ? nombre(f.frais_livraison) : 0;
  const t = await tarif(c.env.DB, d.site, d.ville);
  const err: string[] = [];
  if (kg == null || Number.isNaN(kg) || kg <= 0) err.push("Poids invalide.");
  if (prix == null || Number.isNaN(prix)) err.push("Prix des articles invalide.");
  if (Number.isNaN(liv as number)) err.push("Frais de livraison invalides.");
  if (!t) err.push("Aucun tarif pour cette ville : ajoutez-le dans Tarifs.");
  if (err.length) return pageDemande(c, id, { err });
  const transport = arrondi(kg! * t!.prix_kg);
  const total = arrondi((prix ?? 0) + transport + (liv ?? 0));
  const nouveau = ["recue", "recue_as", "devis"].includes(d.statut) ? "devis" : d.statut;
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE demandes SET poids_g = ?, prix_articles = ?, frais_livraison = ?, total = ?, statut = ?, maj_le = datetime('now') WHERE id = ?")
      .bind(Math.round(kg! * 1000), d.site === "shein" ? null : prix, liv || null, total, nouveau, id),
    c.env.DB.prepare("INSERT INTO historique (demande_id, statut, note, par) VALUES (?, ?, ?, ?)").bind(id, nouveau, `Devis ${total.toFixed(2)} USD`, a.nom),
    journalStmt(c.env.DB, c, { type: "admin", id: a.id, nom: a.nom }, "devis", `${numero(id)} · ${dollars(total)}`),
  ]);
  enFond(c, alerterClient(c.env.DB, d.client_id, { titre: `Commande ${numero(id)}`, texte: `Votre devis est prêt : ${dollars(total)}. Vous pouvez payer.`, url: `/commandes/${id}`, demande_id: id }));
  return c.redirect(`/admin/demandes/${id}?ok=${encodeURIComponent(`Devis envoyé : ${dollars(total)} (transport ${dollars(transport)}).`)}`);
});

admin.post("/admin/demandes/:id/paiement", async (c) => {
  const id = idDemande(c); if (!id) return c.notFound();
  const a = c.get("admin")!;
  const f = await c.req.parseBody();
  const montant = nombre(f.montant), devise = txt(f.devise), moyen = txt(f.moyen), ref = txt(f.reference).slice(0, 80);
  const err: string[] = [];
  if (montant == null || Number.isNaN(montant) || montant <= 0) err.push("Montant invalide.");
  if (!["USD", "CDF"].includes(devise)) err.push("Devise invalide.");
  if (!MOYENS.includes(moyen)) err.push("Moyen de paiement invalide.");
  const d = await c.env.DB.prepare("SELECT client_id, statut FROM demandes WHERE id = ?").bind(id).first<{ client_id: number; statut: string }>();
  if (!d) return c.notFound();
  if (err.length) return pageDemande(c, id, { err });
  const nouveau = ["recue", "devis"].includes(d.statut) ? "payee" : d.statut;
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT INTO paiements (demande_id, montant, devise, moyen, reference, admin_id) VALUES (?, ?, ?, ?, ?, ?)").bind(id, montant, devise, moyen, ref || null, a.id),
    c.env.DB.prepare("UPDATE demandes SET statut = ?, maj_le = datetime('now') WHERE id = ?").bind(nouveau, id),
    c.env.DB.prepare("INSERT INTO historique (demande_id, statut, note, par) VALUES (?, ?, ?, ?)").bind(id, nouveau, `Paiement ${montant} ${devise} (${moyen})`, a.nom),
    journalStmt(c.env.DB, c, { type: "admin", id: a.id, nom: a.nom }, "paiement", `${numero(id)} · ${montant} ${devise} · ${moyen}`),
  ]);
  enFond(c, alerterClient(c.env.DB, d.client_id, { titre: `Commande ${numero(id)}`, texte: `Paiement reçu : ${String(montant).replace(".", ",")} ${devise}. Votre reçu est prêt.`, url: `/commandes/${id}`, demande_id: id }));
  return c.redirect(`/admin/demandes/${id}?ok=${encodeURIComponent("Paiement enregistré.")}`);
});

admin.post("/admin/demandes/:id/statut", async (c) => {
  const id = idDemande(c); if (!id) return c.notFound();
  const a = c.get("admin")!;
  const f = await c.req.parseBody();
  const statut = txt(f.statut), note = txt(f.note).slice(0, 200);
  if (!STATUTS[statut]) return pageDemande(c, id, { err: ["Statut invalide."] });
  const d = await c.env.DB.prepare("UPDATE demandes SET statut = ?, maj_le = datetime('now') WHERE id = ? RETURNING client_id, site, mode").bind(statut, id).first<{ client_id: number; site: string; mode: string }>();
  if (!d) return c.notFound();
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT INTO historique (demande_id, statut, note, par) VALUES (?, ?, ?, ?)").bind(id, statut, note || null, a.nom),
    journalStmt(c.env.DB, c, { type: "admin", id: a.id, nom: a.nom }, "statut", `${numero(id)} → ${STATUTS[statut]}`),
  ]);
  enFond(c, alerterClient(c.env.DB, d.client_id, { titre: `Commande ${numero(id)}`, texte: libelleStatut(statut, d.site, d.mode) + (note ? ` · ${note}` : ""), url: `/commandes/${id}`, demande_id: id }));
  return c.redirect(`/admin/demandes/${id}?ok=${encodeURIComponent("Statut mis à jour.")}`);
});

// ---------- Clients ----------
// Date et heure lisibles, à l'heure de Lubumbashi.
export const quand = (sql: string | null | undefined) => {
  if (!sql) return "—";
  const d = new Date(sql.replace(" ", "T") + "Z");
  return d.toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lubumbashi" });
};
const enLigne = (vu: string | null | undefined) => !!vu && Date.now() - new Date(vu.replace(" ", "T") + "Z").getTime() < 10 * 60 * 1000;

// Alertes de l'équipe : nouvelles demandes, preuves de paiement, messages des clients.
admin.get("/admin/api/notifs", async (c) => {
  const a = c.get("admin")!;
  const db = c.env.DB as D1Database;
  const q = c.req.query("depuis"), depuis = Number(q);
  const entetes = { "Cache-Control": "no-store" };
  if (!q || !Number.isInteger(depuis) || depuis < 0) {
    const r = await db.prepare("SELECT COALESCE(MAX(id), 0) AS m FROM alertes WHERE pour = 'equipe'").first<{ m: number }>();
    return c.json({ u: a.id, dernier: r!.m, items: [] }, 200, entetes);
  }
  const { results } = await db.prepare("SELECT id, titre, texte, url FROM alertes WHERE pour = 'equipe' AND id > ? ORDER BY id LIMIT 50").bind(depuis).all<{ id: number; titre: string; texte: string | null; url: string | null }>();
  const dernier = results.length ? results[results.length - 1].id : depuis;
  return c.json({ u: a.id, dernier, items: results.map((x) => ({ id: x.id, titre: x.titre, texte: x.texte ?? "", url: x.url ?? "/admin", liste: "/admin" })) }, 200, entetes);
});
admin.post("/admin/api/push", async (c) => {
  let b: any = null; try { b = await c.req.json(); } catch { /* vide */ }
  return (await enregistrerAbonnement(c.env.DB, b, { admin_id: c.get("admin")!.id })) ? c.body(null, 204) : c.body(null, 400);
});

admin.get("/admin/clients", async (c) => {
  const a = c.get("admin")!;
  const sup = a.role === "super_admin";
  const q = txt(c.req.query("q"));
  const tel = q ? normaliserTelephone(q) : null;
  const { results } = await c.env.DB.prepare(
    `SELECT c.id, c.nom, c.post_nom, c.telephone, c.ville, c.cree_le, c.actif, c.vu_le, (SELECT COUNT(*) FROM demandes d WHERE d.client_id = c.id) AS n
     FROM clients c ${q ? "WHERE c.nom LIKE ? OR c.post_nom LIKE ? OR c.telephone = ?" : ""} ORDER BY c.id DESC LIMIT 200`
  ).bind(...(q ? [`%${q}%`, `%${q}%`, tel ?? q] : [])).all<{ id: number; nom: string; post_nom: string; telephone: string; ville: string | null; cree_le: string; actif: number; vu_le: string | null; n: number }>();
  const ok = c.req.query("ok");
  return c.html(cadre("Clients", "clients", a, `<h1>Clients</h1>${ok ? `<div class="ok">${esc(ok)}</div>` : ""}
<form method="get" style="display:flex;gap:8px;margin-bottom:12px"><input name="q" placeholder="Nom ou téléphone" value="${esc(q)}"><button class="b" style="margin:0">Chercher</button></form>
<div class="scroll"><table><tr><th>Client</th><th>Téléphone</th><th>Ville</th><th>Commandes</th><th>Inscrit le</th><th>Dernière visite</th><th>Actions</th></tr>
${results.map((x) => `<tr><td>${esc(x.nom)} ${esc(x.post_nom)}${x.actif ? "" : `<br><span class="pill gris">Suspendu</span>`}</td><td><a class="lnk" href="/admin?q=${encodeURIComponent(x.telephone)}">${telAff(x.telephone)}</a></td><td>${esc(x.ville ?? "—")}</td><td>${x.n}</td><td>${esc(x.cree_le.slice(0, 10))}</td>
<td>${enLigne(x.vu_le) ? `<span class="pt"></span>En ligne` : quand(x.vu_le)}</td>
<td style="white-space:nowrap"><form method="post" action="/admin/clients/${x.id}/code" style="display:inline;margin:0"><button class="b ghost" style="margin:0;padding:5px 10px">Code oublié</button></form>
 <form method="post" action="/admin/clients/${x.id}/supprimer" style="display:inline;margin:0" onsubmit="return confirm('Supprimer définitivement ce client et toutes ses commandes ? Impossible de revenir en arrière.')"><button class="b ghost" style="margin:0;padding:5px 10px;border-color:#b3261e;color:#b3261e">Supprimer</button></form>
${sup ? ` <form method="post" action="/admin/clients/${x.id}/actif" style="display:inline;margin:0" onsubmit="return confirm('${x.actif ? "Suspendre ce compte ? Le client ne pourra plus se connecter." : "Réactiver ce compte ?"}')"><button class="b ghost" style="margin:0;padding:5px 10px">${x.actif ? "Suspendre" : "Réactiver"}</button></form>` : ""}</td></tr>`).join("") || `<tr><td colspan="7" class="muted">Aucun client.</td></tr>`}</table></div>`));
});

// Super admin : suspendre ou réactiver un client (ferme aussi ses sessions).
admin.post("/admin/clients/:id/actif", async (c) => {
  const a = c.get("admin")!;
  if (a.role !== "super_admin") return c.notFound();
  const id = Number(c.req.param("id"));
  const cl = Number.isInteger(id) ? await c.env.DB.prepare("SELECT nom, post_nom, actif FROM clients WHERE id = ?").bind(id).first<{ nom: string; post_nom: string; actif: number }>() : null;
  if (!cl) return c.notFound();
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE clients SET actif = ? WHERE id = ?").bind(cl.actif ? 0 : 1, id),
    c.env.DB.prepare("DELETE FROM sessions WHERE client_id = ?").bind(id),
    journalStmt(c.env.DB, c, { type: "admin", id: a.id, nom: a.nom }, cl.actif ? "client_bloque" : "client_debloque", `${cl.nom} ${cl.post_nom}`),
  ]);
  return c.redirect(`/admin/clients?ok=${encodeURIComponent(`${cl.nom} ${cl.post_nom} : compte ${cl.actif ? "suspendu" : "réactivé"}.`)}`);
});

// Admin et super admin : supprimer définitivement un client et ses commandes.
admin.post("/admin/clients/:id/supprimer", async (c) => {
  const a = c.get("admin")!;
  const id = Number(c.req.param("id"));
  const cl = Number.isInteger(id) ? await c.env.DB.prepare("SELECT nom, post_nom FROM clients WHERE id = ?").bind(id).first<{ nom: string; post_nom: string }>() : null;
  if (!cl) return c.notFound();
  const nom = `${cl.nom} ${cl.post_nom}`;
  const enCours = await commandeEnCours(c.env.DB, id);
  if (enCours) return c.redirect(`/admin/clients?ok=${encodeURIComponent(`${nom} a la commande ${enCours} en cours. Livrez-la ou annulez-la avant de supprimer le compte.`)}`);
  const cles = await clesFichiersClient(c.env.DB, id);
  await c.env.DB.batch([...supprimerClientStmts(c.env.DB, id), journalStmt(c.env.DB, c, { type: "admin", id: a.id, nom: a.nom }, "client_supprime", `Client n° ${id}`)]);
  if (cles.length) await c.env.FICHIERS.delete(cles);
  return c.redirect(`/admin/clients?ok=${encodeURIComponent(`${nom} : compte et commandes supprimés.`)}`);
});

// Code à 6 chiffres pour un client qui a oublié son mot de passe.
admin.post("/admin/clients/:id/code", async (c) => {
  const a = c.get("admin")!;
  const id = Number(c.req.param("id"));
  const cl = Number.isInteger(id) ? await c.env.DB.prepare("SELECT id, nom, post_nom, telephone FROM clients WHERE id = ?").bind(id).first<{ id: number; nom: string; post_nom: string; telephone: string }>() : null;
  if (!cl) return c.notFound();
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;
  const code = String(n).padStart(6, "0");
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM reinitialisations WHERE client_id = ?").bind(cl.id),
    c.env.DB.prepare("INSERT INTO reinitialisations (client_id, code_hash, expire_le, cree_par) VALUES (?, ?, datetime('now', '+30 minutes'), ?)").bind(cl.id, await hacherMotDePasse(code), a.nom),
    journalStmt(c.env.DB, c, { type: "admin", id: a.id, nom: a.nom }, "code_client", `${cl.nom} ${cl.post_nom}`),
  ]);
  c.header("Cache-Control", "no-store");
  return c.html(cadre("Code de réinitialisation", "clients", a, `<h1>Code pour ${esc(cl.nom)} ${esc(cl.post_nom)}</h1>
<div class="card" style="text-align:center"><p class="muted" style="margin:0 0 8px">Donnez ce code au ${telAff(cl.telephone)}, par appel ou WhatsApp, après avoir vérifié que c'est bien le client.</p>
<div style="font-size:40px;font-weight:800;letter-spacing:8px">${code}</div>
<p class="muted" style="margin:8px 0 0">Valable 30 minutes. Le client va sur « Mot de passe oublié ? » et saisit ce code.</p></div>
<a class="lnk" href="/admin/clients">Retour aux clients</a>`));
});

// ---------- Tarifs et réglages ----------
async function pageTarifs(c: any, msg: { ok?: string; err?: string[] } = {}) {
  const a = c.get("admin") as Admin;
  const [{ results: tarifs }, { results: regl }] = await Promise.all([
    c.env.DB.prepare("SELECT service, ville, prix_kg, livraison_domicile FROM tarifs").all(),
    c.env.DB.prepare("SELECT cle, valeur FROM reglages").all(),
  ]);
  const r = Object.fromEntries((regl as { cle: string; valeur: string }[]).map((x) => [x.cle, x.valeur ?? ""]));
  const val = (s: string, v: string, k: "prix_kg" | "livraison_domicile") => { const t = (tarifs as any[]).find((x) => x.service === s && x.ville === v); return t?.[k] != null ? String(t[k]).replace(".", ",") : ""; };
  const ligne = (s: string, v: string) => `<tr><td>${v}</td><td><input name="${s}_${v}_kg" inputmode="decimal" value="${val(s, v, "prix_kg")}" style="max-width:110px"></td><td><input name="${s}_${v}_dom" inputmode="decimal" placeholder="à définir" value="${val(s, v, "livraison_domicile")}" style="max-width:110px"></td></tr>`;
  const table = (s: string, titre: string) => `<h2>${titre}</h2><div class="scroll"><table><tr><th>Ville</th><th>USD par kg</th><th>Livraison domicile (USD)</th></tr>${VILLES.map((v) => ligne(s, v)).join("")}</table></div>`;
  return c.html(cadre("Paramètres", "tarifs", a, `<h1>Paramètres</h1><p class="muted">Tarifs, adresses et paiement. Tous les administrateurs peuvent les modifier.</p>${msg.ok ? `<div class="ok">${esc(msg.ok)}</div>` : ""}${errs(msg.err ?? [])}
<form method="post" action="/admin/tarifs">${table("shein", "Shein")}${table("chine", "Alibaba et Pinduoduo")}
<h2>Réglages</h2><div class="card">
<label>Adresse MD en Afrique du Sud (affichée sur la page Shein)</label><textarea name="adresse_afrique_sud" rows="3" maxlength="400">${esc(r.adresse_afrique_sud)}</textarea>
<label>Instructions de paiement (affichées au client avec le devis)</label><textarea name="instructions_paiement" rows="3" maxlength="600" placeholder="Ex. : M-Pesa au …, Orange Money au …, ou cash au bureau MD">${esc(r.instructions_paiement)}</textarea>
<label>Numéro WhatsApp de MD (bouton « Écrire sur WhatsApp » des clients)</label><input name="whatsapp_md" inputmode="tel" maxlength="20" placeholder="+243 81 234 5678" value="${esc(r.whatsapp_md)}" style="max-width:220px">
<label>Taux : 1 USD = combien de CDF ?</label><input name="taux_cdf" inputmode="decimal" value="${esc(r.taux_cdf)}" style="max-width:160px"></div>
<h2>Adresses des bureaux MD</h2><div class="card"><p class="muted" style="margin:0 0 4px">Affichées au client qui retire sa commande dans cette ville.</p>
${VILLES.map((v) => `<label>Bureau de ${v}</label><textarea name="bureau_${v}" rows="2" maxlength="300" placeholder="Ex. : avenue, numéro, quartier, repère, horaires">${esc(r[`bureau_${v}`] ?? "")}</textarea>`).join("")}</div>
<button class="b">Enregistrer</button></form>`));
}
admin.get("/admin/tarifs", (c) => pageTarifs(c, { ok: c.req.query("ok") ? "Enregistré." : undefined }));
admin.post("/admin/tarifs", async (c) => {
  const f = await c.req.parseBody();
  const err: string[] = [];
  const stmts: D1PreparedStatement[] = [];
  for (const s of ["shein", "chine"]) for (const v of VILLES) {
    const kg = nombre(f[`${s}_${v}_kg`]), dom = nombre(f[`${s}_${v}_dom`]);
    if (kg == null || Number.isNaN(kg) || kg <= 0) { err.push(`${s === "shein" ? "Shein" : "Alibaba/Pinduoduo"} ${v} : prix au kg invalide.`); continue; }
    if (Number.isNaN(dom as number)) { err.push(`${v} : livraison à domicile invalide.`); continue; }
    stmts.push(c.env.DB.prepare("INSERT INTO tarifs (service, ville, prix_kg, livraison_domicile) VALUES (?, ?, ?, ?) ON CONFLICT(service, ville) DO UPDATE SET prix_kg = excluded.prix_kg, livraison_domicile = excluded.livraison_domicile").bind(s, v, kg, dom));
  }
  const taux = nombre(f.taux_cdf);
  if (Number.isNaN(taux as number)) err.push("Taux CDF invalide.");
  if (err.length) return pageTarifs(c, { err });
  for (const [cle, max] of [["adresse_afrique_sud", 400], ["instructions_paiement", 600], ["whatsapp_md", 20], ...VILLES.map((v) => [`bureau_${v}`, 300] as const)] as const)
    stmts.push(c.env.DB.prepare("INSERT INTO reglages (cle, valeur) VALUES (?, ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur").bind(cle, txt(f[cle]).slice(0, max)));
  stmts.push(c.env.DB.prepare("INSERT INTO reglages (cle, valeur) VALUES ('taux_cdf', ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur").bind(taux == null ? "" : String(taux)));
  const ad = c.get("admin")!;
  stmts.push(journalStmt(c.env.DB, c, { type: "admin", id: ad.id, nom: ad.nom }, "tarifs"));
  await c.env.DB.batch(stmts);
  return c.redirect("/admin/tarifs?ok=1");
});

// ---------- Administrateurs (super admin) ----------
admin.use("/admin/admins*", async (c, next) => { if (c.get("admin")?.role !== "super_admin") return c.notFound(); await next(); });
async function pageAdmins(c: any, msg: { ok?: string; err?: string[] } = {}) {
  const a = c.get("admin") as Admin;
  const { results } = await c.env.DB.prepare("SELECT id, nom, telephone, role, actif FROM admins ORDER BY id").all();
  return c.html(cadre("Administrateurs", "admins", a, `<h1>Administrateurs</h1>${msg.ok ? `<div class="ok">${esc(msg.ok)}</div>` : ""}${errs(msg.err ?? [])}
<div class="scroll"><table><tr><th>Nom</th><th>Téléphone</th><th>Rôle</th><th>État</th><th></th></tr>
${(results as any[]).map((x) => `<tr><td>${esc(x.nom)}</td><td>${telAff(x.telephone)}</td><td>${x.role === "super_admin" ? "Super admin" : "Admin"}</td><td>${x.actif ? "Actif" : "Désactivé"}</td>
<td>${x.id === a.id ? "" : `<form method="post" action="/admin/admins/${x.id}/actif" style="margin:0"><button class="b ghost" style="margin:0;padding:5px 10px">${x.actif ? "Désactiver" : "Réactiver"}</button></form>`}</td></tr>`).join("")}</table></div>
<h2>Nouveau mot de passe pour un administrateur</h2><div class="card"><form method="post" action="/admin/admins/mdp">
<label>Administrateur</label><select name="id">${(results as any[]).map((x) => `<option value="${x.id}">${esc(x.nom)}${x.id === a.id ? " (vous)" : ""}</option>`).join("")}</select>
<label>Nouveau mot de passe (8 caractères minimum, à donner à la personne)</label><input name="mot_de_passe" type="password" required minlength="8" autocomplete="new-password">
<button class="b">Changer le mot de passe</button></form></div>
<h2>Ajouter un administrateur</h2><div class="card"><form method="post" action="/admin/admins">
<label>Nom</label><input name="nom" required maxlength="60"><label>Téléphone</label><input name="telephone" required inputmode="tel" placeholder="+243 81 234 5678">
<label>Rôle</label><select name="role"><option value="admin">Admin</option><option value="super_admin">Super admin</option></select>
<label>Mot de passe de départ (8 caractères minimum, à donner à la personne)</label><input name="mot_de_passe" type="password" required minlength="8" autocomplete="new-password">
<button class="b">Ajouter</button></form></div>`));
}
admin.get("/admin/admins", (c) => pageAdmins(c, { ok: c.req.query("ok") || undefined }));
admin.post("/admin/admins", async (c) => {
  const f = await c.req.parseBody();
  const nom = txt(f.nom), tel = telAdmin(txt(f.telephone)), role = txt(f.role), mdp = typeof f.mot_de_passe === "string" ? f.mot_de_passe : "";
  const err: string[] = [];
  if (!nom) err.push("Le nom est obligatoire.");
  if (!tel) err.push("Numéro invalide.");
  if (!["admin", "super_admin"].includes(role)) err.push("Rôle invalide.");
  if (mdp.length < 8) err.push("Mot de passe : 8 caractères minimum.");
  if (!err.length && (await c.env.DB.prepare("SELECT id FROM admins WHERE telephone = ?").bind(tel).first())) err.push("Ce numéro est déjà administrateur.");
  if (err.length) return pageAdmins(c, { err });
  await c.env.DB.prepare("INSERT INTO admins (nom, telephone, role, mot_de_passe) VALUES (?, ?, ?, ?)").bind(nom, tel, role, await hacherMotDePasse(mdp)).run();
  const moi = c.get("admin")!;
  await journaliser(c, { type: "admin", id: moi.id, nom: moi.nom }, "admin_ajoute", `${nom} · ${role === "super_admin" ? "Super admin" : "Admin"}`);
  return c.redirect(`/admin/admins?ok=${encodeURIComponent(`${nom} est ajouté.`)}`);
});
admin.post("/admin/admins/mdp", async (c) => {
  const f = await c.req.parseBody();
  const id = Number(txt(f.id)), mdp = typeof f.mot_de_passe === "string" ? f.mot_de_passe : "";
  if (mdp.length < 8) return pageAdmins(c, { err: ["Mot de passe : 8 caractères minimum."] });
  const cible = Number.isInteger(id) ? await c.env.DB.prepare("SELECT id, nom FROM admins WHERE id = ?").bind(id).first<{ id: number; nom: string }>() : null;
  if (!cible) return pageAdmins(c, { err: ["Administrateur introuvable."] });
  const moi = c.get("admin")!.id;
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE admins SET mot_de_passe = ? WHERE id = ?").bind(await hacherMotDePasse(mdp), id),
    id === moi ? c.env.DB.prepare("DELETE FROM admin_sessions WHERE admin_id = ? AND id != ?").bind(id, getCookie(c, COOKIE) ?? "") : c.env.DB.prepare("DELETE FROM admin_sessions WHERE admin_id = ?").bind(id),
    journalStmt(c.env.DB, c, { type: "admin", id: moi, nom: c.get("admin")!.nom }, "admin_mdp", cible.nom),
  ]);
  return c.redirect(`/admin/admins?ok=${encodeURIComponent(`Mot de passe de ${cible.nom} changé.`)}`);
});
admin.post("/admin/admins/:id/actif", async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id) || id === c.get("admin")!.id) return c.notFound();
  const moi = c.get("admin")!;
  const cible = await c.env.DB.prepare("SELECT nom, actif FROM admins WHERE id = ?").bind(id).first<{ nom: string; actif: number }>();
  if (!cible) return c.notFound();
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE admins SET actif = 1 - actif WHERE id = ?").bind(id),
    c.env.DB.prepare("DELETE FROM admin_sessions WHERE admin_id = ?").bind(id),
    journalStmt(c.env.DB, c, { type: "admin", id: moi.id, nom: moi.nom }, "admin_etat", `${cible.nom} ${cible.actif ? "désactivé" : "réactivé"}`),
  ]);
  return c.redirect(`/admin/admins?ok=${encodeURIComponent("Mis à jour.")}`);
});

// ======================= Super admin =======================
const SUPER = ["/admin/tableau", "/admin/activite", "/admin/connectes", "/admin/connectes/*", "/admin/installations", "/admin/exports", "/admin/exports/*"];
for (const p of SUPER) admin.use(p, async (c, next) => { if (c.get("admin")?.role !== "super_admin") return c.notFound(); await next(); });

const n0 = (v: unknown) => Number(v ?? 0) || 0;
const kpiB = (n: string | number, l: string, href?: string) => `<${href ? `a href="${href}"` : "div"} class="kpi"><div class="n">${n}</div><div class="l">${l}</div></${href ? "a" : "div"}>`;
function barres(jours: string[], valeurs: Map<string, number>) {
  const max = Math.max(1, ...jours.map((j) => valeurs.get(j) ?? 0));
  return `<div class="barres">${jours.map((j) => { const v = valeurs.get(j) ?? 0; return `<div style="height:${Math.round((v / max) * 100)}%" title="${j} : ${v}"><span>${v || ""}</span></div>`; }).join("")}</div>
<div class="axe">${jours.map((j, i) => `<span>${i % 2 === 0 ? j.slice(8, 10) : ""}</span>`).join("")}</div>`;
}
const derniersJours = (n: number) => Array.from({ length: n }, (_, i) => new Date(Date.now() - (n - 1 - i) * 86400000).toISOString().slice(0, 10));
const ligneJournal = (x: any) => `<tr><td style="white-space:nowrap">${quand(x.le)}</td><td>${x.acteur_type === "admin" ? "Admin" : x.acteur_type === "client" ? "Client" : "Visiteur"}${x.acteur_nom ? `<br><b>${esc(x.acteur_nom)}</b>` : ""}</td><td>${esc(ACTIONS[x.action] ?? x.action)}</td><td>${esc(x.detail ?? "")}</td></tr>`;

// ---------- Vue d'ensemble ----------
admin.get("/admin/tableau", async (c) => {
  const a = c.get("admin")!;
  const db = c.env.DB;
  const jours = derniersJours(14);
  const [cl, ad, dm, pay, app, refus, parJourD, parJourI, parService, parVille, recents] = await Promise.all([
    db.prepare(`SELECT COUNT(*) AS total, SUM(cree_le > datetime('now','-7 days')) AS sem, SUM(vu_le > datetime('now','-10 minutes')) AS ligne, SUM(actif = 0) AS susp, SUM(vu_le > datetime('now','-30 days')) AS actifs30 FROM clients`).first<any>(),
    db.prepare(`SELECT COUNT(*) AS total, SUM(vu_le > datetime('now','-10 minutes')) AS ligne FROM admins WHERE actif = 1`).first<any>(),
    db.prepare(`SELECT COUNT(*) AS total, SUM(cree_le > datetime('now','start of month')) AS mois, SUM(statut NOT IN ('livree','annulee')) AS cours, SUM(statut = 'livree') AS livrees, SUM(CASE WHEN statut = 'devis' THEN total ELSE 0 END) AS attente FROM demandes`).first<any>(),
    db.prepare(`SELECT SUM(CASE WHEN devise='USD' THEN montant END) AS usd, SUM(CASE WHEN devise='CDF' THEN montant END) AS cdf, SUM(CASE WHEN devise='USD' AND le > datetime('now','start of month') THEN montant END) AS usd_mois, SUM(CASE WHEN devise='CDF' AND le > datetime('now','start of month') THEN montant END) AS cdf_mois FROM paiements`).first<any>(),
    db.prepare(`SELECT COUNT(DISTINCT CASE WHEN type='installee' THEN appareil END) AS inst, SUM(type='partage') AS part, COUNT(DISTINCT CASE WHEN type='ouverte_app' AND le > datetime('now','-7 days') THEN appareil END) AS ouv FROM evenements_app`).first<any>(),
    db.prepare(`SELECT COUNT(*) AS n FROM journal WHERE action IN ('connexion_echouee','connexion_bloquee') AND le > datetime('now','-7 days')`).first<any>(),
    db.prepare(`SELECT date(cree_le) AS j, COUNT(*) AS n FROM demandes WHERE cree_le > datetime('now','-14 days') GROUP BY j`).all<any>(),
    db.prepare(`SELECT date(cree_le) AS j, COUNT(*) AS n FROM clients WHERE cree_le > datetime('now','-14 days') GROUP BY j`).all<any>(),
    db.prepare(`SELECT site, COUNT(*) AS n FROM demandes GROUP BY site`).all<any>(),
    db.prepare(`SELECT ville, COUNT(*) AS n FROM demandes GROUP BY ville`).all<any>(),
    db.prepare(`SELECT * FROM journal ORDER BY id DESC LIMIT 12`).all<any>(),
  ]);
  const usd = (v: unknown) => dollars(n0(v));
  const cdf = (v: unknown) => `${Math.round(n0(v)).toLocaleString("fr-FR")} CDF`;
  const repart = (rows: any[], cle: string, noms: Record<string, string> = {}) => {
    const tot = rows.reduce((s2, r) => s2 + n0(r.n), 0) || 1;
    return rows.length ? rows.map((r) => `<div class="kv"><span>${esc(noms[r[cle]] ?? r[cle])}</span><span><b>${r.n}</b> <span class="muted">(${Math.round((n0(r.n) / tot) * 100)} %)</span></span></div>`).join("") : `<p class="muted">Pas encore de données.</p>`;
  };
  return c.html(cadre("Vue d'ensemble", "tableau", a, `<h1>Vue d'ensemble</h1>
<h2 style="margin-top:0">Utilisateurs</h2><div class="kpis">${kpiB(n0(cl?.total), "Clients inscrits", "/admin/clients")}${kpiB(n0(cl?.sem), "Nouveaux (7 jours)")}${kpiB(n0(cl?.ligne) + n0(ad?.ligne), `En ligne maintenant (${n0(ad?.ligne)} admin)`, "/admin/connectes")}${kpiB(n0(cl?.actifs30), "Clients actifs (30 jours)")}</div>
<h2>Commandes et argent</h2><div class="kpis">${kpiB(n0(dm?.total), "Demandes au total", "/admin?f=toutes")}${kpiB(n0(dm?.mois), "Demandes ce mois")}${kpiB(n0(dm?.cours), "En cours", "/admin?f=en_cours")}${kpiB(usd(dm?.attente), "Devis en attente de paiement", "/admin?f=a_payer")}</div>
<div class="kpis">${kpiB(usd(pay?.usd_mois), "Encaissé ce mois (USD)")}${kpiB(cdf(pay?.cdf_mois), "Encaissé ce mois (CDF)")}${kpiB(usd(pay?.usd), "Encaissé au total (USD)")}${kpiB(cdf(pay?.cdf), "Encaissé au total (CDF)")}</div>
<h2>Application</h2><div class="kpis">${kpiB(n0(app?.inst), "Téléphones avec l'app installée", "/admin/installations")}${kpiB(n0(app?.ouv), "Ouvertures de l'app (7 jours)", "/admin/installations")}${kpiB(n0(app?.part), "Partages de l'app", "/admin/installations")}${kpiB(n0(refus?.n), "Connexions refusées (7 jours)", "/admin/activite?action=connexion_echouee")}</div>
<div class="grid2"><div class="card"><b>Nouvelles demandes, 14 derniers jours</b>${barres(jours, new Map(parJourD.results.map((r: any) => [r.j, n0(r.n)])))}</div>
<div class="card"><b>Nouveaux clients, 14 derniers jours</b>${barres(jours, new Map(parJourI.results.map((r: any) => [r.j, n0(r.n)])))}</div>
<div class="card"><b>Demandes par service</b>${repart(parService.results, "site", SITE_NOM)}</div>
<div class="card"><b>Demandes par ville</b>${repart(parVille.results, "ville")}</div></div>
<h2>Dernières actions</h2><div class="scroll"><table><tr><th>Quand</th><th>Qui</th><th>Action</th><th>Détail</th></tr>${recents.results.map(ligneJournal).join("") || `<tr><td colspan="4" class="muted">Rien pour l'instant.</td></tr>`}</table></div>
<p><a class="lnk" href="/admin/activite">Voir tout le journal</a></p>`));
});

// ---------- Journal d'activité ----------
admin.get("/admin/activite", async (c) => {
  const a = c.get("admin")!;
  const qui = ["admin", "client", "visiteur"].includes(c.req.query("qui") ?? "") ? c.req.query("qui")! : "";
  const action = ACTIONS[c.req.query("action") ?? ""] ? c.req.query("action")! : "";
  const q = txt(c.req.query("q")).slice(0, 60);
  const jour = /^\d{4}-\d{2}-\d{2}$/.test(c.req.query("jour") ?? "") ? c.req.query("jour")! : "";
  const page = Math.max(1, Math.min(500, Number(c.req.query("page")) || 1));
  const w: string[] = [], b: unknown[] = [];
  if (qui) { w.push("acteur_type = ?"); b.push(qui); }
  if (action) { w.push("action = ?"); b.push(action); }
  if (q) { w.push("(acteur_nom LIKE ? OR detail LIKE ?)"); b.push(`%${q}%`, `%${q}%`); }
  if (jour) { w.push("date(le) = ?"); b.push(jour); }
  const { results } = await c.env.DB.prepare(`SELECT * FROM journal ${w.length ? "WHERE " + w.join(" AND ") : ""} ORDER BY id DESC LIMIT 101 OFFSET ?`).bind(...b, (page - 1) * 100).all<any>();
  const suite = results.length > 100;
  const qs = (p: number) => `/admin/activite?${new URLSearchParams({ ...(qui && { qui }), ...(action && { action }), ...(q && { q }), ...(jour && { jour }), page: String(p) })}`;
  return c.html(cadre("Journal d'activité", "activite", a, `<h1>Journal d'activité</h1><p class="muted" style="margin-top:-8px">Qui a fait quoi, et quand (heure de Lubumbashi).</p>
<form method="get" class="card" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;align-items:end">
<div><label style="margin-top:0">Qui</label><select name="qui"><option value="">Tout le monde</option><option value="admin"${qui === "admin" ? " selected" : ""}>Administrateurs</option><option value="client"${qui === "client" ? " selected" : ""}>Clients</option><option value="visiteur"${qui === "visiteur" ? " selected" : ""}>Visiteurs</option></select></div>
<div><label style="margin-top:0">Action</label><select name="action"><option value="">Toutes</option>${Object.entries(ACTIONS).map(([k, v]) => `<option value="${k}"${k === action ? " selected" : ""}>${v}</option>`).join("")}</select></div>
<div><label style="margin-top:0">Jour</label><input type="date" name="jour" value="${jour}"></div>
<div><label style="margin-top:0">Nom ou détail</label><input name="q" value="${esc(q)}" placeholder="Ex. : MD-1004"></div>
<div><button class="b" style="margin:0;width:100%">Filtrer</button></div></form>
<div class="scroll"><table><tr><th>Quand</th><th>Qui</th><th>Action</th><th>Détail</th><th>Adresse IP</th></tr>
${results.slice(0, 100).map((x) => ligneJournal(x).replace("</tr>", `<td class="muted">${esc(x.ip ?? "")}</td></tr>`)).join("") || `<tr><td colspan="5" class="muted">Aucune action trouvée.</td></tr>`}</table></div>
<p style="display:flex;gap:16px">${page > 1 ? `<a class="lnk" href="${qs(page - 1)}">‹ Plus récent</a>` : ""}${suite ? `<a class="lnk" href="${qs(page + 1)}">Plus ancien ›</a>` : ""}</p>`));
});

// ---------- En ligne et sessions ----------
admin.get("/admin/connectes", async (c) => {
  const a = c.get("admin")!;
  const moi = getCookie(c, COOKIE) ?? "";
  const [{ results: cs }, { results: as }] = await Promise.all([
    c.env.DB.prepare(`SELECT s.rowid AS rid, s.cree_le, s.vu_le, s.appareil, c.nom, c.post_nom, c.telephone FROM sessions s JOIN clients c ON c.id = s.client_id WHERE s.expire_le > datetime('now') ORDER BY COALESCE(s.vu_le, s.cree_le) DESC LIMIT 300`).all<any>(),
    c.env.DB.prepare(`SELECT s.rowid AS rid, s.id = ? AS moi, s.cree_le, s.vu_le, s.appareil, a.nom, a.role FROM admin_sessions s JOIN admins a ON a.id = s.admin_id WHERE s.expire_le > datetime('now') ORDER BY COALESCE(s.vu_le, s.cree_le) DESC`).bind(moi).all<any>(),
  ]);
  const ok = c.req.query("ok");
  const etat = (vu: string | null) => (enLigne(vu) ? `<span class="pt"></span><b>En ligne</b>` : `Vu ${quand(vu)}`);
  const fermer = (type: string, id: string) => `<form method="post" action="/admin/connectes/fermer" style="margin:0" onsubmit="return confirm('Déconnecter cette personne sur cet appareil ?')"><input type="hidden" name="type" value="${type}"><input type="hidden" name="id" value="${esc(id)}"><button class="b ghost" style="margin:0;padding:5px 10px">Déconnecter</button></form>`;
  const nbLigne = cs.filter((x) => enLigne(x.vu_le)).length + as.filter((x) => enLigne(x.vu_le)).length;
  return c.html(cadre("En ligne et sessions", "connectes", a, `<h1>En ligne et sessions</h1>${ok ? `<div class="ok">${esc(ok)}</div>` : ""}
<div class="kpis">${kpiB(nbLigne, "En ligne maintenant (10 min)")}${kpiB(cs.length, "Sessions clients ouvertes")}${kpiB(as.length, "Sessions admin ouvertes")}</div>
<h2>Administrateurs</h2><div class="scroll"><table><tr><th>Nom</th><th>État</th><th>Appareil</th><th>Connecté depuis</th><th></th></tr>
${as.map((x) => `<tr><td>${esc(x.nom)}<br><span class="muted">${x.role === "super_admin" ? "Super admin" : "Admin"}</span></td><td>${etat(x.vu_le)}</td><td>${esc(x.appareil ?? "—")}</td><td>${quand(x.cree_le)}</td><td>${x.moi ? `<span class="muted">Vous</span>` : fermer("admin", String(x.rid))}</td></tr>`).join("")}</table></div>
<h2>Clients</h2><div class="scroll"><table><tr><th>Client</th><th>État</th><th>Appareil</th><th>Connecté depuis</th><th></th></tr>
${cs.map((x) => `<tr><td>${esc(x.nom)} ${esc(x.post_nom)}<br><span class="muted">${telAff(x.telephone)}</span></td><td>${etat(x.vu_le)}</td><td>${esc(x.appareil ?? "—")}</td><td>${quand(x.cree_le)}</td><td>${fermer("client", String(x.rid))}</td></tr>`).join("") || `<tr><td colspan="5" class="muted">Aucune session ouverte.</td></tr>`}</table></div>
<p class="muted" style="font-size:13px">Les sessions ouvertes avant cette mise à jour n'ont pas encore d'appareil ni d'heure de connexion.</p>`));
});
admin.post("/admin/connectes/fermer", async (c) => {
  const a = c.get("admin")!;
  const f = await c.req.parseBody();
  const type = txt(f.type), id = Number(txt(f.id));
  if (!Number.isInteger(id)) return c.redirect("/admin/connectes");
  const qui = type === "admin"
    ? await c.env.DB.prepare("SELECT a.nom FROM admin_sessions s JOIN admins a ON a.id = s.admin_id WHERE s.rowid = ? AND s.id != ?").bind(id, getCookie(c, COOKIE) ?? "").first<{ nom: string }>()
    : await c.env.DB.prepare("SELECT c.nom || ' ' || c.post_nom AS nom FROM sessions s JOIN clients c ON c.id = s.client_id WHERE s.rowid = ?").bind(id).first<{ nom: string }>();
  if (!qui) return c.redirect("/admin/connectes");
  await c.env.DB.batch([
    c.env.DB.prepare(type === "admin" ? "DELETE FROM admin_sessions WHERE rowid = ?" : "DELETE FROM sessions WHERE rowid = ?").bind(id),
    journalStmt(c.env.DB, c, { type: "admin", id: a.id, nom: a.nom }, "session_fermee", qui.nom),
  ]);
  return c.redirect(`/admin/connectes?ok=${encodeURIComponent(`${qui.nom} est déconnecté de cet appareil.`)}`);
});

// ---------- App et partages ----------
admin.get("/admin/installations", async (c) => {
  const a = c.get("admin")!;
  const db = c.env.DB;
  const jours = derniersJours(14);
  const [k, plat, parJour, { results }] = await Promise.all([
    db.prepare(`SELECT COUNT(DISTINCT CASE WHEN type='installee' THEN appareil END) AS inst,
      COUNT(DISTINCT CASE WHEN type='installee' AND le > datetime('now','start of month') THEN appareil END) AS inst_mois,
      COUNT(DISTINCT CASE WHEN type='ouverte_app' AND le > datetime('now','-7 days') THEN appareil END) AS ouv7,
      SUM(type='partage') AS part, SUM(type='partage' AND le > datetime('now','-7 days')) AS part7 FROM evenements_app`).first<any>(),
    db.prepare(`SELECT COALESCE(plateforme,'Inconnu') AS p, COUNT(DISTINCT appareil) AS n FROM evenements_app WHERE type='installee' GROUP BY p ORDER BY n DESC`).all<any>(),
    db.prepare(`SELECT date(le) AS j, COUNT(DISTINCT appareil) AS n FROM evenements_app WHERE type='installee' AND le > datetime('now','-14 days') GROUP BY j`).all<any>(),
    db.prepare(`SELECT e.le, e.type, e.plateforme, c.nom, c.post_nom FROM evenements_app e LEFT JOIN clients c ON c.id = e.client_id WHERE e.type IN ('installee','partage') ORDER BY e.id DESC LIMIT 100`).all<any>(),
  ]);
  return c.html(cadre("App et partages", "installations", a, `<h1>App et partages</h1>
<div class="kpis">${kpiB(n0(k?.inst), "Téléphones avec l'app installée")}${kpiB(n0(k?.inst_mois), "Installations ce mois")}${kpiB(n0(k?.ouv7), "Téléphones qui ont ouvert l'app (7 jours)")}${kpiB(`${n0(k?.part)} <span style="font-size:14px;color:#5f6368">(${n0(k?.part7)} cette semaine)</span>`, "Partages de l'app")}</div>
<div class="grid2"><div class="card"><b>Installations, 14 derniers jours</b>${barres(jours, new Map(parJour.results.map((r: any) => [r.j, n0(r.n)])))}</div>
<div class="card"><b>Installations par appareil</b>${plat.results.map((r: any) => `<div class="kv"><span>${esc(r.p)}</span><b>${r.n}</b></div>`).join("") || `<p class="muted">Pas encore d'installation enregistrée.</p>`}</div></div>
<h2>Derniers événements</h2><div class="scroll"><table><tr><th>Quand</th><th>Événement</th><th>Appareil</th><th>Client</th></tr>
${results.map((x: any) => `<tr><td>${quand(x.le)}</td><td>${x.type === "installee" ? "App installée" : "App partagée"}</td><td>${esc(x.plateforme ?? "—")}</td><td>${x.nom ? `${esc(x.nom)} ${esc(x.post_nom)}` : `<span class="muted">Non connecté</span>`}</td></tr>`).join("") || `<tr><td colspan="4" class="muted">Rien pour l'instant.</td></tr>`}</table></div>
<p class="muted" style="font-size:13px">Le comptage a commencé avec cette mise à jour. Une installation est comptée quand le téléphone installe l'app ou l'ouvre depuis l'écran d'accueil.</p>`));
});

// ---------- Exports CSV ----------
const EXPORTS: Record<string, { nom: string; sql: string }> = {
  clients: { nom: "Clients", sql: "SELECT id, nom, post_nom, telephone, email, ville, CASE actif WHEN 1 THEN 'actif' ELSE 'suspendu' END AS etat, cree_le AS inscrit_le, vu_le AS derniere_visite FROM clients ORDER BY id" },
  demandes: { nom: "Demandes", sql: "SELECT 'MD-' || (1000 + d.id) AS numero, d.site AS service, c.nom || ' ' || c.post_nom AS client, c.telephone, d.ville, d.mode, d.statut, d.poids_g, d.prix_articles, d.frais_livraison, d.total, d.cree_le, (SELECT COUNT(*) FROM articles x WHERE x.demande_id = d.id) AS nb_liens FROM demandes d JOIN clients c ON c.id = d.client_id ORDER BY d.id" },
  paiements: { nom: "Paiements", sql: "SELECT p.le AS date, 'MD-' || (1000 + p.demande_id) AS demande, p.montant, p.devise, p.moyen, p.reference, a.nom AS enregistre_par FROM paiements p LEFT JOIN admins a ON a.id = p.admin_id ORDER BY p.id" },
  journal: { nom: "Journal d'activité", sql: "SELECT le AS date, acteur_type, acteur_nom, action, detail, ip FROM journal ORDER BY id DESC LIMIT 20000" },
};
admin.get("/admin/exports", (c) => {
  const a = c.get("admin")!;
  return c.html(cadre("Exports", "export", a, `<h1>Exports</h1><p class="muted" style="margin-top:-8px">Fichiers CSV qui s'ouvrent dans Excel ou Google Sheets. Chaque export est noté dans le journal.</p>
<div class="kpis">${Object.entries(EXPORTS).map(([k, v]) => `<a class="kpi" href="/admin/exports/${k}.csv"><div class="n" style="font-size:18px">${svg("export")} ${v.nom}</div><div class="l">Télécharger le CSV</div></a>`).join("")}</div>`));
});
admin.get("/admin/exports/:fichier", async (c) => {
  const a = c.get("admin")!;
  const cle = c.req.param("fichier").replace(/\.csv$/, "");
  const e = EXPORTS[cle];
  if (!e) return c.notFound();
  const { results } = await c.env.DB.prepare(e.sql).all<Record<string, unknown>>();
  const cols = results.length ? Object.keys(results[0]) : [];
  // Une cellule qui ressemble à une formule est neutralisée pour Excel (les numéros de téléphone restent tels quels).
  const cell = (v: unknown) => { let s2 = v == null ? "" : String(v); if (/^[=@]/.test(s2) || /^[+\-](?!\d+$)/.test(s2)) s2 = "'" + s2; return /[",;\n\r]/.test(s2) ? `"${s2.replace(/"/g, '""')}"` : s2; };
  const csv = "\uFEFF" + [cols.join(";"), ...results.map((r) => cols.map((k) => cell(r[k])).join(";"))].join("\r\n");
  await journaliser(c, { type: "admin", id: a.id, nom: a.nom }, "export", `${e.nom} (${results.length} lignes)`);
  return c.body(csv, 200, { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="md-${cle}-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" });
});
