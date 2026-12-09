// Modelos low-poly da mineração: veios de minério (ferro, ouro, cobre, prata, chumbo), a máquina de mineração
// (torre treliçada amarela com 4 patas, coluna com motor e broca em espiral) e a broca das patas da formiga.
import { MeshBuilder, M, hex, shade } from '../engine/mesh.js';

const MET = 0.5, PAINT = 0.7, ROCK = 0.95, GLOW = 0.02;
const YEL = 0xd8a62a, YELD = 0xa87a1a, STEEL = 0x6c727a, STEELD = 0x3e4248, ORANGE = 0xe0782a, BIT = 0x7c858e;

// matriz de um cilindro que vai do ponto a até o ponto b (eixo Y do cilindro = a→b)
export function beamMat(a, b) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]) || 1, y = [d[0] / L, d[1] / L, d[2] / L];
  const up = Math.abs(y[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0];
  let x = [up[1] * y[2] - up[2] * y[1], up[2] * y[0] - up[0] * y[2], up[0] * y[1] - up[1] * y[0]]; const xl = Math.hypot(...x); x = x.map((v) => v / xl);
  const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  const m = new Float32Array(16); m[0] = x[0]; m[1] = x[1]; m[2] = x[2]; m[4] = y[0]; m[5] = y[1]; m[6] = y[2]; m[8] = z[0]; m[9] = z[1]; m[10] = z[2]; m[12] = a[0]; m[13] = a[1]; m[14] = a[2]; m[15] = 1; return { m, L };
}
function beam(mb, a, b, r, c, seg = 6) { const { m, L } = beamMat(a, b); mb.cylinder(m, r, r, L, seg, c); }
function bar(mb, a, b, w, c) { const { m, L } = beamMat(a, b); const mm = new Float32Array(m); mm[12] += m[4] * L / 2; mm[13] += m[5] * L / 2; mm[14] += m[6] * L / 2; mb.box(mm, w, L, w, c); }

// ---------------- veios ----------------
export const VEIN_LOOK = {
  iron: { rock: 0x6a3424, rock2: 0x7e4630, crys: 0x8c9096, crysF: MET },
  gold: { rock: 0x4a4436, rock2: 0x5c5440, crys: 0xf0c020, crysF: GLOW },
  copper: { rock: 0x8a5038, rock2: 0x4e7a68, crys: 0xc8734a, crysF: MET },
  silver: { rock: 0x5a5650, rock2: 0x6c6862, crys: 0xd8dce2, crysF: GLOW },
  lead: { rock: 0x3c3e44, rock2: 0x4a4c52, crys: 0x6a707c, crysF: MET },
};
export function veinMesh(type) {
  const L = VEIN_LOOK[type] || VEIN_LOOK.iron, mb = new MeshBuilder(); let s = 7 + type.length * 13; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  // placa de rocha rachada (pedaços facetados achatados) com ~4,5 m
  mb.setColor(hex(L.rock), ROCK);
  for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 2.0, x = Math.cos(a) * d * 1.15, z = Math.sin(a) * d * 0.8, sz = 0.45 + r() * 0.5;
    const c = i % 5 === 0 ? hex(L.rock2) : shade(hex(L.rock), 0.8 + r() * 0.3); mb.sphere(M(x, 0.02, z, r() * 3, [sz * 1.3, 0.28 + r() * 0.18, sz]), 1, 6, 3, c, 1); }
  // cristais / pepitas facetadas no meio
  mb.setColor(hex(L.crys), L.crysF);
  for (let i = 0; i < 14; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 1.25, x = Math.cos(a) * d * 1.1, z = Math.sin(a) * d * 0.75, sz = (i < 3 ? 0.3 : 0.13) + r() * 0.12;
    mb.sphere(M(x, 0.18 + sz * 0.4, z, r() * 3, sz), 1, 5, 3, shade(hex(L.crys), 0.85 + r() * 0.35), 1); }
  return mb.build();
}

// ---------------- máquina de mineração ----------------
// parte fixa: 4 patas abertas com sapatas, base, torre treliçada com polias, pistões hidráulicos e cabos
export function rigBaseMesh() {
  const mb = new MeshBuilder(); const C = (c, f) => mb.setColor(hex(c), f); const y = hex(YEL), yd = hex(YELD), st = hex(STEEL), sd = hex(STEELD), or = hex(ORANGE);
  // patas (coxa amarela + pistão + sapata)
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const hip = [sx * 0.55, 0.95, sz * 0.5], knee = [sx * 1.15, 0.75, sz * 1.05], foot = [sx * 1.35, 0.08, sz * 1.25];
    C(YEL, PAINT); bar(mb, hip, knee, 0.2, y); bar(mb, knee, foot, 0.16, y); C(STEELD, MET); mb.sphere(M(...knee), 0.12, 6, 4, sd);
    C(STEEL, MET); beam(mb, [sx * 0.5, 1.15, sz * 0.45], [knee[0] * 0.92, knee[1] + 0.12, knee[2] * 0.92], 0.04, st); C(ORANGE, PAINT); beam(mb, [sx * 0.52, 1.13, sz * 0.47], [sx * 0.8, 1.0, sz * 0.73], 0.055, or);
    C(STEELD, MET); mb.box(M(foot[0], 0.04, foot[2]), 0.5, 0.08, 0.5, sd); mb.box(M(foot[0], 0.12, foot[2]), 0.22, 0.12, 0.22, sd); }
  // base (anel em volta do furo da broca) e casa de máquinas
  C(YEL, PAINT); mb.box(M(0, 0.95, 0.42), 1.3, 0.3, 0.2, y); mb.box(M(0, 0.95, -0.42), 1.3, 0.3, 0.2, y); mb.box(M(0.55, 0.95, 0), 0.2, 0.3, 0.64, y); mb.box(M(-0.55, 0.95, 0), 0.2, 0.3, 0.64, y);
  C(STEELD, MET); mb.box(M(0, 0.78, 0), 1.2, 0.06, 1.2, sd);
  C(YELD, PAINT); mb.roundBox(M(0.15, 1.35, -1.15), 1.1, 0.7, 0.6, yd, 0.06, 1); C(STEELD, MET); for (let i = 0; i < 5; i++) mb.box(M(0.45, 1.25 + i * 0.09, -0.84), 0.3, 0.03, 0.02, sd);
  // torre treliçada (atrás do furo)
  const tz = -0.62, tx = 0.32, top = 6.7;
  C(STEELD, MET); for (const sx of [-1, 1]) for (const sz of [-1, 1]) mb.box(M(sx * tx, 0.85 + (top - 0.85) / 2, tz + sz * 0.22), 0.07, top - 0.85, 0.07, sd);
  C(YEL, PAINT); for (let k = 0; k < 10; k++) { const y0 = 1.1 + k * 0.56, y1 = y0 + 0.56; for (const sz of [-1, 1]) { bar(mb, [-tx, y0, tz + sz * 0.22], [tx, y1, tz + sz * 0.22], 0.05, y); mb.box(M(0, y0, tz + sz * 0.22), tx * 2, 0.05, 0.05, y); }
    for (const sx of [-1, 1]) bar(mb, [sx * tx, y0, tz - 0.22], [sx * tx, y1, tz + 0.22], 0.045, y); }
  // trilhos da coluna (na frente da torre) e cabeça com polias
  C(STEEL, MET); for (const sx of [-0.12, 0.12]) mb.box(M(sx, 3.8, tz + 0.3), 0.05, 5.8, 0.05, st);
  C(YEL, PAINT); mb.box(M(0, top + 0.05, tz + 0.05), 0.95, 0.22, 0.7, y); C(STEELD, MET); for (const sx of [-0.25, 0.25]) mb.cylinder(M(sx, top + 0.18, tz + 0.05, 0, 1, Math.PI / 2), 0.16, 0.16, 0.08, 10, sd);
  C(0x202224, MET); for (const sx of [-0.2, 0.2]) mb.box(M(sx, top / 2 + 0.4, tz + 0.36), 0.015, top - 0.9, 0.015, hex(0x202224));
  // pistões hidráulicos que seguram a torre
  for (const sx of [-1, 1]) { C(YEL, PAINT); beam(mb, [sx * 0.62, 1.05, -1.25], [sx * 0.36, 2.7, tz - 0.2], 0.07, y); C(STEEL, MET); beam(mb, [sx * 0.42, 2.45, tz - 0.25], [sx * 0.3, 3.6, tz - 0.22], 0.04, st); C(ORANGE, PAINT); mb.sphere(M(sx * 0.42, 2.45, tz - 0.25), 0.08, 6, 4, or); }
  // mangueiras pretas da casa de máquinas até a torre
  C(0x18191b, 0.4); beam(mb, [-0.2, 1.6, -0.95], [-0.25, 2.6, tz + 0.15], 0.03, hex(0x18191b)); beam(mb, [-0.25, 2.6, tz + 0.15], [-0.3, 3.4, tz + 0.3], 0.03, hex(0x18191b));
  // luz de trabalho
  C(0xffd070, GLOW); mb.box(M(0.3, 1.75, -0.84), 0.12, 0.08, 0.03, hex(0xffd070));
  return mb.build();
}
// parte que sobe e desce: carro amarelo nos trilhos + motor no topo da coluna + coluna cinza (a broca gira à parte)
export function rigHeadMesh() {
  const mb = new MeshBuilder(); const C = (c, f) => mb.setColor(hex(c), f); const y = hex(YEL), st = hex(STEEL), sd = hex(STEELD), or = hex(ORANGE);
  C(YEL, PAINT); mb.roundBox(M(0, 2.3, -0.2), 0.6, 0.55, 0.45, y, 0.05, 1); mb.roundBox(M(0, 3.7, -0.2), 0.55, 0.45, 0.42, y, 0.05, 1);
  C(ORANGE, PAINT); mb.cylinder(M(0, 2.0, 0), 0.2, 0.2, 0.12, 10, or); mb.cylinder(M(0, 3.45, 0), 0.19, 0.19, 0.1, 10, or);
  C(STEEL, MET); mb.cylinder(M(0, 0.55, 0), 0.11, 0.11, 4.3, 10, st);
  C(YEL, PAINT); mb.cylinder(M(0, 4.45, 0), 0.24, 0.24, 0.45, 8, y);
  C(STEELD, MET); mb.cylinder(M(0, 4.9, 0), 0.2, 0.2, 0.5, 12, sd); for (let i = 0; i < 6; i++) mb.cylinder(M(0, 4.95 + i * 0.07, 0), 0.215, 0.215, 0.025, 12, sd);
  mb.box(M(-0.24, 5.05, 0), 0.12, 0.28, 0.2, sd); C(0x18191b, 0.4); beam(mb, [-0.18, 4.7, -0.1], [-0.22, 3.9, -0.35], 0.025, hex(0x18191b));
  return mb.build();
}
// broca em espiral (gira em volta do eixo Y; ponta em y = 0, sobe até ~1,1)
export function rigBitMesh() {
  const mb = new MeshBuilder(); const C = (c, f) => mb.setColor(hex(c), f); const b = hex(BIT), bd = shade(hex(BIT), 0.7), sd = hex(STEELD);
  C(STEELD, MET); mb.cylinder(M(0, 0.95, 0), 0.34, 0.36, 0.2, 8, sd); mb.cylinder(M(0, 1.15, 0), 0.12, 0.12, 0.35, 8, sd);
  C(BIT, MET); mb.cylinder(M(0, 0, 0), 0.02, 0.32, 0.95, 8, b);
  for (let i = 0; i < 22; i++) { const t = i / 22, a = t * 6.283 * 3.2, r = 0.06 + t * 0.3, yy = 0.06 + t * 0.85; mb.box(M(Math.cos(a) * r, yy, Math.sin(a) * r, -a, 1, 0, 0.5), 0.16 + t * 0.06, 0.035, 0.12, i % 2 ? b : bd); }
  return mb.build();
}
// broca da pata da formiga: cone escalonado (como a peça da imagem) apontando para +Y, base em y = 0
export function antDrillMesh() {
  const mb = new MeshBuilder(); const C = (c, f) => mb.setColor(hex(c), f); const b = hex(BIT), bd = shade(hex(BIT), 0.72), sd = hex(STEELD);
  C(STEELD, MET); mb.cylinder(M(0, -0.05, 0), 0.045, 0.045, 0.07, 6, sd); mb.cylinder(M(0, 0.02, 0), 0.095, 0.1, 0.05, 8, sd);
  C(BIT, MET); const steps = [[0.088, 0.075, 0.07], [0.074, 0.058, 0.07], [0.056, 0.04, 0.07], [0.038, 0.018, 0.07], [0.016, 0.002, 0.05]]; let yy = 0.07;
  steps.forEach(([r0, r1, h], i) => { mb.cylinder(M(0, yy, 0), r0, r1, h, 8, i % 2 ? bd : b); yy += h; });
  for (let i = 0; i < 8; i++) { const t = i / 8, a = t * 6.283 * 1.5, r = 0.08 - t * 0.06; mb.box(M(Math.cos(a) * r, 0.09 + t * 0.24, Math.sin(a) * r, -a, 1, 0, 0.4), 0.03, 0.012, 0.025, bd); }
  return mb.build();
}
