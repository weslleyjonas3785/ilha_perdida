// Pá: valetas/córregos. Clique onde começa, vá levando a marcação no chão e clique onde termina: o personagem cava sozinho
// um rastro raso pela linha. Se uma das pontas encosta no rio/lago (e o terreno é baixo), a água entra e vira córrego; se não,
// fica só a valeta. Nada exagerado (máx. ~2,5 m abaixo do chão). Só em terra: asfalto, cimento, cidade, bunker e território
// de outro jogador não cavam. Botão direito cancela a marcação.
import { mat4 } from '../engine/math.js';
import { MeshBuilder, M, hex } from '../engine/mesh.js';
import { ITEMS } from './items.js';
import { CELL, WATER } from './world.js';

const MAXL = 30, DRY = 0.55, MAXCUT = 2.6, PER = 0.9;
export class Trench {
  constructor(g) { this.g = g; this.key = 'trench'; this.a = null; this.tip = null; this.job = null;
    const mb = new MeshBuilder(); mb.setColor([1, 1, 1], 0.02); mb.box(M(0, 0, 0), 1, 1, 1, [1, 1, 1]); this.cube = g.renderer.createMesh(mb.build()); }
  wantsHand(h) { return !!(h && ITEMS[h] && ITEMS[h].canal); }
  aimGround() { const g = this.g, e = g.cam.eye, t = g.cam.target, w = g.world; const d = [t[0] - e[0], t[1] - e[1], t[2] - e[2]]; const L = Math.hypot(...d) || 1; for (let k = 0; k < 3; k++) d[k] /= L;
    for (let s = 0.5; s < 40; s += 0.25) { const q = [e[0] + d[0] * s, e[1] + d[1] * s, e[2] + d[2] * s]; const h = w.height(q[0], q[2]); if (q[1] <= h) return [q[0], h, q[2]]; } return null; }
  cells(a, b) { const w = this.g.world, out = [], seen = new Set(); const L = Math.hypot(b[0] - a[0], b[2] - a[2]); const n = Math.max(1, Math.ceil(L / (CELL * 0.4)));
    for (let i = 0; i <= n; i++) { const u = i / n; const v = w.digVertex(a[0] + (b[0] - a[0]) * u, a[2] + (b[2] - a[2]) * u); const k = v.gi + ',' + v.gj; if (seen.has(k)) continue; seen.add(k); v.h = w.height(v.x, v.z); out.push(v); } return out; }
  wet(v) { const w = this.g.world; for (const [x, z] of [[3, 0], [-3, 0], [0, 3], [0, -3], [2.2, 2.2], [-2.2, 2.2], [2.2, -2.2], [-2.2, -2.2]]) if (w.height(v.x + x, v.z + z) < WATER - 0.25) return true; return false; }
  input(act, dt) { const g = this.g; if (this.job) return; this.tip = this.aimGround(); const P = g.player.pos;
    if (this.mode === 'areia') { if (!act.use || g.player.anim.busy) return; if (!this.tip || Math.hypot(this.tip[0] - P[0], this.tip[2] - P[2]) > 4) return g.ui.toast('Mire no chão bem perto de você', 'info'); const why = g.digBlocked && g.digBlocked(g.world.digVertex(this.tip[0], this.tip[2]), true); if (why) return g.ui.toast('🪏 ' + why, 'warn'); const at = this.tip.slice();
      g.player.doAction('mine', (n) => { if (n !== 'hit') return; const beach = at[1] < 2.8 || g.world.biome(at[0], at[2]) === 'desert'; const n2 = beach ? 3 : 1; g.give('sand', n2); g.fx.burst([at[0], at[1] + 0.15, at[2]], 12, [0.85, 0.75, 0.5], 2.2, 0.5, 0.05, -3); g.audio.play('mine', { at, vol: 0.5 }); }, { faceYaw: Math.atan2(at[0] - P[0], at[2] - P[2]), faceCam: false, cost: 4 }); return; }
    if (act.block && this.a) { this.a = null; g.audio.play('click', { vol: 0.4 }); return; }
    if (!act.use) return; if (!this.tip || Math.hypot(this.tip[0] - P[0], this.tip[2] - P[2]) > 8) return g.ui.toast('Mire no chão perto de você (até 8 m)', 'info');
    if (!this.a) { this.a = this.tip.slice(); g.audio.play('click', { vol: 0.6 }); g.ui.toast('🪏 Início marcado. Leve a marcação até onde a valeta vai terminar e clique (máx. 30 m). Botão direito cancela.', 'info'); return; }
    const L = Math.hypot(this.tip[0] - this.a[0], this.tip[2] - this.a[2]); if (L > MAXL) return g.ui.toast('Valeta longa demais (máx. 30 m) — faça em partes', 'warn'); if (L < 1.5) return;
    let cells = this.cells(this.a, this.tip); const why = cells.map((v) => g.digBlocked(v, true)); /* valeta: terreno baixo vira córrego */ const okc = cells.filter((v, i) => !why[i]); if (!okc.length) { this.a = null; return g.ui.toast('🪏 ' + (why.find(Boolean) || 'Não dá para cavar aqui'), 'warn'); }
    if (okc.length < cells.length) g.ui.toast(`🪏 ${cells.length - okc.length} trecho(s) pulado(s): ${why.find(Boolean)}`, 'warn'); cells = okc;
    // cava a partir da ponta que encosta na água (assim a água vai entrando célula por célula)
    if (this.wet(cells[cells.length - 1]) && !this.wet(cells[0])) cells.reverse(); this.job = { cells, i: 0, t: 0, water: false }; this.a = null; g.ui.toast(`🪏 Cavando a valeta (${cells.length} trechos)…`, 'info'); }
  // segurando E e girando o scroll com a pá: alterna entre cavar valeta e coletar areia
  toggleMode() { this.mode = this.mode === 'areia' ? 'valeta' : 'areia'; this.a = null; this.g.audio.play('click', { vol: 0.5 }); this.g.ui.toast(this.mode === 'areia' ? '🟫 Pá: COLETAR AREIA (clique no chão)' : '🪏 Pá: CAVAR VALETA', 'info'); }
  promptHtml() { if (this.mode === 'areia') return `<kbd>🖱</kbd>Coletar areia <span class="sub">(praia/deserto rende mais · segure E + scroll: cavar valeta)</span>`; if (this.job) return `<span class="sub">🪏 Cavando a valeta… ${this.job.i}/${this.job.cells.length}</span>`; if (!this.a) return `<kbd>🖱</kbd>Marcar o INÍCIO da valeta <span class="sub">(a pá cava córregos: ligue no rio e a água entra · segure E + scroll: coletar areia)</span>`;
    const L = this.tip ? Math.hypot(this.tip[0] - this.a[0], this.tip[2] - this.a[2]) : 0; return `<kbd>🖱</kbd>Marcar o FIM <b style="color:${L > MAXL ? '#ff6a5a' : '#6aff8a'}">${L.toFixed(1)} / 30 m</b>&nbsp;&nbsp;&nbsp;<kbd>🖱 dir.</kbd>cancelar`; }
  update(dt) { const g = this.g, J = this.job, P = g.player; if (!J) return; if (P.dead || !this.wantsHand(g.equip.hand)) { this.job = null; return; }
    const v = J.cells[J.i]; if (!v) { this.job = null; g.ui.toast(J.water ? '💧 Pronto: a água do rio entrou na valeta (córrego)' : '🪏 Valeta pronta (sem ligação com a água: ficou só o rastro)', 'ok'); return; }
    // anda até o trecho e cava
    const st = [v.x - Math.sin(P.yaw) * 1.1, v.z - Math.cos(P.yaw) * 1.1]; P.pos[0] += (st[0] - P.pos[0]) * Math.min(1, dt * 4); P.pos[2] += (st[1] - P.pos[2]) * Math.min(1, dt * 4); P.pos[1] = Math.max(P.pos[1] - 0.05, g.world.height(P.pos[0], P.pos[2])); P.yaw = Math.atan2(v.x - P.pos[0], v.z - P.pos[2]);
    J.t += dt; if (J.t < PER) { if (!P.anim.busy && P.doAction) P.doAction('chop', null, { faceCam: false }); return; } J.t = 0; J.i++;
    const w = g.world, cur = w.digVertex(v.x, v.z); const h = w.height(v.x, v.z); const wet = this.wet(cur);
    let nd = cur.d + DRY; if (wet) { const need = cur.d + (h - (WATER - 0.6)); if (need <= cur.d + MAXCUT) { nd = Math.max(nd, need); J.water = true; } } else nd = Math.min(nd, cur.d + DRY);
    if (nd > cur.d) { w.setDig(v.gi, v.gj, nd); g.fx.burst([v.x, h + 0.2, v.z], 12, [0.55, 0.45, 0.3], 2.5, 0.6, 0.06, -3); g.audio.play(wet && J.water ? 'splash' : 'mine', { at: [v.x, h, v.z], vol: 0.6 }); const de = w.biome(v.x, v.z) === 'desert'; g.give(de ? 'sand' : 'dirt', 1, true); g.net && g.net.onDig && g.net.onDig(v.gi, v.gj, nd); } }
  render(items) { const g = this.g; if (!this.wantsHand(g.equip.hand)) return; const a = this.a, b = this.tip; const pts = this.job ? null : a && b ? this.cells(a, b) : b ? [g.world.digVertex(b[0], b[2])] : null; if (!pts) return; const L = a && b ? Math.hypot(b[0] - a[0], b[2] - a[2]) : 0; const col = L > MAXL ? [2.4, 0.3, 0.3, 1] : [0.4, 2.2, 0.5, 1];
    for (const v of pts) { const y = g.world.height(v.x, v.z) + 0.06; items.push({ mesh: this.cube, model: mat4.compose([v.x, y, v.z], 0, [CELL * 0.75, 0.04, CELL * 0.75]), sphere: [v.x, y, v.z, 3], tint: col, emissive: 0.6, alpha: 0.55, shadow: false }); } }
}
