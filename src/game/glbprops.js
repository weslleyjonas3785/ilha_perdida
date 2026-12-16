// Modelos dos pacotes low poly (props_glb.js): muro de tábuas, parede de pedra (base das peças de pedra),
// bancadas (mesa de trabalho pintada com a cor de cada uma + ferramentas em cima) e torno amarelo (bancada tecnológica).
import { MeshBuilder, M, hex, shade } from '../engine/mesh.js';
import { PROPS_GLB } from './props_glb.js';

const _c = {};
function data(name) { if (_c[name]) return _c[name]; const D = PROPS_GLB[name], b = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  return (_c[name] = { n: D.n, P: new Int16Array(b(D.pos).buffer), C: b(D.col), paint: D.paint ? b(D.paint) : null, rat: D.rat ? b(D.rat) : null }); }
// desenha o modelo: f(x,y,z) → ponto final; col(t, rgb) → cor final
function add(mb, name, k, f, col, flex = 0.85, two = false, gain = 1) { const D = data(name), P = D.P;
  for (let t = 0; t < D.n; t++) { const o = t * 9; const v = [0, 1, 2].map((q) => f(P[o + q * 3] / k, P[o + q * 3 + 1] / k, P[o + q * 3 + 2] / k)); let c = [Math.min(1, D.C[t * 3] / 255 * gain), Math.min(1, D.C[t * 3 + 1] / 255 * gain), Math.min(1, D.C[t * 3 + 2] / 255 * gain)]; if (col) c = col(t, c, D); mb.setColor(c, flex); mb.flatTri(v[0], v[1], v[2], c); if (two) mb.flatTri(v[0], v[2], v[1], c); } }

// ---------- muro: tábuas de abeto, 4 m × 5 m ----------
export function fenceMesh() { const mb = new MeshBuilder(); add(mb, 'fence', 1000, (x, y, z) => [x, y - 0.05, z], null, 0.9, true, 1.15); return mb.build(); }

// ---------- pedra: parede do pacote esticada em qualquer retângulo ----------
// em pé: centro cx, largura w, de y0 a y1, espessura t
export function stoneRect(mb, cx, w, y0, y1, t) { add(mb, 'stone', 10000, (u, v, s) => [cx + u * w, y0 + v * (y1 - y0), s * t], null, 0.95, false, 1.8); }
// deitada (piso/telhado): centro (cx, cz), w × d, de y0 a y1; rot gira em x (rampa)
export function stoneFlat(mb, cx, cz, w, d, y0, y1, pitch = 0, py = 0, pz = 0) { const cp = Math.cos(pitch), sp = Math.sin(pitch);
  add(mb, 'stone', 10000, (u, v, s) => { const x = cx + u * w, y = (y0 + y1) / 2 + s * (y1 - y0), z = cz + (v - 0.5) * d; if (!pitch) return [x, y, z]; const dy = y - py, dz = z - pz; return [x, py + dy * cp - dz * sp, pz + dy * sp + dz * cp]; }, null, 0.95, false, 1.8); }

// ---------- bancadas ----------
const BCOL = { bench: 0x8a6a44, bench_carp: 0x9a7448, bench_guns: 0x4a5034, bench_mech: 0x5a6e8a, bench_med: 0xd8dcd8, bench_metal: 0x5a4a44, bench_textil: 0x9a6a8a };
const S = (mb, c, f = 0.7) => { const h = hex(c); mb.setColor(h, f); return h; };
function saw(mb, x, z, a = 0) { const bl = S(mb, 0xb8bcc2, 0.45); mb.box(M(x, 0.962, z, a), 0.5, 0.008, 0.13, bl); for (let i = 0; i < 9; i++) mb.box(M(x - 0.22 + i * 0.055, 0.962, z - 0.07, a), 0.02, 0.008, 0.02, bl); const h = S(mb, 0x8a4a22, 0.8); mb.box(M(x + 0.3, 0.97, z + 0.01, a), 0.14, 0.03, 0.1, h); }
function hammer(mb, x, z, a = 0) { const w = S(mb, 0x9a6a3a, 0.8); mb.box(M(x, 0.97, z, a), 0.32, 0.035, 0.035, w); const m = S(mb, 0x4a4c52, 0.45); mb.box(M(x + 0.17, 0.975, z, a), 0.05, 0.05, 0.14, m); }
function rifle(mb, x, z, a = 0) { const m = S(mb, 0x2a2c30, 0.45); mb.box(M(x, 0.975, z, a), 0.75, 0.045, 0.04, m); mb.box(M(x + 0.12, 0.96, z + 0.05, a), 0.05, 0.03, 0.1, m); const w = S(mb, 0x6a4a2a, 0.8); mb.box(M(x - 0.42, 0.975, z, a), 0.24, 0.06, 0.045, w); mb.box(M(x + 0.15, 0.975, z, a), 0.22, 0.05, 0.045, w); }
function pistol(mb, x, z, a = 0) { const m = S(mb, 0x1e1f22, 0.45); mb.box(M(x, 0.97, z, a), 0.2, 0.03, 0.04, m); mb.box(M(x - 0.07, 0.97, z + 0.06, a), 0.05, 0.03, 0.09, m); }
function box(mb, x, y, z, w, h, d, c, f = 0.7) { const k = S(mb, c, f); mb.box(M(x, y + h / 2, z), w, h, d, k); }
const PROPS = {
  bench: (mb) => { hammer(mb, 0.35, 0.15, 0.3); box(mb, -0.35, 0.95, 0.05, 0.6, 0.05, 0.16, 0xc89a62, 0.63); box(mb, -0.35, 1.0, 0.05, 0.55, 0.05, 0.14, 0xb98450, 0.63); const r = S(mb, 0xb8a070, 0.8); mb.cylinder(M(0.7, 0.95, 0.2), 0.08, 0.08, 0.06, 10, r); },
  bench_carp: (mb) => { saw(mb, -0.25, 0.15, 0.15); hammer(mb, 0.45, 0.05, -0.4); box(mb, 0.1, 0.95, -0.1, 0.9, 0.04, 0.18, 0xc89a62, 0.63); const n = S(mb, 0x8a8e94, 0.45); for (let i = 0; i < 6; i++) mb.box(M(0.72 + (i % 3) * 0.02, 0.96, 0.25 + i * 0.012), 0.01, 0.01, 0.05, n); },
  bench_guns: (mb) => { rifle(mb, -0.2, 0.12, 0.05); pistol(mb, 0.5, 0.18, 0.4); box(mb, 0.55, 0.95, -0.12, 0.22, 0.12, 0.14, 0x4a5034, 0.7); const b = S(mb, 0xc8a040, 0.45); for (let i = 0; i < 5; i++) mb.cylinder(M(0.2 + i * 0.03, 0.95, 0.28), 0.008, 0.008, 0.04, 6, b); },
  bench_mech: (mb) => { const m = S(mb, 0x8a8e94, 0.45); mb.box(M(-0.2, 0.97, 0.15, 0.3), 0.3, 0.02, 0.04, m); mb.cylinder(M(0.45, 0.95, 0.05), 0.12, 0.12, 0.05, 12, m); mb.cylinder(M(0.45, 1.0, 0.05), 0.05, 0.05, 0.02, 8, m); box(mb, -0.5, 0.95, 0.0, 0.3, 0.18, 0.22, 0x3a3c40, 0.5); },
  bench_med: (mb) => { box(mb, -0.4, 0.95, 0.0, 0.4, 0.22, 0.26, 0xf0f2f0, 0.7); const r = S(mb, 0xd02a2a, 0.02); mb.box(M(-0.4, 1.06, 0.131), 0.16, 0.05, 0.005, r); mb.box(M(-0.4, 1.06, 0.131), 0.05, 0.16, 0.005, r); const g = S(mb, 0x8ab0d0, 0.3); for (let i = 0; i < 4; i++) mb.cylinder(M(0.2 + i * 0.1, 0.95, 0.1), 0.03, 0.03, 0.14, 8, g); },
  bench_metal: (mb) => { const a = S(mb, 0x2a2c30, 0.45); mb.box(M(0.3, 1.02, 0.05), 0.45, 0.12, 0.16, a); mb.box(M(0.3, 0.97, 0.05), 0.2, 0.05, 0.12, a); hammer(mb, -0.3, 0.15, 0.6); const t = S(mb, 0x6a6e74, 0.45); mb.box(M(-0.5, 0.96, -0.05, -0.3), 0.4, 0.015, 0.03, t); },
  bench_textil: (mb) => { const cs = [0xb03050, 0x3a6ab0, 0xe0d0a0]; cs.forEach((c, i) => { const k = S(mb, c, 0.8); mb.cylinder(M(-0.45 + i * 0.25, 1.03, 0.05, 0, 1, 0, Math.PI / 2), 0.07, 0.07, 0.45, 10, k); }); box(mb, 0.5, 0.95, 0.0, 0.3, 0.18, 0.2, 0x2a2a30, 0.6); },
};
export const GLB_BENCHES = [...Object.keys(BCOL), 'bench_tech'];
export function glbBenchMesh(kind) { const mb = new MeshBuilder();
  if (kind === 'bench_tech') { add(mb, 'lathe', 1000, (x, y, z) => [x, y, z], null, 0.5); return mb.build(); } // torno amarelo
  const bc = hex(BCOL[kind] || 0x8a6a44);
  add(mb, 'table', 1000, (x, y, z) => [x, y, z], (t, c, D) => (D.paint[t] ? [Math.min(1, bc[0] * D.rat[t * 3] / 100), Math.min(1, bc[1] * D.rat[t * 3 + 1] / 100), Math.min(1, bc[2] * D.rat[t * 3 + 2] / 100)] : c), 0.7, true);
  if (PROPS[kind]) PROPS[kind](mb); return mb.build(); }
