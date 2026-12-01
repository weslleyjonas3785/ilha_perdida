// Malhas e colisores de construções grandes: estação de trem, rodoviária, ônibus destruído, guindaste do porto,
// píer, navio cargueiro e contêiner que pode ser cortado com maçarico. Coordenadas locais: +z ao longo do comprimento.
import { MeshBuilder, M, hex, shade } from '../engine/mesh.js';
import { rng } from '../engine/math.js';

const STONE = 0.93, MET = 0.5, WOOD = 0.63, GLASS = 0.1;
const B = (mb, x, y, z, sx, sy, sz, c, f = STONE) => { mb.setColor(c, f); mb.box(M(x, y + sy / 2, z), sx, sy, sz, c); };
// colisor em coordenadas locais → mundo (p.rot = giro do objeto)
export function localBox(p, lx, lz, hx, hz, y0, y1, extra = {}) { const c = Math.cos(p.rot), s = Math.sin(p.rot); return { type: 'box', x: p.x + lx * c + lz * s, z: p.z - lx * s + lz * c, hx, hz, rot: p.rot, y0: p.y + y0, y1: p.y + y1, ...extra }; }

// ---------- estação de trem: plataforma de 80 m (lado +x fica longe dos trilhos), cobertura, bancos, placa ----------
export function stationMesh() { const mb = new MeshBuilder(); const conc = hex(0xb8b4aa), edge = hex(0xe8d040), roof = hex(0x7a2e26), post = hex(0x3a3c40), wall = hex(0xd8d0c0), bench = hex(0x6a4a2c);
  B(mb, 0, 0, 0, 4.4, 0.6, 80, conc); B(mb, -2.05, 0.6, 0, 0.3, 0.02, 80, edge, 0.9);
  for (const z of [-41.5, 41.5]) for (let k = 0; k < 3; k++) B(mb, 0, k * 0.2, z + Math.sign(z) * k * 0.4, 4.4, 0.2, 0.4, shade(conc, 0.95)); // degraus nas pontas
  for (let k = 0; k < 6; k++) { const z = -15 + k * 6; B(mb, 1.2, 0.6, z, 0.18, 3.2, 0.18, post, MET); } B(mb, 0.4, 3.8, 0, 4.6, 0.18, 34, roof, 0.8); B(mb, 2.05, 0.6, 0, 0.2, 2.4, 30, wall);
  for (let k = 0; k < 4; k++) { const z = -11 + k * 7.3; B(mb, 1.55, 0.6, z, 0.5, 0.45, 2.4, bench, WOOD); B(mb, 1.85, 1.05, z, 0.1, 0.45, 2.4, bench, WOOD); }
  B(mb, 0, 3.98, 0, 0.12, 0.8, 4.4, hex(0x1d3f7a), 0.8); B(mb, 0.07, 4.1, 0, 0.02, 0.5, 4.0, hex(0xf2f2f2), 0.8); // placa
  B(mb, 1.6, 0.6, 18, 1.4, 2.6, 3.0, wall); B(mb, 0.89, 1.6, 18, 0.04, 1.0, 1.6, hex(0x8fb4c8), GLASS); // bilheteria
  return mb.build(); }
export function stationCols(p) { return [localBox(p, 0, 0, 2.2, 40, -0.5, 0.6), localBox(p, 2.05, 0, 0.1, 15, 0.6, 3.0), localBox(p, 1.6, 18, 0.7, 1.5, 0.6, 3.2), localBox(p, 0.4, 0, 2.3, 17, 3.75, 4.0, { roof: true })]; }

// ---------- rodoviária: terminal com plataformas cobertas ----------
export function busStationMesh() { const mb = new MeshBuilder(); const conc = hex(0xaaa69c), wall = hex(0xcfc6b0), roof = hex(0x5a5e66), post = hex(0x3a3c40), gl = hex(0x8fb4c8), stripe = hex(0xe8d040), bench = hex(0x6a4a2c);
  B(mb, 0, 0, 0, 34, 0.15, 30, conc); // pátio
  B(mb, -14, 0.15, 0, 6, 4.5, 28, wall); for (let k = 0; k < 6; k++) B(mb, -10.97, 1.2, -11 + k * 4.4, 0.06, 2.0, 3.0, gl, GLASS); B(mb, -14, 4.65, 0, 6.4, 0.3, 28.4, roof, 0.8); // terminal (porta no meio)
  for (const z of [-10, 0, 10]) { B(mb, 0, 0.15, z, 22, 0.3, 2.6, shade(conc, 1.05)); B(mb, 0, 0.45, z - 1.3, 22, 0.02, 0.15, stripe, 0.9); for (let k = 0; k < 4; k++) B(mb, -8 + k * 5.3, 0.45, z, 0.2, 3.4, 0.2, post, MET); B(mb, 0, 3.85, z, 23, 0.2, 3.6, roof, 0.8);
    for (let k = 0; k < 3; k++) { B(mb, -6 + k * 6, 0.45, z + 0.5, 2.2, 0.45, 0.5, bench, WOOD); } }
  B(mb, 9, 0.15, -15.5, 0.2, 5.5, 0.2, post, MET); B(mb, 9, 5.2, -15.5, 4.5, 1.2, 0.2, hex(0x1d5a8a), 0.8); B(mb, 9, 5.45, -15.39, 3.9, 0.6, 0.02, hex(0xf2f2f2), 0.8); // placa RODOVIÁRIA
  return mb.build(); }
export function busStationCols(p) { const out = [localBox(p, -14, 0, 3, 14, -0.5, 4.8)]; for (const z of [-10, 0, 10]) { out.push(localBox(p, 0, z, 11, 1.3, -0.5, 0.45)); out.push(localBox(p, 0, z, 11.5, 1.8, 3.75, 4.05, { roof: true })); } return out; }

// ---------- ônibus destruído (sem vidros, enferrujado, às vezes tombado) ----------
export function busMesh(seed) { const mb = new MeshBuilder(); const r = rng(seed); const base = [hex(0xc8a020), hex(0x2a5a9a), hex(0xd0d0c8), hex(0x8a2a22)][Math.floor(r() * 4)]; const rust = hex(0x6a3a22), dk = hex(0x1e1f22), seat = hex(0x5a3a3a);
  const c = shade(base, 0.7 + r() * 0.2); B(mb, 0, 0.5, 0, 2.5, 0.5, 11.5, dk, 0.6); B(mb, 0, 1.0, 0, 2.5, 1.0, 11.5, c, 0.8);
  for (const sx of [-1, 1]) { for (let k = 0; k < 8; k++) { const z = -4.8 + k * 1.35; B(mb, sx * 1.22, 2.0, z, 0.06, 1.0, 0.18, c, 0.8); } } // colunas sem vidro
  B(mb, 0, 3.0, 0, 2.5, 0.3, 11.5, c, 0.8); B(mb, 0, 3.0, 0, 1.6, 0.32, 6, rust, 0.9); for (let k = 0; k < 5; k++) B(mb, (r() - 0.5) * 2, 1.0 + r() * 1.6, (r() - 0.5) * 10, 0.4 + r() * 0.6, 0.3 + r() * 0.5, 0.05, rust, 0.9);
  B(mb, 0, 1.0, 5.76, 2.5, 1.0, 0.06, dk, 0.6); for (let k = 0; k < 7; k++) { const z = -4.5 + k * 1.4; for (const sx of [-0.7, 0.7]) B(mb, sx, 1.0, z, 0.9, 0.45, 0.5, seat, 0.9); }
  for (const z of [-3.8, 3.8]) for (const sx of [-1.15, 1.15]) { mb.setColor(dk, 0.6); mb.cylinder(M(sx, 0.48, z, 0, 1, 0, Math.PI / 2), 0.48, 0.48, 0.32, 10, dk); }
  return mb.build(); }

// ---------- guindaste de pórtico do porto ----------
export function craneMesh() { const mb = new MeshBuilder(); const y = hex(0xd8a81a), dk = hex(0x3a3c40), st = hex(0x7a7e84);
  for (const sx of [-7, 7]) for (const sz of [-5, 5]) B(mb, sx, 0, sz, 0.9, 26, 0.9, y, MET);
  for (const sx of [-7, 7]) { B(mb, sx, 25, 0, 1.2, 1.4, 11, y, MET); B(mb, sx, 8, 0, 0.5, 0.5, 10, y, MET); }
  B(mb, 0, 26.4, 0, 3.0, 1.8, 11, y, MET); B(mb, 18, 27, 0, 52, 1.6, 2.2, y, MET); B(mb, -12, 27, 0, 10, 2.2, 3.5, dk, MET); // lança sobre a água e contrapeso
  B(mb, 4, 22.6, 0, 3.4, 2.4, 3.0, hex(0xd8d4c8), 0.8); B(mb, 12, 20, 0, 0.12, 7, 0.12, st, MET); B(mb, 12, 18.2, 0, 3.4, 1.2, 2.6, dk, MET); // cabine e cabo com o spreader
  return mb.build(); }
export function craneCols(p) { const out = []; for (const sx of [-7, 7]) for (const sz of [-5, 5]) out.push(localBox(p, sx, sz, 0.45, 0.45, -0.5, 26, { noClimb: true })); return out; }

// ---------- píer de concreto sobre estacas ----------
export function pierMesh(len, w) { const mb = new MeshBuilder(); const conc = hex(0xa8a49a), pile = hex(0x6a665e), bol = hex(0x2a2c30);
  B(mb, 0, -0.8, len / 2, w, 0.8, len, conc); for (let z = 3; z < len; z += 8) for (const sx of [-w / 2 + 1, w / 2 - 1]) B(mb, sx, -9, z, 0.9, 8.2, 0.9, pile);
  for (let z = 4; z < len; z += 10) B(mb, w / 2 - 0.6, 0, z, 0.5, 0.5, 0.5, bol, MET); return mb.build(); }
export function pierCols(p) { return [localBox(p, 0, p.len / 2, p.w / 2, p.len / 2, -6, 0)]; }

// ---------- navio cargueiro: casco, convés com contêineres, escada até o convés ----------
export const SHIP = { L: 120, W: 22, deck: 10 };
export function shipMesh(seed) { const mb = new MeshBuilder(); const r = rng(seed); const hull = [hex(0x8a2a22), hex(0x1d3f6a), hex(0x2a4a2a)][Math.floor(r() * 3)], dark = hex(0x2a2c30), deck = hex(0x6a6e64), white = hex(0xe0dcd0), rust = hex(0x6a3a22);
  const { L, W, deck: D } = SHIP;
  B(mb, 0, -8, 0, W, D + 8 - 2.4, L - 16, hull, 0.75); B(mb, 0, -8, 0, W - 0.4, 3, L - 16.2, dark, 0.7); // casco (faixa escura na linha d'água)
  for (let k = 0; k < 8; k++) { const t = k / 8, w2 = W * (1 - t * t * 0.85), dz = 8 * (k + 0.5) / 8; B(mb, 0, -8 + k * 0.4, L / 2 - 8 + dz, w2, D + 8 - 2.4 - k * 0.4, 1.05, hull, 0.75); B(mb, 0, -8, -L / 2 + 8 - dz, w2 * 0.9 + 2, D + 8 - 2.4, 1.05, hull, 0.75); } // proa afinando e popa
  B(mb, 0, D - 2.4, 0, W - 0.6, 0.4, L - 8, deck, 0.9); mb.setColor(hex(0xe8d040), 0.9); for (let k = 0; k < 10; k++) mb.box(M(0, D - 1.99, -L / 2 + 14 + k * 9.5), W - 4, 0.01, 0.25, hex(0xe8d040));
  for (const sx of [-1, 1]) B(mb, sx * (W / 2 - 0.1), D - 2.0, 0, 0.2, 1.1, L - 16, hull, 0.75); // amurada
  for (let k = 0; k < 6; k++) B(mb, (r() - 0.5) * W * 0.8, -2 + r() * 8, (r() - 0.5) * L * 0.7, 0.05, 1 + r() * 2, 2 + r() * 5, rust, 0.9); // ferrugem
  B(mb, 0, D - 2.0, L / 2 - 4, 1.2, 1.4, 1.2, dark, MET); B(mb, 0, D + 6, -L / 2 + 14, 1.4, 12, 1.4, white, MET); // mastro e chaminé
  return mb.build(); }
// casco sólido até o convés (andável por cima); a escada fica no píer e o castelo de popa é um prédio de verdade
export function shipCols(p) { const { L, W, deck: D } = SHIP; const top = D - 2.0; return [localBox(p, 0, 0, W / 2, L / 2 - 8, -12, top), localBox(p, 0, L / 2 - 4, W / 2 - 3, 4, -12, top), localBox(p, 0, -L / 2 + 6, W / 2 - 1, 5, -12, top),
  ...[-1, 1].map((sx) => localBox(p, sx * (W / 2 - 0.1), 0, 0.1, L / 2 - 8, top, top + 1.1, { noClimb: true }))]; }
// escada de embarque: sobe do píer (altura 0) até o convés (rise) ao longo de +z
export function gangwayMesh(rise) { const mb = new MeshBuilder(); const st = hex(0x7a7e84), rail = hex(0xd8a81a); const n = Math.ceil(rise / 0.25); const run = 0.55;
  for (let k = 0; k < n; k++) B(mb, 0, k * rise / n, k * run, 2.2, rise / n, run + 0.02, st, MET); for (const sx of [-1.15, 1.15]) for (let k = 0; k <= n; k += 4) B(mb, sx, k * rise / n, k * run, 0.08, 1.0, 0.08, rail, MET);
  B(mb, 1.15, rise - 0.2, n * run + 1.2, 4.5, 0.2, 2.4, st, MET); return mb.build(); }
export function gangwayCols(p) { const out = []; const n = Math.ceil(p.rise / 0.25), run = 0.55; for (let k = 0; k < n; k++) out.push(localBox(p, 0, k * run, 1.1, run / 2 + 0.01, -0.5, (k + 1) * p.rise / n)); out.push(localBox(p, 1.15, n * run + 1.2, 2.25, 1.2, p.rise - 0.4, p.rise)); return out; }

// ---------- contêiner que abre com maçarico (porta separada, desenhada à parte) ----------
// corpo sem a porta da frente (+z): por dentro é oco e dá para entrar depois de aberto
export function cargoBodyMesh(col) { const mb = new MeshBuilder(); const c = col, d = shade(col, 0.75); const L = 6.0, W = 2.44, H = 2.6;
  B(mb, 0, 0, 0, W, 0.12, L, d, MET); B(mb, 0, H - 0.12, 0, W, 0.12, L, c, MET); for (const sx of [-1, 1]) { B(mb, sx * (W / 2 - 0.05), 0, 0, 0.1, H, L, c, MET); for (let k = 0; k < 14; k++) B(mb, sx * (W / 2 + 0.005), 0.1, -L / 2 + 0.2 + k * 0.42, 0.04, H - 0.2, 0.12, d, MET); }
  B(mb, 0, 0, -L / 2 + 0.05, W, H, 0.1, c, MET); for (const sx of [-1, 1]) B(mb, sx * (W / 2 - 0.08), 0, L / 2 - 0.08, 0.16, H, 0.16, d, MET); B(mb, 0, H - 0.2, L / 2 - 0.08, W, 0.2, 0.16, d, MET);
  return mb.build(); }
// folha da porta (dobradiça na borda x = -W/2); cut = 0..1 mostra a linha de corte vermelha em volta da trava
export function cargoDoorMesh(col) { const mb = new MeshBuilder(); const c = shade(col, 0.95), d = shade(col, 0.7), bar = hex(0x9a9ea4); const W = 1.22, H = 2.5;
  B(mb, W / 2, 0, 0, W - 0.02, H, 0.06, c, MET); for (let k = 0; k < 5; k++) B(mb, 0.15 + k * 0.23, 0.05, 0.035, 0.05, H - 0.1, 0.02, d, MET); for (const x of [0.35, 0.85]) B(mb, x, 0.05, 0.07, 0.05, H - 0.1, 0.05, bar, MET); B(mb, 1.0, 1.1, 0.08, 0.16, 0.3, 0.06, hex(0x3a3c40), MET); return mb.build(); }
export function cargoCols(p) { const L = 6.0, W = 2.44, H = 2.6; return [localBox(p, -W / 2 + 0.05, 0, 0.06, L / 2, -0.5, H), localBox(p, W / 2 - 0.05, 0, 0.06, L / 2, -0.5, H), localBox(p, 0, -L / 2 + 0.05, W / 2, 0.06, -0.5, H), localBox(p, 0, 0, W / 2, L / 2, H - 0.12, H)]; }
