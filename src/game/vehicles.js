// Veículos restauráveis: picape, sedã, hatch (RET), SUV e moto. No mapa ficam sem pneus e sem motor (a moto é só o chassi);
// o jogador monta no local (E → menu do veículo, arrastando peças), abastece com o galão e dirige.
import { MeshBuilder, M, hex, shade } from '../engine/mesh.js';
import { mat4, quat, clamp, damp, angleDiff } from '../engine/math.js';
import { ITEMS } from './items.js';
import { WATER } from './world.js';
import { MOTO_PARTS } from './moto_model.js';
import { CARS_GLB } from './cars_glb.js';
// ---- carros do pacote low poly (picape, sedã, hatch, SUV): carroceria por cor, capô separado e roda própria ----
const _b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); const _gc = {};
function glbData(type) { const D = CARS_GLB[type]; if (!D) return null; if (!_gc[type]) _gc[type] = { p: new Int16Array(_b64(D.pos).buffer), hm: _b64(D.hood), cols: [], w: new Int16Array(_b64(D.wheel.pos).buffer), wc: _b64(D.wheel.col) }; return _gc[type]; }
export const hasGlb = (type) => !!CARS_GLB[type];
// vidros do modelo: triângulos da cabine (acima da linha da janela) com a cor do vidro — desenhados à parte, transparentes
const GLASS_EXTRA = { suv: ['38,38,38'], pickup: ['22,22,22'] };
function glbGlassMask(type) { const G = glbData(type); if (G.gm) return G.gm; const D = CARS_GLB[type], T = VTYPES[type], P = G.p, c0 = G.cols[D.cmap[0]] || (G.cols[D.cmap[0]] = _b64(D.cols[D.cmap[0]])); const all = D.cols.map((x, i) => G.cols[i] || (G.cols[i] = _b64(x))); const ex = new Set(GLASS_EXTRA[type] || []); const m = new Uint8Array(D.tris);
  for (let t = 0; t < D.tris; t++) { const b = t * 9; const cy = (P[b + 1] + P[b + 4] + P[b + 7]) / 3000; if (cy < T.belt + 0.02 || cy > T.roof - 0.02) continue; const e1 = [P[b + 3] - P[b], P[b + 4] - P[b + 1], P[b + 5] - P[b + 2]], e2 = [P[b + 6] - P[b], P[b + 7] - P[b + 1], P[b + 8] - P[b + 2]]; const ny = e1[2] * e2[0] - e1[0] * e2[2], L = Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], ny, e1[0] * e2[1] - e1[1] * e2[0]) || 1; if (Math.abs(ny / L) > 0.85) continue;
    const r = c0[t * 3], g = c0[t * 3 + 1], bb = c0[t * 3 + 2]; if (!all.every((c) => c[t * 3] === r && c[t * 3 + 1] === g && c[t * 3 + 2] === bb)) continue; const tinted = g > r + 4 && bb > r + 4 && (r + g + bb) < 330; if (tinted || ex.has(r + ',' + g + ',' + bb)) m[t] = 1; }
  return (G.gm = m); }
export function glbCarMesh(type, colorIdx = 0, part = 'body') { const D = CARS_GLB[type], G = glbData(type); const vi = D.cmap[(colorIdx | 0) % D.cmap.length]; const col = G.cols[vi] || (G.cols[vi] = _b64(D.cols[vi]));
  const mb = new MeshBuilder(), P = G.p, V = (k) => [P[k] / 1000, P[k + 1] / 1000, P[k + 2] / 1000]; const wantHood = part === 'hood', GM = glbGlassMask(type);
  if (part === 'seams') return glbSeamMesh(type);
  for (let t = 0; t < D.tris; t++) { const inH = (G.hm[t >> 3] >> (7 - (t & 7))) & 1; if (wantHood !== !!inH) continue; if ((part === 'glass') !== !!GM[t]) continue; const b = t * 9; mb.flatTri(V(b), V(b + 3), V(b + 6), part === 'glass' ? [0.32, 0.42, 0.48] : [col[t * 3] / 255, col[t * 3 + 1] / 255, col[t * 3 + 2] / 255]); }
  return mb.build(); }
// divisórias das portas: linha escura sobre a lataria, cortando as faces laterais do modelo na frente/atrás de cada porta
function glbSeamMesh(type) { const D = CARS_GLB[type], G = glbData(type), T = VTYPES[type], P = G.p; const mb = new MeshBuilder(), K = [0.06, 0.06, 0.065]; const zs = [...new Set(doorSpans(type).flatMap((q) => [q.z0, q.z1]).map((z) => +z.toFixed(3)))];
  const yTop = T.belt + 0.01, yBot = 0.28; for (let t = 0; t < D.tris; t++) { const b = t * 9; const v = [0, 1, 2].map((i) => [P[b + i * 3] / 1000, P[b + i * 3 + 1] / 1000, P[b + i * 3 + 2] / 1000]); const e1 = v[1].map((x, i) => x - v[0][i]), e2 = v[2].map((x, i) => x - v[0][i]); let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const L = Math.hypot(...n) || 1; n = n.map((x) => x / L); if (Math.abs(n[0]) < 0.55) continue;
    for (const z of zs) { const pts = []; for (let i = 0; i < 3; i++) { const a = v[i], c = v[(i + 1) % 3]; if ((a[2] - z) * (c[2] - z) < 0) { const k = (z - a[2]) / (c[2] - a[2]); pts.push([a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, z]); } } if (pts.length !== 2) continue;
      let [p0, p1] = pts; if (p0[1] > p1[1]) [p0, p1] = [p1, p0]; if (p1[1] < yBot || p0[1] > yTop) continue; const cl = (p) => { const y = Math.max(yBot, Math.min(yTop, p[1])); const k = (y - p0[1]) / ((p1[1] - p0[1]) || 1); return [p0[0] + (p1[0] - p0[0]) * k, y, z]; }; const a = cl(p0), c = cl(p1); const o = 0.012, w = 0.014;
      const A = [a[0] + n[0] * o, a[1], a[2] - w], B = [a[0] + n[0] * o, a[1], a[2] + w], C2 = [c[0] + n[0] * o, c[1], c[2] + w], Dd = [c[0] + n[0] * o, c[1], c[2] - w]; mb.flatTri(A, B, C2, K); mb.flatTri(A, C2, Dd, K); mb.flatTri(A, C2, B, K); mb.flatTri(A, Dd, C2, K); } }
  return mb.build(); }
export function glbWheelMesh(type) { const D = CARS_GLB[type], G = glbData(type), P = G.w, C = G.wc; const mb = new MeshBuilder(); const V = (k) => [P[k] / 1000, P[k + 1] / 1000, P[k + 2] / 1000];
  for (let t = 0; t < D.wheel.n; t++) { const b = t * 9; mb.flatTri(V(b), V(b + 3), V(b + 6), [C[t * 3] / 255, C[t * 3 + 1] / 255, C[t * 3 + 2] / 255]); } return mb.build(); }
// ---------- moto do modelo (assets/models/moto_lowpoly.fbx) ----------
// grupos: chassi (fixo), frente que vira com o guidão, motor (só aparece instalado) e as duas rodas (giram no eixo)
const MOTO_AXLE = { F: [0, 0.3275, 0.775], R: [0, 0.3275, -0.725] };
const motoGroup = (n) => /^front_wheel/.test(n) ? 'wF' : /^rear_wheel/.test(n) ? 'wR' : /^(handlebar|left_grip|right_grip|steering_crown|left_fork|right_fork|angular_front_headlight_shell|headlight_lens|front_red_fender)$/.test(n) ? 'bars' : /^(engine_|exhaust_)/.test(n) ? 'engine' : 'body';
// tanque de moto: corpo em gota (largo e alto no meio, afinando para o banco e para a frente), tampa de combustível em cima
function motoTank(mb, C, o) { const z0 = -0.13, z1 = 0.6, NS = 14, NA = 18, rings = [];
  for (let i = 0; i <= NS; i++) { const t = i / NS, z = z0 + (z1 - z0) * t; const w = 0.075 + 0.12 * Math.sin(Math.PI * (0.12 + 0.78 * t)), h = 0.06 + 0.1 * Math.sin(Math.PI * (0.08 + 0.84 * t)), cy = 0.75 + 0.07 * t; const ring = [];
    for (let k = 0; k < NA; k++) { const a = (k / NA) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); const y = cy + (sa > 0 ? h * sa : h * 0.55 * sa), x = w * ca * (sa < 0 ? 0.92 : 1); const n = [ca / w, (sa > 0 ? sa / h : sa / (h * 0.55)), 0]; const l = Math.hypot(...n) || 1; ring.push(mb.vert([x - o[0], y - o[1], z - o[2]], [n[0] / l, n[1] / l, n[2] / l], C)); }
    rings.push({ ring, z, cy }); }
  mb.setColor(C, PL); for (let i = 0; i < NS; i++) { const A = rings[i].ring, B = rings[i + 1].ring; for (let k = 0; k < NA; k++) { const k2 = (k + 1) % NA; mb.tri(A[k], B[k], B[k2]); mb.tri(A[k], B[k2], A[k2]); mb.tri(A[k], B[k2], B[k]); mb.tri(A[k], A[k2], B[k2]); } }
  for (const [R, sg] of [[rings[0], -1], [rings[NS], 1]]) { const c = mb.vert([-o[0], R.cy - o[1], R.z - o[2]], [0, 0, sg], C); for (let k = 0; k < NA; k++) { const k2 = (k + 1) % NA; mb.tri(c, R.ring[k], R.ring[k2]); mb.tri(c, R.ring[k2], R.ring[k]); } }
  const D = hex(0x2a2a2c); mb.setColor(D, 0.4); mb.cylinder(M(0 - o[0], 0.905 - o[1], 0.24 - o[2]), 0.035, 0.035, 0.025, 12, D); }
function motoModelMesh(group, colorIdx, origin = [0, 0, 0]) { const mb = new MeshBuilder(); const C = hex(VCOLORS[colorIdx] || VCOLORS[3]);
  if (group === 'body') motoTank(mb, C, origin); /* tanque de verdade (gota arredondada) no lugar do tanque quadrado */
  for (const q of MOTO_PARTS) { if (motoGroup(q.n) !== group || q.n === 'angular_red_fuel_tank' || q.n === 'tank_lower_red_panel') continue; const [r, g, b] = q.c; let col = [r / 255, g / 255, b / 255], f = MT;
    if (r > 200 && g < 60) { col = C; f = PL; } else if (r > 160 && g < 40) { col = shade(C, 0.78); f = PL; } // vermelho do modelo vira a cor da moto
    else if (/tire|grip|seat/.test(q.n)) f = RB; else if (/lens/.test(q.n)) { col = [0.95, 0.92, 0.8]; f = 0.02; }
    mb.setColor(col, f); const V = (i) => [q.v[i * 3] - origin[0], q.v[i * 3 + 1] - origin[1], q.v[i * 3 + 2] - origin[2]]; const two = q.i.length <= 6; // placas finas (carenagens): dos dois lados
    for (let t = 0; t + 2 < q.i.length; t += 3) { const a = V(q.i[t]), b2 = V(q.i[t + 1]), c = V(q.i[t + 2]); mb.flatTri(a, b2, c, col); if (two) mb.flatTri(a, c, b2, col); } }
  return mb.build(); }
export function motoWheelMesh(which) { return motoModelMesh(which === 'F' ? 'wF' : 'wR', 3, MOTO_AXLE[which]); }

export const VCOLORS = [0x2a90d8, 0x4caf3a, 0xf0b820, 0xe0302a];
export const VCOLOR_NAMES = ['azul', 'verde', 'amarela', 'vermelha'];
export const VTYPES = {
  pickup: { name: 'Picape', L: 5.2, W: 1.86, wr: 0.4, clear: 0.42, belt: 1.14, roof: 1.86, cab: [-1.0, 1.0], hood: [1.05, 2.5], bed: [-2.5, -1.05], wf: 1.7, wb: -1.62, max: 24, acc: 6.5, tank: 65, km: 380, wheels: 4, tire: 'tire_pickup', engine: 'engine' },
  sedan: { name: 'Sedã', L: 4.4, W: 1.76, wr: 0.34, clear: 0.32, belt: 0.98, roof: 1.44, cab: [-1.3, 0.68], hood: [0.72, 2.14], trunk: true, wf: 1.38, wb: -1.34, max: 27, acc: 7.5, tank: 45, km: 430, wheels: 4, tire: 'tire_sedan', engine: 'engine' },
  hatch: { name: 'Hatch', L: 3.95, W: 1.72, wr: 0.33, clear: 0.32, belt: 0.98, roof: 1.5, cab: [-1.8, 0.56], hood: [0.62, 1.92], wf: 1.24, wb: -1.24, max: 26, acc: 7.8, tank: 40, km: 460, wheels: 4, tire: 'tire_hatch', engine: 'engine' },
  suv: { name: 'SUV', L: 4.6, W: 1.88, wr: 0.4, clear: 0.42, belt: 1.14, roof: 1.88, cab: [-2.22, 0.56], hood: [0.62, 2.24], rack: true, wf: 1.45, wb: -1.45, max: 24, acc: 6.8, tank: 60, km: 360, wheels: 4, tire: 'tire_suv', engine: 'engine' },
  moto: { name: 'Moto', L: 2.1, W: 0.76, wr: 0.33, clear: 0.3, wf: 0.775, wb: -0.725, max: 23, acc: 4.6, /* mais perto da realidade: até ~83 km/h, arrancada mais lenta */ tank: 12, km: 700, wheels: 2, tire: 'mototire', engine: 'motoengine', moto: true },
};
for (const k in CARS_GLB) { const T = VTYPES[k], D = CARS_GLB[k]; if (!T) continue; Object.assign(T, { glb: true, wr: D.wr, wf: D.wf, wb: D.wb, W: D.W, roof: D.H, hood: [D.hoodPivot[0], T.L / 2], hoodY: D.hoodPivot[1], seatDy: -0.16 }); } // medidas do modelo (rodas no lugar certo)
// porta-malas: espaço de cada veículo (cada espaço da grade = 10 de espaço); moto só com a bolsa
export const TRUNK = { suv: 650, hatch: 300, sedan: 500, pickup: 750, moto: 150 };
export const trunkSlots = (v) => (v.type === 'moto' && !v.bag ? 0 : Math.round(TRUNK[v.type] / 10));
// tampa do porta-malas (origem na dobradiça): sedã deitada, hatch/SUV em pé (dobradiça no teto), picape tampa traseira (dobradiça embaixo)
export function trunkLidMesh(type, colorIdx) { const T = VTYPES[type], mb = new MeshBuilder(); const C = hex(VCOLORS[colorIdx] || VCOLORS[0]), GL = hex(0x1c2630), DK = hex(0x2c2e32), RD = hex(0xc02018); const W = T.W - 0.14;
  if (type === 'sedan') { const l = T.cab[0] + T.L / 2 - 0.05; mb.setColor(C, PL); mb.box(M(0, -0.03, -l / 2), W, 0.06, l, C); mb.setColor(DK, RB); mb.box(M(0, -0.1, -l + 0.02), W * 0.5, 0.08, 0.03, DK); }
  else if (type === 'pickup') { const h = T.belt - T.clear - 0.2; mb.setColor(C, PL); mb.box(M(0, h / 2, 0), W, h, 0.06, C); mb.setColor(DK, RB); mb.box(M(0, h - 0.08, -0.04), 0.3, 0.05, 0.02, DK); }
  else { const h = T.roof - T.belt + 0.25; mb.setColor(C, PL); mb.box(M(0, -h / 2, 0), W, h, 0.06, C); mb.setColor(GL, MT); mb.box(M(0, -h * 0.35, -0.035), W - 0.2, h * 0.45, 0.02, GL); for (const sx of [-1, 1]) { mb.setColor(RD, 0.02); mb.box(M(sx * (W / 2 - 0.1), -h * 0.85, -0.04), 0.14, 0.12, 0.02, RD); } }
  return mb.build(); }
export function motoBagMesh() { const mb = new MeshBuilder(); const L = hex(0x6a4428), D = hex(0x3e2616), B = hex(0xb8bcc0); for (const s of [-1, 1]) { mb.setColor(L, 0.7); mb.roundBox(M(s * 0.25, 0.55, -0.55), 0.16, 0.3, 0.42, L, 0.04, 2); mb.setColor(D, 0.7); mb.box(M(s * 0.335, 0.62, -0.55), 0.02, 0.18, 0.3, D); mb.setColor(B, 0.5); mb.box(M(s * 0.34, 0.7, -0.55), 0.01, 0.04, 0.05, B); } mb.setColor(D, 0.7); mb.box(M(0, 0.86, -0.55), 0.5, 0.03, 0.08, D); return mb.build(); }
// porta do motorista (aparece abrindo ao entrar/sair); origem na dobradiça da frente, porta vai para trás (−Z)
export function doorMesh(type, colorIdx) { const T = VTYPES[type], mb = new MeshBuilder(); const C = hex(VCOLORS[colorIdx] || VCOLORS[0]), GL = hex(0x2a3a48), DK = hex(0x2c2e32); const len = type === 'pickup' ? 1.05 : 1.0, hb = T.belt - T.clear - 0.14, hg = T.roof - T.belt - 0.08;
  mb.setColor(C, PL); mb.box(M(0.03, hb / 2, -len / 2), 0.06, hb, len, C); mb.setColor(DK, RB); mb.box(M(-0.01, hb / 2, -len / 2), 0.02, hb - 0.1, len - 0.1, DK); mb.box(M(0.07, hb - 0.12, -len + 0.18), 0.03, 0.03, 0.14, DK);
  mb.setColor(C, PL); mb.box(M(0.03, hb + hg / 2, -0.04), 0.05, hg, 0.06, C); mb.box(M(0.03, hb + hg - 0.03, -len / 2), 0.05, 0.05, len, C); mb.setColor(GL, MT); mb.box(M(0.03, hb + hg / 2, -len / 2), 0.02, hg - 0.06, len - 0.1, GL);
  return mb.build(); }
export const vName = (v) => `${VTYPES[v.type].name} ${VCOLOR_NAMES[v.color] || ''}`.trim();
const ST = 0.93, MT = 0.5, RB = 0.7, FB = 0.83, PL = 0.86;

// ---------------- malhas ----------------
// construtor que só guarda os vidros (cor GL): o vidro é desenhado à parte, transparente
const GLC = hex(0x1c2630);
class GlassSplit extends MeshBuilder { constructor(keepGlass) { super(); this.kg = keepGlass; } setColor(c, f) { this._isG = c[0] === GLC[0] && c[1] === GLC[1] && c[2] === GLC[2]; return super.setColor(c, f); } get _on() { return this.kg ? this._isG : !this._isG; }
  box(...a) { if (this._on) return super.box(...a); } roundBox(...a) { if (this._on) return super.roundBox(...a); } cylinder(...a) { if (this._on) return super.cylinder(...a); } tri(...a) { if (this._on) return super.tri(...a); } }
function boxB(mb, x, y0, z, sx, sy, sz, c, f = PL) { mb.setColor(c, f); mb.box(M(x, y0 + sy / 2, z), sx, sy, sz, c); }
// carroceria sem capô (o capô é desenhado à parte: só aparece com o motor instalado)
// portas de cada carro (z local de cada vão): hatch só tem as 2 da frente; sedã, SUV e picape cabine dupla têm 4
export function doorSpans(type) { const T = VTYPES[type]; if (!T || T.moto) return [];
  if (T.glb) { /* modelos novos: portas medidas pelas rodas e pelo para-brisa (hatch tem só 2 portas) */ const z1 = Math.min(T.wf - T.wr - 0.08, T.cab[1] + 0.25), two = type === 'hatch', z0 = z1 - (two ? 1.3 : 1.02), zr = Math.max(T.wb + T.wr * 0.3, z0 - 0.9);
    if (two) return [{ key: 'doorR', side: 1, z0, z1, driver: true }, { key: 'doorL', side: -1, z0, z1 }];
    return [{ key: 'doorR', side: 1, z0, z1, driver: true }, { key: 'doorL', side: -1, z0, z1 }, { key: 'doorRR', side: 1, z0: zr, z1: z0 }, { key: 'doorRL', side: -1, z0: zr, z1: z0 }]; }
  const cab = T.cab; const d = type === 'pickup' ? [cab[0] + 0.05, (cab[0] + cab[1]) / 2, cab[1] + 0.1] : [cab[0] + (type === 'hatch' ? 0.55 : 0.2), (cab[0] + cab[1]) / 2 - 0.1, cab[1] + 0.12];
  if (type === 'hatch') return [{ key: 'doorR', side: 1, z0: d[0], z1: d[2], driver: true }, { key: 'doorL', side: -1, z0: d[0], z1: d[2] }];
  return [{ key: 'doorR', side: 1, z0: d[1], z1: d[2], driver: true }, { key: 'doorL', side: -1, z0: d[1], z1: d[2] }, { key: 'doorRR', side: 1, z0: d[0], z1: d[1] }, { key: 'doorRL', side: -1, z0: d[0], z1: d[1] }]; }
const cut = (a, b, holes) => { let segs = [[a, b]]; for (const [h0, h1] of holes) { const out = []; for (const [x, y] of segs) { if (h1 <= x || h0 >= y) { out.push([x, y]); continue; } if (h0 > x) out.push([x, h0]); if (h1 < y) out.push([h1, y]); } segs = out; } return segs.filter(([x, y]) => y - x > 0.02); };
export function carBodyMesh(type, colorIdx, part = 'body', gone = null) { gone = gone || {};
  const glassOnly = part === 'glass'; const T = VTYPES[type], mb = new GlassSplit(glassOnly); const C = hex(VCOLORS[colorIdx] || VCOLORS[0]), Cd = shade(C, 0.82), DK = hex(0x2c2e32), BK = hex(0x18191b), GL = hex(0x1c2630), LT = hex(0xf2f0e6), RD = hex(0xc02018), GY = hex(0x6a6e74);
  const { L, W, clear: c0, belt, roof, cab } = T; const hw = W / 2, hl = L / 2; const B = (x, y0, z, sx, sy, sz, c, f) => boxB(mb, x, y0, z, sx, sy, sz, c, f);
  // assoalho, saias e para-choques escuros
  B(0, c0, 0, W - 0.12, 0.14, L - 0.3, BK, RB);
  for (const s of [-1, 1]) B(s * (hw - 0.02), c0 + 0.08, 0, 0.06, 0.18, L - 0.9, DK, RB);
  B(0, c0 + 0.02, hl - 0.08, W + 0.04, 0.26, 0.22, DK, RB); B(0, c0 + 0.02, -hl + 0.08, W + 0.04, 0.26, 0.22, DK, RB);
  // laterais e pontas na cor do carro
  const SP = doorSpans(type); for (const s of [-1, 1]) { for (const [a, b] of cut(-hl + 0.16, hl - 0.16, SP.filter((q) => q.side === s && gone[q.key]).map((q) => [q.z0, q.z1]))) B(s * (hw - 0.05), c0 + 0.24, (a + b) / 2, 0.08, belt - c0 - 0.24, b - a, C); // lateral: sem a porta (caiu/arrancada) fica o vão aberto e dá para ver dentro
    // vincos de porta e maçanetas
    const doors = type === 'pickup' ? [cab[0] + 0.05, (cab[0] + cab[1]) / 2, cab[1] + 0.1] : [cab[0] + (type === 'hatch' ? 0.55 : 0.2), (cab[0] + cab[1]) / 2 - 0.1, cab[1] + 0.12];
    for (const z of doors) B(s * (hw - 0.005), c0 + 0.3, z, 0.012, belt - c0 - 0.34, 0.015, Cd);
    for (const z of [doors[0] + 0.35, doors[1] + 0.35]) B(s * (hw + 0.005), belt - 0.22, z, 0.02, 0.04, 0.14, DK, MT);
    // para-lamas escuros (alargadores) sobre as rodas + disco de freio (aparece sem roda)
    for (const z of [T.wf, T.wb]) { B(s * (hw + 0.01), c0 + T.wr * 0.95, z, 0.06, 0.12, T.wr * 2 + 0.3, DK, RB); for (const dz of [-1, 1]) B(s * (hw + 0.01), c0 + 0.05, z + dz * (T.wr + 0.12), 0.06, T.wr * 0.95, 0.08, DK, RB);
      B(s * (hw - 0.2), T.wr - 0.14, z, 0.06, 0.28, 0.28, GY, MT); B(s * (hw - 0.28), c0 + 0.05, z, 0.12, T.wr * 0.9, T.wr * 1.6, BK, RB); }
    // retrovisor
    B(s * (hw + 0.1), belt + 0.04, cab[1] - 0.4, 0.14, 0.12, 0.08, C); }
  // frente: grade, faróis; traseira: lanternas
  B(0, c0 + 0.24, hl - 0.1, W - 0.1, belt - c0 - 0.26, 0.16, C); B(0, c0 + 0.32, hl - 0.005, W * 0.46, 0.24, 0.02, BK, MT);
  for (let k = 0; k < 3; k++) B(0, c0 + 0.36 + k * 0.07, hl + 0.005, W * 0.42, 0.02, 0.01, GY, MT);
  for (const s of [-1, 1]) { B(s * (hw - 0.28), c0 + 0.38, hl, 0.36, 0.16, 0.03, LT, MT); B(s * (hw - 0.12), c0 + 0.3, hl + 0.01, 0.1, 0.06, 0.02, hex(0xf0a020), MT);
    B(s * (hw - 0.2), c0 + 0.42, -hl + 0.005, 0.26, 0.14, 0.03, RD, MT); }
  B(0, c0 + 0.24, -hl + 0.1, W - 0.1, belt - c0 - 0.26, 0.16, C);
  // cofre do motor (escuro) e parede corta-fogo
  B(0, c0 + 0.14, (T.hood[0] + hl - 0.2) / 2, W - 0.26, belt - c0 - 0.3, hl - 0.2 - T.hood[0], hex(0x141516), RB);
  B(0, c0 + 0.14, T.hood[0] - 0.02, W - 0.2, belt - c0 - 0.1, 0.06, BK, RB);
  // corpo sob a cabine (fechado) e porta-malas / caçamba
  const zr0 = T.bed ? T.bed[1] + 0.05 : -hl + 0.2; { const ca = T.cab[0] + (type === 'sedan' ? 0.5 : 0.12), cb = T.cab[1] - 0.55; // cabine oca por dentro (dá para ver os bancos, o volante e os pedais pelo vão da porta)
    if (ca > zr0) B(0, c0 + 0.14, (zr0 + ca) / 2, W - 0.2, belt - c0 - 0.14, ca - zr0, C); B(0, c0 + 0.14, (cb + T.hood[0]) / 2, W - 0.2, belt - c0 - 0.14, T.hood[0] - cb, C);
    B(0, c0 + 0.12, (ca + cb) / 2, W - 0.2, 0.06, cb - ca, hex(0x232427), FB); for (const sx of [-1, 1]) B(sx * (W / 2 - 0.14), c0 + 0.18, (ca + cb) / 2, 0.04, belt - c0 - 0.2, cb - ca, hex(0x2c2b2a), FB);
    B(0, c0 + 0.18, (ca + cb) / 2, 0.22, 0.22, (cb - ca) * 0.7, hex(0x1d1e20), RB); // console central
    const px = (W - 0.16) * 0.24; for (const [dx, w2] of [[-0.12, 0.07], [0.02, 0.07], [0.14, 0.05]]) { mb.setColor(hex(0x3a3c40), MT); mb.box(M(px + dx, c0 + 0.32, cb - 0.06, 0, 1, -0.6), w2, 0.12, 0.02, hex(0x3a3c40)); } } // pedais
  if (T.bed) { B(0, c0 + 0.14, (T.bed[0] + T.bed[1]) / 2, W - 0.2, 0.3, T.bed[1] - T.bed[0], BK, RB); for (const s of [-1, 1]) B(s * (hw - 0.12), c0 + 0.44, (T.bed[0] + T.bed[1]) / 2, 0.06, belt - c0 - 0.44, T.bed[1] - T.bed[0], DK, RB); B(0, belt - 0.03, T.bed[0] + 0.05, W - 0.08, 0.05, 0.12, C); for (const s of [-1, 1]) B(s * (hw - 0.04), belt - 0.03, (T.bed[0] + T.bed[1]) / 2, 0.1, 0.05, T.bed[1] - T.bed[0], C); }
  else B(0, belt - 0.06, (cab[0] - hl) / 2 + 0.1, W - 0.1, 0.06, -hl - cab[0] + 0.2, C);
  // cabine na cor do carro com vidros escuros: para-brisa e vidro traseiro inclinados, janelas laterais com colunas
  const zf = cab[1], zb = cab[0], rk = 0.55, cw = W - 0.16, rb = type === 'sedan' ? 0.5 : 0.12, h = roof - belt;
  // cabine oca (dá para ver o motorista pelo vidro): bancos, painel e volante
  { const DKI = hex(0x2a2b2f), SEAT = hex(0x3a3633); const zs = (zb + rb + zf - rk) / 2; mb.setColor(DKI, RB); mb.box(M(0, belt - 0.02, zf - rk - 0.12), cw - 0.06, 0.16, 0.3, DKI); // painel
    for (const sx of [-1, 1]) { mb.setColor(SEAT, FB); mb.box(M(sx * cw * 0.24, c0 + 0.38, zs + 0.15), cw * 0.38, 0.12, 0.5, SEAT); mb.box(M(sx * cw * 0.24, c0 + 0.62, zs - 0.12, 0, 1, -0.15), cw * 0.38, 0.55, 0.12, SEAT); }
    if (zf - zb > 1.6) { mb.setColor(SEAT, FB); mb.box(M(0, c0 + 0.38, zb + rb + 0.35), cw - 0.1, 0.12, 0.45, SEAT); mb.box(M(0, c0 + 0.62, zb + rb + 0.12), cw - 0.1, 0.5, 0.1, SEAT); }
    mb.setColor(hex(0x1a1a1c), RB); mb.cylinder(M(cw * 0.24, belt + 0.05, zf - rk - 0.28, 0, 1, 1.1), 0.17, 0.17, 0.03, 10, hex(0x1a1a1c)); }
  const slab = (z0, z1, front) => { const run = Math.abs(z1 - z0), len = Math.hypot(run, h), ang = Math.atan2(h, run) * (front ? 1 : -1); const zc = (z0 + z1) / 2;
    mb.setColor(C, PL); for (const sx of [-1, 1]) mb.box(M(sx * (cw / 2 - 0.055), belt + h / 2, zc, 0, 1, ang), 0.11, 0.06, len, C); mb.box(M(0, belt + h / 2, zc, 0, 1, ang), cw, 0.06, 0.1, C); if (!(front ? gone.gWS : gone.gBK)) mb.setColor(GL, MT), mb.box(M(0, belt + h / 2, zc, 0, 1, ang), cw - 0.22, 0.075, len - 0.18, GL);
    // preenche o triângulo abaixo do vidro (lateral da cabine)
    mb.setColor(C, PL); for (const sd of [-1, 1]) { const x = sd * cw / 2, zl = front ? Math.max(z0, z1) : Math.min(z0, z1), zh = front ? Math.min(z0, z1) : Math.max(z0, z1); const a0 = mb.vert([x, belt, zl], [sd, 0, 0], C), a1 = mb.vert([x, belt, zh], [sd, 0, 0], C), a2 = mb.vert([x, roof, zh], [sd, 0, 0], C);
      const b0 = mb.vert([x, belt, zl], [-sd, 0, 0], C), b1 = mb.vert([x, belt, zh], [-sd, 0, 0], C), b2 = mb.vert([x, roof, zh], [-sd, 0, 0], C); mb.tri(a0, a1, a2); mb.tri(b0, b2, b1); } };
  slab(zf + 0.02, zf - rk, true); if (type === 'sedan') slab(zb, zb + rb, false); else if (!gone.gBK) { B(0, belt + 0.1, zb + 0.03, cw - 0.24, h - 0.22, 0.04, GL, MT); }
  B(0, roof - 0.05, (zb + rb * 0.6 + zf - rk * 0.6) / 2, cw - 0.02, 0.06, zf - rk * 0.6 - zb - rb * 0.6, C); // teto
  // janelas laterais (escuras) separadas pelas colunas
  const wz0 = zb + rb + 0.1, wz1 = zf - rk - 0.04; const cols = type === 'pickup' ? [(wz0 + wz1) / 2] : type === 'sedan' ? [(wz0 + wz1) / 2 + 0.1] : [(wz0 + wz1) / 2 + 0.15, wz0 + 0.45];
  for (const sd of [-1, 1]) { const x = sd * (cw / 2 + 0.006); for (const [a, b] of cut(wz0, wz1, SP.filter((q) => q.side === sd && (gone[q.key] || gone['g' + q.key])).map((q) => [q.z0, q.z1]))) B(x, belt + 0.07, (a + b) / 2, 0.02, h - 0.2, b - a, GL, MT); for (const z of cols) B(x + sd * 0.004, belt + 0.05, z, 0.02, h - 0.14, 0.1, C); B(x, belt - 0.01, (zb + zf) / 2, 0.03, 0.05, zf - zb, Cd); }
  if (T.rack) { for (const s of [-1, 1]) { B(s * (cw / 2 - 0.12), roof + 0.02, (zb + zf) / 2, 0.05, 0.06, zf - zb - 0.6, BK, MT); for (const z of [zb + 0.4, zf - 0.6]) B(s * (cw / 2 - 0.12), roof, z, 0.05, 0.04, 0.05, BK, MT); }
    for (const z of [zb + 0.6, (zb + zf) / 2, zf - 0.8]) B(0, roof + 0.05, z, cw - 0.2, 0.03, 0.04, BK, MT); }
  return mb.build();
}
export function carHoodMesh(type, colorIdx) { const T = VTYPES[type], mb = new MeshBuilder(); const C = hex(VCOLORS[colorIdx] || VCOLORS[0]); const z0 = T.hood[0], z1 = T.L / 2 - 0.05;
  mb.setColor(C, PL); mb.box(M(0, T.belt - 0.03, (z0 + z1) / 2, 0, 1, 0.04), T.W - 0.08, 0.06, z1 - z0, C); mb.setColor(shade(C, 0.82), PL); mb.box(M(0, T.belt + 0.005, (z0 + z1) / 2, 0, 1, 0.04), 0.4, 0.015, z1 - z0 - 0.2, shade(C, 0.82)); return mb.build(); }
// compartimento do motor (aparece com o capô aberto): bloco do motor, bateria, radiador e mangueiras
export function engineBayMesh(type, engine, bat) { const T = VTYPES[type], mb = new MeshBuilder(); const zc = (T.hood[0] + T.hood[1]) / 2, y0 = T.clear + 0.15, top = T.belt - 0.08;
  mb.setColor(hex(0x1a1b1d), 0.9); mb.box(M(0, y0 + 0.02, zc), T.W - 0.3, 0.04, T.hood[1] - T.hood[0] - 0.1, hex(0x1a1b1d));
  if (engine) { mb.setColor(hex(0x5a5e64), 0.4); mb.box(M(0, (y0 + top) / 2, zc - 0.05), 0.62, top - y0 - 0.05, 0.55, hex(0x5a5e64)); mb.setColor(hex(0x2a2c30), 0.5); mb.box(M(0, top - 0.04, zc - 0.05), 0.55, 0.06, 0.45, hex(0x2a2c30)); for (let i = 0; i < 4; i++) mb.cylinder(M(-0.18 + i * 0.12, top, zc - 0.05), 0.03, 0.03, 0.05, 6, hex(0x8a2a1c)); }
  if (bat) { mb.setColor(hex(0x1c1c1e), 0.6); mb.box(M(-T.W / 2 + 0.38, y0 + 0.2, zc + 0.15), 0.3, 0.24, 0.22, hex(0x1c1c1e)); mb.setColor(hex(0xc23a2a), 0.5); mb.box(M(-T.W / 2 + 0.3, y0 + 0.34, zc + 0.15), 0.05, 0.04, 0.05, hex(0xc23a2a)); }
  mb.setColor(hex(0x3a4044), 0.4); mb.box(M(0, (y0 + top) / 2, T.hood[1] - 0.12), T.W - 0.5, top - y0, 0.06, hex(0x3a4044)); mb.setColor(hex(0x111111), 0.8); mb.cylinder(M(0.3, y0 + 0.25, zc + 0.2, 0, 1, Math.PI / 2), 0.035, 0.035, 0.4, 6, hex(0x111111)); return mb.build(); }
export function wheelMesh(r = 0.35, w = 0.24) { const mb = new MeshBuilder(); const RZ = Math.PI / 2; const t = hex(0x1c1c1e), rim = hex(0x8a8e94), hub = hex(0x4a4e54);
  mb.setColor(t, RB); mb.cylinder(M(-w / 2, 0, 0, 0, 1, 0, -RZ), r, r, w, 14, t); mb.setColor(rim, MT); mb.cylinder(M(-w / 2 - 0.004, 0, 0, 0, 1, 0, -RZ), r * 0.62, r * 0.62, w + 0.008, 10, rim);
  mb.setColor(hub, MT); mb.cylinder(M(-w / 2 - 0.01, 0, 0, 0, 1, 0, -RZ), r * 0.2, r * 0.2, w + 0.02, 8, hub); for (let k = 0; k < 5; k++) { const a = k * 1.2566; mb.box(M(w / 2 + 0.002, Math.sin(a) * r * 0.36, Math.cos(a) * r * 0.36, 0, 1, a), 0.012, r * 0.4, 0.06, hub); mb.box(M(-w / 2 - 0.002, Math.sin(a) * r * 0.36, Math.cos(a) * r * 0.36, 0, 1, a), 0.012, r * 0.4, 0.06, hub); }
  return mb.build(); }
// moto: chassi (quadro, garfo, tanque, carenagens, banco) — rodas e motor à parte
export function motoBodyMesh(colorIdx) { return motoModelMesh('body', colorIdx); }
export const MOTO_PIVOT = [0, 0.7975, 0.59], MOTO_RAKE = 0.48;
export function motoBarsMesh(colorIdx) { return motoModelMesh('bars', colorIdx, MOTO_PIVOT); }
export function motoEngineMesh() { return motoModelMesh('engine', 3); }
export function jerrycanMesh() { const mb = new MeshBuilder(); const R = hex(0xb02218); mb.setColor(R, PL); mb.roundBox(M(0, -0.22, 0), 0.32, 0.42, 0.14, R, 0.02, 1); mb.setColor(shade(R, 0.8), PL); mb.box(M(0, -0.22, 0.075), 0.2, 0.3, 0.01, shade(R, 0.8)); mb.box(M(0, -0.22, -0.075), 0.2, 0.3, 0.01, shade(R, 0.8));
  mb.setColor(hex(0x2a2a2a), MT); mb.box(M(0, 0.02, 0), 0.16, 0.04, 0.05, hex(0x2a2a2a)); mb.cylinder(M(0.12, -0.02, 0, 0, 1, 0, -0.5), 0.025, 0.025, 0.1, 8, hex(0x3a3a3a)); return mb.build(); }
// posto de combustível (frente +Z para a estrada): cobertura com colunas, 2 bombas, lojinha e placa
export function gasStationMesh() { const mb = new MeshBuilder(); const W = hex(0xeeeeec), R = hex(0xd02a20), G = hex(0x8a8e92), DK = hex(0x22252a), GL = hex(0x1c2630), Y = hex(0xf0c020); const B = (x, y0, z, sx, sy, sz, c, f) => boxB(mb, x, y0, z, sx, sy, sz, c, f);
  B(0, -0.4, 1, 13, 0.5, 11, hex(0x9a988f), ST); // pátio de concreto
  for (const [x, z] of [[-4.5, 3.5], [4.5, 3.5], [-4.5, -1.5], [4.5, -1.5]]) { B(x, 0.1, z, 0.35, 4.6, 0.35, W); B(x, 0.1, z, 0.45, 0.4, 0.45, R); }
  B(0, 4.7, 1, 11.5, 0.6, 7.5, W); B(0, 4.6, 1, 11.6, 0.25, 7.6, R); B(0, 5.3, 1, 11.4, 0.08, 7.4, G, MT);
  for (const z of [1]) for (const x of [-2, 2]) { B(x, 0.1, z, 1.3, 0.3, 2.6, hex(0xd8d4ca), ST); B(x, 0.4, z, 0.7, 1.6, 0.45, R); B(x, 1.4, z + 0.235, 0.5, 0.35, 0.02, DK, MT); B(x, 1.48, z + 0.245, 0.4, 0.12, 0.01, hex(0x5ad05a), MT); B(x + 0.28, 0.9, z + 0.2, 0.06, 0.4, 0.06, DK, RB); B(x, 2.0, z, 0.72, 0.18, 0.47, W); }
  // lojinha
  B(0, 0.1, -6.5, 8, 3.4, 5, W); B(0, 3.5, -6.5, 8.3, 0.3, 5.3, R); B(0, 0.1, -3.99, 2.2, 2.4, 0.04, GL, MT); for (const x of [-2.6, 2.6]) B(x, 0.9, -3.99, 1.8, 1.4, 0.04, GL, MT); B(0, 2.65, -3.97, 3.6, 0.6, 0.04, Y, PL);
  // placa alta com preços
  B(5.8, 0, 5.6, 0.3, 6.5, 0.3, G, MT); B(5.8, 6.4, 5.6, 1.8, 2.2, 0.3, R); B(5.8, 7.9, 5.75, 1.4, 0.4, 0.02, W); for (let k = 0; k < 3; k++) B(5.8, 6.7 + k * 0.4, 5.76, 1.2, 0.28, 0.02, DK, MT);
  return mb.build(); }
export const GAS_PUMPS = [[-2, 1.45], [2, 1.45]]; // pontos locais das bombas (lado da frente)
export function gasStationColliders(p) { const c = Math.cos(p.rot), s = Math.sin(p.rot); const L = (lx, lz) => [p.x + lx * c + lz * s, p.z - lx * s + lz * c]; const out = [];
  const box = (lx, lz, hx, hz, h) => { const [x, z] = L(lx, lz); out.push({ type: 'box', x, z, hx, hz, rot: p.rot, y0: p.y - 0.5, y1: p.y + h }); };
  for (const [x, z] of [[-4.5, 3.5], [4.5, 3.5], [-4.5, -1.5], [4.5, -1.5]]) box(x, z, 0.2, 0.2, 4.7); for (const x of [-2, 2]) box(x, 1, 0.36, 0.25, 2.2); box(0, -6.5, 4, 2.5, 3.8); box(5.8, 5.6, 0.2, 0.2, 7); return out; }

// ---------------- sistema ----------------
// macaco tipo sanfona (do desenho): base em X, braços em losango, fuso rosqueado e berço em cima; h = altura aberta
export function jackMesh(h = 0.34) { const mb = new MeshBuilder(); const G = hex(0x8c8e92), D = hex(0x5c5e62), MT2 = 0.5; mb.setColor(G, MT2);
  mb.box(M(0, 0.01, 0), 0.34, 0.02, 0.2, G); mb.box(M(0, 0.01, 0, Math.PI / 4), 0.3, 0.018, 0.06, D); mb.box(M(0, 0.01, 0, -Math.PI / 4), 0.3, 0.018, 0.06, D);
  const half = 0.19, mid = h / 2, a = Math.atan2(mid - 0.04, half); const arm = Math.hypot(half, mid - 0.04);
  for (const s of [-1, 1]) for (const up of [0, 1]) { const y0 = up ? mid : 0.04, y1 = up ? h - 0.04 : mid, x0 = up ? s * half : 0, x1 = up ? 0 : s * half; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; const ang = Math.atan2(y1 - y0, x1 - x0);
    for (const sz of [-1, 1]) { mb.setColor(G, MT2); mb.box(mat4.fromTRS(mat4.create(), [cx, cy, sz * 0.05], quat.fromEuler(0, 0, ang), [1, 1, 1]), arm, 0.035, 0.02, G); } }
  void a; mb.setColor(D, MT2); mb.cylinder(M(-half - 0.06, mid, 0, 0, 1, 0, Math.PI / 2), 0.012, 0.012, half * 2 + 0.12, 8, D); mb.cylinder(M(-half - 0.08, mid, 0, 0, 1, 0, Math.PI / 2), 0.025, 0.025, 0.04, 6, G);
  for (const s of [-1, 1]) mb.cylinder(M(s * half, mid, 0, 0, 1, Math.PI / 2), 0.03, 0.03, 0.14, 6, G);
  mb.setColor(G, MT2); mb.box(M(0, h - 0.04, 0), 0.12, 0.04, 0.14, G); mb.box(M(0, h, 0.05), 0.12, 0.02, 0.03, G); mb.box(M(0, h, -0.05), 0.12, 0.02, 0.03, G);
  return mb.build(); }
export class VehicleSystem {
  constructor(game) { this.g = game; this.list = []; this.driving = null; this.meshes = {}; this.pumps = []; }
  // estado inicial a partir dos pontos do mundo (carros sem pneus e motor; moto só o chassi)
  reset() { const w = this.g.world; this._clearCols(); this.list = (w.vehicleSpots || []).map((s) => this._scramble(this._make(s)));
    this.pumps = (w.pumps || []).map((p) => ({ ...p, fuel: 60 + Math.floor(Math.random() * 240) })); this._addCols(); }
  // carros montáveis: alguns encaixes já têm peça (às vezes danificada), sempre falta alguma coisa → fumacinha no capô
  _scramble(v) { const T = VTYPES[v.type]; let sd = (Math.imul(v.id + 7, 2654435761) ^ 0x5bd1e995) >>> 0; const R = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; }; R(); R();
    v.wheels = Math.floor(R() * (T.wheels + 1)); v.engine = R() < 0.45; v.gear = T.moto ? true : R() < 0.55; v.bad = { engine: v.engine && R() < 0.55, gear: !T.moto && v.gear && R() < 0.4, flat: v.wheels && R() < 0.35 ? 1 : 0 };
    { const r = R(); v.bat = r < 0.3 ? 0 : r < 0.7 ? 2 : 1; } /* bateria: sem, descarregada ou boa */ v.alarm = !T.moto && R() < 0.35; /* alarme (luz vermelha piscando no painel quando tem bateria) */ if (this.complete(v)) { v.engine = false; v.bad.engine = false; } return v; }
  _make(s) { const T = VTYPES[s.type]; return { id: s.id, type: s.type, color: s.color, x: s.x, y: s.y, z: s.z, yaw: s.yaw, pitch: 0, roll: 0, wheels: 0, engine: false, bat: 1, gear: !T.moto, bad: { engine: false, gear: false, flat: 0 }, jack: false, lift: 0, trunk: [], trunkOpen: false, trunkAng: 0, bag: false, data: {}, door: 0, fuel: Math.round(T.tank * (Math.random() < 0.6 ? Math.random() * 0.35 : 0)), speed: 0, steer: 0, spin: 0, siph: false }; }
  // registro de um veículo (salvar e multiplayer). Campos extras no fim: capotado, afundado, capô aberto, pitch, roll
  rec(v) { return [v.id, +v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2), +v.yaw.toFixed(3), v.wheels, v.engine ? 1 : 0, v.gear ? 1 : 0, +v.fuel.toFixed(1), (v.bad.engine ? 1 : 0) | (v.bad.gear ? 2 : 0) | (v.bad.flat << 2), v.jack ? 1 : 0, v.trunk || [], v.trunkOpen ? 1 : 0, v.bag ? 1 : 0, v.data && v.data.lock ? v.data.lock : null, Math.round(this.hp(v)), v.wrecked ? 1 : 0, v.flats || [], v.ph || null, v.fallen || null, v.bags && v.bags.length ? v.bags : null, v.bat | 0, v.ws ? v.ws.map((b) => (b ? 1 : 0)).join('') : null, v.glass || null, v.flipped ? 1 : 0, v.sunk ? 1 : v.sinkT !== undefined ? 2 : 0, v.hoodOpen ? 1 : 0, +(v.pitch || 0).toFixed(3), +(v.roll || 0).toFixed(3), v.spawned ? [v.type, v.color] : 0]; } /* último: veículo criado no jogo (painel do dono) → os outros criam igual */
  applyRec(v, r) { const [id, x, y, z, yaw, wh, en, ge, fu, bd, jk, tr, to, bg, lk, hp, wr, fl, ph, fa, bgs, bt, ws, gl, fp, sk, ho, pi, ro] = r; if (typeof ws === 'string') v.ws = [...ws].map((c) => c === '1'); else v.ws = null; v.glass = gl || null; v.bat = bt == null ? 1 : bt; v.bags = Array.isArray(bgs) ? bgs : []; if (hp != null) v.hp = hp; v.wrecked = !!wr; v.flats = fl || []; if (ph) v.ph = ph; if (fa) v.fallen = fa;
    Object.assign(v, { x, y, z, yaw, wheels: wh, engine: !!en, gear: !!ge, fuel: fu, jack: !!jk, trunk: Array.isArray(tr) ? tr : [], trunkOpen: !!to, bag: !!bg, data: lk ? { lock: lk } : {} }); if (bd !== undefined) v.bad = { engine: !!(bd & 1), gear: !!(bd & 2), flat: bd >> 2 };
    v.flipped = !!fp; v.sunk = sk === 1; if (sk === 2 && v.sinkT === undefined) v.sinkT = 0; v.hoodOpen = !!ho; if (pi !== undefined) { v.pitch = pi; v.roll = ro; } if (v.col) this._syncCol(v); }
  serialize() { return { v: this.list.map((v) => this.rec(v)), p: this.pumps.map((p) => +p.fuel.toFixed(1)), sp: this.list.filter((v) => v.spawned).map((v) => [v.id, v.type, v.color]) }; }
  load(st) { this.reset(); if (!st) return; for (const [id, type, color] of st.sp || []) if (VTYPES[type]) { const v = this._make({ id, type, color, x: 0, y: 0, z: 0, yaw: 0 }); v.spawned = true; this.list.push(v); }
    const byId = new Map(this.list.map((v) => [v.id, v]));
    for (const r of st.v || []) { if (!byId.has(r[0]) && Array.isArray(r[29])) { const nv = this.spawnAt(r[29][0], r[1], r[3], r[4], r[29][1]); if (nv) { nv.id = r[0]; byId.set(nv.id, nv); } } const v = byId.get(r[0]); if (!v) continue; this.applyRec(v, r); v.lift = v.jack ? 1 : 0; v.trunkAng = v.trunkOpen ? 1 : 0; v.hoodOpen = false; if (v.sinkT !== undefined && !v.sunk) { v.sunk = true; v.wrecked = true; } /* afundando quando salvou: já era */ }
    (st.p || []).forEach((f, i) => { if (this.pumps[i]) this.pumps[i].fuel = f; }); this._clearCols(); this._addCols(); }
  name(v) { return vName(v); }
  // banco do motorista (lado esquerdo do carro, atrás do volante) / banco da moto
  // bancos: motorista (porta da direita da frente), carona (esquerda da frente) e os 2 de trás (só carros de 4 portas)
  seatPosKey(v, key) { const T = VTYPES[v.type]; if (T.moto && key === 'garupa') return this.toW(v, 0, -0.02, -0.66); if (T.moto || key === 'doorR') return this.seatPos(v); const cw = T.W - 0.16, zs = (T.cab[0] + (v.type === 'sedan' ? 0.5 : 0.12) + T.cab[1] - 0.55) / 2; const zr = T.cab[0] + (v.type === 'sedan' ? 0.5 : 0.12) + 0.35;
    return key === 'doorL' ? this.toW(v, -cw * 0.24, T.clear - 0.2 + (T.seatDy || 0), zs + 0.15) : this.toW(v, (key === 'doorRR' ? 1 : -1) * cw * 0.24, T.clear - 0.2 + (T.seatDy || 0), zr); }
  nearDoor(v, p) { const T = VTYPES[v.type]; if (T.moto) return v._netDrv ? { key: 'garupa', driver: false } : { key: 'doorR', driver: true }; /* moto com alguém pilotando: sobe na garupa */ const [lx, , lz] = this.toL(v, p); let best = null, bd = 1e9; for (const q of doorSpans(v.type)) { if (v._netDrv && q.driver) continue; /* outro jogador dirigindo: só entra como passageiro */ const d = Math.hypot(lx - q.side * T.W / 2, lz - (q.z0 + q.z1) / 2); if (d < bd) { bd = d; best = q; } } return best; }
  ride(v, key) { const g = this.g, P = g.player; if (this.driving || this.riding) return; this.riding = { v, key }; P.seat = { v, clip: key === 'garupa' ? 'rideBack' : 'sit', hidden: false, passenger: key }; g.equip.hand = null; g.audio.play('door', { at: [v.x, v.y, v.z] }); this._camDist = g.cam.targetDist; g.cam.targetDist = 8.5; g.ui.toast(key === 'garupa' ? '🏍 Você subiu na garupa — E para descer' : `🚗 Você entrou como passageiro em ${vName(v)} — E para sair`, 'info'); }
  unride() { const g = this.g, P = g.player, R0 = this.riding; if (!R0) return; const v = R0.v, T = VTYPES[v.type]; this.riding = null; P.seat = null; P.slump = 0; g.cam.targetDist = this._camDist || 4.2; g.audio.play('door', { at: [v.x, v.y, v.z] }); const sd = (doorSpans(v.type).find((q) => q.key === R0.key) || { side: -1 }).side; const p = this.toW(v, sd * (T.W / 2 + 0.8), 0, (this.toL(v, P.pos))[2]); P.setPosition(p[0], g.world.height(p[0], p[2]), p[2]); P.vel = [0, 0, 0]; this._jumpHurt(Math.abs(v.speed || 0)); }
  seatPos(v) { const T = VTYPES[v.type]; if (T.moto) return this.toW(v, 0, -0.07, -0.22); const cw = T.W - 0.16, zs = (T.cab[0] + (v.type === 'sedan' ? 0.5 : 0.12) + T.cab[1] - 0.55) / 2; return this.toW(v, cw * 0.24, T.clear - 0.2 + (T.seatDy || 0), zs + 0.15); }
  doorHinge(v) { const T = VTYPES[v.type]; return [T.W / 2 - 0.02, T.clear + 0.14, T.cab[1] - 0.5]; }
  // pontos locais → mundo
  toW(v, lx, ly, lz) { if (v.pitch || v.roll) return mat4.transformPoint(mat4.compose([v.x, v.y, v.z], v.yaw, 1, v.pitch || 0, v.roll || 0), [lx, ly, lz]); const c = Math.cos(v.yaw), s = Math.sin(v.yaw); return [v.x + lx * c + lz * s, v.y + ly, v.z - lx * s + lz * c]; }
  toL(v, p) { const m = mat4.invert(mat4.create(), mat4.compose([v.x, v.y, v.z], v.yaw, 1, v.pitch || 0, v.roll || 0)); return mat4.transformPoint(m, p); }
  lockModel(v) { const T = VTYPES[v.type]; const p = T.moto ? this.toW(v, 0.2, 0.75, -0.25) : this.toW(v, T.W / 2 + 0.03, T.belt - 0.12, (T.cab[0] + T.cab[1]) / 2 + 0.25); return mat4.compose(p, v.yaw + Math.PI / 2); }
  trunkPoint(v) { const T = VTYPES[v.type]; return this.toW(v, 0, 0, -T.L / 2 - (T.moto ? 0.35 : 0.55)); }
  // porta-malas como "baú" (para o painel de baú): itens, espaço e tranca do veículo
  trunkBox(v) { if (!v._tp) { const V = this; v._tp = { type: 'trunk', veh: v, get title() { return `${v.type === 'moto' ? '👜 Bolsa da' : '🧳 Porta-malas do'} ${vName(v)} — ${TRUNK[v.type]} de espaço`; }, get items() { return v.trunk; }, set items(x) { v.trunk = x; }, get x() { return V.trunkPoint(v)[0]; }, get y() { return v.y; }, get z() { return V.trunkPoint(v)[2]; }, get data() { return v.data || (v.data = {}); } }; } return v._tp; }
  // perto da traseira (de frente para ela)
  nearTrunk(p, yaw) { let best = null, bd = 1.8; for (const v of this.list) { if (v === this.driving || Math.abs(v.x - p[0]) > 6 || Math.abs(v.z - p[2]) > 6) continue; const q = this.trunkPoint(v); const d = Math.hypot(q[0] - p[0], q[2] - p[2]); if (d < bd && Math.abs(q[1] - p[1]) < 2) { bd = d; best = v; } } return best; }
  // modo deus: cria um veículo inteiro (pneus, motor, câmbio e tanque cheio) no ponto pedido; fica salvo no mundo
  spawnAt(type, x, z, yaw, color) { const T = VTYPES[type]; if (!T) return null; const w = this.g.world; const id = 10000 + (this._spawnN = Math.max(this._spawnN || 0, ...this.list.filter((q) => q.spawned).map((q) => q.id - 10000)) + 1);
    const v = this._make({ id, type, color: color ?? Math.floor(Math.random() * 4), x, z, y: w.height(x, z), yaw: yaw || 0 }); Object.assign(v, { bat: 1, wheels: T.wheels, engine: true, gear: true, fuel: T.tank, spawned: true }); v.bad = { engine: false, gear: false, flat: 0 };
    this.list.push(v); v.col = this._col(v); this.g.physics.dynamic.push(v.col); return v; }
  complete(v) { const T = VTYPES[v.type]; return !v.wrecked && v.wheels >= T.wheels && v.engine && v.gear && !!v.bat; }
  // ---------- dano: tiro amassa e marca a lataria (portas, capô, porta-malas podem cair), pneu fura, fumaça e por fim explode ----------
  // pneus por posição (dá para tirar de um lugar e pôr em outro com o macaco): [diant. esq., diant. dir., tras. esq., tras. dir.]
  ws(v) { const T = VTYPES[v.type]; if (!v.ws || v.ws.length !== T.wheels) v.ws = Array.from({ length: T.wheels }, (_, i) => i < v.wheels); return v.ws; }
  wheelOn(v, i) { return !!this.ws(v)[i]; }
  syncWheels(v) { v.wheels = this.ws(v).filter(Boolean).length; }
  drivable(v) { const T = VTYPES[v.type]; return !v.wrecked && !v.flipped && !v.sunk && v.sinkT === undefined && v.engine && v.gear && !!v.bat && v.wheels >= 2 && (T.moto ? v.wheels >= 2 : true); }
  gone(v) { const o = {}; for (const [k, b] of Object.entries(v.fallen || {})) if (b && k.startsWith('door')) o[k] = 1; for (const [k, b] of Object.entries(v.glass || {})) if (b) o[k] = 1; return o; }
  goneKey(v) { const o = this.gone(v); return Object.keys(o).sort().join(','); }
  hp(v) { if (v.hp == null) v.hp = VTYPES[v.type].moto ? 350 : 1000; return v.hp; }
  hpMax(v) { return VTYPES[v.type].moto ? 350 : 1000; }
  _wheelPos(v) { const T = VTYPES[v.type]; return T.moto ? [[0, T.wf], [0, T.wb]] : [[T.W / 2 - 0.12, T.wf], [-(T.W / 2 - 0.12), T.wf], [T.W / 2 - 0.12, T.wb], [-(T.W / 2 - 0.12), T.wb]]; }
  shot(v, p, dmg) { if (!v || v.wrecked) return; const g = this.g, T = VTYPES[v.type]; const L = this.toL(v, p); const [lx, ly, lz] = L; dmg = dmg || 20;
    // pneu: tiro perto da roda fura (o carro puxa para o lado furado e perde velocidade)
    const W = this._wheelPos(v); for (let i = 0; i < W.length; i++) { if (!this.wheelOn(v, i)) continue; const [wx, wz] = W[i]; if (Math.hypot(lx - wx, lz - wz) < T.wr + 0.12 && ly < T.wr * 2 + 0.1) { v.flats = v.flats || []; v.tireDmg = v.tireDmg || {}; if (!v.flats.includes(i)) { v.tireDmg[i] = (v.tireDmg[i] || 0) + (dmg || 30); g.fx.burst(p, 5, [0.2, 0.2, 0.2], 2, 0.3, 0.03); if (v.tireDmg[i] < 85) return; /* pneu aguenta ~3 tiros de pistola (calibre maior estoura antes) */ v.tireDmg[i] = 0; v.flats.push(i); v.bad.flat = Math.min(v.wheels, v.flats.length); g.audio.play('tirePop', { at: p, max: 60 }); g.fx.burst(this.toW(v, wx, T.wr, wz), 14, [0.15, 0.15, 0.15], 3, 0.5, 0.05); this._onPop(v, i); if (this.driving === v && !T.moto) g.ui.toast('💥 Pneu estourado! Pare, levante com o macaco e troque o pneu', 'warn'); } return; } }
    v.marks = v.marks || []; v.marks.push([lx, ly, lz]); if (v.marks.length > 40) v.marks.shift();
    // vidro: o tiro quebra a janela (para-brisa, vidro de trás ou a janela da porta) e pode acertar quem está dentro
    if (!T.moto && ly > T.belt + 0.03 && ly < T.roof + 0.05 && lz > T.cab[0] - 0.1 && lz < T.cab[1] + 0.1) { v.glass = v.glass || {}; const side = lx > 0 ? 1 : -1; const sp = doorSpans(v.type).find((q) => q.side === side && lz >= q.z0 - 0.05 && lz <= q.z1 + 0.05);
      const pane = Math.abs(lx) < T.W / 2 - 0.22 ? (lz > (T.cab[0] + T.cab[1]) / 2 ? 'gWS' : 'gBK') : sp ? 'g' + sp.key : null; if (pane && !v.glass[pane]) { v.glass[pane] = 1; g.audio.play('glass', { at: p, max: 50 }); g.fx.burst(p, 16, [0.75, 0.85, 0.9], 3, 0.6, 0.03); }
      if (this.driving === v && !g.player.dead) { const sp2 = this.seatPos(v); const d2 = Math.hypot(p[0] - sp2[0], p[2] - sp2[2]); if (d2 < 1.6 || pane === 'gWS' || pane === 'gdoorR') g.damage(dmg * (d2 < 0.9 ? 1 : 0.6), 'tiro dentro do carro', false, { shot: true }); } }
    const dsp = T.moto ? null : doorSpans(v.type).find((q) => (q.side > 0 ? lx > T.W / 2 - 0.3 : lx < -(T.W / 2 - 0.3)) && lz >= q.z0 - 0.05 && lz <= q.z1 + 0.05);
    const part = T.moto ? 'body' : lz > T.hood[0] - 0.05 && ly > T.clear ? 'hood' : lz < T.cab[0] - 0.25 && ly > T.clear ? 'trunk' : dsp ? dsp.key : 'body';
    if (part !== 'body') { v.ph = v.ph || { hood: 100, trunk: 100, doorL: 100, doorR: 100 }; if (v.ph[part] === undefined) v.ph[part] = 100; v.fallen = v.fallen || {}; if (!v.fallen[part]) { v.ph[part] -= dmg * 0.9; if (v.ph[part] <= 0) { v.fallen[part] = true; g.audio.play('metalHit', { at: p }); g.fx.burst(p, 10, [0.6, 0.6, 0.6], 3, 0.6, 0.06); } } }
    g.fx.burst(p, 12, [6, 4.2, 1.4], 5, 0.28, 0.025, 7); g.fx.burst(p, 3, [9, 7, 3], 2.5, 0.1, 0.04, 0); g.audio.play('impactMetal', { at: p, vol: 0.7 }); this.damage(v, dmg * 0.55); this.hpShow = { v, t: 3 }; } /* faíscas quando a bala bate no metal */
  _hpBar(dt) { const g = this.g; let el = document.getElementById('vehHp'); const H = this.hpShow; if (H) H.t -= dt; if (!H || H.t <= 0 || g.ui.anyOpen || !this.list.includes(H.v)) { if (el) el.style.display = 'none'; return; } if (!el) { el = document.createElement('div'); el.id = 'vehHp'; el.className = 'pieceHpLike'; el.innerHTML = '<div class="nm"></div><div class="bar"><i></i></div>'; document.body.appendChild(el); }
    const v = H.v, T = VTYPES[v.type]; const k = Math.max(0, this.hp(v)) / this.hpMax(v); const VP = g.renderer.viewProj, x = v.x, y = v.y + (T.roof || 1.4) + 0.6, z = v.z; const cx = VP[0] * x + VP[4] * y + VP[8] * z + VP[12], cy = VP[1] * x + VP[5] * y + VP[9] * z + VP[13], cw = VP[3] * x + VP[7] * y + VP[11] * z + VP[15]; if (cw <= 0.1) { el.style.display = 'none'; return; }
    el.style.display = 'block'; el.style.left = (((cx / cw) * 0.5 + 0.5) * window.innerWidth) + 'px'; el.style.top = ((1 - ((cy / cw) * 0.5 + 0.5)) * window.innerHeight) + 'px'; el.style.opacity = Math.min(1, H.t / 0.6).toFixed(2); el.querySelector('.nm').textContent = `${vName(v)} ${Math.round(k * 100)}%`; const b = el.querySelector('i'); b.style.width = (k * 100).toFixed(1) + '%'; b.style.background = k > 0.6 ? '#4ad66a' : k > 0.3 ? '#e0c040' : '#e04a3a'; }
  /* pneu estourado: some da roda. Carro dá uma puxada para o lado do pneu; moto: o da frente derruba (machuca e pode desmaiar), o de trás joga de um lado pro outro e pode derrubar */
  _onPop(v, i) { const g = this.g, T = VTYPES[v.type], W = this._wheelPos(v), sp = Math.abs(v.speed || 0);
    if (T.moto) { const front = W[i][1] > 0; if (front) { if (sp > 3) this._motoCrash(v, sp, 'O pneu da frente estourou!'); else if (this.driving === v) g.ui.toast('💥 O pneu da frente da moto estourou', 'warn'); }
      else { v.wobble = 2.4; if (sp > 13) this._motoCrash(v, sp * 0.7, 'O pneu de trás estourou e você perdeu o equilíbrio!'); else if (this.driving === v) g.ui.toast('💥 O pneu de trás estourou — a moto está rebolando!', 'warn'); } return; }
    const sgn = Math.sign(W[i][0]) || 1; if (sp > 2) { v.yaw += sgn * Math.min(0.32, sp * 0.018) * Math.sign(v.speed); v.jerk = 0.7 * sgn; } }
  _motoCrash(v, sp, why) { const g = this.g, P = g.player; v.wobble = 0; const mine = this.driving === v; v.speed = 0;
    if (!mine) return; this.exit(); const f = [Math.sin(v.yaw), Math.cos(v.yaw)]; P.vel[0] = f[0] * Math.min(9, sp * 0.5); P.vel[2] = f[1] * Math.min(9, sp * 0.5); P.vel[1] = 3;
    const dmg = Math.max(8, Math.min(55, sp * 2)); g.damage(dmg, 'queda de moto'); g.addStatus && sp > 10 && g.addStatus('bleed', 3); 
    if (!P.dead && sp > 12 && Math.random() < Math.min(0.85, (sp - 10) / 14)) { P.faint(6 + Math.random() * 6); g.ui.toast(`💥 ${why} Você caiu e desmaiou!`, 'danger'); } else g.ui.toast(`💥 ${why} Você caiu da moto (−${Math.round(dmg)} de vida)`, 'danger'); }
  /* buzina: aperte H dirigindo; veículos andando perto de você buzinam sozinhos */
  honk(v) { const T = VTYPES[v.type]; if ((v.hornT || 0) > this.g.env.elapsed) return; v.hornT = this.g.env.elapsed + (T.moto ? 1 : 1.4); this.g.audio.play(T.moto ? 'buzina_moto' : 'buzina_carro', { at: [v.x, v.y + 1, v.z], vol: 1, max: 160 }); if (this.g.noise) this.g.noise([v.x, v.y, v.z], 60, 'buzina'); }
  ambient(dt) { const g = this.g, P = g.player.pos, now = g.env.elapsed;
    for (const v of this.list || []) { if (v.wrecked) continue; const lp = v._lpA || [v.x, v.z]; const spd = Math.hypot(v.x - lp[0], v.z - lp[1]) / Math.max(dt, 1e-3); v._lpA = [v.x, v.z]; if (spd < 5 || spd > 80) continue; /* antes misturava a posição com a do atropelamento e buzinava parado */ const f = [Math.sin(v.yaw), Math.cos(v.yaw)];
      if (v === this.driving) { // dirigindo: buzina para gente na frente (jogadores, NPCs, Andarilhos)
        if ((v.autoHornT || 0) > now) continue; const who = g.creatures.list.find((c) => !c.dead && c.def.human && Math.hypot(c.pos[0] - v.x, c.pos[2] - v.z) < 16 && ((c.pos[0] - v.x) * f[0] + (c.pos[2] - v.z) * f[1]) > 2) || (g.net && g.net.peers && [...g.net.peers.values()].find((q) => q.pos && Math.hypot(q.pos[0] - v.x, q.pos[2] - v.z) < 16));
        if (who) { v.autoHornT = now + 6; this.honk(v); } continue; }
      const dx = P[0] - v.x, dz = P[2] - v.z, d = Math.hypot(dx, dz); if (d < 30 && (dx * f[0] + dz * f[1]) > 0 && !((v.autoHornT || 0) > now)) { v.autoHornT = now + 8; this.honk(v); } } }
  // ---------- capotar / desvirar (só com o macaco) ----------
  flip(v) { const g = this.g; if (v.flipped) return; const sp = Math.abs(v.speed || 0); if (this.driving === v) { this.exit(); g.damage(8 + sp * 1.2, 'capotou o carro'); if (sp > 14) g.faintPlayer && g.faintPlayer(6, '💫 O carro capotou e você apagou'); }
    v.flipped = true; v.speed = 0; v.roll = Math.PI; g.audio.play('metalHit', { at: [v.x, v.y + 0.6, v.z], vol: 1 }); g.audio.play('carBoom', { at: [v.x, v.y, v.z], vol: 0.25, max: 120 }); this.damage(v, 60 + sp * 8); this._syncCol(v); g.ui.toast('🙃 O veículo capotou! Para desvirar, segure o macaco na mão e aperte E nele.', 'warn'); }
  unflip(v) { v.flipped = false; v.roll = 0; v.pitch = 0; this._syncCol(v); }
  // ---------- água funda: afunda devagar, fumaça e explode; não dá para recuperar ----------
  startSink(v) { const g = this.g; if (v.sinkT !== undefined || v.sunk) return; if (this.driving === v) this.exit(); for (const k of ['riding']) if (this[k] && this[k].v === v) this.unride && this.unride(); v.sinkT = 0; v.speed = 0; g.audio.play('splash', { at: [v.x, v.y, v.z], vol: 1, max: 120 }); g.ui.toast('🌊 O veículo caiu na água funda e está afundando — saia de perto, ele vai explodir!', 'danger'); }
  _sinkTick(v, dt) { const g = this.g; v.sinkT += dt; v.y -= dt * 0.28; v.pitch = Math.min(0.35, (v.pitch || 0) + dt * 0.04); v.roll = (v.roll || 0) + dt * 0.03; if (v.col) { v.col.ghost = v.y < WATER - 1.2; this._syncCol(v); }
    const P = g.player.pos; if (Math.hypot(v.x - P[0], v.z - P[2]) < 150) { if (Math.random() < dt * 8) g.fx.burst([v.x + (Math.random() - 0.5) * 2, WATER + 0.05, v.z + (Math.random() - 0.5) * 2], 3, [0.8, 0.9, 1], 1.2, 0.6, 0.02); if (Math.random() < dt * 5 && g.fx.smoke) g.fx.smoke([v.x, Math.max(v.y + 1, WATER + 0.3), v.z], 1); else if (Math.random() < dt * 5) g.fx.burst([v.x, Math.max(v.y + 1.2, WATER + 0.4), v.z], 3, [0.25, 0.24, 0.23], 1.6, 1.8, 0.05, -1.5); }
    if (v.sinkT > 9 && !g.netClient) { const at = [v.x, Math.max(v.y + 0.5, WATER - 0.5), v.z]; g.audio.play('carBoom', { at, max: 400, vol: 1 }); g.explode(at, null, { r: 6, dmg: 120, playerDmg: 60, pr: 5, kind: 'grenade', cause: 'explosão de veículo', vis: 'frag', flash: 1, vehBoom: true }); v.sunk = true; v.wrecked = true; v.trunk = []; v.bags = []; if (v.col) v.col.ghost = true; }
    if (v.sunk && v.col) v.col.ghost = true; }
  // ---------- capô ----------
  hoodPoint(v) { const T = VTYPES[v.type]; return this.toW(v, 0, T.belt, (T.hood[0] + T.hood[1]) / 2 + 0.3); }
  atHood(v, p) { const T = VTYPES[v.type]; if (T.moto || !T.hood || v.wrecked || v.flipped || v.sunk) return false; const l = this.toL(v, p); return l[2] > T.hood[0] + 0.2 && l[2] < T.L / 2 + 1.6 && Math.abs(l[0]) < T.W / 2 + 0.9; }
  damage(v, n) { if (!v || v.wrecked || n <= 0) return; v.hp = this.hp(v) - n; if (v.hp <= 0) this.explode(v); }
  // explosão: o veículo vira sucata queimada; o que estava no porta-malas cai no chão junto com sucata
  explode(v) { if (v.wrecked) return; const g = this.g, T = VTYPES[v.type]; v.wrecked = true; v.hp = 0; v.burnT = 45; const at = [v.x, v.y + 0.8, v.z];
    if (this.driving === v) { this.exit(); g.damage(70, 'explosão do veículo'); }
    g.audio.play('carBoom', { at, max: 400, vol: 1 }); g.explode(at, null, { r: 7, dmg: 160, playerDmg: 80, pr: 6.5, kind: 'grenade', cause: 'explosão de veículo', vis: 'frag', flash: 1, vehBoom: true });
    const items = []; /* o loot que estava dentro (porta-malas/bolsa) é destruído junto — sobra só sucata */ items.push(['scrap', 4 + Math.floor(Math.random() * 6)]); v.bags = []; if (Math.random() < 0.5) items.push(['copperwire', 1 + Math.floor(Math.random() * 3)]);
    v.trunk = []; v.wheels = 0; v.engine = false; v.gear = false; v.fuel = 0; v.jack = false; v.lights = false; v.flats = [];
    const side = [Math.cos(v.yaw), -Math.sin(v.yaw)]; g.drops.push({ items, x: v.x + side[0] * (T.W / 2 + 1.2), y: g.world.height(v.x + side[0] * (T.W / 2 + 1.2), v.z + side[1] * (T.W / 2 + 1.2)), z: v.z + side[1] * (T.W / 2 + 1.2), rot: v.yaw });
    if (g.net && g.net.onVehicle) g.net.onVehicle(v); }
  // explosão por perto (C4, foguete…): perto explode na hora; um pouco mais longe só amassa
  blast(p, R, dmg) { for (const v of this.list) { const d = Math.hypot(v.x - p[0], v.y - p[1], v.z - p[2]); if (d > R * 1.8) continue; if (d < R) this.explode(v); else this.damage(v, dmg * 0.4 * (1 - (d - R) / (R * 0.8))); } }
  // ---------- alarme ----------
  alarmArmed(v) { return !!v.alarm && v.bat > 0 && !v.wrecked && !VTYPES[v.type].moto && !v.sunk; }
  // abrir o porta-malas ou a porta de um carro com alarme: dispara (sirene, faróis piscando, robôs e NPCs vêm ver)
  tripAlarm(v, local = true) { const g = this.g; if (!this.alarmArmed(v)) return false; const was = v.ringT > 0; v.ringT = 30; v._alNz = 0; if (!was) { const at = [v.x, v.y + 1, v.z]; if (local) g.ui.toast('🚨 O ALARME DO CARRO DISPAROU! Robôs e gente vão vir ver o barulho. Para desligar: abra o capô e tire a bateria.', 'danger'); g.cam && Math.hypot(at[0] - g.cam.eye[0], at[2] - g.cam.eye[2]) < 30 && (g.cam.shake = Math.max(g.cam.shake, 0.1)); }
    if (local && g.net && g.net.active) g.net.send({ ...(g.net.host ? { to: 'all' } : {}), t: 'calarm', id: v.id }); return true; }
  onAlarmNet(o) { const g = this.g, v = this.list.find((q) => q.id === o.id); if (!v) return; const was = v.ringT > 0; if (o.off) { v.ringT = 0; } else { v.ringT = 30; v._alNz = 0; } if (g.net.host && !o.relay) g.net.send({ to: 'all', t: 'calarm', id: v.id, off: o.off ? 1 : 0, relay: 1 }); void was; }
  stopAlarm(v, local = true) { const g = this.g; if (!(v.ringT > 0)) return; v.ringT = 0; if (local && g.net && g.net.active) g.net.send({ ...(g.net.host ? { to: 'all' } : {}), t: 'calarm', id: v.id, off: 1 }); }
  _alarmTick(dt) { const g = this.g; for (const v of this.list) { if (!(v.ringT > 0)) continue; if (!this.alarmArmed(v)) { v.ringT = 0; continue; } v.ringT -= dt; const at = [v.x, v.y + 1, v.z];
      v._alS = (v._alS || 0) - dt; if (v._alS <= 0) { v._alS = 0.9; g.audio.play('carAlarm', { at, max: 220, vol: 1 }); }
      v._alNz -= dt; if (v._alNz <= 0) { v._alNz = 3.5; g.noise(at, 140, 'impacto'); } } } /* barulho no lugar do carro: chama robôs, mechas e NPCs (o dono roda a IA; quem é cliente repassa) */
  // luz vermelha do alarme acesa agora? (pisca devagar armado, rápido tocando)
  alarmBlink(v) { const el = this.g.env.elapsed; return this.alarmArmed(v) && (v.ringT > 0 ? Math.floor(el * 5) % 2 === 0 : (el + v.id * 0.37) % 1.3 < 0.16); }
  lights(list) { const el = this.g.env.elapsed; for (const v of this.list) { if (this.alarmBlink(v)) { const T0 = VTYPES[v.type], eye = this.g.cam && this.g.cam.eye; if (eye && Math.abs(v.x - eye[0]) < 40 && Math.abs(v.z - eye[2]) < 40) list.push({ pos: this.toW(v, 0.28, (T0.belt || 0.98) + 0.12, (T0.cab ? T0.cab[1] : 0.6) - 0.25), range: 2.6, col: [3.2, 0.15, 0.08], d: 0 }); } /* brilho vermelho dentro do carro (aparece pelo vidro) */ const flash = v.ringT > 0 && Math.floor(el * 3) % 2 === 0; if ((!v.lights && !flash) || v.wrecked) continue; /* alarme: faróis piscando */ const T = VTYPES[v.type]; const f = [Math.sin(v.yaw), Math.cos(v.yaw)];
      const a = this.toW(v, 0, (T.moto ? 0.9 : T.belt || 0.9) - 0.2, T.L / 2 + 3), b = this.toW(v, 0, 0.6, T.L / 2 + 12); list.push({ pos: a, range: 16, col: [3.2, 3.0, 2.6], d: 0 }); list.push({ pos: b, range: 18, col: [2.4, 2.3, 2.0], d: 0 }); } }
  // física dos veículos parados: caem se o chão sumir (buraco/cratera) ou se estiverem no ar
  // atropelamento por veículo que outra pessoa está dirigindo (sobrevivente com IA, outro jogador, carro descendo sozinho):
  // a velocidade vem do quanto o veículo andou; machuca o jogador e as criaturas/NPCs na frente
  runOver(dt) { const g = this.g, P = g.player; if (dt <= 0) return;
    for (const v of this.list) { if (v === this.driving || v.wrecked) { v._lpR = null; continue; } const lp = v._lpR; v._lpR = [v.x, v.y, v.z]; if (!lp) continue;
      const sp = Math.hypot(v.x - lp[0], v.z - lp[2]) / dt; if (!(sp >= 4 && sp <= 80)) continue; /* NaN/parado: não machuca ao encostar */ const T = VTYPES[v.type]; const c = Math.cos(v.yaw), s = Math.sin(v.yaw);
      const inside = (p, r) => { const dx = p[0] - v.x, dz = p[2] - v.z; const lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.abs(lx) < T.W / 2 + r && Math.abs(lz) < T.L / 2 + r && p[1] < v.y + 1.8 && p[1] > v.y - 1.2; };
      if (!P.dead && !this.driving && !this.riding && !P.seat && inside(P.pos, 0.5) && !((this._hitT || 0) > g.env.elapsed)) { this._hitT = g.env.elapsed + 0.7;
        const dmg = sp * (T.moto ? 4 : 6.5); const side = ((P.pos[0] - v.x) * c - (P.pos[2] - v.z) * s) >= 0 ? 1 : -1; P.pos[0] += c * side * 1.6; P.pos[2] -= s * side * 1.6; P.vel = [c * side * 4, 3, -s * side * 4];
        g.damage(dmg, T.moto ? 'atropelado por uma moto' : 'atropelado por um carro'); g.cam.shake = 1; g.audio.play('metalHit', { at: P.pos }); g.audio.play('hit', { vol: 1 }); }
      for (const cr of g.creatures.list) { if (cr.dead || cr.avatar || !inside(cr.pos, (cr.def.radius || 0.5) * (cr.def.scale || 1))) continue; if ((cr._runT || 0) > g.env.elapsed) continue; cr._runT = g.env.elapsed + 0.8;
        g.creatures.damage(cr, sp * (cr.def.heavyArmor ? 0 : (T.moto ? 4 : 6)), v.yaw); g.audio.play('metalHit', { at: cr.pos }); } } }
  idle(dt) { this.runOver(dt); this._hpBar(dt); this._alarmTick(dt); const g = this.g, P = g.player, ph = g.physics; if (this.riding) { const R0 = this.riding, v = R0.v; if (v.wrecked || !this.list.includes(v)) this.unride(); else { P.pos = this.seatPosKey(v, R0.key); P.yaw = v.yaw; P.vel = [0, 0, 0]; P.seatPitch = v.pitch || 0; P.seatRoll = v.roll || 0; } } for (const v of this.list) { if (v.sinkT !== undefined && !v.sunk) { this._sinkTick(v, dt); continue; } if (v.sunk) continue;
      if (v.hoodOpen && v._hoodMine && Math.hypot(v.x - P.pos[0], v.z - P.pos[2]) > 7 && !(g.ui.veh === v && !document.getElementById('vehiclePanel').classList.contains('hidden'))) { v.hoodOpen = false; v._hoodMine = false; g.audio.play('door', { at: [v.x, v.y + 1, v.z], vol: 0.8 }); } /* quem abriu e se afastou: fecha */
      if (v !== this.driving && (v.pv > 0 || v.pushing)) this._pushMove(v, dt); if (v.sinkT !== undefined) continue;
      if (v === this.driving || Math.abs(v.x - P.pos[0]) > 140 || Math.abs(v.z - P.pos[2]) > 140) continue; if (v.burnT > 0) v.burnT -= dt;
      v.col.ghost = true; const gy = ph.ground(v.x, v.z, 0.3, v.y + 0.5, 0.9)[0]; v.col.ghost = false;
      if (v.y > gy + 0.06 || (v.vy || 0) > 0) { v.vy = (v.vy || 0) - 9.8 * dt; v.y += v.vy * dt; if (v.y <= gy) { const imp = -v.vy; v.y = gy; v.vy = 0; if (imp > 7) { this.damage(v, (imp - 7) * 70); g.audio.play('metalHit', { at: [v.x, v.y, v.z] }); } } this._syncCol(v); }
      else if (v.y < gy - 0.02) { v.y = gy; this._syncCol(v); } } }
  // ===== empurrar =====
  pushable(v) { return !!v && !v.sunk && v.sinkT === undefined && !v.flipped && !v.jack && !v.wrecked && v !== this.driving && !v._netDrv && !(this.riding && this.riding.v === v); }
  // lado em que o jogador encostou: ponto de contato (local, fora da lataria) e direção do empurrão (local, para longe do jogador)
  pushContact(v, p) { const T = VTYPES[v.type], [lx, , lz] = this.toL(v, p), hx = T.W / 2, hz = T.L / 2, cl = (a, m) => Math.max(-m, Math.min(m, a));
    const ex = Math.abs(lx) - hx, ez = Math.abs(lz) - hz;
    if (ez > ex) { const s = Math.sign(lz) || 1; return { side: s > 0 ? 'frente' : 'traseira', px: cl(lx, Math.max(0, hx - 0.3)), pz: s * (hz + 0.45), d: [0, -s], gap: Math.max(ex, ez) }; }
    const s = Math.sign(lx) || 1; return { side: 'lateral', px: s * (hx + 0.45), pz: cl(lz, Math.max(0, hz - 0.45)), d: [-s, 0], gap: Math.max(ex, ez) }; }
  // física do empurrão: força do jogador contra atrito (rodas que faltam e empurrar de lado pesam) e a inclinação do terreno
  _pushMove(v, dt) { const g = this.g, w = g.world, ph = g.physics, T = VTYPES[v.type], d = v.pdir || [0, 1];
    const fw = [Math.sin(v.yaw), Math.cos(v.yaw)], rt = [Math.cos(v.yaw), -Math.sin(v.yaw)], wx = rt[0] * d[0] + fw[0] * d[1], wz = rt[1] * d[0] + fw[1] * d[1];
    const slope = (w.height(v.x + wx * 1.3, v.z + wz * 1.3) - w.height(v.x - wx * 1.3, v.z - wz * 1.3)) / 2.6; v.pslope = slope;
    const side = d[0] !== 0, miss = Math.max(0, T.wheels - v.wheels) + (v.flats || []).length * 0.5;
    const fric = (T.moto ? 0.5 : 0.9) + miss * 1.3 + (side ? (T.moto ? 1.0 : 1.5) : 0) + (v.type === 'pickup' || v.type === 'suv' ? 0.3 : 0);
    const force = v.pushing ? (T.moto ? 3.4 : 2.8) : 0, vmax = (T.moto ? 2.0 : 1.5) * (side && !T.moto ? 0.55 : 1);
    const a = force - fric * Math.sign(v.pv || (v.pushing ? 1 : 0)) - 9.8 * slope * (side ? 0.4 : 0.75); v.pv = Math.max(0, Math.min(v.pushing ? vmax : 6, (v.pv || 0) + a * dt));
    if (!v.pushing && v.pv < 0.05) { v.pv = 0; return; }
    const mv = v.pv * dt; if (mv <= 0) return; v.col.ghost = true; let bump = 0; v.x += wx * mv; v.z += wz * mv;
    for (const o of T.moto ? [0.55, -0.55] : [T.L * 0.3, 0, -T.L * 0.3]) { const pt = [v.x + fw[0] * o, v.y + 0.3, v.z + fw[1] * o], b = [pt[0], pt[2]]; ph.resolve(pt, T.W / 2 + 0.05, 1.2, 0.55); const dx = pt[0] - b[0], dz = pt[2] - b[1]; if (dx || dz) { v.x += dx / 3; v.z += dz / 3; bump = Math.max(bump, Math.hypot(dx, dz)); } }
    if (bump > 0.02) { if (v.pv > 1.2) g.audio.play('metalHit', { at: [v.x, v.y + 0.5, v.z], vol: 0.4 }); v.pv = 0; }
    const gy = (x, z) => ph.ground(x, z, 0.3, v.y + 0.7, 0.9)[0]; const hf = gy(v.x + fw[0] * T.wf, v.z + fw[1] * T.wf), hb = gy(v.x + fw[0] * T.wb, v.z + fw[1] * T.wb);
    let hl = hf, hr = hb; if (!T.moto) { hl = gy(v.x - rt[0] * T.W / 2, v.z - rt[1] * T.W / 2); hr = gy(v.x + rt[0] * T.W / 2, v.z + rt[1] * T.W / 2); }
    v.y = (hf + hb) / 2; v.vy = 0; v.pitch = damp(v.pitch || 0, -Math.atan2(hf - hb, T.wf - T.wb), 8, dt); if (!T.moto) v.roll = damp(v.roll || 0, Math.atan2(hr - hl, T.W), 8, dt);
    v.spin = (v.spin || 0) + (side ? 0 : d[1] * v.pv * dt / T.wr); v.col.ghost = false; this._syncCol(v);
    if (w.height(v.x, v.z) < WATER - 1.3) { v.pushing = false; v.pv = 0; this.startSink(v); } }
  damaged(v) { const b = v.bad || {}; const m = []; if (v.engine && b.engine) m.push(VTYPES[v.type].moto ? 'motor de moto danificado' : 'motor danificado'); if (v.gear && b.gear) m.push('câmbio danificado'); if (b.flat && v.wheels) m.push(`${Math.min(b.flat, v.wheels)} pneu(s) furado(s)`); if (v.bat === 2) m.push('bateria descarregada'); return m; }
  usable(v) { return this.complete(v) && !this.damaged(v).length; }
  missing(v) { const T = VTYPES[v.type]; const m = []; if (v.flipped) m.push('capotado (desvire com o macaco)'); if (v.wheels < T.wheels) m.push(`${T.wheels - v.wheels} ${T.moto ? 'pneu(s) de moto' : 'pneu(s)'}`); if (!v.engine) m.push(T.moto ? 'motor de moto' : 'motor'); if (!v.gear) m.push('câmbio'); if (!v.bat) m.push('bateria de carro'); return m; }
  _col(v) { const T = VTYPES[v.type]; return { type: 'box', x: v.x, z: v.z, hx: T.W / 2 + 0.02, hz: T.L / 2, rot: v.yaw, cos: Math.cos(v.yaw), sin: Math.sin(v.yaw), y0: v.y - 0.3, y1: v.y + (T.roof || 1.2), dyn: true, r: T.L / 2 + 0.3, vehicle: v }; }
  _addCols() { const ph = this.g.physics; for (const v of this.list) { v.col = this._col(v); ph.dynamic.push(v.col); } }
  _clearCols() { const ph = this.g.physics; if (!ph) return; ph.dynamic = ph.dynamic.filter((c) => !c.vehicle); }
  _syncCol(v) { if (!v.col) return; Object.assign(v.col, { x: v.x, z: v.z, rot: v.yaw, cos: Math.cos(v.yaw), sin: Math.sin(v.yaw), y0: v.y - 0.3, y1: v.y + (VTYPES[v.type].roof || 1.2) }); }
  near(p, maxD = 3.6) { let best = null, bd = maxD; for (const v of this.list) { const T = VTYPES[v.type]; const dx = p[0] - v.x, dz = p[2] - v.z; const f = [Math.sin(v.yaw), Math.cos(v.yaw)];
      const lz = dx * f[0] + dz * f[1], lx = dx * f[1] - dz * f[0]; const ex = Math.max(0, Math.abs(lx) - T.W / 2), ez = Math.max(0, Math.abs(lz) - T.L / 2); const d = Math.hypot(ex, ez); if (d < bd && Math.abs(p[1] - v.y) < 2.5) { bd = d; best = v; } } return best; }
  nearPump(p) { for (const q of this.pumps) if (Math.hypot(q.x - p[0], q.z - p[2]) < 2.0 && Math.abs(q.y - p[1]) < 2) return q; return null; }
  // ---------- galão ----------
  jerryCap() { return 20 * this.g.countAll('jerrycan'); }
  // ---------- direção ----------
  enter(v) { const g = this.g, P = g.player, T = VTYPES[v.type]; this.tripAlarm(v); /* abrir a porta de carro com alarme */ this.ws(v); if (!this.drivable(v)) return g.ui.toast(`Faltam peças: ${this.missing(v).join(', ')}${!T.moto ? ' (com motor, câmbio, bateria e pelo menos 2 pneus já liga, mas anda mal)' : ''}`, 'warn'); if (v.jack) return g.ui.toast('O carro está no macaco — aperte TAB e finalize o serviço (botão direito no macaco)', 'warn'); if (this.damaged(v).length) return g.ui.toast(`Peças danificadas: ${this.damaged(v).join(', ')} — conserte (habilidade Mecânica)`, 'warn');
    if (v.fuel <= 0.05) return g.ui.toast('⛽ Sem combustível — abasteça com o galão (segure o galão e aperte E perto do veículo)', 'warn');
    this.driving = v; v.speed = 0; g.equip.hand = null; P.seat = { v, clip: T.moto ? 'rideFootL' : 'sit', hidden: false }; this.entering = { v, t: 0, dur: T.moto ? 0.8 : 1.4, from: P.pos.slice() }; if (!T.moto) { v.doorT = 0; g.audio.play('door', { at: [v.x, v.y, v.z] }); } g.audio.engineStart(); g.audio.play('engineStart', { at: [v.x, v.y, v.z] });
    g.cam.yaw = v.yaw; this._camDist = g.cam.targetDist; g.cam.targetDist = T.moto ? 5.5 : 7.5; g.ui.toast(`🚗 ${vName(v)} — W/S acelera e freia, A/D vira, Espaço freio de mão, E para sair`, 'info'); }
  exit() { const g = this.g, P = g.player, v = this.driving; if (!v) return; const T = VTYPES[v.type]; this.driving = null; this.entering = null; P.seat = null; P.rideGrips = null; P.seatPitch = 0; P.seatRoll = 0; if (!T.moto) { v.doorT = 0; v.doorOut = true; g.audio.play('door', { at: [v.x, v.y, v.z] }); } g.audio.engineStop(); g.cam.targetDist = this._camDist || 4.2;
    const r = [Math.cos(v.yaw), -Math.sin(v.yaw)]; for (const side of [-1, 1, 2]) { const off = side === 2 ? [Math.sin(v.yaw) * -(T.L / 2 + 1), Math.cos(v.yaw) * -(T.L / 2 + 1)] : [r[0] * side * (T.W / 2 + 0.9), r[1] * side * (T.W / 2 + 0.9)];
      const x = v.x + off[0], z = v.z + off[1]; const blocked = g.physics.query(x, z, 0.5).some((c) => !c.dyn && !c.ghost && !c.camOnly && c.y1 > v.y + 0.4 && g.physics.insideXZ(c, x, z, 0.35)); if (!blocked || side === 2) { P.setPosition(x, g.world.height(x, z), z); break; } }
    P.vel = [0, 0, 0]; const sp0 = Math.abs(v.speed || 0); v.speed = 0; this._syncCol(v); this._jumpHurt(sp0); }
  // pular do carro andando: dano conforme a velocidade (pode matar)
  _jumpHurt(sp) { const g = this.g; if (sp < 4) return; const d = Math.pow(sp - 4, 1.35) * 2.5; g.audio.play('land', { vol: 1 }); g.cam.shake = Math.min(1, 0.3 + d / 60); g.damage(d, 'pulou do carro andando'); if (d > 25 && !g.player.dead && g.faintPlayer) g.faintPlayer(4 + Math.min(8, d / 10), '💫 Você bateu no chão ao pular do carro'); else if (!g.player.dead) g.ui.toast(`🤕 Pulou do carro a ${Math.round(sp * 3.6)} km/h`, 'warn'); }
  update(dt, act) { this._dt = dt; const v = this.driving; if (!v) return; const g = this.g, w = g.world, ph = g.physics, T = VTYPES[v.type], inp = g.input;
    const ko = g.player.fainted > 0 || g.player.dead; if (ko) act = { mx: 0, mz: 0 }; // motorista apagado: ninguém pisa, nem vira — o carro vai perdendo velocidade até parar ou bater
    if (act.interact) return this.exit();
    const ent = this.entering; if (ent) { ent.t += dt; if (ent.t >= ent.dur) this.entering = null; }
    let thr = ent ? 0 : act.mz || 0; if (v.fuel <= 0) { thr = 0; if (!this._noFuelTip) { this._noFuelTip = true; g.ui.toast('⛽ Acabou o combustível!', 'warn'); } } else this._noFuelTip = false;
    const hand = !ko && inp.down('Space');
    const flats = (v.flats || []).length; const vmax = T.max * (1 - 0.28 * flats) * (this.hp(v) < this.hpMax(v) * 0.25 ? 0.7 : 1);
    if (act.lights) { v.lights = !v.lights; g.audio.play('click'); g.ui.toast(v.lights ? '💡 Faróis ligados (L)' : 'Faróis desligados', 'info'); }
    if (act.horn && !(this._hornT > 0)) { this._hornT = 0.6; g.audio.play(T.moto ? 'motoHorn' : 'carHorn', { at: [v.x, v.y + 1, v.z], max: 90, vol: 1 }); g.noise && g.noise([v.x, v.y, v.z], 60, 'buzina'); } this._hornT = (this._hornT || 0) - dt;
    if (thr > 0) v.speed = Math.min(vmax, v.speed + T.acc * thr * dt * (v.speed < 0 ? 2.2 : 1));
    else if (thr < 0) v.speed = v.speed > 0.4 ? Math.max(0, v.speed - 16 * dt) : Math.max(-6, v.speed - 4 * dt);
    v.speed -= Math.sign(v.speed) * Math.min(Math.abs(v.speed), (0.6 + Math.abs(v.speed) * 0.04 + (hand ? 18 : 0) + (thr === 0 ? 1.4 : 0)) * dt);
    // direção (A/D); vira menos em alta velocidade
    const want = -(act.mx || 0) * (T.moto ? 0.55 : 0.6) * (1 - Math.min(0.6, Math.abs(v.speed) / 45)); v.steer = damp(v.steer, want, 7, dt);
    const wb = T.wf - T.wb; v.yaw += v.speed * Math.tan(v.steer) / wb * dt;
    if (!T.moto && v.wheels < T.wheels) { const W2 = this._wheelPos(v); let pull = 0; for (let i = 0; i < W2.length; i++) if (!this.wheelOn(v, i)) pull += Math.sign(W2[i][0]) * (W2[i][1] > 0 ? 1.4 : 1); // faltando pneu: anda devagar, raspando, puxando para o lado sem pneu
      const lim = T.max * (v.wheels <= 2 ? 0.16 : 0.3); if (Math.abs(v.speed) > lim) v.speed = Math.sign(v.speed) * lim; v.yaw += pull * 0.09 * Math.min(1, Math.abs(v.speed) / 4) * Math.sign(v.speed) * dt; if (Math.abs(v.speed) > 1 && Math.random() < dt * 8) g.fx.burst(this.toW(v, 0, 0.05, 0), 3, [2.6, 1.6, 0.6], 2.5, 0.25, 0.02); if (!this._rimTip && Math.abs(v.speed) > 0.5) { this._rimTip = true; g.ui.toast('⚠ Faltando pneu: o carro anda devagar, raspando a roda e puxando para o lado', 'warn'); } }
    if (flats) { let pull = 0; const W = this._wheelPos(v); for (const i of v.flats) pull += Math.sign(W[i] ? W[i][0] : 0) || 0.5; v.yaw += pull * 0.022 * Math.min(1, Math.abs(v.speed) / 8) * Math.sign(v.speed) * dt * 3; v.speed *= 1 - 0.15 * flats * dt; } // pneu furado: puxa para o lado e instável
    if (v.jerk) { v.yaw += v.jerk * dt * Math.min(1, Math.abs(v.speed) / 6) * Math.sign(v.speed); v.jerk *= Math.max(0, 1 - 3 * dt); if (Math.abs(v.jerk) < 0.02) v.jerk = 0; } /* puxada do estouro */
    if (v.wobble > 0) { v.wobble -= dt; v.yaw += Math.sin(g.env.elapsed * 13) * 0.9 * dt * Math.min(1, Math.abs(v.speed) / 8); v.roll = Math.sin(g.env.elapsed * 13) * 0.12 * Math.min(1, Math.abs(v.speed) / 8); } /* moto rebolando (pneu de trás) */
    if (act.unequip) this.honk(v); /* H: buzina */
    // movimento com subpassos e colisão (dois círculos: frente e traseira)
    v.col.ghost = true; const P = g.player; const mv = v.speed * dt, n = Math.max(1, Math.ceil(Math.abs(mv) / 0.2)); let bump = 0;
    const runO = []; if (Math.abs(v.speed) > 2) for (const c of g.creatures.list) { if (c.dead || c.avatar || !c.collider || c.collider.ghost || (c.def.scale || 1) > 1.6 || c.def.heavyArmor) continue; if (Math.abs(c.pos[0] - v.x) < 8 && Math.abs(c.pos[2] - v.z) < 8) { c.collider.ghost = true; runO.push(c); } } /* gente e bicho pequeno: o carro passa por cima */
    if (Math.abs(v.speed) > 3) for (const cl of ph.query(v.x, v.z, T.L / 2 + 1.5)) { if (!cl.fence || cl.ghost) continue; const f = cl.fence, fc = Math.cos(f.rot), fs = Math.sin(f.rot); const fw = [Math.sin(v.yaw), Math.cos(v.yaw)]; const tip = [v.x + fw[0] * Math.sign(v.speed) * T.L / 2, 0, v.z + fw[1] * Math.sign(v.speed) * T.L / 2]; const lz = (tip[0] - f.x) * fs + (tip[2] - f.z) * fc; const lx = (tip[0] - f.x) * fc - (tip[2] - f.z) * fs;
      if (Math.abs(lz) < T.W / 2 + 0.4 && Math.abs(lx) < f.len / 2 + 0.5) { g.breakFence(f, tip, T.W / 2 + 0.6); v.speed *= 0.85; g.audio.play('metalHit', { at: tip, vol: 0.6 }); } } /* carro arrebenta a cerca no ponto da batida */
    for (let k = 0; k < n; k++) { const f = [Math.sin(v.yaw), Math.cos(v.yaw)]; v.x += f[0] * mv / n; v.z += f[1] * mv / n; let dx = 0, dz = 0;
      for (const o of T.moto ? [0.55, -0.55] : [T.L * 0.3, 0, -T.L * 0.3]) { const pt = [v.x + f[0] * o, v.y + 0.3, v.z + f[1] * o]; const b = [pt[0], pt[2]]; ph.resolve(pt, T.W / 2 + 0.05, 1.2, 0.55); dx += pt[0] - b[0]; dz += pt[2] - b[1]; }
      if (dx || dz) { v.x += dx; v.z += dz; bump = Math.max(bump, Math.hypot(dx, dz)); } }
    for (const c of runO) c.collider.ghost = false;
    if (bump > 0.03) { if (Math.abs(v.speed) > 7) { g.audio.play('metalHit', { at: [v.x, v.y + 0.5, v.z] }); g.cam.shake = Math.min(0.8, Math.abs(v.speed) / 30); { const sp = Math.abs(v.speed); if (sp > 13) { const dmg = Math.pow(sp - 11, 1.6); g.damage(dmg, 'acidente de carro', true); } if (!g.player.dead && sp > 9) g.faintPlayer(Math.max(2, Math.min(20, (sp - 9) * 1.4)), '💥 A batida forte te apagou dentro do carro', true); } /* batida forte: desmaia; muito rápido (~100 km/h) pode matar */ this.damage(v, Math.max(0, Math.abs(v.speed) - 7) * 9); } v.speed *= -0.25; }
    // chão: altura das 4 rodas → inclinação e rolagem
    const f = [Math.sin(v.yaw), Math.cos(v.yaw)], rr = [Math.cos(v.yaw), -Math.sin(v.yaw)]; const gy = (x, z) => ph.ground(x, z, 0.3, v.y + 0.7, 0.9)[0];
    const hf = gy(v.x + f[0] * T.wf, v.z + f[1] * T.wf), hb = gy(v.x + f[0] * T.wb, v.z + f[1] * T.wb); let hl = hf, hr = hb;
    if (!T.moto) { hl = gy(v.x - rr[0] * T.W / 2, v.z - rr[1] * T.W / 2); hr = gy(v.x + rr[0] * T.W / 2, v.z + rr[1] * T.W / 2); }
    const ty = (hf + hb) / 2;
    // gravidade de verdade: no ar o carro cai acelerando (nada de flutuar); ao bater no chão amassa e machuca quem está dentro
    if (v.y > ty + 0.08 || (v.vy || 0) > 0.5) { v.vy = (v.vy || 0) - 9.8 * dt; v.y += v.vy * dt; v.air = (v.air || 0) + dt; if (v.y <= ty) { const imp = -v.vy; v.y = ty; v.vy = 0; v.air = 0; if (imp > 6) { g.audio.play('metalHit', { at: [v.x, v.y, v.z] }); g.cam.shake = Math.min(1, imp / 14); this.damage(v, (imp - 6) * 60); if (imp > 9) g.damage((imp - 9) * 7, 'queda de carro'); v.speed *= 0.6; } } else v.pitch = damp(v.pitch, Math.max(-0.5, Math.min(0.5, -Math.atan2(v.vy, Math.max(2, Math.abs(v.speed))) * 0.4)), 2, dt); }
    else { v.vy = Math.max(0, (ty - v.y) / Math.max(dt, 1e-3) * 0.0); v.y = ty; v.air = 0; }
    if (!v.air) v.pitch = damp(v.pitch, -Math.atan2(hf - hb, wb), 10, dt);
    v.roll = T.moto ? damp(v.roll, -v.steer * Math.min(1, Math.abs(v.speed) / 12) * 0.9, 5, dt) : damp(v.roll, Math.atan2(hr - hl, T.W), 10, dt);
    v.col.ghost = false; // (o próprio colisor fica fantasma enquanto mede o chão: senão o carro "sobe em si mesmo")
    if (w.height(v.x, v.z) < WATER - 0.7) { v.speed *= 0.6; if (!this._waterTip) { this._waterTip = true; g.ui.toast('🌊 Água demais — o veículo atolou', 'warn'); } } else this._waterTip = false;
    // caiu em água funda: não tem volta — afunda, solta fumaça e explode
    if (w.height(v.x, v.z) < WATER - 1.3 && v.y < WATER + 0.3) { this.startSink(v); return; }
    // capotou: barranco muito inclinado de lado ou curva fechada rápido demais
    if (!T.moto && !v.air && (Math.abs(Math.atan2(hr - hl, T.W)) > 0.72 || (Math.abs(v.speed) > 17 && Math.abs(v.steer || 0) > 0.55 && Math.random() < dt * 1.5))) { this.flip(v); return; }
    // atropelar criaturas
    const seated = (c) => { if (!c.avatar || !g.net || !g.net.peers) return false; for (const p of g.net.peers.values()) if (p.av === c) return !!(p.st && (p.st.dr || p.st.rd)); return false; }; /* jogador sentado (passageiro/piloto) não é atropelado */
    for (const c of g.creatures.list) { if (c.dead || Math.abs(v.speed) < 4 || seated(c)) continue; const d = Math.hypot(c.pos[0] - v.x, c.pos[2] - v.z); if (d < T.L / 2 + c.def.radius * c.def.scale && Math.abs(c.pos[1] - v.y) < 2) { if ((c._runT || 0) > g.env.elapsed) continue; c._runT = g.env.elapsed + 0.8;
        { const sp = Math.abs(v.speed), big = (c.def.scale || 1) > 1.6; g.creatures.damage(c, c.def.heavyArmor ? 0 : big ? sp * 6 : sp * sp * 2.2, v.yaw); v.speed *= big ? 0.2 : 0.93; if (!big && g.fx) g.fx.burst([c.pos[0], c.pos[1] + 0.5, c.pos[2]], 10, [0.5, 0.03, 0.03], 2.5, 0.5, 0.05); } /* atropelou: passa por cima, mata conforme a velocidade (≈30 km/h já mata) */ g.audio.play('metalHit', { at: c.pos }); } }
    v.fuel = Math.max(0, v.fuel - Math.abs(v.speed) * dt / T.km - (thr ? 0.004 * dt : 0.0015 * dt)); v.spin += v.speed * dt / T.wr; this._syncCol(v);
    // o motorista acompanha o banco; câmera segue atrás quando o mouse fica parado
    { const sp = this.seatPos(v); if (ent) { const k = Math.max(0, Math.min(1, (ent.t - ent.dur * 0.3) / (ent.dur * 0.55))); const e2 = k * k * (3 - 2 * k); P.pos = [ent.from[0] + (sp[0] - ent.from[0]) * e2, ent.from[1] + (sp[1] - ent.from[1]) * e2 + Math.sin(Math.PI * k) * 0.12, ent.from[2] + (sp[2] - ent.from[2]) * e2]; } else P.pos = sp; P.yaw = v.yaw; P.vel = [0, 0, 0]; P.seatPitch = v.pitch || 0; P.seatRoll = v.roll || 0;
      if (T.moto) { const bm = mat4.mul(mat4.create(), mat4.compose([v.x, v.y, v.z], v.yaw, 1, v.pitch || 0, v.roll || 0), mat4.compose(MOTO_PIVOT, 0, 1, -MOTO_RAKE)); mat4.mul(bm, bm, mat4.compose([0, 0, 0], v.steer || 0)); mat4.mul(bm, bm, mat4.compose([0, 0, 0], 0, 1, MOTO_RAKE)); const Q = (x, y, z) => mat4.transformPoint(bm, [x - MOTO_PIVOT[0], y - MOTO_PIVOT[1], z - MOTO_PIVOT[2]]); P.rideGrips = [Q(0.29, 0.88, 0.6), Q(-0.29, 0.88, 0.6)]; } else P.rideGrips = null; }
    // moto: parado ou em curva fechada põe o pé no chão (do lado de dentro da curva); fora disso, pés nas pedaleiras
    if (T.moto && P.seat) { const sl = Math.abs(v.speed) < 1.3, sharp = Math.abs(v.steer) > 0.32 && Math.abs(v.speed) < 9; P.seat.clip = ent ? 'rideFootL' : sl ? 'rideFootL' : sharp ? (v.steer > 0 ? 'rideFootL' : 'rideFootR') : 'ride'; }
    if (Math.abs(inp.mouse.dx) > 1) this._camHold = 1.5; this._camHold = (this._camHold || 0) - dt; if (this._camHold <= 0 && Math.abs(v.speed) > 1) g.cam.yaw += angleDiff(g.cam.yaw, v.yaw + (v.speed < 0 ? Math.PI : 0)) * Math.min(1, dt * 2.2);
    if (!g.audio._eng && g.audio.engineStart && !g.player.dead && !v.wrecked) g.audio.engineStart(); /* motor sempre ligado (com som) enquanto dirige */
    { const sp = Math.abs(v.speed), acc = (sp - (v._spPrev ?? sp)) / Math.max(dt, 1e-3); v._spPrev = sp; v._ld = (v._ld || 0) + (Math.max(0, Math.min(1, acc / (T.acc * 0.6))) - (v._ld || 0)) * Math.min(1, dt * 6); g.audio.engineSet(sp < 0.3 ? 0 : sp / T.max, sp < 0.3 && acc < 0.5 ? 0 : v._ld, !!T.moto, Math.abs(thr));  } /* parado: marcha lenta; só acelera o som quando o carro ganha velocidade de verdade */ g.ui.driveHud && g.ui.driveHud(v, T); }
  // ---------- desenho ----------
  // fumacinha saindo do capô: sinal de que o carro pode ser montado/consertado
  _smoke(v, T) { const r = this.g.renderer, t = (this.g.env.elapsed || 0); const f = [Math.sin(v.yaw), Math.cos(v.yaw)]; const hz = T.moto ? 0.1 : (T.hood ? (T.hood[0] + T.hood[1]) / 2 : 1.4); const by = v.y + (T.moto ? 0.7 : T.belt || 1);
    for (let k = 0; k < 6; k++) { const ph = (t * 0.32 + k / 6 + (v.id % 7) * 0.13) % 1; const sz = 0.18 + ph * 0.9, a = 0.32 * Math.sin(Math.PI * ph) * (v.bad && v.bad.engine ? 1.4 : 1); const dr = ph * 1.4, sw = Math.sin(k * 2.1 + t * 0.7) * 0.25 * ph;
      r.particle(v.x + f[0] * hz + f[1] * sw + dr * 0.4, by + ph * 2.4, v.z + f[1] * hz - f[0] * sw + dr * 0.2, sz, 0.42, 0.42, 0.44, Math.min(0.5, a)); } }
  // efeitos do dano: marcas de tiro, peças tortas ou caídas, fumaça (cinza → preta) e fogo
  _dmgFx(v, T, m, hpF, items, sph) { const g = this.g, r = g.renderer, t = g.env.elapsed || 0;
    if (v.marks && v.marks.length) { const mk = this._mesh('mark', () => { const mb = new MeshBuilder(); mb.setColor(hex(0x1a1a1a), 0.9); mb.box(M(0, 0, 0), 0.07, 0.07, 0.07, hex(0x1a1a1a)); return mb.build(); }); for (const q of v.marks) items.push({ mesh: mk, model: mat4.mul(mat4.create(), m, mat4.compose(q, 0)), sphere: sph, shadow: false }); }
    if (!T.moto && v.fallen) { const hole = this._mesh('hole' + v.type, () => { const mb = new MeshBuilder(); mb.setColor(hex(0x0c0c0d), 0.95); mb.box(M(0, 0, 0), 1, 1, 1, hex(0x0c0c0d)); return mb.build(); });
      if (v.fallen.hood && T.hood) { items.push({ mesh: hole, model: mat4.mul(mat4.create(), m, mat4.compose([0, T.belt - 0.02, (T.hood[0] + T.hood[1]) / 2], 0, [T.W - 0.3, 0.05, T.hood[1] - T.hood[0] - 0.1])), sphere: sph });
        if (v.engine || v.wrecked) items.push({ mesh: this._mesh('hood' + v.type + v.color, () => T.glb ? glbCarMesh(v.type, v.color, 'hood') : carHoodMesh(v.type, v.color)), model: mat4.compose(this.toW(v, T.W / 2 + 1.1, -T.belt + 0.08, T.hood[0]), v.yaw + 0.5, 1, 0, 1.45), sphere: sph, tint: v.wrecked ? [0.2, 0.18, 0.17, 1] : null }); }
      for (const q of doorSpans(v.type)) if (v.fallen[q.key] && !T.glb) { const sd = q.side; // porta caída no chão do lado do vão (dentro do carro aparece banco, volante e pedais)
        items.push({ mesh: this._mesh('door' + v.type + v.color, () => doorMesh(v.type, v.color)), model: mat4.compose(this.toW(v, sd * (T.W / 2 + 0.9), -(T.clear + 0.1), q.z1 - 0.1), v.yaw + sd * 0.3, 1, 0, sd * 1.5), sphere: sph }); } void hole; }
    if (!T.moto && !T.glb && v.ph && !v.wrecked) for (const [k, sd] of [['doorL', -1], ['doorR', 1]]) if (!(v.fallen && v.fallen[k]) && (v.ph[k] ?? 100) < 55) items.push({ mesh: this._mesh('door' + v.type + v.color, () => doorMesh(v.type, v.color)), model: mat4.mul(mat4.create(), m, mat4.compose(this.doorHinge(v).map((q, i) => i === 0 ? q * sd : q), -sd * 0.12 * (1 - v.ph[k] / 55), 1, 0.04 * (1 - v.ph[k] / 55))), sphere: sph }); // porta retorcida/entreaberta
    if (Math.abs(v.x - g.player.pos[0]) > 90 || Math.abs(v.z - g.player.pos[2]) > 90) return;
    const f = [Math.sin(v.yaw), Math.cos(v.yaw)]; const hz = T.moto ? 0.1 : (T.hood ? (T.hood[0] + T.hood[1]) / 2 : 1.4); const by = v.y + (T.moto ? 0.7 : T.belt || 1);
    if (hpF < 0.6 || v.wrecked) { const black = v.wrecked || hpF < 0.3; const n = black ? 7 : 4; for (let k = 0; k < n; k++) { const ph = (t * 0.4 + k / n + (v.id % 7) * 0.13) % 1; const c = black ? 0.1 : 0.45; r.particle(v.x + f[0] * hz + Math.sin(k * 2.1 + t) * 0.3 * ph, by + ph * 3.2, v.z + f[1] * hz + Math.cos(k * 1.7 + t) * 0.3 * ph, 0.25 + ph * 1.3, c, c, c + 0.02, 0.45 * Math.sin(Math.PI * ph)); } }
    if ((v.wrecked && v.burnT > 0) || (!v.wrecked && hpF < 0.2)) { g.fx.fire && g.fx.fire([v.x + f[0] * hz * 0.6, by - 0.2, v.z + f[1] * hz * 0.6], 1.3, 0.5); } }
  _mesh(key, fn) { if (!this.meshes[key]) this.meshes[key] = this.g.renderer.createMesh(fn()); return this.meshes[key]; }
  render(items, eye) { for (const v of this.list) { if (v.sunk || Math.abs(v.x - eye[0]) > 160 || Math.abs(v.z - eye[2]) > 160) continue; const T = VTYPES[v.type]; if (v.flipped && Math.abs(v.roll) < 3) v.roll = Math.PI;
      v.lift = (v.lift || 0) + ((v.jack ? 1 : 0) - (v.lift || 0)) * Math.min(1, (this._dt || 1 / 60) * 3); const lift = v.lift * (T.moto ? 0.12 : 0.3);
      const sink = (v.wheels < T.wheels && !T.moto ? -0.18 : 0) * (1 - v.lift) + lift - (v.wrecked ? 0.22 : 0); const m = mat4.compose([v.x, v.y + sink, v.z], v.yaw, 1, v.pitch, v.roll); const sph = [v.x, v.y + 1, v.z, T.L / 2 + 0.6];
      const hpF = this.hp(v) / this.hpMax(v), burnt = v.wrecked ? [0.2, 0.18, 0.17, 1] : null; this._dmgFx(v, T, m, hpF, items, sph);
      if (v.lift > 0.02) { // macaco embaixo da lateral + brilho azulado em volta do carro enquanto está no serviço
        const jh = 0.14 + lift + (T.moto ? 0.12 : 0.18); const side = T.moto ? 0.25 : T.W / 2 - 0.25; const jm = mat4.mul(mat4.create(), mat4.compose([v.x, v.y - 0.02, v.z], v.yaw), mat4.compose([side, 0, 0], Math.PI / 2));
        items.push({ mesh: this._mesh('jack' + jh.toFixed(2), () => jackMesh(jh)), model: jm, sphere: sph });
        const pulse = 0.26 + 0.08 * Math.sin((this.g.env.elapsed || 0) * 3); const dk = Math.max(0, Math.min(1, (0.85 - hpF) / 0.6)); const gt = [0.3 + 1.9 * dk, 0.75 - 0.5 * dk, 1.9 - 1.7 * dk, 1]; /* muito dano: o brilho fica vermelho */ const gm = mat4.mul(mat4.create(), m, mat4.fromTRS(mat4.create(), [0, -0.02, 0], [0, 0, 0, 1], [1.05, 1.04, 1.03]));
        items.push({ mesh: T.moto ? this._mesh('moto' + v.color, () => motoBodyMesh(v.color)) : T.glb ? this._mesh('glb' + v.type + v.color, () => glbCarMesh(v.type, v.color)) : this._mesh(v.type + v.color, () => carBodyMesh(v.type, v.color)), model: gm, sphere: sph, alpha: pulse * v.lift, tint: gt, emissive: 2.2, fogMul: 0.5, shadow: false, cull: false }); }
      { const tgt = v.trunkOpen ? 1 : 0; v.trunkAng = (v.trunkAng || 0) + (tgt - (v.trunkAng || 0)) * Math.min(1, (this._dt || 1 / 60) * 4); }
      if (!T.moto && !T.glb && v.trunkAng > 0.01) { const a = v.trunkAng; let hz, hy, rx; if (v.type === 'sedan') { hz = T.cab[0] - 0.02; hy = T.belt + 0.02; rx = a * 1.25; } else if (v.type === 'pickup') { hz = -T.L / 2 + 0.06; hy = T.clear + 0.2; rx = -a * 1.45; } else { hz = T.cab[0] - 0.02; hy = T.roof - 0.02; rx = a * 1.45; }
        const lm = mat4.mul(mat4.create(), m, mat4.compose([0, hy, hz], 0, 1, rx)); items.push({ mesh: this._mesh('lid' + v.type + v.color, () => trunkLidMesh(v.type, v.color)), model: lm, sphere: sph }); }
      if (!this.usable(v) && !this.driving && Math.abs(v.x - eye[0]) < 70 && Math.abs(v.z - eye[2]) < 70) this._smoke(v, T);
      if (this.alarmArmed(v) && Math.abs(v.x - eye[0]) < 45 && Math.abs(v.z - eye[2]) < 45) { if (this.alarmBlink(v)) { if (!this._alarmM) { const mb = new MeshBuilder(); const c = [1, 0.08, 0.05]; mb.setColor(c, 0.02); mb.sphere(M(0, 0, 0), 0.035, 8, 6, c, 1); this._alarmM = this.g.renderer.createMesh(mb.build()); } const lm = mat4.mul(mat4.create(), m, mat4.compose([0.28, (T.belt || 0.98) + 0.03, (T.cab ? T.cab[1] : 0.6) - 0.12], 0)); items.push({ mesh: this._alarmM, model: lm, sphere: sph, emissive: 1, shadow: false }); } } /* luz vermelha piscando no painel: tem alarme */
      if (T.moto) { items.push({ mesh: this._mesh('moto' + v.color, () => motoBodyMesh(v.color)), model: m, sphere: sph, tint: burnt }); { const bm = mat4.mul(mat4.create(), m, mat4.compose(MOTO_PIVOT, 0, 1, -MOTO_RAKE)); mat4.mul(bm, bm, mat4.compose([0, 0, 0], v.steer || 0)); mat4.mul(bm, bm, mat4.compose([0, 0, 0], 0, 1, MOTO_RAKE)); items.push({ mesh: this._mesh('motobars' + v.color, () => motoBarsMesh(v.color)), model: bm, sphere: sph }); } if (v.engine) items.push({ mesh: this._mesh('motoeng', motoEngineMesh), model: m, sphere: sph }); if (v.bag) items.push({ mesh: this._mesh('motobag', motoBagMesh), model: m, sphere: sph }); }
      else if (T.glb) { items.push({ mesh: this._mesh('glb' + v.type + v.color, () => glbCarMesh(v.type, v.color)), model: m, sphere: sph, tint: burnt }); items.push({ mesh: this._mesh('glbSeam' + v.type, () => glbCarMesh(v.type, 0, 'seams')), model: m, sphere: sph, shadow: false }); if (!v.wrecked) items.push({ mesh: this._mesh('glbGlass' + v.type, () => glbCarMesh(v.type, 0, 'glass')), model: m, sphere: sph, alpha: 0.38, shadow: false }); /* vidros transparentes e divisórias das portas */ { const tg = v.hoodOpen ? 1 : 0; v.hoodAng = (v.hoodAng || 0) + (tg - (v.hoodAng || 0)) * Math.min(1, (this._dt || 1 / 60) * 4); }
        if (v.hoodAng > 0.02) items.push({ mesh: this._mesh('bay' + v.type, () => engineBayMesh(v.type, v.engine, !!v.bat)), model: m, sphere: sph });
        if (v.engine && !(v.fallen && v.fallen.hood)) { const z0 = T.hood[0], y0 = T.hoodY, hm = v.hoodAng > 0.01 ? mat4.mul(mat4.create(), m, mat4.mul(mat4.create(), mat4.compose([0, y0, z0], 0, 1, -1.15 * v.hoodAng), mat4.compose([0, -y0, -z0], 0))) : m; items.push({ mesh: this._mesh('glbhood' + v.type + v.color, () => glbCarMesh(v.type, v.color, 'hood')), model: hm, sphere: sph, tint: burnt }); } }
      else { const gk = this.goneKey(v), gn = this.gone(v); items.push({ mesh: this._mesh(v.type + v.color + '|' + gk, () => carBodyMesh(v.type, v.color, 'body', gn)), model: m, sphere: sph, tint: burnt }); if (!v.wrecked) items.push({ mesh: this._mesh('glass' + v.type + '|' + gk, () => carBodyMesh(v.type, 0, 'glass', gn)), model: m, sphere: sph, alpha: 0.42 * (hpF < 0.5 ? 0.6 : 1), shadow: false });
        if (v.doorT !== undefined) { const dur = v.doorOut ? 0.9 : 1.4; v.doorT += this._dt || 1 / 60; const u = v.doorT / dur; const a = u < 0.25 ? u / 0.25 : u < 0.7 ? 1 : Math.max(0, 1 - (u - 0.7) / 0.3); if (u >= 1) { v.doorT = undefined; v.doorOut = false; }
          else if (a > 0.01) { const dm = mat4.mul(mat4.create(), m, mat4.compose(this.doorHinge(v), -1.05 * a)); items.push({ mesh: this._mesh('door' + v.type + v.color, () => doorMesh(v.type, v.color)), model: dm, sphere: sph }); } } { const tg = v.hoodOpen ? 1 : 0; v.hoodAng = (v.hoodAng || 0) + (tg - (v.hoodAng || 0)) * Math.min(1, (this._dt || 1 / 60) * 4); }
          if (v.hoodAng > 0.02) items.push({ mesh: this._mesh('bay' + v.type, () => engineBayMesh(v.type, v.engine, !!v.bat)), model: m, sphere: sph }); /* capô aberto: motor e bateria à mostra */
          if (v.engine) { const z0 = T.hood[0], hm = v.hoodAng > 0.01 ? mat4.mul(mat4.create(), m, mat4.mul(mat4.create(), mat4.compose([0, T.belt, z0], 0, 1, -1.15 * v.hoodAng), mat4.compose([0, -T.belt, -z0], 0))) : m; items.push({ mesh: this._mesh('hood' + v.type + v.color, () => carHoodMesh(v.type, v.color)), model: hm, sphere: sph }); } }
      const wm = T.glb ? this._mesh('glbwheel' + v.type, () => glbWheelMesh(v.type)) : this._mesh('wheel' + T.wr, () => wheelMesh(T.wr, T.moto ? 0.12 : 0.24)); const mwF = T.moto ? this._mesh('motowheelF', () => motoWheelMesh('F')) : null, mwR = T.moto ? this._mesh('motowheelR', () => motoWheelMesh('R')) : null; const pos = T.moto ? [[0, T.wf], [0, T.wb]] : [[T.W / 2 - 0.12, T.wf], [-(T.W / 2 - 0.12), T.wf], [T.W / 2 - 0.12, T.wb], [-(T.W / 2 - 0.12), T.wb]];
      for (let i = 0; i < pos.length; i++) { if (!this.wheelOn(v, i)) continue; const [x, z] = pos[i]; const steerA = z > 0 ? v.steer : 0; const flat = v.flats && v.flats.includes(i); if (flat) continue; /* pneu estourado: some */ const loc = mat4.fromTRS(mat4.create(), [x, T.wr - sink - (flat ? T.wr * 0.22 : 0), z], quat.fromEuler(x < 0 ? -v.spin : v.spin, steerA + (x < 0 ? Math.PI : 0), 0), flat ? [1.08, 0.78, 1] : [1, 1, 1]);
        items.push({ mesh: T.moto ? (z > 0 ? mwF : mwR) : wm, model: mat4.mul(mat4.create(), m, loc), sphere: sph }); } }
    // galão na mão durante o abastecimento/enchimento já vem do sistema de ferramentas
  }
}
export function partIsFor(id, v) { const T = VTYPES[v.type]; if (id === 'motobag') return T.moto ? 'bag' : null; return id === T.tire || (id === 'tire' && !T.moto) ? 'wheels' : id === T.engine ? 'engine' : id === 'gearbox' ? 'gear' : null; }
export { ITEMS };
