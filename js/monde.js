// Le décor : ciel, lumière, sol, herbe, paille, poulailler et accessoires.
import * as THREE from 'three';

export const U = { temps: { value: 0 }, vent: { value: 1 } };

// ---------- hasard reproductible et bruit ----------
export function graine(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function bruit(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v;
}
const lisse = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

export const COOP_Z = -0.6;           // décalage du poulailler
// 1 = terre battue, 0 = herbe
export function terre(x, z) {
  const n = bruit(x * 1.7 + 9, z * 1.7 + 3) * .55 + bruit(x * 4.9, z * 4.9) * .3 + bruit(x * 13, z * 13) * .15;
  const dx = x / 2.0, dz = (z - 1.75) / 1.25, d = Math.sqrt(dx * dx + dz * dz);
  const cx = Math.max(0, Math.abs(x) - .75), cz = Math.max(0, Math.abs(z - COOP_Z) - 1.15), c = Math.hypot(cx, cz);
  return Math.max(1 - lisse(.62, 1.12, d + (n - .5) * .75), 1 - lisse(.05, .42, c + (n - .5) * .5));
}

// ---------- ciel : 3 photos (jour, coucher, nuit) mélangées ----------
const GLSL_CIEL = `
uniform sampler2D cJour, cSoir, cNuit; uniform vec3 poids; uniform vec3 teinte;
vec3 decode(vec3 c){ c=pow(c,vec3(2.2)); return c/max(1.0-c,vec3(0.02)); }
vec3 ciel(vec3 d){
  vec2 uv=vec2(atan(d.z,d.x)*0.15915494+0.5, asin(clamp(d.y,-1.0,1.0))*0.31830989+0.5);
  vec3 c=vec3(0.0);
  if(poids.x>0.001) c+=decode(texture2D(cJour,uv).rgb)*poids.x;
  if(poids.y>0.001) c+=decode(texture2D(cSoir,uv).rgb)*poids.y;
  if(poids.z>0.001) c+=decode(texture2D(cNuit,uv).rgb)*poids.z;
  return c*teinte;
}`;

export function creerCiel(tex, renderer) {
  const uni = { cJour: { value: tex.cielJour }, cSoir: { value: tex.cielSoir }, cNuit: { value: tex.cielNuit }, poids: { value: new THREE.Vector3(1, 0, 0) }, teinte: { value: new THREE.Color(1, 1, 1) } };
  const mat = new THREE.ShaderMaterial({
    uniforms: uni, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.0); gl_Position=p.xyww; }',
    fragmentShader: GLSL_CIEL + 'varying vec3 vD; void main(){ gl_FragColor=vec4(ciel(normalize(vD)),1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
  });
  const boule = new THREE.Mesh(new THREE.SphereGeometry(40, 48, 24), mat);
  boule.renderOrder = -10; boule.frustumCulled = false;
  // éclairage d'ambiance tiré du même ciel
  const pm = new THREE.PMREMGenerator(renderer), s2 = new THREE.Scene(), b2 = new THREE.Mesh(boule.geometry, mat); b2.frustumCulled = false; s2.add(b2);
  let rt = null;
  return { boule, uni, ambiance() { const n = pm.fromScene(s2, 0.02, .1, 100); if (rt) rt.dispose(); rt = n; return n.texture; } };
}

// ---------- sol ----------
// o : { terre(x,z), haut(x,z), humide(x,z), carte, normale, ech } — sans rien, c'est la cour
export function creerSol(tex, ciel, o = {}) {
  const T0 = o.terre || terre, carte = o.carte || tex.terre, normale = o.normale || tex.terreN, ech = (o.ech || .55).toFixed(3);
  const N = 512, T = 16, d = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i / N - .5) * T, z = (j / N - .5) * T, k = (j * N + i) * 4;
    d[k] = 255 * T0(x, z); d[k + 2] = o.humide ? 255 * o.humide(x, z) : 0; d[k + 1] = 255 * (bruit(x * .5 + 40, z * .5) * .6 + bruit(x * 2 + 7, z * 2) * .4); d[k + 3] = 255;
  }
  const masque = new THREE.DataTexture(d, N, N); masque.magFilter = masque.minFilter = THREE.LinearFilter; masque.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({ map: tex.herbe, normalMap: tex.herbeN, roughness: .95, normalScale: new THREE.Vector2(.9, .9) });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, ciel.uni, { masque: { value: masque }, tMap: { value: carte }, tNor: { value: normale } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=(modelMatrix*vec4(position,1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vM; uniform sampler2D masque,tMap,tNor; float kT,kH;\n' + GLSL_CIEL)
      .replace('#include <map_fragment>', `
        vec4 mq=texture2D(masque,vM.xz/${T.toFixed(1)}+0.5); kT=mq.r; kH=mq.b; if(max(abs(vM.x),abs(vM.z))>${(T / 2 - .1).toFixed(1)}) kT=kH=0.0;
        vec3 hA=texture2D(map,vMapUv).rgb, hB=texture2D(map,vMapUv*0.37+0.3).rgb; vec3 he=mix(hA,hB,0.45)*(0.62+0.5*mq.g);
        vec3 te=texture2D(tMap,vec2(vM.x,-vM.z)*${ech}).rgb*(0.82+0.3*mq.g);
        float hT=dot(te,vec3(0.6)); kT=smoothstep(0.18,0.82,kT+(hT-0.2)*0.6*(1.0-abs(kT*2.0-1.0)));
        diffuseColor.rgb*=mix(he,te,kT)*(1.0-0.55*kH);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,0.38,kH);')
      .replace('#include <normal_fragment_maps>', `
        vec3 mapN=mix(texture2D(normalMap,vNormalMapUv).xyz,texture2D(tNor,vec2(vM.x,-vM.z)*${ech}).xyz,kT)*2.0-1.0; mapN.xy*=normalScale;
        normal=normalize(tbn*mapN);`)
      .replace('#include <opaque_fragment>', `
        float loin=smoothstep(15.0,24.0,length(vM.xz));
        if(loin>0.0){ outgoingLight=mix(outgoingLight,ciel(normalize(vM-vec3(0.0,1.75,0.0))),loin); }
        #include <opaque_fragment>`);
  };
  let g; if (o.haut) { // grille polaire : serrée au centre, large au loin
    const S = 128, A = 74, q = [0, 0, 0], ix = []; for (let i = 1; i <= A; i++) { const r = i <= 60 ? i / 60 * 6.6 : 6.6 + Math.pow((i - 60) / 14, 1.8) * 32.4; for (let j = 0; j < S; j++) { const a = (j + (i % 2) * .5) / S * 6.28318; q.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
    for (let j = 0; j < S; j++) ix.push(0, 1 + (j + 1) % S, 1 + j); for (let i = 0; i < A - 1; i++) for (let j = 0; j < S; j++) { const a = 1 + i * S + j, b = 1 + i * S + (j + 1) % S, c = a + S, e = b + S; if (i % 2) ix.push(a, b, c, b, e, c); else ix.push(a, e, c, a, b, e); }
    for (let i = 0; i < q.length; i += 3) q[i + 1] = o.haut(q[i], q[i + 2]); g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(q.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals();
  } else { g = new THREE.CircleGeometry(39, 64); g.rotateX(-Math.PI / 2); }
  const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * .45, -p.getZ(i) * .45);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}

// ---------- herbe ----------
export function creerHerbe(max, o0 = {}) {
  const T0 = o0.terre || terre, cour = !o0.terre;
  const seg = 3, pos = [], nor = [], col = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, w = .5 * (1 - t * t * .96), b = t * t * .42, c = .30 + .78 * t;
    if (i < seg) { pos.push(-w, t, b, w, t, b); nor.push(-.35, .9, .3, .35, .9, .3); col.push(c * (.85 + .3 * t), c, c * .8, c * (.85 + .3 * t), c, c * .8); }
    else { pos.push(0, t, b); nor.push(0, .9, .3); col.push(c * 1.15, c, c * .8); }
  }
  for (let i = 0; i < seg - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const a = (seg - 1) * 2; idx.push(a, a + 1, a + 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .62, metalness: 0, envMapIntensity: .75 });
  mat.onBeforeCompile = s => {
    s.uniforms.temps = U.temps; s.uniforms.vent = U.vent;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float temps, vent;')
      // les brins gardent une normale presque verticale, comme une vraie pelouse
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(normal.x*0.5,normal.y,normal.z*0.5);')
      .replace('#include <project_vertex>', `
        vec4 mv=instanceMatrix*vec4(transformed,1.0); vec2 ox=instanceMatrix[3].xz; float k=position.y*position.y;
        float r=sin(temps*1.3+ox.x*0.9+ox.y*0.6)*0.6+sin(temps*2.9+ox.x*3.1-ox.y*2.3)*0.25;
        mv.x+=k*r*0.028*vent; mv.z+=k*r*0.016*vent; vec4 mvPosition=viewMatrix*modelMatrix*mv; gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);');
  };
  const m = new THREE.InstancedMesh(g, mat, max), o = new THREE.Object3D(), c = new THREE.Color(), R = graine(11);
  let n = 0, essais = 0;
  while (n < max && essais++ < max * 6) {
    const loinQ = R() < .24, r = loinQ ? 7 + R() * 13 : Math.pow(R(), .60) * 7.6, t = R() * 6.2832, x = Math.cos(t) * r, z = Math.sin(t) * r + .5;
    if (o0.sauf && o0.sauf(x, z)) continue; const k = r < 8 ? T0(x, z) : 0, q = bruit(x * 1.3 + 5, z * 1.3), e = bruit(x * .55 + 90, z * .55 + 20);
    if (k > .24 + R() * .36 || (cour && Math.abs(x) < .72 && Math.abs(z - COOP_Z) < 1.1) || (loinQ && z > 6)) continue;
    const dehors = cour ? Math.max(Math.abs(x) - 3.25, -2.9 - z) : o0.haute ? o0.haute(x, z) : -1, bord = lisse(-.35, .7, dehors), l = loinQ ? 1.7 + r * .12 : 1 + r * .10;
    const ht = (.034 + .045 * q + .062 * R() * (.4 + q)) * (1 - k * .8) * (loinQ ? 1.5 : 1) + bord * (.05 + .16 * e * R());
    o.position.set(x, (o0.haut ? o0.haut(x, z) : 0) - .006, z); o.rotation.set((R() - .5) * .6, R() * 6.2832, (R() - .5) * .45);
    o.scale.set((.0070 + .0062 * R()) * l, ht * 1.35, ht * (.6 + 1.1 * R())); o.updateMatrix(); m.setMatrixAt(n, o.matrix);
    const sec = R() < .06 + .12 * (1 - e), v = .8 + .45 * R();
    if (sec) c.setRGB(.50 * v, .42 * v, .17 * v); else c.setRGB((.19 + .10 * e) * v, (.36 + .06 * q) * v, (.055 + .03 * R()) * v);
    m.setColorAt(n, c); n++;
  }
  m.count = n; m.userData.plein = n; m.receiveShadow = true; m.frustumCulled = false; return m;
}

// ---------- paille ----------
export function creerPaille(lieux) {
  const total = lieux.reduce((s, l) => s + l.n, 0);
  const g = new THREE.BoxGeometry(1, 1, 1, 3, 1, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (p.getX(i) ** 2) * -3.0);
  const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: .7 }), total), o = new THREE.Object3D(), c = new THREE.Color(), R = graine(21); let i = 0;
  for (const l of lieux) for (let k = 0; k < l.n; k++) {
    let x, z; if (l.r) { const a = R() * 6.283, d = Math.sqrt(R()) * l.r; x = l.x + Math.cos(a) * d; z = l.z + Math.sin(a) * d; } else { x = l.x + (R() - .5) * l.w; z = l.z + (R() - .5) * l.d; }
    const lo = (l.lo || .1) * (.5 + R() * .9);
    o.position.set(x, l.y + R() * (l.h || .006), z); o.rotation.set((R() - .5) * .5, R() * 6.283, (R() - .5) * (l.pente || .22)); o.scale.set(lo, .0022, .0026 + R() * .002); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    const v = .55 + R() * .6; c.setRGB(.72 * v, .52 * v, .20 * v); m.setColorAt(i, c); i++;
  }
  m.receiveShadow = true; m.frustumCulled = false; return m;
}

// ---------- poulailler et clôture ----------
export function habiller(ferme, tex) {
  const std = o => new THREE.MeshStandardMaterial(o);
  const M = {
    siding: std({ map: tex.bardage, normalMap: tex.bardageN, roughnessMap: tex.bardageR, roughness: 1, side: THREE.DoubleSide }),
    wood: std({ map: tex.bois, normalMap: tex.boisN, color: new THREE.Color(1.5, 1.5, 1.5), roughness: .82, vertexColors: true, side: THREE.DoubleSide, normalScale: new THREE.Vector2(.8, .8) }),
    metal: std({ map: tex.tole, roughness: .42, metalness: .75, side: THREE.DoubleSide, envMapIntensity: 1.1 }),
    plastic: std({ color: 0x1c1f22, roughness: .6 }),
    glass: std({ color: 0xcfe3ea, roughness: .06, metalness: 0, transparent: true, opacity: .16, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false }),
    inside: std({ color: 0x222222 })
  };
  // grillage à poules (hexagones)
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 222 * 2; const x = cv.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 7; const s = 256 / 3;
  for (let j = -1; j < 5; j++) for (let i = -1; i < 3; i++) { const cx = i * s * 1.5, cy = (j + (i & 1 ? .5 : 0)) * 148 * 1.0; x.beginPath(); x.moveTo(cx - s, cy); x.lineTo(cx - s / 2, cy - 74); x.lineTo(cx + s / 2, cy - 74); x.lineTo(cx + s, cy); x.stroke(); }
  const gt = new THREE.CanvasTexture(cv); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(9, 7.5); gt.anisotropy = 4;
  M.wire = std({ color: 0x9aa0a2, alphaMap: gt, transparent: true, opacity: .85, roughness: .5, metalness: .6, side: THREE.DoubleSide, depthWrite: false });
  ferme.traverse(o => {
    if (!o.isMesh) return; const n = o.material.name, base = o.parent && o.parent.name === 'coop' || o.name.startsWith('coop');
    o.material = M[n] || M.wood;
    if (base && o.geometry.attributes.uv1) { o.material = o.material.clone(); o.material.aoMap = tex.ombres; o.material.aoMap.channel = 1; o.material.aoMapIntensity = 1; }
    o.castShadow = n !== 'glass' && n !== 'wire'; o.receiveShadow = n !== 'glass';
  });
}

// ---------- arbres lointains (vraies photos d'arbre détourées) ----------
export function creerArbres(tex) {
  const g = new THREE.Group(); g.userData.mats = [];
  const R = graine(17), pose = (t, x, z, h, f, bas) => {
    const mat = new THREE.MeshBasicMaterial({ map: t, alphaTest: .42, alphaToCoverage: true, side: THREE.DoubleSide }); mat.userData.v = .8 + R() * .4; g.userData.mats.push(mat);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(h, h), mat); m.scale.x = f * (.95 + R() * .35); m.position.set(x, h * .478 - bas, z); m.userData.arbre = 1; g.add(m);
  };
  pose(tex.arbre0, -5.6, -6.0, 5.6, 1, 0); pose(tex.arbre1, 7.4, -5.0, 5.2, 1, 0);
  for (let i = 0; i < 21; i++) { const a = -Math.PI / 2 + ((i + R() * .8) / 21 - .5) * 4.3, d = 13.5 + R() * 6, buisson = i % 3 === 1, h = buisson ? 3.4 + R() * 1.5 : 5.2 + R() * 3; pose(R() < .5 ? tex.arbre0 : tex.arbre1, Math.cos(a) * d, Math.sin(a) * d, h, R() < .5 ? -1 : 1, buisson ? h * .32 : .05); }
  // haie basse qui ferme l'horizon
  for (let i = 0; i < 26; i++) { const a = -Math.PI / 2 + ((i + R() * .5) / 26 - .5) * 4.5, h = 5 + R() * 1.4; pose(i % 2 ? tex.arbre1 : tex.arbre0, Math.cos(a) * 22.5, Math.sin(a) * 22.5, h, R() < .5 ? -1.15 : 1.15, h * .50); }
  return g;
}

// ---------- œuf ----------
let geoOeuf;
export function creerOeuf(couleur) {
  if (!geoOeuf) { const p = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * Math.PI, y = -Math.cos(a), r = Math.sin(a) * (1 - .14 * y) * .76; p.push(new THREE.Vector2(Math.max(r, 0), y)); } geoOeuf = new THREE.LatheGeometry(p, 36); geoOeuf.scale(.036, .036, .036); }
  const m = new THREE.Mesh(geoOeuf, new THREE.MeshPhysicalMaterial({ color: couleur, roughness: .42, sheen: .3, sheenRoughness: .6, clearcoat: .12, clearcoatRoughness: .5, map: texOeuf() }));
  m.castShadow = m.receiveShadow = true; return m;
}
let tO; function texOeuf() {
  if (tO) return tO; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), R = graine(3); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(120,70,40,${.03 + R() * .12})`; x.beginPath(); x.arc(R() * 256, R() * 256, .4 + R() * R() * 2.2, 0, 7); x.fill(); }
  tO = new THREE.CanvasTexture(c); tO.colorSpace = THREE.SRGBColorSpace; return tO;
}

// ---------- ombre douce de contact ----------
let tB; export function ombreContact(r) {
  if (!tB) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(.45, 'rgba(0,0,0,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); tB = new THREE.CanvasTexture(c); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * r, 2 * r), new THREE.MeshBasicMaterial({ map: tB, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -Math.PI / 2; m.renderOrder = 1; return m;
}

// ---------- botte de foin ----------
export function creerBotte(tex, w, h, d, n = 3000) {
  const g = new THREE.Group(), R = graine(33);
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#6b4c1c'; x.fillRect(0, 0, 512, 512); x.lineCap = 'round';
  for (let i = 0; i < 5200; i++) { const a = (R() - .5) * 1.5, l = 12 + R() * 46, px = R() * 560 - 24, py = R() * 560 - 24, v = R(); x.strokeStyle = `rgba(${116 + v * 112 | 0},${90 + v * 98 | 0},${44 + v * 66 | 0},.9)`; x.lineWidth = .8 + R() * 1.8; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d, 10, 6, 6), new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 3, roughness: .9 })), p = b.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) { const X = p.getX(i) / w * 2, Y = p.getY(i) / h * 2, Z = p.getZ(i) / d * 2, k = 1 - .035 * (Math.pow(Math.abs(X * Y), 6) + Math.pow(Math.abs(Y * Z), 6) + Math.pow(Math.abs(X * Z), 6)), l = 1 - .035 * Math.exp(-(((Math.abs(X) - .45) / .06) ** 2)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * l, p.getZ(i) * k * l); } b.geometry.computeVertexNormals(); b.castShadow = b.receiveShadow = true; g.add(b);
  const s = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .72 }), n), o = new THREE.Object3D(), cc = new THREE.Color();
  for (let i = 0; i < n; i++) { const f = R(), l = .05 + R() * .10, a = (R() - .5) * 2.4, u = R() - .5, v = R() - .5, q = (R() - .3) * .010; o.rotation.set(0, 0, 0);
    if (f < .42) { o.position.set(u * w, h / 2 + q, v * d); o.rotation.set(0, a, (R() - .5) * .25); } else if (f < .75) { o.position.set(u * w, v * h, (R() < .5 ? -1 : 1) * (d / 2 + q)); o.rotation.set(0, (R() - .5) * .25, a); } else { o.position.set((R() < .5 ? -1 : 1) * (w / 2 + q), u * h, v * d); o.rotation.set(a, Math.PI / 2, 0, 'YXZ'); }
    o.scale.set(l, .0024, .0030); o.updateMatrix(); o.rotation.order = 'XYZ'; s.setMatrixAt(i, o.matrix); const k = .5 + R() * .7; s.setColorAt(i, cc.setRGB(.70 * k, .55 * k, .27 * k)); }
  s.receiveShadow = true; s.castShadow = true; g.add(s);
  for (const X of [-.225, .225]) { const f = new THREE.Mesh(new THREE.BoxGeometry(.006, h * .985, d * .985), new THREE.MeshStandardMaterial({ color: 0xb35a1e, roughness: .8 })); f.position.x = X * w; f.scale.set(1, 1, 1); g.add(f); }
  return g;
}

// ---------- petits modèles des nouvelles tâches ----------
let geoCrotte; export function creerCrotte(R) {
  const g = new THREE.Group();
  if (!geoCrotte) { // un seul boudin enroulé qui s'amincit jusqu'à la pointe
    const pts = [], n = 90; for (let i = 0; i <= n; i++) { const u = i / n, a = u * 6.283 * 2.7, r = .040 * Math.pow(1 - u, .75); pts.push(new THREE.Vector3(Math.cos(a) * r, .013 + .070 * Math.pow(u, 1.15) + (u > .93 ? (u - .93) * .16 : 0), Math.sin(a) * r)); }
    const t = new THREE.CatmullRomCurve3(pts); geoCrotte = new THREE.TubeGeometry(t, 200, 1, 14); const p = geoCrotte.attributes.position, c = [], q = new THREE.Vector3(), col = 15;
    for (let i = 0; i < p.count; i++) { const u = Math.floor(i / col) / 200; t.getPointAt(u, q); const r = .0175 * (1 - .72 * u) * Math.min(1, u * 14 + .25) * Math.min(1, (1 - u) * 16 + .05) * (1 + .20 * (bruit(u * 60, (i % col) * .7) - .5)); p.setXYZ(i, q.x + (p.getX(i) - q.x) * r, q.y + (p.getY(i) - q.y) * r * .92, q.z + (p.getZ(i) - q.z) * r); const b = Math.max(0, (u - .86) / .14), v = .8 + .5 * bruit(u * 40, i % col); c.push(mix3(.155 * v, .80, b), mix3(.085 * v, .76, b), mix3(.030 * v, .64, b)); }
    geoCrotte.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); geoCrotte.computeVertexNormals();
  }
  const o = new THREE.Mesh(geoCrotte, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .45, clearcoat: .5, clearcoatRoughness: .35 })); o.castShadow = o.receiveShadow = true; o.rotation.y = R() * 6.28; g.add(o); const s = ombreContact(.075); s.position.y = .004; g.add(s); return g;
}
const mix3 = (a, b, t) => a + (b - a) * t;
export function creerVer() {
  const pts = []; for (let i = 0; i <= 10; i++) pts.push(new THREE.Vector3((i / 10 - .5) * .17, 0, 0)); const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, .0095, 10), p = g.attributes.position, c = [];
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / .17 + .5, k = Math.min(1, Math.min(u, 1 - u) * 9 + .12), a = .88 + .12 * Math.sin(u * 170); p.setY(i, p.getY(i) * k * a); p.setZ(i, p.getZ(i) * k * a); const b = u > .60 && u < .74 ? 1.18 : 1; c.push(.72 * b, .33 * b, .27 * b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals();
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .3, clearcoat: .7, clearcoatRoughness: .25 });
  m.onBeforeCompile = s => { s.uniforms.temps = U.temps; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float temps;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z+=sin(position.x*46.0+temps*7.0)*0.016; transformed.y+=0.010+max(0.0,sin(position.x*30.0-temps*5.0))*0.016;'); };
  const o = new THREE.Mesh(g, m); o.castShadow = true; return o;
}
// œuf qui se fendille puis s'ouvre en deux coquilles
const fissures = [];
export function creerCoquille(couleur) {
  if (!fissures.length) for (let n = 0; n < 4; n++) { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'), R = graine(41); x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 256); for (let i = 0; i < 1100; i++) { x.fillStyle = `rgba(120,70,40,${.03 + R() * .10})`; x.beginPath(); x.arc(R() * 512, R() * 256, .4 + R() * R() * 2, 0, 7); x.fill(); }
      x.strokeStyle = '#2b190c'; x.lineJoin = 'round'; x.lineWidth = 3.2; x.beginPath(); const pas = 14, T = Math.round(512 / pas); let y0 = 0; for (let i = 0; i <= T; i++) { const y = 108 + (i % 2 ? -1 : 1) * (6 + R() * 13); if (n && (i / T) < n / 3 + .001) i ? x.lineTo(i * pas, y) : x.moveTo(0, y); else y0 = y; if (n > 1 && R() < .30 && i / T < n / 3) { x.moveTo(i * pas, y); x.lineTo(i * pas + (R() - .5) * 26, y + (R() < .5 ? -1 : 1) * (16 + R() * 20)); x.moveTo(i * pas, y); } } x.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; fissures.push(t); }
  const prof = (a, b) => { const p = []; for (let i = a; i <= b; i++) { const w = i / 28 * Math.PI, y = -Math.cos(w); p.push(new THREE.Vector2(Math.max(0, Math.sin(w) * (1 - .14 * y) * .76), y)); } return p; };
  const demi = (a, b, bord) => { const pr = prof(a, b), g = new THREE.LatheGeometry(pr, 40), p = g.attributes.position; for (let i = 0; i <= 40; i++) { const k = i * pr.length + (bord ? pr.length - 1 : 0); p.setY(k, p.getY(k) + (i % 2 ? .13 : -.09)); } g.computeVertexNormals(); g.scale(.052, .052, .052); return g; };
  const m = new THREE.MeshPhysicalMaterial({ color: couleur, roughness: .45, map: fissures[0] }), interieur = new THREE.MeshStandardMaterial({ color: couleur, roughness: .55, side: THREE.DoubleSide });
  const g = new THREE.Group(), pr = new THREE.LatheGeometry(prof(0, 28), 40); pr.scale(.052, .052, .052); const entier = new THREE.Mesh(pr, m), bas = new THREE.Mesh(demi(0, 16, true), interieur), haut = new THREE.Mesh(demi(16, 28, false), interieur); bas.visible = haut.visible = false;
  for (const o of [entier, bas, haut]) { o.castShadow = o.receiveShadow = true; g.add(o); }
  return { g, entier, bas, haut, fendre(n) { m.map = fissures[n]; }, ouvrir() { entier.visible = false; bas.visible = haut.visible = true; } };
}
// poussin duveteux : 2 600 brins de duvet plantés sur un petit corps
let modelePoussin;
export function creerPoussin() {
  if (!modelePoussin) {
    const R = graine(77), n = 5200, b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, 0, 1, 0, 0, 0, -.5, 0, 0, .5, 0, 1, 0], 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    const duvet = new THREE.InstancedMesh(b, new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide }), n); duvet.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); };
    const parts = [[0, .052, -.004, .035, .032, .044, 3050], [0, .096, .026, .0245, .0235, .0245, 1650], [-.033, .054, -.004, .008, .017, .026, 250], [.033, .054, -.004, .008, .017, .026, 250]], o = new THREE.Object3D(), c = new THREE.Color(), haut = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(); let i = 0; const modele = new THREE.Group();
    const peau = new THREE.MeshStandardMaterial({ color: 0xf2ad34, roughness: .95 });
    for (const [x, y, z, a, bb, cc, k] of parts) { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), peau); s.scale.set(a, bb, cc); s.position.set(x, y, z); s.castShadow = true; modele.add(s);
      for (let j = 0; j < k; j++) { const u = R() * 2 - 1, t = R() * 6.283, r = Math.sqrt(1 - u * u); d.set(r * Math.cos(t), u, r * Math.sin(t)); o.position.set(x + d.x * a, y + d.y * bb, z + d.z * cc); if (z > 0 && d.z > .86 && Math.abs(d.x) < .32) { d.multiplyScalar(.2); } d.x /= a * 28; d.y = d.y / (bb * 28) - .55 - R() * .3; d.z = d.z / (cc * 28) - .75 - R() * .3; d.x += (R() - .5) * .3; d.normalize(); o.quaternion.setFromUnitVectors(haut, d); const l = .0070 + R() * .0070; o.scale.set(.0011, l, .0011); o.updateMatrix(); duvet.setMatrixAt(i, o.matrix); const v = .92 + R() * .16, dos = Math.max(0, d.y) * .10; c.setRGB((1.0 - dos * .5) * v, (.63 - dos * 1.2) * v, .17 * v); duvet.setColorAt(i++, c); } }
    duvet.receiveShadow = true; duvet.castShadow = false; duvet.frustumCulled = false; modele.add(duvet);
    const bec = new THREE.MeshStandardMaterial({ color: 0xe39a5c, roughness: .45 }), oeil = new THREE.MeshPhysicalMaterial({ color: 0x0a0706, roughness: .08, clearcoat: 1 });
    const B = new THREE.Mesh(new THREE.ConeGeometry(.0062, .015, 10), bec); B.scale.x = .8; B.rotation.x = Math.PI / 2 + .12; B.position.set(0, .093, .056); modele.add(B);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.0050, 14, 10), oeil); e.position.set(s * .0205, .1005, .0385); modele.add(e);
      const P = new THREE.Group(); P.name = 'patte' + s; P.position.set(s * .014, .028, 0); const j = new THREE.Mesh(new THREE.CylinderGeometry(.0024, .0022, .030, 6), bec); j.position.y = -.014; P.add(j); for (const a of [-.5, 0, .5]) { const q = new THREE.Mesh(new THREE.CylinderGeometry(.0017, .0010, .018, 5), bec); q.rotation.set(Math.PI / 2, 0, -a); q.position.set(Math.sin(a) * .008, -.0265, .007); P.add(q); } modele.add(P); }
    modelePoussin = modele;
  }
  return modelePoussin.clone();
}
let tBulle; export function texBulle() { if (tBulle) return tBulle; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 20, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,.05)'); g.addColorStop(.72, 'rgba(230,245,255,.16)'); g.addColorStop(.92, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.ellipse(44, 40, 11, 7, -.7, 0, 7); x.fill(); x.fillStyle = 'rgba(255,190,235,.35)'; x.beginPath(); x.ellipse(86, 88, 15, 8, -.7, 0, 7); x.fill(); tBulle = new THREE.CanvasTexture(c); tBulle.colorSpace = THREE.SRGBColorSpace; return tBulle; }
