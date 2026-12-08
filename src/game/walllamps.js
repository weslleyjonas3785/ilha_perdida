// Luminárias de parede: a de madeira queima madeira/galhos, a de ferro gasta o mesmo combustível mas dura o dobro,
// a elétrica acende quando recebe energia (ligue num interruptor para controlar). Ficam presas na parede (mira na parede).
import { mat4 } from '../engine/math.js';
import { MeshBuilder, M, hex } from '../engine/mesh.js';

export const WL_FUEL = { wood: 240, stick: 110 }; // segundos de fogo por unidade
const CAP = { wl_wood: 600, wl_iron: 1200 }, RATE = { wl_wood: 1, wl_iron: 0.5 };
function flameMesh() { const mb = new MeshBuilder(); const f = hex(0xffb040); mb.setColor(f, 0.1); mb.cylinder(M(0, 0, 0), 0.05, 0.005, 0.16, 7, f); const c = hex(0xfff0a0); mb.setColor(c, 0.1); mb.cylinder(M(0, 0, 0), 0.025, 0.002, 0.09, 6, c); return mb.build(); }
function bulbMesh() { const mb = new MeshBuilder(); const c = hex(0xfff4d0); mb.setColor(c, 0.1); mb.cylinder(M(0, 0, 0), 0.07, 0.07, 0.14, 10, c); return mb.build(); }

export class WallLamps {
  constructor(g) { this.g = g; this.key = 'walllamps'; const r = g.renderer; this.M = { flame: r.createMesh(flameMesh()), bulb: r.createMesh(bulbMesh()) };
    g.regInteract((p) => { const out = []; for (const q of this.list()) { if (q.type === 'wl_elec') continue; if (Math.abs(q.x - p[0]) > 3 || Math.abs(q.z - p[2]) > 3) continue; const d = q.data = q.data || {};
      out.push({ x: q.x, y: q.y + 0.3, z: q.z, r: 2.2, prio: 1.3, label: () => this.label(q), use: () => this.use(q) }); } return out; }); }
  list() { return this.g.build.pieces.filter((p) => p.type === 'wl_wood' || p.type === 'wl_iron'); }
  fuelId() { const g = this.g; return g.inv.count('wood') > 0 ? 'wood' : g.inv.count('stick') > 0 ? 'stick' : null; }
  label(q) { const d = q.data = q.data || {}, m = Math.ceil((d.fuel || 0) / 60); if (d.on && d.fuel > 0) return `Apagar a luminária (${m} min de fogo)`; return d.fuel > 0 ? `Acender a luminária (${m} min de fogo)` : 'Colocar lenha/galhos e acender a luminária'; }
  use(q) { const g = this.g, d = q.data = q.data || {}; if (d.on && d.fuel > 0) { d.on = false; g.audio.play('cloth', { at: [q.x, q.y, q.z] }); return; }
    const cap = CAP[q.type]; let added = 0; while ((d.fuel || 0) < cap - 60) { const id = this.fuelId(); if (!id) break; g.inv.remove(id, 1); d.fuel = Math.min(cap, (d.fuel || 0) + WL_FUEL[id] / RATE[q.type]); added++; if (added >= 3) break; }
    if (!(d.fuel > 0)) return g.ui.toast('Precisa de madeira ou galhos para acender a luminária', 'warn');
    d.on = true; g.audio.play('fireLight', { at: [q.x, q.y, q.z] }); g.ui.toast(`🔥 Luminária acesa (${Math.ceil(d.fuel / 60)} min)${added ? ` · +${added} de combustível` : ''}`, 'ok'); }
  update(dt) { for (const q of this.list()) { const d = q.data; if (!d || !d.on) continue; d.fuel = (d.fuel || 0) - dt; if (d.fuel <= 0) { d.fuel = 0; d.on = false; } } }
  lit(q) { if (q.type === 'wl_elec') return !!q.powered; return !!(q.data && q.data.on && q.data.fuel > 0); }
  render(items, eye) { const t = this.g.env.elapsed; for (const q of this.g.build.pieces) { if (!q.type.startsWith('wl_') || !this.lit(q)) continue; if (Math.hypot(q.x - eye[0], q.z - eye[2]) > 120) continue;
      if (q.type === 'wl_elec') { items.push({ mesh: this.M.bulb, model: mat4.mul(mat4.create(), q.model, mat4.compose([0, 0.12, 0.24], 0)), emissive: 1.4, sphere: [q.x, q.y + 0.3, q.z, 1] }); continue; }
      const k = 0.85 + 0.15 * Math.sin(t * 17 + q.x * 3); items.push({ mesh: this.M.flame, model: mat4.mul(mat4.create(), q.model, mat4.compose([0, 0.31, 0.24], 0, [k, 1 + 0.25 * Math.sin(t * 11 + q.z), k])), emissive: 1.6, shadow: false, sphere: [q.x, q.y + 0.3, q.z, 1] }); } }
  lights(list, eye) { const t = this.g.env.elapsed; for (const q of this.g.build.pieces) { if (!q.type.startsWith('wl_') || !this.lit(q)) continue; const d = Math.hypot(q.x - eye[0], q.z - eye[2]); if (d > 110) continue;
      const pos = mat4.transformPoint(q.model, [0, 0.35, 0.45]); if (q.type === 'wl_elec') list.push({ pos, range: 15, col: [2.4, 2.3, 2.0], d });
      else list.push({ pos, range: q.type === 'wl_iron' ? 12 : 10, col: [2.8 * (0.85 + 0.15 * Math.sin(t * 13 + q.x)), 1.4, 0.45], d }); } }
}
