// Escorpião serra (o único escorpião do jogo, só na mata): anda pela mata e, de vez em quando, vai até uma árvore, agarra o tronco com a pinça e corta com a
// motosserra do rabo até a árvore cair (aí as toras ficam no chão). Se você chega perto ele larga a árvore e ataca.
import { quat, mat4 } from '../engine/math.js';

const SAW_T = 8; // segundos para derrubar uma árvore

export class SawScorpions {
  constructor(g) { this.g = g; }
  // devolve true quando cuidou do bicho (passeando, indo até a árvore ou serrando); false = luta normal
  think(c, dt, dist, canSee, set) {
    const g = this.g, P = g.player, def = c.def; c.sawing = false;
    const fighting = ['chase', 'attack', 'hurt', 'search', 'return', 'leap', 'stun'].includes(c.state);
    if (fighting) { if (dist < 100) g.audio.loopAt && g.audio.loopAt('sc' + (c.uid || c._sid), 'serra_corte', [c.pos[0], c.pos[1] + 0.8, c.pos[2]], { max: 100, ref: 14, vol: 0.55, rate: 1.05 }); return false; }
    if (!P.dead && !P.invis && !P.sleeping && (dist < 7 || (dist < 14 && canSee))) { this._drop(c); c.state = 'chase'; c.alerted = 8; c.lastSeen = [P.pos[0], P.pos[2]]; return false; }
    if (!['scIdle', 'scGo', 'scSaw'].includes(c.state)) { c.state = 'scIdle'; c.timer = 3 + Math.random() * 5; c.wYaw = Math.random() * 6.283; }
    if (c.state === 'scIdle') { // passeia devagar e de tempos em tempos escolhe uma árvore
      if ((c.wT = (c.wT || 0) - dt) <= 0) { c.wT = 3 + Math.random() * 4; c.wYaw = c.yaw + (Math.random() - 0.5) * 2.2; c.wGo = Math.random() < 0.6; }
      set(c.wGo ? def.walk * 0.7 : 0, c.wGo ? c.wYaw : null);
      if (c.timer <= 0) { const t = this._treeNear(c); if (t) { c.tree = t; c.state = 'scGo'; c.timer = 20; } else c.timer = 6 + Math.random() * 6; }
      return true; }
    const T = c.tree; if (!T || T.felled) { this._drop(c); return true; }
    const dx = T.x - c.pos[0], dz = T.z - c.pos[2], dd = Math.hypot(dx, dz), face = Math.atan2(dx, dz);
    // a lâmina tem que ENCOSTAR no tronco: chega perto até a ponta da serra tocar a árvore
    const tip = this.sawTip(c), tr = 0.22 + 0.1 * (T.s || 1), gy = T.y ?? g.world.height(T.x, T.z);
    const touch = tip && Math.hypot(tip[0] - T.x, tip[2] - T.z) < tr + 0.22 && tip[1] > gy + 0.1 && tip[1] < gy + 3.2;
    const A = g.audio, key = 'sc' + (c.uid || c._sid), here = [c.pos[0], c.pos[1] + 0.8, c.pos[2]];
    if (c.state === 'scGo') { c.sawPose = dd < 3.2; c.nearT = dd < 2.4 ? (c.nearT || 0) + dt : 0;
      // motor ligado em marcha lenta enquanto chega perto da árvore
      if (dd < 6 && dist < 100) { if (!c.sawOn) { c.sawOn = true; if (A.samples && A.samples.serra_liga) A.play('serra_liga', { at: here, max: 100, ref: 14, vol: 0.9 }); } A.loopAt && A.loopAt(key + 'l', 'serra_lenta', here, { max: 100, ref: 14, vol: 0.7 }); }
      if (touch || dd < 0.75 || c.nearT > 2.5) { c.state = 'scSaw'; c.sawT = c.sawT || 0; c.nearT = 0; if (A.samples && A.samples.serra_acelera && dist < 100) A.play('serra_acelera', { at: here, max: 100, ref: 14, vol: 0.95 }); }
      else set(dd > 2.2 ? def.walk : def.walk * 0.35, face); if (c.timer <= 0) this._drop(c); return true; }
    if (!touch && dd > 1.8) { c.state = 'scGo'; c.timer = Math.max(c.timer, 6); return true; } /* soltou do tronco: encosta de novo */
    // serrando: agarra o tronco com a pinça e a motosserra do rabo corta
    set(0, face); c.sawing = true; c.sawPose = true; c.sawT += dt; const at = tip ? [T.x + (tip[0] - T.x) * 0.5, tip[1], T.z + (tip[2] - T.z) * 0.5] : [T.x, gy + 0.8, T.z];
    if (dist < 100) g.audio.loopAt && g.audio.loopAt('sc' + (c.uid || c._sid), 'serra_corte', at, { max: 100, ref: 14, vol: 0.85, rate: 0.95 + Math.sin(c.sawT * 1.7) * 0.06 });
    if (dist < 70 && Math.random() < dt * 9) g.fx.burst([at[0] - Math.sin(face) * 0.3, at[1], at[2] - Math.cos(face) * 0.3], 3, [0.78, 0.62, 0.38], 2.8, 0.45, 0.035);
    if (c.sawT >= SAW_T) { g._fellTree(T, c.yaw + Math.PI / 2 * (Math.random() < 0.5 ? 1 : -1), { quiet: true }); if (dist < 100 && A.samples && A.samples.serra_solta) A.play('serra_solta', { at, max: 100, ref: 14, vol: 0.9 }); c.sawOn = false; this._drop(c); c.timer = 12 + Math.random() * 15; }
    return true; }
  // ponta da lâmina no mundo (último osso do rabo + comprimento da lâmina), com a pose atual
  sawTip(c) { const sk = c.skel, A = c.anim; if (!sk || !A || !A.boneMats || !c.model) return null; const p = sk.bug || {}, n = p.tail || 5, bi = sk.index['tail' + (n - 1)]; if (bi === undefined) return null;
    const ib = sk.invBind.subarray(bi * 16, bi * 16 + 16), W = mat4.invert(mat4.create(), ib); const rest = [W[12], W[13] - 0.01, W[14] - (p.tailSeg || 0.21) - 1.15];
    const m = mat4.mul(mat4.create(), c.model, A.boneMats.subarray(bi * 16, bi * 16 + 16)); return [m[0] * rest[0] + m[4] * rest[1] + m[8] * rest[2] + m[12], m[1] * rest[0] + m[5] * rest[1] + m[9] * rest[2] + m[13], m[2] * rest[0] + m[6] * rest[1] + m[10] * rest[2] + m[14]]; }
  _drop(c) { if (c.sawOn && c.sawing && this.g.audio.samples && this.g.audio.samples.serra_solta) this.g.audio.play('serra_solta', { at: [c.pos[0], c.pos[1] + 0.8, c.pos[2]], max: 100, ref: 14, vol: 0.8 }); c.sawOn = false; c.nearT = 0; c.tree = null; c.sawing = false; c.sawPose = false; c.sawT = 0; c.state = 'scIdle'; c.timer = c.timer > 0 ? c.timer : 6; }
  _treeNear(c) { const w = this.g.world; let best = null, bd = 24; for (const t of w.trees || []) { if (t.felled || t.type === 'cactus' || t.type === 'dead' || Math.abs(t.x - c.pos[0]) > bd || Math.abs(t.z - c.pos[2]) > bd) continue; const d = Math.hypot(t.x - c.pos[0], t.z - c.pos[2]); if (d < bd) { bd = d; best = t; } } return best; }
  // rabo para a frente/baixo segurando a serra no tronco (balançando no corte); quando briga também aponta a serra
  pose(c) { const sk = c.skel, A = c.anim; if (!sk || !A || !A.extra) return; const I = sk.index, n = sk.bug ? sk.bug.tail || 5 : 5;
    const on = !c.dead && (c.sawing || c.sawPose || c.state === 'attack');
    for (let i = 0; i < n; i++) { const bi = I['tail' + i]; if (bi === undefined) continue; if (!on) { A.extra.delete(bi); continue; }
      const k = Math.sin((this.g.env.elapsed || 0) * (c.sawing ? 5 : 9) + i * 0.5) * 0.07; const base = [-0.05, 0.05, 0.05, 0.1, 0.15][i] ?? 0.05; /* lâmina para a frente na altura do tronco (~0,65 m) */ A.extra.set(bi, quat.fromEuler(base + (i >= n - 2 ? k : k * 0.3), 0, 0)); } }
}
