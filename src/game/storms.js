// Clima pesado e vulcão:
//  • Vendaval: ventos fortíssimos que derrubam árvores perto do jogador (a árvore caindo machuca e destrói o que acertar).
//  • Tempestade de raios: raios caem pelo mapa; quem está com algo de ferro na mão pode ser atingido (ou o raio cai perto):
//    perde 60% da vida que tem e desmaia. Construções sem para-raios por perto podem ser destruídas; com para-raios (35 m)
//    o raio cai nele, não destrói nada e carrega as baterias próximas.
//  • Vulcão: num pico escolhido do mapa; solta fumaça e faz o chão tremer fraco até o dia 30; do dia 30 em diante entra em erupção
//    de tempos em tempos (coluna de cinzas, bombas de lava que explodem por perto, tremores fortes, céu escurece).
import { MeshBuilder, M, hex, shade } from '../engine/mesh.js';
import { mat4 } from '../engine/math.js';
import { ITEMS } from './items.js';
import { STYPES, FLAG_R } from './struct.js';
import { VolcanoFeatures } from './volcfeat.js';

const ROD_R = 35, IRON = new Set(['axe', 'scrapaxe', 'pickaxe', 'scrapspear', 'shockspear', 'scrapknife', 'jack', 'hammer', 'jerrycan', 'flashlight', 'geiger', 'harpoon']);
export class Storms {
  constructor(game) { this.g = game; this.bolts = []; this.windT = 6; this.boltT = 5; this.volc = null; this.eruptT = 0; this.nextErupt = 0; this.shakeT = 30; this.bombs = []; }
  ironInHand() { const h = this.g.equip.hand; if (!h) return false; const it = ITEMS[h]; return !!(it && (IRON.has(h) || it.tool === 'gun' || /scrap|iron|metal|ferro/.test(h))); }
  // vulcão: o pico mais alto longe de cidades e da cidade inicial
  _pickVolcano() { const w = this.g.world; if (this.volc) return; if (w.volcano) { this.volc = w.volcano; this._crater(); return; } if (!w.mtn) return; const sp = w.spawn || { x: 0, z: 0 }; let best = null;
    for (const m of w.mtn) { if (m.h < 100) continue; if (w.sites.some((s) => Math.hypot(s.x - m.x, s.z - m.z) < 700) || Math.hypot(m.x - sp.x, m.z - sp.z) < 1500) continue; if (w.bunkers && w.bunkers.some((b) => Math.hypot(b.x - m.x, b.z - m.z) < 400)) continue;
      let hx = m.x, hz = m.z, hy = w.height(m.x, m.z); for (let k = 0; k < 40; k++) { const a = k * 2.4, d = (k / 40) * m.r * 0.4; const x = m.x + Math.cos(a) * d, z = m.z + Math.sin(a) * d; const y = w.height(x, z); if (y > hy) { hy = y; hx = x; hz = z; } }
      const sc = hy + Math.hypot(m.x - sp.x, m.z - sp.z) * 0.002; if (!best || sc > best.sc) best = { x: hx, z: hz, y: hy, sc }; }
    this.volc = best || { x: (w.mtn[0] || { x: 2000 }).x, z: (w.mtn[0] || { z: 2000 }).z, y: 120 }; }
  /* cratera: borda de rocha vulcânica em volta do pico, lago de lava brilhando lá dentro (com colisores na borda) */
  _crater() { const V = this.volc, g = this.g, w = g.world; if (!V || this._cr) return; const N = 56, R3 = 14, R2 = 17, R1 = 20;
    // a lava fica acima do terreno do pico (nada de neve/rocha furando o lago); a borda sobe um pouco acima dela e desce colada no morro
    let hI = -1e9; for (let r = 0; r <= R2; r += 1.5) for (let k = 0; k < 24; k++) { const a = k / 24 * 6.2832; hI = Math.max(hI, w.height(V.x + Math.cos(a) * r, V.z + Math.sin(a) * r)); }
    const lava = hI + 0.6, top = lava + 3.5; const mb = new MeshBuilder(), rock = hex(0x2c2624), rock2 = hex(0x3a2b24), burnt = hex(0x5a2a18), ash = hex(0x4a4440);
    const ring = (r, yf) => { const o = []; for (let i = 0; i < N; i++) { const a = i / N * 6.2832, x = V.x + Math.cos(a) * r, z = V.z + Math.sin(a) * r; o.push([x, yf(x, z, r), z]); } return o; };
    const skirt = (r) => (x, z) => { const t = (r - R1) / (46 - R1); return Math.max(w.height(x, z) + 0.25, top + (w.height(x, z) - top) * Math.pow(t, 0.8)); };
    const rings = [ring(46, (x, z) => w.height(x, z) - 0.6), ring(38, skirt(38)), ring(31, skirt(31)), ring(25, skirt(25)), ring(R1, () => top + 0.6), ring(R2, () => top), ring(R3, () => lava - 0.5)];
    const cols = [ash, ash, rock, rock2, rock, burnt];
    for (let q = 0; q < rings.length - 1; q++) { const p = rings[q], n = rings[q + 1], c = cols[q]; for (let i = 0; i < N; i++) { const j = (i + 1) % N; mb.setColor(c, 0.95); mb.flatTri(p[i], n[i], n[j], c); mb.flatTri(p[i], n[j], p[j], shade(c, 0.9)); mb.flatTri(p[i], n[j], n[i], c); mb.flatTri(p[i], p[j], n[j], shade(c, 0.9)); } }
    this._craterM = g.renderer.createMesh(mb.build()); const lb = new MeshBuilder(), lc = hex(0xff5a12); lb.setColor(lc, 0.3); const cen = [V.x, lava, V.z];
    for (let i = 0; i < N; i++) { const j = (i + 1) % N, a = i / N * 6.2832, b2 = j / N * 6.2832; const p = [V.x + Math.cos(a) * (R3 + 0.8), lava, V.z + Math.sin(a) * (R3 + 0.8)], q = [V.x + Math.cos(b2) * (R3 + 0.8), lava, V.z + Math.sin(b2) * (R3 + 0.8)]; lb.flatTri(cen, p, q, lc); lb.flatTri(cen, q, p, lc); }
    for (let k = 0; k < 18; k++) { const a = k * 2.39, d = 2 + (k * 3.7) % 10; lb.box(M(V.x + Math.cos(a) * d, lava + 0.04, V.z + Math.sin(a) * d), 1.6 + (k % 3), 0.1, 1.2 + (k % 2), hex(0x2a1610)); } /* crosta escura boiando */
    this._lavaM = g.renderer.createMesh(lb.build()); this._cr = { top, lava, R1, R3 }; V.y = lava;
    if (g.physics) { this._crCols = []; for (let i = 0; i < 30; i++) { const a = i / 30 * 6.2832, rr = (R1 + R2) / 2; this._crCols.push(g.physics.add({ type: 'box', x: V.x + Math.cos(a) * rr, z: V.z + Math.sin(a) * rr, hx: 2.3, hz: 1.6, rot: Math.PI / 2 - a, y0: lava - 30, y1: top + 0.6, noClimb: true })); } }
    try { this.feat = new VolcanoFeatures(this); this.feat.build(); } catch (e) { console.warn('vulcão: trilha/rios', e); } }
  _lavaTick(dt) { const g = this.g, P = g.player, V = this.volc, C = this._cr; if (!V || !C || P.dead) return; const d = Math.hypot(P.pos[0] - V.x, P.pos[2] - V.z); if (d < C.R3 + 0.5 && P.pos[1] < C.lava + 1.2) { this._burnT = (this._burnT || 0) - dt; if (this._burnT <= 0) { this._burnT = 0.5; g.damage(18, 'lava do vulcão'); g.fx.burst([P.pos[0], C.lava + 0.3, P.pos[2]], 10, [3, 1.2, 0.3], 2, 0.4, 0.05, 0); if (!this._lavaTip) { this._lavaTip = 1; g.ui.toast('🔥 LAVA! Saia daí!', 'danger'); } } } }
  get erupting() { return this.eruptT > 0; }
  update(dt) { const g = this.g, P = g.player, env = g.env; if (g.state !== 'playing' || g.netClient) { this._fx(dt); return; } this._pickVolcano();
    const W = env.next; g.stormWind = W === 'vendaval' && env.cur.wind > 3.5 ? 2.5 : 0;
    // vendaval: derruba árvores perto do jogador (na direção do vento)
    if (W === 'vendaval' && env.cur.wind > 3.5) { this.windT -= dt; if (this.windT <= 0) { this.windT = 5 + Math.random() * 9; this.windDir = this.windDir ?? Math.random() * 6.283;
      const cand = g.world.trees.filter((t) => !t.felled && t.collider && t.type !== 'cactus' && Math.abs(t.x - P.pos[0]) < 70 && Math.abs(t.z - P.pos[2]) < 70 && Math.hypot(t.x - P.pos[0], t.z - P.pos[2]) > 6);
      if (cand.length) { const t = cand[Math.floor(Math.random() * cand.length)]; g._fellTree(t, this.windDir + (Math.random() - 0.5) * 0.6); g.audio.play('wind', { vol: 1 }); } } } else this.windDir = null;
    // raios
    if (W === 'raios' && env.cur.rain > 0.5) { this.boltT -= dt; if (this.boltT <= 0) { this.boltT = 3 + Math.random() * 7; this._strikeRandom(); } }
    // vulcão
    this._volcano(dt); this._lavaTick(dt); if (this.feat) this.feat.tick(dt); this._fx(dt); }
  _strikeRandom() { const g = this.g, P = g.player; let at;
    // quem está com ferro na mão atrai: às vezes o raio cai nele ou bem perto
    if (!P.dead && !P.inCave && !g.sheltered(P.pos) && this.ironInHand() && Math.random() < 0.35) { const a = Math.random() * 6.283, d = Math.random() < 0.5 ? 0 : 1 + Math.random() * 2.5; at = [P.pos[0] + Math.cos(a) * d, 0, P.pos[2] + Math.sin(a) * d]; }
    else { const a = Math.random() * 6.283, d = 20 + Math.random() * 160; at = [P.pos[0] + Math.cos(a) * d, 0, P.pos[2] + Math.sin(a) * d]; }
    this.strike(at); }
  strike(at) { const g = this.g, P = g.player, w = g.world; at[1] = w.height(at[0], at[2]);
    // para-raios por perto: o raio vai nele e carrega as baterias
    const rods = g.build.pieces.filter((p) => p.type === 'rod' && Math.hypot(p.x - at[0], p.z - at[2]) < ROD_R).sort((a, b) => Math.hypot(a.x - at[0], a.z - at[2]) - Math.hypot(b.x - at[0], b.z - at[2]));
    // para-raios dentro do território (Territoritek): nenhum raio cai no chão da área — todos vão para o para-raios
    if (!rods.length) for (const f of g.build.pieces) { if (f.type !== 'flag' || Math.hypot(f.x - at[0], f.z - at[2]) > FLAG_R) continue; const inArea = g.build.pieces.filter((p) => p.type === 'rod' && Math.hypot(p.x - f.x, p.z - f.z) <= FLAG_R).sort((a, b) => Math.hypot(a.x - at[0], a.z - at[2]) - Math.hypot(b.x - at[0], b.z - at[2])); if (inArea.length) { rods.push(inArea[0]); break; } }
    let hitRod = null; if (rods.length) { hitRod = rods[0]; at = [hitRod.x, hitRod.y + 6.8, hitRod.z]; }
    this.bolts.push({ top: [at[0] + (Math.random() - 0.5) * 30, at[1] + 140, at[2] + (Math.random() - 0.5) * 30], at: at.slice(), t: 0.8, T: 0.8, seed: Math.random() * 1000 }); /* o raio desce do céu até o chão (ou até a ponta do para-raios) e pisca */
    g.env.flash = 1; const d = Math.hypot(P.pos[0] - at[0], P.pos[2] - at[2]); g.audio.play('thunder', { delay: Math.min(3, d / 343), vol: Math.max(0.4, 1.2 - d / 300), at, max: 2500 }); if (d < 60) g.cam.shake = Math.max(g.cam.shake, 0.6 * (1 - d / 60));
    g.fx.burst([at[0], at[1] + 0.3, at[2]], 30, [4, 4, 5], 8, 0.4, 0.05, 6);
    if (hitRod) { const n = g.power ? g.power.lightning(hitRod) : 0; hitRod.data.hits = (hitRod.data.hits || 0) + 1; g.env.flash = 1.4; g.fx.burst([at[0], at[1], at[2]], 40, [3, 3.4, 5], 10, 0.5, 0.04, 4); if (d < 120) g.ui.toast(`⚡ Um raio caiu no para-raios${n ? ` — ${n} bateria(s) +25%` : ''}`, 'info'); return; }
    // jogador atingido ou muito perto (ferro na mão ou na mesma hora): 60% da vida atual e desmaia
    if (!P.dead && d < 3.5 && !g.sheltered(P.pos)) { const S = P.stats; const loss = Math.max(1, S.hp * 0.6); g.damage(loss, 'atingido por um raio', true); if (!P.dead) g.faintPlayer(6, '⚡ Um raio caiu em você! Você desmaiou'); }
    for (const c of g.creatures.list) if (!c.dead && Math.hypot(c.pos[0] - at[0], c.pos[2] - at[2]) < 3) g.creatures.damage(c, 120, 0, 'raio');
    // construção atingida (sem para-raios): é destruída; árvore atingida cai
    for (const p of [...g.build.pieces]) { if (Math.hypot(p.x - at[0], p.z - at[2]) > 3.2) continue; if (g.struct && STYPES[p.type]) g.struct._break(p); else { g.build.remove(p, false); g.fx.burst([p.x, p.y + 0.5, p.z], 20, [0.4, 0.38, 0.35], 4, 1, 0.1); } }
    for (const t of w.trees) { if (t.felled || !t.collider || Math.abs(t.x - at[0]) > 4 || Math.abs(t.z - at[2]) > 4) continue; if (Math.hypot(t.x - at[0], t.z - at[2]) < 3) { g._fellTree(t, Math.random() * 6.283); break; } }
    if (g.vehicles) for (const v of g.vehicles.list) if (Math.hypot(v.x - at[0], v.z - at[2]) < 3) g.vehicles.damage(v, 400); }
  _volcano(dt) { const g = this.g, P = g.player, V = this.volc; if (!V) return; const day = g.env.day; const dv = Math.hypot(P.pos[0] - V.x, P.pos[2] - V.z);
    // antes do dia 30: tremores fracos de vez em quando (em todo o mapa)
    this.shakeT -= dt; if (this.shakeT <= 0) { this.shakeT = (day >= 30 ? 25 : 70) + Math.random() * 60; const k = day >= 30 ? 0.5 : 0.12 + Math.max(0, (day - 20)) * 0.01; g.cam.shake = Math.max(g.cam.shake, k * (dv < 1500 ? 1.5 : 1)); g.audio.play('rumble', { vol: Math.min(1, 0.3 + k) }); if (day < 30 && dv < 2500 && !this._tip) { this._tip = true; g.ui.toast('🌋 O chão tremeu… dá para ver fumaça saindo do vulcão', 'info'); } }
    if (day >= 30) { if (this.eruptT > 0) { this.eruptT -= dt; this.bombT = (this.bombT || 0) - dt; if (this.bombT <= 0) { this.bombT = 0.6 + Math.random() * 1.2; this._lavaBomb(); } if (this.eruptT <= 0) { this.nextErupt = g.env.elapsed + 600 + Math.random() * 900; g.ui.toast('🌋 A erupção acalmou', 'info'); } }
      else if (g.env.elapsed >= (this.nextErupt || 0)) { this.eruptT = 240 + Math.random() * 180; g.cam.shake = 1.2; g.audio.play('carBoom', { vol: 1 }); g.audio.play('rumble', { vol: 1 }); g.ui.toast('🌋 O VULCÃO ENTROU EM ERUPÇÃO! Fique longe do pico — bombas de lava caem em volta', 'warn'); } } }
  _lavaBomb() { const V = this.volc, g = this.g; const a = Math.random() * 6.283, sp = 25 + Math.random() * 35, up = 30 + Math.random() * 20; this.bombs.push({ p: [V.x, V.y + 6, V.z], v: [Math.cos(a) * sp, up, Math.sin(a) * sp], life: 14 }); }
  _fx(dt) { const g = this.g, r = g.renderer, V = this.volc, t = g.env.elapsed || 0; for (const b of this.bolts) b.t -= dt; this.bolts = this.bolts.filter((b) => b.t > 0);
    for (const b of this.bombs) { b.life -= dt; b.v[1] -= 9.8 * dt; for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * dt; g.fx.burst(b.p, 1, [3, 1.2, 0.3], 0.5, 0.4, 0.06, 0); const gy = g.world.height(b.p[0], b.p[2]); if (b.p[1] <= gy) { b.life = 0; g.explode([b.p[0], gy + 0.3, b.p[2]], null, { r: 6, dmg: 120, playerDmg: 70, pr: 6, kind: 'grenade', cause: 'bomba de lava do vulcão', vis: 'frag', crater: [3, 0.6], flash: 1 }); g.fires && g.fires.ignite && g.fires.ignite([b.p[0], gy, b.p[2]]); } }
    this.bombs = this.bombs.filter((b) => b.life > 0);
    if (!V || !r.particle) return; const P = g.player; const dv = Math.hypot(P.pos[0] - V.x, P.pos[2] - V.z); if (dv > 4200) return;
    // fumaça saindo do pico (fina antes do dia 30; coluna negra de cinzas na erupção)
    const er = this.erupting, n = er ? 16 : 10; /* fumaça sempre saindo da cratera */ for (let k = 0; k < n; k++) { const ph = (t * (er ? 0.12 : 0.05) + k / n) % 1; const sz = (er ? 18 : 9) + ph * (er ? 90 : 40); const c = er ? 0.08 + ph * 0.1 : 0.45 + ph * 0.15;
      r.particle(V.x + Math.sin(k * 2.3 + t * 0.1) * ph * (er ? 40 : 20), V.y + 8 + ph * (er ? 260 : 140), V.z + Math.cos(k * 1.7 + t * 0.13) * ph * (er ? 40 : 20), sz, c, c, c + 0.02, (er ? 0.55 : 0.3) * Math.sin(Math.PI * ph)); }
    if (er) for (let k = 0; k < 4; k++) r.particle(V.x + (Math.random() - 0.5) * 10, V.y + 4 + Math.random() * 10, V.z + (Math.random() - 0.5) * 10, 3 + Math.random() * 3, 3, 1.1, 0.25, 0.8); }
  lights(list) { if (this.feat && !this.erupting) this.feat.lights(list); const V = this.volc; if (V && this._cr && !this.erupting) { const P = this.g.player.pos; if (Math.hypot(P[0] - V.x, P[2] - V.z) < 500) list.push({ pos: [V.x, this._cr.lava + 4, V.z], range: 55, col: [5, 1.8, 0.4], d: 0 }); } if (V && this.erupting) list.push({ pos: [V.x, V.y + 12, V.z], range: 220, col: [6, 2.2, 0.6], d: 0 }); for (const b of this.bolts) list.push({ pos: [b.at[0], b.at[1] + 6, b.at[2]], range: 80, col: [6, 6, 8], d: 0 }); for (const b of this.bombs) list.push({ pos: b.p, range: 12, col: [4, 1.5, 0.4], d: 0 }); }
  render(items) { if (!this.volc && this.g.world.volcano) this._pickVolcano(); if (this._craterM) { const V = this.volc, e = this.g.cam.eye; if (Math.hypot(V.x - e[0], V.z - e[2]) < 2600) { const I = mat4.create(); items.push({ mesh: this._craterM, model: I, sphere: [V.x, V.y, V.z, 40] }); const pul = 1 + Math.sin((this.g.env.elapsed || 0) * 1.7) * 0.15; items.push({ mesh: this._lavaM, model: I, emissive: 1.6 * pul, sphere: [V.x, V.y, V.z, 20], shadow: false }); } if (this.feat) this.feat.render(items, e); }
    if (!this.bolts.length) return; if (!this.boltMesh) { const mb = new MeshBuilder(); mb.setColor(hex(0xf2f4ff), 0.2); mb.box(M(0, 0.5, 0), 1, 1, 1, hex(0xf2f4ff)); this.boltMesh = this.g.renderer.createMesh(mb.build()); }
    for (const b of this.bolts) { let p = b.top.slice(); const N = 18; let s = b.seed; const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280 - 0.5; }; const age = (b.T || 0.35) - b.t; const reveal = Math.min(1, age / 0.22); const em = age < 0.22 ? 7 : (Math.sin(age * 55) > -0.2 ? 6 : 1.5) * Math.min(1, b.t / 0.25 + 0.3);
      for (let i = 1; i <= N; i++) { if (i > Math.ceil(N * reveal)) break; const f = i / N; const q = i === N ? b.at : [b.top[0] + (b.at[0] - b.top[0]) * f + rnd() * 10 * (1 - f), b.top[1] + (b.at[1] - b.top[1]) * f, b.top[2] + (b.at[2] - b.top[2]) * f + rnd() * 10 * (1 - f)];
        const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d), h = Math.hypot(d[0], d[2]); const m = mat4.compose([p[0], p[1], p[2]], Math.atan2(d[0], d[2]), [0.35, L, 0.35], 0, 0); const m2 = mat4.compose(p, Math.atan2(d[0], d[2]), 1, Math.atan2(h, d[1])); mat4.mul(m2, m2, mat4.fromTRS(mat4.create(), [0, 0, 0], [0, 0, 0, 1], [0.35, L, 0.35]));
        items.push({ mesh: this.boltMesh, model: m2, sphere: [p[0], p[1], p[2], L + 2], emissive: em, shadow: false, fogMul: 0.2 }); p = q; } } }
}
