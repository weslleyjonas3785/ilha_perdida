// Sinais de fumaça e brilho das fogueiras.
// Toda fogueira acesa solta uma coluna de fumaça alta que passa das árvores e pode ser vista de longe (acampamentos de NPCs
// também). Fogueira feita dentro de construção (embaixo de piso/teto, abrigo ou dentro de um prédio) não solta a coluna.
// À noite a claridade da fogueira é vista de longe (brilho que atravessa a névoa).
import { MeshBuilder, M, hex } from '../engine/mesh.js';
import { mat4 } from '../engine/math.js';

export const SMOKE_H = 55, SMOKE_FAR = 1100, GLOW_FAR = 1400, PUFFS = 22;

export class SmokeSignals {
  constructor(game) { this.g = game; this.t = 0; this.cov = new Map(); }
  // fogueira coberta? (piso/teto em cima, abrigo, ou dentro de prédio) — recalculado a cada 2 s
  covered(p) {
    const now = this.t, c = this.cov.get(p); if (c && now - c.t < 2) return c.v;
    const g = this.g; let v = false;
    for (const q of g.build.pieces) { if (q === p) continue; const dx = q.x - p.x, dz = q.z - p.z, dy = q.y - p.y;
      if (q.type === 'floor' && Math.abs(dx) < 1.7 && Math.abs(dz) < 1.7 && dy > 1.0 && dy < 7) { v = true; break; }
      if (q.type === 'shelter' && Math.hypot(dx, dz) < 1.8) { v = true; break; } }
    if (!v) { const b = g.world.bldAt && g.world.bldAt(p.x, p.z); if (b) { const dx = p.x - b.x, dz = p.z - b.z, cr = Math.cos(b.rot), sr = Math.sin(b.rot); const lx = dx * cr - dz * sr, lz = dx * sr + dz * cr; if (Math.abs(lx) < b.w / 2 - 0.15 && Math.abs(lz) < b.d / 2 - 0.15) v = true; } }
    this.cov.set(p, { t: now, v }); return v;
  }
  // árvores em volta da fogueira (0–1): a copa esconde a fumaça (fica "camuflada")
  treeCover(p) { const k = 'T' + Math.round(p.x) + ',' + Math.round(p.z), c = this.cov.get(k); if (c && this.t - c.t < 5) return c.v; let n = 0; for (const t of this.g.world.trees || []) { if (t.felled || Math.abs(t.x - p.x) > 7 || Math.abs(t.z - p.z) > 7) continue; if (Math.hypot(t.x - p.x, t.z - p.z) < 7) n++; } const v = Math.min(1, n / 3); this.cov.set(k, { t: this.t, v }); return v; }
  sources() {
    const g = this.g, out = [];
    for (const p of g.build.pieces) if (p.type === 'campfire' && p.lit) out.push({ x: p.x, y: p.y, z: p.z, cov: this.covered(p), seed: (p.x * 13.1 + p.z * 7.7) % 1, own: p, trees: this.treeCover(p) });
    if (g.helis) for (const w of g.helis.smokeSources()) out.push(w);
    if (g.events) for (const w of g.events.smokeSources()) out.push(w); /* container (amarela) e satélite (coluna enorme) */
    for (const c of g.world.camps || []) out.push({ x: c.x, y: g.world.height(c.x, c.z), z: c.z, cov: false, seed: (c.id * 0.37) % 1, camp: c });
    const N = g.world.nuclear; if (N) { N.steam.forEach((q, i) => out.push({ x: q.x, y: q.y, z: q.z, cov: false, seed: 0.17 + i * 0.41, col: [1.25, 1.25, 1.22, 1], big: 4.5 })); /* vapor branco das torres */
      N.fire.forEach((q, i) => out.push({ x: q.x, y: q.y, z: q.z, cov: false, seed: 0.63 + i * 0.29, col: [0.16, 0.15, 0.14, 1], big: i ? 2.2 : 3.6 })); } /* fumaça preta do reator em chamas */
    return out;
  }
  update(dt) { this.t += dt; if (this.cov.size > 400) this.cov.clear(); }
  render(items, eye) {
    const g = this.g, r = g.renderer, env = g.env;
    if (!this.puff) { const mb = new MeshBuilder(); const c = hex(0x8e8e8a); mb.setColor(c, 1); mb.sphere(M(0, 0, 0), 1, 9, 6, c); mb.sphere(M(0.55, -0.15, 0.3), 0.7, 8, 5, c); mb.sphere(M(-0.5, 0.1, -0.35), 0.75, 8, 5, c); this.puff = r.createMesh(mb.build());
      const mb2 = new MeshBuilder(); const f = hex(0xffa040); mb2.setColor(f, 1); mb2.sphere(M(0, 0, 0), 1, 8, 6, f); this.glow = r.createMesh(mb2.build()); }
    this.nukeFire(items, eye);
    const night = Math.max(r.env.night || 0, env.isNight ? 0.8 : 0); const wind = (env.cur && env.cur.wind) || 0.8; const wa = 0.7; const wx = Math.sin(wa), wz = Math.cos(wa);
    const dark = Math.max(0, Math.min(1, night)); const tone = 1 - dark * 0.8; const tint = [tone, tone, tone * 0.98, 1];
    for (const s of this.sources()) {
      const d = Math.hypot(s.x - eye[0], s.z - eye[2]);
      if (!s.cov && d < SMOKE_FAR) {
        for (let k = 0; k < PUFFS; k++) { const ph = (this.t / 18 + k / PUFFS + s.seed) % 1; const lowK = s.big ? s.big : s.camp ? 0.36 : s.own ? 0.32 * (1 - (s.trees || 0) * 0.55) : 1; /* fogueira do jogador: fumaça baixa (~17 m); perto de árvores ainda mais baixa e rala */ const h = ph * SMOKE_H * lowK; /* acampamentos: coluna baixa (uns 20 m) */ const drift = Math.pow(ph, 1.6) * (6 + wind * 9);
          const x = s.x + wx * drift + Math.sin(ph * 9 + k) * 0.6, z = s.z + wz * drift + Math.cos(ph * 7 + k) * 0.6, y = s.y + 1 + h;
          const sz = (0.7 + ph * 8.5 * (s.camp ? 0.55 : 1)) * (s.big ? Math.max(1, s.big * 0.8) : 1); const a = (s.own ? 0.75 * (1 - (s.trees || 0) * 0.6) : 0.75) * Math.min(1, ph * 8) * Math.pow(1 - ph, 0.7) * (d < 6 ? d / 6 : 1) * (d > 300 ? 1.25 : 1);
          const lit = dark > 0.25 ? Math.max(0, 1 - ph * 3.2) * (dark - 0.25) * 1.3 : 0; // à noite a base da fumaça fica alaranjada pela luz do fogo
          if (a < 0.02) continue; items.push({ mesh: this.puff, model: mat4.compose([x, y, z], k, [sz, sz * 0.8, sz]), alpha: Math.min(0.85, a), tint: s.col ? s.col : lit > 0 ? [tone + lit * 1.2, tone + lit * 0.5, tone + lit * 0.15, 1] : tint, emissive: 0.12 * (1 - dark) + lit * 0.9, shadow: false, fogMul: d > 200 ? 0.3 : 0.55, sphere: [x, y, z, sz] }); } }
      // brilho à noite (não aparece perto, onde a luz da fogueira já ilumina)
      if (dark > 0.25 && d > 25 && d < GLOW_FAR) { const sz = 0.7 + d * 0.006; const fl = 0.85 + 0.15 * Math.sin(this.t * 11 + s.seed * 40);
        items.push({ mesh: this.glow, model: mat4.compose([s.x, s.y + 1.2 + Math.min(4, d * 0.004), s.z], 0, sz), alpha: Math.min(0.9, (dark - 0.25) * 1.6) * fl, emissive: 3, shadow: false, fogMul: 0.12, sphere: [s.x, s.y, s.z, sz] }); }
    }
  }
  // luz pontual das fogueiras dos acampamentos perto do jogador (as do jogador já têm luz própria)
  // chamas da usina nuclear (reator e prédio auxiliar pegando fogo)
  nukeFire(items, eye) { const N = this.g.world.nuclear; if (!N || !this.glow) return; const t = this.t;
    for (let i = 0; i < N.fire.length; i++) { const f = N.fire[i], d = Math.hypot(f.x - eye[0], f.z - eye[2]); if (d > 1500) continue;
      for (let k = 0; k < 7; k++) { const ph = (t * 1.3 + k / 7 + i * 0.37) % 1, fl = 0.8 + 0.2 * Math.sin(t * 17 + k * 3 + i); const sz = f.s * (1.6 - ph) * fl, ox = Math.sin(k * 2.4 + i) * f.s * 0.9, oz = Math.cos(k * 2.4 + i) * f.s * 0.9;
        items.push({ mesh: this.glow, model: mat4.compose([f.x + ox, f.y + ph * f.s * 3.2, f.z + oz], k, [sz, sz * 1.7, sz]), alpha: Math.min(0.9, (1 - ph) * 1.2), tint: ph < 0.35 ? [1.4, 1.05, 0.5, 1] : [1.2, 0.5, 0.15, 1], emissive: 4, shadow: false, fogMul: d > 300 ? 0.15 : 0.4, sphere: [f.x, f.y, f.z, f.s * 5] }); }
      if (d < 260 && this.g.fx && this.g.fx.fire) for (let k = 0; k < 3; k++) this.g.fx.fire([f.x + (Math.random() - 0.5) * f.s * 3, f.y, f.z + (Math.random() - 0.5) * f.s * 3], 3); } }
  lights(lights, eye, t) { { const N = this.g.world.nuclear; if (N) for (const f of N.fire) { const d = Math.hypot(f.x - eye[0], f.z - eye[2]); if (d < 260) lights.push({ pos: [f.x, f.y + 2, f.z], range: 40 * f.s, col: [4.5 * (0.85 + 0.15 * Math.sin(t * 11 + f.s)), 2.0, 0.6], d }); } } for (const c of this.g.world.camps || []) { const d = Math.hypot(c.x - eye[0], c.z - eye[2]); if (d < 120) { const y = this.g.world.height(c.x, c.z); lights.push({ pos: [c.x, y + 0.8, c.z], range: 14, col: [2.6 * (0.9 + 0.1 * Math.sin(t * 13 + c.id)), 1.3, 0.4], d }); if (d < 70 && this.g.fx.fire) this.g.fx.fire([c.x, y, c.z], 1); } } }
}
