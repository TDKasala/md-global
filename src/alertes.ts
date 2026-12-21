// Alertes : enregistrées pour le son et la vibration dans l'app, et envoyées en notification push.
// Le push suit la norme Web Push (RFC 8291 et 8292) avec WebCrypto, sans dépendance.

export type EnvAlertes = { DB: D1Database };
type Alerte = { titre: string; texte: string; url: string; demande_id?: number };

const enc = new TextEncoder();
const b64u = (b: ArrayBuffer | Uint8Array) => {
  const u = b instanceof Uint8Array ? b : new Uint8Array(b);
  let s = ""; for (const x of u) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const deB64u = (s: string) => {
  const t = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(t + "===".slice((t.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
const concat = (...l: Uint8Array[]) => { const r = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of l) { r.set(x, o); o += x.length; } return r; };

async function hmac(cle: Uint8Array, data: Uint8Array) {
  const k = await crypto.subtle.importKey("raw", cle, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}
const hkdf = async (sel: Uint8Array, ikm: Uint8Array, info: Uint8Array, n: number) =>
  (await hmac(await hmac(sel, ikm), concat(info, new Uint8Array([1])))).slice(0, n);

// Clés VAPID : créées une fois par le serveur et gardées dans la base (jamais affichées).
type Vapid = { publique: string; privee: JsonWebKey };
let cache: Vapid | null = null;
export async function clesVapid(db: D1Database): Promise<Vapid> {
  if (cache) return cache;
  const r = await db.prepare("SELECT cle, valeur FROM reglages WHERE cle IN ('vapid_publique', 'vapid_privee')").all<{ cle: string; valeur: string }>();
  const m = Object.fromEntries(r.results.map((x) => [x.cle, x.valeur]));
  if (m.vapid_publique && m.vapid_privee) return (cache = { publique: m.vapid_publique, privee: JSON.parse(m.vapid_privee) });
  const k = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const publique = b64u(await crypto.subtle.exportKey("raw", k.publicKey) as ArrayBuffer);
  const privee = (await crypto.subtle.exportKey("jwk", k.privateKey)) as JsonWebKey;
  // Si deux requêtes créent des clés en même temps, la première écrite gagne.
  await db.batch([
    db.prepare("INSERT OR IGNORE INTO reglages (cle, valeur) VALUES ('vapid_publique', ?)").bind(publique),
    db.prepare("INSERT OR IGNORE INTO reglages (cle, valeur) VALUES ('vapid_privee', ?)").bind(JSON.stringify(privee)),
  ]);
  cache = null;
  return clesVapid(db);
}

async function jetonVapid(v: Vapid, endpoint: string) {
  const aud = new URL(endpoint).origin;
  const tete = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const corps = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://mdglobal.kasalatechnologies.co.za" })));
  const cle = await crypto.subtle.importKey("jwk", v.privee, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, cle, enc.encode(`${tete}.${corps}`));
  return `${tete}.${corps}.${b64u(sig)}`;
}

async function chiffrer(p256dh: string, auth: string, texte: string) {
  const ua = deB64u(p256dh), secret = deB64u(auth);
  const eph = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
  const as = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey) as ArrayBuffer);
  const uaCle = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const partage = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaCle } as any, eph.privateKey, 256));
  const ikm = await hkdf(secret, partage, concat(enc.encode("WebPush: info\0"), ua, as), 32);
  const sel = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(sel, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(sel, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const k = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const chiffre = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, k, concat(enc.encode(texte), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]);
  return concat(sel, rs, new Uint8Array([as.length]), as, chiffre);
}

type Abo = { endpoint: string; p256dh: string; auth: string };
async function pousser(db: D1Database, abos: Abo[], a: Alerte) {
  if (!abos.length) return;
  const v = await clesVapid(db);
  const charge = JSON.stringify({ titre: a.titre, texte: a.texte, url: a.url, tag: a.demande_id ? `md-${a.demande_id}` : "md" });
  const morts: string[] = [];
  await Promise.all(abos.map(async (s) => {
    try {
      const r = await fetch(s.endpoint, {
        method: "POST",
        headers: { "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "high", Authorization: `vapid t=${await jetonVapid(v, s.endpoint)}, k=${v.publique}` },
        body: await chiffrer(s.p256dh, s.auth, charge),
      });
      if (r.status === 404 || r.status === 410) morts.push(s.endpoint);
    } catch { /* réseau : on réessaiera à la prochaine alerte */ }
  }));
  if (morts.length) await db.batch(morts.map((e) => db.prepare("DELETE FROM push_abonnements WHERE endpoint = ?").bind(e)));
}

// Alerte pour un client : visible dans son app et envoyée sur ses téléphones abonnés.
export async function alerterClient(db: D1Database, clientId: number, a: Alerte) {
  await db.prepare("INSERT INTO alertes (pour, client_id, demande_id, titre, texte, url) VALUES ('client', ?, ?, ?, ?, ?)").bind(clientId, a.demande_id ?? null, a.titre, a.texte, a.url).run();
  const { results } = await db.prepare("SELECT endpoint, p256dh, auth FROM push_abonnements WHERE client_id = ?").bind(clientId).all<Abo>();
  await pousser(db, results, a);
}

// Alerte pour l'équipe MD : tous les administrateurs actifs.
export async function alerterEquipe(db: D1Database, a: Alerte) {
  await db.prepare("INSERT INTO alertes (pour, demande_id, titre, texte, url) VALUES ('equipe', ?, ?, ?, ?)").bind(a.demande_id ?? null, a.titre, a.texte, a.url).run();
  const { results } = await db.prepare("SELECT p.endpoint, p.p256dh, p.auth FROM push_abonnements p JOIN admins a ON a.id = p.admin_id WHERE a.actif = 1").all<Abo>();
  await pousser(db, results, a);
}

// Lance l'alerte sans faire attendre la page.
export function enFond(c: any, p: Promise<unknown>) {
  try { c.executionCtx.waitUntil(p.catch(() => {})); } catch { p.catch(() => {}); }
}

// Enregistre l'abonnement push du téléphone.
export async function enregistrerAbonnement(db: D1Database, body: any, qui: { client_id?: number; admin_id?: number }) {
  const e = typeof body?.endpoint === "string" ? body.endpoint : "";
  const p = body?.keys?.p256dh, au = body?.keys?.auth;
  if (!/^https:\/\//.test(e) || e.length > 800 || typeof p !== "string" || typeof au !== "string" || p.length > 200 || au.length > 100) return false;
  await db.prepare(`INSERT INTO push_abonnements (endpoint, p256dh, auth, client_id, admin_id) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, client_id = excluded.client_id, admin_id = excluded.admin_id`)
    .bind(e, p, au, qui.client_id ?? null, qui.admin_id ?? null).run();
  return true;
}
