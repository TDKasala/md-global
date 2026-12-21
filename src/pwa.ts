import { Hono } from "hono";
import { ICONS, MARK_SVG } from "./assets";

export const pwa = new Hono();

const VERSION = "md-v2";

pwa.get("/manifest.webmanifest", (c) =>
  c.body(JSON.stringify({
    name: "MD Global Market",
    short_name: "MD Global",
    description: "Achetez sur Shein, Alibaba et Pinduoduo. Recevez au Congo.",
    lang: "fr",
    start_url: "/?source=app",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#111111",
    icons: [
      { src: "/icons/icon-192.png?v=2", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png?v=2", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png?v=2", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }), 200, { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" })
);

pwa.get("/icons/:nom", (c) => {
  const b64 = ICONS[c.req.param("nom")];
  if (!b64) return c.notFound();
  const bin = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
  return c.body(bin, 200, { "Content-Type": "image/png", "Cache-Control": "public, max-age=604800" });
});

pwa.get("/favicon.svg", (c) => c.body(MARK_SVG, 200, { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=604800" }));
pwa.get("/favicon.ico", (c) => c.redirect("/favicon.svg?v=2", 301));

// Page affichée quand le téléphone n'a pas de connexion.
const HORS_LIGNE = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Hors ligne · MD Global Market</title>
<style>body{margin:0;font-family:system-ui,sans-serif;background:#fff;color:#111;display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center;padding:24px}img{width:72px;height:72px}a{display:inline-block;margin-top:18px;background:#8cc63f;color:#111;font-weight:700;padding:12px 22px;border-radius:10px;text-decoration:none}</style></head>
<body><div><img src="/icons/icon-192.png?v=2" alt=""><h1 style="font-size:20px">Pas de connexion internet</h1><p style="color:#5f6368">Vérifiez votre connexion, puis réessayez.</p><a href="/">Réessayer</a></div></body></html>`;
pwa.get("/hors-ligne", (c) => c.html(HORS_LIGNE));

// Service worker : garde la page hors ligne et les icônes ; les pages restent toujours à jour (réseau d'abord).
const SW = `const V="${VERSION}";const PRE=["/hors-ligne","/icons/icon-192.png?v=2","/favicon.svg?v=2"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(PRE)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;
if(r.mode==="navigate"){e.respondWith(fetch(r).catch(()=>caches.match("/hors-ligne")));return}
const u=new URL(r.url);if(u.origin===location.origin&&(u.pathname.startsWith("/icons/")||u.pathname==="/favicon.svg")){e.respondWith(caches.match(r).then(m=>m||fetch(r)))}});
self.addEventListener("push",e=>{let d={};try{d=e.data?e.data.json():{}}catch(x){}
e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(l=>{if(l.some(w=>w.visibilityState==="visible"&&w.focused))return;
return self.registration.showNotification(d.titre||"MD Global",{body:d.texte||"",icon:"/icons/icon-192.png?v=2",badge:"/icons/icon-192.png?v=2",tag:d.tag||"md",renotify:true,vibrate:[200,100,200],data:{url:d.url||"/"}})}))});
self.addEventListener("notificationclick",e=>{e.notification.close();const u=(e.notification.data&&e.notification.data.url)||"/";
e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(l=>{for(const w of l){if("focus" in w){w.navigate(u).catch(()=>{});return w.focus()}}return self.clients.openWindow(u)}))});`;
pwa.get("/sw.js", (c) => c.body(SW, 200, { "Content-Type": "application/javascript", "Cache-Control": "no-cache", "Service-Worker-Allowed": "/" }));

// Balises <head> communes et bannière « Installer l'app ».
export const HEAD_PWA = `<link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#111111">
<link rel="icon" href="/favicon.svg?v=2" type="image/svg+xml"><link rel="icon" href="/icons/fav-64.png?v=2" type="image/png" sizes="64x64"><link rel="apple-touch-icon" href="/icons/apple-180.png?v=2">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="MD Global"><style>.md-mdp{position:relative;display:block}.md-mdp input{padding-right:48px!important}.md-oeil{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:40px;height:40px;display:flex;align-items:center;justify-content:center;background:none;border:0;color:#5f6368;cursor:pointer;border-radius:8px;padding:0;margin:0!important}.md-oeil:hover{color:#111}</style><script>document.addEventListener("DOMContentLoaded",function(){var O="<svg viewBox='0 0 24 24' width='20' height='20' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'><path d='M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0'/><circle cx='12' cy='12' r='3'/></svg>",F="<svg viewBox='0 0 24 24' width='20' height='20' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'><path d='M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68'/><path d='M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61'/><path d='M14.12 14.12a3 3 0 1 1-4.24-4.24'/><path d='m2 2 20 20'/></svg>";document.querySelectorAll("input[type=password]").forEach(function(i){var w=document.createElement("span");w.className="md-mdp";i.parentNode.insertBefore(w,i);w.appendChild(i);var cs=getComputedStyle(i);w.style.marginTop=cs.marginTop;w.style.marginBottom=cs.marginBottom;i.style.margin="0";var b=document.createElement("button");b.type="button";b.className="md-oeil";b.innerHTML=O;b.setAttribute("aria-label","Afficher le mot de passe");b.onclick=function(){var v=i.type==="password";i.type=v?"text":"password";b.innerHTML=v?F:O;b.setAttribute("aria-label",v?"Masquer le mot de passe":"Afficher le mot de passe");i.focus()};w.appendChild(b)})});</script>`;

export const BANNIERE_INSTALL = `<div id="md-install" style="display:none;position:fixed;left:12px;right:12px;bottom:76px;z-index:50;background:#111;color:#fff;border-radius:14px;padding:12px 14px;gap:12px;align-items:center;box-shadow:0 6px 24px rgba(0,0,0,.25);max-width:460px;margin:0 auto">
<img src="/icons/icon-192.png?v=2" alt="" width="40" height="40" style="border-radius:10px">
<div style="flex:1;font-size:14px;line-height:1.35"><b>Installer MD Global</b><br><span id="md-install-txt" style="color:#c9cdd1">Ajoutez l'app à votre écran d'accueil.</span></div>
<button id="md-install-btn" style="font:inherit;font-weight:700;background:#8cc63f;color:#111;border:0;border-radius:8px;padding:9px 12px;cursor:pointer">Installer</button>
<button id="md-install-x" aria-label="Fermer" style="all:unset;cursor:pointer;color:#c9cdd1;font-size:20px;padding:0 4px">×</button></div>
<script>
(function(){
if("serviceWorker" in navigator){navigator.serviceWorker.register("/sw.js").catch(function(){})}
function idApp(){try{var i=localStorage.getItem("md-appareil");if(!i){i=(crypto.randomUUID?crypto.randomUUID():String(Date.now())+"-"+Math.random().toString(36).slice(2));localStorage.setItem("md-appareil",i)}return i}catch(e){return null}}
function evt2(t){var i=idApp();if(!i)return;try{fetch("/api/evt",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({type:t,appareil:i}),keepalive:true}).catch(function(){})}catch(e){}}
window.mdEvt=evt2;
window.mdPartager=function(){var u=location.origin+"/?source=partage";var t="MD Global Market : achetez sur Shein, Alibaba et Pinduoduo, recevez au Congo.";evt2("partage");
if(navigator.share){navigator.share({title:"MD Global Market",text:t,url:u}).catch(function(){});return false}
location.href="https://wa.me/?text="+encodeURIComponent(t+" "+u);return false};
var b=document.getElementById("md-install");if(!b)return;
var standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone;
if(standalone){try{localStorage.setItem("md-installee","1")}catch(e){}evt2("ouverte_app");return}
if(localStorage.getItem("md-installee")||localStorage.getItem("md-install-ferme"))return;
var evt=null;
window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();evt=e;b.style.display="flex"});
var ios=/iphone|ipad|ipod/i.test(navigator.userAgent);
if(ios){document.getElementById("md-install-txt").textContent="Touchez Partager, puis « Sur l'écran d'accueil ».";document.getElementById("md-install-btn").style.display="none";b.style.display="flex"}
document.getElementById("md-install-btn").onclick=function(){if(!evt)return;evt.prompt();evt.userChoice.then(function(r){if(r&&r.outcome==="accepted"){localStorage.setItem("md-installee","1");evt2("installee")}}).finally(function(){evt=null;b.style.display="none"})};
document.getElementById("md-install-x").onclick=function(){localStorage.setItem("md-install-ferme","1");b.style.display="none"};
window.addEventListener("appinstalled",function(){localStorage.setItem("md-installee","1");evt2("installee");b.style.display="none"});
if(navigator.getInstalledRelatedApps){navigator.getInstalledRelatedApps().then(function(l){if(l&&l.length){localStorage.setItem("md-installee","1");b.style.display="none"}}).catch(function(){})}
})();
</script>`;

// Alertes : son, vibration et notification du téléphone quand une demande change.
// La page demande les nouveautés toutes les 30 secondes tant qu'elle est ouverte.
export const notifScript = (api: string, texte: string) => `<div id="md-alerte" role="status" aria-live="polite" style="display:none;position:fixed;left:12px;right:12px;top:12px;z-index:60;max-width:440px;margin:0 auto;background:#111;color:#fff;border-radius:14px;padding:12px 14px;box-shadow:0 6px 24px rgba(0,0,0,.25);gap:12px;align-items:center;text-align:left">
<div style="flex:1;min-width:0;font-size:14px;line-height:1.35"><b id="md-alerte-t"></b><br><span id="md-alerte-c" style="color:#c9cdd1"></span></div>
<a id="md-alerte-l" href="/" style="font-weight:700;background:#8cc63f;color:#111;border-radius:8px;padding:9px 12px;text-decoration:none;white-space:nowrap">Voir</a>
<button id="md-alerte-x" type="button" aria-label="Fermer" style="all:unset;cursor:pointer;color:#c9cdd1;font-size:20px;padding:0 4px">×</button></div>
<div id="md-perm" style="display:none;position:fixed;left:12px;right:12px;bottom:76px;z-index:55;max-width:440px;margin:0 auto;background:#fff;color:#111;border:1px solid #e3e5e8;border-radius:14px;padding:12px 14px;box-shadow:0 6px 24px rgba(0,0,0,.12);gap:12px;align-items:center;text-align:left">
<div style="flex:1;font-size:14px;line-height:1.35"><b>Activer les alertes</b><br><span style="color:#5f6368">${texte}</span></div>
<button id="md-perm-ok" type="button" style="all:unset;cursor:pointer;font-weight:700;background:#8cc63f;color:#111;border-radius:8px;padding:9px 12px">Activer</button>
<button id="md-perm-x" type="button" aria-label="Plus tard" style="all:unset;cursor:pointer;color:#5f6368;font-size:20px;padding:0 4px">×</button></div>
<script>(function(){
var API="${api}",K="md-alerte"+API,PUSH="${api.replace("notifs", "push")}",ctx=null,ls=window.localStorage;
function coupe(){try{return ls.getItem("md-son")==="0"}catch(e){return false}}
function deb(){try{if(!ctx){var A=window.AudioContext||window.webkitAudioContext;if(A)ctx=new A()}if(ctx&&ctx.state==="suspended")ctx.resume()}catch(e){}}
document.addEventListener("pointerdown",deb,{passive:true});document.addEventListener("keydown",deb);
function bip(){if(coupe()||!ctx)return;try{var t=ctx.currentTime;[784,1175].forEach(function(f,k){var o=ctx.createOscillator(),g=ctx.createGain(),d=t+k*0.17;o.type="sine";o.frequency.value=f;g.gain.setValueAtTime(0.0001,d);g.gain.exponentialRampToValueAtTime(0.3,d+0.02);g.gain.exponentialRampToValueAtTime(0.0001,d+0.16);o.connect(g);g.connect(ctx.destination);o.start(d);o.stop(d+0.17)})}catch(e){}}
function vib(){if(coupe())return;try{navigator.vibrate&&navigator.vibrate([200,100,200])}catch(e){}}
var al=document.getElementById("md-alerte"),tm=null;
document.getElementById("md-alerte-x").onclick=function(){al.style.display="none"};
function bandeau(t,c,u){document.getElementById("md-alerte-t").textContent=t;document.getElementById("md-alerte-c").textContent=c;document.getElementById("md-alerte-l").href=u;al.style.display="flex";clearTimeout(tm);tm=setTimeout(function(){al.style.display="none"},10000)}
function systeme(t,c,u,tag){if(!("Notification" in window)||Notification.permission!=="granted"||!navigator.serviceWorker)return false;navigator.serviceWorker.ready.then(function(r){r.showNotification(t,{body:c,icon:"/icons/icon-192.png?v=2",badge:"/icons/icon-192.png?v=2",tag:tag,renotify:true,silent:coupe(),vibrate:coupe()?[]:[200,100,200],data:{url:u}})}).catch(function(){});return true}
function annoncer(l){var n=l[l.length-1],t=l.length>1?l.length+" nouvelles mises à jour":n.titre,c=l.length>1?n.titre+" · "+n.texte:n.texte,u=l.length>1?n.liste:n.url;
if(document.hidden&&systeme(t,c,u,"md-"+n.id))return;bandeau(t,c,u);bip();vib()}
function b64(s){var t=s.replace(/-/g,"+").replace(/_/g,"/");var b=atob(t+"===".slice((t.length+3)%4));var u=new Uint8Array(b.length);for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u}
function abonner(){if(!("PushManager" in window)||!navigator.serviceWorker||!("Notification" in window)||Notification.permission!=="granted")return;
navigator.serviceWorker.ready.then(function(r){return r.pushManager.getSubscription().then(function(s){if(s)return s;return fetch("/api/push/cle",{cache:"no-store"}).then(function(x){return x.json()}).then(function(j){return r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(j.cle)})})})}).then(function(s){if(!s)return;
var j=JSON.stringify(s),ss=window.sessionStorage,v=(function(){try{return ss.getItem("md-push"+API)}catch(e){return null}})();if(v===j)return;
return fetch(PUSH,{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:j}).then(function(x){if(x.ok)try{ss.setItem("md-push"+API,j)}catch(e){}})}).catch(function(){})}
function lire(){try{return JSON.parse(ls.getItem(K)||"null")}catch(e){return null}}
var occupe=false;
function sonder(){if(occupe||!navigator.onLine)return;occupe=true;var m=lire();
fetch(API+(m?"?depuis="+m.d:""),{credentials:"same-origin",cache:"no-store"}).then(function(r){return r.ok?r.json():null}).then(function(j){if(!j)return;
if(m&&m.u!==j.u){ls.setItem(K,JSON.stringify({u:j.u,d:j.dernier}));return}
ls.setItem(K,JSON.stringify({u:j.u,d:j.dernier}));if(m&&j.items&&j.items.length)annoncer(j.items)}).catch(function(){}).finally(function(){occupe=false})}
if("serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").catch(function(){});
abonner();sonder();setInterval(function(){if(!document.hidden)sonder()},30000);
document.addEventListener("visibilitychange",function(){if(!document.hidden)sonder()});
var pm=document.getElementById("md-perm");
try{if("Notification" in window&&Notification.permission==="default"&&!ls.getItem("md-perm-ferme"))setTimeout(function(){var ib=document.getElementById("md-install");if(ib&&ib.style.display==="flex")return;pm.style.display="flex"},2500)}catch(e){}
document.getElementById("md-perm-x").onclick=function(){ls.setItem("md-perm-ferme","1");pm.style.display="none"};
document.getElementById("md-perm-ok").onclick=function(){deb();ls.removeItem("md-son");pm.style.display="none";Notification.requestPermission().then(function(p){if(p!=="granted")ls.setItem("md-perm-ferme","1");else abonner();bip();vib()}).catch(function(){})};
document.querySelectorAll("[data-md-son]").forEach(function(b){function maj(){b.textContent=coupe()?"Son et vibration : coupés":"Son et vibration : activés";b.setAttribute("aria-pressed",String(!coupe()))}maj();
b.onclick=function(e){e.preventDefault();deb();if(coupe())ls.removeItem("md-son");else ls.setItem("md-son","0");maj();bip();vib()}});
})();</script>`;
