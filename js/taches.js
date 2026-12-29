// Les dix tâches de la ferme. Chaque tâche dit : quoi faire, où regarder, quoi toucher, et comment ranger après.
import * as THREE from 'three';
import { COOP_Z, graine, creerPaille, creerOeuf, creerCrotte, creerVer, creerCoquille, creerPoussin, texBulle, ombreContact } from './monde.js';
import * as Son from './sons.js';
import { creerDefis } from './defis.js';
import { creerApprendre } from './apprendre.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), mel = (a, b, t) => a + (b - a) * t, borne = (x, a, b) => Math.min(b, Math.max(a, x));
const doux = k => k * k * (3 - 2 * k), rebond = k => k < .7 ? 1.12 * doux(k / .7) : 1 + .12 * Math.cos((k - .7) / .3 * Math.PI / 2);
const melange = l => l.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);

export function creerTaches(C) {
  const { scene, J, rig, jour, vers, poules, coq, monde, avancer, particule, plusTard, bulle, parler, COEUR, ECLAT, obj, poser } = C;
  // ---------- animations ----------
  let anims = []; const anim = (d, f, fin) => anims.push({ t: 0, d, f, fin });
  let tout = []; const ajoute = o => { scene.add(o); tout.push(o); return o; };          // retiré à la fin de la tâche
  let gene = []; const ecarter = (...l) => { for (const o of l) { monde.obstacles.push(o); gene.push(o); for (const p of poules) { if (p.fige || p.dort) continue; const x = p.pos.x - o[0], z = p.pos.z - o[1], d = Math.hypot(x, z) || .01, m = o[2] + .2; if (d < m) { p.pos.x = o[0] + x / d * m; p.pos.z = o[1] + z / d * m; } } } };
  const coeur = p => { const w = V(); p.tete(w); w.y += .14; particule(COEUR, w, 'coeur'); };

  // ---------- eau ----------
  const N = 150, gM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), new THREE.MeshPhysicalMaterial({ color: 0xcfe9f5, roughness: .04, transparent: true, opacity: .75, envMapIntensity: 1.6 }), N), o3 = new THREE.Object3D(), gouttes = [];
  o3.scale.setScalar(0); o3.updateMatrix(); for (let i = 0; i < N; i++) gM.setMatrixAt(i, o3.matrix); gM.frustumCulled = false; scene.add(gM); let gi = 0;
  const goutte = (p, vx, vy, vz, fond) => { gouttes.push({ i: gi, x: p.x, y: p.y, z: p.z, vx, vy, vz, fond }); gi = (gi + 1) % N; };
  const A = C.arrosoir, A0 = { p: A.position.clone(), r: A.rotation.clone() }; A.rotation.order = 'YXZ';
  // l'arrosoir vole au-dessus d'un point, verse, puis attend à côté
  const verser = (x, y, z, cap, fin) => {
    const a = A.position.clone(), ra = A.rotation.x, ya = A.rotation.y, dx = Math.sin(cap), dz = Math.cos(cap), b = V(x - dx * .25, y + .26, z - dz * .25); const loin = a.distanceTo(b) > .7; let der = 0;
    A.userData.vole = true; Son.pop(2);
    anim(loin ? .7 : .4, k => { const e = doux(k); A.position.lerpVectors(a, b, e); A.position.y += Math.sin(k * Math.PI) * (loin ? .35 : .08); A.rotation.set(mel(ra, 0, e), mel(ya, cap, e), 0); }, () => {
      Son.eau(1.1); anim(1.35, k => { const inc = k < .2 ? doux(k / .2) : k > .85 ? 1 - doux((k - .85) / .15) : 1; A.rotation.x = .82 * inc; if (inc > .75 && k - der > .012) { der = k; const s = A.localToWorld(V((Math.random() - .5) * .05, .152, .285)); goutte(s, dx * (.25 + Math.random() * .25) + (Math.random() - .5) * .10, -.2, dz * (.25 + Math.random() * .25) + (Math.random() - .5) * .10, y); } }, fin);
    });
  };
  // ---------- bulles de savon ----------
  const bulles = Array.from({ length: 46 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBulle(), transparent: true, depthWrite: false })); s.visible = false; s.userData.v = 0; scene.add(s); return s; });
  const savonner = (p, n) => { for (const s of bulles) { if (n <= 0) break; if (s.userData.v > 0) continue; n--; s.userData.v = 1; s.userData.t = .8 + Math.random() * .9; s.userData.r = .025 + Math.random() * .055; s.position.set(p.x + (Math.random() - .5) * .24, p.y + (Math.random() - .3) * .24, p.z + (Math.random() - .5) * .24); s.visible = true; } };
  // ---------- poussins qui suivent maman ----------
  const troupe = { l: [], trace: [], maman: poules[0] };
  const suivre = (dt, t) => {
    if (!troupe.l.length) return; const m = troupe.maman, T = troupe.trace, d0 = T[0]; if (!d0 || Math.hypot(m.pos.x - d0[0], m.pos.z - d0[2]) > .02) { T.unshift([m.pos.x, m.g.position.y, m.pos.z]); if (T.length > 90) T.pop(); }
    troupe.l.forEach((p, i) => {
      p.g.visible = !m.dort; if (p.libre) { p.g.position.y = p.y0 + Math.abs(Math.sin(t * 5 + i * 2)) * .008; return; }
      const c = T[Math.min(T.length - 1, 12 + i * 7)] || [m.pos.x, 0, m.pos.z], x = c[0] + Math.sin(i * 2.4) * .05, z = c[2] + Math.cos(i * 2.4) * .05, dx = x - p.g.position.x, dz = z - p.g.position.z, d = Math.hypot(dx, dz);
      if (d > .03) { const v = Math.min(1.1, .12 + d * 2.2) * dt; p.g.position.x += dx / d * Math.min(v, d); p.g.position.z += dz / d * Math.min(v, d); let e = Math.atan2(dx, dz) - p.g.rotation.y; e = Math.atan2(Math.sin(e), Math.cos(e)); p.g.rotation.y += e * Math.min(1, dt * 9); p.pas += dt * 22; p.marche = 1; } else p.marche = Math.max(0, p.marche - dt * 4);
      const s = Math.sin(p.pas) * p.marche; p.g.position.y = mel(p.g.position.y, c[1], Math.min(1, dt * 8)) + Math.abs(s) * .004; p.g.rotation.z = s * .10; p.g.children.forEach(q => { if (q.name === 'patte1') q.rotation.x = s * .7; if (q.name === 'patte-1') q.rotation.x = -s * .7; });
      if (Math.random() < dt * .10) Son.piou(.14);
    });
  };
  const PERCHES = [.47, -.62, .20, -.33, .74];
  const placerCoq = () => { coq.fixe = true; coq.endormi = false; coq.pos.set(-2.45, .745, -1.35); coq.cap = .75; coq.g.rotation.set(0, .75, 0); coq.ombre.visible = false; if (coq.anim !== 'Idle') coq.jouer('Idle', 0); };
  placerCoq();

  const T = {
    // 1 ─────────────────────────────────────────
    coq: {
      nom: 'Réveille le coq', ic: 'soleil', n: 3, h: -1, dit: 'Le coq dort encore. Touche-le pour le réveiller!', bravo: 'Cocorico! Bonjour, les poules!',
      debut() {
        C.porte.userData.but = 0; C.porte.userData.o = 0; Son.nuit(true); poules.forEach((p, i) => { p.reveiller(0, 0); p.percher(.12, .930, COOP_Z + PERCHES[i]); });
        coq.pos.set(2.30, .383, 1.30); coq.cap = -.15; coq.g.rotation.set(0, -.15, 0); coq.endormi = true; this.z = 0; vers({ az: .40, el: .06, d: 2.9, x: 1.78, y: .74, z: 1.05 }); rig.marge = .5;
      },
      cibles(add) { add(V(2.30, .68, 1.30), .36, () => { if (J.n >= 3) return; const n = J.n + 1; coq.endormi = false; jour.but = -1 + n / 3; jour.vit = .45; if (n < 3) { Son.coq(n); coq.jouer('Idle1', .15); anim(.5, k => { coq.g.rotation.z = Math.sin(k * 18) * .10 * (1 - k); }); plusTard(1.6, () => { if (J.n < 3) coq.endormi = true; }); } else { coq.chanter(); Son.coq(4); } avancer(); }, .5); },
      maj(dt) { this.z -= dt; if (coq.endormi && this.z < 0) { this.z = 1.5; particule('<svg viewBox="0 0 30 30"><path d="M6 5h18L7 25h18" fill="none" stroke="#fff6e2" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/></svg>', V(2.38, .98, 1.35), 'zzz'); } },
      aide: () => V(2.30, .75, 1.30),
      conclure(cb) {
        Son.nuit(false); jour.but = 0;
        plusTard(2.4, () => { C.porte.userData.but = 1; Son.porte(1.3); parler('Bonjour, les poules!'); vers({ az: .30, el: .16, d: 5.2, x: .1, y: .6, z: .8 }); });
        poules.forEach((p, i) => plusTard(3.3 + i * 1.0, () => { const a = i / 5 * 6.28 + .5; p.reveiller(0, C.RAMPE.haut - .4); p.etat = 'sort'; p.cap = 0; p.pos.y = .29; Son.cot(); p.parcours([[0, C.RAMPE.haut], [0, C.RAMPE.bas + .10], [Math.cos(a) * 1.25, 1.85 + Math.sin(a) * .7]], .62, () => { p.libreDeMur = false; p.etat = 'libre'; p.t = 1; }); }));
        plusTard(8.4, cb);
      },
      fin() { placerCoq(); C.porte.userData.but = 1; poules.forEach((p, i) => { if (p.dort || p.libreDeMur) { const a = i / 5 * 6.28 + .5; p.reveiller(Math.cos(a) * 1.25, 1.75 + Math.sin(a) * .75); } }); Son.nuit(false); }
    },
    // 2 ─────────────────────────────────────────
    eau: {
      nom: 'Remplis l\'eau', ic: 'goutte', n: 4, h: .4, dit: 'La cuve est vide! Touche l\'arrosoir pour verser de l\'eau.', bravo: 'Merci! Les poules avaient très soif.',
      debut() { this.niv(0); this.occ = false; vers({ az: .30, el: .32, d: 2.75, x: -1.45, y: .32, z: 1.30 }); rig.marge = .5; ecarter([-1.35, 1.35, .62], [-.6, 2.7, .5]); A.position.set(-1.05, 0, 1.62); A.rotation.set(0, -1.9, 0); },
      niv(k) { C.eau.position.y = mel(.045, .235, k); const s = mel(.86, 1, k); C.eau.scale.set(s, s, 1); },
      cibles(add) { const f = () => { if (this.occ || J.n >= 4) return; this.occ = true; J.attente = 0; const n = J.n; verser(-1.75, .30, 1.25, -Math.PI / 2, () => { this.occ = false; avancer(); }); anim(2.05, k => this.niv((n + borne((k - .5) / .5, 0, 1)) / 4)); }; add(A.position.clone().add(V(0, .12, 0)), .22, f, .5); add(V(-1.75, .15, 1.25), .26, f, .7); },
      aide: () => A.position.clone().add(V(0, .15, 0)),
      conclure(cb) {
        const a0 = A.position.clone(); anim(.7, k => { A.position.lerpVectors(a0, V(-.95, 0, 1.75), doux(k)); }); gene.forEach(o => monde.obstacles.splice(monde.obstacles.indexOf(o), 1)); gene = [];
        poules.slice(0, 4).forEach((p, i) => { const a = .1 + i * .72; p.etat = 'boit'; p.arret = .1; p.aller(-1.75 + Math.sin(a) * .52, 1.25 + Math.cos(a) * .52, .8, () => { p.cap = a + Math.PI; p.v = 0; p.picorer(); const it = setInterval(() => p.etat === 'boit' && p.picorer(), 950); setTimeout(() => { clearInterval(it); if (p.etat === 'boit') { p.etat = 'libre'; p.t = 1; coeur(p); } }, 3000); }); }); plusTard(4.6, cb);
      },
      fin() { this.niv(1); poules.forEach(p => { if (p.etat === 'boit') p.etat = 'libre'; }); }
    },
    // 3 ─────────────────────────────────────────
    crottes: {
      nom: 'Ramasse les crottes', ic: 'crotte', n: 6, h: .55, dit: 'Oh non, des crottes! Touche-les pour les ramasser.', bravo: 'Wow! La cour est toute propre!',
      debut() {
        const R = graine(Math.random() * 1e6 | 0); this.l = melange([[-1.0, 1.55], [-.45, 2.25], [.55, 1.75], [1.15, 1.45], [.75, 2.75], [-.75, 2.85], [1.45, 2.15], [-.35, 1.65]]).slice(0, 6).map(([x, z]) => { const g = ajoute(creerCrotte(R)); g.position.set(x, .004, z); g.scale.setScalar(2.0); return { g, x, z }; });
        const s = C.poser('wooden_bucket_01', .22, 0, 2.55, .4, .82); tout.push(s); C.pelle.visible = false; this.p = new THREE.Group(); const q = C.pelle.clone(); q.visible = true; q.position.set(0, .5, 0); q.rotation.set(0, Math.PI / 2, 0); this.p.add(q); this.p.position.set(1.9, .02, 2.3); this.p.rotation.set(0, 0, -.25); ajoute(this.p); ecarter([.22, 2.55, .16]);
        this.occ = 0; vers({ az: 0, el: .42, d: 3.9, x: .08, y: .16, z: 1.95 }); rig.marge = .6;
      },
      cibles(add) { for (const c of this.l) if (!c.ok) add(V(c.x, .06, c.z), .10, () => { if (this.occ) return; this.occ = 1; c.ok = 1; J.attente = 0; const a = this.p.position.clone(), b = V(c.x + .10, .03, c.z); Son.pop(1); anim(.45, k => { this.p.position.lerpVectors(a, b, doux(k)); this.p.position.y += Math.sin(k * Math.PI) * .25; this.p.rotation.z = mel(-.25, -.62, k); }, () => {
        Son.floc(); const d = c.g.position.clone(), s = V(.22, .16, 2.55); anim(.30, k => { this.p.position.x = b.x - .10 * k; this.p.rotation.z = mel(-.62, -1.0, k); }, () => anim(.65, k => { c.g.position.lerpVectors(d, s, doux(k)); c.g.position.y += Math.sin(k * Math.PI) * .55; c.g.rotation.z = k * 6; this.p.position.y = .03 + Math.sin(k * Math.PI) * .2; this.p.rotation.z = mel(-1.0, -.4, k); }, () => { Son.toc(); c.g.scale.setScalar(1.1); c.g.rotation.z = 0; c.g.position.y = .12 + J.n * .012; c.g.position.x += (Math.random() - .5) * .1; this.occ = 0; const m = ['Beurk!', 'Pouah!', 'Ça pue!', 'Ouache!', 'Beurk, beurk!', 'Fini!'][J.n]; bulle(m, 1.4); Son.voix(m); avancer(); })); }); }, .5); },
      aide() { const c = this.l.find(c => !c.ok); return c && V(c.x, .08, c.z); },
      fin() { C.pelle.visible = true; }
    },
    // 4 ─────────────────────────────────────────
    paille: {
      nom: 'Mets de la paille', ic: 'nid', n: 3, h: .7, dit: 'Les nids sont vides! Touche chaque nid pour mettre de la paille.', bravo: 'Le nid est tout doux. Merci!',
      debut() { C.nids.forEach(m => { m.visible = false; m.position.y = 0; m.scale.setScalar(1); }); C.couvercle.userData.but = 1; Son.porte(1.6); this.f = [0, 0, 0]; rig.proche = true; vers({ az: 1.0, el: .80, d: 2.35, x: .76, y: .78, z: COOP_Z + .02 }); rig.marge = .4; },
      cibles(add) { [-.37, 0, .37].forEach((b, i) => { if (!this.f[i]) add(V(.80, .68, COOP_Z + b), .17, () => { this.f[i] = 1; J.attente = 0; Son.paille(); const m = C.nids[i]; m.visible = true; anim(.75, k => { const e = k < .6 ? (k / .6) ** 2 : 1; m.position.y = .75 * (1 - e) + (k > .6 ? Math.abs(Math.sin((k - .6) / .4 * Math.PI)) * .03 : 0); m.scale.y = 1; }, () => { Son.toc(); avancer(); }); }, .6); }); },
      aide() { const i = this.f.indexOf(0); return i >= 0 && V(.80, .70, COOP_Z + [-.37, 0, .37][i]); },
      conclure(cb) { // une poule essaie le nid et pond
        const p = poules[1]; plusTard(.7, () => { Son.cot(); const a = V(1.7, .1, COOP_Z + .5), b = V(.82, .72, COOP_Z); p.reveiller(1.7, COOP_Z + .5); p.etat = 'pond'; p.fixe = true; p.g.rotation.set(0, -1.9, 0); anim(.75, k => { p.pos.lerpVectors(a, b, doux(k)); p.pos.y += Math.sin(k * Math.PI) * .45; }, () => { p.fixe = false; p.percher(.79, .77, COOP_Z, 1.15, true); Son.paille(); }); });
        plusTard(3.6, () => { Son.cot(1.2); const e = ajoute(creerOeuf(0xc98a5e)); e.position.set(.80, .712, COOP_Z); e.rotation.set(1.25, .6, 0); coeur(p); p.reveiller(1.75, COOP_Z + .7); p.etat = 'libre'; Son.pop(4); particule(ECLAT, V(.80, .74, COOP_Z), 'eclat'); parler('Oh! Un bel œuf!'); }); plusTard(6.2, cb);
      },
      fin() { C.nids.forEach(m => { m.visible = true; m.position.y = 0; }); C.couvercle.userData.but = 0; const p = poules[1]; if (p.fixe || p.assise) { p.fixe = false; p.reveiller(1.4, 1.6); } }
    },
    // 5 ─────────────────────────────────────────
    bain: {
      nom: 'Lave la poule', ic: 'bulle', n: 5, h: 1, dit: 'Neige est pleine de boue! Frotte-la avec ton doigt.', bravo: 'Neige est toute propre et toute douce!',
      debut() { const p = poules[2]; p.reveiller(0, 2.15); p.etat = 'bain'; p.fige = true; p.cap = 1.0; p.boue.value = 1; p.jouer('Idle', 0); this.k = 0; this.s = 0; ecarter([0, 2.15, .75], [.2, 3.1, .7]); rig.proche = true; vers({ az: .25, el: .15, d: 1.45, x: 0, y: .25, z: 2.15 }); rig.marge = 0; },
      laver(d) { if (!J.pret) return; const p = poules[2]; J.attente = 0; this.k = Math.min(1, this.k + d); p.boue.value = Math.pow(1 - this.k, .8); this.s += d; if (this.s > .018) { this.s = 0; savonner(V(p.pos.x, .24, p.pos.z), 2); if (Math.random() < .4) Son.bulles(); } while (J.n < Math.floor(this.k * 5 + .001) && J.n < 5) { if (J.n === 2) Son.cot(1.1); avancer(); } },
      frotter(x, y, d) { const s = C.ecran(V(0, .24, 2.15)), r = Math.min(innerWidth, innerHeight) * .36; if (Math.hypot(s.x - x, s.y - y) < r) this.laver(d / Math.min(innerWidth, innerHeight) * .20); },
      cibles(add) { add(V(0, .24, 2.15), .26, () => this.laver(.05), .4); },
      aide: () => V(0, .30, 2.25),
      conclure(cb) { const p = poules[2]; p.boue.value = 0; let g = 0; Son.eau(.5); anim(.9, k => { p.g.rotation.z = Math.sin(k * 40) * .16 * (1 - k); while (g < k * 40) { g++; const a = Math.random() * 6.28; goutte(V(p.pos.x, .28, p.pos.z), Math.cos(a) * 1.1, .8 + Math.random(), Math.sin(a) * 1.1, 0); } }, () => { p.g.rotation.z = 0; coeur(p); Son.cot(1.1); cb(); }); },
      fin() { const p = poules[2]; p.boue.value = 0; p.fige = false; if (p.etat === 'bain') { p.etat = 'libre'; p.t = .5; } }
    },
    // 6 ─────────────────────────────────────────
    fleurs: {
      nom: 'Arrose les fleurs', ic: 'fleur', n: 4, h: .85, dit: 'Touche les petits tas de terre pour faire pousser des fleurs.', bravo: 'Comme c\'est beau, toutes ces fleurs!',
      debut() {
        if (!this.b) { const R = graine(9), S = [['flower_gazania_h_LOD0', 'flower_gazania_g_LOD0', 'flower_gazania_e_LOD0', 1.45], ['periwinkle_plant_02_LOD0', 'periwinkle_plant_04_LOD0', 'periwinkle_plant_04_LOD0', 1.05], ['flower_ursinia_b_LOD0', 'flower_ursinia_c_LOD0', 'flower_gazania_e_LOD0', 2.1], ['flower_empodium_a_LOD0', 'periwinkle_plant_04_LOD0', 'flower_empodium_b_LOD0', 1.35]];
          this.b = S.map((s, i) => { const x = -1.02 - (i % 2) * .10, z = COOP_Z + .78 - i * .50, g = new THREE.Group(); g.position.set(x, .02, z); for (let k = 0; k < 6; k++) { const o = obj[s[k % 3]].clone(), a = k * 1.05, d = k ? .085 : 0; o.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); o.rotation.y = R() * 6.28; o.scale.multiplyScalar(s[3] * (.8 + R() * .35)); o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); g.add(o); } scene.add(g);
            const t = new THREE.Mesh(new THREE.SphereGeometry(.155, 28, 14, 0, 6.29, 0, 1.6), C.matTerre); const p = t.geometry.attributes.position; for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) * (1 + (R() - .5) * .06), p.getY(k) * .34, p.getZ(k) * (1 + (R() - .5) * .06)); t.geometry.computeVertexNormals(); t.position.set(x, -.004, z); t.receiveShadow = true; scene.add(t); return { g, x, z }; }); }
        this.b.forEach(b => { b.ok = 0; b.g.visible = false; }); this.occ = false; ecarter([-1.05, COOP_Z, .5]); A.position.set(-1.55, 0, .55); A.rotation.set(0, 2.6, 0); vers({ az: -1.02, el: .36, d: 2.05, x: -.92, y: .24, z: COOP_Z + .05 }); rig.marge = .3;
      },
      cibles(add) { for (const b of this.b) if (!b.ok) add(V(b.x, .06, b.z), .15, () => { if (this.occ) return; this.occ = true; b.ok = 1; J.attente = 0; verser(b.x, .12, b.z, Math.PI, () => { b.g.visible = true; Son.pop(J.n + 2); anim(1.1, k => { const e = rebond(k); b.g.scale.set(e, e, e); }, () => { this.occ = false; avancer(); }); }); }, .5); },
      aide() { const b = this.b.find(b => !b.ok); return b && V(b.x, .10, b.z); }, fin() { this.b.forEach(b => { b.g.visible = true; b.g.scale.setScalar(1); }); }
    },
    // 7 ─────────────────────────────────────────
    vers: {
      nom: 'Trouve les vers', ic: 'ver', n: 4, h: .9, dit: 'Les vers se cachent sous les roches. Touche une roche!', bravo: 'Miam! Les poules adorent les vers!',
      debut() { this.l = [[-.85, 1.75], [.70, 1.70], [.20, 2.60], [-.55, 2.55]].map(([x, z], i) => { const r = C.poser('namaqualand_boulder_05', x, .0, z, i * 1.7, .235); tout.push(r); const v = ajoute(creerVer()); v.position.set(x, .003, z); v.rotation.y = i; v.visible = false; return { r, v, x, z }; }); this.occ = 0; vers({ az: .05, el: .40, d: 3.2, x: -.05, y: .12, z: 2.05 }); rig.marge = .6; },
      cibles(add) { for (const c of this.l) if (!c.ok) add(V(c.x, .07, c.z), .15, () => { if (this.occ) return; this.occ = 1; c.ok = 1; J.attente = 0; Son.toc(); c.v.visible = true; const y0 = c.r.rotation.y, s = c.x < 0 ? -1 : 1; anim(.75, k => { const e = doux(k); c.r.position.set(c.x + s * .30 * e, Math.sin(k * Math.PI) * .24, c.z - .16 * e); c.r.rotation.set(0, y0 + e * 1.5, -s * Math.sin(k * Math.PI) * .9); }, () => {
        Son.floc(); const p = poules.filter(p => p.etat === 'libre').sort((a, b) => Math.hypot(a.pos.x - c.x, a.pos.z - c.z) - Math.hypot(b.pos.x - c.x, b.pos.z - c.z) + (a.mange || 0) * 3 - (b.mange || 0) * 3)[0] || poules[0]; p.mange = (p.mange || 0) + 1; p.etat = 'court'; Son.cot(1.1);
        plusTard(.55, () => { const a = Math.atan2(p.pos.x - c.x, p.pos.z - c.z); p.arret = .07; p.aller(c.x + Math.sin(a) * .27, c.z + Math.cos(a) * .27, 1.0, () => { p.etat = 'mange'; p.v = 0; p.cap = a + Math.PI; p.jouer('Pecking1', .1, .9); plusTard(.62, () => { Son.pop(5); const v0 = c.v.scale.x; anim(.25, k => c.v.scale.setScalar(v0 * (1 - k)), () => { c.v.visible = false; }); coeur(p); this.occ = 0; avancer(); plusTard(.7, () => { if (p.etat === 'mange') { p.etat = 'libre'; p.t = .6; p.jouer('Idle', .3); } }); }); }); }); }); }, .5); },
      aide() { const c = this.l.find(c => !c.ok); return c && V(c.x, .12, c.z); }, fin() { poules.forEach(p => { if (p.etat === 'mange' || p.etat === 'court') p.etat = 'libre'; p.mange = 0; }); }
    },
    // 8 ─────────────────────────────────────────
    cloture: {
      nom: 'Répare la clôture', ic: 'clou', n: 4, h: 1, dit: 'La planche est tombée! Touche-la pour la remettre.', bravo: 'La clôture est réparée. Bon travail!',
      debut() {
        const P = C.planche; this.y = .95; this.pose(0); const m = new THREE.MeshStandardMaterial({ color: 0xe9c25c, roughness: .28, metalness: .75 }); this.c = [[.95, 2.56], [.95, 1.70], [.95, .86]].map(([y, z]) => { const g = new THREE.Group(), t = new THREE.Mesh(new THREE.CylinderGeometry(.010, .008, .12, 10), m), q = new THREE.Mesh(new THREE.CylinderGeometry(.034, .034, .010, 22), m); t.rotation.z = q.rotation.z = Math.PI / 2; t.position.x = -.060; g.add(t, q); g.traverse(o => { o.castShadow = true; }); g.position.set(-3.13, y, z); g.visible = false; ajoute(g); return { g, y, z }; });
        this.m = new THREE.Group(); const h = obj.wooden_hammer_01.clone(); h.position.set(0, .20, 0); this.m.add(h); this.m.scale.setScalar(2.2); this.m.traverse(o => { if (o.isMesh) o.castShadow = true; }); this.m.visible = false; ajoute(this.m); this.occ = 0; vers({ az: 1.12, el: .10, d: 2.75, x: -3.05, y: .70, z: 1.70 }); rig.marge = .3;
      },
      pose(k) { const a = .47 * (1 - k), L = .92; C.planche.rotation.x = a; C.planche.position.set(-3.24 + Math.sin(k * Math.PI) * .12, .95 - Math.sin(a) * L, .80 + Math.cos(a) * L - .02); },
      cibles(add) {
        if (J.n === 0) add(V(-3.2, .55, 1.75), .55, () => { if (this.occ) return; this.occ = 1; Son.pop(2); anim(.9, k => this.pose(doux(k)), () => { Son.floc(); this.occ = 0; this.c.forEach(c => { c.g.visible = true; }); avancer(); plusTard(.5, () => parler('Maintenant, touche les clous pour cogner dessus!')); }); }, .6);
        else for (const c of this.c) if (!c.ok) add(V(-3.13, c.y, c.z), .10, () => { if (this.occ) return; this.occ = 1; c.ok = 1; J.attente = 0; const M = this.m; M.visible = true; let coup = 0; M.position.set(-3.13 + .125, c.y - .76, c.z); anim(1.25, k => { const q = k * 3, i = Math.floor(Math.min(2.999, q)), f = q - i, x = f < .55 ? doux(f / .55) : f < .75 ? 1 - ((f - .55) / .2) ** 2 : 0; M.rotation.z = -.95 * x; if (f > .75 && coup === i) { coup++; Son.marteau(); c.g.position.x = -3.13 - .032 * coup; particule(ECLAT, V(-3.12, c.y, c.z), 'eclat mini'); } M.position.x = -3.13 - .032 * coup + .125; }, () => { M.visible = false; this.occ = 0; avancer(); }); }, .5);
      },
      aide() { if (J.n === 0) return V(-3.15, .55, 1.75); const c = this.c.find(c => !c.ok); return c && V(-3.12, c.y, c.z); }, fin() { this.pose(1); }
    },
    // 9 ─────────────────────────────────────────
    tri: {
      nom: 'Trie les œufs', ic: 'oeufs', n: 6, h: .6, dit: 'Mets les œufs bruns avec les bruns, et les blancs avec les blancs.', bravo: 'Bravo! Tous les œufs sont à leur place!',
      debut() {
        C.panier.visible = false; this.p = [-1, 1].map(s => { const g = C.panier.clone(); g.visible = true; g.position.set(s * .44, 0, 2.45); g.rotation.y = 0; ajoute(g); const o = ajoute(ombreContact(.34)); o.position.set(s * .44, .011, 2.45); return { g, x: s * .44, brun: s < 0, n: 0 }; });
        for (const p of this.p) for (const d of [-.05, .06]) this.ranger(p, this.oeuf(p.brun)); this.l = melange([1, 1, 1, 0, 0, 0]); ecarter([0, 2.5, .95]); vers({ az: 0, el: .34, d: 2.15, x: 0, y: .22, z: 2.35 }); rig.marge = .25; this.occ = 0; plusTard(3.8, () => this.annonce()); this.suivant();
      },
      oeuf(b) { const e = ajoute(creerOeuf(b ? 0x9a5a32 : 0xfffaf0)); e.scale.setScalar(1.35); return e; },
      ranger(p, e) { const a = p.n * 1.9, r = p.n ? .078 : 0; e.position.set(p.x + Math.cos(a) * r, .078 + (p.n > 3 ? .04 : 0), 2.45 + Math.sin(a) * r * .7); e.rotation.set(1.35, p.n, 0); p.n++; },
      suivant() { if (!this.l.length) { this.e = null; return; } this.b = !!this.l.pop(); const e = this.e = this.oeuf(this.b); e.scale.setScalar(.01); e.position.set(0, .40, 2.62); anim(.4, k => e.scale.setScalar(2.1 * rebond(k)), () => { this.occ = 0; }); this.occ = 1; },
      annonce() { if (!this.e) return; const t = this.b ? 'Un œuf brun!' : 'Un œuf blanc!'; bulle(t, 2.4); Son.voix(t); },
      maj(dt, t) { if (this.e && !this.vol) { this.e.position.y = .40 + Math.sin(t * 2.2) * .018; this.e.rotation.y += dt * .8; } },
      cibles(add) { for (const p of this.p) add(V(p.x, .10, 2.45), .24, () => { if (this.occ || !this.e) return; J.attente = 0; const e = this.e; this.occ = 1; if (p.brun === this.b) { this.vol = 1; const a = e.position.clone(), t = V(p.x, .16, 2.45); Son.pop(J.n + 1); anim(.6, k => { e.position.lerpVectors(a, t, doux(k)); e.position.y += Math.sin(k * Math.PI) * .22; e.scale.setScalar(mel(2.1, 1.35, k)); }, () => { this.ranger(p, e); Son.toc(); this.vol = 0; particule(ECLAT, V(p.x, .15, 2.45), 'eclat'); this.suivant(); avancer(); if (J.n < 6) plusTard(.5, () => this.annonce()); }); } else { Son.oups(); bulle('Oups! Essaie l\'autre panier.', 2.2); Son.voix('Oups! Essaie l\'autre panier.'); anim(.55, k => { p.g.rotation.z = Math.sin(k * 25) * .09 * (1 - k); e.position.x = Math.sin(k * 25) * .03 * (1 - k); }, () => { p.g.rotation.z = 0; e.position.x = 0; this.occ = 0; }); } }, .5); },
      aide() { const p = this.p.find(p => p.brun === this.b); return this.e && V(p.x, .16, 2.45); }, fin() { C.panier.visible = true; }
    },
    // 10 ────────────────────────────────────────
    poussins: {
      nom: 'Les poussins', ic: 'poussin', n: 3, h: .5, dit: 'Toc, toc, toc! Touche les œufs pour aider les poussins à sortir.', bravo: 'Les poussins suivent leur maman!',
      debut() {
        for (const p of troupe.l) scene.remove(p.g); troupe.l = []; troupe.trace = []; if (!this.nid) this.nid = creerPaille([{ x: 0, z: 2.2, r: .23, y: .006, n: 420, h: .045, lo: .085, pente: .5 }, { x: 0, z: 2.2, r: .42, y: .005, n: 90 }]); ajoute(this.nid); ecarter([0, 2.2, .62], [.2, 3.05, .7]);
        this.o = [[-.10, 2.17, 0xe8c9a4], [.10, 2.15, 0xc98a5e], [.0, 2.30, 0xf2e6d2]].map(([x, z, c], i) => { const q = creerCoquille(c); q.g.position.set(x, .070, z); q.g.rotation.set((i - 1) * .12, i * 2, (1 - i) * .10); ajoute(q.g); return { ...q, x, z, n: 0 }; }); rig.proche = true; vers({ az: .12, el: .40, d: 1.45, x: 0, y: .09, z: 2.2 }); rig.marge = .6; this.t = 2;
      },
      cibles(add) { for (const o of this.o) if (o.n < 3) add(V(o.x, .07, o.z), .065, () => { o.n++; J.attente = 0; Son.craque(); const r = o.g.rotation.z; anim(.35, k => { o.g.rotation.z = r + Math.sin(k * 22) * .20 * (1 - k); }, () => { o.g.rotation.z = r; }); o.fendre(o.n); if (o.n < 3) { Son.piou(.25); return; }
        plusTard(.35, () => { o.ouvrir(); Son.craque(); const h = o.haut, s = o.x < 0 ? -1 : 1; anim(.7, k => { h.position.set(s * .10 * k, .03 * k + Math.sin(k * Math.PI) * .12 - .045 * k * k, .05 * k); h.rotation.z = -s * k * 2.3; });
          const g = creerPoussin(); g.scale.setScalar(.3); g.position.set(o.x, .02, o.z); g.rotation.y = .1 + (Math.random() - .5) * .8; scene.add(g); const p = { g, pas: 0, marche: 0, libre: true, y0: .045 }; troupe.l.push(p); anim(.6, k => { const e = rebond(k); g.scale.setScalar(.3 + .78 * e); p.y0 = mel(0, .045, e); }, () => { Son.piou(.7); const w = V(o.x, .22, o.z); particule(COEUR, w, 'coeur'); avancer(); }); }); }, .5); },
      maj(dt) { this.t -= dt; if (this.t < 0 && troupe.l.length) { this.t = .9 + Math.random() * 1.4; Son.piou(.3); } },
      aide() { const o = this.o.find(o => o.n < 3); return o && V(o.x, .12, o.z); },
      conclure(cb) {
        const m = troupe.maman; m.etat = 'maman'; m.libreDeMur = false; for (const o of gene) monde.obstacles.splice(monde.obstacles.indexOf(o), 1); gene = []; rig.proche = false; rig.doux = 1.2; vers({ az: .15, el: .30, d: 3.4, x: 0, y: .15, z: 2.0 }); Son.cot(); parler('Voici leur maman!'); m.arret = .08;
        m.aller(.45, 2.25, .75, () => { coeur(m); Son.cot(1.1); this.o.forEach((o, i) => { const p = troupe.l[i], a = p.g.position.clone(), b = V(.12 + i * .06, .0, 2.55 - i * .10); anim(.45, k => { p.g.position.lerpVectors(a, b, k); p.g.position.y += Math.sin(k * Math.PI) * .08; p.y0 = p.g.position.y; }, () => { p.libre = false; }); }); troupe.trace = [];
          plusTard(.6, () => { const tour = [[1.1, 2.2], [.95, 1.6], [.55, 1.75], [-.6, 1.85], [-.95, 2.3], [-.3, 2.65], [.5, 2.5]]; m.chemin = tour.slice(1); m.aller(tour[0][0], tour[0][1], .34, () => { m.etat = 'libre'; m.t = .5; }); m.patience = 30; }); }); plusTard(8.5, cb);
      },
      fin() { const m = troupe.maman; if (m.etat === 'maman') { m.etat = 'libre'; m.chemin = []; m.but = null; } troupe.l.forEach(p => { p.libre = false; }); }
    }
  };

  const obstacles0 = () => { for (const o of gene) { const i = monde.obstacles.indexOf(o); if (i >= 0) monde.obstacles.splice(i, 1); } gene = []; };
  const D = creerDefis({ ...C, anim, ajoute, ecarter, coeur, goutte, placerCoq, obstacles0 }); Object.assign(T, D); const E = creerApprendre({ ...C, anim, ajoute, goutte }); Object.assign(T, E); C.lieux.commun.add(gM); bulles.forEach(b => C.lieux.commun.add(b));

  return {
    T, placerCoq, troupe, defis: Object.keys(D), apprendre: Object.keys(E),
    ranger(t) { anims = []; if (t && t.fin) t.fin(); C.ui.vider(); C.avant.forEach(o => { o.visible = true; }); C.pierres.visible = true; for (const o of tout) { if (o.parent) o.parent.remove(o); o.traverse(m => { if (m.geometry && !m.isSprite) m.geometry.dispose(); }); } tout = []; for (const o of gene) { const i = monde.obstacles.indexOf(o); if (i >= 0) monde.obstacles.splice(i, 1); } gene = []; A.position.copy(A0.p); A.rotation.set(0, A0.r.y, 0); },
    maj(dt, t) {
      for (let i = anims.length - 1; i >= 0; i--) { const a = anims[i]; if (!a) continue; a.t += dt / a.d; const k = Math.min(1, a.t); a.f(k); if (k >= 1) { const j = anims.indexOf(a); if (j >= 0) anims.splice(j, 1); a.fin && a.fin(); } }
      if (gouttes.length) { for (let i = gouttes.length - 1; i >= 0; i--) { const g = gouttes[i]; g.vy -= 6.5 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; const v = Math.min(.03, .006 + Math.abs(g.vy) * .009); if (g.y < g.fond) { o3.scale.setScalar(0); gouttes.splice(i, 1); } else o3.scale.set(.0055, v, .0055); o3.position.set(g.x, g.y, g.z); o3.updateMatrix(); gM.setMatrixAt(g.i, o3.matrix); } gM.instanceMatrix.needsUpdate = true; }
      for (const s of bulles) if (s.userData.v > 0) { s.userData.v -= dt / s.userData.t; const v = s.userData.v; if (v <= 0) { s.visible = false; continue; } s.position.y += dt * .16; s.position.x += Math.sin(t * 3 + s.userData.r * 200) * dt * .05; s.scale.setScalar(s.userData.r * 2 * Math.min(1, (1 - v) * 5) * (v < .08 ? 1.3 : 1)); s.material.opacity = v < .08 ? v / .08 : 1; }
      if (!C.lieux.ici) suivre(dt, t);
    }
  };
}
