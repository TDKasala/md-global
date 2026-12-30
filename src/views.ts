import { HEAD_PWA, BANNIERE_INSTALL, notifScript } from "./pwa";

export const VILLES = ["Lubumbashi", "Kolwezi", "Kipushi"] as const;

export function esc(v: unknown): string {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

const CSS = `
:root{--g:#8cc63f;--ink:#111;--muted:#5f6368;--line:#e2e4e6;--bg:#f6f7f8}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:16px;line-height:1.5}
.bar{background:#111;color:#fff;padding:14px 16px;display:flex;justify-content:space-between;align-items:center}
.logo{font-weight:800;font-size:18px;color:#fff;text-decoration:none;display:flex;align-items:center;gap:8px}.logo img{width:30px;height:30px;border-radius:8px}.logo b{color:var(--g)}
.bar a.lien{color:#fff;font-size:14px;text-decoration:none}
main{max-width:460px;margin:0 auto;padding:20px 16px 96px}
h1{font-size:22px;margin:8px 0 4px}
.sub{color:var(--muted);margin:0 0 16px;font-size:14px}
label{display:block;font-size:13px;color:var(--muted);margin:14px 0 4px}
input,select{width:100%;font:inherit;padding:12px;border:1px solid #d6d9dc;border-radius:10px;background:#fff;color:var(--ink)}
input:focus,select:focus{outline:2px solid var(--g);border-color:var(--g)}
.tel{display:flex;gap:8px}.tel span{padding:12px;border:1px solid #d6d9dc;border-radius:10px;background:#fff;font-weight:700}
button,.btn{display:block;width:100%;text-align:center;font:inherit;font-weight:700;background:var(--g);color:#111;border:0;border-radius:10px;padding:13px;margin-top:20px;cursor:pointer;text-decoration:none}
.btn.ghost,button.ghost{background:#fff;border:1.5px solid #111}button.danger{background:#fff;color:#b3261e;border:1.5px solid #b3261e}
.err{background:#fdecec;color:#8a1c1c;border-radius:10px;padding:10px 12px;margin:12px 0;font-size:14px}
.ok{background:#eef7e2;color:#2e4d10;border-radius:10px;padding:10px 12px;margin:12px 0;font-size:14px}
.foot{text-align:center;font-size:14px;color:var(--muted);margin-top:14px}.foot a{color:#111;font-weight:700}
.tile{background:#fff;border:1px solid var(--line);border-radius:14px;padding:16px;display:flex;align-items:center;gap:14px;margin-bottom:12px;color:inherit;text-decoration:none}
.ic{width:46px;height:46px;border-radius:12px;background:#111;color:var(--g);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:18px;flex:none}
.tb{background:#fff;border:1px solid var(--line);border-radius:14px;margin-bottom:12px;overflow:hidden}.tb .tile{border:0;border-radius:0;margin:0}.tb .app{display:flex;align-items:center;justify-content:center;min-height:44px;border-top:1px solid var(--line);font-size:13px;font-weight:600;color:inherit;text-decoration:none}@supports(-webkit-touch-callout:none){.tb .app{display:none}}
.tile .t{font-weight:700}.tile .s{font-size:13px;color:var(--muted)}
.card{background:#fff;border:1px solid var(--line);border-radius:12px;padding:14px;margin-bottom:12px}
.vide{color:var(--muted);font-size:14px}
nav.bas{position:fixed;bottom:0;left:0;right:0;background:#fff;border-top:1px solid var(--line);display:flex;justify-content:space-around;padding:12px 0}
nav.bas a{color:var(--muted);text-decoration:none;font-size:13px}nav.bas a.on{color:#111;font-weight:700}
hr{border:0;border-top:1px solid var(--line);margin:24px 0}
`;

export function page(titre: string, corps: string, opts: { connecte?: boolean; actif?: string } = {}): string {
  const nav = opts.connecte
    ? `<nav class="bas"><a href="/" class="${opts.actif === "accueil" ? "on" : ""}">Accueil</a><a href="/commandes" class="${opts.actif === "commandes" ? "on" : ""}">Commandes</a><a href="/profil" class="${opts.actif === "profil" ? "on" : ""}">Profil</a></nav>`
    : "";
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(titre)} · MD Global Market</title>${HEAD_PWA}<style>${CSS}</style></head>
<body><div class="bar"><a class="logo" href="/"><img src="/icons/icon-192.png?v=2" alt="">MD <b>Global</b></a>${opts.connecte ? `<form method="post" action="/deconnexion" style="margin:0"><button style="all:unset;color:#fff;font-size:14px;cursor:pointer">Déconnexion</button></form>` : ""}</div>
<main>${corps}</main>${nav}${BANNIERE_INSTALL}${opts.connecte ? notifScript("/api/notifs", "Son et vibration quand votre commande avance.") : ""}</body></html>`;
}

function erreurs(liste: string[]): string {
  return liste.length ? `<div class="err">${liste.map(esc).join("<br>")}</div>` : "";
}

function optionsVilles(sel?: string | null): string {
  return `<option value="">Choisir…</option>` + VILLES.map((v) => `<option${v === sel ? " selected" : ""}>${v}</option>`).join("");
}

export function inscription(err: string[] = [], v: Record<string, string> = {}): string {
  return page("Créer mon compte", `
<h1>Créer mon compte</h1><p class="sub">Achetez en Chine, recevez au Congo.</p>${erreurs(err)}
<form method="post" action="/inscription">
<label for="nom">Nom</label><input id="nom" name="nom" required maxlength="60" value="${esc(v.nom)}" autocomplete="family-name">
<label for="post_nom">Post-nom</label><input id="post_nom" name="post_nom" required maxlength="60" value="${esc(v.post_nom)}">
<label for="telephone">Téléphone</label><div class="tel"><span>+243</span><input id="telephone" name="telephone" required inputmode="tel" placeholder="81 234 5678" value="${esc(v.telephone)}" autocomplete="tel-national"></div>
<label for="email">Email (facultatif)</label><input id="email" name="email" type="email" maxlength="120" value="${esc(v.email)}" autocomplete="email">
<label for="mot_de_passe">Mot de passe</label><input id="mot_de_passe" name="mot_de_passe" type="password" required minlength="6" autocomplete="new-password">
<button>Créer mon compte</button></form>
<p class="foot" style="font-size:12px">En créant un compte, vous acceptez les <a href="/conditions">conditions de vente</a> et la <a href="/confidentialite">politique de confidentialité</a>.</p>
<p class="foot">Déjà inscrit ? <a href="/connexion">Se connecter</a></p>`);
}

export function connexion(err: string[] = [], tel = ""): string {
  return page("Connexion", `
<h1>Se connecter</h1><p class="sub">Entrez votre numéro et votre mot de passe.</p>${erreurs(err)}
<form method="post" action="/connexion">
<label for="telephone">Téléphone</label><div class="tel"><span>+243</span><input id="telephone" name="telephone" required inputmode="tel" placeholder="81 234 5678" value="${esc(tel)}" autocomplete="tel-national"></div>
<p style="font-size:12px;color:#5f6368;margin:6px 0 0">Numéro étranger ? Tapez-le avec + au début.</p>
<label for="mot_de_passe">Mot de passe</label><input id="mot_de_passe" name="mot_de_passe" type="password" required autocomplete="current-password">
<button>Se connecter</button></form>
<p class="foot"><a href="/mot-de-passe-oublie">Mot de passe oublié ?</a></p>
<p class="foot">Pas encore de compte ? <a href="/inscription">Créer un compte</a></p>`);
}

export function motDePasseOublie(err: string[] = [], tel = ""): string {
  return page("Mot de passe oublié", `
<h1>Mot de passe oublié</h1><p class="sub">Appelez ou écrivez au bureau MD Global. L'équipe vous donne un code à 6 chiffres, valable 30 minutes.</p>${erreurs(err)}
<form method="post" action="/mot-de-passe-oublie">
<label for="telephone">Téléphone</label><div class="tel"><span>+243</span><input id="telephone" name="telephone" required inputmode="tel" placeholder="81 234 5678" value="${esc(tel)}" autocomplete="tel-national"></div>
<label for="code">Code reçu</label><input id="code" name="code" required inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code">
<label for="mot_de_passe">Nouveau mot de passe</label><input id="mot_de_passe" name="mot_de_passe" type="password" required minlength="6" autocomplete="new-password">
<button>Changer mon mot de passe</button></form>
<p class="foot"><a href="/connexion">Retour à la connexion</a></p>`);
}

// Bouton « Partager l'app » : menu de partage du téléphone, sinon WhatsApp.
const ICONE_PARTAGE = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>`;
export const LIEN_PARTAGE = `https://wa.me/?text=${encodeURIComponent("MD Global Market : achetez sur Shein, Alibaba et Pinduoduo, recevez au Congo. https://mdglobal.kasalatechnologies.co.za/?source=partage")}`;
export const PARTAGE = `<a class="tile" href="https://wa.me/?text=${encodeURIComponent("MD Global Market : achetez sur Shein, Alibaba et Pinduoduo, recevez au Congo. https://mdglobal.kasalatechnologies.co.za/?source=partage")}" onclick="return window.mdPartager?window.mdPartager():true"><div class="ic" style="background:var(--g);color:#111">${ICONE_PARTAGE}</div><div><div class="t">Partager l'app</div><div class="s">Envoyez MD Global à un proche</div></div></a>`;

export type Client = { id: number; nom: string; post_nom: string; telephone: string; email: string | null; ville: string | null };

export function accueil(c: Client): string {
  return page("Accueil", `
<h1>Bonjour ${esc(c.nom)}</h1><p class="sub">Où voulez-vous acheter ?</p>
<div class="tb"><a class="tile" href="/shein"><div class="ic">S</div><div><div class="t">Shein</div><div class="s">Commandez sur Shein, on livre</div></div></a><a class="app" href="https://play.google.com/store/apps/details?id=com.zzkko" target="_blank" rel="noopener" aria-label="Télécharger l'application Shein">Télécharger l'application</a></div>
<div class="tb"><a class="tile" href="/lien/alibaba"><div class="ic">A</div><div><div class="t">Alibaba</div><div class="s">Collez le lien, on achète pour vous</div></div></a><a class="app" href="https://play.google.com/store/apps/details?id=com.alibaba.intl.android.apps.poseidon" target="_blank" rel="noopener" aria-label="Télécharger l'application Alibaba">Télécharger l'application</a></div>
<a class="tile" href="/lien/pinduoduo"><div class="ic">P</div><div><div class="t">Pinduoduo</div><div class="s">Collez le lien, on achète pour vous</div></div></a>`, { connecte: true, actif: "accueil" });
}

export function bientot(titre: string): string {
  return page(titre, `<h1>${esc(titre)}</h1><div class="card vide">Cette partie arrive à l'étape 2.</div><a class="btn ghost" href="/">Retour à l'accueil</a>`, { connecte: true, actif: titre === "Mes commandes" ? "commandes" : "accueil" });
}

export function profil(c: Client, telAffiche: string, msg: { ok?: string; err?: string[] } = {}): string {
  return page("Profil", `
<h1>Mon profil</h1><p class="sub">${esc(telAffiche)}</p>
${msg.ok ? `<div class="ok">${esc(msg.ok)}</div>` : ""}${erreurs(msg.err ?? [])}
<form method="post" action="/profil">
<label for="nom">Nom</label><input id="nom" name="nom" required maxlength="60" value="${esc(c.nom)}">
<label for="post_nom">Post-nom</label><input id="post_nom" name="post_nom" required maxlength="60" value="${esc(c.post_nom)}">
<label for="email">Email (facultatif)</label><input id="email" name="email" type="email" maxlength="120" value="${esc(c.email)}">
<label for="ville">Ville de livraison</label><select id="ville" name="ville">${optionsVilles(c.ville)}</select>
<button>Enregistrer</button></form>
<hr>
<h1 style="font-size:18px">Changer le mot de passe</h1>
<form method="post" action="/profil/mot-de-passe">
<label for="actuel">Mot de passe actuel</label><input id="actuel" name="actuel" type="password" required autocomplete="current-password">
<label for="nouveau">Nouveau mot de passe</label><input id="nouveau" name="nouveau" type="password" required minlength="6" autocomplete="new-password">
<button>Changer le mot de passe</button></form>
<hr>
<h1 style="font-size:18px">Alertes</h1>
<p class="sub">Un son et une vibration quand votre commande avance.</p>
<button type="button" class="ghost" data-md-son>Son et vibration : activés</button>
<hr>
<p class="foot"><a href="/conditions">Conditions de vente</a> · <a href="/confidentialite">Confidentialité</a></p>
<hr>
<h1 style="font-size:18px">Supprimer mon compte</h1>
<p class="sub">Votre compte et toutes vos commandes seront effacés pour de bon.</p>
<form method="post" action="/profil/supprimer" onsubmit="return confirm('Supprimer définitivement votre compte ? Impossible de revenir en arrière.')">
<label for="mdp_suppr">Mot de passe</label><input id="mdp_suppr" name="mdp_suppr" type="password" required autocomplete="current-password">
<button class="danger">Supprimer mon compte</button></form>
`, { connecte: true, actif: "profil" });
}
