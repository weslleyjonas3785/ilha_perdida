// Modelos low-poly das bancadas novas (tecnológica, médica, carpintaria, metalurgia, têxtil) e das peças que se colocam
// no chão: barril, caixas, prateleira, armários, cadeira, mesa, cercas, sacos de areia, barricada, estacas, armadilhas,
// mina, torre de observação, plataforma, ponte, câmera, alarme, computador, torre de comunicação, poste automático e gerador.
import { MeshBuilder, M, hex, shade } from '../engine/mesh.js';

const MET = 0.5, WOOD = 0.63, PAINT = 0.7, GLOW = 0.02;
const WD = 0x9a6c3c, WL = 0xb98450, WDK = 0x6a4a2a, ST = 0x77797e, DK = 0x3a3c40;
function legs(mb, x, z, h, c) { for (const [a, b] of [[-x, -z], [x, -z], [-x, z], [x, z]]) mb.box(M(a, h / 2, b), 0.06, h, 0.06, c); }
function tableBase(mb, top) { mb.setColor(hex(ST), PAINT); legs(mb, 0.86, 0.4, 0.9, hex(ST)); mb.box(M(0, 0.28, -0.4), 1.72, 0.05, 0.05, hex(ST)); mb.box(M(0, 0.28, 0.4), 1.72, 0.05, 0.05, hex(ST));
  mb.setColor(hex(top), WOOD); for (let i = 0; i < 5; i++) mb.roundBox(M(0, 0.9, -0.38 + i * 0.19), 1.92, 0.08, 0.18, i % 2 ? shade(hex(top), 1.12) : hex(top), 0.012, 1); }

export function benchMesh(kind) {
  const mb = new MeshBuilder(); const C = (c, f) => mb.setColor(hex(c), f);
  if (kind === 'bench_tech') { tableBase(mb, 0x4a5a6a); C(0x1c1e22, MET); mb.box(M(-0.35, 1.2, -0.25), 0.62, 0.42, 0.05, hex(0x1c1e22)); C(0x3aa0d8, GLOW); mb.box(M(-0.35, 1.2, -0.22), 0.56, 0.36, 0.01, hex(0x3aa0d8));
    C(DK, MET); mb.box(M(-0.35, 0.97, -0.25), 0.12, 0.1, 0.08, hex(DK)); mb.box(M(-0.3, 0.955, 0.12), 0.45, 0.02, 0.15, hex(0x2a2c30)); C(0x2a8a3a, PAINT); mb.box(M(0.4, 0.955, 0.0), 0.36, 0.015, 0.26, hex(0x2a8a3a));
    C(0xc8a020, MET); for (let i = 0; i < 4; i++) mb.box(M(0.32 + i * 0.05, 0.97, -0.02), 0.03, 0.02, 0.03, hex(0xc8a020)); C(0xb86a2a, MET); mb.cylinder(M(0.72, 0.95, 0.25), 0.09, 0.09, 0.08, 10, hex(0xb86a2a)); C(0xe03030, GLOW); mb.box(M(0.25, 0.98, 0.25), 0.04, 0.03, 0.04, hex(0xe03030)); }
  else if (kind === 'bench_med') { tableBase(mb, 0xd8dcd8); C(0xf0f2f0, PAINT); mb.box(M(-0.45, 1.08, -0.15), 0.5, 0.3, 0.32, hex(0xf0f2f0)); C(0xd02a2a, GLOW); mb.box(M(-0.45, 1.08, 0.015), 0.2, 0.06, 0.01, hex(0xd02a2a)); mb.box(M(-0.45, 1.08, 0.016), 0.06, 0.2, 0.01, hex(0xd02a2a));
    C(0x8ab0d0, GLOW); for (let i = 0; i < 4; i++) mb.cylinder(M(0.25 + i * 0.12, 0.95, -0.2), 0.035, 0.035, 0.16, 8, hex(0x8ab0d0)); C(0xe8e8e8, PAINT); mb.box(M(0.4, 0.955, 0.2), 0.4, 0.02, 0.2, hex(0xe8e8e8)); C(0xb0b4b8, MET); mb.box(M(0.35, 0.97, 0.2, 0.3), 0.16, 0.01, 0.02, hex(0xb0b4b8)); }
  else if (kind === 'bench_carp') { tableBase(mb, 0xb07a44); C(0xc89a62, WOOD); for (let i = 0; i < 3; i++) mb.box(M(-0.3, 0.98 + i * 0.05, -0.2), 1.0, 0.04, 0.2, hex(0xc89a62)); C(0x9a9ea4, MET); mb.box(M(0.45, 0.955, 0.15, 0.4), 0.5, 0.006, 0.14, hex(0x9a9ea4)); C(WDK, WOOD); mb.box(M(0.72, 0.97, 0.15, 0.4), 0.12, 0.05, 0.04, hex(WDK));
    C(0x6a6e74, MET); mb.box(M(-0.85, 0.75, 0), 0.12, 0.2, 0.3, hex(0x6a6e74)); }
  else if (kind === 'bench_metal') { C(0x5a5650, 0.9); mb.box(M(0, 0.4, 0), 1.6, 0.8, 0.8, hex(0x5a5650)); C(0x2a2c30, MET); mb.box(M(0.35, 0.95, 0), 0.5, 0.18, 0.2, hex(0x2a2c30)); mb.box(M(0.35, 0.86, 0), 0.2, 0.08, 0.14, hex(0x2a2c30)); mb.box(M(0.68, 0.98, 0), 0.22, 0.1, 0.12, hex(0x2a2c30));
    C(0xe06020, GLOW); mb.box(M(-0.45, 0.82, 0), 0.5, 0.04, 0.5, hex(0xe06020)); C(0x8a8e94, MET); mb.box(M(-0.2, 0.86, 0.25, 0.3), 0.4, 0.03, 0.04, hex(0x8a8e94)); C(WDK, WOOD); mb.box(M(0.1, 0.9, 0.3, 0.2), 0.3, 0.03, 0.04, hex(WDK)); }
  else if (kind === 'bench_textil') { tableBase(mb, 0x8a6a5a); C(0x2a2a30, PAINT); mb.box(M(-0.35, 1.05, -0.1), 0.5, 0.2, 0.22, hex(0x2a2a30)); mb.box(M(-0.55, 1.2, -0.1), 0.1, 0.3, 0.2, hex(0x2a2a30)); mb.box(M(-0.3, 1.32, -0.1), 0.5, 0.08, 0.18, hex(0x2a2a30));
    C(0xb03050, WOOD); mb.cylinder(M(0.4, 0.94, -0.2, 0, 1, 0, Math.PI / 2), 0.09, 0.09, 0.6, 10, hex(0xb03050)); C(0x3a6ab0, WOOD); mb.box(M(0.35, 0.955, 0.2), 0.5, 0.03, 0.3, hex(0x3a6ab0)); C(0xe0d0a0, WOOD); for (let i = 0; i < 3; i++) mb.cylinder(M(0.75, 0.94, -0.25 + i * 0.12), 0.03, 0.03, 0.07, 8, hex(0xe0d0a0)); }
  else tableBase(mb, WD);
  return mb.build();
}

export function decoMesh(t) {
  const mb = new MeshBuilder(); const C = (c, f) => mb.setColor(hex(c), f); const wood = hex(WD), wl = hex(WL), wdk = hex(WDK), st = hex(ST), dk = hex(DK);
  switch (t) {
    case 'd_barrel': C(WD, WOOD); mb.cylinder(M(0, 0, 0), 0.36, 0.36, 1.0, 12, wood); C(0x3a3c40, MET); for (const y of [0.15, 0.82]) mb.cylinder(M(0, y, 0), 0.375, 0.375, 0.05, 12, dk); C(WDK, WOOD); mb.cylinder(M(0, 1.0, 0), 0.33, 0.33, 0.02, 12, wdk); break;
    case 'd_box': C(WD, WOOD); mb.box(M(0, 0.35, 0), 1.0, 0.7, 0.8, wood); C(WDK, WOOD); for (const y of [0.12, 0.58]) { mb.box(M(0, y, 0.41), 1.02, 0.08, 0.02, wdk); mb.box(M(0, y, -0.41), 1.02, 0.08, 0.02, wdk); } break;
    case 'd_shelf': C(WD, WOOD); for (const x of [-0.78, 0.78]) mb.box(M(x, 0.95, 0), 0.05, 1.9, 0.48, wood); for (let i = 0; i < 4; i++) mb.box(M(0, 0.1 + i * 0.58, 0), 1.6, 0.04, 0.48, i % 2 ? wl : wood);
      C(0x8a7a5a, WOOD); mb.box(M(-0.3, 0.8, 0), 0.4, 0.3, 0.3, hex(0x8a7a5a)); C(0x4a6a8a, PAINT); mb.box(M(0.35, 1.38, 0), 0.3, 0.2, 0.3, hex(0x4a6a8a)); break;
    case 'd_ammobox': C(0x4a5434, PAINT); mb.box(M(0, 0.17, 0), 0.6, 0.34, 0.3, hex(0x4a5434)); C(0x2a2c20, MET); mb.box(M(0, 0.36, 0), 0.2, 0.03, 0.06, hex(0x2a2c20)); C(0xd8c030, PAINT); mb.box(M(0.12, 0.2, 0.152), 0.2, 0.06, 0.005, hex(0xd8c030)); break;
    case 'd_mwardrobe': C(0x6a7078, MET); mb.box(M(0, 1.0, 0), 1.0, 2.0, 0.6, hex(0x6a7078)); C(0x4a4e54, MET); mb.box(M(0, 1.0, 0.301), 0.02, 1.9, 0.01, hex(0x4a4e54)); for (const x of [-0.08, 0.08]) mb.box(M(x, 1.0, 0.31), 0.03, 0.2, 0.03, hex(0x2a2c30));
      for (let i = 0; i < 4; i++) mb.box(M(-0.3, 1.7 - i * 0.05, 0.302), 0.25, 0.012, 0.005, hex(0x3a3e44)); break;
    case 'd_chair': C(WD, WOOD); legs(mb, 0.2, 0.2, 0.45, wood); mb.box(M(0, 0.47, 0), 0.46, 0.05, 0.46, wl); for (const x of [-0.2, 0.2]) mb.box(M(x, 0.72, -0.2), 0.05, 0.5, 0.05, wood); mb.box(M(0, 0.9, -0.2), 0.45, 0.12, 0.04, wl); break;
    case 'd_table': C(WD, WOOD); legs(mb, 0.72, 0.42, 0.75, wood); mb.box(M(0, 0.77, 0), 1.6, 0.06, 1.0, wl); break;
    case 'd_fence': C(WD, WOOD); for (const x of [-1.4, 0, 1.4]) mb.box(M(x, 0.6, 0), 0.1, 1.2, 0.1, wdk); for (const y of [0.35, 0.85]) mb.box(M(0, y, 0), 3.0, 0.1, 0.05, wood); break;
    case 'd_fence2': C(WD, WOOD); for (let i = 0; i < 12; i++) { const x = -1.4 + i * 0.255; mb.box(M(x, 1.0, 0), 0.12, 2.0, 0.12, i % 2 ? wood : wdk); mb.box(M(x, 2.05, 0, 0, 1, 0, 0), 0.05, 0.12, 0.05, wdk); } for (const y of [0.5, 1.5]) mb.box(M(0, y, 0.09), 3.0, 0.12, 0.05, wl); break;
    case 'd_sandbag': C(0xb8a070, 0.95); for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - (r === 2 ? 1 : 0); i++) mb.roundBox(M(-0.9 + i * 0.6 + (r % 2) * 0.3, 0.15 + r * 0.28, 0, 0.0), 0.58, 0.28, 0.75, shade(hex(0xb8a070), 0.9 + ((i + r) % 3) * 0.06), 0.08, 2); break;
    case 'd_barricade': C(WD, WOOD); for (let i = 0; i < 4; i++) mb.box(M(0, 0.2 + i * 0.3, 0, 0, 1, 0, (i % 2 ? 0.08 : -0.08)), 2.8, 0.22, 0.08, i % 2 ? wood : wl); for (const x of [-1.2, 1.2]) mb.box(M(x, 0.4, -0.3, 0, 1, 0.5, 0), 0.12, 1.0, 0.12, wdk); break;
    case 'd_spikes': C(WDK, WOOD); mb.box(M(0, 0.15, 0), 2.6, 0.12, 0.12, wdk); C(WD, WOOD); for (let i = 0; i < 7; i++) { const x = -1.2 + i * 0.4; mb.cylinder(M(x, 0.1, 0, 0, 1, 0, (i % 2 ? 0.6 : -0.6)), 0.06, 0.005, 1.1, 6, wood); } break;
    case 'd_trap': C(0x5a5e64, MET); mb.cylinder(M(0, 0, 0), 0.3, 0.3, 0.04, 12, hex(0x5a5e64)); C(0x8a8e94, MET); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; mb.box(M(Math.cos(a) * 0.26, 0.08, Math.sin(a) * 0.26), 0.03, 0.1, 0.03, hex(0x8a8e94)); } C(0xc0a040, MET); mb.box(M(0, 0.05, 0), 0.12, 0.02, 0.12, hex(0xc0a040)); break;
    case 'd_trap2': C(WDK, WOOD); for (const x of [-0.25, 0.25]) mb.box(M(x, 0.15, 0), 0.04, 0.3, 0.04, wdk); mb.box(M(0, 0.3, 0), 0.55, 0.03, 0.03, wdk); C(0xb8a070, 0.9); mb.cylinder(M(0, 0.02, 0), 0.18, 0.18, 0.01, 12, hex(0xb8a070)); break;
    case 'd_mine': C(0x4a5434, PAINT); mb.cylinder(M(0, -0.04, 0), 0.2, 0.2, 0.1, 12, hex(0x4a5434)); C(0x2a2c20, MET); mb.cylinder(M(0, 0.06, 0), 0.05, 0.05, 0.03, 8, hex(0x2a2c20)); break;
    case 'd_watchtower': { C(WDK, WOOD); for (const [x, z] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) mb.box(M(x, 3.3, z), 0.18, 6.6, 0.18, wdk); C(WD, WOOD); mb.box(M(0, 6.0, 0), 2.7, 0.15, 2.7, wood);
      for (const [x, z, w, d] of [[0, -1.3, 2.7, 0.08], [0, 1.3, 2.7, 0.08], [-1.3, 0, 0.08, 2.7], [1.3, 0, 0.08, 2.7]]) mb.box(M(x, 6.55, z), w, 0.9, d, wl); mb.box(M(0, 7.9, 0, 0, 1, 0, 0), 3.0, 0.1, 3.0, wdk); for (const [x, z] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) mb.box(M(x, 7.25, z), 0.1, 1.3, 0.1, wdk);
      for (let k = 0; k < 20; k++) mb.box(M(0, 0.3 + k * 0.29, 1.42), 0.6, 0.04, 0.05, wl); for (const x of [-0.3, 0.3]) mb.box(M(x, 3.0, 1.42), 0.06, 6.0, 0.06, wdk); break; }
    case 'd_platform': { C(WDK, WOOD); for (const [x, z] of [[-1.35, -1.35], [1.35, -1.35], [-1.35, 1.35], [1.35, 1.35]]) mb.box(M(x, 1.2, z), 0.15, 2.4, 0.15, wdk); C(WD, WOOD); for (let i = 0; i < 7; i++) mb.box(M(-1.29 + i * 0.43, 2.45, 0), 0.41, 0.1, 3.0, i % 2 ? wl : wood);
      for (let k = 0; k < 8; k++) mb.box(M(0, 0.3 + k * 0.29, 1.55), 0.6, 0.04, 0.05, wl); for (const x of [-0.3, 0.3]) mb.box(M(x, 1.25, 1.55), 0.06, 2.5, 0.06, wdk); break; }
    case 'd_bridge': { C(WD, WOOD); for (let i = 0; i < 24; i++) mb.box(M(0, 0.25, -4.8 + i * 0.42), 2.2, 0.08, 0.38, i % 2 ? wl : wood); C(WDK, WOOD); for (const x of [-1.0, 1.0]) { mb.box(M(x, 0.15, 0), 0.15, 0.15, 10, wdk); mb.box(M(x, 1.1, 0), 0.08, 0.08, 10, wdk); for (let k = 0; k < 6; k++) mb.box(M(x, 0.7, -4.8 + k * 1.92), 0.08, 0.9, 0.08, wdk); } break; }
    case 'd_camera': C(0x8a8e94, MET); mb.cylinder(M(0, 0, 0), 0.05, 0.05, 2.3, 8, hex(0x8a8e94)); C(0xe8e8e8, PAINT); mb.box(M(0, 2.35, 0.12), 0.16, 0.14, 0.34, hex(0xe8e8e8)); C(0x1a1a1e, MET); mb.cylinder(M(0, 2.35, 0.3, 0, 1, Math.PI / 2, 0), 0.05, 0.05, 0.04, 10, hex(0x1a1a1e)); C(0xe03030, GLOW); mb.box(M(0.05, 2.43, 0.28), 0.02, 0.02, 0.02, hex(0xe03030)); break;
    case 'd_alarm': C(0x8a8e94, MET); mb.cylinder(M(0, 0, 0), 0.05, 0.05, 2.0, 8, hex(0x8a8e94)); C(0xd02a2a, GLOW); mb.cylinder(M(0, 2.0, 0), 0.12, 0.1, 0.18, 12, hex(0xd02a2a)); C(0x3a3c40, MET); mb.box(M(0, 1.6, 0.08), 0.2, 0.2, 0.08, hex(0x3a3c40)); break;
    case 'd_computer': C(WD, WOOD); legs(mb, 0.55, 0.35, 0.72, wood); mb.box(M(0, 0.74, 0), 1.2, 0.05, 0.8, wl); C(0x1c1e22, MET); mb.box(M(0, 1.05, -0.2), 0.6, 0.38, 0.05, hex(0x1c1e22)); C(0x3aa0d8, GLOW); mb.box(M(0, 1.05, -0.17), 0.54, 0.32, 0.01, hex(0x3aa0d8));
      C(0x2a2c30, MET); mb.box(M(0, 0.8, 0.12), 0.45, 0.02, 0.15, hex(0x2a2c30)); mb.box(M(0.45, 0.95, -0.15), 0.18, 0.4, 0.4, hex(0x2a2c30)); break;
    case 'd_commtower': C(0xb8bcc0, MET); for (const [x, z] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) mb.box(M(x * (1 - 0.0), 6, z), 0.06, 12, 0.06, hex(0xb8bcc0)); for (let k = 0; k < 12; k++) { mb.box(M(0, 0.5 + k, 0.4), 0.8, 0.04, 0.04, hex(0xb8bcc0)); mb.box(M(0, 0.5 + k, -0.4), 0.8, 0.04, 0.04, hex(0xb8bcc0)); }
      C(0xd03030, PAINT); mb.box(M(0, 12.2, 0), 0.1, 0.5, 0.1, hex(0xd03030)); C(0xff3030, GLOW); mb.sphere(M(0, 12.5, 0), 0.12, 8, 6, hex(0xff3030)); C(0x8a8e94, MET); mb.box(M(0.3, 10, 0), 0.5, 0.8, 0.04, hex(0x8a8e94)); break;
    case 'synth': C(0xd8dce0, PAINT); mb.box(M(0, 0.45, 0), 1.0, 0.9, 0.7, hex(0xd8dce0)); C(0x2a2c30, MET); mb.box(M(0, 0.95, 0), 1.02, 0.1, 0.72, hex(0x2a2c30)); C(0x1a3a5a, PAINT); mb.box(M(-0.2, 0.6, 0.355), 0.4, 0.25, 0.01, hex(0x1a3a5a)); C(0x3ac85a, PAINT); mb.box(M(0.3, 0.65, 0.355), 0.06, 0.06, 0.01, hex(0x3ac85a)); C(0x9ab8c8, PAINT); for (const x of [-0.3, 0, 0.3]) mb.cylinder(M(x, 1.0, 0), 0.08, 0.08, 0.22, 10, hex(0x9ab8c8)); break;
    case 'pump': C(0x2a2c30, MET); mb.box(M(0, 0.05, 0), 1.24, 0.1, 0.62, hex(0x2a2c30)); C(0x2a6ab0, PAINT); mb.cylinder(M(0.15, 0.1, 0), 0.22, 0.22, 0.5, 12, hex(0x2a6ab0)); C(0x6a6e74, MET); mb.box(M(0.45, 0.62, 0), 0.34, 0.12, 0.12, hex(0x6a6e74)); mb.box(M(-0.08, 0.32, 0), 0.24, 0.1, 0.1, hex(0x6a6e74)); mb.box(M(0.6, 0.62, 0), 0.05, 0.17, 0.17, hex(0x55585c)); mb.box(M(-0.6, 0.32, 0), 0.05, 0.17, 0.17, hex(0x55585c)); mb.box(M(-0.4, 0.2, 0), 0.06, 0.24, 0.06, hex(0x6a6e74)); break;
    case 'wtank': C(0x3a6a8a, PAINT); mb.cylinder(M(0, 0.1, 0), 0.9, 0.9, 1.85, 16, hex(0x3a6a8a)); C(0x2a2c30, MET); mb.cylinder(M(0, 0, 0), 0.92, 0.92, 0.1, 16, hex(0x2a2c30)); for (const y of [0.6, 1.3]) mb.cylinder(M(0, y, 0), 0.915, 0.915, 0.05, 16, hex(0x2a2c30)); C(0x2a4a6a, PAINT); mb.cylinder(M(0, 1.95, 0), 0.9, 0.2, 0.05, 16, hex(0x2a4a6a)); C(0x55585c, MET); mb.cylinder(M(0, 1.95, 0), 0.16, 0.16, 0.12, 10, hex(0x55585c)); C(0xd8dde2, PAINT); mb.box(M(0, 1.02, 0.9), 0.16, 1.84, 0.01, hex(0xd8dde2)); C(0x8a8e94, MET); mb.box(M(0.32, 0.3, 0.97), 0.07, 0.07, 0.18, hex(0x8a8e94)); mb.box(M(0.32, 0.24, 1.05), 0.05, 0.12, 0.05, hex(0x8a8e94)); C(0xc02020, PAINT); mb.box(M(0.32, 0.38, 1.0), 0.14, 0.025, 0.025, hex(0xc02020)); break; // torneira embaixo
    case 'eswitch': C(0x6a6e74, MET); mb.cylinder(M(0, 0, 0), 0.05, 0.05, 1.3, 8, hex(0x6a6e74)); C(0xd8d4c8, PAINT); mb.box(M(0, 1.15, 0.06), 0.2, 0.28, 0.08, hex(0xd8d4c8)); C(0x2a2c30, PAINT); mb.box(M(0, 1.15, 0.11), 0.06, 0.12, 0.04, hex(0x2a2c30)); break;
    case 'elamp_auto': C(0x6a6e74, MET); mb.cylinder(M(0, 0, 0), 0.06, 0.05, 2.4, 8, hex(0x6a6e74)); mb.box(M(0, 2.42, 0.15), 0.1, 0.06, 0.4, hex(0x6a6e74)); C(0x2a8a3a, GLOW); mb.box(M(0, 1.4, 0.06), 0.08, 0.08, 0.04, hex(0x2a8a3a)); break;
    case 'generator': C(0xd0a020, PAINT); mb.roundBox(M(0, 0.4, 0), 1.0, 0.55, 0.6, hex(0xd0a020), 0.05, 2); C(0x2a2c30, MET); for (const x of [-0.5, 0.5]) mb.box(M(x, 0.4, 0), 0.05, 0.8, 0.65, hex(0x2a2c30)); mb.box(M(0, 0.8, 0), 1.05, 0.05, 0.05, hex(0x2a2c30));
      C(0x8a8e94, MET); mb.cylinder(M(0.2, 0.7, 0, 0, 1, 0, 0), 0.08, 0.08, 0.12, 10, hex(0x8a8e94)); C(0x3a3c40, MET); mb.box(M(-0.25, 0.4, 0.31), 0.3, 0.2, 0.02, hex(0x3a3c40)); break;
    default: C(WD, WOOD); mb.box(M(0, 0.3, 0), 0.6, 0.6, 0.6, wood);
  }
  return mb.build();
}
export const decoLampBulb = () => { const mb = new MeshBuilder(); mb.setColor(hex(0xfff2c0), 0.0); mb.box(M(0, 2.38, 0.3), 0.14, 0.04, 0.14, hex(0xfff2c0)); return mb.build(); };
