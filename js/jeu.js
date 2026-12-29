import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { U, COOP_Z, terre, graine, creerCiel, creerSol, creerHerbe, creerPaille, habiller, creerArbres, creerOeuf, ombreContact, creerBotte } from './monde.js';
import { Poule } from './poules.js';
import * as Son from './sons.js';
import { creerTaches } from './taches.js';
import { creerLieux, LIEUX as ENDROITS } from './lieux.js';

const $ = s => document.querySelector(s), calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
const mel = (a, b, t) => a + (b - a) * t, borne = (x, a, b) => Math.min(b, Math.max(a, x));

// ================= chargement =================
const FICHIERS = {
  cielJour: ['ciel_jour.jpg', 1523], cielSoir: ['ciel_soir.jpg', 418], cielNuit: ['ciel_nuit.jpg', 351],
  bardage: ['bardage.jpg', 67], bardageN: ['bardage_n.jpg', 72], bardageR: ['bardage_r.jpg', 15], bois: ['bois.jpg', 277], boisN: ['bois_n.jpg', 184], tole: ['tole.jpg', 46], ombres: ['ombres.jpg', 260],
  herbe: ['herbe.jpg', 296], herbeN: ['herbe_n.jpg', 353], terre: ['terre.jpg', 457], terreN: ['terre_n.jpg', 435],
  p0: ['plumes0.jpg', 199], p1: ['plumes1.jpg', 210], p2: ['plumes2.jpg', 176], p3: ['plumes3.jpg', 130], p4: ['plumes4.jpg', 204], pN: ['plumes_n.jpg', 130],
  arbre0: ['arbre0.webp', 115], arbre1: ['arbre1.webp', 182], ferme: ['ferme.json', 802], objets: ['objets.json', 2874], poule: ['poule.json', 845], coq: ['coq.json', 893], objets2: ['objets2.json', 1947], renard: ['renard.json', 530], chariot: ['chariot.json', 448], p5: ['plumes5.jpg', 164], poussin: ['poussin.mp3', 9], oiseaux: ['oiseaux.mp3', 240], grillons: ['grillons.mp3', 27]
};
const COULEUR = /^(bardage|bois|tole|herbe|terre|labour|sable|p\d|arbre\d)$/, SANS_FLIP = /^(bardage|bois|tole|ombres|p)/;
async function charger(max) {
  const R = {}; maxTex = max; await lireTout(FICHIERS, R, avance);
  const [a, b, c, d, e, f] = await Promise.all([R.ferme, R.objets, R.poule, R.coq, R.objets2, R.chariot].map(lireModele));
  R.ferme = a.scene; R.objets = b.scene; R.poule = c; R.coq = d; R.objets2 = e.scene; R.chariot = f.scene; R.renard = JSON.parse(new TextDecoder().decode(R.renard)); return R;
}
// les images contenues dans les modèles passent par <img>, permis partout
let L0 = null; const lireModele = ab => new Promise((ok, non) => { const cib = self.createImageBitmap; try { self.createImageBitmap = undefined; } catch (e) { } L0 = L0 || new GLTFLoader(); L0.parse(enGlb(ab), '', ok, non); try { self.createImageBitmap = cib; } catch (e) { } });
// ce qu'il faut pour un nouveau lieu, chargé seulement quand on y va
async function paquet(cles, table) {
  const T = Object.fromEntries(cles.filter(k => !R[k]).map(k => [k, table[k]])), B = {}; await lireTout(T, B);
  for (const [k, v] of Object.entries(B)) { const f = T[k][0]; if (/^[nl]_.*json$/.test(f)) R[k] = await lireModele(v); else if (/json$/.test(f)) R[k] = JSON.parse(new TextDecoder().decode(v)); else { if (/mp3$/.test(f)) Son.ajouterCri(k, v); R[k] = v; } }
  try { await Promise.race([document.fonts.load('800 100px Grandstander'), new Promise(r => setTimeout(r, 1500))]); } catch (e) { }
}
let maxTex = 4096;
// lit une série de fichiers : textures, modèles et sons
async function lireTout(table, R, avance = () => { }) {
  const max = maxTex, tot = Object.values(table).reduce((s, f) => s + f[1], 0); let lu = 0;
  await Promise.all(Object.entries(table).map(async ([k, [f, ko]]) => {
    const r = await fetch('a/' + f); if (!r.ok) throw new Error(f + ' ' + r.status);
    let ab; if (r.body && r.body.getReader) { const rd = r.body.getReader(), m = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; m.push(value); n += value.length; lu += value.length / 1024; avance(lu / tot); } ab = new Uint8Array(n); let o = 0; for (const c of m) { ab.set(c, o); o += c.length; } ab = ab.buffer; } else { ab = await r.arrayBuffer(); lu += ko; avance(lu / tot); }
    if (/json|mp3/.test(f)) { R[k] = ab; return; }
    const im = new Image(), u = URL.createObjectURL(new Blob([ab], { type: f.endsWith('webp') ? 'image/webp' : 'image/jpeg' })); im.src = u; await im.decode(); URL.revokeObjectURL(u);
    let src = im; if (im.width > max) { src = document.createElement('canvas'); src.width = max; src.height = max / 2; src.getContext('2d').drawImage(im, 0, 0, max, max / 2); }
    const t = new THREE.Texture(src); t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (COULEUR.test(k)) t.colorSpace = THREE.SRGBColorSpace; if (SANS_FLIP.test(k)) t.flipY = false; t.anisotropy = 8;
    if (k.startsWith('ciel')) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 1; } if (k.startsWith('arbre')) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.needsUpdate = true; R[k] = t;
  }));
}
// modèle = description glTF en texte + géométrie en base64 ; on le remet en binaire pour le lecteur
function enGlb(ab) {
  const m = JSON.parse(new TextDecoder().decode(ab)), b = atob(m.bin), t = new TextEncoder().encode(JSON.stringify(m.gltf)), n = (t.length + 3) & ~3, q = (b.length + 3) & ~3;
  const u = new Uint8Array(28 + n + q), v = new DataView(u.buffer); u.fill(32, 20, 20 + n); u.set(t, 20); for (let i = 0; i < b.length; i++) u[28 + n + i] = b.charCodeAt(i);
  [0x46546C67, 2, u.length, n, 0x4E4F534A].forEach((x, i) => v.setUint32(i * 4, x, true)); v.setUint32(20 + n, q, true); v.setUint32(24 + n, 0x004E4942, true); return u.buffer;
}
function avance(p) { const b = $('#barre i'); if (b) b.style.width = (Math.min(1, p) * 100).toFixed(1) + '%'; }

// ================= scène =================
let rendu, scene, cam, ciel, soleil, sol, herbe, arbres, R, poules = [], porte, couvercle, lanterne, lampe, flamme, lucioles, grainsM, plumesM, panier, monde, obj = {}, eau, arrosoir, pelle, planche, nids = [], coq, TA, torche, pierres, seauG, avant = [], batisse = [], lieux;
const rig = { az: .55, el: .15, d: 6, x: 0, y: .78, z: .55, but: { az: .55, el: .15, d: 6, x: 0, y: .62, z: .55, l: 0 }, base: .55, marge: 1.0, l: 0 };
const jour = { T: 0, but: 0, fait: -9, vit: .5 };
const CLES = [ // direction du soleil, couleur, force, poids du ciel, teinte, ambiance, exposition
  { d: [-.50, .58, .62], c: [1, .83, .62], f: 4.0, p: [1, 0, 0], t: [1.05, .97, .88], a: .85, e: .92 },
  { d: [-.45, .92, .50], c: [1, .95, .86], f: 4.2, p: [1, 0, 0], t: [1, 1, 1], a: .95, e: .88 },
  { d: [.70, .36, -.42], c: [1, .56, .28], f: 4.2, p: [0, 1, 0], t: [1.05, .97, .84], a: 1.2, e: 1.14 },
  { d: [-.55, .62, -.05], c: [.70, .80, 1], f: 1.25, p: [0, 0, 1], t: [.98, .92, .92], a: 1.15, e: 1.2 }];
const AUBE = { d: [-.80, .16, .45], c: [1, .62, .45], f: .9, p: [0, .30, .70], t: [1.05, .95, .95], a: 1.0, e: 1.15 };
const RAMPE = { haut: COOP_Z + 1.015, bas: COOP_Z + 2.06, y: .29 };

function construire() {
  const cv = $('#vue'); rendu = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
  rendu.toneMapping = THREE.ACESFilmicToneMapping; rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(36, 1, .1, 90);
  ciel = creerCiel(R, rendu); scene.add(ciel.boule);
  sol = creerSol(R, ciel); scene.add(sol); herbe = creerHerbe(innerWidth < 700 ? 52000 : 78000); scene.add(herbe);
  arbres = creerArbres(R); scene.add(arbres);
  soleil = new THREE.DirectionalLight(0xffffff, 4); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); const sc = soleil.shadow.camera; sc.left = sc.bottom = -4.6; sc.right = sc.top = 4.6; sc.near = 1; sc.far = 26; soleil.shadow.bias = -.0004; soleil.shadow.normalBias = .012; soleil.shadow.radius = 3; soleil.target.position.set(0, .3, .3); scene.add(soleil, soleil.target);

  // poulailler
  const f = R.ferme; habiller(f, R); f.traverse(o => { if (o.name === 'porte') porte = o; if (o.name === 'couvercle') couvercle = o; if (o.name === 'planche') planche = o; });
  for (const n of ['coop', 'porte', 'couvercle', 'vitres']) { const o = f.getObjectByName(n); if (o) o.position.z += COOP_Z; }
  scene.add(f); porte.userData.y0 = porte.position.y; porte.userData.o = 1; porte.userData.but = 1; couvercle.userData.a0 = couvercle.rotation.z; couvercle.userData.o = 0; couvercle.userData.but = 0; couvercle.userData.gigue = 0;

  // accessoires
  for (const g of [R.objets, R.objets2]) g.traverse(o => { if (o.isMesh || o.children.length) obj[o.name] = o; });
  const poser = (n, x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => { const o = obj[n].clone(); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.multiplyScalar(s); o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); scene.add(o); return o; };
  const contact = (x, z, r, o = .9) => { const m = ombreContact(r); m.position.set(x, .010, z); m.material.opacity = o; scene.add(m); return m; };
  poser('wooden_bucket_02', -1.75, 0, 1.25, .4, .92); contact(-1.75, 1.25, .5);
  eau = new THREE.Mesh(new THREE.CircleGeometry(.262, 40), new THREE.MeshStandardMaterial({ color: 0x24302c, roughness: .04, metalness: .05, envMapIntensity: .9 })); eau.rotation.x = -Math.PI / 2; eau.position.set(-1.75, .235, 1.25); eau.receiveShadow = true; scene.add(eau);
  seauG = new THREE.Group(); seauG.position.set(-1.02, 0, 2.55); scene.add(seauG); { const b = poser('wooden_bucket_01', 0, 0, 0, 2.1, .8); seauG.add(b); } avant.push(seauG, contact(-1.02, 2.55, .3));
  arrosoir = poser('watering_can_metal_01', 1.62, 0, .62, .9, 1.0); contact(1.62, .62, .28);
  poser('wine_barrel_01', -2.45, 0, -1.35, .3, .85); contact(-2.45, -1.35, .62);
  poser('wooden_crate_01', 2.35, 0, -.95, -.35, .85); contact(2.35, -.95, .55);
  { const b = creerBotte(R, .84, .38, .44); b.position.set(2.42, .19, 1.25); b.rotation.y = -.42; scene.add(b); contact(2.42, 1.25, .62); }
  pelle = poser('rusted_spade_01', -2.93, .015, .35, 1.2, 1, 0, .14);
  { const o = poser('wicker_basket_01', 0, 0, 0, -.35, 1.05), pp = creerPaille([{ x: 0, z: 0, w: .30, d: .22, y: .025, n: 150, h: .035, lo: .07, pente: .6 }]); panier = new THREE.Group(); panier.add(o, pp); panier.position.set(.98, 0, 2.45); scene.add(panier); } avant.push(panier, contact(.98, 2.45, .34));
  lanterne = poser('Lantern_01', .50, .98, COOP_Z + 1.015 + .12, .5, 1.0);
  const crochet = new THREE.Mesh(new THREE.TorusGeometry(.05, .006, 8, 20, 3.4), new THREE.MeshStandardMaterial({ color: 0x1d1a18, roughness: .5, metalness: .8 })); crochet.position.set(.50, 1.30, COOP_Z + 1.015 + .075); crochet.rotation.y = Math.PI / 2; scene.add(crochet); batisse.push(crochet, lanterne);
  pierres = new THREE.Group(); scene.add(pierres); { const gr = graine(8); for (let i = 0; i < 16; i++) { const a = gr() * 6.283, d = 1.2 + gr() * 1.9; pierres.add(poser('namaqualand_stones_01_c', Math.cos(a) * d * 1.1, -.01, 1.4 + Math.sin(a) * d * .75, gr() * 6, .35 + gr() * .75)); } }

  // touffes et pissenlits photographiés, en instances
  const semer = (n, k, choix, sMin, sMax) => { const src = obj[n]; const m0 = src.isMesh ? src : src.getObjectByProperty('isMesh', true); const g = m0.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(m0.quaternion)); const mat = m0.material.clone(); mat.side = THREE.DoubleSide; if (mat.map && n.startsWith('grass')) { mat.color.setRGB(2.3, 2.5, 1.35); } mat.alphaTest = .4; mat.transparent = false;
    const m = new THREE.InstancedMesh(g, mat, k), o = new THREE.Object3D(), gr = graine(n.length * 7 + k); let i = 0, e = 0; while (i < k && e++ < 4000) { const p = choix(gr); if (!p) continue; o.position.set(p[0], -.005, p[1]); o.rotation.y = gr() * 6.28; o.scale.setScalar(mel(sMin, sMax, gr())); o.updateMatrix(); m.setMatrixAt(i++, o.matrix); } m.count = i; m.castShadow = n.startsWith('grass'); m.receiveShadow = true; m.frustumCulled = false; scene.add(m); };
  const bordure = gr => { const c = gr() * 3 | 0; return c === 0 ? [-3.3 + (gr() - .5) * .35, mel(-3, 2.6, gr())] : c === 1 ? [3.3 + (gr() - .5) * .35, mel(-3, 2.6, gr())] : [mel(-3.3, 3.3, gr()), -3 + (gr() - .5) * .35]; };
  const pieds = gr => { const x = (gr() < .5 ? -1 : 1) * mel(.68, .8, gr()), z = COOP_Z + mel(-1.05, .95, gr()); return x > 0 && Math.abs(z - COOP_Z) < .6 && gr() < .6 ? null : [x, z]; };
  const pre = gr => { const x = mel(-3.1, 3.1, gr()), z = mel(-2.7, 4.2, gr()); return terre(x, z) < .12 && (Math.abs(x) > .9 || Math.abs(z - COOP_Z) > 1.3) ? [x, z] : null; };
  semer('grass_medium_01_tall_a_LOD0', 60, bordure, .7, 1.25); semer('grass_medium_01_tall_b_LOD0', 50, bordure, .7, 1.2); semer('grass_medium_01_tall_c_LOD0', 26, pieds, .5, .9); semer('grass_medium_01_small_b_LOD0', 46, pre, .7, 1.2); semer('grass_medium_01_mid_b_LOD0', 22, pre, .6, 1);
  semer('dandelion_01_a_LOD0', 5, pre, .8, 1.1); semer('dandelion_01_c_LOD0', 10, pre, .8, 1.2); semer('weed_plant_02_a_LOD0', 9, pre, .7, 1.1); semer('weed_plant_02_c_LOD0', 9, pieds, .8, 1.2);

  scene.add(creerPaille([
    { x: 0, z: 1.75, r: 1.5, y: .006, n: 330 }, { x: .1, z: 1.35, r: .6, y: .006, n: 170 }, 
    { x: .98, z: 2.45, r: .5, y: .006, n: 70 },
    { x: -2.45, z: -1.35, r: .22, y: .745, n: 110, h: .02, lo: .08 }, { x: 2.35, z: -.95, w: .5, d: .26, y: .285, n: 110, h: .018, lo: .08 }]));

  { const m = creerPaille([{ x: 0, z: COOP_Z, w: 1.1, d: 1.9, y: .30, n: 420, h: .03 }, { x: 0, z: .30, w: .34, d: .3, y: .30, n: 60, h: .02 }]); scene.add(m); batisse.push(m); }
  for (const b of [-.37, 0, .37]) { const m = creerPaille([{ x: .80, z: COOP_Z + b, w: .33, d: .31, y: .655, n: 260, h: .045, lo: .085, pente: .7 }]); nids.push(m); scene.add(m); }

  // lumières chaudes du soir
  lampe = new THREE.PointLight(0xff9a4a, 0, 5, 1.6); lampe.position.set(.52, 1.12, COOP_Z + 1.32); scene.add(lampe);
  scene.userData.dedans = new THREE.PointLight(0xffb468, 0, 2.6, 1.3); scene.userData.dedans.position.set(-.12, 1.52, COOP_Z); scene.add(scene.userData.dedans);
  torche = new THREE.SpotLight(0xfff0cf, 0, 14, .115, .55, 1.0); torche.visible = false; scene.add(torche, torche.target);
  const halo = document.createElement('canvas'); halo.width = halo.height = 64; { const x = halo.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,240,205,1)'); g.addColorStop(.18, 'rgba(255,190,100,.75)'); g.addColorStop(1, 'rgba(255,140,50,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); } const ht = new THREE.CanvasTexture(halo);
  flamme = new THREE.Sprite(new THREE.SpriteMaterial({ map: ht, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); flamme.position.set(.50, 1.09, COOP_Z + 1.015 + .12); flamme.scale.setScalar(.5); scene.add(flamme);
  { const n = 46, p = new Float32Array(n * 3), gr = graine(5); for (let i = 0; i < n; i++) p.set([mel(-4, 4, gr()), mel(.25, 1.9, gr()), mel(-3.5, 3, gr())], i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); lucioles = new THREE.Points(g, new THREE.PointsMaterial({ map: ht, size: .07, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xd8ff7a, opacity: 0 })); lucioles.userData.p0 = p.slice(); scene.add(lucioles); }

  // grains de maïs
  const gg = new THREE.SphereGeometry(1, 6, 4); gg.scale(.0085, .0055, .0065); grainsM = new THREE.InstancedMesh(gg, new THREE.MeshStandardMaterial({ roughness: .45 }), 520); grainsM.castShadow = true; grainsM.receiveShadow = true; grainsM.frustumCulled = false; const cc = new THREE.Color(); for (let i = 0; i < 520; i++) { cc.setHSL(.095 + Math.random() * .03, .85, .38 + Math.random() * .16); grainsM.setColorAt(i, cc); grainsM.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); } scene.add(grainsM);
  const seau = new THREE.InstancedMesh(gg, grainsM.material, 420), so = new THREE.Object3D(); for (let i = 0; i < 420; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * .118; so.position.set(Math.cos(a) * r, .215 + (1 - r / .118) * .03 + Math.random() * .006, Math.sin(a) * r); so.rotation.set(Math.random() * 3, Math.random() * 6, 0); so.updateMatrix(); seau.setMatrixAt(i, so.matrix); seau.setColorAt(i, cc.setHSL(.095 + Math.random() * .03, .85, .38 + Math.random() * .16)); } seau.receiveShadow = true; seau.frustumCulled = false; seauG.add(seau);
  const fond = new THREE.Mesh(new THREE.CircleGeometry(.12, 24), new THREE.MeshStandardMaterial({ color: 0xb07a20, roughness: .9 })); fond.rotation.x = -Math.PI / 2; fond.position.set(0, .213, 0); seauG.add(fond);

  // plumes de fête
  { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(32, 124); x.bezierCurveTo(4, 92, 8, 26, 34, 4); x.bezierCurveTo(60, 30, 58, 92, 32, 124); x.fill(); x.globalCompositeOperation = 'destination-out'; x.lineWidth = 1.2; x.strokeStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i < 26; i++) { const y = 116 - i * 4; x.beginPath(); x.moveTo(32, y); x.lineTo(4, y - 16); x.moveTo(32, y); x.lineTo(60, y - 16); x.stroke(); } x.globalCompositeOperation = 'source-over'; x.strokeStyle = 'rgba(150,130,110,.9)'; x.lineWidth = 2; x.beginPath(); x.moveTo(32, 128); x.lineTo(33, 14); x.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const g = new THREE.PlaneGeometry(.055, .11, 1, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getY(i) ** 2 * 5); plumesM = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ map: t, alphaTest: .3, side: THREE.DoubleSide, roughness: .8 }), 90); const co = [[.75, .32, .12], [1, .95, .88], [.95, .66, .3], [.35, .30, .32], [1, .86, .62]]; for (let i = 0; i < 90; i++) { plumesM.setColorAt(i, cc.setRGB(...co[i % 5])); plumesM.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); } plumesM.userData.l = []; plumesM.visible = false; plumesM.frustumCulled = false; scene.add(plumesM); }

  // poules
  R.poule.scene.traverse(o => { if (o.isMesh) o.geometry.computeBoundingSphere(); });
  const tx = [0, 1, 2, 3, 4].map(i => R['p' + i]);
  for (let i = 0; i < 5; i++) { const p = new Poule(R.poule, i, tx, R.pN), a = i / 5 * 6.28 + .5; p.pos.set(Math.cos(a) * 1.25 + .05, 0, 1.75 + Math.sin(a) * .75); scene.add(p.g); poules.push(p); }
  monde = {
    poules, obstacles: [[-1.75, 1.25, .30], [-1.02, 2.55, .16], [1.62, .62, .18], [-2.45, -1.35, .34], [2.35, -.95, .38], [2.42, 1.25, .42], [.98, 2.45, .22], [0, 1.0, .32], [0, .65, .3]],
    hauteur: (x, z, r) => !r ? 0 : z > RAMPE.bas ? 0 : z < RAMPE.haut ? RAMPE.y : mel(.012, RAMPE.y, (RAMPE.bas - z) / (RAMPE.bas - RAMPE.haut)),
    pente: z => z > RAMPE.bas - .02 || z < RAMPE.haut + .08 ? 0 : .27
  };
  coq = new Poule(R.coq, 5, [...tx, R.p5], null); scene.add(coq.g);
  batisse.push(porte, couvercle, flamme, ...nids, f.getObjectByName('coop'), f.getObjectByName('vitres'));
  lieux = creerLieux({ scene, R, ciel, obj, arbres, cam, paquet, petit: innerWidth < 700, commun: new Set([ciel.boule, soleil, soleil.target, arbres, plumesM]) });
  TA = creerTaches({ lieux, prenom: () => memo.prenom || '', R, ui, avant, pierres, seauG, coop: batisse, torche, cam, rayon, auSol, voile, renard: R.renard, chariot: R.chariot, ferme: f, lanterne, portrait: () => cam.aspect < .8, rafale, calme: () => { U.vent.value = calme ? 0 : 1; }, scene, J, rig, jour, vers, poules, coq, monde, avancer, particule, plusTard, bulle, parler, ecran, COEUR, ECLAT, obj, poser, eau, arrosoir, pelle, planche, nids, panier, porte, couvercle, RAMPE, matTerre: new THREE.MeshStandardMaterial({ map: R.terre, normalMap: R.terreN, color: 0xb59a86, roughness: 1 }) });
}

// ================= lumière selon l'heure =================
const _c = new THREE.Color();
function heure(T) {
  const av = T < 0, i = av ? 0 : Math.min(2, Math.floor(T)), k = av ? T + 1 : T - i, a = av ? AUBE : CLES[i], b = av ? CLES[0] : CLES[i + 1], m = (p) => a[p].map((v, j) => mel(v, b[p][j], k));
  const d = new THREE.Vector3(...m('d')).normalize(); soleil.position.copy(d).multiplyScalar(13).add(soleil.target.position); soleil.color.setRGB(...m('c')); soleil.intensity = mel(a.f, b.f, k);
  ciel.uni.poids.value.set(...m('p')); ciel.uni.teinte.value.setRGB(...m('t')); scene.environmentIntensity = mel(a.a, b.a, k); rendu.toneMappingExposure = mel(a.e, b.e, k);
  if (Math.abs(T - jour.fait) > .03) { scene.environment = ciel.ambiance(); jour.fait = T; }
  const nuit = av ? borne(-T * 1.2 - .15, 0, 1) : borne((T - 1.55) / .9, 0, 1); jour.nuit = nuit; lampe.userData.i = nuit * 5.5; scene.userData.dedans.intensity = nuit * 3.6;
  const l = av ? mel(.17, 1, k) : [1, 1, .42, .11][i] * (1 - k) + [1, 1, .42, .11][i + 1] * k; _c.setRGB(...m('t')).multiplyScalar(l); if (T > 1) _c.lerp(new THREE.Color(l * .8, l * .9, l * 1.5), borne(T - 2, 0, 1)); for (const x of arbres.userData.mats) x.color.copy(_c).multiplyScalar(x.userData.v);
  lucioles.material.opacity = borne((T - 2.2) / .5, 0, 1) * .9;
}

// ================= caméra =================
function cadre() {
  const w = innerWidth, h = innerHeight; rendu.setSize(w, h, false); cam.aspect = w / h;
  rig.large = borne(1.28 / cam.aspect, 1, 1.6); cam.fov = cam.aspect < .8 ? 44 : 36; cam.updateProjectionMatrix();
}
// l : demi-largeur (en mètres) qui doit toujours tenir à l'écran, même sur un téléphone debout
function vers(o, base = true) { rig.but.l = 0; Object.assign(rig.but, o); if (o.d) rig.d0 = o.d; if (base) rig.base = rig.but.az; }
function bougerCam(dt) {
  const k = calme ? 1 : 1 - Math.exp(-dt * (rig.doux || 2.2)); for (const p of ['az', 'el', 'd', 'x', 'y', 'z', 'l']) rig[p] += (rig.but[p] - rig[p]) * k;
  const d = Math.max(rig.d * (rig.proche ? Math.sqrt(rig.large) : rig.large), rig.l / (Math.tan(cam.fov * Math.PI / 360) * cam.aspect)), el = rig.el + (cam.aspect < .8 && !rig.proche ? .15 : 0), c = Math.cos(el);
  cam.position.set(rig.x + Math.sin(rig.az) * c * d, rig.y + Math.sin(el) * d, rig.z + Math.cos(rig.az) * c * d); cam.lookAt(rig.x, rig.y, rig.z);
  for (const a of arbres.children) if (a.userData.arbre) a.rotation.y = Math.atan2(cam.position.x - a.position.x, cam.position.z - a.position.z);
}

// ================= petits effets =================
const vols = [], jets = []; let gi = 0;
function particule(html, p3, cls = '') { const s = ecran(p3), e = document.createElement('div'); e.className = 'fx ' + cls; e.innerHTML = html; e.style.left = s.x + 'px'; e.style.top = s.y + 'px'; $('#fx').append(e); setTimeout(() => e.remove(), 1500); }
const COEUR = '<svg viewBox="0 0 32 30"><path d="M16 29C5 20 1 14 1 8.500a7.500 7.500 0 0 1 15-1.500 7.500 7.500 0 0 1 15 1.500C31 14 27 20 16 29z" fill="#e2293f"/><path d="M6 9a4 4 0 0 1 4-4" stroke="#fff" stroke-width="2.200" fill="none" stroke-linecap="round" opacity=".8"/></svg>';
const ECLAT = '<svg viewBox="0 0 40 40"><path d="M20 0l4 16 16 4-16 4-4 16-4-16-16-4 16-4z" fill="#ffd75a"/></svg>';
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
function ecran(p) { _v.copy(p).project(cam); return { x: (_v.x + 1) / 2 * innerWidth, y: (1 - _v.y) / 2 * innerHeight, z: _v.z }; }
function fete() { const q = borne(rig.but.d / 5, .4, 1), h = rig.but.y; plumesM.visible = true; plumesM.userData.fin = 0; plumesM.userData.l = Array.from({ length: 90 }, () => ({ x: rig.but.x + (Math.random() - .5) * 4.4 * q, y: h + (1.7 + Math.random() * 2.2) * q, z: rig.but.z + (Math.random() - .35) * 2.6 * q, a: Math.random() * 6, b: Math.random() * 6, v: .5 + Math.random() * .35, w: 1 + Math.random() * 2 })); }
function rafale(s) { U.vent.value = calme ? 0 : 6; fete(); plumesM.userData.l.forEach(p => { p.vx = 1.6 + Math.random() * 1.6; p.x -= 3.5; p.v *= .7; }); setTimeout(() => { U.vent.value = calme ? 0 : 1; }, s * 1000); }
// ================= pointer dans la scène =================
const _r = new THREE.Raycaster(), _p = new THREE.Vector2(), _sol = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function rayon(x, y) { _r.setFromCamera(_p.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam); return _r.ray.direction; }
function auSol(x, y, h = 0) { rayon(x, y); _sol.constant = -h; return _r.ray.intersectPlane(_sol, new THREE.Vector3()) || new THREE.Vector3(0, h, 0); }
function voile(f, s = .4) { $('#voile').classList.add('la'); const j = J.jeton; setTimeout(() => { if (J.jeton === j) f(); $('#voile').classList.remove('la'); }, s * 1000); }
// ================= boutons des défis =================
const ui = {
  choix(l, cb) { const e = $('#choix'); e.innerHTML = l.map((o, i) => `<button data-i="${i}" aria-label="${o.nom}">${o.html || `<img src="${o.img}" alt="" draggable="false">`}</button>`).join(''); e.hidden = false; document.body.classList.add('avecchoix'); e.onclick = v => { const b = v.target.closest('button'); if (b && J.pret) cb(+b.dataset.i); }; },
  gigue(i) { const b = $('#choix').children[i]; if (b) { b.classList.remove('gigue'); void b.offsetWidth; b.classList.add('gigue'); } },
  fiche(h) { const e = $('#fiche'); e.innerHTML = h || ''; e.hidden = !h; },
  levier(s, cb) { const e = $('#levier'); e.hidden = !s; if (s) { e.className = s; e.setAttribute('aria-label', { haut: 'Lever les fourches', bas: 'Baisser les fourches', ok: 'J\'ai fini', son: 'Réécouter' }[s]); e.onclick = () => { if (J.pret) cb(); }; } },
  gigueLevier() { const b = $('#levier'); b.classList.remove('gigue'); void b.offsetWidth; b.classList.add('gigue'); },
  vider() { $('#choix').hidden = $('#fiche').hidden = $('#levier').hidden = true; document.body.classList.remove('avecchoix'); }
};
const _o = new THREE.Object3D();
function effets(dt, t) {
  for (let i = vols.length - 1; i >= 0; i--) { const v = vols[i]; v.k += dt / v.dur; const k = Math.min(1, v.k), e = k * k * (3 - 2 * k); v.o.position.lerpVectors(v.a, v.b, e); v.o.position.y += Math.sin(k * Math.PI) * v.h; v.o.rotation.x += dt * 5; if (k >= 1) { vols.splice(i, 1); v.o.rotation.set(1.3 + Math.random() * .5, Math.random() * 6, 0); v.fin && v.fin(); } }
  if (jets.length) { for (let i = jets.length - 1; i >= 0; i--) { const g = jets[i]; if (g.pose) { if (t > g.fin) { _o.scale.setScalar(0); _o.updateMatrix(); grainsM.setMatrixAt(g.i, _o.matrix); jets.splice(i, 1); grainsM.instanceMatrix.needsUpdate = true; } continue; } g.vy -= 7 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; if (g.y < .010) { g.y = .010; if (g.vy < -1 && !g.r) { g.vy *= -.22; g.vx *= .4; g.vz *= .4; g.r = 1; } else g.pose = true; } _o.position.set(g.x, g.y, g.z); _o.rotation.set(g.y * 20 + g.i, g.i, 0); _o.scale.setScalar(1.15); _o.updateMatrix(); grainsM.setMatrixAt(g.i, _o.matrix); grainsM.instanceMatrix.needsUpdate = true; } }
  if (plumesM.visible) { let vie = 0; plumesM.userData.l.forEach((p, i) => { if (p.y > .012) { vie++; p.y -= p.v * dt; p.x += (Math.sin(t * p.w + p.a) * .35 + (p.vx || 0)) * dt; p.a += dt * .4; } _o.position.set(p.x, Math.max(.012, p.y), p.z); if (p.y > .012) _o.rotation.set(Math.sin(t * p.w + p.b) * .9 + 1.2, p.a, Math.cos(t * p.w) * .7); else _o.rotation.set(Math.PI / 2, 0, p.a); _o.scale.setScalar(1); _o.updateMatrix(); plumesM.setMatrixAt(i, _o.matrix); }); plumesM.instanceMatrix.needsUpdate = true; if (!vie) { plumesM.userData.fin = (plumesM.userData.fin || 0) + dt; if (plumesM.userData.fin > 9) { plumesM.visible = false; plumesM.userData.fin = 0; } } }
  // porte, couvercle
  const pu = porte.userData; pu.o += borne(pu.but - pu.o, -dt * 1.1, dt * 1.1); porte.position.y = pu.y0 + pu.o * .53;
  const cu = couvercle.userData; cu.o += (cu.but - cu.o) * Math.min(1, dt * 5); cu.gigue = Math.max(0, cu.gigue - dt); couvercle.rotation.z = cu.a0 + cu.o * (1.46 - cu.a0) + (cu.gigue > 0 ? Math.abs(Math.sin(cu.gigue * 16)) * .10 : 0);
  const vac = 1 + .10 * Math.sin(t * 11) + .07 * Math.sin(t * 17.3); lampe.intensity = (lampe.userData.i || 0) * vac * (jour.lampe ?? 1); flamme.material.opacity = (jour.nuit || 0) * .95; flamme.scale.setScalar(.42 + .05 * vac);
  if (lucioles.material.opacity > .01) { const p = lucioles.geometry.attributes.position, q = lucioles.userData.p0; for (let i = 0; i < p.count; i++) p.setXYZ(i, q[i * 3] + Math.sin(t * .35 + i * 2.1) * .5, q[i * 3 + 1] + Math.sin(t * .6 + i) * .18, q[i * 3 + 2] + Math.cos(t * .3 + i * 1.3) * .5); p.needsUpdate = true; lucioles.material.size = .055 + .02 * Math.sin(t * 2.3); }
}

// ================= le jeu =================
const NB = ['zéro', 'Un!', 'Deux!', 'Trois!', 'Quatre!', 'Cinq!', 'Six!'];
const J = { phase: -1, n: 0, oeufs: [], attente: 0, indice: 0, pret: false, fini: false };
const LIEUX = [ // cachettes hors du nichoir
  { p: [-1.32, .034, 1.72], dit: 'Regarde près de la cuve d\'eau.' }, { p: [2.36, .422, 1.27], dit: 'Regarde sur la botte de foin.' }, { p: [1.30, .034, .92], dit: 'Regarde près de l\'arrosoir.' },
  { p: [-.42, .036, 2.95], dit: 'Regarde dans l\'herbe, en avant.' }, { p: [.36, .034, 1.20], dit: 'Regarde à côté de la rampe.' }, { p: [2.28, .322, -.92], dit: 'Regarde sur le coffre en bois.' }, { p: [-.70, .034, 2.42], dit: 'Regarde à côté du seau de grains.' }];
const TONS = [0xc98a5e, 0xe8c9a4, 0xb9744c, 0xf2e6d2, 0xd9a47c, 0xb8cdbb];

let cache = 0; function bulle(txt, s = 7) { $('#mot').textContent = txt; $('#bulle').classList.add('la'); clearTimeout(cache); cache = setTimeout(() => $('#bulle').classList.remove('la'), s * 1000); }
function parler(txt, dire = txt) { J.texte = txt; J.consigne = dire; bulle(txt); Son.voix(dire); }
const IC = {
  oeufs: '<svg viewBox="0 0 40 50"><path d="M20 2c10 0 17 16 17 27a17 19 0 0 1-34 0C3 18 10 2 20 2z"/></svg>', faim: '<svg viewBox="0 0 48 48"><path d="M14 14c0-4 3-6 5-4 0-4 5-5 6-1 3-3 7 0 5 4 5 3 6 8 6 13l5 3-5 3c0 9-6 14-15 14S6 41 6 32c0-8 3-14 8-18z"/><circle cx="28" cy="22" r="2.600" class="o"/></svg>',
  dodo: '<svg viewBox="0 0 48 48"><path d="M31 4a21 21 0 1 0 13 27A17 17 0 0 1 31 4z"/></svg>', soleil: '<svg viewBox="0 0 48 48"><path d="M24 2l5 8 9-3 0 10 8 5-6 8 3 9-10 1-4 8-8-5-9 4-2-10-9-3 4-9-5-8 9-4 2-9 9 3z"/></svg>',
  goutte: '<svg viewBox="0 0 40 50"><path d="M20 2c7 11 16 20 16 30a16 16 0 0 1-32 0C4 22 13 13 20 2z"/></svg>', crotte: '<svg viewBox="0 0 48 48"><path d="M24 3c6 3 8 8 5 12 7 0 9 7 5 11 9 0 11 8 8 13-2 5-9 6-18 6S8 44 6 39c-3-5-1-12 7-13-4-5-1-11 6-11-1-5 1-9 5-12z"/></svg>',
  nid: '<svg viewBox="0 0 52 44"><path d="M3 20c7-5 14-3 23-3s16-2 23 3c1 12-9 21-23 21S2 32 3 20z"/><path d="M12 17c1-7 6-12 10-12s7 4 8 11M27 11c2-4 5-6 8-5 4 1 6 6 6 11"/></svg>', bulle: '<svg viewBox="0 0 48 48"><path d="M24 4a20 20 0 1 1 0 40 20 20 0 0 1 0-40z"/><path class="o" d="M14 20c1-4 4-7 8-8"/></svg>',
  fleur: '<svg viewBox="0 0 48 48"><path d="M24 16c-6-14 14-14 6 1 10-10 18 6 3 9 14 4 4 19-6 8 4 14-15 13-9-1-9 10-20-4-6-9C-2 20 8 5 18 17z"/><circle cx="25" cy="25" r="5" class="o"/></svg>', ver: '<svg viewBox="0 0 52 40"><path d="M4 32c0-10 9-10 12-4s8 6 10-1 4-19 13-20c6 0 10 6 8 11-3 5-9 2-11 6-3 8-4 13-12 13-8 1-8-7-13-7-2 0-2 5-4 5s-3-1-3-3z"/><circle cx="41" cy="13" r="1.800" class="o"/></svg>',
  astre: '<svg viewBox="0 0 40 40"><path d="M20 2l5.600 11.800 12.900 1.700-9.500 8.900 2.400 12.800L20 31l-11.400 6.200L11 24.400 1.500 15.500l12.900-1.700z"/></svg>',
  clou: '<svg viewBox="0 0 48 48"><path d="M10 4h28v8h-10v24l-4 9-4-9V12H10z"/></svg>', poussin: '<svg viewBox="0 0 48 48"><path d="M22 7c9 0 14 6 14 13l8 3-8 4c4 9-3 17-14 17S5 37 6 27c0-3 2-5 3-7C8 12 14 7 22 7z"/><circle cx="27" cy="19" r="2.600" class="o"/></svg>'
};
function jetons(type, n) { $('#jetons').className = type; $('#jetons').innerHTML = Array.from({ length: n }, () => `<span>${IC[type]}</span>`).join(''); }
function gagner(n) { const s = $('#jetons').children[n - 1]; if (s) s.classList.add('ok'); }
const plusTard = (s, f) => { const p = J.jeton = J.jeton || {}; setTimeout(() => { if (J.jeton === p) f(); }, s * 1000); };

const NUM = { oeufs: 0, grains: 1, dodo: 2 };
const CARTES = [['coq'], ['oeufs', 'Trouve les œufs'], ['eau'], ['grains', 'Nourris les poules'], ['crottes'], ['paille'], ['bain'], ['fleurs'], ['vers'], ['cloture'], ['tri'], ['poussins'], ['dodo', 'Au dodo!']];
const CORVEES = CARTES.map(c => c[0]).filter(c => c !== 'coq' && !(c in NUM));
let memo = { sac: [], faites: [] }; try { memo = Object.assign(memo, JSON.parse(localStorage.getItem('poulailler') || '{}')); } catch (e) { }
const garder = () => { try { localStorage.setItem('poulailler', JSON.stringify(memo)); } catch (e) { } };
const place = (p, i) => { const a = i / 5 * 6.28 + .5; p.reveiller(Math.cos(a) * 1.25, 1.75 + Math.sin(a) * .75); };

function phase(id) {
  TA.ranger(J.tache); J.tache = null; J.id = id; J.phase = id in NUM ? NUM[id] : 9; J.n = 0; J.attente = 0; J.indice = 0; J.dit = 0; J.jeton = {}; J.pret = true; J.fini = false; J.porte = false; J.zoom = 0; J.vise = null; J.rampe = null;
  $('#fin').hidden = true; document.body.classList.remove('fini'); rig.proche = false; rig.doux = 1.6; rig.marge = 1; couvercle.userData.but = 0; porte.userData.but = 1; vols.length = 0; for (const j of jets) j.fin = 0; plumesM.visible = false;
  for (const o of J.oeufs) if (id === 'oeufs' || !o.pris) scene.remove(o.m); J.oeufs = id === 'oeufs' ? [] : J.oeufs.filter(o => o.pris);
  poules.forEach((p, i) => { p.caresse && (p.saut = 0); if (p.dort || p.libreDeMur || p.fixe) { p.fixe = false; place(p, i); } else { p.etat = 'libre'; p.but = null; p.fin = p.pfin = null; p.chemin = []; p.arret = 0; } }); TA.placerCoq(); Son.nuit(false);
  const T = TA.T[id], h = T ? T.lieu ? ENDROITS[T.lieu].h : T.h : NUM[id]; T && T.lieu ? lieux.entrer(T.lieu) : lieux.sortir(); if (h < 0 || h > 2 || jour.T > 1.4 || jour.T < -.2) { jour.T = h === 2 ? 1 : h; heure(jour.T); } jour.but = h; jour.vit = h === 2 ? .42 : .5;
  if (T) { J.tache = T; jetons(T.ic, T.n); T.debut(); parler(T.dit); }
  else if (id === 'oeufs') {
    vers({ az: .55, el: .155, d: 5.8, x: .12, y: .80, z: .62 });
    const baies = [-.37, 0, .37].sort(() => Math.random() - .5).slice(0, 2), l = LIEUX.slice().sort(() => Math.random() - .5).slice(0, 4), tons = TONS.slice().sort(() => Math.random() - .5);
    baies.forEach(b => J.oeufs.push({ p: [.79, .712, COOP_Z + b], nid: true, dit: 'Ouvre le toit du nichoir!' })); l.forEach(x => J.oeufs.push({ ...x }));
    J.oeufs.forEach((o, i) => { o.m = creerOeuf(tons[i]); o.m.position.set(...o.p); o.m.rotation.set(1.25, Math.random() * 6, 0); scene.add(o.m); });
    jetons('oeufs', 6); parler('Trouve les 6 œufs cachés!', 'Trouve les six œufs cachés!');
  } else if (id === 'grains') {
    vers({ az: .12, el: .30, d: 5.3, x: 0, y: .16, z: 1.05 }); rig.marge = .9; poules.forEach(p => { p.repas = 0; });
    jetons('faim', 5); parler('Les poules ont faim! Touche le sol pour lancer des grains.');
  } else {
    vers({ az: -.52, el: .15, d: 5.7, x: -.05, y: .84, z: .55 }); rig.marge = .8; J.file = 0; Son.nuit(true);
    jetons('dodo', 5); parler('C\'est le soir. Touche une poule pour l\'envoyer au dodo.');
  }
  memoriser();
}
function memoriser() { }
// passage d'une scène à l'autre : fondu crème, puis la caméra finit de se placer
async function aller(id) {
  $('#voile').classList.add('la'); J.pret = false; const jt = J.jeton = {}, l = TA.T[id] && TA.T[id].lieu, pause = new Promise(r => setTimeout(r, 380));
  if (l && !lieux.L[l]) {
    const e = $('#route'); e.querySelector('span').textContent = ENDROITS[l].dit; e.hidden = false; Son.voix(ENDROITS[l].dit);
    try { await pause; await new Promise(r => setTimeout(r, 60)); await lieux.preparer(l); } catch (x) { console.error(x); e.querySelector('span').textContent = 'Il faut Internet pour y aller la première fois.'; setTimeout(() => { e.hidden = true; $('#voile').classList.remove('la'); if (J.jeton === jt) tableau(); }, 2600); return; }
    e.hidden = true;
  } else await pause;
  if (J.jeton !== jt) return; phase(id); Object.assign(rig, rig.but); rig.d *= 1.14; rig.az += .10; $('#voile').classList.remove('la');
}
function avancer() { J.n++; gagner(J.n); J.attente = 0; if (J.tache && J.n === J.tache.n) terminer(); }
function terminer() { J.pret = false; const T = J.tache, f = () => { Son.bravo(); fete(); parler(T.bravo); poules.forEach(p => { if (p.etat === 'libre') p.caresse(); }); plusTard(4.4, suite); }; plusTard(.8, () => T.conclure ? T.conclure(f) : f()); }
function suite() { if (!memo.faites.includes(J.id)) { memo.faites.push(J.id); garder(); } if (J.mode === 'jour' && J.liste.length) aller(J.liste.shift()); else tableau(); }
// une journée : le coq, les œufs, trois corvées pigées (jamais deux fois la même avant de les avoir toutes vues), les grains, le dodo
function journee() { const pige = () => { if (!memo.sac.length) memo.sac = CORVEES.slice().sort(() => Math.random() - .5); return memo.sac.pop(); }; J.mode = 'jour'; J.liste = ['coq', 'oeufs', pige(), pige(), 'grains', pige(), 'dodo']; garder(); return J.liste.shift(); }
function tableau() {
  TA.ranger(J.tache); J.tache = null; J.mode = 'libre'; J.liste = []; J.pret = false; J.jeton = {}; J.zoom = 0; Son.nuit(false); $('#fin').hidden = true; document.body.classList.remove('fini'); clearTimeout(cache); $('#bulle').classList.remove('la');
  const carte = (id, nom) => `<button data-id="${id}" class="${memo.faites.includes(id) ? 'faite' : ''}"><img src="a/t_${id}.jpg" alt="" draggable="false" loading="lazy"><span>${nom || TA.T[id].nom}</span><svg class="etoile" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 2l5.600 11.800 12.900 1.700-9.500 8.900 2.400 12.800L20 31l-11.400 6.200L11 24.400 1.500 15.500l12.900-1.700z"/></svg></button>`;
  $('#cartes').innerHTML = CARTES.map(([id, nom]) => carte(id, nom)).join(''); $('#cartesd').innerHTML = TA.defis.map(id => carte(id)).join('');
  $('#cartesa').innerHTML = Object.entries(ENDROITS).map(([l, e]) => `<h3>${e.nom} <small>${e.sous}</small></h3><div class="cartes">${TA.apprendre.filter(id => TA.T[id].lieu === l).map(id => carte(id)).join('')}</div>`).join('') + `<button id="bprenom"><svg viewBox="0 0 30 30" aria-hidden="true"><path d="M4 26l2-7L20 5l5 5L11 24z" fill="#ffc83d" stroke="#3b2212" stroke-width="2.400" stroke-linejoin="round"/></svg>${memo.prenom ? 'Prénom : ' + memo.prenom : 'Écrire le prénom de l\'enfant'}</button>`; $('#bprenom').onclick = demanderPrenom;
  onglet(TA.defis.includes(J.id) ? 'd' : TA.apprendre.includes(J.id) ? 'a' : 't'); $('#tableau').hidden = false; document.body.classList.add('choix'); Son.voix('Qu\'est-ce qu\'on fait?');
}
function onglet(o) { $('#cartes').hidden = o !== 't'; $('#cartesd').hidden = o !== 'd'; $('#cartesa').hidden = o !== 'a'; for (const b of $('#onglets').children) b.setAttribute('aria-pressed', b.dataset.o === o); $('#tableau').scrollTop = 0; }
// le prénom sert à « Écris dans le sable » ; il reste dans l'appareil
function demanderPrenom() { const d = $('#prenom'); $('#champ').value = memo.prenom || ''; d.hidden = false; $('#champ').focus(); }
function fermerTableau() { $('#tableau').hidden = true; document.body.classList.remove('choix'); }

function oeufTrouve(o) {
  if (o.pris) return; o.pris = true; J.n++; if (!J.zoom && Math.abs(rig.but.x - .12) > .1) retour(); J.attente = 0; J.indice = 0; const n = J.n; Son.pop(n); particule(ECLAT, o.m.position, 'eclat');
  const a = (n - 1) * 1.05, dest = new THREE.Vector3(.98 + Math.cos(a) * .085, .072 + (n > 5 ? .035 : 0), 2.45 + Math.sin(a) * .055); if (n === 6) dest.set(.98, .10, 2.45);
  vols.push({ o: o.m, a: o.m.position.clone(), b: dest, k: 0, dur: .95, h: .75, fin: () => { Son.toc(); gagner(n); } });
  Son.voix(NB[n]); bulle(NB[n], 1.6); if (J.zoom && !J.oeufs.some(o => o.nid && !o.pris)) J.zoom = 1.2;
  if (n === 6) { J.pret = false; plusTard(1.6, () => { Son.bravo(); fete(); parler('Bravo! Tu as trouvé tous les œufs!'); poules.forEach(p => p.caresse()); plusTard(4.2, suite); }); }
}
function retour() { J.zoom = 0; if (J.phase !== 0) return; rig.proche = false; rig.doux = 2; rig.marge = 1; vers({ az: .55, el: .155, d: 5.8, x: .12, y: .80, z: .62 }); }
function lancer(x, z) {
  const d = Math.hypot(x / 2.2, (z - 1.8) / 1.35); if (d > 1) { x /= d; z = 1.8 + (z - 1.8) / d; } if (Math.abs(x) < .5 && z < 1.35) z = 1.5;
  Son.grains(); J.attente = 0; const t = U.temps.value, T = .62;
  for (let i = 0; i < 40; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * .26, sx = -1.02, sy = .35, sz = 2.5, k = T * (.85 + Math.random() * .3); jets.push({ i: gi, x: sx, y: sy, z: sz, vx: (x + Math.cos(a) * r - sx) / k, vz: (z + Math.sin(a) * r - sz) / k, vy: (0 - sy + 3.5 * k * k) / k, fin: t + 6 + Math.random() * 5 }); gi = (gi + 1) % 520; }
  const dispo = poules.filter(p => p.etat === 'libre').sort((a, b) => (a.repas - b.repas) || (a.pos.distanceToSquared(_w.set(x, 0, z)) - b.pos.distanceToSquared(_w))).slice(0, 3);
  dispo.forEach((p, i) => {
    p.etat = 'court'; const a = Math.atan2(p.pos.x - x, p.pos.z - z) + (i - 1) * .35; setTimeout(() => p.i % 2 ? Son.cot() : 0, 200 * i);
    p.aller(x + Math.sin(a) * .33, z + Math.cos(a) * .33, .85, () => {
      p.etat = 'mange'; p.cap = Math.atan2(x - p.pos.x, z - p.pos.z); p.picorer(); const it = setInterval(() => p.etat === 'mange' && p.picorer(), 900);
      setTimeout(() => { clearInterval(it); if (p.etat !== 'mange') return; p.etat = 'libre'; p.t = 1; p.jouer('Idle', .3); if (J.phase === 1 && !p.repas) { p.repas = 1; J.n++; gagner(J.n); p.tete(_w); _w.y += .15; particule(COEUR, _w, 'coeur'); Son.cot(1.15); if (J.n === 5) { J.pret = false; plusTard(1, () => { Son.bravo(); fete(); parler('Miam! Les poules ont bien mangé.'); plusTard(4.2, suite); }); } } }, 2800);
    });
    p.arret = .10;
  });
}
function auDodo(p) {
  if (p.etat === 'dodo') return; p.etat = 'dodo'; J.attente = 0; Son.cot(); p.caresse(); p.tete(_w); _w.y += .12; particule(COEUR, _w, 'coeur');
  Son.voix(`Bonne nuit, ${p.nom}!`); bulle(`Bonne nuit, ${p.nom}!`, 2.6); const k = J.file = (J.file || 0) + 1, cote = k % 2 ? -1 : 1; p.limite = 7; p.arret = .12;
  p.aller(cote * (.40 + .34 * ((k - 1) >> 1)), RAMPE.bas + .22 + .10 * k, .6, () => { p.etat = 'file'; p.rang = k; p.jouer('Idle', .3); });
}
function monter(p) {
  J.rampe = p; p.etat = 'monte'; const z = RAMPE.bas;
  p.parcours([[0, z + .12], [0, RAMPE.haut], [0, RAMPE.haut - .45]], .42, () => {
    J.rampe = null; p.percher(.12, .930, COOP_Z + [.47, -.62, .20, -.33, .74][p.i]); J.n++; gagner(J.n); jour.but = 2 + J.n / 5; Son.toc();
    if (J.n === 5) plusTard(1.2, () => { J.porte = true; J.attente = 3; parler('Toutes les poules sont rentrées. Ferme la petite porte!'); });
  });
}
function fermer() {
  if (!J.porte) return; J.porte = false; J.pret = false; porte.userData.but = 0; Son.porte(); particule(ECLAT, _w.set(0, .55, RAMPE.haut + .1), 'eclat');
  plusTard(1.5, () => { rig.proche = true; rig.doux = 1.3; rig.marge = .2; vers({ az: -Math.PI / 2 + .05, el: .10, d: 1.42, x: .10, y: 1.12, z: COOP_Z + .47 }); plusTard(4.6, () => { rig.doux = .55; vers({ az: -Math.PI / 2 - .06, z: COOP_Z - .47 }); }); Son.berceuse(); parler('Chut… Bonne nuit, les poules!', 'Chut. Bonne nuit, les poules. Fais de beaux rêves.'); plusTard(9, () => { document.body.classList.add('fini'); $('#fin').hidden = false; $('#bulle').classList.remove('la'); J.fini = true; if (!memo.faites.includes('dodo')) { memo.faites.push('dodo'); garder(); } }); });
}
function rejouer() { if (J.mode === 'jour') aller(journee()); else tableau(); }

function indices(dt) {
  if (J.zoom && (J.zoom -= dt) <= 0) retour(); if (!J.pret || J.phase < 0) return; J.attente += dt; const a = J.attente;
  if (J.tache) { if (a > 7 && a - J.indice > 1.7 && a >= J.indice) { J.indice = a; const p = J.tache.aide && J.tache.aide(); if (p) { const e = ecran(p); if (e.x < innerWidth * .07 || e.x > innerWidth * .93) { rig.doux = 1.6; rig.but.x = mel(rig.but.x, p.x, .8); rig.but.z = mel(rig.but.z, p.z, .8); J.indice = a - .6; } else particule(ECLAT, p, 'eclat'); } } if (a > 17) { J.attente = 6; J.indice = 0; parler(J.tache.dit); } if (a < 1) J.indice = 0; }
  else if (J.phase === 0) {
    const l = J.oeufs.filter(o => !o.pris); if (!l.length) return; if (!J.vise || J.vise.pris) J.vise = l[0];
    if (a > 7 && a - J.indice > 1.6 && a >= J.indice) { J.indice = a; const o = J.vise; if (o.nid && couvercle.userData.but < .5) { couvercle.userData.gigue = .6; particule(ECLAT, _w.set(.95, 1.02, COOP_Z), 'eclat'); } else { const e = ecran(o.m.position); if ((e.x < innerWidth * .08 || e.x > innerWidth * .92) && !J.zoom) { rig.doux = 1.6; rig.but.x = o.p[0] * .6; } particule(ECLAT, o.m.position, 'eclat'); o.bouge = .8; } }
    if (a > 15 && !J.dit) { J.dit = 1; parler(J.vise.dit); } if (a < 1) J.dit = 0;
  } else if (J.phase === 1 && a > 11) { J.attente = 0; parler('Touche le sol, près d\'une poule!'); }
  else if (J.phase === 2) { if (J.porte) { if (a > 4) { J.attente = 1.5; particule(ECLAT, _w.set(0, .62, RAMPE.haut + .1), 'eclat'); } } else if (a > 9) { const p = poules.find(p => p.etat === 'libre'); if (p) { J.attente = 6; p.caresse(); p.tete(_w); _w.y += .15; particule(ECLAT, _w, 'eclat'); Son.cot(); } } }
  for (const o of J.oeufs) if (o.bouge > 0 && !o.pris) { o.bouge -= dt; o.m.rotation.z = Math.sin(o.bouge * 26) * .22; }
}

// ================= toucher =================
const pointeurs = new Map(); let glisse = 0, x0 = 0, ecart = 0;
function toucher(x, y) {
  if (J.phase < 0 || J.fini || !$('#tableau').hidden) return; const cand = [], px = Math.min(innerWidth, innerHeight), add = (p, r, f, poids = 1) => { const s = ecran(p); if (s.z > 1) return; const s2 = ecran(_w.copy(p).add(new THREE.Vector3(0, r, 0))), rr = Math.max(px * .062, Math.abs(s2.y - s.y) * 1.35), d = Math.hypot(s.x - x, s.y - y) / rr; if (d < 1) cand.push([d * poids, f]); };
  if (J.tache && J.pret) J.tache.cibles(add);
  if (J.phase === 0 && J.pret) { for (const o of J.oeufs) if (!o.pris && (!o.nid || couvercle.userData.but > .5)) add(o.m.position, .07, () => oeufTrouve(o), .6); add(new THREE.Vector3(.86, couvercle.userData.but > .5 ? 1.3 : .84, COOP_Z), .30, () => { const c = couvercle.userData; c.but = c.but > .5 ? 0 : 1; J.attente = Math.min(J.attente, 5); Son.porte(1.6); if (c.but && J.oeufs.some(o => o.nid && !o.pris)) { rig.proche = true; rig.doux = 2.6; J.zoom = 14; vers({ az: 1.0, el: .80, d: 2.35, x: .76, y: .78, z: COOP_Z + .02 }); rig.marge = .5; } else retour(); }, 1.1); }
  if (J.phase === 2 && J.porte) add(new THREE.Vector3(0, .62, RAMPE.haut), .55, fermer, .5);
  if (!lieux.ici) for (const p of poules) if (!p.dort) add(new THREE.Vector3(p.pos.x, p.pos.y + .24, p.pos.z), .22, () => { if (J.phase === 2 && p.etat === 'libre' && J.pret) return auDodo(p); if (J.phase === 1 && J.pret) return lancer(p.pos.x + Math.sin(p.cap) * .35, p.pos.z + Math.cos(p.cap) * .35); p.caresse(); Son.cot(); p.tete(_w); _w.y += .12; particule(COEUR, _w, 'coeur'); }, 1.5);
  if (!lieux.ici && (J.phase !== 2 || J.n < 5)) add(new THREE.Vector3(coq.pos.x, coq.pos.y + .28, coq.pos.z), .25, () => { if (coq.endormi) return; Son.coq(2 + (Math.random() * 3 | 0)); coq.jouer('Idle1', .2); }, 1.6);
  if (cand.length) { cand.sort((a, b) => a[0] - b[0]); cand[0][1](); return; }
  if (J.phase === 1 && J.pret) { const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam); const h = r.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), _w); if (h && h.length() < 12) lancer(h.x, h.z); }
}
function brancher() {
  const v = $('#vue'); addEventListener('resize', cadre);
  v.addEventListener('pointerdown', e => { try { v.setPointerCapture(e.pointerId); } catch (_) { } pointeurs.set(e.pointerId, [e.clientX, e.clientY]); if (pointeurs.size === 1) { glisse = 0; x0 = e.clientX; if (J.pret && $('#tableau').hidden) J.tache?.saisir?.(e.clientX, e.clientY); } if (pointeurs.size === 2) { const [a, b] = [...pointeurs.values()]; ecart = Math.hypot(a[0] - b[0], a[1] - b[1]); glisse = 99; } });
  v.addEventListener('pointermove', e => { const p = pointeurs.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (pointeurs.size === 1) { glisse += Math.hypot(dx, dy); if (J.tache?.frotter && J.pret) { J.tache.frotter(e.clientX, e.clientY, Math.hypot(dx, dy)); return; } if (glisse > 16 && J.phase >= 0) { rig.doux = 9; rig.but.az = borne(rig.but.az - dx / innerWidth * 2.6, rig.base - rig.marge, rig.base + rig.marge); if (!rig.proche) rig.but.el = borne(rig.but.el + dy / innerHeight * .9, .10, .62); } } else if (pointeurs.size === 2) { const [a, b] = [...pointeurs.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); if (!rig.proche) rig.but.d = borne(rig.but.d * ecart / n, rig.d0 * .7, rig.d0 * 1.25); ecart = n; } });
  const lever = e => { const p = pointeurs.get(e.pointerId); pointeurs.delete(e.pointerId); if (!pointeurs.size) J.tache?.lacher?.(); if (p && glisse <= 16 && e.type === 'pointerup') toucher(p[0], p[1]); }; v.addEventListener('pointerup', lever); v.addEventListener('pointercancel', lever);
  v.addEventListener('wheel', e => { e.preventDefault(); if (!rig.proche) rig.but.d = borne(rig.but.d * (1 + e.deltaY * .0008), rig.d0 * .7, rig.d0 * 1.25); }, { passive: false }); v.addEventListener('contextmenu', e => e.preventDefault());
  $('#redire').onclick = () => { if (J.tache?.redire && J.pret) return J.tache.redire(); if (J.consigne) { bulle(J.texte); Son.voix(J.consigne); } }; $('#son').onclick = e => { const m = Son.muet(); e.currentTarget.setAttribute('aria-pressed', m); e.currentTarget.classList.toggle('off', m); };
  $('#encore').onclick = () => { Son.pop(3); rejouer(); }; $('#menu').onclick = $('#fintableau').onclick = () => { Son.pop(2); tableau(); };
  $('#onglets').onclick = e => { const b = e.target.closest('button'); if (b) { Son.pop(b.dataset.o === 'd' ? 4 : 2); onglet(b.dataset.o); Son.voix({ d: 'Les défis!', a: 'On apprend!', t: 'Les tâches!' }[b.dataset.o]); } }; $('#prenom').onsubmit = e => { e.preventDefault(); memo.prenom = $('#champ').value.normalize('NFD').replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 12); garder(); $('#champ').blur(); $('#prenom').hidden = true; tableau(); onglet('a'); }; $('#annuler').onclick = () => { $('#prenom').hidden = true; };
  $('#cartes').onclick = $('#cartesd').onclick = $('#cartesa').onclick = e => { const b = e.target.closest('button[data-id]'); if (!b) return; Son.pop(4); fermerTableau(); J.mode = 'libre'; J.liste = []; aller(b.dataset.id); }; $('#tjour').onclick = () => { Son.pop(1); fermerTableau(); aller(journee()); };
}

// ================= boucle =================
let der = 0, acc = 0, cad = 0, pr = 1, palier = 0;
function pas(dt) {
  const t = U.temps.value += dt; if (Math.abs(jour.but - jour.T) > .001) { jour.T += borne(jour.but - jour.T, -dt * jour.vit, dt * jour.vit); heure(jour.T); }
  if (!lieux.ici) { for (const p of poules) p.maj(dt, monde); coq.maj(dt, monde); } lieux.maj(dt, t); TA.maj(dt, t); if (J.tache?.maj && J.pret) J.tache.maj(dt, t); J.tache?.toujours?.(dt, t); if (J.phase === 2 && !J.rampe) { const f = poules.filter(p => p.etat === 'file').sort((a, b) => a.rang - b.rang); if (f[0]) monter(f[0]); }
  for (const p of poules) if (p.etat === 'dodo' && !p.dort && (p.limite -= dt) < 0) { p.but = null; p.fin = null; p.etat = 'file'; p.rang = p.rang || 9; }
  indices(dt); effets(dt, t); if (J.phase < 0 && !calme) rig.but.az = .42 + Math.sin(t * .11) * .22; bougerCam(dt);
}
function qualite(ms) { // baisse les détails si l'appareil peine
  if (ms < 38 || palier > 4) return; palier++; if (palier <= 2) { pr = Math.max(.9, pr * .78); rendu.setPixelRatio(pr); cadre(); } else if (palier === 3) herbe.count = herbe.userData.plein * .5 | 0; else if (palier === 4) { soleil.shadow.mapSize.set(1024, 1024); soleil.shadow.map?.dispose(); soleil.shadow.map = null; } else { herbe.count = herbe.userData.plein * .28 | 0; pr = Math.max(.75, pr * .8); rendu.setPixelRatio(pr); cadre(); }
}
function boucle(ms) { const dt = Math.min(.05, (ms - der) / 1000 || .016); if (der && ms - der < 400) { acc += ms - der; if (++cad === 70) { qualite(acc / cad); acc = cad = 0; } } der = ms; pas(dt); rendu.render(scene, cam); requestAnimationFrame(boucle); }

export async function demarrer(etat) {
  try {
    const petit = innerWidth < 700 || (navigator.deviceMemory || 8) < 4; R = await charger(petit ? 3072 : 4096); await new Promise(r => setTimeout(r, 30));
    construire(); pr = Math.min(devicePixelRatio || 1, 2); rendu.setPixelRatio(pr); cadre(); brancher(); U.vent.value = calme ? 0 : 1; Son.preparer(R.oiseaux, R.grillons, R.poussin); heure(0); pas(.016);
    window.__jeu = { J, rig, jour, poules, pas, heure, phase, toucher, ecran, lancer, auDodo, fermer, rendre: () => rendu.render(scene, cam), THREE, scene, cam, rendu, vers, herbe, couvercle, porte, TA, ui, lieux, poules, aller, tableau, suite, coq, monde };
    document.body.classList.add('pret'); const b = $('#jouer'); b.disabled = false; $('#barre').hidden = true;
    const ouvrir = () => { Son.ouvrir(); Son.pop(1); document.body.classList.add('joue'); };
    b.onclick = () => { ouvrir(); if (etat && etat.id && etat.mode === 'jour') { J.mode = 'jour'; J.liste = etat.liste || []; phase(etat.id); } else phase(journee()); Object.assign(rig, rig.but); rig.d *= 1.2; };
    $('#choisir').disabled = false; $('#choisir').onclick = () => { ouvrir(); tableau(); };
    if (!window.__arret) requestAnimationFrame(boucle); else rendu.render(scene, cam);
  } catch (e) { console.error(e); $('#erreur').hidden = false; $('#erreur').textContent = /WebGL/i.test(e.message) ? 'Ce navigateur ne peut pas afficher la 3D. Essaie avec Chrome ou Safari à jour, ou sur un autre appareil.' : 'Le jeu n\'a pas pu se charger. Vérifie la connexion, puis recharge la page.'; $('#barre').hidden = true; }
}
