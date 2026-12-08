// Eventos do mundo (parte 15):
//  • Avião Hércules: de tempos em tempos cruza o céu e solta um container de paraquedas. Onde cai sai fumaça amarela e
//    aparecem robôs armados. O container abre com o maçarico (E); ao abrir, um painel conta 15 minutos: no fim toca a
//    sirene e ele explode com a força de 3 C4 (30 m).
//  • Satélite: a cada 10 dias do jogo, às 9h, aparece a mensagem "Tem um objeto estranho no céu, o que será isso?".
//    Uma luz forte (como um segundo sol, aparece até de noite) vai crescendo por 3 dias, vira uma bola de fogo com
//    fumaça e cai num lugar aleatório: onda de choque derruba as árvores em volta, cratera (some depois de 5 dias) e uma
//    fumaça enorme marca o lugar. Robôs armados vigiam e robôs sucateiros (com maçarico) desmontam as 10 peças; o
//    sucateiro empurra quem chega perto. Matando todos os robôs você tem 20 minutos para desmontar as peças (maçarico).
//    Se os sucateiros terminarem, levam as peças para o ferro-velho mais próximo.
//  • Ferro-velho (um por região): pilhas de ~30 carros (até 5 de altura) para revistar, uma fábrica gigante que dá para
//    entrar (com mezanino) e robôs armados de guarda.
import { mat4 } from '../engine/math.js';
import { MeshBuilder, M, hex, shade } from '../engine/mesh.js';
import { ITEMS } from './items.js';
import { WATER, ISL } from './world.js';
import { carBodyMesh, VTYPES } from './vehicles.js';

const DROP_T = 900, SAT_EVERY = 10, SAT_DAYS = 3, SAT_FREE = 1200, CRATER_DAYS = 5, PARTS = 10;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (l) => l[Math.floor(Math.random() * l.length)];
const has = (id) => !!ITEMS[id];
function lootOf(table, n) { const out = []; const T = table.filter(([id]) => has(id)); for (let i = 0; i < n && T.length; i++) { const [id, a, b] = pick(T); const q = a + Math.floor(Math.random() * (b - a + 1)); const s = out.find((x) => x[0] === id); if (s) s[1] += q; else out.push([id, q]); } return out; }
const DROP_LOOT = [['rifle', 1, 1], ['sniper', 1, 1], ['pistol', 1, 1], ['ammo555', 20, 40], ['ammo769', 15, 30], ['ammo42', 20, 40], ['medkit', 1, 2], ['bandage', 2, 5], ['antibiotic', 1, 3], ['radpills', 1, 2], ['c4', 1, 1], ['gren_he', 1, 3], ['hg_frag', 1, 2], ['vest', 1, 1], ['milhelmet', 1, 1], ['scope4', 1, 1], ['gunparts', 2, 5]];
const SAT_LOOT = [['circuit', 2, 4], ['chip', 1, 2], ['crystal', 1, 3], ['solarpanel', 1, 1], ['scrap', 4, 8], ['ingot_copper', 1, 3], ['sheet_steel', 1, 2]];
const CAR_LOOT = [['scrap', 2, 5], ['bolt', 2, 6], ['spring', 1, 2], ['gear', 1, 2], ['carbat_dead', 1, 1], ['tire_sedan', 1, 1], ['circuit', 1, 1], ['sheet_steel', 1, 1], ['ingot_copper', 1, 1]];

function planeMesh() { const mb = new MeshBuilder(); const b = hex(0x6b7262), d = shade(b, 0.7), k = hex(0x2a2c30); mb.setColor(b, 0.6);
  mb.cylinder(M(0, 0, -15, 0, 1, Math.PI / 2), 2.1, 2.1, 30, 12, b); mb.cylinder(M(0, 0, 15, 0, 1, Math.PI / 2), 2.1, 0.6, 5, 12, b); mb.cylinder(M(0, 0.6, -15, 0, 1, -Math.PI / 2), 2.1, 0.9, 6, 12, b);
  mb.box(M(0, 1.6, 2), 40, 0.45, 5, d); mb.box(M(0, 1.2, -19), 14, 0.3, 3, d); mb.box(M(0, 4.2, -19.5), 0.4, 6, 3.5, d);
  for (const x of [-13, -6.5, 6.5, 13]) { mb.setColor(k, 0.5); mb.cylinder(M(x, 1.2, 1.5, 0, 1, Math.PI / 2), 0.7, 0.6, 3.6, 10, k); mb.box(M(x, 1.2, 4.6), 0.25, 3.6, 0.1, hex(0x1a1a1a)); } return mb.build(); }
function containerMesh() { const mb = new MeshBuilder(); const c = hex(0x8a6a2a), d = shade(c, 0.7); mb.setColor(c, 0.6); mb.box(M(0, 1.3, 0), 2.4, 2.6, 6, c); mb.setColor(d, 0.6);
  for (let i = -5; i <= 5; i++) { mb.box(M(1.22, 1.3, i * 0.55), 0.04, 2.5, 0.12, d); mb.box(M(-1.22, 1.3, i * 0.55), 0.04, 2.5, 0.12, d); } mb.box(M(0, 1.3, 3.02), 2.3, 2.5, 0.06, d);
  mb.setColor(hex(0x202020), 0.4); mb.box(M(0, 2.45, 3.06), 0.9, 0.35, 0.04, hex(0x202020)); /* painel */ return mb.build(); }
function chuteMesh() { const mb = new MeshBuilder(); const c = hex(0xd8d0b8); mb.setColor(c, 0.9); mb.sphere(M(0, 9, 0, 0, [1, 0.45, 1]), 5, 14, 7, c); const l = hex(0x9a9488); mb.setColor(l, 0.8);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; const x = Math.sin(a) * 4.6, z = Math.cos(a) * 4.6; const L = Math.hypot(x, 6.5, z); mb.cylinder(mat4.mul(mat4.create(), M(0, 2.6, 0), mat4.compose([0, 0, 0], Math.atan2(x, z), 1, Math.acos(6.5 / L))), 0.03, 0.03, L, 4, l); } return mb.build(); }
function satMesh() { const mb = new MeshBuilder(); const g = hex(0xc8a030), p = hex(0x1a2a5a), m = hex(0x8a8e92); mb.setColor(g, 0.25); mb.box(M(0, 1, 0), 2, 2, 3, g); mb.setColor(p, 0.2);
  for (const s of [-1, 1]) mb.box(M(s * 3.6, 1, 0), 5, 0.08, 2.2, p); mb.setColor(m, 0.3); mb.cylinder(M(0, 2, 1, 0, 1, -0.6), 0.9, 0.1, 0.6, 12, m); mb.box(M(0, 1, -1.8), 0.6, 0.6, 0.6, m); return mb.build(); }
function ballMesh(c) { const mb = new MeshBuilder(); const h = hex(c); mb.setColor(h, 0.1); mb.sphere(M(0, 0, 0), 1, 14, 9, h); return mb.build(); }
function factoryMesh() { const mb = new MeshBuilder(); const w = hex(0x6a6e72), d = hex(0x4a4e52), r = hex(0x7a5a3a), k = hex(0x3a3c40); const W = 36, D = 26, H = 12, T = 0.5;
  mb.setColor(w, 0.6); mb.box(M(0, H / 2, -D / 2), W, H, T, w); mb.box(M(-W / 2, H / 2, 0), T, H, D, w); mb.box(M(W / 2, H / 2, 0), T, H, D, w);
  for (const s of [-1, 1]) mb.box(M(s * (W / 4 + 1.5), H / 2, D / 2), W / 2 - 3, H, T, w); mb.box(M(0, H - 2.5, D / 2), 6, 5, T, w); /* portão de 6 m */
  mb.setColor(d, 0.6); mb.box(M(0, H + 0.2, 0), W + 1, 0.4, D + 1, d); for (let i = -2; i <= 2; i++) mb.box(M(i * 7, H - 0.6, 0), 0.4, 0.8, D, k);
  mb.setColor(k, 0.5); mb.box(M(0, 5, -D / 2 + 3), W - 1, 0.3, 6, k); /* mezanino */ for (const x of [-12, -4, 4, 12]) mb.box(M(x, 2.5, -D / 2 + 5.8), 0.3, 5, 0.3, k);
  for (let i = 0; i < 17; i++) mb.box(M(W / 2 - 2.5, (i + 0.5) * 0.3, -D / 2 + 6.2 + i * 0.4), 2, 0.3, 0.4, k); /* escada até o mezanino */
  mb.setColor(r, 0.7); for (const [x, z] of [[-10, 2], [-4, 2], [2, 2], [8, 2]]) { mb.box(M(x, 1.1, z), 4.5, 2.2, 2.4, r); mb.box(M(x, 2.8, z), 1, 1.2, 1, k); } mb.box(M(0, 0.6, 7), 28, 1.2, 1.4, k); /* esteira */
  return mb.build(); }
function factoryCols(f) { const W = 36, D = 26, H = 12, T = 0.5, c = Math.cos(f.rot), s = Math.sin(f.rot), y = f.y; const out = []; const box = (lx, lz, hx, hz, y0, y1, o = {}) => out.push({ type: 'box', x: f.x + lx * c + lz * s, z: f.z - lx * s + lz * c, y0: y + y0, y1: y + y1, hx, hz, rot: f.rot, ...o });
  box(0, -D / 2, W / 2, T / 2, -1, H); box(-W / 2, 0, T / 2, D / 2, -1, H); box(W / 2, 0, T / 2, D / 2, -1, H); for (const sg of [-1, 1]) box(sg * (W / 4 + 1.5), D / 2, (W / 2 - 3) / 2, T / 2, -1, H); box(0, D / 2, 3, T / 2, H - 5, H);
  box(0, 0, W / 2 + 0.5, D / 2 + 0.5, H, H + 0.4, { platform: true }); box(0, -D / 2 + 3, (W - 1) / 2, 3, 4.85, 5.15, { platform: true }); for (let i = 0; i < 17; i++) box(W / 2 - 2.5, -D / 2 + 6.2 + i * 0.4, 1, 0.2, -1, (i + 1) * 0.3, { platform: true });
  for (const [x, z] of [[-10, 2], [-4, 2], [2, 2], [8, 2]]) box(x, z, 2.25, 1.2, -1, 2.2); box(0, 7, 14, 0.7, -1, 1.2); return out; }

export class WorldEvents {
  constructor(g) { this.g = g; this.key = 'events'; g.events = this; this.s = { drop: null, sat: null, nextDrop: null, lastSat: 0 }; this.yards = null; this.cols = []; this._hud = null;
    const r = g.renderer; this.M = { plane: r.createMesh(planeMesh()), box: r.createMesh(containerMesh()), chute: r.createMesh(chuteMesh()), sat: r.createMesh(satMesh()), fire: r.createMesh(ballMesh(0xffa030)), sun: r.createMesh(ballMesh(0xfff2c0)), smoke: r.createMesh(ballMesh(0x5a5652)), factory: r.createMesh(factoryMesh()), cars: {} };
    for (const t of ['sedan', 'hatch', 'suv', 'pickup']) for (let ci = 0; ci < 4; ci++) try { this.M.cars[t + ci] = r.createMesh(carBodyMesh(t, ci)); } catch (e) { /* sem modelo */ }
    g.regSave('events', { save: () => this._save(), load: (d) => this._load(d) });
    g.regInteract((p) => this._targets(p)); }
  _save() { const s = this.s; const strip = (o) => o && JSON.parse(JSON.stringify(o, (k, v) => (k === 'guards' || k === 'scav' || k === 'voice' ? undefined : v))); return { drop: strip(s.drop), sat: strip(s.sat), nextDrop: s.nextDrop, lastSat: s.lastSat, yards: this.yards ? this.yards.map((y) => ({ looted: y.cars.map((c) => c.looted || 0) })) : null }; }
  _load(d) { this.s = { drop: null, sat: null, nextDrop: null, lastSat: 0, ...(d || {}) }; this._yardSave = d && d.yards; if (this.yards) this._applyYardSave(); }
  clock() { return this.g._clock(); }
  // ---------- lugares ----------
  landSpot(cx, cz, rMin, rMax, flat = 3) { const w = this.g.world; for (let k = 0; k < 160; k++) { const a = Math.random() * Math.PI * 2, r = rnd(rMin, rMax); const x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r; if (Math.hypot(x, z) > ISL - 300) continue;
      const h = w.height(x, z); if (h < WATER + 2 || h > 90) continue; if (w.toxicAt && w.toxicAt(x, z) > 0) continue; if ((w.bldAt && w.bldAt(x, z)) || (w.caveAt && w.caveAt(x, z)) || (w.onRoad && w.onRoad(x, z, 6))) continue;
      let mn = h, mx = h; for (const [dx, dz] of [[6, 0], [-6, 0], [0, 6], [0, -6]]) { const q = w.height(x + dx, z + dz); mn = Math.min(mn, q); mx = Math.max(mx, q); } if (mx - mn > flat) continue; return [x, h, z]; } return null; }
  // ---------- ferro-velho (um por região) ----------
  _buildYards() { const w = this.g.world; this.yards = []; let seed = (w.seed || 7) * 9301 + 49297; const R = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    for (let q = 0; q < 4; q++) { const a0 = q * Math.PI / 2 + Math.PI / 4; let spot = null;
      for (let k = 0; k < 220 && !spot; k++) { const a = a0 + (R() - 0.5) * 1.0, r = 1500 + R() * 2000; const x = Math.sin(a) * r, z = Math.cos(a) * r; const h = w.height(x, z); if (h < 3 || h > 70) continue; if (w.toxicAt && w.toxicAt(x, z) > 0) continue;
        if ((w.sites || []).some((s) => Math.hypot(s.x - x, s.z - z) < (s.r || 80) + 220)) continue; if (w.onRoad && w.onRoad(x, z, 40)) continue; let mn = h, mx = h; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const hh = w.height(x + i * 18, z + j * 18); mn = Math.min(mn, hh); mx = Math.max(mx, hh); } if (mx - mn > 9 || mn < 2) continue; spot = [x, z]; }
      if (!spot) continue; const [x, z] = spot, rot = R() * Math.PI * 2; const c = Math.cos(rot), s = Math.sin(rot), toW = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
      const Y = { x, z, rot, id: q, cars: [], guards: [], spawnT: 0, name: `Ferro-velho ${['Norte', 'Leste', 'Sul', 'Oeste'][q]}` };
      { const [fx, fz] = toW(0, -40); Y.factory = { x: fx, z: fz, y: w.height(fx, fz) - 0.2, rot }; }
      const types = ['sedan', 'hatch', 'suv', 'pickup']; let n = 0; for (let pi = 0; pi < 6; pi++) { const [px, pz] = toW(-30 + (pi % 3) * 30, 6 + Math.floor(pi / 3) * 16); const gy = w.height(px, pz); const hN = 5;
        for (let k = 0; k < hN && n < 30; k++) { const t = types[(pi + k) % types.length] || 'sedan', T = VTYPES[t] || { roof: 1.5 }; Y.cars.push({ t, ci: Math.floor(R() * 4), x: px + (R() - 0.5) * 0.6, z: pz + (R() - 0.5) * 0.6, y: gy + k * (T.roof * 0.62), rot: rot + (R() - 0.5) * 0.5 + (k % 2 ? 0.25 : 0), tilt: (R() - 0.5) * 0.12, h: T.roof * 0.62, L: T.L || 4.4, W: T.W || 1.8, looted: 0, pile: pi }); n++; } }
      this.yards.push(Y); }
    for (const Y of this.yards) { for (const car of Y.cars) this.cols.push(this.g.physics.add({ type: 'box', x: car.x, z: car.z, y0: car.y - 0.5, y1: car.y + car.h, hx: car.W / 2, hz: car.L / 2, rot: car.rot, platform: true }));
      for (const c of factoryCols(Y.factory)) this.cols.push(this.g.physics.add(c)); }
    this._applyYardSave(); }
  _applyYardSave() { const d = this._yardSave; if (!d || !this.yards) return; d.forEach((y, i) => { const Y = this.yards[i]; if (Y && y && y.looted) y.looted.forEach((v, k) => { if (Y.cars[k]) Y.cars[k].looted = v; }); }); }
  nearestYard(x, z) { if (!this.yards) return null; let b = null, bd = 1e9; for (const Y of this.yards) { const d = Math.hypot(Y.x - x, Y.z - z); if (d < bd) { bd = d; b = Y; } } return b; }
  _yardGuards(dt) { const g = this.g, P = g.player; for (const Y of this.yards || []) { const d = Math.hypot(Y.x - P.pos[0], Y.z - P.pos[2]); Y.guards = Y.guards.filter((c) => c && !c.dead && g.creatures.list.includes(c)); if (d > 260) continue;
      if ((Y.treeT = (Y.treeT || 0) - dt) <= 0) { Y.treeT = 3; for (const t of g.world.trees || []) { if (t.felled || Math.abs(t.x - Y.x) > 75 || Math.abs(t.z - Y.z) > 75) continue; t.felled = true; t.regrowAt = 1e9; if (t.collider) t.collider.ghost = true; try { g.groups[t.type].dirty(t); g.groups.stump.dirty(t); } catch (e) { /* grupo */ } } } /* área do ferro-velho limpa */
      Y.spawnT -= dt; if (Y.guards.length < 5 && Y.spawnT <= 0 && d > 70) { Y.spawnT = 240; for (let k = Y.guards.length; k < 5; k++) { const a = Math.random() * 6.28, r = rnd(8, 40); const x = Y.x + Math.sin(a) * r, z = Y.z + Math.cos(a) * r; const c = g.creatures.spawnAt('soldier', x, g.world.height(x, z), z); if (c) { c.yardGuard = Y.id; c.home = [Y.x, Y.z]; Y.guards.push(c); } } } } }
  // ---------- avião + container ----------
  _startDrop() { const g = this.g, P = g.player; const at = this.landSpot(P.pos[0], P.pos[2], 500, 1300, 2.5); if (!at) { this.s.nextDrop = this.clock() + 0.2; return; }
    const a = Math.random() * Math.PI * 2, dir = [Math.sin(a), Math.cos(a)]; const alt = Math.max(at[1], 40) + 220; const start = [at[0] - dir[0] * 3200, alt, at[2] - dir[1] * 3200];
    this.s.drop = { phase: 'fly', at, plane: { p: start, dir }, c: null, t: 0, opened: false, timer: DROP_T, cut: 0 };
    g.ui.toast('✈️ Barulho de avião ao longe: um Hércules está cruzando a ilha…', 'info'); }
  _dropTick(dt) { const g = this.g, D = this.s.drop; if (!D) return; const P = g.player.pos;
    if (D.plane) { const pl = D.plane; pl.p[0] += pl.dir[0] * 75 * dt; pl.p[2] += pl.dir[1] * 75 * dt; const dd = Math.hypot(pl.p[0] - D.at[0], pl.p[2] - D.at[2]);
      if (!pl.voice || pl.voice.done) pl.voice = g.audio.voice && g.audio.voice('drone', { at: pl.p, loop: true, max: 2600, vol: 1 }); if (pl.voice) { pl.voice.at = pl.p; pl.voice.update(); }
      if (D.phase === 'fly' && dd < 40) { D.phase = 'fall'; D.c = { p: [pl.p[0], pl.p[1] - 4, pl.p[2]], vy: 0, chute: false, rot: Math.atan2(pl.dir[0], pl.dir[1]) }; g.ui.toast('🪂 O avião soltou um container de paraquedas! Vai sair fumaça amarela onde ele cair.', 'warn'); }
      if (D.phase !== 'fly' && dd > 3400) { if (pl.voice) pl.voice.stop(2); D.plane = null; } }
    if (D.phase === 'fall') { const c = D.c; c.vy = c.chute ? Math.max(-6, c.vy - 9.8 * dt) : c.vy - 9.8 * dt; if (!c.chute && c.vy < -14) { c.chute = true; c.vy = -10; g.audio.play('cloth', { at: c.p, max: 300 }); } if (c.chute) c.vy = Math.min(-5.5, c.vy + 12 * dt);
      c.p[1] += c.vy * dt; c.p[0] += (D.at[0] - c.p[0]) * Math.min(1, dt * 0.25); c.p[2] += (D.at[2] - c.p[2]) * Math.min(1, dt * 0.25); const gy = g.world.height(c.p[0], c.p[2]);
      if (c.p[1] <= gy) { c.p[1] = gy; D.phase = 'landed'; D.at = c.p.slice(); D.smokeT = 1200; g.audio.play('metalHit', { at: c.p, vol: 1, max: 200 }); g.fx.burst([c.p[0], gy + 0.5, c.p[2]], 30, [0.6, 0.5, 0.35], 4, 1, 0.1); this._dropCol(true); this._spawnGuards(D, 4); } }
    if (D.phase === 'landed' || D.phase === 'open') { D.smokeT -= dt; for (const c of D.guards || []) if (c && !c.dead && Math.hypot(c.pos[0] - D.at[0], c.pos[2] - D.at[2]) > 45) { c.home = [D.at[0], D.at[2]]; } }
    if (D.cutting) { const pd = Math.hypot(D.at[0] - P[0], D.at[2] - P[2]); if (pd > 4 || g.equip.hand !== 'blowtorch' || g.player.dead) { D.cutting = false; g.ui.readProgress(null); } else { D.cut += dt; g.player.vel[0] = g.player.vel[2] = 0; if (Math.random() < dt * 14) g.fx.burst([D.at[0], D.at[1] + 1.4, D.at[2] + 3], 3, [3, 2.2, 1], 3, 0.25, 0.02, 6); if (Math.random() < dt * 2) g.audio.play('torchHiss', { at: D.at, vol: 0.6 }); g.ui.readProgress(Math.min(1, D.cut / 6), 'Cortando a trava');
        if (D.cut >= 6) { D.cutting = false; g.ui.readProgress(null); this._openDrop(); } } }
    if (D.phase === 'open') { D.timer -= dt; if (D.timer < 30) { D.sirT = (D.sirT || 0) - dt; if (D.sirT <= 0) { D.sirT = 1.1; g.audio.play('alarm', { at: D.at, vol: 1, max: 600 }); } } if (D.timer <= 0) this._boomDrop(); }
    if (D.phase === 'gone' && !D.plane) this.s.drop = null; }
  _spawnGuards(o, n) { const g = this.g; o.guards = []; for (let k = 0; k < n; k++) { const a = Math.random() * 6.28, r = rnd(10, 22); const x = o.at[0] + Math.sin(a) * r, z = o.at[2] + Math.cos(a) * r; const c = g.creatures.spawnAt('soldier', x, g.world.height(x, z), z); if (c) { c.home = [o.at[0], o.at[2]]; c.eventGuard = true; o.guards.push(c); } } }
  _dropCol(on) { const g = this.g, D = this.s.drop; if (this._dc) { g.physics.remove(this._dc); this._dc = null; } if (on && D) { this._dc = g.physics.add({ type: 'box', x: D.at[0], z: D.at[2], y0: D.at[1] - 0.5, y1: D.at[1] + 2.6, hx: 1.2, hz: 3, rot: D.c ? D.c.rot : 0, platform: true }); } }
  _openDrop() { const g = this.g, D = this.s.drop; D.phase = 'open'; D.timer = DROP_T; const c = D.c ? D.c.rot : 0; const lx = Math.sin(c) * 3.8, lz = Math.cos(c) * 3.8;
    const loot = lootOf(DROP_LOOT, 7); D.lootDrop = { items: loot, x: D.at[0] + lx, y: D.at[1], z: D.at[2] + lz, rot: c, box: true, dropLoot: true }; g.drops.push(D.lootDrop); g.audio.play('door', { at: D.at, vol: 1 });
    g.ui.toast('📦 Container aberto! O painel começou a contar 15 minutos para a AUTODESTRUIÇÃO (explode como 3 C4, 30 m). Pegue o que der e corra!', 'danger'); }
  _boomDrop() { const g = this.g, D = this.s.drop, p = [D.at[0], D.at[1] + 1, D.at[2]]; D.phase = 'gone'; this._dropCol(false); if (D.lootDrop) { const i = g.drops.indexOf(D.lootDrop); if (i >= 0) g.drops.splice(i, 1); }
    g.explode(p, null, { r: 30, dmg: 4500, playerDmg: 0, kind: 'c4', cause: 'explosão do container', vis: 'c4', wreck: 18 }); if (g.struct) for (let k = 0; k < 2; k++) g.struct.blast(p, 30, 0, 'c4'); if (g.vehicles && g.vehicles.blast) g.vehicles.blast(p, 14, 2500);
    const P = g.player, d = Math.hypot(P.pos[0] - p[0], P.pos[2] - p[2]); if (!P.dead && d < 30) { if (d < 12) g.damage(9999, 'explosão do container'); else { const k = 1 - (d - 12) / 18; g.damage(25 + 80 * k, 'explosão do container'); g.knockback(Math.atan2(P.pos[0] - p[0], P.pos[2] - p[2]), 12 * k + 4); } }
    g.cam.shake = Math.max(g.cam.shake, Math.max(0.3, 1.6 - d / 60)); }
  // ---------- satélite ----------
  _startSat() { const g = this.g; const at = this.landSpot(rnd(-2500, 2500), rnd(-2500, 2500), 0, 1600, 6) || this.landSpot(0, 0, 300, 3500, 8); if (!at) return; const a = Math.random() * Math.PI * 2;
    this.s.sat = { phase: 'sky', t0: this.clock(), at, sky: [Math.sin(a), 0.55, Math.cos(a)], parts: PARTS, fall: 0 }; this.s.lastSat = this.g.env.day;
    g.ui.danger && g.ui.danger('🛰️ Tem um objeto estranho no céu, o que será isso?'); g.ui.toast('🛰️ Tem um objeto estranho no céu, o que será isso? (olhe para o céu)', 'warn'); }
  _satSkyPos(S, eye, k) { const L = Math.hypot(...S.sky); const d = [S.sky[0] / L, S.sky[1] / L, S.sky[2] / L]; return [eye[0] + d[0] * 1800, eye[1] + d[1] * 1800, eye[2] + d[2] * 1800]; }
  _satTick(dt) { const g = this.g, S = this.s.sat; if (!S) return; const P = g.player;
    if (S.phase === 'sky') { if (this.clock() - S.t0 >= SAT_DAYS) { S.phase = 'fall'; S.fall = 0; g.ui.toast('☄️ O objeto do céu está caindo! Uma bola de fogo cruza o céu…', 'danger'); } return; }
    if (S.phase === 'fall') { S.fall += dt; const k = Math.min(1, S.fall / 30); const top = [S.at[0] + S.sky[0] * 2600, S.at[1] + 2600, S.at[2] + S.sky[2] * 2600]; S.p = [top[0] + (S.at[0] - top[0]) * k, top[1] + (S.at[1] - top[1]) * k * k, top[2] + (S.at[2] - top[2]) * k];
      if (!S.voice || S.voice.done) S.voice = null; if ((S.rumT = (S.rumT || 0) - dt) <= 0) { S.rumT = 1.6; g.audio.play('rumble', { at: S.p, vol: 1, max: 4000 }); } if (k >= 1) this._satImpact(); return; }
    if (S.phase === 'down') { S.guards = (S.guards || []).filter((c) => c && !c.dead && g.creatures.list.includes(c)); S.scav = (S.scav || []).filter((c) => c && !c.dead && g.creatures.list.includes(c));
      if (this.clock() - (S.hitDay || 0) < 3 && (S.treeT = (S.treeT || 0) - dt) <= 0) { S.treeT = 2; for (const t of g.world.trees || []) { if (t.felled || Math.abs(t.x - S.at[0]) > 85 || Math.abs(t.z - S.at[2]) > 85 || Math.hypot(t.x - S.at[0], t.z - S.at[2]) > 85) continue; t.felled = true; t.regrowAt = g.env.day + 3; if (t.collider) t.collider.ghost = true; try { g.groups[t.type].dirty(t); g.groups.stump.dirty(t); } catch (e) { /* grupo */ } } } /* árvores que carregaram depois (longe na hora da queda) também ficam derrubadas */
      if (S.fireT > 0) { S.fireT -= dt; if (Math.hypot(S.at[0] - P.pos[0], S.at[2] - P.pos[2]) < 220 && Math.random() < dt * 6) g.fx.fire([S.at[0] + rnd(-6, 6), S.at[1] - 1, S.at[2] + rnd(-6, 6)], 1); }
      for (const c of S.scav) { const d = Math.hypot(c.pos[0] - S.at[0], c.pos[2] - S.at[2]); if (d > 7) { c.home = [S.at[0], S.at[2]]; c.state = c.state === 'chase' ? c.state : 'return'; } else if (S.parts > 0) { c.workT = (c.workT || 0) + dt; if (Math.random() < dt * 10) g.fx.burst([S.at[0] + rnd(-1, 1), S.at[1] + 1.2, S.at[2] + rnd(-1, 1)], 3, [3, 2.2, 1], 3, 0.25, 0.02, 6); if (c.workT > 90) { c.workT = 0; S.parts--; g.audio.play('torchHiss', { at: S.at, vol: 0.8, max: 80 }); } }
        const pd = Math.hypot(c.pos[0] - P.pos[0], c.pos[2] - P.pos[2]); if (pd < 2.2 && !P.dead && !((c.pushT || 0) > g.env.elapsed)) { c.pushT = g.env.elapsed + 2; g.knockback(Math.atan2(P.pos[0] - c.pos[0], P.pos[2] - c.pos[2]), 14); g.damage(6, c.def.name); g.audio.play('punch', { at: c.pos }); g.ui.toast('🤖 O robô sucateiro te empurrou para longe!', 'warn'); } }
      if (S.parts <= 0 && !S.taken) { S.taken = true; const Y = this.nearestYard(S.at[0], S.at[2]); for (const c of [...S.scav, ...S.guards]) g.creatures.remove(c); S.scav = []; S.guards = []; S.goneT = 30; g.ui.toast(`🚚 Os robôs desmontaram o satélite e levaram as peças para o ${Y ? Y.name : 'ferro-velho mais próximo'}.`, 'warn'); }
      if (!S.taken && !S.freeT && !S.guards.length && !S.scav.length && S.spawned) { S.freeT = SAT_FREE; g.ui.toast(`🛰️ Todos os robôs do satélite foram destruídos! Você tem 20 minutos para desmontar as ${S.parts} peças com o maçarico.`, 'ok'); }
      if (S.freeT > 0) { S.freeT -= dt; if (S.freeT <= 0) { S.taken = true; S.goneT = 1; g.ui.toast('🚚 Outros robôs vieram e levaram o que sobrou do satélite.', 'info'); } }
      if (S.dis) { const pd = Math.hypot(S.at[0] - P.pos[0], S.at[2] - P.pos[2]); if (pd > 6 || g.equip.hand !== 'blowtorch' || P.dead || S.parts <= 0) { S.dis = null; g.ui.readProgress(null); } else { S.dis.t += dt; if (Math.random() < dt * 14) g.fx.burst([S.at[0], S.at[1] + 1.2, S.at[2]], 3, [3, 2.2, 1], 3, 0.25, 0.02, 6); g.ui.readProgress(Math.min(1, S.dis.t / 5), 'Desmontando peça');
          if (S.dis.t >= 5) { S.dis = null; g.ui.readProgress(null); S.parts--; for (const [id, n] of lootOf(SAT_LOOT, 2)) g.give(id, n); g.audio.play('metalHit', { at: S.at }); g.ui.toast(`🛰️ Peça desmontada (${S.parts} restante${S.parts === 1 ? '' : 's'})`, 'ok'); } } }
      if (S.goneT > 0) { S.goneT -= dt; if (S.goneT <= 0) S.wreckGone = true; }
      if (S.crater && this.clock() >= S.crater.until) { g.world.setDigs(S.crater.orig); S.crater = null; }
      if (S.wreckGone && !S.crater) { if (this._sc) { g.physics.remove(this._sc); this._sc = null; } this.s.sat = null; } } }
  _satImpact() { const g = this.g, S = this.s.sat, p = S.at; S.phase = 'down'; S.fireT = 600; S.hitDay = this.clock(); S.smokeUntil = this.clock() + 1; S.p = p.slice();
    g.explode([p[0], p[1] + 1, p[2]], null, { r: 40, dmg: 3000, playerDmg: 0, kind: 'c4', cause: 'queda do satélite', vis: 'c4', wreck: 30 }); g.audio.play('carBoom', { at: p, vol: 1, max: 5000 }); g.audio.play('thunder', { at: p, vol: 1, max: 6000 });
    let n = 0; for (const t of g.world.trees || []) { if (t.felled) continue; const d = Math.hypot(t.x - p[0], t.z - p[2]); if (d > 85 || n > 90) continue; n++; try { g._fellTree(t, Math.atan2(t.x - p[0], t.z - p[2])); } catch (e) { /* árvore já caída */ } }
    const P = g.player, dP = Math.hypot(P.pos[0] - p[0], P.pos[2] - p[2]); if (!P.dead) { if (dP < 25) g.damage(9999, 'queda do satélite'); else if (dP < 110) { const k = 1 - (dP - 25) / 85; g.damage(15 + 70 * k, 'onda de choque'); g.knockback(Math.atan2(P.pos[0] - p[0], P.pos[2] - p[2]), 8 + 16 * k); if (k > 0.3 && g.faintPlayer) g.faintPlayer(3 + 6 * k, '💥 A onda de choque te derrubou'); } }
    g.cam.shake = Math.max(g.cam.shake, Math.max(0.25, 2 - dP / 700)); g.windGust = Math.max(g.windGust || 0, 5); g.gustAt = p.slice();
    // cratera (some depois de 5 dias): guarda a altura original de cada vértice
    { const w = g.world, C = 3, R = 16, depth = 4, seen = new Set(), list = [], orig = []; const nn = Math.ceil(R / C) + 1; for (let i = -nn; i <= nn; i++) for (let j = -nn; j <= nn; j++) { const v = w.digVertex(p[0] + i * C, p[2] + j * C); const key = v.gi + ',' + v.gj; if (seen.has(key)) continue; seen.add(key); const dd = Math.hypot(v.x - p[0], v.z - p[2]); if (dd > R) continue; const add = depth * (1 - Math.pow(dd / R, 2)); if (add < 0.08) continue; list.push([v.gi, v.gj, Math.min(6, v.d + add)]); orig.push([v.gi, v.gj, v.d]); }
      if (list.length) { w.setDigs(list); S.crater = { orig, until: this.clock() + CRATER_DAYS }; } S.at = [p[0], w.height(p[0], p[2]) + 0.3, p[2]]; }
    this._sc = g.physics.add({ type: 'box', x: S.at[0], z: S.at[2], y0: S.at[1] - 1, y1: S.at[1] + 2, hx: 1.2, hz: 1.6, rot: 0.4, platform: true });
    this._spawnGuards(S, 4); S.scav = []; for (let k = 0; k < 2; k++) { const a = Math.random() * 6.28; const x = S.at[0] + Math.sin(a) * 4, z = S.at[2] + Math.cos(a) * 4; const c = g.creatures.spawnAt('hunter', x, g.world.height(x, z), z); if (c) { c.scav = true; c.home = [S.at[0], S.at[2]]; c.holdTool = 'blowtorch'; S.scav.push(c); } } S.spawned = true;
    g.ui.toast('☄️ O SATÉLITE CAIU! A fumaça enorme mostra onde. Robôs armados e sucateiros já estão lá desmontando as peças…', 'danger'); }
  // ---------- E: container, satélite e carros do ferro-velho ----------
  _targets(p) { const g = this.g, out = [], D = this.s.drop, S = this.s.sat;
    if (D && D.phase === 'landed' && Math.abs(D.at[0] - p[0]) < 5 && Math.abs(D.at[2] - p[2]) < 5) out.push({ x: D.at[0], y: D.at[1] + 1.3, z: D.at[2], r: 4, prio: 1.4, label: () => g.equip.hand === 'blowtorch' ? 'Cortar a trava do container com o maçarico (6 s)' : 'Container trancado — segure o maçarico na mão para cortar a trava', use: () => { if (g.equip.hand !== 'blowtorch') return g.ui.toast('🔥 Precisa do maçarico na mão para abrir o container', 'warn'); D.cutting = true; D.cut = 0; } });
    if (S && S.phase === 'down' && !S.taken && S.parts > 0 && Math.abs(S.at[0] - p[0]) < 6 && Math.abs(S.at[2] - p[2]) < 6) out.push({ x: S.at[0], y: S.at[1] + 1, z: S.at[2], r: 5, prio: 1.3, label: () => (S.guards && S.guards.length) || (S.scav && S.scav.length) ? `Satélite (${S.parts} peças) — os robôs estão desmontando` : g.equip.hand === 'blowtorch' ? `Desmontar peça do satélite com o maçarico (${S.parts} restantes)` : `Satélite: ${S.parts} peças — segure o maçarico para desmontar`, use: () => { if ((S.guards && S.guards.length) || (S.scav && S.scav.length)) return g.ui.toast('🤖 Destrua os robôs primeiro', 'warn'); if (g.equip.hand !== 'blowtorch') return g.ui.toast('🔥 Precisa do maçarico na mão', 'warn'); S.dis = { t: 0 }; } });
    for (const Y of this.yards || []) { if (Math.abs(Y.x - p[0]) > 70 || Math.abs(Y.z - p[2]) > 70) continue; for (const c of Y.cars) { if (Math.abs(c.x - p[0]) > 4 || Math.abs(c.z - p[2]) > 4 || Math.abs(c.y + c.h * 0.5 - p[1] - 1) > 2.2) continue;
        out.push({ x: c.x, y: c.y + c.h * 0.6, z: c.z, r: 3, prio: 0.9, label: () => this.clock() - (c.looted || 0) < 2 && c.looted ? 'Carro velho (já revistado — volte em uns dias)' : 'Revistar carro velho', use: () => this._lootCar(c) }); } }
    return out; }
  _lootCar(c) { const g = this.g; if (c.looted && this.clock() - c.looted < 2) return g.ui.toast('Nada de útil aqui por enquanto', 'info'); c.looted = this.clock(); g.player.doAction && g.player.doAction('pickup', null); g.audio.play('metalHit', { at: [c.x, c.y, c.z], vol: 0.6 }); const got = lootOf(CAR_LOOT, 2 + Math.floor(Math.random() * 2)); for (const [id, n] of got) g.give(id, n); }
  smokeSources() { const out = [], D = this.s.drop, S = this.s.sat; if (D && (D.phase === 'landed' || D.phase === 'open') && D.smokeT > 0) out.push({ x: D.at[0], y: D.at[1] + 2.6, z: D.at[2], cov: false, seed: 0.3, col: [1.35, 1.15, 0.25, 1], big: 0.8 });
    if (S && S.phase === 'down' && this.clock() < (S.smokeUntil || 0)) { out.push({ x: S.at[0], y: S.at[1], z: S.at[2], cov: false, seed: 0.1, col: [0.45, 0.42, 0.4, 1], big: 3 }); out.push({ x: S.at[0] + 5, y: S.at[1], z: S.at[2] - 4, cov: false, seed: 0.6, col: [0.5, 0.47, 0.45, 1], big: 2.5 }); } return out; }
  // ---------- laço ----------
  update(dt) { const g = this.g; if (g.state !== 'playing' && g.state !== 'paused') return; if (!this.yards) this._buildYards(); if (g.netClient) return;
    const s = this.s, cl = this.clock(), h = g.env.hours; if (s.nextDrop == null) s.nextDrop = cl + rnd(0.6, 1.4);
    if (!s.drop && cl >= s.nextDrop && h > 7 && h < 18) { this._startDrop(); s.nextDrop = cl + rnd(1.2, 2.4); }
    if (!s.sat && g.env.day % SAT_EVERY === 0 && h >= 9 && s.lastSat !== g.env.day) this._startSat();
    this._dropTick(dt); this._satTick(dt); this._yardGuards(dt); this._hudTick(); }
  _hudTick() { const g = this.g, D = this.s.drop, P = g.player; let html = ''; if (D && D.phase === 'open' && Math.hypot(D.at[0] - P.pos[0], D.at[2] - P.pos[2]) < 90) { const t = Math.max(0, D.timer); html = `💣 AUTODESTRUIÇÃO DO CONTAINER <b>${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}</b>${t < 30 ? ' — CORRA!' : ''}`; }
    let el = this._hud; if (!html) { if (el) el.style.display = 'none'; return; } if (!el) { el = this._hud = document.createElement('div'); el.style.cssText = 'position:fixed;left:50%;top:14%;transform:translateX(-50%);background:rgba(40,8,6,.85);border:2px solid #e04030;color:#ffd8c8;padding:8px 16px;border-radius:8px;font:600 16px system-ui;z-index:30;pointer-events:none'; document.body.appendChild(el); }
    if (el._h !== html) { el._h = html; el.innerHTML = html; } el.style.display = ''; }
  render(items, eye) { const g = this.g, D = this.s.drop, S = this.s.sat;
    if (D) { if (D.plane) { const pl = D.plane; if (Math.hypot(pl.p[0] - eye[0], pl.p[2] - eye[2]) < 4000) items.push({ mesh: this.M.plane, model: mat4.compose(pl.p, Math.atan2(pl.dir[0], pl.dir[1])), sphere: [pl.p[0], pl.p[1], pl.p[2], 25], fogMul: 0.35 }); }
      if (D.c && D.phase !== 'gone') { const c = D.c, pp = D.phase === 'fall' ? c.p : D.at; items.push({ mesh: this.M.box, model: mat4.compose(pp, c.rot), sphere: [pp[0], pp[1] + 1.3, pp[2], 4] }); if (D.phase === 'fall' && c.chute) items.push({ mesh: this.M.chute, model: mat4.compose(pp, c.rot), sphere: [pp[0], pp[1] + 8, pp[2], 8] }); } }
    if (S) { if (S.phase === 'sky') { const k = Math.min(1, (this.clock() - S.t0) / SAT_DAYS); const sp = this._satSkyPos(S, eye, k); const sz = 8 + 70 * k * k; const fire = k > 0.66; items.push({ mesh: fire ? this.M.fire : this.M.sun, model: mat4.compose(sp, 0, sz), emissive: 4, fogMul: 0, shadow: false, sphere: [sp[0], sp[1], sp[2], sz] });
        if (fire) for (let i = 1; i <= 6; i++) { const q = [sp[0] + S.sky[0] * sz * i * 1.4, sp[1] + sz * 0.6 * i, sp[2] + S.sky[2] * sz * i * 1.4]; items.push({ mesh: this.M.smoke, model: mat4.compose(q, i, sz * (0.6 + i * 0.25)), alpha: 0.5 - i * 0.06, fogMul: 0, shadow: false, sphere: [q[0], q[1], q[2], sz * 3] }); } }
      if (S.phase === 'fall' && S.p) { const p = S.p; items.push({ mesh: this.M.fire, model: mat4.compose(p, 0, 14), emissive: 5, fogMul: 0.1, shadow: false, sphere: [p[0], p[1], p[2], 16] }); items.push({ mesh: this.M.sat, model: mat4.compose(p, S.fall, 2), tint: [0.3, 0.2, 0.15, 1], sphere: [p[0], p[1], p[2], 8] });
        for (let i = 1; i <= 14; i++) { const q = [p[0] + S.sky[0] * i * 22, p[1] + i * 22, p[2] + S.sky[2] * i * 22]; items.push({ mesh: this.M.smoke, model: mat4.compose(q, i, 6 + i * 2.2), alpha: Math.max(0.05, 0.6 - i * 0.035), fogMul: 0.15, shadow: false, sphere: [q[0], q[1], q[2], 40] }); } }
      if (S.phase === 'down' && !S.wreckGone) items.push({ mesh: this.M.sat, model: mat4.compose([S.at[0], S.at[1] - 0.6, S.at[2]], 0.4, 1, 0.35), tint: [0.55 + 0.45 * (S.parts / PARTS), 0.45 + 0.4 * (S.parts / PARTS), 0.35, 1], sphere: [S.at[0], S.at[1], S.at[2], 6] }); }
    for (const Y of this.yards || []) { if (Math.hypot(Y.x - eye[0], Y.z - eye[2]) > 700) continue; const F = Y.factory; items.push({ mesh: this.M.factory, model: mat4.compose([F.x, F.y, F.z], F.rot), sphere: [F.x, F.y + 6, F.z, 26] });
      for (const c of Y.cars) { const m = this.M.cars[c.t + (c.ci || 0)]; if (!m) continue; items.push({ mesh: m, model: mat4.compose([c.x, c.y, c.z], c.rot, 1, 0, c.tilt), tint: [0.72, 0.58, 0.48, 1], sphere: [c.x, c.y + 0.8, c.z, 3] }); } } }
}
