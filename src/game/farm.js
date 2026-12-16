// Plantação: modelos novos (fogueira, pedrinha, rochas grandes, canteiro seco/molhado) e o canteiro de sementes.
// O canteiro é feito na bancada de carpintaria (kit) e posto no chão. E com uma semente na mochila: planta.
// A planta só cresce enquanto a terra está molhada (regar com garrafa de água/água suja ou chuva: ~12 h do jogo).
// Estado no p.data da peça (sincroniza no multiplayer pela diferença das construções):
//   { crop, prog, lu, wet, fert } — prog = crescimento acumulado até o relógio lu; wet = relógio até quando a terra fica molhada.
import { MeshBuilder, M, hex, shade } from '../engine/mesh.js';
import { FARM_GLB } from './farm_glb.js';

const dec = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
// malha de um dos modelos (fire, pebble, soil, soilw, rocks[i]); tint opcional multiplica a cor
export function farmGlbMesh(key, idx = 0, flex = 0.4, tint = null) {
  const D = idx !== null && Array.isArray(FARM_GLB[key]) ? FARM_GLB[key][idx] : FARM_GLB[key];
  const P = new Int16Array(dec(D.pos).buffer), C = dec(D.col); const mb = new MeshBuilder();
  for (let t = 0; t < D.n; t++) { const o = t * 9, v = [0, 1, 2].map((q) => [P[o + q * 3] / 1000, P[o + q * 3 + 1] / 1000, P[o + q * 3 + 2] / 1000]);
    let c = [C[t * 3] / 255, C[t * 3 + 1] / 255, C[t * 3 + 2] / 255]; if (tint) c = c.map((x, k) => x * tint[k]); mb.setColor(c, flex); mb.flatTri(v[0], v[1], v[2], c); }
  return mb.build();
}
export const ROCK_VARIANTS = FARM_GLB.rocks.length;

// culturas: dias do jogo de terra molhada para ficar pronta, colheita [mín, máx], comida/sede de cada fruto, cor do fruto e jeito da planta
export const CROPS = {
  tomate: { name: 'Tomate', icon: '🍅', days: 0.75, yield: [4, 7], food: 9, water: 6, fruit: 0xd8342a, kind: 'bush' },
  alface: { name: 'Alface', icon: '🥬', days: 0.5, yield: [2, 3], food: 7, water: 5, fruit: 0x8cc85a, kind: 'head' },
  abobora: { name: 'Abóbora', icon: '🎃', days: 1.0, yield: [1, 2], food: 26, water: 4, fruit: 0xe07a1e, kind: 'vine', big: 0.17 },
  melancia: { name: 'Melancia', icon: '🍉', days: 1.1, yield: [1, 2], food: 18, water: 22, fruit: 0x3c8a34, kind: 'vine', big: 0.2 },
  uva: { name: 'Uva', icon: '🍇', days: 1.0, yield: [3, 5], food: 8, water: 6, fruit: 0x7a3290, kind: 'tall' },
  morango: { name: 'Morango', icon: '🍓', days: 0.6, yield: [5, 8], food: 5, water: 3, fruit: 0xe02838, kind: 'bush' },
  cenoura: { name: 'Cenoura', icon: '🥕', days: 0.6, yield: [3, 5], food: 8, water: 2, fruit: 0xf08020, kind: 'root' },
  milho: { name: 'Milho', icon: '🌽', days: 0.9, yield: [2, 4], food: 12, water: 1, fruit: 0xf0c840, kind: 'corn' },
  batata: { name: 'Batata', icon: '🥔', days: 0.8, yield: [3, 6], food: 13, water: 0, fruit: 0xb48a5a, kind: 'root' },
};
export const CROP_IDS = Object.keys(CROPS);
// itens: sementes (seed_x) e frutos (crop_x)
export function cropItems() { const out = {};
  for (const [k, c] of Object.entries(CROPS)) {
    out['seed_' + k] = { img: 'seed_' + k, name: `Sementes de ${c.name.toLowerCase()}`, icon: '🌰', stack: 30, type: 'resource', kg: 0.01, seed: k, desc: `Plante num canteiro (E no canteiro). Cresce em ~${Math.round(c.days * 24)} h do jogo de terra molhada: regue com uma garrafa de água ou deixe a chuva molhar.` };
    out['crop_' + k] = { img: 'crop_' + k, name: c.name, icon: c.icon, stack: 20, type: 'food', food: c.food, water: c.water || undefined, kg: c.big ? 3 : 0.2, desc: `Colhido no canteiro. +${c.food} fome${c.water ? `, +${c.water} sede` : ''}. Guarde algumas sementes que caem na colheita.` };
  }
  return out; }

// ---- crescimento ----
export const WET_DAYS = 0.5; // uma rega deixa a terra molhada por ~12 h do jogo
export function grown(d, now) { if (!d || !d.crop) return 0; const lu = d.lu || now; const w = Math.max(0, Math.min(now, d.wet || 0) - lu); return (d.prog || 0) + w * (d.fert ? 1.5 : 1); }
export function growFrac(d, now) { const c = d && CROPS[d.crop]; return c ? Math.min(1, grown(d, now) / c.days) : 0; }
export function isWet(d, now) { return !!d && (d.wet || 0) > now; }
export function rebase(d, now) { d.prog = grown(d, now); d.lu = now; }
export function stageOf(d, now) { if (!d || !d.crop) return -1; const f = growFrac(d, now); return f >= 1 ? 3 : f >= 0.55 ? 2 : f >= 0.15 ? 1 : 0; }

// ---- modelos das plantas (4 mudas no canteiro de 1,3 m; a terra fica em y≈0,2) ----
const Y0 = 0.19, SPOTS = [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]];
const LEAF = hex(0x4f8a34), LEAF2 = hex(0x6aa244), STEM = hex(0x5a7a2a), SEEDC = hex(0x3a2818);
function plant(mb, kind, st, c, x, z, a) {
  const fr = hex(c.fruit), L = (h, w, s = 1) => { for (let i = 0; i < 5; i++) { const b = a + i * 1.26; mb.box(M(x + Math.cos(b) * w * 0.45, Y0 + h * 0.45, z + Math.sin(b) * w * 0.45, -b, s, 0.55), w, 0.02, w * 0.45, i % 2 ? LEAF : LEAF2); } };
  if (st === 0) { for (let i = 0; i < 3; i++) mb.box(M(x + Math.cos(a + i * 2) * 0.05, Y0 + 0.01, z + Math.sin(a + i * 2) * 0.05), 0.03, 0.02, 0.03, SEEDC); mb.box(M(x, Y0 + 0.04, z, a), 0.012, 0.07, 0.012, LEAF2); mb.box(M(x, Y0 + 0.08, z, a), 0.06, 0.01, 0.025, LEAF2); return; }
  if (st === 1) { mb.box(M(x, Y0 + 0.07, z), 0.02, 0.14, 0.02, STEM); L(0.25, 0.12); return; }
  const big = st === 3;
  switch (kind) {
    case 'head': { const r = big ? 0.16 : 0.11; mb.sphere(M(x, Y0 + r * 0.7, z, a), r, 8, 6, shade(fr, 0.85), 0.75); mb.sphere(M(x, Y0 + r * 0.95, z, a + 1), r * 0.7, 7, 5, shade(fr, 1.12), 0.8); L(0.15, r * 1.6); break; }
    case 'bush': { const h = big ? 0.5 : 0.36; mb.box(M(x, Y0 + h / 2, z), 0.025, h, 0.025, STEM); for (const y of [0.35, 0.6, 0.85]) L(h * y * 2, 0.2 * (1.1 - y * 0.4));
      if (big) for (let i = 0; i < 6; i++) { const b = a + i * 1.05; mb.sphere(M(x + Math.cos(b) * 0.13, Y0 + h * (0.3 + (i % 3) * 0.22), z + Math.sin(b) * 0.13), c.kind === 'bush' && c.food < 6 ? 0.03 : 0.045, 6, 4, fr); } break; }
    case 'vine': { for (let i = 0; i < 4; i++) { const b = a + i * 1.57; mb.box(M(x + Math.cos(b) * 0.18, Y0 + 0.03, z + Math.sin(b) * 0.18, -b), 0.36, 0.02, 0.03, STEM); mb.box(M(x + Math.cos(b) * 0.3, Y0 + 0.06, z + Math.sin(b) * 0.3, -b, 1, 0.3), 0.16, 0.015, 0.14, LEAF); }
      L(0.15, 0.18); if (big) { const r = c.big; mb.sphere(M(x + 0.05, Y0 + r * 0.8, z - 0.05, a, [1.15, 0.85, 1]), r, 10, 7, fr); if (c.kind === 'vine' && c.food > 20) mb.box(M(x + 0.05, Y0 + r * 1.65, z - 0.05), 0.025, 0.08, 0.025, hex(0x6a5a2a)); } else mb.sphere(M(x, Y0 + 0.05, z), 0.05, 6, 4, shade(fr, 0.9)); break; }
    case 'tall': { const h = big ? 0.9 : 0.6; mb.box(M(x, Y0 + h / 2, z), 0.03, h, 0.03, hex(0x6a4a2a)); mb.box(M(x, Y0 + h * 0.85, z), 0.36, 0.025, 0.025, hex(0x6a4a2a)); for (const y of [0.4, 0.65, 0.9]) L(h * y * 2, 0.17);
      if (big) for (const s of [-1, 1]) for (let i = 0; i < 7; i++) mb.sphere(M(x + s * 0.12 + ((i % 3) - 1) * 0.035, Y0 + h * 0.75 - Math.floor(i / 3) * 0.045, z + 0.04), 0.025, 5, 4, fr); break; }
    case 'corn': { const h = big ? 1.3 : 0.8; mb.box(M(x, Y0 + h / 2, z), 0.035, h, 0.035, STEM); for (let i = 0; i < 6; i++) { const b = a + i * 2.4, y = Y0 + h * (0.25 + i * 0.12); mb.box(M(x + Math.cos(b) * 0.15, y, z + Math.sin(b) * 0.15, -b, 1, 0, 0.5), 0.3, 0.015, 0.05, i % 2 ? LEAF : LEAF2); }
      if (big) { mb.cylinder(M(x + 0.05, Y0 + h * 0.5, z, 0, 1, 0, 0.35), 0.035, 0.025, 0.2, 6, hex(0x9ab85a)); mb.box(M(x, Y0 + h + 0.06, z), 0.02, 0.12, 0.02, hex(0xc8a050)); } break; }
    case 'root': { L(0.2, big ? 0.2 : 0.14); for (let i = 0; i < 6; i++) { const b = a + i; mb.box(M(x + Math.cos(b) * 0.03, Y0 + (big ? 0.15 : 0.1), z + Math.sin(b) * 0.03, -b, 1, 0.25), 0.012, big ? 0.3 : 0.2, 0.012, LEAF2); }
      if (big) mb.sphere(M(x, Y0 + 0.01, z), 0.05, 6, 4, fr, 0.6); break; }
  }
}
const _cache = new Map();
// malha das 4 plantas de uma cultura num estágio (0 semente, 1 muda, 2 crescendo, 3 pronta)
export function cropMesh(renderer, crop, st) { const k = crop + st; if (_cache.has(k)) return _cache.get(k); const mb = new MeshBuilder(); mb.flex = 0.6; const c = CROPS[crop];
  SPOTS.forEach(([x, z], i) => plant(mb, c.kind, st, c, x, z, i * 1.7 + crop.length)); const m = renderer.createMesh(mb.build()); _cache.set(k, m); return m; }
