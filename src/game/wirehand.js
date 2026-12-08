// Fio de cobre NA MÃO: mostra o fio e por onde ele vai. Olhe para um aparelho (fonte de energia, bateria, painel, interruptor,
// bomba d'água…): fica VERDE e o fio prende sozinho. Leve até o outro aparelho: se a ligação vale, fica verde e encaixa
// sozinho (meio segundo mirando). Vermelho = não dá (mostra o porquê). Clique também encaixa na hora; X / botão direito cancela.
import { mat4 } from '../engine/math.js';
import { MeshBuilder, M, hex } from '../engine/mesh.js';
import { PowerSystem, WIRE_MAX } from './power.js';
import { PIECES } from './items.js';

export class WireHand {
  constructor(g) { this.g = g; this.key = 'wirehand'; this.target = null; this.armed = true; this._dw = 0;
    const mb = new MeshBuilder(); const cu = hex(0xb87333); mb.setColor(cu, 0.3); for (let k = 0; k < 6; k++) mb.cylinder(M(0, -0.04 + k * 0.012, 0), 0.06, 0.06, 0.01, 12, cu); mb.setColor(hex(0x6a4a2a), 0.8); mb.cylinder(M(0, -0.06, 0), 0.025, 0.025, 0.1, 8, hex(0x6a4a2a)); g.tools.copperwire = g.renderer.createMesh(mb.build());
    const cb = new MeshBuilder(); cb.setColor([1, 1, 1], 0.02); cb.box(M(0, 0, 0), 1, 1, 1, [1, 1, 1]); this.cube = g.renderer.createMesh(cb.build()); }
  wantsHand(h) { return h === 'copperwire'; }
  _aim() { const g = this.g, PW = g.power, e = g.cam.eye, t = g.cam.target; let v = [t[0] - e[0], t[1] - e[1], t[2] - e[2]]; const l = Math.hypot(...v) || 1; v = v.map((x) => x / l); const P = g.player.pos; let best = null, bd = 1e9;
    for (const p of PW.pieces()) { if (p.type === 'wtank') continue; if (Math.abs(p.x - P[0]) > 8 || Math.abs(p.z - P[2]) > 8) continue; const W = PW.wiring; const a = PW.anchor(p, W ? W.from : null); const w = [a[0] - e[0], a[1] - e[1], a[2] - e[2]]; const k = w[0] * v[0] + w[1] * v[1] + w[2] * v[2]; if (k < 0.3) continue;
      if (Math.hypot(a[0] - P[0], a[2] - P[2]) > 4.5) continue; const perp = Math.hypot(w[0] - v[0] * k, w[1] - v[1] * k, w[2] - v[2] * k); const lim = 0.55 + k * 0.06; if (perp < lim && perp / lim < bd) { bd = perp / lim; best = p; } } return best; }
  why(a, b) { const PW = this.g.power, g = this.g; if (a === b) return 'é o mesmo aparelho'; if (a.data.links.includes(b.data.uid)) return 'já estão ligados'; if (b.data.links.length >= 99 && 0) return ''; const r = PW.rule(a, b); if (r) return r; const d = PW.dist(a, b); if (d > WIRE_MAX) return `longe demais (${d.toFixed(0)} m, máx ${WIRE_MAX} m)`; const n = PW.wiresFor(a, b); if (g.inv.count('copperwire') < n) return `precisa de ${n} fio(s) de cobre (${d.toFixed(0)} m)`; return null; }
  input(act, dt) { const g = this.g, PW = g.power; if (g.inv.count('copperwire') < 1) return; this.target = this._aim(); const W = PW.wiring;
    if ((act.block || act.demolish) && W) { PW.cancelWire('Ligação de fio cancelada'); this.armed = false; return; }
    const ok = this.target && (W ? !this.why(W.from, this.target) : (this.target.data.links.length < 99));
    if (!this.target) this.armed = true; if (this.target !== this._last) { this._last = this.target; this._dw = 0; } else this._dw += dt || 1 / 60;
    if (this.target && ok && (act.use || (this.armed && this._dw > 0.5))) { this.armed = false; this._dw = 0;
      if (!W) { PW.startWire(this.target); } else if (PW.connect(W.from, this.target)) { PW.wiring = null; } } }
  promptHtml() { const W = this.g.power.wiring, t = this.target; if (!W) return t ? `<kbd>🖱</kbd>Prender o fio em <b>${PIECES[t.type].name}</b> <span class="sub">(segure a mira que prende sozinho)</span>` : '<span class="sub">〰️ Olhe para um aparelho (fonte, bateria, painel, interruptor, bomba…) para prender o fio</span>';
    if (!t) return `<span class="sub">〰️ Fio saindo de <b>${PIECES[W.from.type].name}</b> — leve até o outro aparelho e mire nele</span>&nbsp;&nbsp;<kbd>🖱 dir./X</kbd>cancelar`; const why = this.why(W.from, t);
    return why ? `<span style="color:#ff7a6a">✖ ${PIECES[t.type].name}: ${why}</span>` : `<kbd>🖱</kbd>Ligar em <b>${PIECES[t.type].name}</b> (${this.g.power.wiresFor(W.from, t)} fio(s)) <span class="sub">— encaixa sozinho</span>`; }
  render(items) { const g = this.g; if (g.equip.hand !== 'copperwire' || !this.target) return; const W = g.power.wiring; const a = g.power.anchor(this.target, W ? W.from : null); const bad = W && this.why(W.from, this.target);
    items.push({ mesh: this.cube, model: mat4.compose(a, (g.env.elapsed || 0) * 2, 0.16), sphere: [...a, 0.4], tint: bad ? [2.6, 0.3, 0.25, 1] : [0.3, 2.6, 0.4, 1], emissive: 1.4, shadow: false, alpha: 0.85 }); }
}
