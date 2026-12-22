// Mineração: VEIOS de minério espalhados pela ilha (ferro, ouro, cobre, prata e chumbo — 1 de cada em cada região,
// 3 de cada no deserto e em volta do vulcão, sempre em lugar plano), que só a MÁQUINA DE MINERAÇÃO perfura, e as
// FORMIGAS PERFURADORAS (brocas nas duas patas da frente): ficam paradas ou vão até uma pedra/veio perto e perfuram;
// se você chega perto elas atacam e mordem; quase mortas, levantam as brocas, cavam o chão e somem na terra.
import { mat4, quat, rng } from '../engine/math.js';
import { WATER, TOXIC } from './world.js';
import { MAP } from './mapdata.js';
import { ITEMS } from './items.js';
import { veinMesh, rigHeadMesh, rigBitMesh, antDrillMesh, beamMat } from './minemesh.js';

export const VEINS = {
  iron: { name: 'Ferro', ore: 'ore_iron', w: 30 },
  copper: { name: 'Cobre', ore: 'ore_copper', w: 24 },
  lead: { name: 'Chumbo', ore: 'ore_lead', w: 18 },
  silver: { name: 'Prata', ore: 'ore_silver', w: 15 },
  gold: { name: 'Ouro', ore: 'ore_gold', w: 13 },
};
export const RIG_W = 150, RIG_SLOT = 100, RIG_SLOTS = 4, RIG_RATE = 7; // 150 W; 4 × 100; 1 minério a cada 7 s
const VEIN_GAP = 140;

export class Mining {
  constructor(game) { this.g = game; this.veins = null; this.seen = new Set(); this.mesh = null; this.spawnT = 4; }
  // ---------- veios ----------
  // cada REGIÃO da ilha (floresta, pântano, neve, montanhas, névoa tóxica, deserto e vulcão) tem 1 veio de cada minério,
  // sempre em lugar plano e em ponto aleatório; o DESERTO e a área em volta do VULCÃO (perigosos) têm 3 de cada
  _gen() {
    const g = this.g, w = g.world; if (!w || !w.height) return; const r = rng((w.seed || 1337) * 7 + 911); const out = []; const types = Object.keys(VEINS);
    const mtn = w.mtn || [], mil = (w.sites || []).filter((s) => s.kind === 'military'), towns = (w.sites || []).filter((s) => s.kind === 'city' || s.kind === 'village');
    if (g.storms && g.storms._pickVolcano) try { g.storms._pickVolcano(); } catch (e) { /* sem vulcão */ }
    const volc = w.volcano || (g.storms && g.storms.volc) || null, VR = 650;
    const region = (x, z, h) => { if (volc && Math.hypot(volc.x - x, volc.z - z) < VR) return 'volcano'; if (w.toxicAt && w.toxicAt(x, z) > 0) return 'toxic';
      if (h > 60 || mtn.some((m) => Math.hypot(m.x - x, m.z - z) < m.r)) return 'mountain'; return w.biome ? w.biome(x, z) : 'forest'; };
    const danger = (x, z, h, rg) => { let d = 0.12; if (h > 45) d += 0.55; if (h > 90) d += 0.3; if (rg === 'volcano') d += 0.8; if (rg === 'toxic') d += 0.8; if (rg === 'mountain') d += 0.35;
      for (const s of mil) if (Math.hypot(s.x - x, s.z - z) < 420) { d += 0.6; break; } if (rg === 'snow') d += 0.45; else if (rg === 'desert') d += 0.5; else if (rg === 'swamp') d += 0.25; return d; };
    // grade rápida de árvores, pedras e prédios para o veio não nascer em cima deles
    const grid = new Map(), K = (x, z) => Math.floor(x / 12) + ',' + Math.floor(z / 12); const put = (o, r0) => { const k = K(o.x, o.z); let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push([o.x, o.z, r0]); };
    for (const t of w.trees || []) put(t, 4.2); for (const o of w.rocks || []) put(o, 3.5 + (o.s || 1)); for (const bd of w.buildings || []) if (bd && bd.x !== undefined) put(bd, 28);
    const blocked = (x, z) => { for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const a = grid.get((Math.floor(x / 12) + i) + ',' + (Math.floor(z / 12) + j)); if (a) for (const [ox, oz, r0] of a) if (Math.hypot(ox - x, oz - z) < r0) return true; } return false; };
    // lugar plano: o meio e 8 pontos em volta (raio 3,5 m) quase na mesma altura
    const CH = (x, z) => w.coarseHeight(x, z); /* altura do grid grosso (rápida; a exata custa caro longe de você) */
    let relax = 1; const flat = (x, z, h) => { for (let k = 0; k < 8; k++) { const a = k * 0.785; for (const R of [6, 13]) if (Math.abs(CH(x + Math.cos(a) * R, z + Math.sin(a) * R) - h) > (R < 10 ? 0.5 : 1.0) * relax) return false; } return true; };
    const ok = (x, z, gap) => { const h = CH(x, z); if (h < WATER + 1.5) return null; if (!flat(x, z, h)) return null; if (w.caveAt && w.caveAt(x, z)) return null; if (w.inLake && w.inLake(x, z, 8)) return null;
      if (towns.some((s) => Math.hypot(s.x - x, s.z - z) < (s.r || 160) + 40)) return null; if (Math.hypot(x - TOXIC.x, z - TOXIC.z) < TOXIC.city) return null;
      if (w.roadDist && w.roadDist(x, z) < 12) return null; if (out.some((v) => Math.hypot(v.x - x, v.z - z) < gap)) return null; if (blocked(x, z)) return null; return h; };
    const W = -MAP.x0 * 2, H = -MAP.z0 * 2;
    // 1) sorteia muitos pontos planos e separa por região
    const cand = {}; for (let n = 0; n < 26000; n++) { const x = MAP.x0 + r() * W, z = MAP.z0 + r() * H; const h = CH(x, z); if (h < WATER + 1.5) continue; const rg = region(x, z, h); (cand[rg] || (cand[rg] = [])).push([x, z]); }
    if (volc) { const L = cand.volcano || (cand.volcano = []); for (let n = 0; n < 5000; n++) { const a = r() * 6.283, d = 120 + Math.sqrt(r()) * (VR - 120); L.push([volc.x + Math.cos(a) * d, volc.z + Math.sin(a) * d]); } }
    { const L = cand.toxic || (cand.toxic = []); for (let n = 0; n < 3000; n++) { const a = r() * 6.283, d = TOXIC.city + r() * (TOXIC.r - TOXIC.city); L.push([TOXIC.x + Math.cos(a) * d, TOXIC.z + Math.sin(a) * d]); } }
    // 2) em cada região, 1 veio de cada tipo (3 de cada no deserto e no vulcão), em pontos aleatórios planos e longe um do outro
    for (const rg of ['forest', 'swamp', 'snow', 'mountain', 'toxic', 'desert', 'volcano']) { const L = cand[rg]; if (!L || !L.length) continue; const per = rg === 'desert' || rg === 'volcano' ? 3 : 1;
      for (const type of types) for (let k = 0; k < per; k++) { for (let t = 0; t < 700; t++) { const [x, z] = L[Math.floor(r() * L.length)]; const h0 = CH(x, z); if (region(x, z, h0) !== rg) continue; relax = t >= 550 ? 3.5 : t >= 400 ? 2 : 1; /* morro do vulcão/neve: aceita o mais plano que achar */ const h = ok(x, z, t < 250 ? VEIN_GAP : 30); if (h == null) continue;
          out.push({ id: out.length, x, z, y: h, type, rot: r() * 6.283, s: 0.85 + r() * 0.35, danger: danger(x, z, h, rg), region: rg, antT: 0 }); break; } } }
    this.veins = out;
  }
  ensure() { if (!this.veins) this._gen(); return this.veins || []; }
  // altura exata do veio só quando você chega perto (a do grid grosso serve de longe)
  _fixY(v) { if (!v.yOk) { v.y = this.g.world.height(v.x, v.z); v.yOk = true; } return v.y; }
  veinAt(x, z, r = 2.5) { let best = null, bd = r; for (const v of this.ensure()) { const d = Math.hypot(v.x - x, v.z - z); if (d < bd) { bd = d; best = v; } } return best; }
  rigOn(v) { return this.g.build.pieces.find((p) => p.type === 'drillrig' && Math.hypot(p.x - v.x, p.z - v.z) < 1.5) || null; }
  serialize() { return [...this.seen]; }
  load(a) { this.seen = new Set(Array.isArray(a) ? a : []); }

  // ---------- atualização ----------
  update(dt) {
    this._dt = dt; const g = this.g, P = g.player; if (!P || !g.world) return; const V = this.ensure();
    // descobre os veios perto de você (aparecem no mapa)
    for (const v of V) if (!this.seen.has(v.id) && Math.abs(v.x - P.pos[0]) < 45 && Math.abs(v.z - P.pos[2]) < 45 && Math.hypot(v.x - P.pos[0], v.z - P.pos[2]) < 40) { this.seen.add(v.id); g.ui.toast(`⛏️ Você achou um veio de ${VEINS[v.type].name.toLowerCase()} — só a máquina de mineração perfura (marcado no mapa)`, 'info'); }
    // formigas perto dos veios (mais nos veios perigosos)
    this.spawnT -= dt; if (this.spawnT <= 0 && g.creatures && !g.netClient) { this.spawnT = 5; const now = g.env.elapsed;
      for (const v of V) { const d = Math.hypot(v.x - P.pos[0], v.z - P.pos[2]); if (d > 110 || d < 35 || now < v.antT) continue; v.antT = now + 420;
        const want = 1 + (v.danger > 0.7 ? 1 : 0) + (v.danger > 1.3 ? 1 : 0); const have = g.creatures.list.filter((c) => c.kind === 'ant' && !c.dead && Math.hypot(c.pos[0] - v.x, c.pos[2] - v.z) < 40).length;
        for (let i = have; i < want; i++) { const a = Math.random() * 6.283, rr = 5 + Math.random() * 9, x = v.x + Math.cos(a) * rr, z = v.z + Math.sin(a) * rr; const h = g.world.height(x, z); if (h < WATER + 0.5) continue; const c = g.creatures.spawnAt('ant', x, h, z); if (c) { c.state = 'antIdle'; c.timer = 1 + Math.random() * 3; c.home = [v.x, v.z]; } } } }
    // formigas que entraram na terra
    if (g.creatures) for (const c of [...g.creatures.list]) if (c.kind === 'ant' && c.gone) g.creatures.remove(c);
    // máquinas de mineração
    for (const p of g.build.pieces) { if (p.type !== 'drillrig') continue; const d = p.data || (p.data = {}); if (!d.slots) d.slots = [0, 0, 0, 0]; if (d.on === undefined) d.on = true;
      const v = p._vein || (p._vein = this.veinAt(p.x, p.z, 2.5)); const tot = d.slots.reduce((a, n) => a + n, 0); d.full = tot >= RIG_SLOT * RIG_SLOTS; d.run = !!v && !d.full && d.on !== false; d.vein = v ? v.type : null;
      const work = d.run && p.powered; p._work = work;
      if (work) { d.prog = (d.prog || 0) + dt; while (d.prog >= RIG_RATE) { d.prog -= RIG_RATE; const i = d.slots.findIndex((n) => n < RIG_SLOT); if (i < 0) break; d.slots[i]++; if (d.slots.every((n) => n >= RIG_SLOT) && Math.hypot(p.x - P.pos[0], p.z - P.pos[2]) < 60) { g.audio.play('click'); g.ui.toast('⛏️ A máquina de mineração está CHEIA (400) e parou — retire o minério', 'warn'); } } }
      p._spinV = (p._spinV || 0) + ((work ? 26 : 0) - (p._spinV || 0)) * Math.min(1, dt * (work ? 1.5 : 0.8)); p._spin = ((p._spin || 0) + dt * p._spinV) % 6.2832; if (work) p._ph = (p._ph || 0) + dt;
      const lift = work ? 0.38 - 0.3 * Math.sin((p._ph || 0) * 0.55) : 1.0; p._lift = p._lift === undefined ? lift : p._lift + (lift - p._lift) * Math.min(1, dt * 1.2);
      if (p._spinV > 2) { const dd = Math.hypot(p.x - P.pos[0], p.z - P.pos[2]); if (dd < 45) g.audio.loopAt && g.audio.loopAt('rig' + (d.uid || p.x), 'minerar', [p.x, p.y + 1, p.z], { max: 45, vol: 0.9 * Math.min(1, p._spinV / 20), rate: 0.85 });
        if (work && dd < 60 && Math.random() < dt * 6) { const L = VEIN_COL[d.vein] || [0.4, 0.3, 0.2]; g.fx.burst([p.x + (Math.random() - 0.5) * 0.4, p.y + 0.15, p.z + (Math.random() - 0.5) * 0.4], 3, Math.random() < 0.5 ? L : [0.42, 0.33, 0.24], 2.2, 0.6, 0.05); } } }
  }
  takeOre(p) { const g = this.g, d = p.data; if (!d || !d.slots) return; const v = VEINS[d.vein] || (p._vein && VEINS[p._vein.type]); if (!v) return; let got = 0;
    for (let i = 0; i < d.slots.length; i++) { while (d.slots[i] > 0) { const k = g.inv.add(v.ore, d.slots[i]); if (!k) break; d.slots[i] -= k; got += k; } if (d.slots[i] > 0) break; }
    // o que sobrou passa para os primeiros compartimentos
    const tot = d.slots.reduce((a, n) => a + n, 0); d.slots = [0, 0, 0, 0]; let left = tot; for (let i = 0; i < 4 && left > 0; i++) { d.slots[i] = Math.min(RIG_SLOT, left); left -= d.slots[i]; }
    if (got) { g.audio.play('pickup'); g.ui.toast(`+${got} ${ITEMS[v.ore].name}${tot ? ` (mochila cheia, ficaram ${tot})` : ''}`, 'ok'); } else g.ui.toast(tot ? 'Mochila cheia' : 'A máquina está vazia', 'warn'); }

  // ---------- formiga perfuradora ----------
  // devolve true quando cuidou do bicho (parada, indo até a pedra, perfurando ou fugindo pela terra); false = luta normal
  antThink(c, dt, dist, canSee, set) {
    const g = this.g, P = g.player, def = c.def; c.drilling = false; c.digging = false;
    if (c.state === 'antBurrow') { // levanta as brocas, cava o chão e some na terra
      c.burT = (c.burT || 0) + dt; c.drilling = true; c.digging = true; set(0, null); const gy = g.world.height(c.pos[0], c.pos[2]);
      if (Math.random() < dt * 14) g.fx.burst([c.pos[0] + (Math.random() - 0.5) * 0.6, gy + 0.1, c.pos[2] + (Math.random() - 0.5) * 0.6], 4, [0.36, 0.27, 0.17], 3.5, 0.7, 0.07);
      if (c.burT > 1.1) { c.airborne = true; c.pos[1] -= dt * 0.22; c.collider.ghost = true; }
      if (c.burT > 4.2) { c.gone = true; c.dead = true; c.looted = true; g.fx.burst([c.pos[0], gy + 0.1, c.pos[2]], 18, [0.36, 0.27, 0.17], 3, 0.9, 0.08); }
      return true; }
    if (!c.dead && c.hp < def.hp * 0.3) { c.state = 'antBurrow'; c.burT = 0; g.audio.play('rockbreak', { at: c.pos, vol: 0.7 }); return true; }
    if (['chase', 'attack', 'hurt', 'search', 'return', 'leap', 'stun'].includes(c.state)) return false; // brigando: lógica normal (morde)
    if (!P.dead && !P.invis && !P.sleeping && (dist < 4 || (dist < 9 && canSee))) { c.state = 'chase'; c.alerted = 8; c.lastSeen = [P.pos[0], P.pos[2]]; g.audio.play('servo', { at: c.pos, max: 60, vol: 0.8 }); return false; }
    if (c.state !== 'antIdle' && c.state !== 'antGo' && c.state !== 'antMine') { c.state = 'antIdle'; c.timer = 2 + Math.random() * 3; }
    if (c.state === 'antIdle') { set(0, null); if (c.timer <= 0) { const t = this._rockNear(c); if (t) { c.rock = t; c.state = 'antGo'; c.timer = 14; } else c.timer = 4 + Math.random() * 4; } return true; }
    const R = c.rock; if (!R) { c.state = 'antIdle'; return true; }
    const dx = R.x - c.pos[0], dz = R.z - c.pos[2], dd = Math.hypot(dx, dz), stop = (R.s || 1) * (R.vein ? 1.6 : 0.9) + 0.9, face = Math.atan2(dx, dz);
    if (c.state === 'antGo') { if (dd > stop) set(def.walk, face); else { c.state = 'antMine'; c.timer = 10 + Math.random() * 12; } if (c.timer <= 0) { c.state = 'antIdle'; c.timer = 3; } return true; }
    // perfurando: as brocas giram na frente da pedra e sai o som de mineração
    set(0, face); c.drilling = true; const at = [c.pos[0], c.pos[1] + 0.4, c.pos[2]];
    if (dist < 40) g.audio.loopAt && g.audio.loopAt('ant' + (c.uid || c._sid), 'minerar', at, { max: 34, vol: 0.75, rate: 1.25 });
    if (dist < 60 && Math.random() < dt * 5) { const hx = c.pos[0] + Math.sin(c.yaw) * 0.85, hz = c.pos[2] + Math.cos(c.yaw) * 0.85; g.fx.burst([hx, g.world.height(hx, hz) + 0.35, hz], 3, Math.random() < 0.4 ? [1, 0.75, 0.35] : [0.5, 0.48, 0.45], 2.5, 0.4, 0.035); }
    if (c.timer <= 0) { c.state = 'antIdle'; c.timer = 5 + Math.random() * 6; c.rock = null; }
    return true; }
  _rockNear(c) { const g = this.g, w = g.world; let best = null, bd = 16; for (const v of this.ensure()) { const d = Math.hypot(v.x - c.pos[0], v.z - c.pos[2]); if (d < bd + 4) { bd = d - 4; best = { x: v.x, z: v.z, s: 1.4, vein: true }; } }
    for (const o of w.rocks || []) { if (o.mined || Math.abs(o.x - c.pos[0]) > bd || Math.abs(o.z - c.pos[2]) > bd) continue; const d = Math.hypot(o.x - c.pos[0], o.z - c.pos[2]); if (d < bd) { bd = d; best = o; } } return best; }

  // ---------- desenho ----------
  _meshes() { if (this.mesh) return this.mesh; const R = this.g.renderer; const m = { vein: {} }; for (const t of Object.keys(VEINS)) m.vein[t] = R.createMesh(veinMesh(t)); m.head = R.createMesh(rigHeadMesh()); m.bit = R.createMesh(rigBitMesh()); m.adrill = R.createMesh(antDrillMesh()); return (this.mesh = m); }
  render(items) {
    const g = this.g, eye = g.renderer.camPos || g.player.pos, M = this._meshes();
    for (const v of this.ensure()) { const dx = v.x - eye[0], dz = v.z - eye[2]; if (dx * dx + dz * dz > 260 * 260) continue; this._fixY(v); items.push({ mesh: M.vein[v.type], model: mat4.compose([v.x, v.y - 0.06, v.z], v.rot, v.s), sphere: [v.x, v.y, v.z, 3.5 * v.s], emissive: v.type === 'gold' || v.type === 'silver' ? 0.12 : 0 }); }
    for (const p of g.build.pieces) { if (p.type !== 'drillrig' || !p.model) continue; if (Math.hypot(p.x - eye[0], p.z - eye[2]) > 220) continue; const lift = p._lift ?? 1.0, sph = [p.x, p.y + 3, p.z, 5];
      items.push({ mesh: M.head, model: mat4.mul(mat4.create(), p.model, mat4.compose([0, lift, 0], 0)), sphere: sph });
      items.push({ mesh: M.bit, model: mat4.mul(mat4.create(), p.model, mat4.compose([0, lift - 0.75, 0], p._spin || 0)), sphere: sph }); }
    // brocas das patas da frente das formigas (giram quando perfuram, brigam ou cavam)
    if (g.creatures) for (const c of g.creatures.list) { if (c.kind !== 'ant' || !c.anim || !c.skel || c.gone) continue; if (Math.abs(c.pos[0] - eye[0]) > 170 || Math.abs(c.pos[2] - eye[2]) > 170) continue; /* brocas visíveis de longe também (antes sumiam a 70 m e a formiga parecia sem broca) */
      const sk = c.skel, p = sk.bug; if (!p) continue; const I = sk.index, n = p.legs / 2, front = (n - 1) / 2;
      const spin = c.dead ? 0 : c.drilling ? 34 : (c.state === 'chase' || c.state === 'attack') ? 14 : 0; c._dA = ((c._dA || 0) + (this._dt || 0.016) * spin) % 6.2832;
      for (const s of [1, -1]) { const S = s > 0 ? 'L' : 'R'; const bi = I[`${S}0b`]; if (bi === undefined) continue;
        const knee = [s * p.side + s * p.l1 * 0.8, p.h + p.l1 * 0.6, p.len * 0.3]; const foot = [knee[0] + s * p.l2 * 0.45, 0.0, knee[2] + front * p.l2 * 0.18]; const mid = [(knee[0] + foot[0]) / 2, (knee[1] + foot[1]) / 2, (knee[2] + foot[2]) / 2];
        const dir = [foot[0] - mid[0], foot[1] - mid[1], foot[2] - mid[2]]; const L = Math.hypot(...dir); const base = [mid[0] + dir[0] / L * 0.02, mid[1] + dir[1] / L * 0.02, mid[2] + dir[2] / L * 0.02]; const tip = [base[0] + dir[0], base[1] + dir[1], base[2] + dir[2]];
        const bm = beamMat(base, tip).m; const skin = c.anim.boneMats.subarray(bi * 16, bi * 16 + 16);
        const m = mat4.mul(mat4.create(), mat4.mul(mat4.create(), c.model, skin), mat4.mul(mat4.create(), bm, mat4.compose([0, 0, 0], c._dA * s, 1.3)));
        items.push({ mesh: M.adrill, model: m, sphere: [c.pos[0], c.pos[1] + 0.4, c.pos[2], 1.5] }); } }
  }
  // patas da frente: levantadas para frente perfurando a pedra, apontadas para o chão cavando
  pose(c) { const sk = c.skel, A = c.anim; if (!sk || !A || !A.extra) return; const I = sk.index;
    for (const s of [1, -1]) { const S = s > 0 ? 'L' : 'R', ia = I[`${S}0a`], ib = I[`${S}0b`]; if (ia === undefined) continue;
      if (c.dead || c.gone) { A.extra.delete(ia); A.extra.delete(ib); continue; }
      if (c.digging) { A.extra.set(ia, quat.fromEuler(0.5, -s * 0.2, -s * 0.15)); A.extra.set(ib, quat.fromEuler(0.6, 0, 0)); }
      else if (c.drilling) { const k = Math.sin((this.g.env.elapsed || 0) * 9 + s) * 0.06; A.extra.set(ia, quat.fromEuler(-0.25, -s * 0.55, s * (0.55 + k))); A.extra.set(ib, quat.fromEuler(-0.35, 0, 0)); }
      else { A.extra.set(ia, quat.fromEuler(0, -s * 0.3, s * 0.3)); A.extra.delete(ib); } } }
}
const VEIN_COL = { iron: [0.55, 0.3, 0.2], gold: [1.0, 0.8, 0.2], copper: [0.75, 0.45, 0.3], silver: [0.85, 0.87, 0.9], lead: [0.42, 0.44, 0.5] };
