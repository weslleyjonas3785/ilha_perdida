// Escorpião-serra: anda pela mata e, de vez em quando, vai até uma árvore, agarra o tronco com a pinça e corta com a
// motosserra do rabo até a árvore cair (aí as toras ficam no chão). Se você chega perto ele larga a árvore e ataca.
import { quat } from '../engine/math.js';

const SAW_T = 8; // segundos para derrubar uma árvore

export class SawScorpions {
  constructor(g) { this.g = g; }
  // devolve true quando cuidou do bicho (passeando, indo até a árvore ou serrando); false = luta normal
  think(c, dt, dist, canSee, set) {
    const g = this.g, P = g.player, def = c.def; c.sawing = false;
    const fighting = ['chase', 'attack', 'hurt', 'search', 'return', 'leap', 'stun'].includes(c.state);
    if (fighting) { if (dist < 30) g.audio.loopAt && g.audio.loopAt('sc' + (c.uid || c._sid), 'serra_corte', [c.pos[0], c.pos[1] + 0.8, c.pos[2]], { max: 45, vol: 0.55, rate: 1.05 }); return false; }
    if (!P.dead && !P.invis && !P.sleeping && (dist < 7 || (dist < 14 && canSee))) { this._drop(c); c.state = 'chase'; c.alerted = 8; c.lastSeen = [P.pos[0], P.pos[2]]; return false; }
    if (!['scIdle', 'scGo', 'scSaw'].includes(c.state)) { c.state = 'scIdle'; c.timer = 3 + Math.random() * 5; c.wYaw = Math.random() * 6.283; }
    if (c.state === 'scIdle') { // passeia devagar e de tempos em tempos escolhe uma árvore
      if ((c.wT = (c.wT || 0) - dt) <= 0) { c.wT = 3 + Math.random() * 4; c.wYaw = c.yaw + (Math.random() - 0.5) * 2.2; c.wGo = Math.random() < 0.6; }
      set(c.wGo ? def.walk * 0.7 : 0, c.wGo ? c.wYaw : null);
      if (c.timer <= 0) { const t = this._treeNear(c); if (t) { c.tree = t; c.state = 'scGo'; c.timer = 20; } else c.timer = 6 + Math.random() * 6; }
      return true; }
    const T = c.tree; if (!T || T.felled) { this._drop(c); return true; }
    const dx = T.x - c.pos[0], dz = T.z - c.pos[2], dd = Math.hypot(dx, dz), face = Math.atan2(dx, dz);
    if (c.state === 'scGo') { if (dd > 1.5) set(def.walk, face); else { c.state = 'scSaw'; c.sawT = 0; } if (c.timer <= 0) this._drop(c); return true; }
    // serrando: agarra o tronco com a pinça e a motosserra do rabo corta
    set(0, face); c.sawing = true; c.sawT += dt; const at = [T.x, (T.y ?? g.world.height(T.x, T.z)) + 0.8, T.z];
    if (dist < 60) g.audio.loopAt && g.audio.loopAt('sc' + (c.uid || c._sid), 'serra_corte', at, { max: 55, vol: 0.85, rate: 0.95 + Math.sin(c.sawT * 1.7) * 0.06 });
    if (dist < 70 && Math.random() < dt * 9) g.fx.burst([at[0] - Math.sin(face) * 0.3, at[1], at[2] - Math.cos(face) * 0.3], 3, [0.78, 0.62, 0.38], 2.8, 0.45, 0.035);
    if (c.sawT >= SAW_T) { g._fellTree(T, c.yaw + Math.PI / 2 * (Math.random() < 0.5 ? 1 : -1), { quiet: true }); this._drop(c); c.timer = 12 + Math.random() * 15; }
    return true; }
  _drop(c) { c.tree = null; c.sawing = false; c.state = 'scIdle'; c.timer = c.timer > 0 ? c.timer : 6; }
  _treeNear(c) { const w = this.g.world; let best = null, bd = 24; for (const t of w.trees || []) { if (t.felled || t.type === 'cactus' || t.type === 'dead' || Math.abs(t.x - c.pos[0]) > bd || Math.abs(t.z - c.pos[2]) > bd) continue; const d = Math.hypot(t.x - c.pos[0], t.z - c.pos[2]); if (d < bd) { bd = d; best = t; } } return best; }
  // rabo para a frente/baixo segurando a serra no tronco (balançando no corte); quando briga também aponta a serra
  pose(c) { const sk = c.skel, A = c.anim; if (!sk || !A || !A.extra) return; const I = sk.index, n = sk.bug ? sk.bug.tail || 5 : 5;
    const on = !c.dead && (c.sawing || c.state === 'attack');
    for (let i = 0; i < n; i++) { const bi = I['tail' + i]; if (bi === undefined) continue; if (!on) { A.extra.delete(bi); continue; }
      const k = Math.sin((this.g.env.elapsed || 0) * (c.sawing ? 5 : 9) + i * 0.5) * 0.07; A.extra.set(bi, quat.fromEuler((i === 0 ? -0.12 : i === n - 1 ? 0.45 : i === n - 2 ? 0.2 : 0.04) + k, 0, 0)); } }
}
