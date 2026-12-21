// Suivi d'une commande : preuves de paiement, photos du colis, messages, reçus.
import { Hono } from "hono";
import { esc, type Client } from "./views";
import { alerterClient, alerterEquipe, enFond } from "./alertes";

type Env = { DB: D1Database; FICHIERS: R2Bucket };
type Vars = { client: Client | null; admin?: { id: number; nom: string; role: string } | null };
export const suivi = new Hono<{ Bindings: Env; Variables: Vars }>();

const numero = (id: number) => `MD-${1000 + id}`;
const argent = (v: number, devise = "USD") => `${v.toFixed(2).replace(".", ",")} ${devise === "USD" ? "$" : devise}`;
const multi = (s: string) => esc(s).replace(/\n/g, "<br>");
const MAX_FICHIERS = 10;
const MAX_OCTETS = 4 * 1024 * 1024;
const quand = (sql: string) => new Date(sql.replace(" ", "T") + "Z").toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lubumbashi" });

type Fichier = { id: number; type: string; mime: string; par: string | null; le: string };
type Message = { id: number; de: string; auteur: string | null; texte: string; le: string };
type Paiement = { id: number; montant: number; devise: string; moyen: string; reference: string | null; le: string };

// ---------- Envoi de fichier ----------
// Reconnaît le vrai type du fichier par ses premiers octets.
function typeReel(b: Uint8Array): { mime: string; ext: string } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { mime: "image/png", ext: "png" };
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return { mime: "image/webp", ext: "webp" };
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return { mime: "application/pdf", ext: "pdf" };
  return null;
}

async function enregistrerFichier(c: any, demandeId: number, type: "preuve" | "colis", par: string): Promise<string | null> {
  const f = await c.req.parseBody();
  const fichier = f.fichier;
  if (!(fichier instanceof File) || !fichier.size) return "Choisissez une photo ou un fichier.";
  if (fichier.size > MAX_OCTETS) return "Le fichier est trop lourd (4 Mo au plus).";
  const n = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM fichiers WHERE demande_id = ? AND type = ?").bind(demandeId, type).first();
  if (n.n >= MAX_FICHIERS) return `${MAX_FICHIERS} fichiers au plus pour cette commande.`;
  const octets = new Uint8Array(await fichier.arrayBuffer());
  const t = typeReel(octets);
  if (!t || (type === "colis" && t.mime === "application/pdf")) return type === "colis" ? "Envoyez une photo (JPEG, PNG ou WebP)." : "Envoyez une photo ou un PDF.";
  const cle = `${type}/${demandeId}/${crypto.randomUUID()}.${t.ext}`;
  await c.env.FICHIERS.put(cle, octets, { httpMetadata: { contentType: t.mime } });
  await c.env.DB.prepare("INSERT INTO fichiers (demande_id, type, cle, mime, taille, par) VALUES (?, ?, ?, ?, ?, ?)").bind(demandeId, type, cle, t.mime, octets.length, par).run();
  return null;
}

async function servir(c: any, f: { cle: string; mime: string } | null) {
  if (!f) return c.notFound();
  const o = await c.env.FICHIERS.get(f.cle);
  if (!o) return c.notFound();
  return new Response(o.body, { headers: { "Content-Type": f.mime, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff", "Content-Disposition": f.mime === "application/pdf" ? "inline" : "inline" } });
}

// Réduit la photo dans le téléphone avant l'envoi (plus rapide sur un réseau lent).
const JS_ENVOI = `<script>(function(){document.querySelectorAll("form[data-envoi]").forEach(function(fm){fm.addEventListener("submit",function(e){var inp=fm.querySelector("input[type=file]"),f=inp&&inp.files&&inp.files[0];if(!f)return;e.preventDefault();
var btn=fm.querySelector("button");if(btn){btn.disabled=true;btn.textContent="Envoi en cours…"}
function envoyer(b,nom){var d=new FormData();d.append("fichier",b,nom);fetch(fm.action,{method:"POST",body:d,credentials:"same-origin"}).then(function(r){location.href=r.url||location.href}).catch(function(){if(btn){btn.disabled=false;btn.textContent="Réessayer"}alert("L'envoi a échoué. Vérifiez votre connexion.")})}
if(!/^image\\//.test(f.type)||f.type==="image/gif"){envoyer(f,f.name);return}
var img=new Image(),u=URL.createObjectURL(f);img.onload=function(){var m=1600,w=img.width,h=img.height,k=Math.min(1,m/Math.max(w,h)),cv=document.createElement("canvas");cv.width=Math.round(w*k);cv.height=Math.round(h*k);cv.getContext("2d").drawImage(img,0,0,cv.width,cv.height);URL.revokeObjectURL(u);cv.toBlob(function(b){envoyer(b||f,"photo.jpg")},"image/jpeg",0.8)};img.onerror=function(){envoyer(f,f.name)};img.src=u})})})();</script>`;

const CSS = `<style>.vign{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px;margin-top:8px}.vign a{display:block;aspect-ratio:1;border-radius:10px;overflow:hidden;background:#f1f3f4;border:1px solid #e3e5e8}.vign img{width:100%;height:100%;object-fit:cover;display:block}.vign .pdf{display:flex;align-items:center;justify-content:center;font-weight:700;color:#5f6368;font-size:13px;height:100%}
.fil{display:flex;flex-direction:column;gap:8px;margin:8px 0}.bul{max-width:85%;padding:8px 11px;border-radius:12px;font-size:14px;line-height:1.4;text-align:left}.bul.moi{align-self:flex-end;background:#e7f3d6}.bul.eux{align-self:flex-start;background:#f1f3f4}.bul small{display:block;color:#5f6368;font-size:11px;margin-top:3px}
.wa{display:flex;align-items:center;justify-content:center;gap:8px;background:#fff;color:#111;border:1.5px solid #111;border-radius:10px;padding:11px;font-weight:700;text-decoration:none;margin-top:10px}</style>`;

const vignettes = (l: Fichier[], base: string) => `<div class="vign">${l.map((f) => `<a href="${base}${f.id}" target="_blank" rel="noopener">${f.mime === "application/pdf" ? `<span class="pdf">PDF</span>` : `<img src="${base}${f.id}" alt="Photo" loading="lazy">`}</a>`).join("")}</div>`;
const fil = (l: Message[], moi: "client" | "equipe") => l.length
  ? `<div class="fil">${l.map((m) => `<div class="bul ${m.de === moi ? "moi" : "eux"}">${multi(m.texte)}<small>${m.de === "equipe" ? `MD${moi === "equipe" && m.auteur ? ` · ${esc(m.auteur)}` : ""}` : moi === "client" ? "Vous" : "Client"} · ${quand(m.le)}</small></div>`).join("")}</div>`
  : `<p class="muted" style="margin:6px 0;color:#5f6368;font-size:14px">Aucun message pour l'instant.</p>`;
const chiffresWa = (s: string) => s.replace(/\D/g, "");

async function donnees(db: D1Database, id: number) {
  const [f, m, p] = await Promise.all([
    db.prepare("SELECT id, type, mime, par, le FROM fichiers WHERE demande_id = ? ORDER BY id").bind(id).all<Fichier>(),
    db.prepare("SELECT id, de, auteur, texte, le FROM messages WHERE demande_id = ? ORDER BY id").bind(id).all<Message>(),
    db.prepare("SELECT id, montant, devise, moyen, reference, le FROM paiements WHERE demande_id = ? ORDER BY id").bind(id).all<Paiement>(),
  ]);
  return { preuves: f.results.filter((x) => x.type === "preuve"), colis: f.results.filter((x) => x.type === "colis"), messages: m.results, paiements: p.results };
}

// ---------- Blocs de la page client ----------
type D = { id: number; client_id: number; statut: string; total: number | null; poids_g: number | null };
export async function blocsClient(db: D1Database, d: D): Promise<string> {
  const { preuves, colis, messages, paiements } = await donnees(db, d.id);
  const wa = await db.prepare("SELECT valeur FROM reglages WHERE cle = 'whatsapp_md'").first<{ valeur: string | null }>();
  const num = chiffresWa(wa?.valeur ?? "");
  const peutPreuve = d.total != null && !["annulee", "livree"].includes(d.statut);
  const blocColis = colis.length || d.poids_g != null
    ? `<div class="card"><b>Votre colis</b>${d.poids_g != null ? `<div class="kv" style="margin-top:6px"><span>Poids pesé</span><span>${(d.poids_g / 1000).toString().replace(".", ",")} kg</span></div>` : ""}${colis.length ? vignettes(colis, "/fichiers/") : ""}</div>` : "";
  const blocPaie = paiements.length || peutPreuve
    ? `<div class="card"><b>Paiements</b>${paiements.map((p) => `<div class="kv"><span>${quand(p.le)} · ${esc(p.moyen)}</span><span>${argent(p.montant, p.devise)} · <a href="/commandes/${d.id}/recu/${p.id}" style="color:#111;font-weight:700">Reçu</a></span></div>`).join("") || `<p style="font-size:14px;color:#5f6368;margin:6px 0 0">Après votre paiement, envoyez la capture d'écran ici. MD la vérifie et confirme.</p>`}
${preuves.length ? `<p style="font-size:13px;color:#5f6368;margin:10px 0 0">Preuves envoyées</p>${vignettes(preuves, "/fichiers/")}` : ""}
${peutPreuve ? `<form method="post" action="/commandes/${d.id}/preuve" enctype="multipart/form-data" data-envoi><label for="preuve">Preuve de paiement (photo ou PDF)</label><input id="preuve" name="fichier" type="file" accept="image/*,application/pdf" required><button class="ghost">Envoyer la preuve</button></form>` : ""}</div>` : "";
  const blocMsg = `<div class="card"><b>Messages avec MD</b>${fil(messages, "client")}
<form method="post" action="/commandes/${d.id}/message"><label for="msg">Votre message</label><textarea id="msg" name="texte" rows="2" maxlength="1000" required style="width:100%;font:inherit;padding:12px;border:1px solid #d6d9dc;border-radius:10px"></textarea><button>Envoyer</button></form>
${num ? `<a class="wa" href="https://wa.me/${num}?text=${encodeURIComponent(`Bonjour MD, ma commande ${numero(d.id)}`)}" target="_blank" rel="noopener">Écrire sur WhatsApp</a>` : ""}</div>`;
  return CSS + blocColis + blocPaie + blocMsg + JS_ENVOI;
}

// ---------- Blocs de la page admin ----------
export async function blocsAdmin(db: D1Database, d: D, telClient: string): Promise<string> {
  const { preuves, colis, messages } = await donnees(db, d.id);
  const num = chiffresWa(telClient);
  return CSS + `<div class="grid2" style="margin-top:14px"><div>
<div class="card"><h2 style="margin-top:0">Preuves de paiement du client</h2>${preuves.length ? vignettes(preuves, "/admin/fichiers/") : `<p class="muted" style="margin:0">Aucune preuve envoyée.</p>`}</div>
<div class="card"><h2 style="margin-top:0">Photos du colis</h2><p class="muted" style="margin:0">Le client voit ces photos et le poids saisi dans le devis.</p>${colis.length ? vignettes(colis, "/admin/fichiers/") : ""}
<form method="post" action="/admin/demandes/${d.id}/photo" enctype="multipart/form-data" data-envoi><label>Ajouter une photo</label><input name="fichier" type="file" accept="image/*" capture="environment" required><button class="b">Envoyer la photo</button></form></div>
</div><div>
<div class="card"><h2 style="margin-top:0">Messages</h2>${fil(messages, "equipe")}
<form method="post" action="/admin/demandes/${d.id}/message"><label>Répondre au client</label><textarea name="texte" rows="2" maxlength="1000" required></textarea><button class="b">Envoyer</button></form>
${num ? `<a class="wa" href="https://wa.me/${num}?text=${encodeURIComponent(`Bonjour, MD Global Market pour votre commande ${numero(d.id)}.`)}" target="_blank" rel="noopener">WhatsApp du client</a>` : ""}</div>
</div></div>${JS_ENVOI}`;
}

// ---------- Routes client ----------
async function maDemande(c: any) {
  const cl = c.get("client");
  const id = Number(c.req.param("id"));
  if (!cl || !Number.isInteger(id)) return null;
  const d = await c.env.DB.prepare("SELECT id, client_id, statut, total, poids_g, site, mode FROM demandes WHERE id = ? AND client_id = ?").bind(id, cl.id).first();
  return d ? { d, cl } : null;
}

suivi.post("/commandes/:id/preuve", async (c) => {
  const r = await maDemande(c); if (!r) return c.notFound();
  const err = await enregistrerFichier(c, r.d.id, "preuve", "client");
  if (err) return c.redirect(`/commandes/${r.d.id}?erreur=${encodeURIComponent(err)}`);
  enFond(c, alerterEquipe(c.env.DB, { titre: `Preuve de paiement ${numero(r.d.id)}`, texte: `${r.cl.nom} ${r.cl.post_nom} a envoyé une preuve.`, url: `/admin/demandes/${r.d.id}`, demande_id: r.d.id }));
  return c.redirect(`/commandes/${r.d.id}?ok=${encodeURIComponent("Preuve envoyée. MD la vérifie et confirme votre paiement.")}`);
});

suivi.post("/commandes/:id/message", async (c) => {
  const r = await maDemande(c); if (!r) return c.notFound();
  const f = await c.req.parseBody();
  const texte = (typeof f.texte === "string" ? f.texte.trim() : "").slice(0, 1000);
  if (!texte) return c.redirect(`/commandes/${r.d.id}`);
  await c.env.DB.prepare("INSERT INTO messages (demande_id, de, auteur, texte) VALUES (?, 'client', ?, ?)").bind(r.d.id, `${r.cl.nom} ${r.cl.post_nom}`, texte).run();
  enFond(c, alerterEquipe(c.env.DB, { titre: `Message ${numero(r.d.id)}`, texte: `${r.cl.nom} : ${texte.slice(0, 120)}`, url: `/admin/demandes/${r.d.id}`, demande_id: r.d.id }));
  return c.redirect(`/commandes/${r.d.id}#msg`);
});

suivi.get("/fichiers/:id", async (c) => {
  const cl = c.get("client");
  const id = Number(c.req.param("id"));
  if (!cl || !Number.isInteger(id)) return c.notFound();
  return servir(c, await c.env.DB.prepare("SELECT f.cle, f.mime FROM fichiers f JOIN demandes d ON d.id = f.demande_id WHERE f.id = ? AND d.client_id = ?").bind(id, cl.id).first());
});

// ---------- Reçu ----------
async function pageRecu(db: D1Database, demandeId: number, paiementId: number, retour: string) {
  const r = await db.prepare(
    `SELECT p.id, p.montant, p.devise, p.moyen, p.reference, p.le, d.id AS demande_id, d.site, d.ville, d.total, c.nom, c.post_nom, c.telephone
     FROM paiements p JOIN demandes d ON d.id = p.demande_id JOIN clients c ON c.id = d.client_id WHERE p.id = ? AND d.id = ?`
  ).bind(paiementId, demandeId).first<Paiement & { demande_id: number; site: string; ville: string; total: number | null; nom: string; post_nom: string; telephone: string }>();
  if (!r) return null;
  const paye = await db.prepare("SELECT COALESCE(SUM(montant), 0) AS s FROM paiements WHERE demande_id = ? AND devise = 'USD' AND id <= ?").bind(demandeId, paiementId).first<{ s: number }>();
  const site = { shein: "Shein", alibaba: "Alibaba", pinduoduo: "Pinduoduo" }[r.site] ?? r.site;
  const ligne = (k: string, v: string) => `<tr><td>${k}</td><td>${v}</td></tr>`;
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Reçu R-${String(r.id).padStart(5, "0")} · MD Global Market</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#111;background:#f7f8f5;margin:0;padding:20px}.recu{max-width:560px;margin:0 auto;background:#fff;border:1px solid #e3e5e8;border-radius:14px;padding:24px}
.tete{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;border-bottom:2px solid #111;padding-bottom:12px}.tete img{height:60px;width:auto}h1{font-size:20px;margin:0}.muted{color:#5f6368;font-size:13px}
table{width:100%;border-collapse:collapse;margin-top:14px;font-size:14px}td{padding:8px 0;border-bottom:1px solid #f0f1f2;vertical-align:top}td:last-child{text-align:right;font-weight:600}
.montant{margin-top:16px;background:#eef7e2;border-radius:10px;padding:14px;display:flex;justify-content:space-between;font-size:18px;font-weight:800}
.actions{max-width:560px;margin:14px auto 0;display:flex;gap:10px}.actions a,.actions button{flex:1;text-align:center;font:inherit;font-weight:700;border-radius:10px;padding:12px;cursor:pointer;text-decoration:none}.actions button{background:#8cc63f;color:#111;border:0}.actions a{background:#fff;color:#111;border:1.5px solid #111}
@media print{body{background:#fff;padding:0}.recu{border:0}.actions{display:none}}</style></head><body>
<div class="recu"><div class="tete"><div><h1>Reçu de paiement</h1><div class="muted">N° R-${String(r.id).padStart(5, "0")} · ${quand(r.le)}</div></div><div style="text-align:right"><img src="/icons/logo.png?v=2" alt="MD Global Market" style="height:60px;width:auto"><div style="font-weight:800;font-size:14px;display:none">MD Global Market</div></div></div>
<table>${ligne("Client", `${esc(r.nom)} ${esc(r.post_nom)}`)}${ligne("Téléphone", esc(r.telephone))}${ligne("Commande", `${numero(r.demande_id)} · ${esc(site)} · ${esc(r.ville)}`)}${ligne("Moyen de paiement", esc(r.moyen))}${r.reference ? ligne("Référence", esc(r.reference)) : ""}${r.total != null ? ligne("Total de la commande", argent(r.total)) : ""}${r.total != null && r.devise === "USD" ? ligne("Reste à payer", argent(Math.max(0, r.total - paye!.s))) : ""}</table>
<div class="montant"><span>Montant reçu</span><span>${argent(r.montant, r.devise)}</span></div>
<p class="muted" style="margin:16px 0 0">Merci pour votre confiance. Gardez ce reçu jusqu'à la remise de votre colis.</p></div>
<div class="actions"><a href="${retour}">Retour</a><button type="button" onclick="window.print()">Télécharger en PDF</button></div>
</body></html>`;
}

suivi.get("/commandes/:id/recu/:pid", async (c) => {
  const r = await maDemande(c); if (!r) return c.notFound();
  const h = await pageRecu(c.env.DB, r.d.id, Number(c.req.param("pid")) || 0, `/commandes/${r.d.id}`);
  return h ? c.html(h) : c.notFound();
});

// ---------- Routes admin ----------
const adminDe = (c: any) => c.get("admin") as { id: number; nom: string } | null | undefined;
async function demandeAdmin(c: any) {
  const id = Number(c.req.param("id"));
  if (!adminDe(c) || !Number.isInteger(id)) return null;
  return c.env.DB.prepare("SELECT id, client_id, poids_g FROM demandes WHERE id = ?").bind(id).first() as Promise<{ id: number; client_id: number; poids_g: number | null } | null>;
}

suivi.post("/admin/demandes/:id/photo", async (c) => {
  const d = await demandeAdmin(c); if (!d) return c.notFound();
  const a = adminDe(c)!;
  const err = await enregistrerFichier(c, d.id, "colis", a.nom);
  if (err) return c.redirect(`/admin/demandes/${d.id}?ok=${encodeURIComponent(err)}`);
  enFond(c, alerterClient(c.env.DB, d.client_id, { titre: `Commande ${numero(d.id)}`, texte: `Photo de votre colis ajoutée${d.poids_g != null ? ` · ${(d.poids_g / 1000).toString().replace(".", ",")} kg` : ""}.`, url: `/commandes/${d.id}`, demande_id: d.id }));
  return c.redirect(`/admin/demandes/${d.id}?ok=${encodeURIComponent("Photo ajoutée. Le client est prévenu.")}`);
});

suivi.post("/admin/demandes/:id/message", async (c) => {
  const d = await demandeAdmin(c); if (!d) return c.notFound();
  const a = adminDe(c)!;
  const f = await c.req.parseBody();
  const texte = (typeof f.texte === "string" ? f.texte.trim() : "").slice(0, 1000);
  if (!texte) return c.redirect(`/admin/demandes/${d.id}`);
  await c.env.DB.prepare("INSERT INTO messages (demande_id, de, auteur, texte) VALUES (?, 'equipe', ?, ?)").bind(d.id, a.nom, texte).run();
  enFond(c, alerterClient(c.env.DB, d.client_id, { titre: `Message de MD · ${numero(d.id)}`, texte: texte.slice(0, 140), url: `/commandes/${d.id}#msg`, demande_id: d.id }));
  return c.redirect(`/admin/demandes/${d.id}?ok=${encodeURIComponent("Message envoyé.")}`);
});

suivi.get("/admin/fichiers/:id", async (c) => {
  const id = Number(c.req.param("id"));
  if (!adminDe(c) || !Number.isInteger(id)) return c.notFound();
  return servir(c, await c.env.DB.prepare("SELECT cle, mime FROM fichiers WHERE id = ?").bind(id).first());
});

suivi.get("/admin/demandes/:id/recu/:pid", async (c) => {
  const id = Number(c.req.param("id"));
  if (!adminDe(c) || !Number.isInteger(id)) return c.notFound();
  const h = await pageRecu(c.env.DB, id, Number(c.req.param("pid")) || 0, `/admin/demandes/${id}`);
  return h ? c.html(h) : c.notFound();
});

// Clés R2 d'un client, pour les effacer quand son compte est supprimé.
export async function clesFichiersClient(db: D1Database, clientId: number): Promise<string[]> {
  const { results } = await db.prepare("SELECT f.cle FROM fichiers f JOIN demandes d ON d.id = f.demande_id WHERE d.client_id = ?").bind(clientId).all<{ cle: string }>();
  return results.map((r) => r.cle);
}
