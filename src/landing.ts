import { esc, VILLES, LIEN_PARTAGE } from "./views";
import { HEAD_PWA, BANNIERE_INSTALL } from "./pwa";

type Tarif = { service: string; ville: string; prix_kg: number };
const usd = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(2).replace(".", ",")} $`;

// Photos Unsplash (licence libre, servies par leur CDN en AVIF/WebP selon le navigateur).
const IMG = (id: string, w: number, h: number) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&h=${h}&q=70`;
const photo = (id: string, alt: string, w: number, h: number, lazy = true, sizes = "(min-width:900px) 20vw, 50vw") =>
  `<img src="${IMG(id, w, h)}" srcset="${IMG(id, Math.round(w / 2), Math.round(h / 2))} ${Math.round(w / 2)}w, ${IMG(id, w, h)} ${w}w" sizes="${sizes}" width="${w}" height="${h}" alt="${alt}"${lazy ? ' loading="lazy" decoding="async"' : ' fetchpriority="high"'}>`;

const PH = {
  hero: "1566576721346-d4a3b4eaeb55",
  mode: "1445205170230-053b83016050",
  electro: "1498049794561-7780e7231661",
  beaute: "1596462502278-27bfdc403348",
  maison: "1513694203232-719a280e022f",
  acces: "1523275335684-37898b6baf30",
  colis: "1483985988355-763728e1935b",
};

// Icônes Lucide (licence ISC), en ligne pour éviter toute dépendance.
const I = (d: string, cls = "ic") =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  pkg: '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  list: '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  pin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.59 13.51 15.42 17.49"/><path d="M15.41 6.51 8.59 10.49"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
};

const CSS = `
:root{--k:#111111;--g:#8BCB3F;--gd:#659D29;--gt:#4E7D1E;--w:#fff;--bg:#F7F8F5;--mu:#777777;--tx:#555;--ln:#E8EAE4;--r:16px;--sh:0 1px 2px rgba(17,17,17,.04),0 8px 24px rgba(17,17,17,.06)}
*{box-sizing:border-box}html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{margin:0;background:var(--w);color:var(--k);font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:16px;line-height:1.55;overflow-x:hidden}
img{display:block;max-width:100%;height:auto}a{color:inherit}
.wrap{max-width:1160px;margin:0 auto;padding:0 20px}
.ic{width:22px;height:22px;flex:none}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:52px;padding:0 22px;border-radius:12px;font-weight:700;font-size:16px;text-decoration:none;border:1.5px solid transparent;white-space:nowrap;transition:background .15s,border-color .15s}
.btn .ic{width:18px;height:18px}
.btn-p{background:var(--g);color:var(--k)}.btn-p:hover{background:#7DBB33}
.btn-s{background:var(--w);color:var(--k);border-color:#D9DCD4}.btn-s:hover{border-color:var(--k)}
.btn-k{background:var(--k);color:var(--w)}
:focus-visible{outline:3px solid var(--gd);outline-offset:2px}
/* En-tête */
.nav{position:sticky;top:0;z-index:30;background:rgba(255,255,255,.94);backdrop-filter:saturate(180%) blur(10px);border-bottom:1px solid var(--ln)}
.nav .wrap{height:60px;display:flex;align-items:center;justify-content:space-between;gap:12px}
.logo{display:flex;align-items:center;gap:9px;text-decoration:none;font-weight:800;font-size:16px;letter-spacing:-.01em;white-space:nowrap}
.logo img{width:32px;height:32px;border-radius:8px}.logo span{color:var(--gd)}
.nav .act{display:flex;align-items:center;gap:6px}
.nav .lien{display:none;font-size:15px;font-weight:600;text-decoration:none;padding:8px 12px;border-radius:10px;color:var(--tx)}.nav .lien:hover{color:var(--k)}
.nav .btn{min-height:40px;padding:0 16px;font-size:15px;border-radius:10px}
/* Hero */
.hero{padding:26px 0 30px;background:var(--bg)}
.hero .g{display:grid;gap:22px;align-items:center}
.eye{display:inline-block;font-size:12px;font-weight:700;letter-spacing:.08em;color:var(--gt);background:#EAF4DD;border-radius:999px;padding:6px 11px;margin:0 0 14px}
.hero h1{font-size:clamp(35px,9.6vw,46px);line-height:1.06;letter-spacing:-.03em;margin:0 0 14px;font-weight:800}
.hero h1 span{color:var(--gd);display:block}
.hero p.d{font-size:16px;color:var(--tx);margin:0 0 20px;max-width:520px}
.hero .cta{display:grid;gap:10px}
.hero .vis{position:relative;border-radius:20px;overflow:hidden;box-shadow:var(--sh);aspect-ratio:4/3;background:#E9ECE4}
.hero .vis img{width:100%;height:100%;object-fit:cover}
.hero .badge{position:absolute;left:12px;bottom:12px;display:flex;align-items:center;gap:10px;background:var(--w);border-radius:14px;padding:10px 13px;box-shadow:var(--sh);font-size:13px;line-height:1.3}
.hero .badge .ic{color:var(--gd)}.hero .badge b{display:block;font-size:14px}
.villes{display:flex;align-items:center;gap:6px;color:var(--mu);font-size:14px;margin-top:16px}.villes .ic{width:16px;height:16px}
/* Bandeau boutiques */
.strip{border-bottom:1px solid var(--ln);padding:18px 0}
.strip .wrap{display:flex;flex-direction:column;align-items:center;gap:10px}
.strip small{color:var(--mu);font-size:13px}
.marques{display:flex;flex-wrap:wrap;justify-content:center;gap:10px 28px;list-style:none;margin:0;padding:0}
.marques li{font-weight:800;font-size:20px;letter-spacing:-.01em;color:#2B2B2B}
.marques li.sh{letter-spacing:.14em;font-size:18px}
.marques a{display:block;padding:0 8px;border-radius:10px;color:inherit;text-decoration:none;text-align:center}.marques a:hover{background:var(--bg)}.marques small{display:block;margin-top:2px;font:600 12px/1.3 Inter,system-ui,sans-serif;letter-spacing:0;color:#555}.marques li{padding:4px 0}
@supports(-webkit-touch-callout:none){.marques a{pointer-events:none}.marques small{display:none}}
/* Sections */
section.s{padding:44px 0}section[id]{scroll-margin-top:64px}
.tt{margin:0 0 22px}.tt h2{font-size:clamp(25px,6.4vw,34px);line-height:1.15;letter-spacing:-.02em;margin:0 0 6px;font-weight:800}
.tt p{margin:0;color:var(--mu);font-size:15px}
.k{font-size:12px;font-weight:700;letter-spacing:.08em;color:var(--gt);margin:0 0 8px;text-transform:uppercase}
.etapes{display:grid;gap:12px;list-style:none;margin:0;padding:0;counter-reset:e}
.carte{background:var(--w);border:1px solid var(--ln);border-radius:var(--r);padding:18px;box-shadow:var(--sh)}
.etapes .carte{display:flex;gap:14px;align-items:flex-start}
.pastille{width:44px;height:44px;border-radius:12px;background:#EEF6E3;color:var(--gd);display:flex;align-items:center;justify-content:center;flex:none}
.etapes h3{margin:0 0 3px;font-size:14px;letter-spacing:.06em;font-weight:800}
.etapes p{margin:0;color:var(--tx);font-size:15px}
.etapes .n{color:var(--mu);font-weight:700;margin-right:6px}
/* Catégories */
.bg{background:var(--bg)}
.cats{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.cat{position:relative;display:block;border-radius:var(--r);overflow:hidden;text-decoration:none;aspect-ratio:4/5;background:#E9ECE4;box-shadow:var(--sh)}
.cat img{width:100%;height:100%;object-fit:cover;transition:transform .4s}
.cat:hover img{transform:scale(1.04)}
.cat span{position:absolute;left:0;right:0;bottom:0;padding:30px 12px 12px;color:#fff;font-weight:700;font-size:15px;background:linear-gradient(to top,rgba(0,0,0,.62),rgba(0,0,0,0))}
.cats .cat:first-child{grid-column:1/-1;aspect-ratio:16/9}
/* Atouts */
.atouts{display:grid;gap:12px}
.atouts .carte h3{margin:12px 0 4px;font-size:17px}
.atouts .carte p{margin:0;color:var(--tx);font-size:15px}
/* Tarifs */
.tarifs{display:grid;gap:10px}.calc{margin:18px auto 0;max-width:640px;background:#fff;border:1px solid #e6e8e3;border-radius:16px;padding:18px;text-align:left}.calc h3{margin:0 0 10px;font-size:17px;text-align:center}
.calc .cg{display:grid;gap:10px}.calc label{display:block;font-size:13px;color:#777}.calc select,.calc input{display:block;width:100%;margin-top:4px;font:inherit;font-size:16px;color:#111;padding:11px;border:1px solid #d6d9dc;border-radius:10px;background:#fff}
.calc .res{display:flex;justify-content:space-between;align-items:center;margin-top:14px;background:#F7F8F5;border-radius:12px;padding:12px 14px}.calc .res strong{font-size:22px}
@media(min-width:560px){.calc .cg{grid-template-columns:1.3fr 1fr .8fr}}
.tarif{display:flex;justify-content:space-between;align-items:center;gap:10px;background:var(--w);border:1px solid var(--ln);border-radius:14px;padding:14px 16px}
.tarif b{font-size:16px}.tarif .px{display:flex;gap:16px;text-align:right;font-size:13px;color:var(--mu)}.tarif .px strong{display:block;font-size:17px;color:var(--k)}
.note{color:var(--mu);font-size:13px;margin:12px 0 0}
/* Appel final */
.final{position:relative;border-radius:22px;overflow:hidden;background:var(--k);color:#fff;display:grid}
.final .tx{padding:30px 22px}
.final h2{font-size:clamp(25px,6.4vw,34px);line-height:1.15;letter-spacing:-.02em;margin:0 0 8px;font-weight:800}
.final p{color:#C7CBC2;margin:0 0 20px}
.final .im{min-height:180px;background:#222}.final .im img{width:100%;height:100%;object-fit:cover;object-position:center 30%}
/* Pied de page */
footer{background:var(--k);color:#BFC3BA;padding:36px 0 96px;font-size:14px;margin-top:44px}
footer .g{display:grid;gap:24px}
footer .logo{color:#fff}footer .logo span{color:var(--g)}
footer p{margin:10px 0 0;max-width:340px}
footer h4{color:#fff;font-size:14px;margin:0 0 10px}
footer ul{list-style:none;margin:0;padding:0;display:grid;gap:8px}
footer a{color:#BFC3BA;text-decoration:none}footer a:hover{color:#fff}
footer .bas{border-top:1px solid #2A2A2A;margin-top:26px;padding-top:18px;color:#8B8F86;font-size:13px}
@media (min-width:560px){.hero .cta{grid-template-columns:1fr 1fr}}
@media (min-width:600px){
 .wrap{padding:0 24px}.nav .lien{display:inline-block}
 .etapes{grid-template-columns:repeat(3,1fr)}.etapes .carte{flex-direction:column}
 .atouts{grid-template-columns:1fr 1fr}
 .tarifs{grid-template-columns:repeat(3,1fr)}.tarif{flex-direction:column;align-items:flex-start}.tarif .px{text-align:left}
 footer .g{grid-template-columns:2fr 1fr 1fr 1fr}
}
@media (min-width:768px){
 .cats{grid-template-columns:repeat(3,1fr)}.cats .cat:first-child{grid-column:span 1;aspect-ratio:4/5}
 .final{grid-template-columns:1.2fr 1fr}.final .tx{padding:42px 40px}
}
@media (min-width:960px){
 .hero{padding:56px 0}
 .hero .g{grid-template-columns:1.05fr 1fr;gap:48px}
 .hero h1{font-size:56px}.hero p.d{font-size:17px}
 .hero .cta{display:flex}.hero .vis{aspect-ratio:5/4}
 section.s{padding:72px 0}
 .cats{grid-template-columns:repeat(5,1fr)}
 .atouts{grid-template-columns:repeat(4,1fr)}
}
.partage{display:inline-flex;align-items:center;gap:8px;margin-top:14px;font-weight:700;font-size:15px;color:var(--gt);text-decoration:none;padding:8px 14px;border-radius:999px;background:#EAF4DD}.partage .ic{width:18px;height:18px}
footer .partage{background:#1E2A12;color:var(--g)}
/* Version compacte avec images */
.logo img.logo-plein{width:auto;height:46px;border-radius:0}.logo-pied{display:inline-flex;background:#fff;border-radius:12px;padding:6px 10px}.logo-pied img.logo-plein{height:52px}
.hero{padding:20px 0 22px}.hero .g{gap:16px}.eye{margin:0 0 10px;font-size:11px}
.hero h1{font-size:clamp(30px,8.4vw,46px);margin:0 0 10px}.hero p.d{margin:0 0 14px;font-size:15px}
.hero .vis{aspect-ratio:16/9;max-height:230px;width:100%}.villes{margin-top:12px}.partage{margin-top:10px}
.hero .badge{padding:8px 11px;font-size:12px}
.strip{padding:12px 0}.marques li{font-size:17px}.marques li.sh{font-size:15px}
section.s{padding:28px 0}.tt{margin:0 0 14px}.tt h2{font-size:clamp(21px,5.6vw,30px)}.k{margin:0 0 4px;font-size:11px}
.etapes{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;list-style:none;margin:0;padding:0}
.etapes li{display:flex;flex-direction:column;align-items:center;gap:4px;background:var(--bg);border-radius:14px;padding:12px 8px;font-size:13px;color:var(--tx);line-height:1.35}
.etapes li .ic{color:var(--gd);width:24px;height:24px}.etapes li b{color:var(--k);font-size:14px}
.cats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.cats .cat:first-child{grid-column:span 2;aspect-ratio:auto}.cats .cat:first-child img{position:absolute;inset:0}
.cat{aspect-ratio:1/1;border-radius:12px}.cat span{font-size:13px;padding:22px 8px 8px}
.atouts{display:grid;grid-template-columns:1fr 1fr;gap:8px}.atouts .carte{padding:12px}.atouts .pastille{width:36px;height:36px;border-radius:10px}.atouts .pastille .ic{width:18px;height:18px}
.atouts .carte h3{margin:8px 0 2px;font-size:14px}.atouts .carte p{font-size:13px;line-height:1.4}
.grille{width:100%;max-width:520px;margin:0 auto;border-collapse:collapse;font-size:14px;background:#fff;border-radius:14px;overflow:hidden;border:1px solid var(--ln)}
.grille th,.grille td{padding:10px 8px;border-bottom:1px solid var(--ln)}.grille tr:last-child th,.grille tr:last-child td{border-bottom:0}
.grille thead th{font-size:12px;color:var(--mu);font-weight:600}.grille tbody th{text-align:left;font-weight:700}.grille td{font-weight:700}
.calc{margin-top:14px}
.final{grid-template-columns:1.3fr 1fr}.final .tx{padding:18px 14px}.final h2{font-size:19px;margin:0 0 4px}.final p{font-size:13px;margin:0 0 12px}.final .btn{min-height:44px;padding:0 14px;font-size:14px}.final .im{min-height:0}
footer{margin-top:0;padding:22px 0 84px;font-size:13px}footer .g{grid-template-columns:repeat(3,1fr);gap:14px 10px}footer .g>div:first-child{grid-column:1/-1}
footer h4{margin:0 0 6px;font-size:13px}footer ul{gap:5px}footer p{display:none}footer .partage{margin-top:10px}footer .bas{margin-top:16px;padding-top:12px;font-size:12px}
.calc .cg{grid-template-columns:1.4fr 1.2fr .8fr;gap:8px}.calc select,.calc input{padding:10px 8px;font-size:15px}.calc{padding:14px}
@media (min-width:768px){.cats{grid-template-columns:repeat(5,1fr)}.cats .cat:first-child{grid-column:span 1;aspect-ratio:1/1}.atouts{grid-template-columns:repeat(4,1fr)}}
@media (min-width:960px){.hero{padding:44px 0}.hero .vis{aspect-ratio:5/4;max-height:none}.hero .g{grid-template-columns:1.05fr 1fr;gap:40px}section.s{padding:44px 0}.final .tx{padding:34px 32px}.final h2{font-size:28px}}
/* Mise en page centrée */
body{text-align:center}
.hero p.d,.tt p,footer p{margin-left:auto;margin-right:auto}
.hero .cta,.villes{justify-content:center}
.hero .cta{max-width:520px;margin:0 auto}
.etapes .carte{flex-direction:column;align-items:center}
.pastille{margin:0 auto}
.tarif{flex-direction:column;align-items:center}.tarif .px{text-align:center}
footer .logo{justify-content:center}footer ul{justify-items:center}
`;

const etape = (n: number, ic: string, titre: string, txt: string) =>
  `<li class="carte"><div class="pastille">${I(ic)}</div><div><h3><span class="n">0${n}</span>${titre}</h3><p>${txt}</p></div></li>`;
const atout = (ic: string, titre: string, txt: string) =>
  `<div class="carte"><div class="pastille">${I(ic)}</div><h3>${titre}</h3><p>${txt}</p></div>`;
const categorie = (id: string, nom: string, alt: string) =>
  `<a class="cat" href="/inscription">${photo(id, alt, 640, 800)}<span>${nom}</span></a>`;

export function landing(tarifs: Tarif[], connecte: boolean, taux = 0): string {
  const prix = (s: string, v: string) => { const t = tarifs.find((x) => x.service === s && x.ville === v); return t ? usd(t.prix_kg) : "—"; };
  const cartesTarifs = VILLES.map((v) => `<div class="tarif"><b>${esc(v)}</b><div class="px"><div>Shein<strong>${prix("shein", v)}</strong></div><div>Alibaba · Pinduoduo<strong>${prix("chine", v)}</strong></div></div></div>`).join("");
  const villes = VILLES.join(" · ");
  const debut = connecte ? "/" : "/inscription";
  const nav = connecte
    ? `<a class="btn btn-p" href="/">Mon espace</a>`
    : `<a class="lien" href="#comment">Comment ça marche</a><a class="lien" href="/inscription">Créer un compte</a><a class="btn btn-k" href="/connexion">Connexion</a>`;
  const an = new Date().getFullYear();
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>MD Global Market · Vos boutiques préférées, livrées au Congo</title>
<meta name="description" content="Commandez sur SHEIN, Alibaba ou Pinduoduo. MD Global Market achète, expédie et livre vos articles à Lubumbashi, Kolwezi et Kipushi.">
<link rel="canonical" href="https://mdglobal.kasalatechnologies.co.za/">
<meta property="og:type" content="website"><meta property="og:title" content="MD Global Market · Vos boutiques préférées, livrées au Congo">
<meta property="og:description" content="Commandez sur SHEIN, Alibaba ou Pinduoduo. Nous achetons, expédions et livrons au Congo.">
<meta property="og:image" content="${IMG(PH.hero, 1200, 630)}"><meta property="og:locale" content="fr_FR">
<link rel="preconnect" href="https://images.unsplash.com"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
${HEAD_PWA}<style>${CSS}</style></head><body>

<header class="nav"><div class="wrap"><a class="logo" href="/" aria-label="MD Global Market, accueil"><img class="logo-plein" src="/icons/logo.png?v=2" alt="MD Global Market" width="480" height="225"></a><nav class="act" aria-label="Principal">${nav}</nav></div></header>

<main>
<section class="hero"><div class="wrap g">
<div>
<p class="eye">ACHAT INTERNATIONAL · LIVRAISON AU CONGO</p>
<h1>Vos boutiques préférées. <span>Livrées au Congo.</span></h1>
<p class="d">Commandez sur SHEIN, Alibaba ou Pinduoduo. Nous achetons, expédions et livrons vos articles directement au Congo.</p>
<div class="cta"><a class="btn btn-p" href="${debut}">Commencer mes achats ${I(IC.arrow)}</a><a class="btn btn-s" href="#comment">Comment ça marche ?</a></div>
<div class="villes">${I(IC.pin)}<span>${villes}</span></div>
<a class="partage" href="${LIEN_PARTAGE}" onclick="return window.mdPartager?window.mdPartager():true">${I(IC.share)}Partager l'app</a>
</div>
<div class="vis">${photo(PH.hero, "Un colis remis en main propre à un client", 1200, 960, false, "(min-width:960px) 50vw, 100vw")}
<div class="badge">${I(IC.pkg)}<div><b>Prix exact avant de payer</b>Transport calculé au kilo</div></div></div>
</div></section>

<div class="strip"><div class="wrap"><ul class="marques" aria-label="Boutiques où vous pouvez commander"><li class="sh"><a href="https://play.google.com/store/apps/details?id=com.zzkko" target="_blank" rel="noopener">SHEIN<small>Télécharger l'application</small></a></li><li><a href="https://play.google.com/store/apps/details?id=com.alibaba.intl.android.apps.poseidon" target="_blank" rel="noopener">Alibaba<small>Télécharger l'application</small></a></li><li>Pinduoduo</li></ul></div></div>

<section class="s" id="comment"><div class="wrap">
<div class="tt"><p class="k">Comment ça marche</p><h2>Trois étapes, c'est tout.</h2></div>
<ol class="etapes">
<li>${I(IC.search)}<b>Choisissez</b><span>Envoyez votre commande Shein ou vos liens.</span></li>
<li>${I(IC.bag)}<b>Commandez</b><span>Prix total envoyé, puis MD achète pour vous.</span></li>
<li>${I(IC.truck)}<b>Recevez</b><span>Au bureau MD ou à domicile.</span></li>
</ol></div></section>

<section class="s bg" id="categories"><div class="wrap">
<div class="tt"><p class="k">Catégories</p><h2>Tout ce que vous aimez acheter.</h2></div>
<div class="cats">
${categorie(PH.mode, "Mode & vêtements", "Vêtements sur un portant")}
${categorie(PH.electro, "Électronique", "Ordinateur, casque, téléphone et montre connectée")}
${categorie(PH.beaute, "Beauté", "Produits de beauté")}
${categorie(PH.maison, "Maison & déco", "Salon avec canapé noir, plante et commode")}
${categorie(PH.acces, "Accessoires", "Montre blanche")}
</div></div></section>

<section class="s"><div class="wrap">
<div class="tt"><p class="k">Pourquoi MD Global Market</p><h2>Acheter à l'étranger, sans complication.</h2></div>
<div class="atouts">
${atout(IC.bag, "Achats simplifiés", "Collez vos liens, nous achetons en Chine.")}
${atout(IC.truck, "Livraison au Congo", "Lubumbashi, Kolwezi et Kipushi.")}
${atout(IC.chat, "Accompagnement", "Notre équipe vérifie chaque demande.")}
${atout(IC.list, "Suivi de commande", "Chaque étape dans votre espace.")}
</div></div></section>

<section class="s bg" id="tarifs"><div class="wrap">
<div class="tt"><p class="k">Tarifs</p><h2>Transport au kilo, poids exact.</h2></div>
<table class="grille"><thead><tr><th></th><th>Shein</th><th>Alibaba · Pinduoduo</th></tr></thead><tbody>${VILLES.map((v) => `<tr><th>${esc(v)}</th><td>${prix("shein", v)}</td><td>${prix("chine", v)}</td></tr>`).join("")}</tbody></table>
<p class="note">M-Pesa, Orange Money, Airtel Money ou cash. Livraison à domicile en supplément.</p>
<div class="calc" id="calcul"><h3>Calculez votre transport</h3>
<div class="cg"><label>Service<select id="c-s"><option value="shein">Shein</option><option value="chine">Alibaba · Pinduoduo</option></select></label>
<label>Ville<select id="c-v">${VILLES.map((v) => `<option>${esc(v)}</option>`).join("")}</select></label>
<label>Poids (kg)<input id="c-k" type="number" inputmode="decimal" min="0.1" step="0.1" value="1"></label></div>
<div class="res"><span>Transport estimé</span><strong id="c-r">—</strong></div><p class="note" id="c-n" style="margin:6px 0 0"></p></div>
<script>(function(){var T=${JSON.stringify(Object.fromEntries(tarifs.map((t) => [t.service + "|" + t.ville, t.prix_kg])))},X=${Number(taux) > 0 ? Number(taux) : 0};
var s=document.getElementById("c-s"),v=document.getElementById("c-v"),k=document.getElementById("c-k"),r=document.getElementById("c-r"),n=document.getElementById("c-n");
function f(x){return x.toFixed(2).replace(".",",")+" $"}
function maj(){var p=T[s.value+"|"+v.value],kg=parseFloat(String(k.value).replace(",","."));if(!p||!(kg>0)){r.textContent="—";n.textContent="";return}var t=Math.round(p*kg*100)/100;r.textContent=f(t);
n.textContent=(X?"Soit environ "+Math.round(t*X).toLocaleString("fr-FR")+" FC. ":"")+(s.value==="chine"?"Plus le prix des articles. ":"")+"Le prix final se base sur le poids exact de votre colis."}
[s,v,k].forEach(function(e){e.addEventListener("input",maj);e.addEventListener("change",maj)});maj()})();</script>
</div></section>

<section class="s"><div class="wrap"><div class="final">
<div class="tx"><h2>Prêt à commander depuis la Chine ?</h2><p>Vos achats internationaux commencent ici.</p><a class="btn btn-p" href="${debut}">Commencer mes achats ${I(IC.arrow)}</a></div>
<div class="im">${photo(PH.colis, "Cliente avec des sacs de shopping", 900, 600, true, "(min-width:768px) 45vw, 100vw")}</div>
</div></div></section>
</main>

<footer><div class="wrap">
<div class="g">
<div><a class="logo logo-pied" href="/"><img class="logo-plein" src="/icons/logo.png?v=2" alt="MD Global Market" width="480" height="225" loading="lazy"></a>
<p>Achats sur SHEIN, Alibaba et Pinduoduo, expédition et livraison au Congo.</p><a class="partage" href="${LIEN_PARTAGE}" onclick="return window.mdPartager?window.mdPartager():true">${I(IC.share)}Partager l'app</a></div>
<div><h4>Navigation</h4><ul><li><a href="#comment">Comment ça marche</a></li><li><a href="#categories">Catégories</a></li><li><a href="#tarifs">Tarifs</a></li><li><a href="#calcul">Calculateur</a></li></ul></div>
<div><h4>Informations</h4><ul><li><a href="/conditions">Conditions de vente</a></li><li><a href="/confidentialite">Confidentialité</a></li></ul></div>
<div><h4>Compte</h4><ul><li><a href="/inscription">Créer un compte</a></li><li><a href="/connexion">Connexion</a></li><li><a href="/mot-de-passe-oublie">Mot de passe oublié</a></li></ul></div>
</div>
<div class="bas">SHEIN, Alibaba et Pinduoduo sont cités à titre indicatif. MD Global Market n'est pas un partenaire officiel de ces plateformes.<br>© ${an} MD Global Market · ${villes}, RDC · Produit par Kasala Technologies</div>
</div></footer>
${BANNIERE_INSTALL.replace("bottom:76px", "bottom:16px")}
</body></html>`;
}
