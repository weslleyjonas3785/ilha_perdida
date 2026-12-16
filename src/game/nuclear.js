// Usina nuclear da Cidade Morta (torres de resfriamento enormes soltando vapor, reator pegando fogo, muro com o símbolo
// de radiação) e os galpões das cidades (dá para entrar, subir a escada até o mezanino e depois até o telhado).
import { MeshBuilder, M, hex, shade } from '../engine/mesh.js';
import { mat4 } from '../engine/math.js';
import { PO2_GLB } from './po2_glb.js';

export const NK_KINDS = new Set(['ncool', 'nreact', 'nturb', 'nstack', 'nwall', 'galpao', 'nfence', 'nbreach', 'nentry', 'nramp']);
const YEL = hex(0xf2c81a), BLK = hex(0x161616);

// símbolo de radiação (trevo preto em disco amarelo). map(u, v, dz) → [ponto, normal] na superfície (u, v em metros)
function trefoil(mb, map, R) {
  const disc = (r0, r1, a0, a1, n, dz, c) => { mb.setColor(c, 0.95); const base = mb.pos.length / 3;
    for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, ca = Math.cos(a), sa = Math.sin(a);
      for (const r of [r0, r1]) { const [p, nn] = map(ca * r, sa * r, dz); mb.vert(p, nn, c); } }
    for (let i = 0; i < n; i++) { const a = base + i * 2; mb.tri(a, a + 1, a + 2); mb.tri(a + 1, a + 3, a + 2); mb.tri(a, a + 2, a + 1); mb.tri(a + 1, a + 2, a + 3); } };
  disc(0, R, 0, Math.PI * 2, 40, 0, YEL); disc(R * 0.93, R, 0, Math.PI * 2, 40, 0.04, BLK); disc(0, R * 0.17, 0, Math.PI * 2, 20, 0.05, BLK);
  for (const c of [Math.PI * 1.5, Math.PI / 6, Math.PI * 5 / 6]) disc(R * 0.27, R * 0.84, c - Math.PI / 6, c + Math.PI / 6, 12, 0.05, BLK);
}
export function radSign(mb, m, R) { trefoil(mb, flatMap(m), R); }
const flatMap = (m) => (u, v, dz) => [mat4.transformPoint(m, [u, v, dz]), (() => { const d = mat4.transformDir(m, [0, 0, 1]); const l = Math.hypot(d[0], d[1], d[2]) || 1; return [d[0] / l, d[1] / l, d[2] / l]; })()];
// na superfície de uma torre (raio em função da altura): o desenho acompanha a curva
const towerMap = (rad, th0, yc) => (u, v, dz) => { const y = yc + v, r = rad(y) + 0.15 + dz, th = th0 + u / rad(yc); return [[Math.sin(th) * r, y, Math.cos(th) * r], [Math.sin(th), 0, Math.cos(th)]]; };

// ---------- torre de resfriamento (hiperboloide de 62 m) ----------
export const COOL_H = 62; const coolR = (y) => 15 * Math.sqrt(1 + ((y - 46) / 36) ** 2);
function coolMesh() {
  const mb = new MeshBuilder(); const con = hex(0xb4b0a6), stain = hex(0x8c887e), top = hex(0x6a6660); mb.setColor(con, 0.95);
  const rings = []; for (let k = 0; k <= 22; k++) { const y = 4 + (COOL_H - 4) * k / 22; rings.push({ y, rx: coolR(y), rz: coolR(y), col: k >= 20 ? top : k % 4 === 1 ? stain : con }); }
  mb.loft(rings, 56, con, false, false);
  // parede interna (vista de cima) e o fundo escuro
  const inner = rings.slice().reverse().map((q) => ({ ...q, rx: q.rx - 0.6, rz: q.rz - 0.6, col: shade(con, 0.55) })); mb.loft(inner, 56, con, false, false);
  mb.setColor(hex(0x2a2a28), 0.95); mb.cylinder(M(0, 3.6, 0), coolR(4) - 0.5, coolR(4) - 0.5, 0.3, 40, hex(0x2a2a28));
  // pernas em V na base
  mb.setColor(con, 0.95); const R0 = coolR(4); for (let k = 0; k < 36; k++) { const a = k / 36 * Math.PI * 2; for (const s of [-1, 1]) { const m = mat4.mul(mat4.create(), M(Math.sin(a) * R0, 2, Math.cos(a) * R0, a), M(0, 0, 0, 0, 1, 0, s * 0.32)); mb.box(m, 0.45, 4.6, 0.45, con); } }
  // símbolo de radiação enorme dos dois lados
  for (const th of [0, Math.PI]) trefoil(mb, towerMap(coolR, th, 34), 10.5);
  return mb.build();
}
// ---------- reator (contenção com cúpula rachada) + prédio auxiliar ----------
function reactMesh() {
  const mb = new MeshBuilder(); const con = hex(0xa8a49a), dk = hex(0x3a3634), burnt = hex(0x241c18); mb.setColor(con, 0.95);
  { const NS = 40, wseg = 2 * 14 * Math.sin(Math.PI / NS) + 0.08; for (let k = 0; k < NS; k++) { const a = (k + 0.5) / NS * Math.PI * 2, door = k === NS / 2 - 1 || k === NS / 2; const m = (y0, y1) => mb.box(M(Math.sin(a) * 14, (y0 + y1) / 2, Math.cos(a) * 14, a), wseg, y1 - y0, 0.6, con); if (door) m(4, 26); else m(0, 26); } } // contenção oca (porta do lado do prédio auxiliar)
  mb.setColor(hex(0x3a3a38), 0.9); mb.cylinder(M(0, 0.03, 0), 13.6, 13.6, 0.06, 40, hex(0x3a3a38)); mb.setColor(hex(0x1a1614), 0.9); mb.cylinder(M(2, 0.5, -1), 4.2, 4.6, 1.0, 20, hex(0x1a1614)); mb.setColor(hex(0xff6a1a), 0.05); mb.cylinder(M(2, 1.02, -1), 3.6, 3.6, 0.05, 20, hex(0xff6a1a)); // núcleo derretido brilhando
  mb.setColor(con, 0.95);
  const rings = []; for (let k = 0; k <= 8; k++) { const t = k / 8 * Math.PI / 2; rings.push({ y: 26 + Math.sin(t) * 9, rx: Math.cos(t) * 14 + 0.01, rz: Math.cos(t) * 14 + 0.01, col: k > 5 ? burnt : k > 3 ? dk : con }); } mb.loft(rings, 40, con, true, false);
  mb.setColor(burnt, 0.95); mb.cylinder(M(2, 33.5, -1), 4.5, 3.2, 1.6, 12, burnt); // buraco queimado no topo
  for (let k = 0; k < 9; k++) { const a = k * 0.7, d = 3 + (k % 3) * 1.6; mb.box(M(2 + Math.cos(a) * d, 34.2 + (k % 2) * 0.6, -1 + Math.sin(a) * d, a, 1, 0.4 * (k % 2 ? 1 : -1)), 2.2, 0.5, 1.2, k % 2 ? dk : burnt); }
  mb.setColor(shade(con, 0.85), 0.95); mb.cylinder(M(0, 8, 0), 14.06, 14.06, 0.4, 40, shade(con, 0.85)); mb.cylinder(M(0, 17, 0), 14.06, 14.06, 0.4, 40, shade(con, 0.85));
  for (const th of [Math.PI / 2, -Math.PI / 2]) trefoil(mb, towerMap(() => 14, th, 15), 6);
  // prédio auxiliar com janelas estouradas (de onde sai fogo)
  { const ac = hex(0x8e8a82); mb.setColor(ac, 0.93); const T = 0.3; mb.box(M(-17, 7, -22), T, 14, 16, ac); mb.box(M(17, 7, -22), T, 14, 16, ac); // prédio auxiliar oco: porta na frente e passagem para o reator
    for (const [z, d0, d1, dh] of [[-30, -2, 2, 4], [-14, -1.1, 1.1, 4]]) { mb.box(M((-17 + d0) / 2, 7, z), d0 + 17, 14, T, ac); mb.box(M((17 + d1) / 2, 7, z), 17 - d1, 14, T, ac); mb.box(M(0, (dh + 14) / 2, z), d1 - d0, 14 - dh, T, ac); }
    mb.box(M(0, 14.3, -22), 34.4, 0.6, 16.4, shade(ac, 0.7)); mb.setColor(hex(0x4a4642), 0.8); mb.box(M(0, 0.04, -22), 33.6, 0.08, 15.6, hex(0x4a4642));
    const sh = hex(0x6a5a3a); mb.setColor(sh, 0.6); for (const x0 of [-16, 6]) { for (const y of [0.05, 1.15, 2.25]) mb.box(M(x0 + 5, y + 0.05, -15.2), 10, 0.08, 1.1, sh); for (const x of [x0, x0 + 10]) for (const zz of [-15.7, -14.7]) mb.box(M(x, 1.6, zz), 0.08, 3.2, 0.08, sh); } }
  for (let i = 0; i < 7; i++) for (let j = 0; j < 2; j++) { const x = -14 + i * 4.6, y = 4 + j * 5.5, c = (i + j) % 3 === 0 ? hex(0xff7a1a) : hex(0x1a1c1e); mb.setColor(c, (i + j) % 3 === 0 ? 0.1 : 0.6); mb.box(M(x, y, -30.05), 2.6, 2.4, 0.12, c); mb.box(M(17.05, y, -22 + (i - 3) * 2.1), 0.12, 2.4, 1.4, c); }
  mb.setColor(burnt, 0.95); for (let i = 0; i < 6; i++) mb.box(M(-12 + i * 5, 14.7, -22 + (i % 2 ? 4 : -3)), 3.5, 0.4, 3, burnt);
  trefoil(mb, flatMap(M(0, 8, -30.1, Math.PI)), 4.5);
  return mb.build();
}
// ---------- salão das turbinas (oco: portas nos dois lados, turbinas e estantes por dentro) ----------
export const TURB = { W: 44, D: 18, H: 16, T: 0.3, doors: [[9, -15, -9], [9, 1, 7], [-9, -15, -9]], side: [-3, 3], DH: 6 };
function turbMesh() {
  const mb = new MeshBuilder(); const wall = hex(0x7e8a90), roof = hex(0x56605f), { W, D, H, T, DH } = TURB; mb.setColor(wall, 0.6);
  const wx = (z, x0, x1, y0, y1) => { if (x1 - x0 > 0.05) mb.box(M((x0 + x1) / 2, (y0 + y1) / 2, z), x1 - x0, y1 - y0, T, wall); };
  for (const zs of [D / 2, -D / 2]) { const ds = TURB.doors.filter((q) => q[0] === zs).sort((a, b) => a[1] - b[1]); let x = -W / 2; for (const [, a, b] of ds) { wx(zs, x, a, 0, H); wx(zs, a, b, DH, H); x = b; } wx(zs, x, W / 2, 0, H); }
  for (const sx of [-1, 1]) { const x = sx * W / 2; mb.box(M(x, H / 2, (TURB.side[0] - D / 2) / 2), T, H, TURB.side[0] + D / 2, wall); mb.box(M(x, H / 2, (TURB.side[1] + D / 2) / 2), T, H, D / 2 - TURB.side[1], wall); if (sx > 0) mb.box(M(x, (DH + H) / 2, 0), T, H - DH, TURB.side[1] - TURB.side[0], wall); else mb.box(M(x, H / 2, 0), T, H, TURB.side[1] - TURB.side[0], wall); }
  for (let k = 0; k < 22; k++) { const x = -21.5 + k * 2.05; if (TURB.doors.some(([z, a, b]) => z > 0 && x > a - 0.2 && x < b + 0.2)) continue; mb.box(M(x, 8, D / 2 + 0.18), 0.18, 16, 0.08, shade(wall, 0.8)); }
  mb.setColor(hex(0x22282c), 0.5); mb.box(M(0, 12.5, D / 2 + 0.2), 40, 2.2, 0.1, hex(0x22282c)); mb.box(M(0, 12.5, -D / 2 - 0.2), 40, 2.2, 0.1, hex(0x22282c));
  mb.setColor(roof, 0.6); for (const s2 of [-1, 1]) mb.box(mat4.mul(mat4.create(), M(0, 17, s2 * 4.6), M(0, 0, 0, 0, 1, s2 * 0.18, 0)), 44.6, 0.4, 9.8, roof);
  mb.setColor(hex(0x4a4e4c), 0.7); mb.box(M(0, 0.04, 0), W - 0.4, 0.08, D - 0.4, hex(0x4a4e4c)); // piso
  // turbinas (cilindros deitados) e o gerador
  const tb = hex(0x3a6a8a), gr = hex(0x2a2e30); mb.setColor(tb, 0.4); for (const [x0, x1, r] of [[-19, -3, 2.2], [3, 17, 2.0]]) { mb.cylinder(mat4.mul(mat4.create(), M((x0 + x1) / 2, r + 0.4, -3), M(0, 0, 0, 0, 1, 0, Math.PI / 2)), r, r, x1 - x0, 20, tb); mb.setColor(gr, 0.5); mb.box(M((x0 + x1) / 2, 0.25, -3), x1 - x0, 0.5, r * 2 + 0.6, gr); mb.setColor(tb, 0.4); }
  // estantes de ferro encostadas na parede do fundo (as caixas em cima são loot)
  const sh = hex(0x6a5a3a); mb.setColor(sh, 0.6); for (const x0 of [-20, -8, 8]) { for (const y of [0.05, 1.15, 2.25]) mb.box(M(x0 + 4, y + 0.05, -7.9), 8, 0.08, 1.1, sh); for (const x of [x0, x0 + 8]) for (const zz of [-8.4, -7.4]) mb.box(M(x, 1.6, zz), 0.08, 3.2, 0.08, sh); }
  mb.setColor(hex(0x9a3a2a), 0.6); for (const z of [D / 2 + 0.16, -D / 2 - 0.16]) trefoil(mb, flatMap(M(15, 7.5, z, z > 0 ? 0 : Math.PI)), 5);
  return mb.build();
}
// ---------- chaminé de ventilação (treliça com faixas vermelhas e brancas) ----------
function stackMesh() {
  const mb = new MeshBuilder(); for (let k = 0; k < 14; k++) { const c = k % 2 ? hex(0xe8e4dc) : hex(0xc23a2a); mb.setColor(c, 0.9); mb.cylinder(M(0, k * 5, 0), 2.6 - k * 0.08, 2.6 - (k + 1) * 0.08, 5, 18, c); }
  mb.setColor(hex(0x1a1a1a), 0.9); mb.cylinder(M(0, 69.9, 0), 1.4, 1.4, 0.2, 16, hex(0x1a1a1a)); return mb.build();
}
// ---------- muro de concreto com arame; os marcados levam a placa de radiação dos dois lados ----------
// muro novo: placas de concreto PO-2 (feance_po2.glb) lado a lado, cada uma na altura do chão dela (hAt), com concreto enterrado
// por baixo (nada flutua nas encostas). PS = escala da placa (5,1 m de altura). crack: a placa do meio tem a rachadura para entrar.
const PS = 1.7, PH = 3 * PS, PT = 0.3 * PS, CRACK = { w: 1.4, h: 2.7 };
const po2Tris = (() => { let T = null; return () => { if (T) return T; const D = PO2_GLB, b = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0)); const P = new Int16Array(b(D.pos).buffer), C = b(D.col); T = []; for (let t = 0; t < D.n; t++) { const o = t * 9; T.push([[0, 1, 2].map((q) => [P[o + q * 3] / 1000, P[o + q * 3 + 1] / 1000, P[o + q * 3 + 2] / 1000]), [C[t * 3] / 255, C[t * 3 + 1] / 255, C[t * 3 + 2] / 255]]); } return T; }; })();
export function wallPanels(L) { const n = Math.max(1, Math.ceil(L / (2.5 * PS))), w = L / n; return Array.from({ length: n }, (_, k) => ({ x: -L / 2 + w * (k + 0.5), w })); }
function wallMesh(L, sym, hAt, crack) {
  const mb = new MeshBuilder(); const con = hex(0x6c6b64), wire = hex(0x8a8e90), post = hex(0x5a5e60); const hy = hAt || (() => 0);
  for (const [k, pn] of wallPanels(L).entries()) { const dy = hy(pn.x), sx = pn.w / 2.5, mid = k === Math.floor(wallPanels(L).length / 2);
    mb.setColor(con, 0.95); mb.box(M(pn.x, dy - 0.75, 0), pn.w + 0.02, 1.6, PT * 0.95, shade(con, 0.85)); // concreto enterrado: rente ao chão
    if (crack && mid) { // placa rachada: dois lados inteiros, viga em cima com a borda quebrada, entulho e ferros
      const cw = CRACK.w, ch = CRACK.h, side = (pn.w - cw) / 2; for (const sd of [-1, 1]) { mb.box(M(pn.x + sd * (cw / 2 + side / 2), dy + PH / 2, 0), side, PH, PT, con); for (let q = 0; q < 6; q++) { const y = 0.3 + q * 0.42; mb.box(M(pn.x + sd * (cw / 2 - 0.06 + ((q * 37) % 5) * 0.04), dy + y, 0), 0.22, 0.4, PT * 0.9, shade(con, 0.9)); } }
      mb.box(M(pn.x, dy + (ch + PH) / 2 + 0.15, 0), cw, PH - ch - 0.3, PT, con); for (let q = 0; q < 5; q++) mb.box(M(pn.x - cw / 2 + 0.15 + q * 0.28, dy + ch + 0.1 + (q % 2) * 0.12, 0), 0.26, 0.3, PT * 0.9, shade(con, 0.88));
      mb.setColor(hex(0x5a3e2e), 0.5); for (let q = 0; q < 6; q++) { const ln = 0.5 + (q % 3) * 0.15; mb.cylinder(M(pn.x - cw / 2 + 0.2 + q * 0.2, dy + ch + 0.05 - ln, (q % 2 - 0.5) * 0.1, 0, 1, (q % 3 - 1) * 0.15, 0), 0.02, 0.02, ln, 4, hex(0x5a3e2e)); }
      mb.setColor(shade(con, 0.8), 0.95); for (let q = 0; q < 7; q++) mb.box(M(pn.x + (q - 3) * 0.35, dy + 0.12, (q % 2 ? 1 : -1) * (0.4 + (q % 3) * 0.3), q * 0.7, 1, 0.2, 0.1), 0.4 + (q % 3) * 0.15, 0.25, 0.35, shade(con, 0.8)); continue; }
    for (const [tri, c] of po2Tris()) { const v = tri.map(([x, y, z]) => [pn.x + x * sx, dy + y * PS, z * PS]); mb.setColor(c, 0.95); mb.flatTri(v[0], v[1], v[2], c); }
    if (sym && mid) { trefoil(mb, flatMap(M(pn.x, dy + PH * 0.55, PT / 2 + 0.02)), 1.25); trefoil(mb, flatMap(M(pn.x, dy + PH * 0.55, -PT / 2 - 0.02, Math.PI)), 1.25); } // placa de radiação dos dois lados
    mb.setColor(post, 0.5); mb.box(M(pn.x - pn.w / 2 + 0.06, dy + PH + 0.45, 0), 0.07, 0.9, 0.07, post); for (let q = 0; q < 3; q++) { mb.setColor(wire, 0.4); mb.box(M(pn.x, dy + PH + 0.22 + q * 0.28, 0), pn.w, 0.03, 0.03, wire); } } // arame farpado em cima
  return mb.build();
}

// ---------- galpão (30 × 22 m, 10 m de altura) ----------
export const GP = { W: 30, D: 22, H: 10, MZ: 4.8, MZ0: 4.5 };
// degraus das duas escadas: [x0, x1, z0, z1, yTopo] em coordenadas locais
function gpSteps() { const o = []; for (let i = 0; i < 16; i++) { const z0 = -5.1 + i * 0.6; o.push([-14.6, -13.2, z0, z0 + 0.6, (i + 1) * 0.3, 0]); }
  for (let i = 0; i < 16; i++) { const z1 = 4.5 - i * 0.6; o.push([13.2, 14.6, z1 - 0.6, z1, GP.MZ + (i + 1) * 0.325, GP.MZ + i * 0.325 - 0.12]); } return o; }
function galpaoMesh() {
  const mb = new MeshBuilder(); const { W, D, H } = GP; const met = hex(0x8a9298), rib = hex(0x6c747a), con = hex(0x8a8884), stl = hex(0x3e4246), yel = hex(0xd8b020);
  mb.setColor(con, 0.95); mb.box(M(0, 0.05, 0), W, 0.12, D, con);
  // paredes de metal corrugado
  mb.setColor(met, 0.5); const wallX = (x0, x1, z, y0, y1) => { if (x1 - x0 < 0.05 || y1 - y0 < 0.05) return; mb.setColor(met, 0.5); mb.box(M((x0 + x1) / 2, (y0 + y1) / 2, z), x1 - x0, y1 - y0, 0.25, met); mb.setColor(rib, 0.5); for (let x = x0 + 0.3; x < x1; x += 0.6) for (const s of [-1, 1]) mb.box(M(x, (y0 + y1) / 2, z + s * 0.14), 0.12, y1 - y0, 0.05, rib); };
  const wallZ = (x, z0, z1) => { mb.setColor(met, 0.5); mb.box(M(x, H / 2, (z0 + z1) / 2), 0.25, H, z1 - z0, met); mb.setColor(rib, 0.5); for (let z = z0 + 0.3; z < z1; z += 0.6) for (const s of [-1, 1]) mb.box(M(x + s * 0.14, H / 2, z), 0.05, H, 0.12, rib);
    mb.setColor(hex(0x2c3a42), 0.4); for (const s of [-1, 1]) mb.box(M(x + s * 0.17, 7.6, 0), 0.04, 1.1, D - 4, hex(0x2c3a42)); };
  wallX(-W / 2, W / 2, D / 2, 0, H); wallZ(-W / 2, -D / 2, D / 2); wallZ(W / 2, -D / 2, D / 2);
  wallX(-W / 2, -4, -D / 2, 0, H); wallX(4, 9, -D / 2, 0, H); wallX(10.4, W / 2, -D / 2, 0, H); wallX(-4, 4, -D / 2, 6, H); wallX(9, 10.4, -D / 2, 2.2, H);
  mb.setColor(hex(0x5a6066), 0.5); mb.box(M(0, 5.4, -D / 2 - 0.2), 8.2, 1.2, 0.3, hex(0x5a6066)); for (let k = 0; k < 5; k++) mb.box(M(0, 4.85 + k * 0.03, -D / 2 - 0.36), 8, 0.08, 0.04, stl); // porta de enrolar meio aberta
  mb.setColor(yel, 0.6); for (const s of [-1, 1]) mb.box(M(s * 4.1, 3, -D / 2 - 0.05), 0.2, 6, 0.35, yel);
  // telhado (laje com vão da escada) e platibanda
  mb.setColor(hex(0x4e5458), 0.6); const slab = (x0, x1, z0, z1) => mb.box(M((x0 + x1) / 2, H + 0.15, (z0 + z1) / 2), x1 - x0, 0.3, z1 - z0, hex(0x4e5458));
  slab(-W / 2, 13, -D / 2, D / 2); slab(13, W / 2, -D / 2, -5.1); slab(13, W / 2, -0.6, D / 2);
  mb.setColor(met, 0.5); for (const s of [-1, 1]) { mb.box(M(0, H + 0.8, s * D / 2), W, 1.0, 0.2, met); mb.box(M(s * W / 2, H + 0.8, 0), 0.2, 1.0, D, met); }
  for (const [x, z] of [[-6, -4], [4, 3], [-10, 6]]) { mb.setColor(hex(0x6a7074), 0.5); mb.box(M(x, H + 0.8, z), 1.6, 1.0, 1.6, hex(0x6a7074)); } // exaustores
  // mezanino com grade de chapa, vigas e pilares
  mb.setColor(stl, 0.5); mb.box(M(0, GP.MZ - 0.15, (GP.MZ0 + D / 2) / 2), W - 0.3, 0.3, D / 2 - GP.MZ0, hex(0x5c6266));
  for (const x of [-9, -3, 3, 9]) mb.box(M(x, GP.MZ / 2, GP.MZ0 + 0.2), 0.3, GP.MZ, 0.3, stl);
  const rail = (x0, x1, z0, z1, y) => { mb.setColor(yel, 0.5); const L = Math.hypot(x1 - x0, z1 - z0); mb.box(M((x0 + x1) / 2, y + 1.0, (z0 + z1) / 2), Math.max(0.06, x1 - x0), 0.07, Math.max(0.06, z1 - z0), yel); mb.box(M((x0 + x1) / 2, y + 0.5, (z0 + z1) / 2), Math.max(0.05, x1 - x0), 0.05, Math.max(0.05, z1 - z0), yel);
    const n = Math.max(1, Math.round(L / 1.2)); for (let k = 0; k <= n; k++) mb.box(M(x0 + (x1 - x0) * k / n, y + 0.5, z0 + (z1 - z0) * k / n), 0.06, 1.0, 0.06, yel); };
  rail(-13.2, 13.2, GP.MZ0, GP.MZ0, GP.MZ);
  // escadas metálicas
  for (const [x0, x1, z0, z1, yt, yb] of gpSteps()) { mb.setColor(hex(0x4a5056), 0.5); mb.box(M((x0 + x1) / 2, yt - 0.05, (z0 + z1) / 2), x1 - x0, 0.1, z1 - z0, hex(0x4a5056)); }
  mb.setColor(stl, 0.5); { const a = Math.atan2(4.8, 9.6); mb.box(mat4.mul(mat4.create(), M(-13.2, 2.4, -0.3), M(0, 0, 0, 0, 1, -a, 0)), 0.12, 0.3, 10.8, stl); const b = Math.atan2(5.2, 9.6); mb.box(mat4.mul(mat4.create(), M(13.2, GP.MZ + 2.6, -0.3), M(0, 0, 0, 0, 1, b, 0)), 0.12, 0.3, 10.9, stl); mb.box(M(13.9, GP.MZ / 2 + 2.6, -4.8), 0.2, GP.MZ + 5.2, 0.2, stl); }
  for (let k = 0; k < 16; k++) { const z = -5.1 + k * 0.6; mb.setColor(yel, 0.5); mb.box(M(-13.15, (k + 1) * 0.3 + 0.5, z + 0.3), 0.05, 1.0, 0.05, yel); const z2 = 4.5 - k * 0.6; mb.box(M(13.15, GP.MZ + (k + 1) * 0.325 + 0.5, z2 - 0.3), 0.05, 1.0, 0.05, yel); }
  rail(13, 13, -5.1, -0.6, H + 0.3); rail(13, W / 2 - 0.2, -0.6, -0.6, H + 0.3);
  // estantes com caixas e paletes no térreo
  for (const z of [-3.5, 0.5]) { const x0 = -9, L = 16; mb.setColor(hex(0x2a5a9a), 0.5); for (let k = 0; k <= 4; k++) mb.box(M(x0 + k * L / 4, 1.8, z), 0.1, 3.6, 1.1, hex(0x2a5a9a)); mb.setColor(hex(0xd86a20), 0.5); for (const y of [0.15, 1.3, 2.45, 3.6]) mb.box(M(x0 + L / 2, y, z), L, 0.08, 1.15, hex(0xd86a20));
    for (let k = 0; k < 9; k++) { const c = [hex(0xa07a4a), hex(0x8a6a3a), hex(0x5a6a4a)][k % 3]; mb.setColor(c, 0.85); mb.box(M(x0 + 1 + k * 1.75, 0.2 + (k % 3) * 1.15 + 0.4, z), 1.2, 0.8, 0.9, c); } }
  for (const [x, z] of [[5, -7], [7, -7.2], [-11, -8], [8, 8], [-5, 8.5]]) { const y = z > GP.MZ0 ? GP.MZ : 0; mb.setColor(hex(0x9a7a50), 0.85); mb.box(M(x, y + 0.08, z), 1.2, 0.14, 1.0, hex(0x9a7a50)); mb.setColor(hex(0xb08a5a), 0.85); mb.box(M(x, y + 0.65, z), 1.1, 1.0, 0.9, hex(0xb08a5a)); }
  return mb.build();
}
const BUILD = { ncool: coolMesh, nreact: reactMesh, nturb: turbMesh, nstack: stackMesh, galpao: galpaoMesh };
export function nkMesh(p, hAt) { const hx = hAt ? ((lx) => { const c = Math.cos(p.rot), s = Math.sin(p.rot); return hAt(p.x + lx * c, p.z - lx * s) - p.y; }) : null; if (p.kind === 'nwall') return wallMesh(p.len || 10, !!p.sym, hx); if (p.kind === 'nfence') return fenceMesh(p.len || 10); if (p.kind === 'nbreach') return wallMesh(p.len || 10, false, hx, true); if (p.kind === 'nentry') return entryMesh(); if (p.kind === 'nramp') return rampMesh(); return BUILD[p.kind](); }
export function nkKey(p) { if (p.kind === 'nwall' || p.kind === 'nbreach') return `${p.kind}@${Math.round(p.x)},${Math.round(p.z)}`; /* cada trecho segue o chão dele */ return ['nwall', 'nfence', 'nbreach'].includes(p.kind) ? `${p.kind}${Math.round((p.len || 10) * 4)}${p.sym ? 1 : 0}` : p.kind; }

// colisores (locais → mundo como os outros objetos dos sítios)
export function nkColliders(p, add, hAt) {
  const c = Math.cos(p.rot), s = Math.sin(p.rot), W2 = (lx, lz) => [p.x + lx * c + lz * s, p.z - lx * s + lz * c];
  const box = (lx, lz, hx, hz, y0, y1, extra = {}) => { const [x, z] = W2(lx, lz); add({ type: 'box', x, z, hx, hz, rot: p.rot, y0: p.y + y0, y1: p.y + y1, ...extra }); };
  const cyl = (lx, lz, r, y0, y1) => { const [x, z] = W2(lx, lz); add({ type: 'cyl', x, z, r, y0: p.y + y0, y1: p.y + y1, noClimb: true }); };
  if (p.kind === 'ncool') { cyl(0, 0, coolR(4) + 0.3, -0.5, 30); cyl(0, 0, coolR(46) + 0.4, 30, COOL_H); }
  else if (p.kind === 'nreact') { const NS = 40; for (let k = 0; k < NS; k++) { const a = (k + 0.5) / NS * Math.PI * 2, door = k === NS / 2 - 1 || k === NS / 2; const [x, z] = W2(Math.sin(a) * 14, Math.cos(a) * 14); add({ type: 'box', x, z, hx: 14 * Math.sin(Math.PI / NS) + 0.05, hz: 0.35, rot: p.rot + a, y0: p.y + (door ? 4 : -0.5), y1: p.y + 33, noClimb: true }); }
    cyl(2, -1, 4.4, -0.5, 1.0); const T = 0.3; box(-17, -22, T, 8, -0.5, 14.6, { noClimb: true }); box(17, -22, T, 8, -0.5, 14.6, { noClimb: true });
    for (const [z, d0, d1, dh] of [[-30, -2, 2, 4], [-14, -1.1, 1.1, 4]]) { box((-17 + d0) / 2, z, (d0 + 17) / 2, T, -0.5, 14.6, { noClimb: true }); box((17 + d1) / 2, z, (17 - d1) / 2, T, -0.5, 14.6, { noClimb: true }); box(0, z, (d1 - d0) / 2, T, dh, 14.6, { noClimb: true }); }
    box(0, -22, 17, 8, 14.0, 14.6, { platform: true }); }
  else if (p.kind === 'nturb') { const { W, D, H, T, DH } = TURB; const wz = (z, x0, x1, y0, y1) => { if (x1 - x0 > 0.05) box((x0 + x1) / 2, z, (x1 - x0) / 2, T, y0, y1, { noClimb: true }); };
    for (const zs of [D / 2, -D / 2]) { const ds = TURB.doors.filter((q) => q[0] === zs).sort((a, b) => a[1] - b[1]); let x = -W / 2; for (const [, a, b] of ds) { wz(zs, x, a, -0.5, H); wz(zs, a, b, DH, H); x = b; } wz(zs, x, W / 2, -0.5, H); }
    for (const sx of [-1, 1]) { box(sx * W / 2, (TURB.side[0] - D / 2) / 2, T, (TURB.side[0] + D / 2) / 2, -0.5, H, { noClimb: true }); box(sx * W / 2, (TURB.side[1] + D / 2) / 2, T, (D / 2 - TURB.side[1]) / 2, -0.5, H, { noClimb: true }); box(sx * W / 2, 0, T, (TURB.side[1] - TURB.side[0]) / 2, sx > 0 ? DH : -0.5, H, { noClimb: true }); }
    box(0, 0, W / 2, D / 2, 16.6, 17.2, { platform: true }); for (const [x0, x1, r] of [[-19, -3, 2.2], [3, 17, 2.0]]) box((x0 + x1) / 2, -3, (x1 - x0) / 2, r + 0.3, -0.5, r * 2 + 0.4);
    for (const x0 of [-20, -8, 8]) box(x0 + 4, -7.9, 4, 0.55, -0.5, 0.15); }
  else if (p.kind === 'nstack') cyl(0, 0, 2.6, -0.5, 70);
  else if (p.kind === 'nwall' || p.kind === 'nbreach') { const L = p.len || 10, P2 = wallPanels(L), mid = Math.floor(P2.length / 2); const dyAt = (lx) => { if (!hAt) return 0; const [x, z] = W2(lx, 0); return hAt(x, z) - p.y; };
    for (const [k, pn] of P2.entries()) { const dy = dyAt(pn.x); if (p.kind === 'nbreach' && k === mid) { const side = (pn.w - CRACK.w) / 2; for (const sd of [-1, 1]) box(pn.x + sd * (CRACK.w / 2 + side / 2), 0, side / 2, PT / 2 + 0.05, dy - 1.5, dy + PH + 0.9, { noClimb: true }); box(pn.x, 0, CRACK.w / 2, PT / 2 + 0.05, dy + CRACK.h, dy + PH + 0.9, { noClimb: true }); continue; } box(pn.x, 0, pn.w / 2 + 0.02, PT / 2 + 0.05, dy - 1.5, dy + PH + 0.9, { noClimb: true }); } } /* placa por placa, na altura do chão; na rachadura dá para passar */
  else if (p.kind === 'nfence') box(0, 0, (p.len || 10) / 2 + 0.05, 0.2, -1, 7.9, { noClimb: true });
  else if (p.kind === 'nentry') entryColliders(add, W2, p.y, p.rot);
  else if (p.kind === 'galpao') { const { W, D, H } = GP, T = 0.15;
    const wx = (x0, x1, z, y0, y1) => { if (x1 - x0 > 0.05) box((x0 + x1) / 2, z, (x1 - x0) / 2, T, y0, y1); };
    wx(-W / 2, W / 2, D / 2, -0.5, H + 1.3); wx(-W / 2, -4, -D / 2, -0.5, H + 1.3); wx(4, 9, -D / 2, -0.5, H + 1.3); wx(10.4, W / 2, -D / 2, -0.5, H + 1.3); wx(-4, 4, -D / 2, 6, H + 1.3); wx(9, 10.4, -D / 2, 2.2, H + 1.3);
    for (const sx of [-1, 1]) box(sx * W / 2, 0, T, D / 2, -0.5, H + 1.3);
    // telhado (dá para andar) e mezanino
    const slab = (x0, x1, z0, z1, y) => box((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, y - 0.3, y, { platform: true });
    slab(-W / 2, 13, -D / 2, D / 2, H + 0.3); slab(13, W / 2, -D / 2, -5.1, H + 0.3); slab(13, W / 2, -0.6, D / 2, H + 0.3); slab(-W / 2 + 0.1, W / 2 - 0.1, GP.MZ0, D / 2, GP.MZ);
    box(0, GP.MZ0, 13.2, 0.05, GP.MZ, GP.MZ + 1.05); // guarda-corpo do mezanino
    for (const [x0, x1, z0, z1, yt, yb] of gpSteps()) box((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, yb, yt, { platform: true });
    box(-13.15, -0.3, 0.05, 4.8, -0.5, 1.2); box(-13.15, 2.1, 0.05, 2.4, 1.2, 5.8); box(13.15, -0.3, 0.05, 4.8, GP.MZ + 0.4, H + 0.2); // corrimãos
    box(13, -3, 0.05, 2.4, H + 0.3, H + 1.3); box(14, -0.6, 1, 0.05, H + 0.3, H + 1.3);
    for (const z of [-3.5, 0.5]) box(-1, z, 8, 0.58, -0.5, 3.7); }
}

// ---------- partes novas: grade interna, muro quebrado, rampa de ferro retorcido + passarela, prédio de entrada ----------
export const NP = { RW: 118, RF: 98, R: 124, ENT: 4.5, EH: 9, LAND: 5 };
function fenceMesh(L) { const mb = new MeshBuilder(); const st = hex(0x6a6e70), mesh = hex(0x9aa0a2);
  mb.setColor(st, 0.5); for (const s of [-0.5, 0.5]) mb.box(M(s * L, 3.6, 0), 0.22, 7.2, 0.22, st); mb.box(M(0, 7.0, 0), L, 0.12, 0.12, st); mb.box(M(0, 0.15, 0), L, 0.12, 0.12, st);
  mb.setColor(mesh, 0.5); for (let k = 0; k < 13; k++) mb.box(M(0, 0.4 + k * 0.53, 0), L, 0.025, 0.025, mesh); for (let k = 0; k <= Math.floor(L / 0.35); k++) mb.box(M(-L / 2 + k * 0.35, 3.6, 0), 0.025, 6.8, 0.025, mesh);
  mb.setColor(hex(0xa0a4a6), 0.5); for (let k = 0; k < 4; k++) mb.cylinder(M(-L / 2, 7.25 + k * 0.17, 0.15 * (k % 2 ? 1 : -1), 0, 1, 0, -Math.PI / 2), 0.07, 0.07, L, 6, hex(0xa0a4a6));
  trefoil(mb, flatMap(M(0, 4.2, 0.05)), 0.8); trefoil(mb, flatMap(M(0, 4.2, -0.05, Math.PI)), 0.8); return mb.build(); }
// trecho do muro arrebentado: tocos de concreto, ferros retorcidos saindo e entulho no chão
function breachMesh(L) { const mb = new MeshBuilder(); const con = hex(0x9a968c), rb = hex(0x5a3e2e); const r = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  mb.setColor(con, 0.95); for (const sd of [-1, 1]) { mb.box(M(sd * (L / 2 - 1.1), 2.0, 0), 2.2, 4.0, 0.6, con); mb.box(M(sd * (L / 2 - 2.6), 0.9, 0, 0, 1, 0, sd * 0.4), 1.2, 1.8, 0.6, shade(con, 0.9)); }
  for (let k = 0; k < 18; k++) { const x = (r() - 0.5) * (L - 3), z = (r() - 0.5) * 5, sz = 0.4 + r() * 1.1; mb.setColor(shade(con, 0.75 + r() * 0.3), 0.95); mb.box(M(x, sz * 0.3, z, r() * 3, 1, r() - 0.5, r() - 0.5), sz * 1.4, sz * 0.6, sz, shade(con, 0.75 + r() * 0.3)); }
  mb.setColor(rb, 0.5); for (let k = 0; k < 16; k++) { const sd = k % 2 ? 1 : -1, x = sd * (L / 2 - 2.2 + r() * 0.4), y = 0.6 + r() * 3.2; let px = x, py = y, pz = 0, a = -sd * (0.5 + r()), b = (r() - 0.5) * 1.6; for (let j = 0; j < 4; j++) { const l = 0.5 + r() * 0.5; mb.cylinder(M(px, py, pz, a, 1, b, Math.PI / 2), 0.03, 0.03, l, 5, rb); px += Math.sin(a) * l * -1 * 0 + Math.cos(a) * l * 0; px -= sd * l * Math.cos(b) * 0.9; py += l * Math.sin(b); a += (r() - 0.5) * 1.4; b += (r() - 0.5) * 1.2; } }
  return mb.build(); }
// rampa de ferro retorcido (vigas tortas com chapas) que sobe até a passarela presa na grade, e a passarela até a porta
const RAMP = { x0: 16, x1: 28, n: 16, z0: 4.6, z1: 6.2 }; // coordenadas do prédio de entrada (porta no z=+4.5)
export function rampSteps() { const o = []; const run = (RAMP.x1 - RAMP.x0) / RAMP.n; for (let i = 0; i < RAMP.n; i++) { const x0 = RAMP.x0 + i * run; o.push([x0, x0 + run, RAMP.z0, RAMP.z1, NP.LAND - i * NP.LAND / RAMP.n]); } return o; }
function rampMesh() { const mb = new MeshBuilder(); const rust = hex(0x6a4a34), rd = hex(0x4a3224), gr = hex(0x5a5e60), yel = hex(0xd8b020);
  // passarela (x de -1 a 16) com corrimão e pés
  mb.setColor(gr, 0.5); mb.box(M(7.5, NP.LAND - 0.08, (RAMP.z0 + RAMP.z1) / 2), 17, 0.16, RAMP.z1 - RAMP.z0, gr); for (let k = 0; k < 34; k++) mb.box(M(-0.8 + k * 0.5, NP.LAND + 0.01, (RAMP.z0 + RAMP.z1) / 2), 0.05, 0.02, RAMP.z1 - RAMP.z0, shade(gr, 0.7));
  mb.setColor(yel, 0.5); for (const z of [RAMP.z1]) { mb.box(M(7.5, NP.LAND + 1.0, z), 17, 0.07, 0.07, yel); mb.box(M(7.5, NP.LAND + 0.5, z), 17, 0.05, 0.05, yel); for (let k = 0; k <= 14; k++) mb.box(M(-1 + k * 17 / 14, NP.LAND + 0.5, z), 0.06, 1.0, 0.06, yel); }
  mb.box(M(10.25, NP.LAND + 1.0, RAMP.z0), 11.5, 0.07, 0.07, yel); for (let k = 0; k <= 8; k++) mb.box(M(4.5 + k * 11.5 / 8, NP.LAND + 0.5, RAMP.z0), 0.06, 1.0, 0.06, yel);
  mb.setColor(hex(0x4a4e50), 0.5); for (let x = 1; x <= 16; x += 5) for (const z of [RAMP.z0 + 0.1, RAMP.z1 - 0.1]) mb.box(M(x, NP.LAND / 2, z), 0.2, NP.LAND, 0.2, hex(0x4a4e50));
  for (let x = 6; x <= 16; x += 5) mb.box(M(x, NP.LAND - 0.3, RAMP.z0 - 1.8), 0.15, 0.15, 3.8, hex(0x4a4e50)); // mãos-francesas presas na grade
  // rampa: chapas tortas e duas vigas retorcidas
  const st = rampSteps(); for (const [x0, x1, z0, z1, yt] of st) { const t = (x0 - RAMP.x0) / (RAMP.x1 - RAMP.x0); mb.setColor(t % 0.25 < 0.12 ? rust : rd, 0.5); mb.box(M((x0 + x1) / 2, yt - 0.06, (z0 + z1) / 2, 0, 1, (Math.sin(t * 9) * 0.06), Math.sin(t * 13) * 0.08), x1 - x0 + 0.05, 0.12, z1 - z0 + 0.2, rust); }
  for (const z of [RAMP.z0 - 0.05, RAMP.z1 + 0.05]) { let px = RAMP.x0, py = NP.LAND; for (let j = 0; j < 8; j++) { const nx = RAMP.x0 + (j + 1) * 1.5, ny = NP.LAND * (1 - (j + 1) / 8) + Math.sin(j * 1.7 + z) * 0.25; const L = Math.hypot(nx - px, ny - py), a = Math.atan2(ny - py, nx - px);
      mb.setColor(j % 2 ? rust : rd, 0.5); mb.box(mat4.mul(mat4.create(), M((px + nx) / 2, (py + ny) / 2 - 0.25, z + Math.sin(j * 2.3) * 0.12), M(0, 0, 0, 0, 1, Math.sin(j) * 0.25, a)), L + 0.1, 0.5, 0.12, rust); px = nx; py = ny; } }
  for (let k = 0; k < 10; k++) { const x = RAMP.x0 + 1 + k * 1.1, y = NP.LAND * (1 - (x - RAMP.x0) / (RAMP.x1 - RAMP.x0)); mb.setColor(rd, 0.5); mb.cylinder(M(x, y, RAMP.z1 + 0.1, k, 1, 0.6 + (k % 3) * 0.3, 0.4), 0.03, 0.03, 0.9 + (k % 2) * 0.5, 5, rd); }
  return mb.build(); }
// prédio de entrada (9 × 9 × 9 m) no meio da grade: porta alta na frente (fora), escada por dentro e saída no térreo do lado de dentro
export function entrySteps() { const o = []; const n = 12, run = 0.48; for (let i = 0; i < n; i++) { const z0 = 1.5 - (i + 1) * run; o.push([2.9, 4.3, z0, z0 + run, NP.LAND - (i + 1) * NP.LAND / n]); } return o; }
function entryMesh() { const mb = new MeshBuilder(); const con = hex(0x8e8a82), dk = hex(0x5a5650), yel = hex(0xd8b020), E = NP.ENT, H = NP.EH, L = NP.LAND;
  const wall = (cx, cy, cz, sx, sy, sz) => { mb.setColor(con, 0.95); mb.box(M(cx, cy, cz), sx, sy, sz, con); };
  // frente (z=+E): vão da porta em x -0.75..0.75, y L..L+2.3
  wall(-2.65, H / 2, E, 3.8, H, 0.4); wall(2.65, H / 2, E, 3.8, H, 0.4); wall(0, L / 2, E, 1.5, L, 0.4); wall(0, (L + 2.3 + H) / 2, E, 1.5, H - L - 2.3, 0.4);
  // fundo (z=-E): vão no térreo x -3..-0.5
  wall(-3.75, H / 2, -E, 1.5, H, 0.4); wall(1.9, H / 2, -E, 4.8, H, 0.4); wall(-1.75, (2.6 + H) / 2, -E, 2.5, H - 2.6, 0.4);
  for (const sx of [-1, 1]) wall(sx * E, H / 2, 0, 0.4, H, 2 * E); mb.setColor(dk, 0.95); mb.box(M(0, H + 0.15, 0), 2 * E + 0.4, 0.3, 2 * E + 0.4, dk);
  mb.setColor(hex(0x5c6266), 0.5); mb.box(M(0, L - 0.12, (1.5 + E - 0.2) / 2), 2 * E - 0.4, 0.24, E - 0.2 - 1.5, hex(0x5c6266)); // patamar
  for (const [x0, x1, z0, z1, yt] of entrySteps()) { mb.setColor(hex(0x4a5056), 0.5); mb.box(M((x0 + x1) / 2, yt / 2, (z0 + z1) / 2), x1 - x0, yt, z1 - z0, hex(0x4a5056)); }
  mb.setColor(yel, 0.5); mb.box(M(-0.7, L + 1.0, 1.5), 7.2, 0.07, 0.07, yel); for (let k = 0; k <= 6; k++) mb.box(M(-4.3 + k * 1.2, L + 0.5, 1.5), 0.06, 1.0, 0.06, yel);
  mb.setColor(hex(0xfff2c0), 0.02); mb.box(M(0, H - 0.4, 0), 0.6, 0.08, 0.6, hex(0xfff2c0)); mb.setColor(hex(0x3a3c3e), 0.5); mb.box(M(0, L + 2.45, E + 0.22), 1.9, 0.12, 0.2, hex(0x3a3c3e));
  trefoil(mb, flatMap(M(-2.5, L + 1.4, E + 0.21)), 1.4); trefoil(mb, flatMap(M(2.4, 2.4, -E - 0.21, Math.PI)), 1.2);
  return mb.build(); }
export function entryColliders(add, toW, y, rot) { const E = NP.ENT, H = NP.EH, L = NP.LAND; const box = (cx, cz, hx, hz, y0, y1, ex = {}) => { const [x, z] = toW(cx, cz); add({ type: 'box', x, z, hx, hz, rot, y0: y + y0, y1: y + y1, ...ex }); };
  box(-2.65, E, 1.9, 0.2, -0.5, H); box(2.65, E, 1.9, 0.2, -0.5, H); box(0, E, 0.75, 0.2, -0.5, L); box(0, E, 0.75, 0.2, L + 2.3, H);
  box(-3.75, -E, 0.75, 0.2, -0.5, H); box(1.9, -E, 2.4, 0.2, -0.5, H); box(-1.75, -E, 1.25, 0.2, 2.6, H); for (const sx of [-1, 1]) box(sx * E, 0, 0.2, E, -0.5, H, { noClimb: true }); box(0, 0, E, E, H, H + 0.3, { noClimb: true });
  box(0, (1.5 + E - 0.2) / 2, E - 0.2, (E - 0.2 - 1.5) / 2, L - 0.24, L, { platform: true }); box(-0.7, 1.5, 3.6, 0.05, L, L + 1.05);
  for (const [x0, x1, z0, z1, yt] of entrySteps()) box((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, yt, { platform: true });
  // passarela e rampa
  box(7.5, (RAMP.z0 + RAMP.z1) / 2, 8.5, (RAMP.z1 - RAMP.z0) / 2, L - 0.16, L, { platform: true }); box(7.5, RAMP.z1, 8.5, 0.05, L, L + 1.05); box(10.25, RAMP.z0, 5.75, 0.05, L, L + 1.05);
  for (const [x0, x1, z0, z1, yt] of rampSteps()) box((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, yt, { platform: true }); }
// armário de aço e baú de urânio (desenhados pelo módulo da usina: mudam quando são cortados)
export function lockerMesh(open) { const mb = new MeshBuilder(); const g = hex(0x5a6a5e), dk = hex(0x2a2e2c); mb.setColor(g, 0.5); mb.box(M(0, 1.0, 0), 0.9, 2.0, 0.55, g); mb.setColor(dk, 0.5);
  if (open) { mb.box(M(0, 1.0, 0.27), 0.8, 1.9, 0.02, dk); mb.setColor(g, 0.5); mb.box(M(-0.42 - 0.38, 1.0, 0.65, 0, 1, 0, 0), 0.03, 1.9, 0.76, shade(g, 0.9)); }
  else { mb.box(M(0, 1.0, 0.28), 0.02, 1.9, 0.02, dk); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) mb.box(M(s * 0.22, 1.7 + k * 0.06, 0.28), 0.25, 0.02, 0.01, dk); mb.setColor(hex(0xb0b4b8), 0.4); mb.box(M(0.08, 1.05, 0.3), 0.06, 0.18, 0.06, hex(0xb0b4b8)); }
  mb.setColor(YEL, 0.9); mb.box(M(0, 1.92, 0.285), 0.86, 0.05, 0.01, YEL); return mb.build(); }
export function chestMesh(open) { const mb = new MeshBuilder(); const b = hex(0x4a5258), dk = hex(0x1e2224); mb.setColor(b, 0.5); mb.box(M(0, 0.32, 0), 1.3, 0.64, 0.8, b); mb.setColor(YEL, 0.9); mb.box(M(0, 0.2, 0.405), 1.3, 0.12, 0.01, YEL);
  mb.setColor(dk, 0.5); for (const s of [-1, 1]) mb.box(M(s * 0.5, 0.32, 0.41), 0.08, 0.6, 0.03, dk);
  if (open) { mb.setColor(dk, 0.5); mb.box(M(0, 0.64, 0), 1.2, 0.02, 0.7, dk); mb.setColor(b, 0.5); mb.box(M(0, 0.95, -0.42, 0, 1, -1.35, 0), 1.3, 0.08, 0.8, shade(b, 0.9)); }
  else { mb.setColor(b, 0.5); mb.box(M(0, 0.68, 0), 1.34, 0.08, 0.84, shade(b, 1.1)); mb.setColor(hex(0xb8bcc0), 0.4); mb.box(M(0, 0.45, 0.44), 0.16, 0.2, 0.06, hex(0xb8bcc0)); trefoil(mb, flatMap(M(0, 0.725, 0, 0, 1, -Math.PI / 2)), 0.3); }
  return mb.build(); }
export function doorMesh() { const mb = new MeshBuilder(); const st = hex(0x6a7074); mb.setColor(st, 0.5); mb.box(M(0.75, 1.15, 0), 1.5, 2.3, 0.1, st); mb.setColor(shade(st, 0.7), 0.5); for (const y of [0.4, 1.15, 1.9]) mb.box(M(0.75, y, 0.06), 1.4, 0.08, 0.03, shade(st, 0.7));
  mb.setColor(hex(0xc8a020), 0.5); mb.box(M(1.35, 1.1, 0.08), 0.12, 0.3, 0.06, hex(0xc8a020)); trefoil(mb, flatMap(M(0.75, 1.5, 0.07)), 0.35); trefoil(mb, flatMap(M(0.75, 1.5, -0.07, Math.PI)), 0.35); return mb.build(); }

// ---------- geração da usina (chamada pelo mundo) ----------
export function genNuclear(w, r, TOXIC) {
  const city = w.sites.find((s) => s.kind === 'city' && s.toxic), mil = w.sites.find((s) => s.kind === 'military' && s.toxic);
  const R = NP.R; let best = null;
  const milA = mil ? Math.atan2(mil.z - TOXIC.z, mil.x - TOXIC.x) : null; /* a usina fica do lado oposto da base militar */
  for (const relax of [0, 1]) { for (let k = 0; k < 64; k++) { const a = k / 64 * Math.PI * 2; if (milA !== null && Math.cos(a - milA) > (relax ? 0 : -0.6)) continue; for (let d = 400; d <= 540; d += 15) { const x = TOXIC.x + Math.cos(a) * d, z = TOXIC.z + Math.sin(a) * d;
    if (city) { const [lx, lz] = w.cityL(city, x, z); if (Math.max(Math.abs(lx), Math.abs(lz)) < city.half + R + (relax ? 0 : 25)) continue; }
    if (mil && Math.hypot(x - mil.x, z - mil.z) < mil.r + R + 30) continue; if (w.siteAt(x, z, R + 10)) continue;
    let lo = 1e9, hi = -1e9, bad = false; for (let q = 0; q < 25 && !bad; q++) { const rr = q ? (q % 2 ? R + 6 : R * 0.6) : 0, aa = q * 0.2618; const px = x + Math.cos(aa) * rr, pz = z + Math.sin(aa) * rr; const h = w.baseHeight(px, pz); if (h < 2.5 || h > 70) bad = true; lo = Math.min(lo, h); hi = Math.max(hi, h);
      if (w.onRoad(px, pz, relax ? 4 : 12) || w.inLake(px, pz, 15) || w.riverDist(px, pz)[0] < (relax ? 12 : 30)) bad = true; }
    if (bad) continue; const sc = hi - lo + Math.abs(d - 450) * 0.02; if (!best || sc < best.sc) best = { x, z, y: Math.max(3, (lo + hi) / 2), sc }; } } if (best) break; }
  if (!best) return null;
  const rot = Math.atan2(TOXIC.x - best.x, TOXIC.z - best.z); // a entrada fica virada para a cidade
  const st = { kind: 'nuclear', toxic: true, name: 'Usina Nuclear', x: best.x, z: best.z, y: best.y, r: R, rot, id: w.sites.length }; w.sites.push(st);
  w._idx('sites', st, st.x - R - 50, st.z - R - 50, st.x + R + 50, st.z + R + 50); (w.pads || (w.pads = [])).push({ x: st.x, z: st.z, y: st.y, R: R + 4 });
  const c = Math.cos(rot), s = Math.sin(rot), P = (lx, lz) => [st.x + lx * c + lz * s, st.z - lx * s + lz * c];
  const props = [], put = (kind, lx, lz, turn = 0, o = {}) => { const [x, z] = P(lx, lz); props.push({ kind, x, z, y: st.y, rot: rot + turn, site: 'nuclear', siteId: st.id, toxic: true, seed: Math.floor(r() * 1e6), ...o }); };
  put('ncool', -50, -45); put('ncool', 20, -60); put('nreact', -30, 25, Math.PI); put('nturb', 35, 15, Math.PI / 2); put('nstack', 65, -15);
  const GAL = [[-5, -5, 0], [5, 62, 0], [-72, 5, Math.PI / 2]]; for (const [gx, gz, gt] of GAL) put('galpao', gx, gz, gt);
  // muro externo fechado: só um trecho arrebentado (perto da rampa)
  { const n = 74, RW = NP.RW, ab = Math.asin(30 / RW); let bi = 0, bd = 9; for (let k = 0; k < n; k++) { const am = (k + 0.5) / n * Math.PI * 2, dd = Math.abs(Math.atan2(Math.sin(am - ab), Math.cos(am - ab))); if (dd < bd) { bd = dd; bi = k; } }
    for (let k = 0; k < n; k++) { const am = (k + 0.5) / n * Math.PI * 2, L = 2 * RW * Math.sin(Math.PI / n) + 0.25; put(k === bi ? 'nbreach' : 'nwall', Math.sin(am) * RW, Math.cos(am) * RW, am, { len: L, sym: k % 2 === 0 }); } } /* tangente ao círculo (antes ficava atravessado) */
  // grade interna (7 m, sem passagem); o prédio de entrada fica no lugar de um pedaço
  { const n = 62, RF = NP.RF; for (let k = 0; k < n; k++) { const am = (k + 0.5) / n * Math.PI * 2, lx = Math.sin(am) * RF, lz = Math.cos(am) * RF, L = 2 * RF * Math.sin(Math.PI / n) + 0.2; if (Math.abs(lx) < 4.5 + L / 2 && lz > 0) continue; put('nfence', lx, lz, am, { len: L }); }
    // os dois pedaços vizinhos ao prédio são encurtados até encostar nele
    for (const sd of [-1, 1]) { const x0 = sd * NP.ENT, x1 = sd * (Math.sin(Math.PI / n * 2) * RF); const xm = (x0 + x1) / 2, zm = Math.sqrt(RF * RF - xm * xm); put('nfence', xm, zm, 0, { len: Math.abs(x1 - x0) + 0.3 }); } }
  put('nentry', 0, NP.RF, 0); put('nramp', 0, NP.RF, 0);
  const W2 = (lx, lz, t = 0) => { const [x, z] = P(lx, lz); return { x, z, y: st.y, rot: rot + t }; };
  // armários e baús (só abrem com maçarico): dentro dos galpões e no pátio
  const lockers = [], chests = [];
  for (const [gx, gz, gt] of GAL) { const gc = Math.cos(gt), gs = Math.sin(gt), G = (lx, lz) => [gx + lx * gc + lz * gs, gz - lx * gs + lz * gc];
    for (const lx of [-12, -10.9]) { const [a, b] = G(lx, 10.3); lockers.push(W2(a, b, gt + Math.PI)); }
    for (const [lx, lz, yy] of [[11, 8, 0], [2, -8.5, 0], [-2, 8.5, 4.8]]) { const [a, b] = G(lx, lz); const o = W2(a, b, gt); o.y += yy; chests.push(o); } }
  for (const lx of [-25, -23.9, -22.8]) lockers.push(W2(lx, 57.4, 0)); for (const [lx, lz] of [[-12, 20], [-14, 10], [5, -30]]) chests.push(W2(lx, lz, 0.4));
  // salão das turbinas, prédio auxiliar e reator agora abertos: caixas nas estantes (loot) e mais baús de urânio
  const TU = (kx, kz) => [35 + kz, 15 - kx], RE = (kx, kz) => [-30 - kx, 25 - kz]; const loot = w.nukeLoot = [];
  const crate = (pl, kind, y, t) => { const [x, z] = P(pl[0], pl[1]); loot.push({ x, z, y: st.y + y, yFix: true, rot: rot + t, site: kind, siteId: st.id, toxic: true }); };
  for (const x0 of [-20, -8, 8]) for (const dx of [2, 6]) for (const y of [0.13, 1.23]) crate(TU(x0 + dx, -7.9), (x0 + dx) % 4 ? 'lab' : 'military', y, Math.PI / 2);
  for (const x0 of [-16, 6]) for (const dx of [2.5, 7.5]) for (const y of [0.13, 1.23]) crate(RE(x0 + dx, -15.2), dx > 5 ? 'military' : 'lab', y, Math.PI);
  for (const [gx, gz, gt] of GAL) { const gc = Math.cos(gt), gs = Math.sin(gt); for (const sz of [-3.5, 0.5]) for (const sx of [-6, -1, 4]) for (const y of [0.19, 1.34]) crate([gx + sx * gc + sz * gs, gz - sx * gs + sz * gc], sx > 0 ? 'military' : 'lab', y, gt); } /* prateleiras dos galpões: tudo looteável */
  for (const [f, kx, kz, t] of [[TU, 19, 5, Math.PI / 2], [TU, -19, 6, Math.PI / 2], [RE, -6, 6, Math.PI], [RE, 7, -8, Math.PI], [RE, -12, -27, Math.PI], [RE, 12, -27, Math.PI]]) { const [a, b] = f(kx, kz); chests.push(W2(a, b, t)); }
  const [dx, dz] = P(0, NP.RF + NP.ENT + 0.9), [hx, hz] = P(-0.75, NP.RF + NP.ENT); w.nukePlant = { door: { x: dx, z: dz, hx, hz, y: st.y + NP.LAND, rot }, lockers, chests, site: st };
  const fire = [], steam = []; { const [x, z] = P(-32, 26); fire.push({ x, y: st.y + 34, z, s: 2.4 }); }
  for (const [lx, lz] of [[-22, 47], [-36, 49], [-30, 43]]) { const [x, z] = P(lx, lz); fire.push({ x, y: st.y + 15, z, s: 1.4 }); }
  for (const [lx, lz] of [[-50, -45], [20, -60]]) { const [x, z] = P(lx, lz); steam.push({ x, y: st.y + COOL_H - 2, z }); }
  w.nuclear = { x: st.x, z: st.z, y: st.y, r: R, fire, steam };
  return props;
}
