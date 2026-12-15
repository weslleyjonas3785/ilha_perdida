// Choque elétrico (feito com Núcleo de energia): flecha de choque, granada de choque e mina de choque.
// zap(p): arcos azuis saltam para os alvos perto (com visão livre); robôs levam dano enorme, bichos e NPCs pouco;
// jogadores no raio ficam PARALISADOS uns segundos com faíscas pelo corpo. Em multiplayer todos veem e cada um
// paralisa o próprio personagem (mensagem 'zap').
import { MeshBuilder } from '../engine/mesh.js';
import { mat4 } from '../engine/math.js';

const R_ARC = 7.5, R_STUN = 5, STUN = 3.5;

export class Shock {
  constructor(g) { this.g = g; this.key = 'shock'; this.arcs = []; this.bodies = []; this.lightsL = [];
    const mb = new MeshBuilder(); mb.setColor([0.6, 0.8, 1], 0.2); mb.box(mat4.compose([0, 0, 0.5], 0), 1, 1, 1, [0.6, 0.8, 1]); this.wire = g.renderer.createMesh(mb.build()); }
  // o jogador local paralisado (não anda, não pula, não atira)
  stunned() { const P = this.g.player; return !!(P && P.stunT > 0 && !P.dead); }
  zap(p, o = {}) { const g = this.g, P = g.player; const q = [p[0], Math.max(p[1], g.world.height(p[0], p[2]) + 0.25), p[2]];
    if (!o.net && g.net && g.net.active) g.net.send({ to: 'all', t: 'zap', p: q.map((v) => +v.toFixed(2)), k: o.kind || '' });
    g.audio.play('static', { at: q, vol: 1, max: 90 }); g.audio.play('laser', { at: q, vol: 0.7, max: 90 }); if (g.audio.samples && g.audio.samples.raio) g.audio.play('raio', { at: q, vol: 0.35, max: 140 });
    g.fx.burst(q, 34, [1.6, 2.4, 4.2], 7, 0.35, 0.03, 4); g.fx.burst(q, 14, [3, 3.4, 4], 3, 0.6, 0.06, 0);
    this.lightsL.push({ pos: [q[0], q[1] + 0.6, q[2]], t: 0.45, max: 0.45 });
    const free = (a) => g.physics.rayFree(a, q, 0.02, null) > 0.92; // choque não atravessa parede
    let n = 0;
    for (const c of g.creatures.list) { if (c.dead || c.avatar) continue; const d = Math.hypot(c.pos[0] - q[0], c.pos[2] - q[2]); if (d > R_ARC || Math.abs(c.pos[1] - q[1]) > 6) continue;
      const at = [c.pos[0], c.pos[1] + (c.def.robot ? 0.8 : 0.6), c.pos[2]]; if (!free(at)) continue; this._arc(q, at); n++;
      if (!o.net) { const k = 1 - d / R_ARC * 0.5; g.creatures.damage(c, (c.def.robot ? 320 : 28) * k * (o.mul || 1), Math.atan2(c.pos[0] - q[0], c.pos[2] - q[2]), 'shock'); if (!c.dead && !c.boss && !c.net) { c.state = 'stun'; c.timer = c.def.robot ? 2.5 : 1.5; } }
      this.bodies.push({ c, t: 1.6 }); if (n > 10) break; }
    if (g.net && g.net.peers) for (const pr of g.net.peers.values()) { const c = pr.av; if (!c || c.dead) continue; const d = Math.hypot(c.pos[0] - q[0], c.pos[2] - q[2]); if (d > R_STUN) continue; const at = [c.pos[0], c.pos[1] + 1.0, c.pos[2]]; if (!free(at)) continue; this._arc(q, at); this.bodies.push({ c, t: STUN }); }
    const dP = Math.hypot(P.pos[0] - q[0], P.pos[2] - q[2]); const atP = [P.pos[0], P.pos[1] + 1.0, P.pos[2]];
    if (!P.dead && dP < R_STUN && Math.abs(P.pos[1] - q[1]) < 4 && free(atP) && !(g.safes && g.safes.at && g.safes.at(P.pos))) { this._arc(q, atP); const k = 1 - dP / R_STUN; P.stunT = Math.max(P.stunT || 0, STUN * (0.6 + 0.4 * k)); g.damage(6 + 10 * k, 'choque elétrico', true); g.cam.shake = Math.max(g.cam.shake, 0.5); g.ui.toast('⚡ Você levou um choque e ficou paralisado!', 'warn'); }
  }
  _arc(a, b) { const segs = []; let prev = a; const N = 6; for (let i = 1; i <= N; i++) { const f = i / N, j = i === N ? 0 : 0.45; const q = [a[0] + (b[0] - a[0]) * f + (Math.random() - 0.5) * j, a[1] + (b[1] - a[1]) * f + (Math.random() - 0.5) * j, a[2] + (b[2] - a[2]) * f + (Math.random() - 0.5) * j]; segs.push([prev, q]); prev = q; } this.arcs.push({ segs, t: 0.35, a, b }); }
  update(dt) { const g = this.g, P = g.player;
    if (P.stunT > 0) { P.stunT -= dt; if (P.stunT <= 0) { P.stunT = 0; } else if (Math.random() < dt * 14) this.bodies.push({ me: true, t: 0.12 }); }
    for (const a of this.arcs) { a.t -= dt; if (Math.random() < dt * 20) this._rejig(a); } this.arcs = this.arcs.filter((a) => a.t > 0);
    for (const b of this.bodies) { b.t -= dt; if (b.c && (b.c.dead && !b.me)) b.t = Math.min(b.t, 0.3); } this.bodies = this.bodies.filter((b) => b.t > 0);
    for (const L of this.lightsL) L.t -= dt; this.lightsL = this.lightsL.filter((L) => L.t > 0);
    // faíscas no corpo de quem está paralisado
    for (const b of this.bodies) { const pos = b.me ? P.pos : b.c && b.c.pos; if (!pos || Math.random() > dt * 12) continue; const at = [pos[0] + (Math.random() - 0.5) * 0.5, pos[1] + 0.3 + Math.random() * 1.3, pos[2] + (Math.random() - 0.5) * 0.5]; g.fx.burst(at, 3, [1.8, 2.6, 4.5], 2.2, 0.18, 0.02, 0); }
  }
  _rejig(a) { const s = a.segs, A = a.a, B = a.b, N = s.length; let prev = A; for (let i = 1; i <= N; i++) { const f = i / N, j = i === N ? 0 : 0.45; const q = [A[0] + (B[0] - A[0]) * f + (Math.random() - 0.5) * j, A[1] + (B[1] - A[1]) * f + (Math.random() - 0.5) * j, A[2] + (B[2] - A[2]) * f + (Math.random() - 0.5) * j]; s[i - 1] = [prev, q]; prev = q; } }
  // arcos: segmentos finos brilhando; corpo paralisado: pequenos arcos em volta
  render(items) { const g = this.g, P = g.player; const seg = (p, q, w) => { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], len = Math.hypot(...d), h = Math.hypot(d[0], d[2]); if (len < 1e-3) return; items.push({ mesh: this.wire, model: mat4.compose(p, Math.atan2(d[0], d[2]), [w, w, len], -Math.atan2(d[1], h)), sphere: [q[0], q[1], q[2], len + 1], emissive: 4, tint: [2.2, 2.8, 5, 1], shadow: false }); };
    for (const a of this.arcs) for (const [p, q] of a.segs) seg(p, q, 0.035);
    for (const b of this.bodies) { const pos = b.me ? P.pos : b.c && b.c.pos; if (!pos) continue; for (let i = 0; i < 3; i++) { const y = pos[1] + 0.2 + Math.random() * 1.4, a0 = Math.random() * 6.28; let prev = [pos[0] + Math.sin(a0) * 0.35, y, pos[2] + Math.cos(a0) * 0.35]; for (let s = 0; s < 3; s++) { const a1 = a0 + (s + 1) * 0.7; const q = [pos[0] + Math.sin(a1) * 0.38, y + (Math.random() - 0.5) * 0.4, pos[2] + Math.cos(a1) * 0.38]; seg(prev, q, 0.02); prev = q; } } }
  }
  lights(list) { const P = this.g.player; for (const L of this.lightsL) list.push({ pos: L.pos, range: 18, col: [3 * L.t / L.max, 4.5 * L.t / L.max, 9 * L.t / L.max] }); if (P.stunT > 0) list.push({ pos: [P.pos[0], P.pos[1] + 1, P.pos[2]], range: 5, col: [0.8, 1.2, 2.6] }); }
  onNet(o) { if (o.t !== 'zap' || !Array.isArray(o.p)) return false; this.zap(o.p, { net: true, kind: o.k }); return true; }
}
