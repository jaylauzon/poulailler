// Modèles des défis : renard en fourrure, chariot élévateur, planches, tuyaux, boîte d'œufs, étal, drap, morceaux du poulailler.
import * as THREE from 'three';
import { graine, ombreContact } from './monde.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), std = o => new THREE.MeshStandardMaterial(o);
const octets = b => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };

// ---------- renard ----------
// la lumière renvoyée par l'herbe verdit trop les poils clairs : on l'adoucit
const neutre = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\niblIrradiance = mix(vec3(dot(iblIrradiance, vec3(.30, .50, .20))), iblIrradiance, .25) * vec3(1.06, 1.0, .92);\nirradiance = mix(vec3(dot(irradiance, vec3(.30, .50, .20))), irradiance, .35);'); };
export function creerRenard(donnees) {
  const R = graine(12), g = new THREE.Group(), P = {}, lisse = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const brin = new THREE.BufferGeometry(); brin.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, 0, 1, 0, 0, 0, -.5, 0, 0, .5, 0, 1, 0], 3)); brin.setAttribute('normal', new THREE.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3));
  const mPoil = std({ roughness: .85, side: THREE.DoubleSide }); mPoil.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); neutre(s); };
  const peau = std({ vertexColors: true, roughness: .9 }); peau.onBeforeCompile = neutre; const o = new THREE.Object3D(), c = new THREE.Color(), haut = V(0, 1, 0), d = V(), n = V(), A = V(), B = V(), D = V();
  for (const p of donnees.parts) {
    const q = new Int16Array(octets(p.pos).buffer), nr = new Int8Array(octets(p.nor).buffer), cl = octets(p.col), ix = new Uint16Array(octets(p.idx).buffer), pos = new Float32Array(q.length), nor = new Float32Array(q.length), col = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) { pos[i] = q[i] * donnees.echelle; nor[i] = nr[i] / 127; col[i] = cl[i] / 255 * .82; }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setAttribute('color', new THREE.BufferAttribute(col, 3)); G.setIndex(new THREE.BufferAttribute(ix, 1));
    const grp = new THREE.Group(), m = new THREE.Mesh(G, peau); m.castShadow = m.receiveShadow = true; grp.position.set(...p.pivot); grp.add(m); g.add(grp); P[p.nom] = grp;
    // poils : semés selon la surface, couchés vers l'arrière
    const T = ix.length / 3, cum = new Float32Array(T); let S = 0; for (let t = 0; t < T; t++) { const [a, b, e] = [ix[t * 3] * 3, ix[t * 3 + 1] * 3, ix[t * 3 + 2] * 3]; A.set(pos[a], pos[a + 1], pos[a + 2]); B.set(pos[b], pos[b + 1], pos[b + 2]).sub(A); D.set(pos[e], pos[e + 1], pos[e + 2]).sub(A); S += B.cross(D).length(); cum[t] = S; }
    const N = { corps: 17000, queue: 6500 }[p.nom] || 1300, f = new THREE.InstancedMesh(brin, mPoil, N);
    for (let i = 0; i < N; i++) {
      const r = R() * S; let lo = 0, hi = T - 1; while (lo < hi) { const k = (lo + hi) >> 1; if (cum[k] < r) lo = k + 1; else hi = k; } let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v, a = ix[lo * 3] * 3, b = ix[lo * 3 + 1] * 3, e = ix[lo * 3 + 2] * 3, L = (z, k) => z[a + k] * w + z[b + k] * u + z[e + k] * v;
      o.position.set(L(pos, 0), L(pos, 1), L(pos, 2)); n.set(L(nor, 0), L(nor, 1), L(nor, 2)); const y = o.position.y + p.pivot[1], z = o.position.z + p.pivot[2]; let l;
      if (p.nom === 'corps') { const tete = lisse(.22, .30, z) * lisse(.38, .43, y), or = lisse(.49, .52, y); l = .026 - tete * .013 - or * .008 - lisse(.34, .40, z) * .006 + lisse(.12, .2, z) * (1 - tete) * .010; l += (.0048 - l) * or; d.set(0, or ? .8 : -.25 - .3 * (1 - tete), or ? -.2 : -1); }
      else if (p.nom === 'queue') { l = .034; d.set(0, -.35, -1); } else { l = .010; d.set(0, -1, -.25); }
      d.multiplyScalar(.95).addScaledVector(n, .55); d.x += (R() - .5) * .35; d.y += (R() - .5) * .35; d.normalize(); o.quaternion.setFromUnitVectors(haut, d); l *= .7 + R() * .6; o.scale.set(.0021, l, .0021); o.updateMatrix(); f.setMatrixAt(i, o.matrix); const k = .78 + R() * .5; c.setRGB(L(col, 0) * k, L(col, 1) * k, L(col, 2) * k); f.setColorAt(i, c);
    }
    f.receiveShadow = true; f.frustumCulled = false; grp.add(f);
  }
  const C = P.corps, y0 = .30, noir = new THREE.MeshPhysicalMaterial({ color: 0x0b0807, roughness: .25, clearcoat: .8 }), ambre = new THREE.MeshPhysicalMaterial({ color: 0xc9801c, roughness: .08, clearcoat: 1 });
  const nez = new THREE.Mesh(new THREE.SphereGeometry(.0125, 16, 12), noir); nez.scale.set(1.1, .85, .9); nez.position.set(0, .427 - y0, .405); C.add(nez); const yeux = [];
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.0105, 18, 14), ambre); e.position.set(s * .0290, .462 - y0, .3235); C.add(e); const p = new THREE.Mesh(new THREE.SphereGeometry(.0062, 12, 10), noir); p.scale.set(.6, 1.1, .7); p.position.set(s * .0315, .4625 - y0, .3315); C.add(p);
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,220,1)'); gr.addColorStop(.25, 'rgba(210,255,120,.85)'); gr.addColorStop(1, 'rgba(120,220,60,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); const l = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); l.scale.setScalar(.062); l.position.set(s * .0315, .463 - y0, .345); C.add(l); yeux.push(l); }
  const om = ombreContact(.30); om.position.y = .012; om.scale.set(.75, 1.2, 1); g.add(om);
  return { g, P, om, lueur(v) { for (const l of yeux) l.material.opacity = v; },
    pose(t) { C.position.y = .30 + Math.sin(t * 2.4) * .002; C.rotation.set(Math.sin(t * .9) * .02, Math.sin(t * .7) * .10, 0); P.queue.rotation.set(.10, Math.sin(t * 1.8) * .30, 0); for (const k of ['avg', 'avd', 'arg', 'ard']) P[k].rotation.x = 0; },
    court(f) { C.position.y = .30 + Math.sin(f * 2) * .022; C.rotation.set(Math.sin(f) * .10, 0, 0); P.queue.rotation.set(-.35 + Math.sin(f + 1) * .20, 0, 0); P.avg.rotation.x = Math.sin(f) * .85; P.avd.rotation.x = Math.sin(f + .7) * .85; P.arg.rotation.x = -Math.sin(f + .4) * .80; P.ard.rotation.x = -Math.sin(f + 1.1) * .80; } };
}

// ---------- chariot élévateur ----------
export function creerChariot(sc) {
  const M = { jaune: new THREE.MeshPhysicalMaterial({ color: 0xf2a007, roughness: .38, clearcoat: .7, clearcoatRoughness: .25 }), noir: std({ color: 0x1b1c1f, roughness: .5, metalness: .2 }), acier: std({ color: 0x9a9da1, roughness: .32, metalness: .9 }), pneu: std({ color: 0x141415, roughness: .9 }), siege: std({ color: 0x232326, roughness: .65 }), phare: std({ color: 0xffffff, roughness: .1, emissive: 0xfff2c8, emissiveIntensity: .35 }), rouge: std({ color: 0xc21a10, roughness: .3, emissive: 0xff2a10, emissiveIntensity: .25 }), chrome: std({ color: 0xe8e8ea, roughness: .12, metalness: 1 }) };
  const g = new THREE.Group(), p = {}; for (const o of sc.children.slice()) { const k = o.clone(); k.traverse(m => { if (m.isMesh) { m.material = M[m.material.name] || M.noir; m.castShadow = m.receiveShadow = true; } }); p[k.name] = k; g.add(k); }
  const om = ombreContact(.62); om.scale.set(.75, 1.1, 1); om.position.set(0, .012, -.05); g.add(om);
  return { g, p, fourche: p.ch_fourche, volant: p.ch_volant, gyro: M.rouge, rouler(d) { for (const n of ['ch_av_g', 'ch_av_d']) p[n].rotation.x += d / .135; for (const n of ['ch_ar_g', 'ch_ar_d']) p[n].rotation.x += d / .115; }, braquer(a) { for (const n of ['ch_ar_g', 'ch_ar_d']) { p[n].rotation.order = 'YXZ'; p[n].rotation.y = -a * .55; } } };
}

// ---------- bois ----------
const bois = {}; let texB, texN; const Rb = graine(6);
export const preparerBois = R => { texB = R.bois; texN = R.boisN; };
export function planche(l, h, e, ton = 0xd9a066) { // l suit x, h suit y, e suit z ; veinage dans le sens le plus long
  const m = bois[ton] = bois[ton] || std({ map: texB, normalMap: texN, color: new THREE.Color(ton).multiplyScalar(1.5), roughness: .82, normalScale: new THREE.Vector2(.7, .7) });
  const g = new THREE.BoxGeometry(l, h, e), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, D = [l, h, e], long = D.indexOf(Math.max(...D)), a = Rb(), b = Rb();
  for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)], f = Math.abs(n.getX(i)) > .5 ? 0 : Math.abs(n.getY(i)) > .5 ? 1 : 2, r = [0, 1, 2].filter(k => k !== f); const v = r.includes(long) ? long : r[1], u = r.find(k => k !== v); uv.setXY(i, q[u] / .7 + a, q[v] / .7 + b); }
  const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o;
}

// ---------- grains en vrac ----------
export function vrac(n, couleur, r) { // grains dans un seau, vus de dessus
  const g = new THREE.SphereGeometry(1, 6, 4); g.scale(.0085, .0052, .0062); const m = new THREE.InstancedMesh(g, std({ roughness: .5 }), n), o = new THREE.Object3D(), c = new THREE.Color(); m.frustumCulled = false; m.receiveShadow = true;
  if (couleur) for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * r; o.position.set(Math.cos(a) * d, (1 - d / r) * .03 + Math.random() * .006, Math.sin(a) * d); o.rotation.set(Math.random() * 3, Math.random() * 6, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(couleur).multiplyScalar(.75 + Math.random() * .5)); }
  return m;
}
export function creerPelleAGrains() {
  const g = new THREE.Group(), acier = std({ color: 0xe2e4e6, roughness: .42, metalness: .65, side: THREE.DoubleSide }); const c = new THREE.Mesh(new THREE.CylinderGeometry(.052, .052, .15, 28, 1, true, Math.PI / 2, Math.PI), acier); c.rotation.set(Math.PI / 2, 0, 0); c.position.y = .052; g.add(c); const f = new THREE.Mesh(new THREE.CircleGeometry(.052, 28, Math.PI, Math.PI), acier); f.position.set(0, .052, -.075); g.add(f);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(.013, .016, .13, 16), std({ color: 0x9a5a2c, roughness: .5 })); m.rotation.x = Math.PI / 2; m.position.set(0, .045, -.145); g.add(m); g.traverse(o => { o.castShadow = true; }); return g; // ouverture vers +z
}

// ---------- boîte d'œufs en carton ----------
export function creerBoite(cols, rangs) {
  const carton = std({ color: 0xa8a194, roughness: .95, side: THREE.DoubleSide }); carton.onBeforeCompile = neutre; const pas = .088, L = cols * pas + .024, P = rangs * pas + .024, g = new THREE.Group(), nx = cols * 14, nz = rangs * 14, G = new THREE.PlaneGeometry(L, P, nx, nz); G.rotateX(-Math.PI / 2); const p = G.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), u = (x / pas + cols / 2) % 1, v = (z / pas + rangs / 2) % 1, dans = Math.abs(x) < cols * pas / 2 && Math.abs(z) < rangs * pas / 2, r = Math.hypot(u - .5, v - .5) * 2; p.setY(i, (dans ? .058 - .046 * Math.max(0, 1 - Math.pow(r, 3)) : .058) + (Math.random() - .5) * .0015); } G.computeVertexNormals(); const fond = new THREE.Mesh(G, carton); g.add(fond);
  for (const [l, e, x, z] of [[L, .006, 0, P / 2], [L, .006, 0, -P / 2], [.006, P, L / 2, 0], [.006, P, -L / 2, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(l, .056, e), carton); m.position.set(x, .030, z); g.add(m); }
  const c = new THREE.Group(); c.position.set(0, .060, -P / 2); const dessus = new THREE.Mesh(new THREE.BoxGeometry(L, .006, P), carton); dessus.position.set(0, .045, P / 2); c.add(dessus); for (const [l, e, x, z] of [[L, .006, 0, P], [L, .006, 0, 0], [.006, P, L / 2, P / 2], [.006, P, -L / 2, P / 2]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(l, .045, e), carton); m.position.set(x, .022, z); c.add(m); } c.rotation.x = -2.85; g.add(c);
  g.traverse(o => { o.castShadow = o.receiveShadow = true; }); const place = i => V(((i % cols) + .5 - cols / 2) * pas, .056, ((i / cols | 0) + .5 - rangs / 2) * pas); return { g, couvercle: c, place };
}
export function creerEtal() {
  const g = new THREE.Group(), add = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
  for (let i = 0; i < 4; i++) add(planche(1.72, .028, .125, 0xd9a868), 0, .43, -.19 + i * .128); for (const x of [-.78, .78]) for (const z of [-.18, .18]) add(planche(.05, .42, .05, 0xb98a55), x, .21, z);
  for (let i = 0; i < 3; i++) add(planche(1.62, .115, .018, 0xc08a50), 0, .345 - i * .122, .225);
  for (const x of [-.82, .82]) add(planche(.045, 1.46, .045, 0xb98a55), x, .73, -.27);
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? '#f6efe0' : '#b3261e'; x.fillRect(i * 512 / 12, 0, 43, 128); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const G = new THREE.PlaneGeometry(1.92, .62, 48, 12), p = G.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i) / .62 + .5, u = p.getX(i) / 1.92 * 12; p.setZ(i, Math.sin(v * Math.PI) * -.03); if (v < .06) p.setY(i, p.getY(i) - .05 + .035 * Math.pow(Math.abs(Math.sin(u * Math.PI)), .6) * -1); } G.computeVertexNormals();
  const a = new THREE.Mesh(G, std({ map: t, roughness: .9, side: THREE.DoubleSide })); a.rotation.x = -1.12; a.position.set(0, 1.36, .0); a.castShadow = a.receiveShadow = true; g.add(a); return g;
}

// ---------- drap et théâtre d'ombres ----------
export function creerDrap() {
  const g = new THREE.Group(), G = new THREE.PlaneGeometry(2.3, 1.22, 70, 24), p = G.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.sin(x * 9) * .010 * (1 - y) + Math.sin(x * 4 + 1) * .012); if (y > .60) p.setY(i, y - .025 * Math.pow(Math.sin((x / 2.3 + .5) * Math.PI * 5), 2)); } G.computeVertexNormals();
  const d = new THREE.Mesh(G, std({ color: 0xf3eee2, roughness: .95, side: THREE.DoubleSide, emissive: 0xffe2b0, emissiveIntensity: .10 })); d.position.y = .74; d.castShadow = d.receiveShadow = true; g.add(d);
  for (const x of [-1.22, 1.22]) { const q = planche(.055, 1.55, .055, 0xb08a5c); q.position.set(x, .77, -.02); g.add(q); } const b = planche(2.52, .045, .045, 0xb08a5c); b.position.set(0, 1.40, -.02); g.add(b);
  for (let i = 0; i < 6; i++) { const q = new THREE.Mesh(new THREE.TorusGeometry(.030, .005, 8, 18), std({ color: 0xc9a45c, metalness: .8, roughness: .3 })); q.position.set(-1.12 + i * .448, 1.372, 0); q.rotation.y = 1.3; g.add(q); } return g;
}

// ---------- tuyaux de verre et de cuivre ----------
const T0 = .32, verre = new THREE.MeshPhysicalMaterial({ color: 0xdff3fa, roughness: .05, transparent: true, opacity: .34, envMapIntensity: 1.8, side: THREE.DoubleSide, depthWrite: false }), cuivre = std({ color: 0xc87238, roughness: .24, metalness: .95 }), eauM = new THREE.MeshPhysicalMaterial({ color: 0x1f8fe0, roughness: .12, emissive: 0x0a4f9a, emissiveIntensity: .45, clearcoat: .6 });
export const COTE = T0;
export function creerTuyau(type) { // 'I' : ouvert à +x et -x ; 'L' : ouvert à +x et +z
  const g = new THREE.Group(), y = .070, add = (G, m, w) => { const o = new THREE.Mesh(G, m); if (w) w(o); o.castShadow = m !== verre; g.add(o); return o; }; let eau;
  const bague = (x, z, a) => { const h = new THREE.Group(); h.rotation.y = a; h.position.set(x, y, z); for (const [e, r] of [[0, .056], [.028, .050]]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .026, 28), cuivre); o.rotation.z = Math.PI / 2; o.position.x = -.014 - e; o.castShadow = true; h.add(o); } g.add(h); };
  if (type === 'I') { add(new THREE.CylinderGeometry(.044, .044, T0 - .02, 28, 1, true), verre, o => { o.rotation.z = Math.PI / 2; o.position.y = y; }); eau = add(new THREE.CylinderGeometry(.034, .034, T0, 22), eauM, o => { o.rotation.z = Math.PI / 2; o.position.y = y; }); bague(T0 / 2, 0, 0); bague(-T0 / 2, 0, Math.PI); }
  else { const q = r => { const t = new THREE.TorusGeometry(T0 / 2, r, 18, 22, Math.PI / 2); t.rotateX(-Math.PI / 2); return t; }; const place = o => { o.rotation.y = Math.PI / 2; o.position.set(T0 / 2, y, T0 / 2); }; // quart d'anneau autour du coin (+x,+z)
    add(q(.044), verre, place); eau = add(q(.034), eauM, place); bague(T0 / 2, 0, 0); bague(0, T0 / 2, -Math.PI / 2); }
  eau.visible = false; g.userData.eau = eau; return g;
}
export function creerRobinet() {
  const g = new THREE.Group(), add = (G, m, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(G, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; g.add(o); return o; }, rouge = std({ color: 0xb8231a, roughness: .35 });
  add(new THREE.CylinderGeometry(.036, .036, .30, 24), cuivre, -.10, .15, 0); add(new THREE.SphereGeometry(.05, 24, 16), cuivre, -.10, .30, 0); add(new THREE.CylinderGeometry(.034, .034, .16, 24), cuivre, -.02, .070, 0, 0, Math.PI / 2); add(new THREE.CylinderGeometry(.054, .054, .03, 28), cuivre, .055, .070, 0, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(.010, .010, .08, 12), cuivre, -.10, .37, 0); const v = new THREE.Group(); v.position.set(-.10, .41, 0); const r = new THREE.Mesh(new THREE.TorusGeometry(.062, .010, 12, 32), rouge); r.rotation.x = Math.PI / 2; v.add(r); for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.007, .007, .12, 8), rouge); b.rotation.set(Math.PI / 2, 0, i * 1.047, 'ZXY'); b.rotation.order = 'YXZ'; b.rotation.set(Math.PI / 2, i * 1.047, 0); v.add(b); } v.traverse(o => { o.castShadow = true; }); g.add(v); return { g, volant: v };
}

// ---------- poulailler en morceaux : on trie les planches du vrai modèle ----------
export function decouperCoop(ferme, COOP_Z) {
  const G = {}; const grp = k => G[k] = G[k] || new THREE.Group(), coop = ferme.getObjectByName('coop'), ms = []; coop.traverse(o => { if (o.isMesh) ms.push(o); });
  for (const m of ms) {
    const g = m.geometry, p = g.attributes.position, ix = g.index.array, par = new Int32Array(p.count).map((_, i) => i), t = i => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }, u = (a, b) => { a = t(a); b = t(b); if (a !== b) par[a] = b; }, H = new Map();
    for (let i = 0; i < p.count; i++) { const k = Math.round(p.getX(i) * 5000) + ',' + Math.round(p.getY(i) * 5000) + ',' + Math.round(p.getZ(i) * 5000); if (H.has(k)) u(i, H.get(k)); else H.set(k, i); } for (let i = 0; i < ix.length; i += 3) { u(ix[i], ix[i + 1]); u(ix[i], ix[i + 2]); }
    const B = new Map(); for (let i = 0; i < p.count; i++) { const r = t(i); let b = B.get(r); if (!b) B.set(r, b = new THREE.Box3()); b.expandByPoint(V(p.getX(i), p.getY(i), p.getZ(i))); }
    const tole = m.material.metalness > .5, C = new Map(), c = V(), s = V(); for (const [r, b] of B) { b.getCenter(c); b.getSize(s); let k;
      if (tole || (s.z > 2.1 && c.y > 1.4) || (c.y > 1.62 && Math.abs(c.z) > 1.1)) k = 'toit'; else if (c.z > 1.06 && b.max.y < .36) k = 'rampe'; else if (c.x > .625 && c.y > .4 && c.y < 1.05 && Math.abs(c.z) < .62) k = 'nichoir'; else if (b.max.y < .325 || (Math.abs(c.x - .12) < .03 && s.z > 1.5)) k = 'base';
      else if (c.z > .94) k = 'avant'; else if (c.z < -.94) k = 'arriere'; else k = c.x < 0 ? 'gauche' : 'droit'; C.set(r, k); }
    // les murs se touchent aux coins : on les sépare triangle par triangle
    const mur = !!m.material.roughnessMap, cote = i => { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { x += p.getX(ix[i + k]) / 3; y += p.getY(ix[i + k]) / 3; z += p.getZ(ix[i + k]) / 3; } return x > .615 && Math.abs(z) < .60 && y < 1.02 && y > .5 && x > .635 ? 'nichoir' : z > .94 ? 'avant' : z < -.94 ? 'arriere' : x < 0 ? 'gauche' : 'droit'; };
    const I = {}; for (let i = 0; i < ix.length; i += 3) { const k = mur ? cote(i) : C.get(t(ix[i])); (I[k] = I[k] || []).push(ix[i], ix[i + 1], ix[i + 2]); }
    for (const k in I) { const n = new THREE.BufferGeometry(); for (const a in g.attributes) n.setAttribute(a, g.attributes[a]); n.setIndex(I[k]); const b = new THREE.Box3(); for (const i of I[k]) b.expandByPoint(c.fromBufferAttribute(p, i)); n.boundingBox = b; n.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); const o = new THREE.Mesh(n, m.material); o.castShadow = o.receiveShadow = true; grp(k).add(o); }
  }
  for (const [n, k] of [['vitres', 'gauche'], ['couvercle', 'nichoir'], ['porte', 'rampe']]) { const o = ferme.getObjectByName(n).clone(); o.position.z -= COOP_Z; o.visible = true; if (n === 'couvercle') { o.userData = {}; } grp(k).add(o); } return G;
}
let tAnneau; export function anneau(r) { if (!tAnneau) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.lineWidth = 9; x.strokeStyle = 'rgba(255,214,74,.35)'; x.beginPath(); x.arc(64, 64, 52, 0, 7); x.stroke(); x.lineWidth = 5; x.strokeStyle = '#ffe07a'; x.setLineDash([22, 11]); x.beginPath(); x.arc(64, 64, 52, 0, 7); x.stroke(); x.setLineDash([]); x.fillStyle = 'rgba(255,224,122,.16)'; x.beginPath(); x.arc(64, 64, 48, 0, 7); x.fill(); x.fillStyle = '#ffe07a'; x.font = '800 58px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', 64, 68); tAnneau = new THREE.CanvasTexture(c); tAnneau.colorSpace = THREE.SRGBColorSpace; } const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tAnneau, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); s.scale.setScalar(r * 2); s.renderOrder = 20; return s; }
