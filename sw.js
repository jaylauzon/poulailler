// Garde le jeu dans l'appareil. VERSION et FICHIERS sont écrits par construire_app.py.
const VERSION = 'poulailler-0a33aaa775';
const FICHIERS = ["./", "icone-192.png", "icone-512.png", "icone-apple.png", "icone-masque.png", "js/defis.js", "js/jeu.js", "js/modeles.js", "js/monde.js", "js/partage.js", "js/poules.js", "js/sons.js", "js/taches.js", "lib/addons/loaders/GLTFLoader.js", "lib/addons/utils/BufferGeometryUtils.js", "lib/addons/utils/SkeletonUtils.js", "lib/grandstander-600.woff2", "lib/grandstander-800.woff2", "lib/qrcode.js", "lib/three.module.min.js", "manifest.json", "a/arbre0.webp", "a/arbre1.webp", "a/bardage.jpg", "a/bardage_n.jpg", "a/bardage_r.jpg", "a/bois.jpg", "a/bois_n.jpg", "a/chariot.json", "a/ciel_jour.jpg", "a/ciel_nuit.jpg", "a/ciel_soir.jpg", "a/coq.json", "a/ferme.json", "a/grillons.mp3", "a/herbe.jpg", "a/herbe_n.jpg", "a/obj00.jpg", "a/obj01.webp", "a/obj02.jpg", "a/obj03.jpg", "a/obj04.webp", "a/obj05.jpg", "a/obj06.jpg", "a/obj07.jpg", "a/obj08.jpg", "a/obj09.jpg", "a/obj10.jpg", "a/obj11.jpg", "a/obj12.jpg", "a/obj13.jpg", "a/obj14.jpg", "a/obj15.jpg", "a/obj16.jpg", "a/obj17.jpg", "a/obj18.jpg", "a/obj19.jpg", "a/obj20.webp", "a/obj21.jpg", "a/obj22.jpg", "a/obj23.jpg", "a/obj24.jpg", "a/obj25.jpg", "a/obj26.jpg", "a/obj27.jpg", "a/obj28.jpg", "a/obj29.jpg", "a/obj30.jpg", "a/obj31.jpg", "a/obj32.jpg", "a/obj33.jpg", "a/obj34.jpg", "a/obj35.jpg", "a/obj36.jpg", "a/objets.json", "a/objets2.json", "a/obx00.jpg", "a/obx01.webp", "a/obx02.jpg", "a/obx03.jpg", "a/obx04.webp", "a/obx05.jpg", "a/obx06.jpg", "a/obx07.webp", "a/obx08.jpg", "a/obx09.jpg", "a/obx10.jpg", "a/obx11.jpg", "a/obx12.jpg", "a/obx13.webp", "a/obx14.jpg", "a/obx15.jpg", "a/obx16.jpg", "a/obx17.jpg", "a/oiseaux.mp3", "a/ombres.jpg", "a/p_0.jpg", "a/p_1.jpg", "a/p_2.jpg", "a/p_3.jpg", "a/p_4.jpg", "a/plumes0.jpg", "a/plumes1.jpg", "a/plumes2.jpg", "a/plumes3.jpg", "a/plumes4.jpg", "a/plumes5.jpg", "a/plumes_n.jpg", "a/poule.json", "a/poussin.mp3", "a/renard.json", "a/t_bain.jpg", "a/t_chariot.jpg", "a/t_cloture.jpg", "a/t_construire.jpg", "a/t_coq.jpg", "a/t_crottes.jpg", "a/t_dodo.jpg", "a/t_eau.jpg", "a/t_fleurs.jpg", "a/t_grains.jpg", "a/t_labyrinthe.jpg", "a/t_manque.jpg", "a/t_marche.jpg", "a/t_moulee.jpg", "a/t_oeufs.jpg", "a/t_ombres.jpg", "a/t_paille.jpg", "a/t_poussins.jpg", "a/t_renard.jpg", "a/t_tempete.jpg", "a/t_tri.jpg", "a/t_tuyaux.jpg", "a/t_vers.jpg", "a/terre.jpg", "a/terre_n.jpg", "a/tole.jpg"];
const propre = async r => r.redirected ? new Response(await r.blob(), { status: r.status, headers: r.headers }) : r;
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(VERSION), file = [...FICHIERS];
  const prendre = async () => { while (file.length) { const f = file.shift(); if (await c.match(f)) continue; const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw new Error(f + ' ' + r.status); await c.put(f, await propre(r)); } };
  await Promise.all(Array.from({ length: 5 }, prendre));
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('poulailler-') && k !== VERSION) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(VERSION), r = await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true });
    return r || fetch(e.request);
  })());
});
