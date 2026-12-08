// Radiação por item (%): entrar na zona tóxica contamina tudo o que está no inventário; um item contaminado no inventário
// contamina os outros (começa em 1% e vai subindo). Para descobrir quais estão contaminados: largue no chão e mire com o
// contador Geiger. Para limpar: jogue na água (rio/lago), segure o sabonete, mire nos itens e aperte E → Lavar (5 s
// agachado). Eles ficam na água e a radiação vai baixando até zerar.
import { MeshBuilder, M, hex } from '../engine/mesh.js';
import { RADV } from './items.js';
import { WATER } from './world.js';

const WASH_T = 5;
export class RadWash {
  constructor(g) { this.g = g; this.key = 'radwash'; this._t = 0; this._sp = 0; this.job = null;
    const mb = new MeshBuilder(); const b = hex(0x3aa0c8), c = hex(0xe8e8e8); mb.setColor(b, 0.3); mb.cylinder(M(0, -0.06, 0), 0.035, 0.035, 0.13, 8, b); mb.setColor(c, 0.4); mb.cylinder(M(0, 0.07, 0), 0.012, 0.012, 0.04, 6, c); mb.box(M(0.015, 0.1, 0), 0.04, 0.01, 0.012, c); g.tools.soap = g.renderer.createMesh(mb.build());
    g.regInteract((p) => { if (g.equip.hand !== 'soap' || g.inv.count('soap') < 1 || this.job) return []; const out = [];
      for (const d of g.drops) { if (Math.abs(d.x - p[0]) > 3 || Math.abs(d.z - p[2]) > 3 || d.wash || !this.inWater(d) || !d.items.some((it) => it[2])) continue; out.push({ x: d.x, y: d.y, z: d.z, r: 2.6, prio: 2, label: '🧼 Lavar os itens na água (5 s)', use: () => this.start(d) }); } return out; });
    g.regSave('radwash', { save: () => null, load: () => { this.job = null; } }); }
  inWater(d) { const w = this.g.world; return d.y < WATER - 0.05 || w.height(d.x, d.z) < WATER - 0.1 || (w.pondWater && w.pondWater(d.x, d.z) !== null); }
  start(d) { const g = this.g, P = g.player; this.job = { d, t: 0 }; P.crouch = true; P.yaw = Math.atan2(d.x - P.pos[0], d.z - P.pos[2]); g.audio.play('wash'); g.audio.play('splash', { vol: 0.5 }); }
  update(dt) { const g = this.g, P = g.player, inv = g.inv;
    if (this.job) { const J = this.job; const far = Math.hypot(J.d.x - P.pos[0], J.d.z - P.pos[2]) > 3 || !g.drops.includes(J.d) || P.dead || g.equip.hand !== 'soap';
      if (far) { this.job = null; g.ui.readProgress(null); } else { J.t += dt; P.crouch = true; P.vel[0] = P.vel[2] = 0; if (Math.random() < dt * 6) g.fx.burst([J.d.x, Math.max(J.d.y, WATER) + 0.05, J.d.z], 2, [0.9, 0.95, 1], 1.5, 0.5, 0.03, -2); if (Math.random() < dt * 0.9) g.audio.play('splash', { vol: 0.25 });
        g.ui.readProgress(Math.min(1, J.t / WASH_T), 'Lavando'); if (J.t >= WASH_T) { g.ui.readProgress(null); this.job = null; J.d.wash = true; inv.remove('soap', 1); g.audio.play('wash'); g.ui.toast('🧼 Lavado! Deixe os itens na água — a radiação vai baixando até zerar (mire o Geiger para conferir)', 'ok'); if (inv.count('soap') < 1) g.equip.hand = null; } } }
    // itens lavados dentro da água: radiação vai saindo
    for (const d of g.drops) { if (!d.wash) continue; if (!this.inWater(d)) { d.wash = false; continue; } let any = false; for (const it of d.items) if (it[2]) { const v = RADV(it[2]) - dt * 4; if (v <= 0) it.length = 2; else { it[2] = v; any = true; } }
      if (!any) { d.wash = false; if (Math.hypot(d.x - P.pos[0], d.z - P.pos[2]) < 30) g.ui.toast('✅ Os itens lavados na água estão limpos (0% de radiação)', 'ok'); } }
    this._t -= dt; if (this._t > 0) return; this._t = 1; if (P.dead) return;
    // zona tóxica: tudo o que está com você vai se contaminando
    const tox = g.world.toxicAt(P.pos[0], P.pos[2]); if (tox > 0) for (const e of inv.items) e.rad = Math.min(100, RADV(e.rad) + 1 + tox * 3);
    // um item contaminado passa para os outros: começa em 1% e vai subindo (a cada 10 s)
    this._sp -= 1; if (this._sp > 0) return; this._sp = 10; const rs = inv.items.filter((e) => e.rad); if (!rs.length) return; const mx = Math.max(...rs.map((e) => RADV(e.rad)));
    for (const e of inv.items) { const v = RADV(e.rad); if (v < mx) e.rad = Math.min(mx, v + 1); } inv._changed && inv._changed(); }
}
