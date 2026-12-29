// Plantes, bêtes et objets des nouveaux lieux.
import * as THREE from 'three';
import * as Skel from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, graine, ombreContact } from './monde.js';

const std = o => new THREE.MeshStandardMaterial(o), V = (x, y, z) => new THREE.Vector3(x, y, z), mel = (a, b, t) => a + (b - a) * t, borne = (x, a, b) => Math.min(b, Math.max(a, x));
const octets = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const ombrer = o => { o.traverse(m => { if (m.isMesh && !m.isSprite && !m.userData.sansOmbre) m.castShadow = m.receiveShadow = true; }); return o; };
function geo(pos, col, idx) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); if (idx) g.setIndex(idx); g.computeVertexNormals(); return g; }

// ---------- bêtes modelées en morceaux (canard, grenouille, chèvre) ----------
function morceaux(d, mat, k = .82) {
  const g = new THREE.Group(), P = {};
  for (const p of d.parts) {
    const q = new Int16Array(octets(p.pos).buffer), n = new Int8Array(octets(p.nor).buffer), c = octets(p.col), pos = new Float32Array(q.length), nor = new Float32Array(q.length), col = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) { pos[i] = q[i] * d.echelle; nor[i] = n[i] / 127; col[i] = c[i] / 255 * k; }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setAttribute('color', new THREE.BufferAttribute(col, 3)); G.setIndex(new THREE.BufferAttribute(new Uint16Array(octets(p.idx).buffer), 1));
    const m = new THREE.Mesh(G, mat); m.castShadow = m.receiveShadow = true; m.position.set(...p.pivot); g.add(m); P[p.nom] = m;
  }
  return { g, P };
}
const noirOeil = () => new THREE.MeshPhysicalMaterial({ color: 0x080605, roughness: .12, clearcoat: 1 });
export function creerCanard(d) {
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .55, sheen: .5, sheenRoughness: .4, sheenColor: new THREE.Color(0x9fd0c0) }), { g } = morceaux(d, mat, .8), c = new THREE.Group(); c.add(g);
  for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.SphereGeometry(.0068, 14, 10), noirOeil()); o.position.set(s * .0335, .254, .203); g.add(o); }
  return { g: c, corps: g, nager(t) { g.rotation.z = Math.sin(t * 1.9) * .035; g.rotation.x = Math.sin(t * 1.3 + 1) * .025; g.position.y = Math.sin(t * 1.7) * .006; } };
}
export function creerGrenouille(d) {
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .30, clearcoat: .6, clearcoatRoughness: .25 }), { g } = morceaux(d, mat, .62), c = new THREE.Group(); c.add(g);
  const or = new THREE.MeshPhysicalMaterial({ color: 0xc99a1e, roughness: .1, clearcoat: 1 });
  for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.SphereGeometry(.0105, 18, 14), or); o.position.set(s * .0300, .1055, .0555); g.add(o); const p = new THREE.Mesh(new THREE.SphereGeometry(.0062, 14, 10), noirOeil()); p.scale.set(.7, .62, 1.25); p.position.set(s * .0375, .1065, .0590); g.add(p); }
  return { g: c, corps: g, respirer(t) { const k = Math.sin(t * 5) * .5 + .5; g.scale.set(1 + k * .012, 1 + k * .020, 1); },
    sauter(k) { const h = Math.sin(k * Math.PI); g.scale.set(1 - h * .10, 1 + h * .22 - (k < .12 ? .25 * (1 - k / .12) : 0), 1 + h * .18); g.rotation.x = mel(-.55, .45, k) * h; } };
}
export function creerChevre(d) {
  const { g, P } = morceaux(d, std({ vertexColors: true, roughness: .9 }), .86), M = P.corps, G = M.geometry, pos = G.attributes.position.array, nor = G.attributes.normal.array, col = G.attributes.color.array, ix = G.index.array, R = graine(9), N = 15000, T = ix.length / 3, cum = new Float32Array(T), a = V(), b = V(), c = V(); let S = 0;
  for (let t = 0; t < T; t++) { const [i, j, k] = [ix[t * 3] * 3, ix[t * 3 + 1] * 3, ix[t * 3 + 2] * 3]; a.set(pos[i], pos[i + 1], pos[i + 2]); b.set(pos[j], pos[j + 1], pos[j + 2]).sub(a); c.set(pos[k], pos[k + 1], pos[k + 2]).sub(a); S += b.cross(c).length(); cum[t] = S; }
  const brin = new THREE.BufferGeometry(); brin.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, 0, 1, 0, 0, 0, -.5, 0, 0, .5, 0, 1, 0], 3)); brin.setAttribute('normal', new THREE.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3));
  const mp = std({ roughness: .9, side: THREE.DoubleSide }); mp.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 peau;').replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal=normalMatrix*peau;'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); }; const pn = new Float32Array(N * 3); brin.setAttribute('peau', new THREE.InstancedBufferAttribute(pn, 3));
  const f = new THREE.InstancedMesh(brin, mp, N), o = new THREE.Object3D(), n = V(), dd = V(), haut = V(0, 1, 0), cc = new THREE.Color(); let q = 0;
  for (let e = 0; q < N && e < N * 2; e++) {
    const r = R() * S; let lo = 0, hi = T - 1; while (lo < hi) { const k = (lo + hi) >> 1; if (cum[k] < r) lo = k + 1; else hi = k; } const i = ix[lo * 3] * 3, j = ix[lo * 3 + 1] * 3, k = ix[lo * 3 + 2] * 3; let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v, L = (A, x) => A[i + x] * w + A[j + x] * u + A[k + x] * v;
    o.position.set(L(pos, 0), L(pos, 1), L(pos, 2)); n.set(L(nor, 0), L(nor, 1), L(nor, 2)); const y = o.position.y + .36, z = o.position.z; if (y < .05 || (y > .66 && z < .32) || (z > .40 && y > .44)) continue;
    const tete = z > .20 && y > .44, ventre = n.y < -.3 && !tete; let l = tete ? .011 : y < .22 ? .011 : ventre ? .040 : .024; dd.set(0, ventre ? -1 : -.45, tete ? -.5 : -.8).addScaledVector(n, .5); dd.x += (R() - .5) * .3; dd.normalize(); o.quaternion.setFromUnitVectors(haut, dd); o.scale.set(.0026, l * (.7 + R() * .6), .0026); o.updateMatrix(); f.setMatrixAt(q, o.matrix); const t = .82 + R() * .34; cc.setRGB(L(col, 0) * t, L(col, 1) * t, L(col, 2) * t); pn.set([L(nor, 0), L(nor, 1), L(nor, 2)], q * 3); f.setColorAt(q++, cc);
  }
  f.count = q; f.receiveShadow = true; f.frustumCulled = false; M.add(f);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.SphereGeometry(.0085, 14, 10), noirOeil()); p.scale.set(.5, .55, 1.5); p.position.set(s * .0800, .64 - .36, .287); M.add(p); }
  const w = new THREE.Group(); w.add(g); return { g: w, corps: g };
}

// ---------- bêtes à squelette (lapin, biche, papillon, poisson) ----------
export function creerAnime(gltf, ech, ry = 0) {
  const g = new THREE.Group(), c = Skel.clone(gltf.scene); c.scale.setScalar(ech); c.rotation.y = ry; g.add(c); c.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (o.material.transparent || o.material.alphaTest) { o.material.transparent = false; o.material.depthWrite = true; o.material.alphaTest = .45; o.material.side = THREE.DoubleSide; } o.material.metalness = 0; } });
  const mx = new THREE.AnimationMixer(c), A = {}; for (const a of gltf.animations) A[a.name] = mx.clipAction(a); let act = null;
  return { g, corps: c, mx, A, jouer(n, f = .25, ts = 1) { const a = A[n]; if (!a) return; a.timeScale = ts; if (a === act) return; a.reset().play(); if (act) act.crossFadeTo(a, f, false); act = a; }, maj(dt) { mx.update(dt); } };
}
export function fixe(src, ech, ry = 0) { const g = new THREE.Group(), c = src.clone(); c.scale.multiplyScalar(ech); c.rotation.y += ry; g.add(c); { const b = new THREE.Box3().setFromObject(c); c.position.y -= b.min.y; } ombrer(c); c.traverse(m => { if (m.isMesh) m.material.metalness = 0; }); return g; }

// ---------- légumes ----------
let gC, gF, mC, mV;
export function creerCarotte() {
  if (!gC) {
    const R = graine(4), pr = []; for (let i = 0; i <= 26; i++) { const k = i / 26; pr.push(new THREE.Vector2(Math.max(.0008, .040 * Math.pow(1 - k, .62) * (1 - .55 * Math.exp(-k * 26)) * (1 + .035 * Math.sin(k * 60) + .02 * R())), -k * .27 + .012)); }
    gC = new THREE.LatheGeometry(pr.reverse(), 22); const p = gC.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), v = .84 + .20 * Math.sin(y * 190 + Math.sin(a * 2) * 1.2) * .5 + .1 * Math.sin(a * 7 + y * 40) * .4; p.setX(i, p.getX(i) + Math.sin(y * 14) * .006); const h = Math.max(0, (y + .004) / .016); c.push(.86 * v - h * .25, .235 * v + h * .06, .022 * v); } gC.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); gC.computeVertexNormals();
    const pos = [], col = [], tri = (a, b, d, k) => { pos.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) col.push(.13 * k, .33 * k, .045 * k); };
    for (let s = 0; s < 9; s++) {
      const a = s / 9 * 6.28 + R() * .5, o = .25 + R() * .55, H = .20 + R() * .09, at = t => [Math.cos(a) * o * t * t * .22, .006 + H * t * (1 - .18 * t * o), Math.sin(a) * o * t * t * .22], px = -Math.sin(a), pz = Math.cos(a), k = .8 + R() * .5;
      for (let i = 0; i < 8; i++) { const p = at(i / 8), q = at((i + 1) / 8), w = .0024 * (1 - i / 9); tri([p[0] - px * w, p[1], p[2] - pz * w], [p[0] + px * w, p[1], p[2] + pz * w], q, k * 1.15); }
      for (let i = 0; i < 15; i++) { const t = .30 + i / 15 * .70, p = at(t), l = .046 * Math.sin(Math.PI * Math.min(1, (t - .22) * 1.05)) + .010; for (const d of [-1, 1]) for (let j = 0; j < 5; j++) { const e = (j + 1) / 5, m = [p[0] + px * d * l * e, p[1] + l * .32 * e, p[2] + pz * d * l * e], z = l * .34 * (1.15 - e), u = R() * .4 - .2; tri([p[0] + px * d * l * (e - .22), p[1] + l * .32 * (e - .22), p[2] + pz * d * l * (e - .22)], [m[0] + (Math.cos(a) * z), m[1] + z * .8 + u * z, m[2] + Math.sin(a) * z], [m[0] - Math.cos(a) * z * .5, m[1] + z * .2, m[2] - Math.sin(a) * z * .5], k * (.8 + R() * .5)); } }
    }
    gF = geo(pos, col); const nn = gF.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, nn.getX(i) * .4, Math.abs(nn.getY(i)) * .4 + .75, nn.getZ(i) * .4);
    mC = std({ vertexColors: true, roughness: .5 }); mV = std({ vertexColors: true, roughness: .65, side: THREE.DoubleSide, envMapIntensity: .8 });
  }
  const g = new THREE.Group(), r = new THREE.Mesh(gC, mC), f = new THREE.Mesh(gF, mV); f.position.y = .008; g.add(r, f); return ombrer(g);
}
let gCh; export function creerChou() {
  if (!gCh) {
    const R = graine(31), pos = [], col = [], ix = [];
    for (let l = 0; l < 20; l++) {
      const k = l / 19, a = l * 2.4, L = mel(.10, .20, k), W = mel(.060, .115, k), ouv = mel(.10, 1.18, k), n0 = pos.length / 3, tn = .85 + R() * .3;
      for (let j = 0; j <= 7; j++) for (let i = 0; i <= 8; i++) {
        const v = j / 7, u = i / 4 - 1, w = W * Math.sin(Math.PI * (.16 + .72 * v)) * u, s = L * v, inc = ouv * (.55 + .55 * v), y = Math.cos(inc) * s * (1 - .15 * v) + .012 + Math.sin(u * 7 + l) * .010 * v * Math.abs(u), o = Math.sin(inc) * s + .010 - (1 - u * u) * .016 * (1 - k * .5) * -1;
        pos.push(Math.cos(a) * o - Math.sin(a) * w, y, Math.sin(a) * o + Math.cos(a) * w); const ner = Math.exp(-Math.pow(u * 9 * (1.2 - v), 2)) * .55 + .16 * Math.pow(Math.abs(Math.sin((v * 9 + Math.abs(u) * 5))), 14), c = mel(1.25, .80, k) * tn; col.push((.21 + .26 * ner) * c, (.40 + .22 * ner) * c, (.12 + .20 * ner) * c);
      }
      for (let j = 0; j < 7; j++) for (let i = 0; i < 8; i++) { const p = n0 + j * 9 + i; ix.push(p, p + 1, p + 9, p + 1, p + 10, p + 9); }
    }
    gCh = geo(pos, col, ix);
  }
  const m = new THREE.Mesh(gCh, std({ vertexColors: true, roughness: .55, side: THREE.DoubleSide, envMapIntensity: .8 })); return ombrer(m);
}
let texGraines; export function creerTournesol(h) {
  if (!texGraines) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#2c1608'; x.fillRect(0, 0, 256, 256); for (let i = 1; i < 620; i++) { const r = Math.sqrt(i / 620) * 126, a = i * 2.39996; x.fillStyle = r < 50 ? `hsl(${46 + Math.sin(i) * 8},55%,${26 + Math.random() * 10}%)` : `hsl(${24 + Math.random() * 12},60%,${14 + Math.random() * 16}%)`; x.beginPath(); x.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 3.4, 0, 7); x.fill(); } texGraines = new THREE.CanvasTexture(c); texGraines.colorSpace = THREE.SRGBColorSpace; }
  const R = graine(h * 991 | 0), g = new THREE.Group(), vert = std({ color: 0x4d7a26, roughness: .7 }), c = new THREE.CatmullRomCurve3([V(0, 0, 0), V((R() - .5) * .05, h * .5, .01), V(0, h, .06)]); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 14, .013, 7), vert));
  const pos = [], col = [], ix = [], feuille = (y, a, L) => { const n0 = pos.length / 3; for (let j = 0; j <= 6; j++) for (let i = 0; i <= 4; i++) { const v = j / 6, u = i / 2 - 1, w = L * .42 * Math.sin(Math.PI * Math.pow(v, .6)) * u, s = L * v + .03; pos.push(Math.cos(a) * s - Math.sin(a) * w, y + s * .35 - v * v * L * .7 - Math.abs(u) * -.02, Math.sin(a) * s + Math.cos(a) * w); const k = .75 + R() * .25 + (i === 2 ? .3 : 0); col.push(.15 * k, .33 * k, .06 * k); } for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) { const p = n0 + j * 5 + i; ix.push(p, p + 1, p + 5, p + 1, p + 6, p + 5); } };
  for (let i = 0; i < 6; i++) feuille(h * (.22 + i * .115), i * 2.2 + R(), .19 - i * .012); g.add(new THREE.Mesh(geo(pos, col, ix), mV || (mV = std({ vertexColors: true, roughness: .65, side: THREE.DoubleSide, envMapIntensity: .8 }))));
  const t = new THREE.Group(); t.position.set(0, h, .07); t.rotation.x = .28; const cs = [], pp = []; for (const [n, r0, L, dz] of [[21, .062, .105, 0], [19, .058, .088, .008]]) for (let i = 0; i < n; i++) { const a = i / n * 6.28 + dz * 30 + R() * .1, l = L * (.88 + R() * .24), w = .0185, P = (r, s, z) => [Math.cos(a) * r - Math.sin(a) * s, Math.sin(a) * r + Math.cos(a) * s, z], q = [P(r0, -w * .6, dz), P(r0, w * .6, dz), P(r0 + l * .5, -w, dz + .020), P(r0 + l * .5, w, dz + .020), P(r0 + l, 0, dz - .004)]; for (const f of [[0, 1, 2], [1, 3, 2], [2, 3, 4]]) for (const k of f) { pp.push(...q[k]); const e = .85 + R() * .2, b = k < 2 ? .75 : 1; cs.push(.93 * e, .50 * e * b, .015); } }
  t.add(new THREE.Mesh(geo(pp, cs), std({ vertexColors: true, side: THREE.DoubleSide, roughness: .6 }))); const coeur = new THREE.Mesh(new THREE.SphereGeometry(.072, 28, 12, 0, 6.2832, 0, 1.5), std({ map: texGraines, roughness: .95 })); { const u = coeur.geometry.attributes.uv, p = coeur.geometry.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / .146 + .5, p.getZ(i) / .146 + .5); } coeur.rotation.x = Math.PI / 2; coeur.scale.y = .34; coeur.position.z = .004; t.add(coeur); g.add(t); g.userData.tete = t; return ombrer(g);
}
export function creerFeuillesCourge(n, r) {
  const R = graine(n * 13), pos = [], col = [], ix = []; for (let f = 0; f < n; f++) { const a = f / n * 6.28 + R() * .7, d = r * (.55 + R() * .6), cx = Math.cos(a) * d, cz = Math.sin(a) * d, h = .05 + R() * .10, L = .11 + R() * .06, n0 = pos.length / 3, t = .8 + R() * .5; pos.push(cx, h - .02, cz); col.push(.20 * t, .36 * t, .09 * t); for (let i = 0; i <= 30; i++) { const b = i / 30 * 6.28, l = L * (.72 + .28 * Math.abs(Math.cos(b * 2.5))) * (i % 2 ? 1 : .95); pos.push(cx + Math.cos(b + a) * l, h + Math.sin(b * 5) * .012 - .01, cz + Math.sin(b + a) * l); const k = t * (Math.abs(Math.cos(b * 2.5)) > .93 ? 1.2 : .85); col.push(.12 * k, .28 * k, .05 * k); if (i) ix.push(n0, n0 + i + 1, n0 + i); } }
  return ombrer(new THREE.Mesh(geo(pos, col, ix), std({ vertexColors: true, side: THREE.DoubleSide, roughness: .7 })));
}

// ---------- écriture sur les objets ----------
const cacheT = {}; export function texteTex(t, { c = '#fff6e2', bord = '#3b2212', ep = 16, fond = null, taille = 190, L = 256 } = {}) {
  const k = [t, c, bord, ep, fond, taille, L].join('|'); if (cacheT[k]) return cacheT[k]; const e = document.createElement('canvas'); e.width = L; e.height = 256; const x = e.getContext('2d'); if (fond) { x.fillStyle = fond; x.fillRect(0, 0, L, 256); }
  x.font = `800 ${taille}px Grandstander,"Baloo 2",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round'; const m = x.measureText(t), y = 128 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2; if (ep) { x.lineWidth = ep; x.strokeStyle = bord; x.strokeText(t, L / 2, y); } x.fillStyle = c; x.fillText(t, L / 2, y);
  const T = new THREE.CanvasTexture(e); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 8; return cacheT[k] = T;
}
export function decal(t, l, o) { const m = new THREE.Mesh(new THREE.PlaneGeometry(l, l), std({ map: texteTex(t, o), transparent: true, roughness: .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.userData.sansOmbre = 1; m.receiveShadow = true; return m; }
// chiffre peint sur le ventre d'une citrouille
export function chiffreCitrouille(n, r) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16, Math.PI / 2 - .62, 1.24, Math.PI / 2 - .56, 1.12), std({ map: texteTex(String(n), { c: '#fff3d6', bord: '#3a1604', ep: 26, taille: 200 }), transparent: true, roughness: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -30, polygonOffsetUnits: -60 })); m.userData.sansOmbre = 1; return m; }

// ---------- étang ----------
let texNen; export function creerNenuphar(r) {
  if (!texNen) { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), R = graine(8), g = x.createRadialGradient(256, 256, 10, 256, 256, 256); g.addColorStop(0, '#8fae4c'); g.addColorStop(.25, '#5f8d33'); g.addColorStop(.86, '#4a7a2c'); g.addColorStop(1, '#6d5a2c'); x.fillStyle = g; x.fillRect(0, 0, 512, 512); x.strokeStyle = 'rgba(178,205,110,.55)'; for (let i = 0; i < 22; i++) { const a = i / 22 * 6.28; x.lineWidth = 3; x.beginPath(); x.moveTo(256, 256); x.quadraticCurveTo(256 + Math.cos(a + .1) * 120, 256 + Math.sin(a + .1) * 120, 256 + Math.cos(a) * 250, 256 + Math.sin(a) * 250); x.stroke(); x.lineWidth = 1.4; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(256 + Math.cos(a) * 130, 256 + Math.sin(a) * 130); x.lineTo(256 + Math.cos(a + s * .12) * 245, 256 + Math.sin(a + s * .12) * 245); x.stroke(); } } for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(${R() < .5 ? '40,60,20' : '190,200,120'},${R() * .16})`; x.beginPath(); x.arc(R() * 512, R() * 512, R() * 7, 0, 7); x.fill(); } texNen = new THREE.CanvasTexture(c); texNen.colorSpace = THREE.SRGBColorSpace; texNen.anisotropy = 8; }
  const pos = [0, 0, 0], uv = [.5, .5], ix = [], S = 56, A = 7, f = .17; for (let i = 1; i <= A; i++) for (let j = 0; j <= S; j++) { const a = f + j / S * (6.2832 - 2 * f), k = i / A, l = r * k * (1 + .018 * Math.sin(a * 6)); pos.push(Math.cos(a) * l, (k > .82 ? (k - .82) * .16 * r * (1 + .5 * Math.sin(a * 4)) : 0) + .003 * Math.sin(a * 5) * k, Math.sin(a) * l); uv.push(.5 + Math.cos(a) * k * .5, .5 + Math.sin(a) * k * .5); }
  for (let j = 0; j < S; j++) ix.push(0, 2 + j, 1 + j); for (let i = 0; i < A - 1; i++) for (let j = 0; j < S; j++) { const p = 1 + i * (S + 1) + j; ix.push(p, p + 1, p + S + 1, p + 1, p + S + 2, p + S + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, std({ map: texNen, roughness: .38, side: THREE.DoubleSide })), G = new THREE.Group(); m.castShadow = m.receiveShadow = true; m.rotation.y = Math.random() * 6; G.add(m); return G;
}
export function creerLotus(rose) {
  const pos = [], col = []; for (const [n, L, inc, w] of [[9, .085, 1.22, .030], [8, .078, .85, .028], [7, .066, .50, .024]]) for (let i = 0; i < n; i++) { const a = i / n * 6.28 + inc, P = (s, u, h) => { const o = Math.sin(inc) * s + .004, y = Math.cos(inc) * s + h; return [Math.cos(a) * o - Math.sin(a) * u, y, Math.sin(a) * o + Math.cos(a) * u]; }, q = [P(0, 0, 0), P(L * .5, -w, .004), P(L * .5, w, .004), P(L * .55, 0, -.006), P(L, 0, .012)]; for (const f of [[0, 3, 1], [0, 2, 3], [1, 3, 4], [3, 2, 4]]) for (const k of f) { pos.push(...q[k]); const b = k === 4 ? 1 : k ? .5 : 0; rose ? col.push(.92, mel(.78, .30, b), mel(.80, .46, b)) : col.push(.93, .93, mel(.74, .90, b)); } }
  const g = new THREE.Group(); g.add(new THREE.Mesh(geo(pos, col), std({ vertexColors: true, side: THREE.DoubleSide, roughness: .5 }))); const c = new THREE.Mesh(new THREE.SphereGeometry(.016, 12, 8), std({ color: 0xe8b52a, roughness: .8 })); c.position.y = .022; g.add(c); return ombrer(g);
}
export function creerRoseaux(l) { // l : [x, y, z, h]
  const n = l.length, R = graine(61), tige = new THREE.CylinderGeometry(.0045, .0075, 1, 6); tige.translate(0, .5, 0); const t = new THREE.InstancedMesh(tige, std({ color: 0x6f8a3a, roughness: .7 }), n), e = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.0165, .105, 4, 10), std({ color: 0x4a2611, roughness: .95 }), n);
  const p = [], ix = []; for (let i = 0; i <= 7; i++) { const k = i / 7, w = .5 * (1 - Math.pow(k, 2.2)); p.push(-w, k, k * k * .32, w, k, k * k * .32); if (i < 7) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } const gf = new THREE.BufferGeometry(); gf.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); gf.setIndex(ix); gf.computeVertexNormals(); const f = new THREE.InstancedMesh(gf, std({ side: THREE.DoubleSide, roughness: .6 }), n * 5), o = new THREE.Object3D(), c = new THREE.Color(); let q = 0;
  l.forEach(([x, y, z, h], i) => { const a = (R() - .5) * .10, b = (R() - .5) * .10; o.position.set(x, y, z); o.rotation.set(a, 0, b); o.scale.set(1, h, 1); o.updateMatrix(); t.setMatrixAt(i, o.matrix); const v = V(0, h - .07, 0).applyEuler(o.rotation); o.position.set(x + v.x, y + v.y, z + v.z); o.scale.setScalar(R() < .75 ? 1 : 0); o.updateMatrix(); e.setMatrixAt(i, o.matrix); for (let k = 0; k < 5; k++) { o.position.set(x + (R() - .5) * .05, y, z + (R() - .5) * .05); o.rotation.set(R() * .25, R() * 6.28, 0); o.scale.set(.013 + R() * .010, h * (.65 + R() * .5), h * (.5 + R() * .7)); o.updateMatrix(); f.setMatrixAt(q, o.matrix); const w = .75 + R() * .5; f.setColorAt(q++, c.setRGB(.17 * w, .33 * w, .07 * w)); } });
  const g = new THREE.Group(); for (const m of [t, e, f]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); } return g;
}
export function creerEau(rx, rz) {
  const N = 256, d = new Uint8Array(N * N * 4), h = (x, y) => { let s = 0; for (const [a, b, k, f] of [[1, 2, 1, 0], [3, -1, .7, 1], [-2, 4, .5, 2], [5, 3, .35, 4], [-6, 5, .28, 1.3], [8, -7, .2, 2.2], [11, 6, .12, .4]]) s += Math.sin((x * a + y * b) / N * 6.28318 + f) * k; return s; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = h(i + 1, j) - h(i - 1, j), b = h(i, j + 1) - h(i, j - 1), k = (j * N + i) * 4; d[k] = 128 - a * 170; d[k + 1] = 128 - b * 170; d[k + 2] = 255; d[k + 3] = 255; } const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ color: 0x23352a, roughness: .05, metalness: .0, normalMap: t, normalScale: new THREE.Vector2(.16, .16), transparent: true, opacity: .74, envMapIntensity: 1.25, depthWrite: false });
  m.onBeforeCompile = s => { s.uniforms.temps = U.temps; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float temps;').replace('#include <normal_fragment_maps>', `vec3 mapN=(texture2D(normalMap,vNormalMapUv*1.0+vec2(temps*0.011,temps*0.007)).xyz+texture2D(normalMap,vNormalMapUv*2.3+vec2(-temps*0.017,temps*0.013)).xyz)-1.0; mapN.xy*=normalScale; normal=normalize(tbn*mapN);`).replace('#include <opaque_fragment>', 'float fr=pow(1.0-saturate(dot(normalize(vViewPosition),normal)),2.2); diffuseColor.a=mix(0.60,0.97,fr);\n#include <opaque_fragment>'); };
  const g = new THREE.CircleGeometry(1, 72); g.rotateX(-Math.PI / 2); g.scale(rx, 1, rz); const u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) * .42, p.getZ(i) * .42); const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.renderOrder = 2; return o;
}
export const onde = () => { const m = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .5, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = 3; m.userData.sansOmbre = 1; return m; };

// anneau de lumière posé au sol autour d'une bonne réponse
let tHalo; export function halo(r) { if (!tHalo) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 70, 128, 128, 126); g.addColorStop(0, 'rgba(255,214,90,0)'); g.addColorStop(.62, 'rgba(255,214,90,.95)'); g.addColorStop(.74, 'rgba(255,236,170,1)'); g.addColorStop(1, 'rgba(255,200,60,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); tHalo = new THREE.CanvasTexture(c); tHalo.colorSpace = THREE.SRGBColorSpace; } const m = new THREE.Mesh(new THREE.PlaneGeometry(2.5 * r, 2.5 * r), new THREE.MeshBasicMaterial({ map: tHalo, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 })); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; m.userData.sansOmbre = 1; return m; }
// souche fraîchement coupée : écorce et cernes
let tCer; export function creerSouche(r, h, bois, boisN) {
  if (!tCer) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), R = graine(19); x.fillStyle = '#c79b64'; x.fillRect(0, 0, 256, 256); for (let i = 34; i > 0; i--) { const q = i / 34 * 122 + R() * 2; x.strokeStyle = `rgba(110,68,30,${.25 + R() * .45})`; x.lineWidth = 1 + R() * 1.6; x.beginPath(); for (let a = 0; a <= 6.3; a += .12) { const l = q * (1 + .035 * Math.sin(a * 3 + 1) + .015 * Math.sin(a * 7)); a ? x.lineTo(130 + Math.cos(a) * l, 126 + Math.sin(a) * l) : x.moveTo(130 + l, 126); } x.stroke(); } for (let i = 0; i < 7; i++) { const a = R() * 6.28; x.strokeStyle = 'rgba(70,40,18,.7)'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(130, 126); x.lineTo(130 + Math.cos(a) * (50 + R() * 70), 126 + Math.sin(a) * (50 + R() * 70)); x.stroke(); } tCer = new THREE.CanvasTexture(c); tCer.colorSpace = THREE.SRGBColorSpace; }
  const G = graine(r * 997 | 0), g = new THREE.Group(), S = 44, A = 7, p = [], u = [], ix = [], rr = a => r * (1 + .05 * Math.sin(a * 3 + r * 40) + .03 * Math.sin(a * 8)); for (let i = 0; i <= A; i++) for (let j = 0; j <= S; j++) { const k = i / A, a = j / S * 6.28318, pied = Math.pow(1 - k, 3) * .30 * (1 + .6 * Math.sin(a * 5 + 1)), l = rr(a) * (1 + pied) * (1 + .018 * Math.sin(a * 23)); p.push(Math.cos(a) * l, k * h, Math.sin(a) * l); u.push(j / S * 3, k * h * 2.2); } for (let i = 0; i < A; i++) for (let j = 0; j < S; j++) { const q = i * (S + 1) + j; ix.push(q, q + S + 1, q + 1, q + 1, q + S + 1, q + S + 2); }
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); b.setIndex(ix); b.computeVertexNormals(); g.add(new THREE.Mesh(b, std({ map: bois, normalMap: boisN, normalScale: new THREE.Vector2(2.4, 2.4), color: 0x7b5f46, roughness: .95 })));
  const q = [0, h, 0], v = [.5, .5], iy = []; for (let j = 0; j <= S; j++) { const a = j / S * 6.28318; q.push(Math.cos(a) * rr(a), h, Math.sin(a) * rr(a)); v.push(.5 + Math.cos(a) * .47, .5 + Math.sin(a) * .47); if (j) iy.push(0, j + 1, j); } const d = new THREE.BufferGeometry(); d.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); d.setAttribute('uv', new THREE.Float32BufferAttribute(v, 2)); d.setIndex(iy); d.computeVertexNormals(); g.add(new THREE.Mesh(d, std({ map: tCer, roughness: .8 }))); g.rotation.y = G() * 6; return ombrer(g);
}

// ---------- formes en bois ----------
export function forme(n, r) {
  const s = new THREE.Shape(), poly = l => { l.forEach(([x, y], i) => i ? s.lineTo(x * r, y * r) : s.moveTo(x * r, y * r)); s.closePath(); return s; };
  if (n === 'rond') { s.absarc(0, 0, r, 0, Math.PI * 2); return s; } if (n === 'carré') return poly([[-.88, -.88], [.88, -.88], [.88, .88], [-.88, .88]]); if (n === 'triangle') return poly([[-1.02, -.78], [1.02, -.78], [0, 1.0]]); if (n === 'rectangle') return poly([[-1.12, -.62], [1.12, -.62], [1.12, .62], [-1.12, .62]]);
  if (n === 'étoile') return poly(Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? .50 : 1.12; return [Math.cos(a) * q, Math.sin(a) * q]; }));
  s.moveTo(0, -r * .98); s.bezierCurveTo(-r * 1.6, -r * .05, -r * 1.15, r * 1.12, -r * .5, r * .95); s.bezierCurveTo(-r * .2, r * .90, 0, r * .68, 0, r * .48); s.bezierCurveTo(0, r * .68, r * .2, r * .90, r * .5, r * .95); s.bezierCurveTo(r * 1.15, r * 1.12, r * 1.6, -r * .05, 0, -r * .98); return s; // cœur
}
export function extruder(s, e, mat, b = .004) { const g = new THREE.ExtrudeGeometry(s, { depth: e - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3, curveSegments: 40 }); g.translate(0, 0, b - e / 2); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 1.3, u.getY(i) * 1.3); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; }
export { ombrer };
