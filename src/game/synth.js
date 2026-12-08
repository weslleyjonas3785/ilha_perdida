// Sintetizador de remédios (bancada tecnológica): coloque no chão, aperte E e escolha o que fabricar. Se tiver o material,
// ele vai fazendo um por um sozinho (pode sair de perto); depois é só pegar os prontos.
import { ITEMS } from './items.js';

export const SYNTH = [
  ['charcoal_pills', 'charcoal:2 leaf:3 water:1', 35],
  ['bandage', 'cloth:2', 20],
  ['antidote', 'mushroom:1 honey:1 water:1', 60],
  ['radpills', 'charcoal:2 mushroom:2 water:1', 90],
  ['medkit', 'bandage:2 honey:1 water:1 cloth:1', 90],
].filter((r) => ITEMS[r[0]]);
const parse = (c) => Object.fromEntries(c.split(' ').filter(Boolean).map((t) => { const [k, n] = t.split(':'); return [k, +n]; }));

export class Synth {
  constructor(g) { this.g = g; this.key = 'synth';
    g.regInteract((p) => { const out = []; for (const q of g.build.pieces) { if (q.type !== 'synth' || Math.abs(q.x - p[0]) > 3 || Math.abs(q.z - p[2]) > 3) continue; const d = this.data(q); const ready = Object.values(d.out).reduce((a, b) => a + b, 0);
      out.push({ x: q.x, y: q.y, z: q.z, r: 2.2, prio: 1, label: () => `Sintetizador de remédios${d.queue.length ? ` — fazendo ${ITEMS[d.queue[0].id].name} (${d.queue.length} na fila)` : ''}${ready ? ` · ${ready} pronto(s)` : ''}`, use: () => this.menu(q) }); } return out; }); }
  data(q) { const d = q.data = q.data || {}; d.queue = d.queue || []; d.out = d.out || {}; return d; }
  menu(q) { const g = this.g, d = this.data(q); const opts = []; const ready = Object.entries(d.out).filter(([, n]) => n > 0);
    if (ready.length) opts.push([`📥 Pegar os prontos (${ready.map(([id, n]) => `${n}× ${ITEMS[id].name}`).join(', ')})`, () => { for (const [id, n] of ready) { const k = g.inv.add(id, n); d.out[id] -= k; if (d.out[id] <= 0) delete d.out[id]; } g.audio.play('pickup'); }]);
    for (const [id, cost, T] of SYNTH) { const c = parse(cost); const can = (m) => Object.entries(c).every(([k, n]) => g.inv.count(k) >= n * m); const txt = Object.entries(c).map(([k, n]) => `${n} ${ITEMS[k] ? ITEMS[k].name : k}`).join(' + ');
      for (const m of [1, 5]) opts.push([`${ITEMS[id].icon} Fazer ${m}× ${ITEMS[id].name} <small>(${txt} cada · ${T} s)</small>`, () => { if (!can(m)) return; for (const [k, n] of Object.entries(c)) g.inv.remove(k, n * m); for (let i = 0; i < m; i++) d.queue.push({ id, t: 0, T }); g.audio.play('click'); g.ui.toast(`⚗️ Sintetizador: ${m}× ${ITEMS[id].name} na fila`, 'ok'); }, can(m) ? null : 'Falta material']); }
    if (d.queue.length) opts.push(['⏹ Cancelar a fila (devolve o material)', () => { for (const j of d.queue) { const r = SYNTH.find((x) => x[0] === j.id); if (r) for (const [k, n] of Object.entries(parse(r[1]))) g.give(k, n); } d.queue = []; }]);
    g.ui.choose('⚗️ Sintetizador de remédios — escolha o que fabricar (ele faz sozinho, um por um)', opts); }
  update(dt) { for (const q of this.g.build.pieces) { if (q.type !== 'synth') continue; const d = this.data(q); const j = d.queue[0]; if (!j) continue; j.t += dt; if (j.t >= j.T) { d.queue.shift(); d.out[j.id] = (d.out[j.id] || 0) + 1; if (Math.hypot(q.x - this.g.player.pos[0], q.z - this.g.player.pos[2]) < 25) this.g.audio.play('beep', { at: [q.x, q.y + 1, q.z], max: 20, vol: 0.5 }); } } }
}
