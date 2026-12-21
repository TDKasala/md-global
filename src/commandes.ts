import { Hono } from "hono";
import { page, esc, VILLES, type Client } from "./views";
import { journalStmt } from "./journal";
import { alerterEquipe, enFond } from "./alertes";
import { blocsClient } from "./suivi";

type Env = { DB: D1Database; FICHIERS: R2Bucket };
type Vars = { client: Client | null };
export const commandes = new Hono<{ Bindings: Env; Variables: Vars }>();

export type Site = "shein" | "alibaba" | "pinduoduo";
const SITES: Record<Site, { nom: string; lettre: string; lien: string; boutonTexte: string; note?: string }> = {
  shein: { nom: "Shein", lettre: "S", lien: "https://play.google.com/store/apps/details?id=com.zzkko", boutonTexte: "Ouvrir Shein" },
  alibaba: { nom: "Alibaba", lettre: "A", lien: "https://play.google.com/store/apps/details?id=com.alibaba.intl.android.apps.poseidon", boutonTexte: "Ouvrir Alibaba" },
  pinduoduo: {
    nom: "Pinduoduo", lettre: "P", lien: "https://www.pinduoduo.com", boutonTexte: "Ouvrir Pinduoduo",
    note: "Pinduoduo n'est pas sur le Play Store. Le bouton ouvre son site.",
  },
};

export const STATUTS: Record<string, string> = {
  recue: "Reçue", devis: "À payer", payee: "Payée", achetee: "Achetée en Chine",
  recue_as: "Reçue en Afrique du Sud", transit: "En transit", arrivee: "Arrivée au Congo",
  prete: "Prête", livree: "Livrée", annulee: "Annulée",
};
const ETAPES_SHEIN = ["recue", "recue_as", "devis", "payee", "transit", "arrivee", "prete", "livree"];
const ETAPES_CHINE = ["recue", "devis", "payee", "achetee", "recue_as", "transit", "arrivee", "prete", "livree"];

export function libelleStatut(statut: string, site: string, mode: string): string {
  if (statut === "recue") return site === "shein" ? "Colis attendu" : "En attente du devis";
  if (statut === "prete") return mode === "domicile" ? "En livraison" : "Prête au retrait";
  return STATUTS[statut] ?? statut;
}
export const numero = (id: number) => `MD-${1000 + id}`;
const dollars = (v: number | null) => (v == null ? "—" : `${v.toFixed(2).replace(".", ",")} $`);
const dateFr = (s: string) => new Date(s.replace(" ", "T") + "Z").toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "Africa/Lubumbashi" });

const CSS2 = `<style>
.radio{display:flex;gap:8px;margin-top:4px}.radio label{flex:1;margin:0;text-align:center;border:1px solid #d6d9dc;border-radius:10px;padding:11px;background:#fff;color:#111;font-weight:600;cursor:pointer}
.radio input{display:none}.radio input:checked+span{font-weight:800}.radio label:has(input:checked){border:1.5px solid #111}
.steps{font-size:14px;margin:0;padding-left:20px}.steps li{margin-bottom:4px}
.art{border:1px solid #e2e4e6;border-radius:12px;padding:12px;margin-top:12px;background:#fff}.art label{margin-top:8px}
.row{display:block;background:#fff;border:1px solid #e2e4e6;border-radius:12px;padding:12px;margin-bottom:8px;color:inherit;text-decoration:none}
.row .top{display:flex;justify-content:space-between;font-weight:700}.row .d{font-size:12px;color:#5f6368}
.pill{display:inline-block;font-size:12px;font-weight:700;border-radius:999px;padding:2px 9px;background:#eef7e2;color:#2e4d10;margin-top:6px}
.pill.gris{background:#eceef0;color:#5f6368}.pill.vert{background:#8cc63f;color:#111}
.track{list-style:none;margin:0;padding:0 0 0 22px}.track li{position:relative;padding:0 0 14px;color:#5f6368}
.track li::before{content:"";position:absolute;left:-18px;top:5px;width:10px;height:10px;border-radius:50%;background:#d6d9dc}
.track li.fait{color:#111}.track li.fait::before{background:#8cc63f}.track li.ici{color:#111;font-weight:700}.track li.ici::before{background:#111}
.kv{display:flex;justify-content:space-between;font-size:14px;padding:3px 0}.kv.tot{font-weight:800;border-top:1px solid #e2e4e6;margin-top:6px;padding-top:8px}
</style>`;

function choixVille(sel?: string | null) {
  return `<select id="ville" name="ville" required><option value="">Choisir…</option>${VILLES.map((v) => `<option${v === sel ? " selected" : ""}>${v}</option>`).join("")}</select>`;
}
function choixMode(sel = "retrait") {
  return `<div class="radio"><label><input type="radio" name="mode" value="retrait"${sel !== "domicile" ? " checked" : ""}><span>Bureau MD</span></label><label><input type="radio" name="mode" value="domicile"${sel === "domicile" ? " checked" : ""}><span>Domicile</span></label></div>
<p style="font-size:12px;color:#5f6368;margin:6px 0 0">La livraison à domicile est payante.</p>`;
}
async function reglage(db: D1Database, cle: string): Promise<string> {
  const r = await db.prepare("SELECT valeur FROM reglages WHERE cle = ?").bind(cle).first<{ valeur: string | null }>();
  return r?.valeur?.trim() ?? "";
}
const multi = (s: string) => esc(s).replace(/\n/g, "<br>");
const erreurs = (e: string[]) => (e.length ? `<div class="err">${e.map(esc).join("<br>")}</div>` : "");
const txt = (v: unknown) => (typeof v === "string" ? v.trim() : "");

// Garde le premier lien http(s) d'un texte copié depuis l'app (souvent "titre + lien").
export function extraireLien(saisie: string): string | null {
  const m = saisie.match(/https?:\/\/[^\s<>"'，。】]+/i);
  if (!m) return null;
  try {
    const u = new URL(m[0]);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString().slice(0, 2000) : null;
  } catch { return null; }
}

// ---------- Shein ----------
function pageShein(c: Client, adresse: string, err: string[] = [], v: Record<string, string> = {}) {
  const s = SITES.shein;
  return page("Shein", CSS2 + `
<h1>Shein</h1><p class="sub">Vous commandez sur Shein, nous livrons au Congo.</p>
<div class="card"><ol class="steps">
<li>Ouvrez Shein et passez votre commande.</li>
<li>Livraison à l'adresse MD en Afrique du Sud :<br><b>${adresse ? multi(adresse) : "communiquée bientôt"}</b></li>
<li>Revenez ici et déclarez votre colis.</li></ol></div>
<a class="btn ghost" href="${s.lien}" target="_blank" rel="noopener">${s.boutonTexte}</a>
<hr><h1 style="font-size:18px">Déclarer mon colis</h1>${erreurs(err)}
<form method="post" action="/shein">
<label for="ref_shein">Numéro de commande Shein</label><input id="ref_shein" name="ref_shein" required maxlength="60" value="${esc(v.ref_shein)}">
<label for="note">Contenu du colis (facultatif)</label><input id="note" name="note" maxlength="300" placeholder="Ex. : 2 robes, 1 sac" value="${esc(v.note)}">
<label for="ville">Ville de livraison</label>${choixVille(v.ville ?? c.ville)}
<label>Réception</label>${choixMode(v.mode)}
<button>Déclarer mon colis</button></form>`, { connecte: true, actif: "accueil" });
}

commandes.get("/shein", async (c) => c.html(pageShein(c.get("client")!, await reglage(c.env.DB, "adresse_afrique_sud"))));

commandes.post("/shein", async (c) => {
  const cl = c.get("client")!;
  const f = await c.req.parseBody();
  const v = { ref_shein: txt(f.ref_shein), note: txt(f.note), ville: txt(f.ville), mode: txt(f.mode) };
  const err: string[] = [];
  if (!v.ref_shein) err.push("Entrez le numéro de commande Shein.");
  if (!(VILLES as readonly string[]).includes(v.ville)) err.push("Choisissez une ville de livraison.");
  if (v.mode !== "retrait" && v.mode !== "domicile") err.push("Choisissez le mode de réception.");
  if (err.length) return c.html(pageShein(cl, await reglage(c.env.DB, "adresse_afrique_sud"), err, v), 400);
  const d = await c.env.DB.prepare(
    "INSERT INTO demandes (client_id, site, ville, mode, ref_shein, note) VALUES (?, 'shein', ?, ?, ?, ?) RETURNING id"
  ).bind(cl.id, v.ville, v.mode, v.ref_shein.slice(0, 60), v.note.slice(0, 300) || null).first<{ id: number }>();
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT INTO historique (demande_id, statut, par) VALUES (?, 'recue', 'client')").bind(d!.id),
    journalStmt(c.env.DB, c, { type: "client", id: cl.id, nom: `${cl.nom} ${cl.post_nom}` }, "demande", `${numero(d!.id)} · Shein`),
  ]);
  enFond(c, alerterEquipe(c.env.DB, { titre: `Nouvelle demande ${numero(d!.id)}`, texte: `Shein · ${v.ville} · ${cl.nom} ${cl.post_nom}`, url: `/admin/demandes/${d!.id}`, demande_id: d!.id }));
  return c.redirect(`/commandes/${d!.id}?nouvelle=1`);
});

// ---------- Alibaba / Pinduoduo ----------
export const NB_ARTICLES = 20;
const ligneArticle = (i: number, v: Record<string, string>) => `<div class="art" data-i="${i}"><div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:14px">Article <span class="num">${i + 1}</span></b>${i ? `<button type="button" class="suppr" aria-label="Retirer cet article" style="all:unset;cursor:pointer;color:#5f6368;font-size:13px;padding:2px 6px">Retirer</button>` : ""}</div>
<label for="lien${i}">Lien de l'article ou du panier</label><input id="lien${i}" name="lien${i}" ${i ? "" : "required "}placeholder="Collez ici" value="${esc(v["lien" + i])}">
<div style="display:flex;gap:8px"><div style="flex:2"><label for="options${i}">Taille, couleur</label><input id="options${i}" name="options${i}" maxlength="120" value="${esc(v["options" + i])}"></div>
<div style="flex:1"><label for="quantite${i}">Quantité</label><input id="quantite${i}" name="quantite${i}" type="number" min="1" max="999" value="${esc(v["quantite" + i] || "1")}"></div></div></div>`;
// Ajoute ou retire des articles sans recharger la page (jusqu'à 20).
const JS_ARTICLES = `<script>(function(){var box=document.getElementById("arts"),add=document.getElementById("ajout"),max=${NB_ARTICLES};
function renum(){var l=box.querySelectorAll(".art");l.forEach(function(a,i){a.querySelector(".num").textContent=i+1;a.querySelectorAll("input").forEach(function(x){var b=x.name.replace(/\\d+$/,"");x.name=b+i;x.id=b+i});a.querySelectorAll("label").forEach(function(lb){var f=lb.getAttribute("for");if(f)lb.setAttribute("for",f.replace(/\\d+$/,"")+i)})});
add.style.display=l.length>=max?"none":"block";document.getElementById("compte").textContent=l.length+" / "+max}
box.addEventListener("click",function(e){var t=e.target.closest(".suppr");if(!t)return;t.closest(".art").remove();renum()});
add.addEventListener("click",function(){var l=box.querySelectorAll(".art");if(l.length>=max)return;var n=document.getElementById("modele").content.firstElementChild.cloneNode(true);box.appendChild(n);renum();n.querySelector("input").focus()});
renum()})();</script>`;
function pageLien(c: Client, site: "alibaba" | "pinduoduo", err: string[] = [], v: Record<string, string> = {}) {
  const s = SITES[site];
  // Affiche les articles déjà remplis (ou un seul pour commencer).
  let n = 1;
  for (let i = 0; i < NB_ARTICLES; i++) if (v["lien" + i]) n = i + 1;
  let lignes = "";
  for (let i = 0; i < n; i++) lignes += ligneArticle(i, v);
  return page(s.nom, CSS2 + `
<h1>${s.nom}</h1><p class="sub">Collez le lien, nous achetons pour vous.</p>
<div class="card"><ol class="steps">
<li>Ouvrez ${s.nom} et choisissez vos articles.</li>
<li>Copiez le lien de l'article ou de votre panier.</li>
<li>Revenez ici, collez-le et envoyez.</li></ol>${s.note ? `<p style="font-size:13px;color:#5f6368;margin:8px 0 0">${s.note}</p>` : ""}</div>
<a class="btn ghost" href="${s.lien}" target="_blank" rel="noopener">${s.boutonTexte}</a>
<hr>${erreurs(err)}
<form method="post" action="/lien/${site}"><div id="arts">${lignes}</div>
<template id="modele">${ligneArticle(1, {})}</template>
<button type="button" id="ajout" class="btn ghost" style="margin-top:12px">+ Ajouter un autre article</button>
<p style="font-size:12px;color:#5f6368;margin:6px 0 0;text-align:center">Jusqu'à ${NB_ARTICLES} liens par demande · <span id="compte">${n} / ${NB_ARTICLES}</span></p>
<label for="note">Message pour MD (facultatif)</label><input id="note" name="note" maxlength="300" value="${esc(v.note)}">
<label for="ville">Ville de livraison</label>${choixVille(v.ville ?? c.ville)}
<label>Réception</label>${choixMode(v.mode)}
<button>Envoyer à MD</button></form>
<p class="foot">MD vous envoie le prix total avant tout paiement.</p>${JS_ARTICLES}`, { connecte: true, actif: "accueil" });
}

function siteChine(p: string): "alibaba" | "pinduoduo" | null {
  return p === "alibaba" || p === "pinduoduo" ? p : null;
}

commandes.get("/lien/:site", (c) => {
  const site = siteChine(c.req.param("site"));
  if (!site) return c.notFound();
  return c.html(pageLien(c.get("client")!, site));
});

commandes.post("/lien/:site", async (c) => {
  const site = siteChine(c.req.param("site"));
  if (!site) return c.notFound();
  const cl = c.get("client")!;
  const f = await c.req.parseBody();
  const v: Record<string, string> = { note: txt(f.note), ville: txt(f.ville), mode: txt(f.mode) };
  const err: string[] = [];
  const articles: { lien: string; options: string | null; quantite: number }[] = [];
  for (let i = 0; i < NB_ARTICLES; i++) {
    v["lien" + i] = txt(f["lien" + i]); v["options" + i] = txt(f["options" + i]); v["quantite" + i] = txt(f["quantite" + i]);
    if (!v["lien" + i]) continue;
    const lien = extraireLien(v["lien" + i]);
    const q = Number(v["quantite" + i] || "1");
    if (!lien) err.push(`Article ${i + 1} : ce n'est pas un lien valide. Copiez le lien depuis ${SITES[site].nom}.`);
    else if (!Number.isInteger(q) || q < 1 || q > 999) err.push(`Article ${i + 1} : quantité invalide.`);
    else articles.push({ lien, options: v["options" + i].slice(0, 120) || null, quantite: q });
  }
  if (!articles.length && !err.length) err.push("Collez au moins un lien.");
  if (!(VILLES as readonly string[]).includes(v.ville)) err.push("Choisissez une ville de livraison.");
  if (v.mode !== "retrait" && v.mode !== "domicile") err.push("Choisissez le mode de réception.");
  if (err.length) return c.html(pageLien(cl, site, err, v), 400);

  const d = await c.env.DB.prepare(
    "INSERT INTO demandes (client_id, site, ville, mode, note) VALUES (?, ?, ?, ?, ?) RETURNING id"
  ).bind(cl.id, site, v.ville, v.mode, v.note.slice(0, 300) || null).first<{ id: number }>();
  await c.env.DB.batch([
    ...articles.map((a) => c.env.DB.prepare("INSERT INTO articles (demande_id, lien, options, quantite) VALUES (?, ?, ?, ?)").bind(d!.id, a.lien, a.options, a.quantite)),
    c.env.DB.prepare("INSERT INTO historique (demande_id, statut, par) VALUES (?, 'recue', 'client')").bind(d!.id),
    journalStmt(c.env.DB, c, { type: "client", id: cl.id, nom: `${cl.nom} ${cl.post_nom}` }, "demande", `${numero(d!.id)} · ${SITES[site].nom} · ${articles.length} lien${articles.length > 1 ? "s" : ""}`),
  ]);
  enFond(c, alerterEquipe(c.env.DB, { titre: `Nouvelle demande ${numero(d!.id)}`, texte: `${SITES[site].nom} · ${articles.length} lien${articles.length > 1 ? "s" : ""} · ${v.ville}`, url: `/admin/demandes/${d!.id}`, demande_id: d!.id }));
  return c.redirect(`/commandes/${d!.id}?nouvelle=1`);
});

// ---------- Mes commandes ----------
type Demande = { id: number; site: string; ville: string; mode: string; ref_shein: string | null; note: string | null; poids_g: number | null; prix_articles: number | null; frais_livraison: number | null; total: number | null; statut: string; cree_le: string };

function pill(d: Demande) {
  const cls = d.statut === "devis" ? "vert" : ["recue", "livree", "annulee"].includes(d.statut) ? "gris" : "";
  return `<span class="pill ${cls}">${esc(libelleStatut(d.statut, d.site, d.mode))}</span>`;
}

commandes.get("/commandes", async (c) => {
  const cl = c.get("client")!;
  const { results } = await c.env.DB.prepare("SELECT * FROM demandes WHERE client_id = ? ORDER BY id DESC LIMIT 100").bind(cl.id).all<Demande>();
  const liste = results.length
    ? results.map((d) => `<a class="row" href="/commandes/${d.id}"><div class="top"><span>${SITES[d.site as Site]?.nom ?? esc(d.site)} · ${numero(d.id)}</span><span>${dollars(d.total)}</span></div><div class="d">${esc(d.ville)} · ${dateFr(d.cree_le)}</div>${pill(d)}</a>`).join("")
    : `<div class="card vide">Vous n'avez pas encore de commande.</div><a class="btn" href="/">Commencer</a>`;
  return c.html(page("Mes commandes", CSS2 + `<h1>Mes commandes</h1><p class="sub">Touchez une commande pour voir le suivi.</p>${liste}`, { connecte: true, actif: "commandes" }));
});

commandes.get("/commandes/:id", async (c) => {
  const cl = c.get("client")!;
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.notFound();
  const d = await c.env.DB.prepare("SELECT * FROM demandes WHERE id = ? AND client_id = ?").bind(id, cl.id).first<Demande>();
  if (!d) return c.notFound();
  const [{ results: arts }, { results: hist }] = await Promise.all([
    c.env.DB.prepare("SELECT lien, options, quantite FROM articles WHERE demande_id = ? ORDER BY id").bind(id).all<{ lien: string; options: string | null; quantite: number }>(),
    c.env.DB.prepare("SELECT statut, le FROM historique WHERE demande_id = ? ORDER BY id").bind(id).all<{ statut: string; le: string }>(),
  ]);
  const bureau = d.mode === "retrait" ? await reglage(c.env.DB, `bureau_${d.ville}`) : "";
  const [instr, taux] = d.statut === "devis" ? await Promise.all([reglage(c.env.DB, "instructions_paiement"), reglage(c.env.DB, "taux_cdf")]) : ["", ""];
  const tauxN = Number(taux);
  const payer = d.statut === "devis" ? `<div class="card" style="border:1.5px solid #8cc63f"><b>Comment payer</b><p style="font-size:14px;margin:6px 0 0">${instr ? multi(instr) : "Payez par M-Pesa, Orange Money, Airtel Money ou en cash au bureau MD. MD confirme ensuite votre paiement ici."}</p>${d.total != null && tauxN > 0 ? `<p style="font-size:13px;color:#5f6368;margin:8px 0 0">Soit ${Math.round(d.total * tauxN).toLocaleString("fr-FR")} CDF.</p>` : ""}</div>` : "";
  const dates = new Map(hist.map((h) => [h.statut, h.le]));
  const etapes = d.site === "shein" ? ETAPES_SHEIN : ETAPES_CHINE;
  const pos = etapes.indexOf(d.statut);
  const suivi = d.statut === "annulee"
    ? `<div class="card">Cette commande a été annulée.</div>`
    : `<div class="card"><ol class="track">${etapes.map((e, i) => `<li class="${i < pos ? "fait" : i === pos ? "ici" : ""}">${esc(libelleStatut(e, d.site, d.mode))}${dates.get(e) ? `<br><span style="font-size:12px;color:#5f6368;font-weight:400">${dateFr(dates.get(e)!)}</span>` : ""}</li>`).join("")}</ol></div>`;
  const prix = d.total != null
    ? `<div class="card">${d.prix_articles != null ? `<div class="kv"><span>Articles</span><span>${dollars(d.prix_articles)}</span></div>` : ""}${d.poids_g != null ? `<div class="kv"><span>Transport (${(d.poids_g / 1000).toString().replace(".", ",")} kg)</span><span>${dollars(d.total - (d.prix_articles ?? 0) - (d.frais_livraison ?? 0))}</span></div>` : ""}${d.frais_livraison ? `<div class="kv"><span>Livraison à domicile</span><span>${dollars(d.frais_livraison)}</span></div>` : ""}<div class="kv tot"><span>Total</span><span>${dollars(d.total)}</span></div></div>`
    : `<div class="card vide">${d.site === "shein" ? "Le prix sera calculé quand nous aurons pesé votre colis." : "MD prépare votre devis. Le prix total s'affichera ici."}</div>`;
  const detail = d.site === "shein"
    ? `<div class="kv"><span>Commande Shein</span><span>${esc(d.ref_shein)}</span></div>`
    : arts.map((a, i) => `<div style="font-size:14px;padding:4px 0;word-break:break-all"><b>Article ${i + 1}</b> · ${a.quantite} × ${esc(a.options ?? "")}<br><a href="${esc(a.lien)}" target="_blank" rel="noopener noreferrer" style="color:#5f6368">${esc(a.lien.length > 60 ? a.lien.slice(0, 60) + "…" : a.lien)}</a></div>`).join("");
  return c.html(page(numero(d.id), CSS2 + `
<p style="margin:0"><a href="/commandes" style="color:#5f6368;text-decoration:none">‹ Mes commandes</a></p>
<h1>${SITES[d.site as Site]?.nom ?? esc(d.site)} · ${numero(d.id)}</h1><p class="sub">${esc(d.ville)} · ${d.mode === "domicile" ? "livraison à domicile" : "retrait au bureau MD"}</p>
${c.req.query("nouvelle") ? `<div class="ok">Demande envoyée. MD la traite et vous verrez chaque étape ici.</div>` : ""}${c.req.query("ok") ? `<div class="ok">${esc(c.req.query("ok"))}</div>` : ""}${c.req.query("erreur") ? `<div class="err">${esc(c.req.query("erreur"))}</div>` : ""}
${prix}${payer}${suivi}${bureau ? `<div class="card"><b>Point de retrait à ${esc(d.ville)}</b><p style="font-size:14px;margin:6px 0 0">${multi(bureau)}</p></div>` : ""}
<div class="card">${detail}${d.note ? `<div class="kv"><span>Message</span><span>${esc(d.note)}</span></div>` : ""}</div>${await blocsClient(c.env.DB, d as any)}`, { connecte: true, actif: "commandes" }));
});
