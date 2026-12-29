// Partager et installer le jeu. Tout fonctionne sans service extérieur : le code QR est dessiné ici.
import qrcode from '../lib/qrcode.js';
const $ = s => document.querySelector(s), ua = navigator.userAgent;
const adresse = new URL('./', location.href.split(/[?#]/)[0]).href;
const iOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
const dansAppli = /FBAN|FBAV|FB_IAB|Instagram|Messenger|Snapchat|TikTok|musical_ly|Line\//.test(ua) || (android && /; wv\)/.test(ua));
const installe = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches && !document.fullscreenElement || navigator.standalone === true;
let invite = null, retour = null;

const texte = { title: 'Le poulailler', text: 'Un jeu de poulailler en 3D pour les petits. Touche le lien pour jouer, puis « Installer ».', url: adresse };
function ouvrir(id) { retour = document.activeElement; for (const p of document.querySelectorAll('.feuille')) p.hidden = p.id !== id; $('#rideau').hidden = false; $('#' + id + ' .fermer').focus({ preventScroll: true }); }
function fermer() { $('#rideau').hidden = true; retour?.focus?.({ preventScroll: true }); }
function dire(t) { const e = $('#avis'); e.textContent = t; e.classList.add('la'); clearTimeout(dire.m); dire.m = setTimeout(() => e.classList.remove('la'), 4200); }

function dessinerQR() {
  const q = qrcode(0, 'M'); q.addData(adresse); q.make(); const n = q.getModuleCount(); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 3} ${y + 3}h1v1h-1z`;
  $('#qr').innerHTML = `<svg viewBox="0 0 ${n + 6} ${n + 6}" shape-rendering="crispEdges" role="img" aria-label="Code QR du jeu"><path fill="#fff" d="M0 0h${n + 6}v${n + 6}H0z"/><path fill="#3b2212" d="${d}"/></svg>`;
}
async function copier() {
  try { await navigator.clipboard.writeText(adresse); }
  catch (e) { const i = document.createElement('textarea'); i.value = adresse; i.style.cssText = 'position:fixed;opacity:0;font-size:16px'; document.body.append(i); i.select(); const ok = document.execCommand('copy'); i.remove(); if (!ok) { dire(adresse); return; } }
  dire('Lien copié! Colle-le dans un message.');
}
async function envoyer() { try { await navigator.share(texte); } catch (e) { if (e.name !== 'AbortError') copier(); } }

async function installer() {
  if (invite) { const i = invite; invite = null; i.prompt(); const { outcome } = await i.userChoice; if (outcome !== 'accepted') { invite = null; voir(); } return; }
  const cas = dansAppli ? 'dedans' : iOS ? 'ios' : android ? 'android' : 'ordi';
  for (const e of document.querySelectorAll('#installation [data-cas]')) e.hidden = e.dataset.cas !== cas;
  if (cas === 'dedans') { const a = $('#chrome'); a.hidden = !android; a.href = 'intent://' + adresse.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;end'; $('#navig').textContent = iOS ? 'Safari' : 'Chrome'; }
  ouvrir('installation');
}
function voir() { $('#binst').hidden = installe(); }

addEventListener('beforeinstallprompt', e => { e.preventDefault(); invite = e; voir(); });
addEventListener('appinstalled', () => { invite = null; $('#binst').hidden = true; if (!$('#rideau').hidden) fermer(); dire('C\'est installé! Cherche la poule parmi tes applications.'); });
$('#bpart').onclick = () => { dessinerQR(); $('#lien').textContent = adresse.replace(/^https?:\/\//, '').replace(/\/$/, ''); ouvrir('partage'); };
$('#binst').onclick = installer; $('#envoyer').onclick = envoyer; for (const b of document.querySelectorAll('.copier')) b.onclick = copier;
$('#envoyer').hidden = !navigator.share; for (const b of document.querySelectorAll('.fermer')) b.onclick = fermer;
$('#rideau').onclick = e => { if (e.target.id === 'rideau') fermer(); }; addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#rideau').hidden) fermer(); });
voir();

// Une nouvelle version est arrivée : un toucher suffit pour l'installer.
function proposer(w) { const b = $('#bmaj'); b.hidden = false; b.onclick = () => { b.disabled = true; dire('Mise à jour…'); navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); w.postMessage('maj'); }; }

// Garde tout le jeu dans l'appareil pour jouer sans Internet, une fois la première partie prête.
export async function garderHorsLigne() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const r = await navigator.serviceWorker.register('./sw.js', { scope: './' }), pret = w => { if (navigator.serviceWorker.controller) proposer(w); };
    if (r.waiting) pret(r.waiting); r.addEventListener('updatefound', () => { const w = r.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed') pret(w); }); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => { }); });
    await navigator.serviceWorker.ready; document.documentElement.dataset.horsligne = 'oui'; $('#pretligne').hidden = false; navigator.storage?.persist?.(); } catch (e) { console.warn('Mode sans Internet indisponible', e); }
}
