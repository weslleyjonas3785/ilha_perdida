// Fogo no chão (Molotov) e fogo no corpo.
// zone(p): a garrafa quebra e o fogo se espalha uns 3 m por 7 s — só até onde não tem parede no caminho (cada ponto
// de fogo é testado com um raio a partir do centro). Quem pisa pega fogo: 4 s tomando dano, apaga na hora na água.
// Multiplayer: 'fz' (área de fogo) e 'brn' (um jogador pegando fogo) — todos veem; cada um queima o próprio personagem.
import { WATER } from './world.js';

const ZONE_T = 7, BURN_T = 4, BURN_RAIN = 4; // fogo no corpo: 4 s tomando dano

export class Flames {
  constructor(g) { this.g = g; this.key = 'flames'; this.zones = []; this.burn = []; this._tick = 0; }
  snd(name, fb, o) { const A = this.g.audio; A.play(A.samples && A.samples[name] ? name : fb, o); }
  raining() { const e = this.g.env; return ((e.cur && e.cur.rain) || 0) > 0.2; }
  zone(p, o = {}) { const g = this.g, w = g.world; const c = [p[0], w.height(p[0], p[2]) + 0.05, p[2]];
    this.snd('garrafa_quebrando', 'glass', { at: c, vol: 1, max: 60 });
    if (c[1] < WATER - 0.05) { g.audio.play('splash', { at: c, vol: 0.6 }); return; } // caiu na água: apaga
    if (!o.net && g.net && g.net.active) g.net.send({ to: 'all', t: 'fz', p: c.map((v) => +v.toFixed(2)) });
    const from = [c[0], c[1] + 0.35, c[2]], pts = [c];
    for (let k = 0; k < 30; k++) { const a = k * 2.399, r = 0.6 + (k % 8) * 0.48; /* área de ~4 m */ const x = c[0] + Math.sin(a) * r, z = c[2] + Math.cos(a) * r, h = w.height(x, z); if (h < WATER - 0.05 || Math.abs(h - c[1]) > 1.6) continue;
      if (g.physics.rayFree(from, [x, h + 0.35, z], 0.02, null) < 0.97) continue; /* não atravessa parede */ pts.push([x, h + 0.05, z]); }
        const v = g.audio.voice ? g.audio.voice('fogo_no_chao', { at: c, vol: 0.9, max: 70, loop: true }) : null; if (!v) g.audio.play('fireLight', { at: c, vol: 0.9 }); this.zones.push({ c, pts, t: ZONE_T, own: !o.net, v });
    if (g.noise) g.noise(c, 40, 'fogo'); }
  // fogo no corpo do jogador local
  ignite(why) { const g = this.g, P = g.player; if (P.dead) return; if (P.swimming || this._inWater()) return; const was = P.burnT > 0; P.burnT = Math.max(P.burnT || 0, this.raining() ? BURN_RAIN : BURN_T);
    if (!was) { g.ui.toast(`🔥 ${why || 'Você pegou fogo!'} Entre na água para apagar.`, 'warn'); this.snd('dor_fogo', 'hurt', { vol: 0.9 }); if (g.net && g.net.active) g.net.send({ to: 'all', t: 'brn', d: P.burnT }); } }
  _inWater() { const g = this.g, P = g.player; return g.world.height(P.pos[0], P.pos[2]) < WATER - 0.2 && P.pos[1] < WATER + 0.3; }
  // tiro na garrafa do Molotov que está na mão: quebra e queima quem segura
  handBreak() { const g = this.g, P = g.player; if (g.equip.hand !== 'molotov' || g.inv.count('molotov') <= 0) return false; g.inv.remove('molotov', 1); if (g.inv.count('molotov') <= 0) g.equip.hand = null; if (g.grenades && g.grenades.held && g.grenades.held.id === 'molotov') g.grenades.held = null;
    this.zone([P.pos[0], P.pos[1], P.pos[2]]); this.ignite('O tiro quebrou o Molotov na sua mão!'); return true; }
  update(dt) { const g = this.g, P = g.player, fx = g.fx; this._tick -= dt; const tick = this._tick <= 0; if (tick) this._tick = 0.5;
    for (const z of this.zones) { z.t -= dt; if (z.v) { z.v.mul = Math.min(1, z.t / 1.5); z.v.update(); if (z.t <= 0) { z.v.stop(0.4); z.v = null; } } const k = Math.min(1, z.t / 1.5); for (const q of z.pts) if (Math.random() < 0.7) fx.fire(q, 0.9 * k + 0.1);
      if (!P.dead && z.t > 0.3) for (const q of z.pts) if (Math.hypot(P.pos[0] - q[0], P.pos[2] - q[2]) < 0.85 && Math.abs(P.pos[1] - q[1]) < 1.5) { this.ignite('Você pisou no fogo!'); break; }
      if (tick && z.own) for (const c of g.creatures.list) { if (c.dead || c.avatar || c.flyer) continue; if (z.pts.some((q) => Math.hypot(c.pos[0] - q[0], c.pos[2] - q[2]) < 1 + (c.def.radius || 0.4))) { g.creatures.damage(c, c.def.robot ? 10 : 16, 0, 'fire'); if (!c.net && !c.def.robot) c.burnT = 3; } } }
    this.zones = this.zones.filter((z) => z.t > 0);
    // fogo no corpo
    if (P.burnT > 0) { if (P.dead || P.swimming || this._inWater()) { P.burnT = 0; if (!P.dead) { g.ui.toast('💧 A água apagou o fogo', 'ok'); g.audio.play('steam', { vol: 0.6 }); } if (g.net && g.net.active) g.net.send({ to: 'all', t: 'brn', d: 0 }); }
      else { P.burnT -= dt; for (let i = 0; i < 2; i++) fx.fire([P.pos[0] + (Math.random() - 0.5) * 0.4, P.pos[1] + 0.2 + Math.random() * 1.3, P.pos[2] + (Math.random() - 0.5) * 0.4], 0.7); if (tick) g.damage(5, 'fogo no corpo', true); if (P.burnT <= 0) P.burnT = 0; } }
    for (const c of g.creatures.list) if (c.burnT > 0) { c.burnT -= dt; fx.fire([c.pos[0], c.pos[1] + 0.4, c.pos[2]], 0.6); if (tick && !c.dead && !c.net) g.creatures.damage(c, 6, 0, 'fire'); }
    for (const b of this.burn) { b.t -= dt; const c = b.c; if (c && !c.dead) for (let i = 0; i < 2; i++) fx.fire([c.pos[0] + (Math.random() - 0.5) * 0.4, c.pos[1] + 0.2 + Math.random() * 1.3, c.pos[2] + (Math.random() - 0.5) * 0.4], 0.7); }
    this.burn = this.burn.filter((b) => b.t > 0);
  }
  lights(list) { const P = this.g.player, t = performance.now() / 1000; const fl = 0.85 + 0.15 * Math.sin(t * 23); for (const z of this.zones) list.push({ pos: [z.c[0], z.c[1] + 0.8, z.c[2]], range: 13, col: [6 * fl, 2.8 * fl, 0.8 * fl] });
    if (P.burnT > 0) list.push({ pos: [P.pos[0], P.pos[1] + 1, P.pos[2]], range: 7, col: [4 * fl, 1.8 * fl, 0.5 * fl] }); for (const b of this.burn) if (b.c) list.push({ pos: [b.c.pos[0], b.c.pos[1] + 1, b.c.pos[2]], range: 7, col: [4 * fl, 1.8 * fl, 0.5 * fl] }); }
  onNet(o) { const g = this.g; if (o.t === 'fz' && Array.isArray(o.p)) { this.zone(o.p, { net: true }); return true; }
    if (o.t === 'brn') { const pr = g.net && g.net.peers && g.net.peers.get(o.from); const c = pr && pr.av; this.burn = this.burn.filter((b) => b.c !== c); if (c && o.d > 0) this.burn.push({ c, t: o.d }); return true; } return false; }
}
