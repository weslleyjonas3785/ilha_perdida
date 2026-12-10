// Radiação por item (%): entrar na zona tóxica contamina tudo o que está no inventário; um item contaminado no inventário
// contamina os outros (começa em 1% e vai subindo). Para descobrir quais estão contaminados: largue no chão e mire com o
// contador Geiger. Para limpar: jogue na água (rio/lago), segure o sabonete, mire nos itens e aperte E → Lavar (5 s
// agachado). Eles ficam na água e a radiação vai baixando até zerar.
import { MeshBuilder, M, hex } from '../engine/mesh.js';
import { RADV, ITEMS } from './items.js';
import { WATER } from './world.js';

const WASH_T = 4, USES = 5; /* sabonete na mão: mira num item contaminado e lava UM de cada vez (4 s); cada sabonete lava 5 itens */
export class RadWash {
  constructor(g) { this.g = g; this.key = 'radwash'; this._t = 0; this._sp = 0; this.job = null;
    const mb = new MeshBuilder(); const b = hex(0x3aa0c8), c = hex(0xe8e8e8); mb.setColor(b, 0.3); mb.cylinder(M(0, -0.06, 0), 0.035, 0.035, 0.13, 8, b); mb.setColor(c, 0.4); mb.cylinder(M(0, 0.07, 0), 0.012, 0.012, 0.04, 6, c); mb.box(M(0.015, 0.1, 0), 0.04, 0.01, 0.012, c); g.tools.soap = g.renderer.createMesh(mb.build());
    // o lavar aparece como escolha no item largado no chão: rolar o mouse escolhe entre PEGAR e LAVAR (ver optFor / game._choice)
    g.regSave('radwash', { save: () => null, load: () => { this.job = null; } }); }
  optFor(d) { const g = this.g; if (g.equip.hand !== 'soap' || g.inv.count('soap') < 1 || this.job || !d || !d.items) return null; const it = d.items.find((q) => q[2] && RADV(q[2]) > 0); if (!it) return { label: '🧼 Lavar', use: () => g.ui.toast('🧼 Esse item não está contaminado: não precisa lavar', 'info') }; const nm = ITEMS[it[0]] ? ITEMS[it[0]].name : it[0];
    if (/^maleta_s/.test(it[0]) && !this.inWater(d)) return { label: '🧼 Lavar (só dentro da água do rio)', use: () => g.ui.toast('💼 A maleta selada só lava dentro da água — jogue ela no rio e lave com o sabonete', 'warn') };
    return { label: `🧼 Lavar ${nm} (☢ ${Math.round(RADV(it[2]))}%)`, use: () => this.start(d, it) }; }
  inWater(d) { const w = this.g.world; return d.y < WATER - 0.05 || w.height(d.x, d.z) < WATER - 0.1 || (w.pondWater && w.pondWater(d.x, d.z) !== null); }
  start(d, it) { const g = this.g, P = g.player; this.job = { d, it, t: 0, a: 0 }; P.crouch = true; P.yaw = Math.atan2(d.x - P.pos[0], d.z - P.pos[2]); g.audio.play('wash'); }
  update(dt) { const g = this.g, P = g.player, inv = g.inv;
    if (this.job) { const J = this.job; const far = Math.hypot(J.d.x - P.pos[0], J.d.z - P.pos[2]) > 3 || !g.drops.includes(J.d) || !J.d.items.includes(J.it) || P.dead || g.equip.hand !== 'soap';
      if (far) { this.job = null; g.ui.readProgress(null); } else { J.t += dt; J.a -= dt; P.crouch = true; P.vel[0] = P.vel[2] = 0; P.yaw = Math.atan2(J.d.x - P.pos[0], J.d.z - P.pos[2]);
        if (J.a <= 0 && !P.anim.busy) { J.a = 0.7; P.doAction('pickup', null, { faceCam: false, cost: 0 }); } /* esfregando */
        if (Math.random() < dt * 8) g.fx.burst([J.d.x, J.d.y + 0.12, J.d.z], 2, [0.95, 0.97, 1], 1.2, 0.5, 0.025, -1.5); if (Math.random() < dt * 0.8) g.audio.play('wash', { vol: 0.4, at: [J.d.x, J.d.y, J.d.z] });
        g.ui.readProgress(Math.min(1, J.t / WASH_T), 'Lavando'); if (J.t >= WASH_T) { g.ui.readProgress(null); this.job = null; J.it.length = 2; const e = g.equip; e.soapUses = (e.soapUses ?? USES) - 1; if (e.soapUses <= 0) { inv.remove('soap', 1); e.soapUses = USES; }
          g.audio.play('splash', { vol: 0.4 }); g.ui.toast(`🧼 ${ITEMS[J.it[0]] ? ITEMS[J.it[0]].name : 'Item'} lavado: 0% de radiação (sabonete: ${inv.count('soap') ? `${e.soapUses} lavagem(ns) restante(s) neste frasco` : 'acabou'})`, 'ok'); if (inv.count('soap') < 1) g.equip.hand = null; } } }
    // itens lavados antes (sistema antigo) dentro da água: radiação vai saindo
    for (const d of g.drops) { if (!d.wash) continue; if (!this.inWater(d)) { d.wash = false; continue; } let any = false; for (const it of d.items) if (it[2]) { const v = RADV(it[2]) - dt * 4; if (v <= 0) it.length = 2; else { it[2] = v; any = true; } } if (!any) d.wash = false; }
    this._t -= dt; if (this._t > 0) return; this._t = 1; if (P.dead) return;
    // zona tóxica: tudo o que está com você vai se contaminando
    const tox = g.world.toxicAt(P.pos[0], P.pos[2]); if (tox > 0) for (const e of inv.items) if (!(/^maleta_s/.test(e.id) && !e.rad)) e.rad = Math.min(100, RADV(e.rad) + 1 + tox * 3);
    // um item contaminado passa para os outros: começa em 1% e vai subindo (a cada 10 s)
    this._sp -= 1; if (this._sp > 0) return; this._sp = 10; const rs = inv.items.filter((e) => e.rad); if (!rs.length) return; const mx = Math.max(...rs.map((e) => RADV(e.rad)));
    for (const e of inv.items) { if (/^maleta_s/.test(e.id) && !e.rad) continue; /* maleta selada e lavada: não pega radiação de novo */ const v = RADV(e.rad); if (v < mx) e.rad = Math.min(mx, v + 1); } inv._changed && inv._changed(); }
}
