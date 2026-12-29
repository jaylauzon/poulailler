// Les quatre lieux où l'on apprend : le potager, la grange, l'étang et le pré. Chacun se charge à sa première visite.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { creerSol, creerHerbe, creerPaille, creerBotte, ombreContact, bruit, graine } from './monde.js';
import { planche } from './modeles.js';
import { creerCanard, creerGrenouille, creerChevre, creerAnime, fixe, creerCarotte, creerChou, creerTournesol, creerFeuillesCourge, creerNenuphar, creerLotus, creerRoseaux, creerEau, creerSouche, decal, ombrer } from './nature.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), mel = (a, b, t) => a + (b - a) * t, borne = (x, a, b) => Math.min(b, Math.max(a, x)), lisse = (a, b, x) => { x = borne((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// fichier, taille en Ko
export const PAQUETS = {
  lapin: ['n_lapin.json', 861], biche: ['n_biche.json', 405], papillon: ['n_papillon.json', 72], poisson: ['n_poisson.json', 116], cheval: ['n_cheval.json', 233], citrouille: ['n_citrouille.json', 34], chaloupe: ['n_chaloupe.json', 31],
  canard: ['canard.json', 408], grenouille: ['grenouille.json', 312], chevre: ['chevre.json', 415],
  lPotager: ['l_potager.json', 198], lGrange: ['l_grange.json', 412], lEtang: ['l_etang.json', 129], lPre: ['l_pre.json', 233],
  labour: ['labour.jpg', 156], labourN: ['labour_n.jpg', 456], sable: ['sable.jpg', 211], sableN: ['sable_n.jpg', 308],
  criCheval: ['cri_cheval.mp3', 13], criChevre: ['cri_chevre.mp3', 8], criGrenouille: ['cri_grenouille.mp3', 3], criPlouf: ['cri_plouf.mp3', 2]
};
export const LIEUX = {
  potager: { nom: 'Le potager', sous: 'Compter', dit: 'On s\'en va au potager!', h: .45, f: ['lPotager', 'lapin', 'papillon', 'citrouille', 'labour', 'labourN'] },
  grange: { nom: 'La grange', sous: 'Couleurs, formes et grandeurs', dit: 'On s\'en va dans la grange!', h: .35, f: ['lGrange', 'cheval', 'citrouille'] },
  etang: { nom: 'L\'étang', sous: 'Lettres et sons', dit: 'On s\'en va à l\'étang!', h: .8, f: ['lEtang', 'poisson', 'chaloupe', 'canard', 'grenouille', 'lapin', 'papillon', 'sable', 'sableN', 'criGrenouille', 'criPlouf'] },
  pre: { nom: 'Le pré', sous: 'La nature et les animaux', dit: 'On s\'en va dans le pré!', h: .6, f: ['lPre', 'lapin', 'biche', 'cheval', 'chevre', 'canard', 'grenouille', 'citrouille', 'poisson', 'criCheval', 'criChevre', 'criGrenouille'] }
};
// beaucoup de planches, peu de dessins : on colle les morceaux de même bois
function assembler(l) { const M = new Map(); for (const m of l) { m.updateMatrix(); const g = m.geometry.clone().applyMatrix4(m.matrix); if (!M.has(m.material)) M.set(m.material, []); M.get(m.material).push(g); } const G = new THREE.Group(); for (const [mat, gs] of M) { const m = new THREE.Mesh(mergeGeometries(gs), mat); m.castShadow = m.receiveShadow = true; G.add(m); } return G; }
const pl = (l, h, e, x, y, z, ton, ry = 0, rz = 0, rx = 0) => { const p = planche(l, h, e, ton); p.position.set(x, y, z); p.rotation.set(rx, ry, rz); return p; };

export function creerLieux(C) {
  const { scene, R, ciel, obj, petit } = C, L = {}, std = o => new THREE.MeshStandardMaterial(o), nb = n => petit ? n * .62 | 0 : n;
  const contact = (g, x, z, r, y = .010, o = .9) => { const m = ombreContact(r); m.position.set(x, y, z); m.material.opacity = o; g.add(m); return m; };
  const poser = (g, n, x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => { const o = obj[n].clone(); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.multiplyScalar(s); ombrer(o); g.add(o); return o; };
  const cloture = (z, x0, x1) => { const l = [], G = graine(z * 100 | 0); for (let x = x0; x <= x1 + .01; x += 1.35) l.push(pl(.085, 1.0, .085, x, .48, z, 0xb9a58a, (G() - .5) * .1, (G() - .5) * .03)); for (const y of [.40, .78]) for (let x = x0; x < x1 - .1; x += 1.35) l.push(pl(1.42, .095, .030, x + .675, y + (G() - .5) * .03, z + .055, [0xc4b094, 0xb39f82, 0xa8957a][G() * 3 | 0], 0, (G() - .5) * .035)); return assembler(l); };
  const oldArbres = (g, l) => l.map(([t, x, z, h, f]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(h, h), new THREE.MeshBasicMaterial({ map: R['arbre' + t], alphaTest: .42, alphaToCoverage: true, side: THREE.DoubleSide, color: 0xf2f0e6 })); m.scale.x = f; m.position.set(x, h * .478, z); g.add(m); contact(g, x, z + .1, h * .22, .012, .8); return m; });

  const BATIR = {
    // ─────────── le potager : trois rangs de terre fraîche
    potager() {
      const g = new THREE.Group(), d = (x, z) => Math.max(Math.abs(x) - 2.35, Math.abs(z - 1.2) - 1.32), Z = [.35, 1.20, 2.05];
      const terre = (x, z) => 1 - lisse(-.12, .16, d(x, z) + (bruit(x * 3.1 + 4, z * 3.1) - .5) * .30), haut = (x, z) => { const k = 1 - lisse(-.30, .02, d(x, z)); if (!k) return 0; let h = 0; for (const c of Z) h += Math.exp(-Math.pow((z - c + (bruit(x * 1.8, c) - .5) * .05) / .19, 2)); return k * (h * .085 - .012 + (bruit(x * 9, z * 9) - .5) * .022); };
      g.add(creerSol(R, ciel, { terre, haut, carte: R.labour, normale: R.labourN, ech: .62 })); g.add(creerHerbe(nb(62000), { terre, haut, haute: (x, z) => -1.1 - z }));
      g.add(cloture(-1.35, -4.05, 4.05)); const gr = graine(12);
      [-3.1, -2.35, -1.55, 1.35, 2.05, 2.75, 3.5].forEach((x, i) => { const t = creerTournesol(1.15 + gr() * .55); t.position.set(x, 0, -1.02 + gr() * .12); t.rotation.y = (gr() - .5) * .5; g.add(t); });
      const choux = [-1.75, -.88, 0, .88, 1.75].map(x => { const c = creerChou(); c.position.set(x + (gr() - .5) * .08, haut(x, Z[0]) - .012, Z[0]); c.rotation.y = gr() * 6; c.scale.setScalar(1.05 + gr() * .3); g.add(c); contact(g, x, Z[0], .26, c.position.y + .016, .7); return c; });
      const carottes = []; for (const z of [Z[1], Z[2]]) for (const x of [-1.60, -.80, 0, .80, 1.60]) { const c = creerCarotte(), X = x + (gr() - .5) * .14, zz = z + (gr() - .5) * .05; c.scale.setScalar(1.18); c.rotation.y = gr() * 6; c.position.set(X, haut(X, zz) + .004, zz); g.add(c); const t = new THREE.Mesh(new THREE.TorusGeometry(.046, .016, 7, 18), std({ map: R.labour, color: 0xb0a090, roughness: 1 })); t.rotation.x = Math.PI / 2; t.position.set(X, c.position.y - .004, zz); t.receiveShadow = true; g.add(t); carottes.push({ g: c, x: X, y: c.position.y, z: zz, motte: t }); }
      const caisse = new THREE.Group(); { const c = obj.wooden_crate_02_crate.clone(); c.position.set(0, 0, 0); c.rotation.set(0, -Math.PI / 2, 0); c.scale.multiplyScalar(.86); ombrer(c); caisse.add(c); } caisse.position.set(0, 0, 3.05); g.add(caisse); const om = contact(g, 0, 3.05, .75); { const p = planche(.36, .23, .014, 0xd9b483); p.position.set(0, .165, .262); caisse.add(p); }
      poser(g, 'wine_barrel_01', -3.05, 0, -.10, .3, .85); contact(g, -3.05, -.10, .62); poser(g, 'watering_can_metal_01', 2.72, 0, 1.45, -.7, 1.15); contact(g, 2.72, 1.45, .3); poser(g, 'rusted_spade_01', -2.62, .02, 1.25, .8, 1.05, .05, -.12);
      const vigne = new THREE.Group(); [[2.75, .05, .36], [3.25, .42, .28], [2.95, -.42, .22]].forEach(([x, z, s], i) => { const c = fixe(R.citrouille.scene, s, i * 2); c.position.set(x, 0, z); vigne.add(c); contact(vigne, x, z, s * .85); }); { const f = creerFeuillesCourge(13, .62); f.position.set(3.0, 0, .05); vigne.add(f); } g.add(vigne);
      const citrouilles = Array.from({ length: 8 }, (_, i) => { const c = fixe(R.citrouille.scene, .40, 0); c.children[0].rotation.y = .3; const o = ombreContact(.34); o.position.y = .012; c.add(o); c.visible = false; g.add(c); return c; });
      const lapin = creerAnime(R.lapin, .030, 0); lapin.jouer('Sitting.000'); lapin.g.position.set(-1.45, 0, 2.95); lapin.g.rotation.y = .55; const ol = ombreContact(.20); ol.position.y = .012; lapin.g.add(ol); g.add(lapin.g);
      const papillons = Array.from({ length: 8 }, (_, i) => { const p = creerAnime(R.papillon, .043, 0); p.jouer('Flying', 0, .4); p.mx.setTime(i * .13); p.g.visible = false; g.add(p.g); return p; });
      return { g, choux, carottes, caisse, ecrire(n) { if (this.et) caisse.remove(this.et); this.et = n ? decal(String(n), .22, { c: '#a3201c', bord: '#fff3d6', ep: 14, taille: 210 }) : null; if (n) { this.et.position.set(0, .165, .272); caisse.add(this.et); } }, om, citrouilles, lapin, papillons, haut, Z, maj(dt) { lapin.maj(dt); for (const p of papillons) if (p.g.visible) p.maj(dt); } };
    },
    // ─────────── la grange : bois, foin et rayons de soleil
    grange() {
      const g = new THREE.Group(), G = graine(25), l = [], ton = () => [0xb98a5a, 0xaa7c4e, 0xc4965f, 0x9c7046][G() * 4 | 0];
      const solT = std({ map: R.terre, normalMap: R.terreN, color: 0xc9b49c, roughness: 1 }), s = new THREE.PlaneGeometry(9, 8); { const u = s.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 4.6, u.getY(i) * 4.1); } const sol = new THREE.Mesh(s, solT); sol.rotation.x = -Math.PI / 2; sol.position.set(0, 0, 2); sol.receiveShadow = true; g.add(sol);
      for (let x = -3.1; x < 3.15; x += .232) { const f = x > .95 && x < 1.95; if (f) { l.push(pl(.222, 1.16, .028, x, .58, -1.75, ton()), pl(.222, 1.15, .028, x, 2.63, -1.75, ton())); } else l.push(pl(.222, 3.2, .028, x, 1.6, -1.75 + (G() - .5) * .012, ton())); }
      const gauche = []; for (const c of [-1, 1]) for (let z = -1.65; z < 4.6; z += .232) (c < 0 ? gauche : l).push(pl(.222, 3.2, .028, c * 3.2, 1.6, z, ton(), Math.PI / 2)); { const m = assembler(gauche); m.children.forEach(o => { o.castShadow = false; }); g.add(m); }
      l.push(pl(1.24, .09, .10, 1.44, 1.17, -1.70, 0x6e4c2c), pl(1.24, .09, .10, 1.44, 2.04, -1.70, 0x6e4c2c), pl(.09, .95, .10, .87, 1.6, -1.70, 0x6e4c2c), pl(.09, .95, .10, 2.02, 1.6, -1.70, 0x6e4c2c), pl(.05, .84, .05, 1.44, 1.6, -1.70, 0x6e4c2c), pl(1.12, .05, .05, 1.44, 1.6, -1.70, 0x6e4c2c));
      for (const x of [-3.0, -.55, .55, 3.0]) l.push(pl(.17, 3.2, .17, x, 1.6, -1.58, 0x74512f)); l.push(pl(6.4, .20, .20, 0, 2.52, -1.52, 0x74512f)); for (const [x, r] of [[-2.68, .78], [-.88, -.78], [.88, .78], [2.68, -.78]]) l.push(pl(.09, .86, .09, x, 2.18, -1.54, 0x74512f, 0, r));
      // la stalle du cheval
      l.push(pl(.13, 1.25, .13, -.62, .62, .12, 0x74512f), pl(.13, 1.25, .13, -3.05, .62, .12, 0x74512f)); for (const y of [.30, .58, .86]) l.push(pl(2.32, .15, .04, -1.83, y, .17, ton(), 0, (G() - .5) * .02)); l.push(pl(.04, .15, 1.7, -.62, .30, -.72, ton()), pl(.04, .15, 1.7, -.62, .58, -.72, ton()), pl(.04, .15, 1.7, -.62, .86, -.72, ton()));
      g.add(assembler(l));
      const cheval = fixe(R.cheval.scene, .205, .55); cheval.position.set(-1.85, 0, -.78); { const lu = new THREE.PointLight(0xffd9a0, 3.2, 4.5, 1.4); lu.position.set(-.2, 2.2, 1.6); g.add(lu); } g.add(cheval); contact(g, -1.72, -.7, .8);
      const botte = creerBotte(R, .84, .38, .44); [[2.35, .19, -1.15, .1], [2.45, .19, -.55, -.12], [1.42, .19, -1.18, -.05], [2.32, .57, -.95, .06], [2.35, .95, -1.05, -.2]].forEach(([x, y, z, r]) => { const b = botte.clone(); b.position.set(x, y, z); b.rotation.y = r; g.add(b); }); contact(g, 2.3, -.8, 1.1);
      poser(g, 'wooden_ladder_02', 2.62, 0, 1.0, -1.35, 1.05); poser(g, 'wooden_stool_01', -2.45, 0, 1.55, .4, 1.0); contact(g, -2.45, 1.55, .32); poser(g, 'Lantern_01', 1.46, 1.215, -1.60, .4, 1.0); poser(g, 'wine_barrel_01', 2.75, 0, .20, .3, .72); contact(g, 2.75, .20, .5);
      g.add(creerPaille([{ x: 0, z: 1.8, w: 6, d: 5.4, y: .006, n: 1100 }, { x: -1.8, z: -.7, w: 2.3, d: 1.5, y: .008, n: 700, h: .05 }, { x: 2.1, z: -.5, w: 1.8, d: 1.6, y: .008, n: 420, h: .02 }]));
      const table = poser(g, 'WoodenTable_01', 0, 0, 1.62, 0, 1); const ot = contact(g, 0, 1.62, 1.0);
      // rayons de soleil et poussière
      const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; { const x = cv.getContext('2d'), q = x.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, 'rgba(255,236,190,.85)'); q.addColorStop(1, 'rgba(255,226,170,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 256); x.globalCompositeOperation = 'destination-in'; const h = x.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(.5, 'rgba(0,0,0,1)'); h.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = h; x.fillRect(0, 0, 64, 256); }
      const tr = new THREE.CanvasTexture(cv), rais = []; for (const [x, w, o] of [[-1.2, .42, .16], [.1, .26, .11], [.75, .55, .15], [1.9, .30, .10]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 4.4), new THREE.MeshBasicMaterial({ map: tr, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.position.set(x, 1.6, -.6); m.rotation.z = -.55; m.renderOrder = 4; m.userData.o = o; g.add(m); rais.push(m); }
      const n = 90, p0 = new Float32Array(n * 3); for (let i = 0; i < n; i++) p0.set([mel(-2.8, 2.8, G()), mel(.3, 2.4, G()), mel(-1.4, 2.4, G())], i * 3); const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(p0.slice(), 3)); const pous = new THREE.Points(pg, new THREE.PointsMaterial({ size: .012, color: 0xffe9bf, transparent: true, opacity: .75, depthWrite: false })); g.add(pous);
      return { g, cheval, table, ot, sansCiel: true, maj(dt, t) { cheval.children[0].rotation.z = Math.sin(t * .6) * .006; cheval.scale.x = 1 + Math.sin(t * 1.6) * .006; rais.forEach((m, i) => { m.material.opacity = m.userData.o * (.85 + .15 * Math.sin(t * .4 + i)); }); const p = pg.attributes.position; for (let i = 0; i < n; i++) p.setXYZ(i, p0[i * 3] + Math.sin(t * .13 + i) * .25, p0[i * 3 + 1] + Math.sin(t * .1 + i * 2) * .2, p0[i * 3 + 2] + Math.cos(t * .12 + i) * .2); p.needsUpdate = true; } };
    },
    // ─────────── l'étang
    etang() {
      const g = new THREE.Group(), e = (x, z) => Math.hypot(x / 3.35, (z + .25) / 2.15) + (bruit(x * .9 + 3, z * .9 + 8) - .5) * .20, NIV = -.07;
      const haut = (x, z) => { const q = e(x, z); return -.52 * (1 - lisse(.62, 1.03, q)) - .05 * (1 - lisse(1.0, 1.16, q)) + (q > 1.1 && z < .5 ? .03 * bruit(x * 1.4, z * 1.4) : 0); };
      const plage = (x, z) => lisse(-.5, .9, z) * (1 - lisse(1.55, 1.95, e(x, z) - Math.max(0, z - 1.6) * .18 + (bruit(x * 2.4, z * 2.4) - .5) * .3)), terre = (x, z) => Math.max(1 - lisse(1.05, 1.18, e(x, z) + (bruit(x * 4, z * 4) - .5) * .12), plage(x, z)), humide = (x, z) => 1 - lisse(1.02, 1.17, e(x, z) + (bruit(x * 3, z * 3) - .5) * .06);
      g.add(creerSol(R, ciel, { terre, haut, humide, carte: R.sable, normale: R.sableN, ech: .50 })); g.add(creerHerbe(nb(60000), { terre, haut, sauf: (x, z) => e(x, z) < 1.06, haute: (x, z) => .5 - Math.abs(e(x, z) - 1.15) * 3 - Math.max(0, z - .3) * 3 }));
      const eau = creerEau(3.95, 2.75); eau.position.set(0, NIV, -.25); g.add(eau);
      const G = graine(44), ros = []; let k = 0; while (ros.length < 74 && k++ < 3000) { const a = Math.PI + G() * Math.PI, r = 1.0 + (G() - .35) * .24, x = Math.cos(a) * 3.35 * r, z = -.25 + Math.sin(a) * 2.15 * r, q = e(x, z); if (q < .92 || q > 1.22 || bruit(x * 1.6 + 2, z * 1.6 + 5) < .47 || (Math.abs(x) < .7 && G() < .7)) continue; ros.push([x, Math.min(haut(x, z), NIV + .04), z, .85 + G() * .65]); } for (const [x, z] of [[-3.05, .75], [-2.92, .98], [-3.18, .92], [3.12, .62], [3.25, .85], [2.98, .80]]) ros.push([x, haut(x, z), z, .7 + G() * .4]); g.add(creerRoseaux(ros));
      const P = [[0, 1.08, .34], [-1.08, .66, .33], [-.02, .22, .32], [1.08, .66, .33], [-.86, -.30, .31], [.84, -.30, .31], [-1.95, -.22, .29], [1.95, -.22, .29]], pads = P.map(([x, z, r], i) => { const n = creerNenuphar(r); n.position.set(x, NIV + .010, z); g.add(n); return { g: n, x, z, r, y: NIV + .010 }; });
      for (const [x, z, r] of [[-2.35, .35, .17], [2.45, .30, .16], [-.05, -1.25, .20], [1.35, -1.25, .17], [-1.45, -1.3, .18], [2.6, -.95, .19], [-2.72, -.95, .17]]) { const n = creerNenuphar(r); n.position.set(x, NIV + .008, z); g.add(n); } for (const [x, z, r] of [[-2.35, .35, 1], [1.35, -1.25, 0], [2.6, -.95, 1], [-1.45, -1.3, 0]]) { const f = creerLotus(r); f.position.set(x + .02, NIV + .018, z); f.scale.setScalar(1.25); g.add(f); }
      [['rock_moss_set_01_rock03', -3.0, -.95, .28, .4], ['rock_moss_set_01_rock04', 3.2, -.75, .26, 2], ['rock_moss_set_01_rock06', -2.25, 1.72, .20, 1], ['rock_moss_set_01_rock03', 2.62, 1.55, .17, 3], ['rock_moss_set_01_rock06', 1.0, -2.45, .30, 2.4]].forEach(([n, x, z, s, r]) => { const o = poser(g, n, x, haut(x, z) - .03, z, r, 1); o.scale.setScalar(s); });
      const barque = fixe(R.chaloupe.scene, .205, 0); barque.position.set(-2.05, NIV + .02, -1.05); barque.rotation.y = 1.15; g.add(barque);
      const canard = creerCanard(R.canard); canard.g.position.set(1.9, NIV - .01, -1.0); canard.g.rotation.y = -1.2; canard.g.scale.setScalar(1.05); g.add(canard.g);
      const gren = creerGrenouille(R.grenouille); gren.g.scale.setScalar(1.55); gren.g.position.set(0, NIV + .012, 1.12); gren.g.rotation.y = Math.PI; g.add(gren.g);
      const poissons = Array.from({ length: 3 }, (_, i) => { const p = creerAnime(R.poisson, .031, 0); p.jouer('swim', 0, 1.2 + i * .2); p.a = i * 2.1; p.r = .85 + i * .28; g.add(p.g); return p; });
      return { g, e, haut, NIV, pads, canard, gren, barque, poissons, libreCanard: true, maj(dt, t) {
        canard.nager(t); barque.position.y = NIV + .02 + Math.sin(t * .9) * .008; barque.rotation.z = Math.sin(t * .7) * .015; if (this.libreCanard) { const a = t * .10; canard.g.position.set(1.65 + Math.cos(a) * .75, NIV - .01, -1.02 + Math.sin(a) * .32); canard.g.rotation.y = Math.atan2(-Math.sin(a) * .75, Math.cos(a) * .32); }
        for (const p of poissons) { p.maj(dt); p.a += dt * .28; const x = Math.cos(p.a) * p.r * 1.9, z = -.1 + Math.sin(p.a) * p.r * .85; p.g.position.set(x, NIV - .13 - p.r * .05, z); p.g.rotation.y = Math.atan2(-Math.sin(p.a) * 1.9, Math.cos(p.a) * .85); }
        for (const n of pads) n.g.position.y = n.y + (n.creux || 0) + Math.sin(t * 1.4 + n.x * 3) * .004;
      } };
    },
    // ─────────── le pré, à l'orée du bois
    pre() {
      const g = new THREE.Group(), ch = x => 2.0 + Math.sin(x * .7) * .35, terre = (x, z) => (1 - lisse(.30, .72, Math.abs(z - ch(x)) + (bruit(x * 2.6, z * 2.6) - .5) * .5)) * .9; g.add(creerSol(R, ciel, { terre })); g.add(creerHerbe(nb(76000), { terre, haute: (x, z) => -.6 - z }));
      const arb = oldArbres(g, [[0, -3.5, -2.9, 4.6, 1], [1, 3.9, -3.3, 4.9, -1], [1, -5.6, -1.6, 4.4, 1], [0, 5.9, -1.9, 4.2, -1], [0, .8, -5.2, 5.4, 1]]);
      const G = graine(71), fl = ['flower_gazania_e_LOD0', 'flower_gazania_g_LOD0', 'flower_gazania_h_LOD0', 'flower_ursinia_b_LOD0', 'flower_ursinia_c_LOD0', 'flower_empodium_a_LOD0', 'flower_empodium_b_LOD0', 'periwinkle_plant_02_LOD0', 'periwinkle_plant_04_LOD0'].filter(n => obj[n]); let k = 0, q = 0; while (fl.length && q < 95 && k++ < 2600) { const x = mel(-3.4, 3.4, G()), z = mel(-2.2, 3.6, G()); if (terre(x, z) > .05 || (Math.abs(x) < 1.9 && z > .1 && z < 1.6) || bruit(x * 1.3 + 7, z * 1.3 + 2) < .36) continue; const o = poser(g, fl[G() * fl.length | 0], x, -.004, z, G() * 6, .85 + G() * .5); q++; }
      [['fern_02_b', -2.9, -1.9, 1], ['fern_02_c', -3.7, -2.1, 2], ['fern_02_b', 3.3, -2.3, 3], ['fern_02_c', 2.5, -2.6, 4], ['fern_02_a', -2.2, -2.4, 0], ['fern_02_d', 4.3, -1.6, 0]].forEach(([n, x, z, r]) => poser(g, n, x, -.01, z, r, 1.05));
      poser(g, 'rock_moss_set_02_rock10', -2.75, -.05, .15, .6, .30); poser(g, 'rock_moss_set_02_rock11', 3.0, -.05, .55, 2, .26); poser(g, 'namaqualand_boulder_05', 2.65, -.02, 1.05, 1, .3);
      const souches = Array.from({ length: 4 }, (_, i) => { const s = new THREE.Group(); s.add(creerSouche(.22 + i * .004, .20, R.bois, R.boisN)); const c = ombreContact(.38); c.position.y = .012; s.add(c); s.visible = false; g.add(s); return s; });
      { const s = creerSouche(.34, .42, R.bois, R.boisN); s.position.set(-2.35, 0, -1.0); g.add(s); contact(g, -2.35, -1.0, .6); }
      const biche = creerAnime(R.biche, .175, 0); biche.jouer('Idle.000'); biche.corps.traverse(o => { if (o.isMesh && o.material.map) o.material.color.setRGB(.74, .92, .80); }); biche.g.position.set(1.55, 0, -2.55); biche.g.rotation.y = -.7; { const o = ombreContact(.45); o.position.y = .012; biche.g.add(o); } g.add(biche.g);
      let tb = 6; return { g, souches, biche, maj(dt) { biche.maj(dt); tb -= dt; if (tb < 0) { biche.jouer(['Eat.001', 'LookAround.000', 'Idle.000'][Math.random() * 3 | 0], .6); tb = 4 + Math.random() * 5; } for (const a of arb) a.rotation.y = Math.atan2(C.cam.position.x - a.position.x, C.cam.position.z - a.position.z); } };
    }
  };

  let la = null, caches = [];
  return {
    L, commun: C.commun, get ici() { return la; },
    async preparer(nom) { await C.paquet(LIEUX[nom].f, PAQUETS); for (const k of LIEUX[nom].f) if (/^l[A-Z]/.test(k)) R[k].scene.traverse(o => { if (o.isMesh || o.children.length) obj[o.name] = obj[o.name] || o; }); if (!L[nom]) { L[nom] = BATIR[nom](); L[nom].g.visible = false; scene.add(L[nom].g); } },
    entrer(nom) { if (la !== nom) { this.sortir(); la = nom; } for (const o of scene.children) if (!C.commun.has(o) && !o.isLight && o !== L[nom].g && o.visible) { o.visible = false; caches.push(o); } C.arbres.visible = nom !== 'grange'; L[nom].g.visible = true; },
    sortir() { if (!la) return; L[la].g.visible = false; for (const o of caches) o.visible = true; caches = []; C.arbres.visible = true; la = null; },
    maj(dt, t) { if (la) L[la].maj(dt, t); }
  };
}
