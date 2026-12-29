// Les cinq poules : animation, déplacements et petites humeurs.
import * as THREE from 'three';
import * as Skel from 'three/addons/utils/SkeletonUtils.js';
import { ombreContact, COOP_Z } from './monde.js';

const E = .0355;                       // le modèle fait 12,65 unités de haut -> 45 cm
const V1 = .091;                       // vitesse au sol (m/s) quand la marche joue à vitesse 1
export const NOMS = ['Roussette', 'Caramel', 'Neige', 'Réglisse', 'Perdrix'];
const _v = new THREE.Vector3();

export class Poule {
  constructor(gltf, i, texs, texN) {
    this.i = i; this.nom = NOMS[i]; this.taille = [1, .95, 1.03, .92, .98, 1.12][i];
    this.g = new THREE.Group(); this.corps = Skel.clone(gltf.scene); this.corps.scale.setScalar(E * this.taille); this.g.add(this.corps);
    this.mat = new THREE.MeshPhysicalMaterial({ map: texs[i], normalMap: texN, roughness: .74, normalScale: new THREE.Vector2(1.5, 1.5), sheen: .55, sheenRoughness: .45, sheenColor: new THREE.Color([0xff9a5a, 0xffc890, 0xffffff, 0x4a6a78, 0xffffff, 0xff9a5a][i]).multiplyScalar(i === 3 ? .16 : .2) });
    // couche de boue : elle s'efface quand on frotte
    this.boue = { value: 0 }; this.mat.onBeforeCompile = s => { s.uniforms.boue = this.boue; s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float boue; float bh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float bn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(bh(i),bh(i+vec2(1,0)),f.x),mix(bh(i+vec2(0,1)),bh(i+vec2(1,1)),f.x),f.y); }`).replace('#include <map_fragment>', `#include <map_fragment>
if(boue>0.001){ float q=bn(vMapUv*7.0)*0.55+bn(vMapUv*19.0)*0.3+bn(vMapUv*60.0)*0.15, s0=1.0-boue*0.62; float m=smoothstep(s0,s0+0.10,q); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.085,0.045,0.020)*(0.6+0.9*bn(vMapUv*90.0)),m*0.94); }`); };
    this.matOeil = new THREE.MeshPhysicalMaterial({ map: texs[i], roughness: .12, clearcoat: 1, clearcoatRoughness: .05 });
    this.corps.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; const oeil = /eye/i.test(o.name) || /eye/i.test(o.material.name); o.material = oeil ? this.matOeil : this.mat; if (oeil) this.yeux = o; } });
    this.ombre = ombreContact(.24); this.g.add(this.ombre); this.ombre.position.y = .012;
    this.pattes = []; this.os = {};
    this.corps.traverse(o => { if (o.isBone) { this.os[o.name] = o; if (/^Leg_[LR]\.?001$/.test(o.name)) this.pattes.push(o); } });
    this.mx = new THREE.AnimationMixer(this.corps); this.a = {};
    for (const c of gltf.animations) this.a[c.name] = this.mx.clipAction(c);
    this.act = null; this.jouer('Idle', 0); this.mx.setTime(i * 1.7);
    this.pos = this.g.position; this.cap = Math.random() * 6.28; this.v = 0; this.etat = 'libre'; this.t = Math.random() * 2; this.but = null; this.chemin = []; this.vit = .3; this.saut = 0; this.dort = false; this.repas = 0;
  }
  jouer(n, f = .25, ts = 1) {
    const a = this.a[n]; if (!a) return; a.timeScale = ts;
    if (this.act === a) return; a.reset(); a.play(); if (this.act) this.act.crossFadeTo(a, f, false); this.act = a; this.anim = n;
  }
  aller(x, z, vit = .3, fin = null) { this.but = { x, z }; this.patience = 9; this.vit = vit; this.fin = fin; }
  parcours(pts, vit, fin) { this.chemin = pts.slice(1); this.aller(pts[0][0], pts[0][1], vit); this.pfin = fin; this.pente = pts.map(p => p[2]); this.libreDeMur = true; }
  caresse() { this.saut = 1; }
  chanter() { const a = this.a.Chant; a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; this.act = null; this.jouer('Chant', .15, 1); setTimeout(() => this.jouer('Idle', .4), 2700); }
  picorer() { const p = ['Pecking1', 'Pecking2', 'Pecking3'][Math.random() * 3 | 0]; this.jouer(p, .18, .75 + Math.random() * .4); }

  maj(dt, monde) {
    this.t -= dt; if (this.fixe) { this.mx.update(dt * (this.endormi ? .3 : 1)); return; }
    if (this.dort) { this.mx.update(dt * .35); this.poser(dt); return; }
    if (this.but) {
      const dx = this.but.x - this.pos.x, dz = this.but.z - this.pos.z, d = Math.hypot(dx, dz);
      const seuil = this.chemin.length ? .10 : (this.arret || .06);
      if (!this.chemin.length && !this.libreDeMur) this.patience -= dt;
      if (d < seuil || this.patience < 0) {
        if (this.chemin.length) { const n = this.chemin.shift(); this.but = { x: n[0], z: n[1] }; }
        else { this.but = null; this.arret = 0; const f = this.fin || this.pfin; this.fin = this.pfin = null; if (f) f(); else this.t = 1.5 + Math.random() * 3; }
      } else {
        let cap = Math.atan2(dx, dz), e = cap - this.cap; e = Math.atan2(Math.sin(e), Math.cos(e));
        const tour = (this.vit > .5 ? 6 : 3.4) * dt; this.cap += Math.max(-tour, Math.min(tour, e));
        const cible = this.vit * Math.max(.12, Math.cos(e)) * Math.min(1, d / .16 + .35); this.v += (cible - this.v) * Math.min(1, dt * 6);
        this.pos.x += Math.sin(this.cap) * this.v * dt; this.pos.z += Math.cos(this.cap) * this.v * dt;
        this.jouer('Walk', .18, Math.min(6.5, Math.max(1.4, this.v / V1 / this.taille * .92)));
      }
    } else this.v = 0;
    if (this.dort) return;
    if (!this.but && this.etat === 'libre' && this.t < 0) this.flaner(monde);
    // éviter les autres poules et les objets
    if (!this.libreDeMur && !this.fige) {
      for (const p of monde.poules) if (p !== this && !p.dort && !p.libreDeMur) { const x = this.pos.x - p.pos.x, z = this.pos.z - p.pos.z, d = Math.hypot(x, z) || .01, m = this.etat === 'dodo' ? .2 : .34; if (d < m) { const k = (m - d) * Math.min(1, dt * 5); this.pos.x += x / d * k; this.pos.z += z / d * k; } }
      for (const o of monde.obstacles) { const x = this.pos.x - o[0], z = this.pos.z - o[1], d = Math.hypot(x, z) || .01, m = o[2] + .15; if (d < m) { this.pos.x += x / d * (m - d) + z / d * .01; this.pos.z += z / d * (m - d) - x / d * .01; if (this.but && Math.hypot(this.but.x - o[0], this.but.z - o[1]) < m) this.but = null; } }
      const bx = .85, bz = 1.2, cz = COOP_Z, x = this.pos.x, z = this.pos.z - cz;     // murs du poulailler
      if (Math.abs(x) < bx && Math.abs(z) < bz) { if (bx - Math.abs(x) < bz - Math.abs(z)) this.pos.x = Math.sign(x) * bx; else this.pos.z = cz + Math.sign(z) * bz; }
      this.pos.x = Math.max(-2.95, Math.min(2.95, this.pos.x)); this.pos.z = Math.max(-2.6, Math.min(3.3, this.pos.z));
    }
    this.saut = Math.max(0, this.saut - dt * 2.4);
    const s = this.saut, bond = s > 0 ? Math.abs(Math.sin(s * Math.PI * 2)) * .07 * s : 0;
    this.pos.y = monde.hauteur(this.pos.x, this.pos.z, this.libreDeMur) + bond;
    this.ombre.position.y = .012 - bond; this.ombre.material.opacity = 1 - bond * 6;
    this.g.rotation.y = this.cap; this.g.rotation.x = this.libreDeMur ? monde.pente(this.pos.z, this.cap) : 0;
    this.mx.update(dt);
  }
  flaner(monde) {
    const r = Math.random();
    if (this.anim === 'Walk' || r < .55) {
      if (r < .34) { this.picorer(); this.t = 1.2 + Math.random() * 2.6; }
      else if (r < .6) { this.jouer(Math.random() < .5 ? 'Idle' : 'Idle1', .3); this.t = 1 + Math.random() * 2.5; }
      else this.promener(monde);
    } else this.promener(monde);
  }
  promener(monde) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()); this.aller(Math.cos(a) * d * 1.9, 1.75 + Math.sin(a) * d * 1.15, .16 + Math.random() * .16); }
  // au perchoir : pattes repliées sous le corps, yeux fermés, tête rentrée
  percher(x, y, z, cap = null, eveillee = false) {
    this.dort = true; this.but = null; this.chemin = []; this.pos.set(x, y - .118 * this.taille, z); this.cap = -Math.PI / 2 + (this.i % 2 ? .28 : -.22); if (cap !== null) this.cap = cap; this.assise = eveillee; this.g.rotation.set(0, this.cap, 0); this.ombre.visible = false;
    this.jouer(eveillee ? 'Idle' : 'Stand', 0); this.mx.update(0); this.cou = eveillee ? [] : [['Bone003', -.20], ['Bone004', -.14]].filter(c => this.os[c[0]]).map(([n, a]) => { const b = this.os[n], q0 = b.quaternion.clone(); return [b, q0, q0.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a))]; }); this.respire = this.i * 1.3;
    if (this.yeux && !eveillee) this.yeux.material = new THREE.MeshStandardMaterial({ color: 0xb8675c, roughness: .7 });
  }
  poser(dt) {
    this.respire += dt * 1.5; for (const b of this.pattes) b.scale.setScalar(.02);
    const s = E * this.taille; this.corps.scale.set(s * (1 + .012 * Math.sin(this.respire)), s, s * (1 + .012 * Math.sin(this.respire)));
    for (const [b, , q] of this.cou || []) b.quaternion.copy(q);
  }
  reveiller(x, z) {
    for (const [b, q0] of this.cou || []) b.quaternion.copy(q0); this.cou = []; this.dort = false; this.assise = false; this.fige = false; this.arret = 0; this.libreDeMur = false; this.g.visible = true; this.ombre.visible = true; for (const b of this.pattes) b.scale.setScalar(1); this.corps.scale.setScalar(E * this.taille);
    if (this.yeux) this.yeux.material = this.matOeil; this.pos.set(x, 0, z); this.etat = 'libre'; this.but = null; this.chemin = []; this.fin = this.pfin = null; this.t = Math.random() * 2; this.repas = 0; this.g.rotation.set(0, this.cap, 0); this.jouer('Idle', 0);
  }
  tete(v) { const o = this.os.Head; if (o) o.getWorldPosition(v); else v.copy(this.pos).y += .4; return v; }
}
