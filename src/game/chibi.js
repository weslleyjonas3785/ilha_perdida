// Personagem principal no estilo da arte de referência, em tamanho adulto: visual low-poly facetado, cabelo castanho em mechas espetadas, olhos grandes e sobrancelhas marcadas,
// jaqueta escura aberta com capuz sobre camiseta cinza clara, braços robóticos com luzes azuis,
// calça cargo escura e tênis robustos de sola clara.
import { MeshBuilder, M, hex, shade } from '../engine/mesh.js';
import { quat, mat4, rng } from '../engine/math.js';
import { Skeleton } from '../engine/skeleton.js';
import { facetize } from './fauna.js';
import { parseGLB, readAccessor } from '../engine/gltf.js';
import { FEM_GLB } from './fem_glb.js';
import { TOM_GLB } from './tom_glb.js';
import { FEM2_GLB } from './fem2_glb.js';
import { MAN_GLB } from './man_glb.js';
export const FACE_COUNT = 0; // rostos extras removidos (fica só o rosto do personagem)
const _faceC = {};
function faceData() { return null; }

// ---------- personagem feminina (modelo GLB low-poly em pose T, Y para cima, olhando para +Z) ----------
// Cada peça é encaixada no esqueleto do jogo (mesmos ossos e animações do masculino): o tronco e as pernas por uma
// escala por trechos de altura, os braços são baixados da pose T, e a cabeça (rosto e cabelo) vai inteira no osso da cabeça.
export const FEM_LOOK = { hair: 0x271b18, shirt: 0x182337, jacket: 0x23314a, pants: 0x191f30 };
let FEM = null;
function femParts() { if (FEM !== null) return FEM; try { const bs = atob(FEM_GLB), u = new Uint8Array(bs.length); for (let i = 0; i < bs.length; i++) u[i] = bs.charCodeAt(i);
    const { json: g, bin } = parseGLB(u.buffer); FEM = [];
    for (const n of g.nodes) { if (n.mesh === undefined) continue; const pr = g.meshes[n.mesh].primitives[0]; FEM.push({ name: n.name || '', P: readAccessor(g, bin, pr.attributes.POSITION).data, C: pr.attributes.COLOR_0 !== undefined ? readAccessor(g, bin, pr.attributes.COLOR_0) : null, I: pr.indices !== undefined ? readAccessor(g, bin, pr.indices).data : null }); }
  } catch (e) { console.warn('personagem feminina GLB:', e.message); FEM = false; } return FEM; }
const FY = [[-0.02, 0], [0.10, 0.07], [0.48, 0.50], [1.03, 0.94], [1.83, 1.45]], FA = [[0.39, 1.45], [0.905, 1.17], [1.17, 0.92], [1.44, 0.78]];
const pw = (K, v) => { let i = 0; while (i < K.length - 2 && v > K[i + 1][0]) i++; const [a, ya] = K[i], [b, yb] = K[i + 1]; return ya + (v - a) * (yb - ya) / (b - a); };
const HEAD_RX = /^(head|ear|eye|iris|pupil|brow|nose|mouth|hair|bang|lock|ponytail)/, ARM_RX = /^(upper_arm|elbow|forearm|hand|finger|thumb)/, LEG_RX = /^(hip_|thigh|knee|shin|foot|toe|shorts_left|shorts_right)/;
const HAIR_RX = /^(hair|bang|lock|ponytail|brow)/;
function femMap(name, x, y, z) {
  if (HEAD_RX.test(name)) { const k = 0.42; return [x * k, 1.69 + (y - 2.27) * k, 0.01 + z * k]; }
  if (ARM_RX.test(name)) { const o = x >= 0 ? 1 : -1, a = Math.abs(x), yt = y - (1.815 + (a - 0.38) * (-0.1 / 0.92)); return [o * (0.225 + yt * 0.6), pw(FA, a), z * 0.6]; }
  if (LEG_RX.test(name) && y < 1.03) { const o = x >= 0 ? 1 : -1; return [o * (0.088 + (Math.abs(x) - 0.17) * 0.66), pw(FY, y), z * 0.62]; }
  return [x * 0.52, pw(FY, y), z * 0.55]; }
function femBone(name, I, x, y) { const sd = x >= 0 ? 'L' : 'R';
  if (HEAD_RX.test(name)) return I.head; if (name === 'neck') return I.neck; if (/^shoulder/.test(name)) return I['shoulder' + sd];
  if (ARM_RX.test(name)) { const a = Math.abs(x); return I[(a < 0.905 ? 'upperArm' : a < 1.17 ? 'foreArm' : 'hand') + sd]; }
  if (LEG_RX.test(name)) return y > 1.03 ? I.hips : I[(y > 0.48 ? 'thigh' : y > 0.1 ? 'shin' : 'foot') + sd];
  return y >= 1.6 ? I.chest : y >= 1.25 ? I.spine : I.hips; }
// monta o corpo da personagem: pele e rosto do modelo, roupa e cabelo nas cores escolhidas
function femBody(mb, I, L) { const parts = femParts(); if (!parts) return false;
  const hairC = hex(L.hair), top = hex(L.shirt), strap = hex(L.jacket), shorts = hex(L.pants); const st = L.hairStyle; const shoes = !L.barefoot;
  for (const q of parts) { const nm = q.name;
    if (/^(ponytail|hair_strand)/.test(nm) && st !== 'rabo') continue; if (st === 'moicano' && /^(hair_cap|bang|lock)/.test(nm)) continue; if (shoes && /^(foot|toe)/.test(nm)) continue;
    if (L.hatKind && /^(ponytail_upper|ponytail_mid|hair_strand)/.test(nm) && (L.hatKind === 'helmet' || L.hatKind === 'pilot')) continue;
    let flex = 0.76, rec = null; if (HAIR_RX.test(nm)) { rec = hairC; flex = 0.83; } else if (/^tank_top/.test(nm)) { rec = top; flex = 0.83; } else if (/strap/.test(nm)) { rec = strap; flex = 0.83; } else if (/^shorts/.test(nm)) { rec = shorts; flex = 0.83; }
    const nv = q.P.length / 3, idx = q.I || Array.from({ length: nv }, (_, k) => k); let P = q.P;
    const inf = /^tank_top|strap/.test(nm) ? 1.07 : /^shorts/.test(nm) ? 1.06 : 1; // roupa um pouco mais larga que o corpo (senão a pele aparece por baixo)
    if (inf !== 1) { const c = [0, 0, 0]; for (let k = 0; k < nv; k++) for (let j = 0; j < 3; j++) c[j] += P[k * 3 + j] / nv; if (/strap/.test(nm)) { c[0] = 0; c[1] = 1.75; c[2] = 0; } P = P.map((v, i) => c[i % 3] + (v - c[i % 3]) * inf); }
    for (let t = 0; t + 2 < idx.length; t += 3) { const a = idx[t], b = idx[t + 1], c = idx[t + 2];
      const cx = (P[a * 3] + P[b * 3] + P[c * 3]) / 3, cy = (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3; mb.setBone(femBone(nm, I, cx, cy));
      let col; if (q.C) { const d = q.C.data, n = q.C.n; col = [d[a * n], d[a * n + 1], d[a * n + 2]]; } else col = [0.8, 0.6, 0.5];
      if (rec) { const lum = (col[0] + col[1] + col[2]) / 3; const f = /^(hair|bang|lock|ponytail)/.test(nm) ? Math.max(0.6, Math.min(1.4, lum / (0.153))) : 1; col = shade(rec, f); }
      if (/^brow/.test(nm)) col = shade(hairC, 0.75); else if (!rec && L.skin != null && col[0] > col[2] * 1.25 && col[0] > 0.3) { const sk = hex(L.skin), base = [0.82, 0.52, 0.32]; col = [Math.min(1, col[0] * sk[0] / base[0]), Math.min(1, col[1] * sk[1] / base[1]), Math.min(1, col[2] * sk[2] / base[2])]; } /* tom de pele escolhido */
      mb.setColor(col, flex); const V = (i) => femMap(nm, P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); mb.flatTri(V(a), V(b), V(c), col); } }
  return true; }

// ---------- personagem masculino Tom Hollow (GLB já posado e com pesos nos ossos do jogo) ----------
// O corpo é a malha do modelo; roupas, sapato, braços robóticos e cabelo são pintados por região (as cores da criação continuam valendo).
let TOM = null;
function tomData() { if (TOM !== null) return TOM; try { const D = TOM_GLB, b = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
    TOM = { n: D.n, t: D.t, bones: D.bones, P: new Int16Array(b(D.pos).buffer), X: new Uint16Array(b(D.idx).buffer), J: b(D.j), W: b(D.w), C: b(D.cell), TB: b(D.tb) }; } catch (e) { console.warn('Tom GLB:', e.message); TOM = false; } return TOM; }
// onde ficam os olhos do homem (Tom ou um dos rostos escolhidos) para as pálpebras do piscar
function tomEyes(L, skin) { let z = 0.081; const FD = null;
  if (FD) { let best = -1; for (let i = 0; i < FD.P.length; i += 3) { const x = Math.abs(FD.P[i] / 1000), y = FD.P[i + 1] / 1000, zz = FD.P[i + 2] / 1000; if (Math.abs(x - 0.037) < 0.012 && Math.abs(y - 1.6515) < 0.012 && zz > best) best = zz; } if (best > 0) z = best + 0.002; }
  return { p: [0.037, 1.6515, z - 0.0005], s: [0.035, 0.034, 0.011], skin }; }
function tomBody(mb, I, L, r, spike) { const T = tomData(); if (!T) return false; const S = (c, f) => mb.setColor(c, f);
  const BI = T.bones.map((n) => I[n] ?? 0), BN = T.bones;
  const skin = hex(L.skin ?? 0xe2ae88), hair = hex(L.hair), hairD = shade(hair, 0.72), jacket = hex(L.jacket), jacketD = shade(jacket, 0.78), shirt = hex(L.shirt), pants = hex(L.pants), pantsD = shade(pants, 0.8), shoe = hex(L.shoes), sole = hex(0xc4c4c6), belt = hex(0x1a1a1c);
  const metal = hex(0x4a4d55), metalD = hex(0x2e3036), metalL = hex(0x7a7e88), blue = hex(0x2aa8ff), blueD = hex(0x1d4a6e);
  const SK = [[254, 204, 174], null, null, null, [197, 158, 136], [205, 159, 133]].map((c) => c && [c[0] / 254, c[1] / 204, c[2] / 174]);
  const robot = !L.humanArms, st = L.hairStyle || 'espetado', capped = L.hatKind === 'helmet' || L.hatKind === 'pilot';
  const FD = null; /* rostos extras removidos: fica só o rosto do próprio personagem */
  const P = T.P, X = T.X, V = (k) => [P[k * 3] / 1000, P[k * 3 + 1] / 1000, P[k * 3 + 2] / 1000];
  const wf = (k) => ({ j: [BI[T.J[k * 4]], BI[T.J[k * 4 + 1]], BI[T.J[k * 4 + 2]], BI[T.J[k * 4 + 3]]], w: [T.W[k * 4] / 255, T.W[k * 4 + 1] / 255, T.W[k * 4 + 2] / 255, T.W[k * 4 + 3] / 255] });
  for (let t = 0; t < T.t; t++) { const a = X[t * 3], b = X[t * 3 + 1], c = X[t * 3 + 2]; const pa = V(a), pb = V(b), pc = V(c); const cy = (pa[1] + pb[1] + pc[1]) / 3, cx = (pa[0] + pb[0] + pc[0]) / 3, cz = (pa[2] + pb[2] + pc[2]) / 3, ax = Math.abs(cx);
    const reg = T.C[t], bn = BN[T.TB[t]]; let col, f = SKIN;
    if (FD && bn === 'head' && (reg !== 1 || st === 'careca' || st === 'moicano' || st === 'raspado')) continue; // rosto escolhido no lugar da cabeça do Tom
    const isFoot = bn.startsWith('foot'), isLeg = bn.startsWith('thigh') || bn.startsWith('shin'), isTorso = bn === 'spine' || bn === 'chest' || bn.startsWith('shoulder'), isUA = bn.startsWith('upperArm'), isFA = bn.startsWith('foreArm'), isHand = bn.startsWith('hand');
    if (reg === 1) { // cabelo do modelo (e sobrancelhas)
      const brow = cz > 0.085 && cy < 1.672; if (capped && !brow && cy > 1.68) continue;
      if (!brow && (st === 'careca' || st === 'moicano')) { col = skin; } else if (!brow && st === 'raspado') { col = [skin[0] * 0.45 + hair[0] * 0.55, skin[1] * 0.45 + hair[1] * 0.55, skin[2] * 0.45 + hair[2] * 0.55]; } else { col = brow ? hairD : ((t * 7) % 5 === 0 ? hairD : hair); f = FAB; } }
    else if (reg === 3 || reg === 6) { col = reg === 3 ? [1, 1, 1] : hex(0x30406e); }
    else if (reg === 2 && !(L.shorts && cy < (L.brief ? 0.86 : 0.6))) { col = pants; f = FAB; } /* bermuda com barra reta (sem os rasgos do modelo) */
    else if (reg === 2) { const k = SK[0]; col = [Math.min(1, skin[0] * k[0]), Math.min(1, skin[1] * k[1]), Math.min(1, skin[2] * k[2])]; }
    else { const k = SK[reg] || SK[0]; col = [Math.min(1, skin[0] * k[0]), Math.min(1, skin[1] * k[1]), Math.min(1, skin[2] * k[2])];
      if (isFoot && cy < 0.17 && !L.barefoot) { col = cy < 0.035 ? sole : shoe; f = RUB; }
      else if ((isLeg || bn === 'hips' || isFoot) && cy < 1.035) { if (!L.shorts && !isFoot) { col = cy > 0.985 && !isLeg ? belt : (cy < 0.2 ? pantsD : pants); f = FAB; } else if (L.shorts && cy > (L.brief ? 0.86 : 0.6) && !(L.brief && isLeg && cy < 0.9)) { col = pants; f = FAB; } }
      else if (!L.bareTop && L.humanArms && (isTorso || bn === 'hips') && cy > 0.96) { col = L.topKind === 'jacket' && ax < 0.03 && cz > 0.05 && cy < 1.45 ? shirt : jacket; f = FAB; } /* camisa inteira: tronco e ombros de uma cor só (sem recortes) */
      else if (!L.bareTop && L.humanArms && isUA) { col = L.topKind === 'tshirt' && cy < 1.2 ? col : jacket; if (col === jacket) f = FAB; } /* manga: curta (camiseta) ou o braço todo */
      else if (!L.bareTop && (isTorso || bn === 'hips') && cy > 0.96 && cy < 1.47) { col = (ax < 0.055 && cz > 0.05 && cy > 1.04 && cy < 1.45) ? shirt : (cy < 1.0 ? jacketD : jacket); f = FAB; }
      else if (isUA && !L.bareTop && (cy > 1.25 || (L.humanArms && L.topKind !== 'tshirt'))) { col = cy < 1.27 && !L.humanArms ? jacketD : jacket; f = FAB; }
      else if (isFA && !L.bareTop && L.humanArms && L.topKind !== 'tshirt' && cy > 0.955) { col = cy < 0.975 ? jacketD : jacket; f = FAB; }
      else if (robot && (isFA || isHand || (isUA && cy < 1.4))) { col = ((t * 13) % 4 === 0) ? metalD : (isHand ? metalD : metal); f = MET; } }
    mb.setColor(col, f); const q = [a, b, c]; let qi = 0; mb.weightFn = () => wf(q[qi++]); mb.flatTri(pa, pb, pc, col); }
  mb.weightFn = null;
  if (FD) { const FP = FD.P, hI = I.head, nI = I.neck; // rosto: cabeça na pele escolhida, pescoço emendando no do corpo
    for (let t = 0; t < FD.n; t++) { const v = [0, 1, 2].map((q) => [FP[t * 9 + q * 3] / 1000, FP[t * 9 + q * 3 + 1] / 1000, FP[t * 9 + q * 3 + 2] / 1000]); const k = FD.R[t] / 100;
      const col = [Math.min(1, skin[0] * k), Math.min(1, skin[1] * k), Math.min(1, skin[2] * k)]; mb.setColor(col, SKIN); let qi = 0;
      mb.weightFn = () => { const h = Math.max(0, Math.min(1, (v[qi++][1] - 1.5) / 0.05)); return { j: [hI, nI, 0, 0], w: [h, 1 - h, 0, 0] }; }; mb.flatTri(v[0], v[1], v[2], col); }
    mb.weightFn = null; }
  if (robot) for (const sd of ['L', 'R']) { const x = sd === 'L' ? 0.225 : -0.225, o = sd === 'L' ? 1 : -1; // luzes azuis dos braços robóticos
    mb.setBone(I['upperArm' + sd]); if (L.bareTop) { S(blueD, MET); mb.box(M(x + o * 0.056, 1.3, 0), 0.006, 0.12, 0.02, blueD); S(blue, GLOW); mb.box(M(x + o * 0.059, 1.3, 0), 0.004, 0.08, 0.008, blue); }
    S(blueD, MET); mb.box(M(x + o * 0.05, 1.22, 0), 0.008, 0.06, 0.016, blueD);
    mb.setBone(I['foreArm' + sd]); S(blueD, MET); mb.cylinder(M(x, 1.162), 0.054, 0.054, 0.012, 10, blueD); mb.box(M(x + o * 0.049, 1.05, 0.005), 0.006, 0.14, 0.022, blueD);
    S(blue, GLOW); mb.box(M(x + o * 0.052, 1.05, 0.005), 0.004, 0.1, 0.008, blue); mb.box(M(x, 1.06, -0.05), 0.024, 0.07, 0.004, blue);
    S(metalL, MET); mb.cylinder(M(x, 0.93), 0.046, 0.046, 0.02, 8, metalL); }
  // penteados extras por cima do cabelo do modelo
  mb.setBone(I.head); const hy = 1.69;
  if (!capped) { if (st === 'afro' || st === 'coque' || st === 'trancas') newHair(mb, S, st, hy, hair, hairD, spike);
    if (st === 'moicano') { S(hair, FAB); mb.roundBox(M(0, hy + 0.1, -0.02), 0.06, 0.07, 0.22, hair, 0.03, 2); for (let i = 0; i < 7; i++) { const z = 0.08 - i * 0.028; spike([0, hy + 0.12 - Math.abs(z) * 0.2, z], [0, 1, -0.5], 0.07, 0.028, hair); } }
    if (st === 'rabo') { S(hair, FAB); mb.roundBox(M(0, hy + 0.09, -0.12), 0.08, 0.07, 0.07, hairD, 0.03, 1); for (let i = 0; i < 7; i++) { const sx = (i - 3) * 0.012; spike([sx, hy + 0.09, -0.14], [sx * 2, -1, -0.32 - (i % 2) * 0.1], 0.3 + (i % 3) * 0.04, 0.034, i % 3 ? hair : hairD); } }
    if (st === 'longo') { for (let i = 0; i < 9; i++) { const x = -0.1 + i * 0.025; spike([x, hy + 0.05, -0.1 - Math.abs(x) * 0.2], [x * 0.8, -1, -0.25], 0.17 + r() * 0.04, 0.034, i % 3 ? hair : hairD); }
      for (const sd of [-1, 1]) spike([sd * 0.11, hy + 0.05, 0.03], [sd * 0.25, -1, 0.1], 0.13, 0.028, hair); } }
  return true; }

// ---------- personagem masculino modular (GLB enviado: corpo realista + roupas de verdade, já reposado no esqueleto do jogo) ----------
// Roupa vestida vem dos itens: camiseta / camisa de manga longa / jaqueta (sobre a camisa), calça com cinto ou short, tênis ou bota.
// As cores dos itens tingem a roupa (mantendo as dobras da textura); a pele segue o tom escolhido e o couro cabeludo a cor do cabelo.
let MAN = null;
function manData() { if (MAN !== null) return MAN; try { const b = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
    const un = (o) => { const G = { n: o.n, t: o.t, P: new Int16Array(b(o.pos).buffer), X: new Uint16Array(b(o.idx).buffer), J: b(o.j), W: b(o.w), C: b(o.vcol), R: o.vreg ? b(o.vreg) : null, H: o.hide ? new Uint16Array(b(o.hide).buffer) : null };
      // normais suaves por vértice (média das faces): pele e tecido lisos, sem aspecto facetado/borrado
      const N = new Float32Array(G.n * 3), P = G.P, X = G.X; for (let t = 0; t < G.t; t++) { const a = X[t * 3], c1 = X[t * 3 + 1], c2 = X[t * 3 + 2]; const ux = P[c1 * 3] - P[a * 3], uy = P[c1 * 3 + 1] - P[a * 3 + 1], uz = P[c1 * 3 + 2] - P[a * 3 + 2], vx = P[c2 * 3] - P[a * 3], vy = P[c2 * 3 + 1] - P[a * 3 + 1], vz = P[c2 * 3 + 2] - P[a * 3 + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const v of [a, c1, c2]) { N[v * 3] += nx; N[v * 3 + 1] += ny; N[v * 3 + 2] += nz; } }
      for (let v = 0; v < G.n; v++) { const l = Math.hypot(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]) || 1; N[v * 3] /= l; N[v * 3 + 1] /= l; N[v * 3 + 2] /= l; } G.N = N; return G; };
    MAN = { bones: MAN_GLB.bones, body: un(MAN_GLB.body), gar: {} }; for (const k in MAN_GLB.gar) MAN.gar[k] = un(MAN_GLB.gar[k]);
    // pesos: roupa de baixo nunca segue o braço, e roupa/pele perto da mão só segue o braço se a pele embaixo dela for do braço (antes a calça esticava até a mão)
    { const isArm = (j) => { const n = MAN.bones[j] || ''; return /Arm|hand|shoulder/.test(n); }; const dom = (G, v) => { let bi = 0, bw = -1; for (let i = 0; i < 4; i++) if (G.W[v * 4 + i] > bw) { bw = G.W[v * 4 + i]; bi = G.J[v * 4 + i]; } return bi; };
      const B = MAN.body; const strip = (G, v, fb) => { let s = 0; for (let i = 0; i < 4; i++) { if (isArm(G.J[v * 4 + i])) G.W[v * 4 + i] = 0; s += G.W[v * 4 + i]; } if (!s) { G.J[v * 4] = fb; G.W[v * 4] = 255; for (let i = 1; i < 4; i++) G.W[v * 4 + i] = 0; return; } let t = 0; for (let i = 0; i < 4; i++) { G.W[v * 4 + i] = Math.round(G.W[v * 4 + i] * 255 / s); t += G.W[v * 4 + i]; } G.W[v * 4] += 255 - t; };
      const hasArm = (G, v) => { for (let i = 0; i < 4; i++) if (G.W[v * 4 + i] && isArm(G.J[v * 4 + i])) return true; return false; };
      const near = (x, y, z) => { let bd = 1e18, bv = 0; for (let u = 0; u < B.n; u++) { const dx = B.P[u * 3] - x, dy = B.P[u * 3 + 1] - y, dz = B.P[u * 3 + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; bv = u; } } return bv; };
      for (let v = 0; v < B.n; v++) if (B.P[v * 3 + 1] < 1050 && hasArm(B, v) && !isArm(dom(B, v))) strip(B, v, dom(B, v));
      for (const k in MAN.gar) { const G = MAN.gar[k], low = ['pants', 'shorts', 'belt', 'sneakers', 'boots'].includes(k);
        for (let v = 0; v < G.n; v++) { if (!hasArm(G, v)) continue; if (low) { strip(G, v, dom(G, v) && !isArm(dom(G, v)) ? dom(G, v) : 0); continue; } if (G.P[v * 3 + 1] > 1050) continue; const u = near(G.P[v * 3], G.P[v * 3 + 1], G.P[v * 3 + 2]), bd = dom(B, u); if (!isArm(bd)) strip(G, v, bd); } } }
    { const B = MAN.body; let r = 0, g = 0, bl = 0, n = 0; for (let v = 0; v < B.n; v++) if (!B.R[v] && B.P[v * 3 + 1] > 900 && B.P[v * 3 + 1] < 1450) { r += B.C[v * 3]; g += B.C[v * 3 + 1]; bl += B.C[v * 3 + 2]; n++; } MAN.skin = [r / n / 255, g / n / 255, bl / n / 255]; } // tom de pele médio do modelo
    { const B = MAN.body, sl = (MAN.skin[0] + MAN.skin[1] + MAN.skin[2]) / 3; for (let v = 0; v < B.n; v++) { if (B.R[v]) continue; const x = B.P[v * 3] / 1000, y = B.P[v * 3 + 1] / 1000, z = B.P[v * 3 + 2] / 1000, l = (B.C[v * 3] + B.C[v * 3 + 1] + B.C[v * 3 + 2]) / 765;
        if (y > 1.585 && l < sl * 0.8 && (z < 0.035 || (y > 1.70 && z < 0.09)) && !(Math.abs(x) > 0.072 && y < 1.69 && z > -0.03)) B.R[v] = 1; } } /* sombra de cabelo da textura (nuca e laterais) também vira couro cabeludo: careca fica careca de verdade */
    for (const k in MAN.gar) { const G = MAN.gar[k]; let l = 0; for (let v = 0; v < G.n; v++) l += (G.C[v * 3] + G.C[v * 3 + 1] + G.C[v * 3 + 2]) / 765; G.lum = Math.max(0.05, l / G.n); }
  } catch (e) { console.warn('Homem GLB:', e.message); MAN = false; } return MAN; }
export function manOutfit(L) { const top = L.bareTop ? [] : L.topKind === 'jacket' ? ['longshirt', 'jacket'] : L.topKind === 'longshirt' ? ['longshirt'] : ['tshirt'];
  const bottom = L.shorts ? ['shorts'] : ['pants', 'belt']; const feet = L.barefoot ? [] : [L.shoeKind === 'boots' ? 'boots' : 'sneakers']; return [...bottom, ...feet, ...top]; }
function manBody(mb, I, L, r, spike) { const D = manData(); if (!D) return false; const S = (c, f) => mb.setColor(c, f); const BI = D.bones.map((n) => I[n] ?? 0);
  const skin = hex(L.skin ?? 0xe2ae88), hair = hex(L.hair), hairD = shade(hair, 0.72), st = L.hairStyle || 'curto', capped = L.hatKind === 'helmet' || L.hatKind === 'pilot';
  const sk = [skin[0] / D.skin[0], skin[1] / D.skin[1], skin[2] / D.skin[2]], cl = (c) => [Math.min(1, c[0]), Math.min(1, c[1]), Math.min(1, c[2])];
  const tint = { tshirt: L.shirt, longshirt: L.shirt, jacket: L.jacket, pants: L.pants, sneakers: L.shoes, boots: L.shoes, shorts: L.shortCol };
  const wear = manOutfit(L), hidden = new Set(); for (const k of wear) { const G = D.gar[k]; if (G) for (const t of G.H) hidden.add(t); }
  // malha indexada com cor e normal por vértice (suave) e os 4 ossos de cada vértice
  const emit = (G, colV, mat, skip) => { const base = mb.pos.length / 3, P = G.P; mb.flex = mat;
    for (let v = 0; v < G.n; v++) { const k = v; mb.weightFn = () => ({ j: [BI[G.J[k * 4]], BI[G.J[k * 4 + 1]], BI[G.J[k * 4 + 2]], BI[G.J[k * 4 + 3]]], w: [G.W[k * 4] / 255, G.W[k * 4 + 1] / 255, G.W[k * 4 + 2] / 255, G.W[k * 4 + 3] / 255] });
      mb.vert([P[v * 3] / 1000, P[v * 3 + 1] / 1000, P[v * 3 + 2] / 1000], [G.N[v * 3], G.N[v * 3 + 1], G.N[v * 3 + 2]], colV(v)); }
    for (let t = 0; t < G.t; t++) { if (skip && skip.has(t)) continue; mb.tri(base + G.X[t * 3], base + G.X[t * 3 + 1], base + G.X[t * 3 + 2]); } mb.weightFn = null; };
  const B = D.body, hairK = capped ? 0 : st === 'careca' || st === 'moicano' ? 0 : st === 'raspado' ? 0.5 : 0.92;
  const skinOf = (v) => [B.C[v * 3] / 255 * sk[0], B.C[v * 3 + 1] / 255 * sk[1], B.C[v * 3 + 2] / 255 * sk[2]];
  emit(B, (v) => { if (B.R[v] === 1) { /* couro cabeludo: careca = pele lisa (sem a sombra de cabelo da textura); curto/raspado = cor do cabelo */ const base = [skin[0] * 0.95, skin[1] * 0.93, skin[2] * 0.92]; return cl([base[0] * (1 - hairK) + hair[0] * hairK, base[1] * (1 - hairK) + hair[1] * hairK, base[2] * (1 - hairK) + hair[2] * hairK]); } return cl(skinOf(v)); }, SKIN, hidden);
  for (const k of wear) { const G = D.gar[k]; if (!G) continue; const tc = tint[k] != null ? hex(tint[k]) : null, f = k === 'sneakers' || k === 'boots' || k === 'belt' ? RUB : FAB;
    emit(G, (v) => { const c0 = [G.C[v * 3] / 255, G.C[v * 3 + 1] / 255, G.C[v * 3 + 2] / 255]; if (!tc) return c0; const l = Math.min(1.25, ((c0[0] + c0[1] + c0[2]) / 3) / G.lum); return cl([tc[0] * l, tc[1] * l, tc[2] * l]); }, f); }
  // penteados por cima da cabeça (careca/curto/raspado usam só o couro cabeludo)
  mb.setBone(I.head); const hy = 1.69;
  if (!capped) { if (st === 'afro' || st === 'coque' || st === 'trancas') newHair(mb, S, st, hy, hair, hairD, spike);
    if (st === 'espetado') { S(hair, FAB); for (let i = 0; i < 22; i++) { const a = i * 2.4, rr = 0.015 + (i % 4) * 0.02, hh = hy + 0.06 - rr * rr * 2.2; spike([Math.cos(a) * rr, hh, Math.sin(a) * rr - 0.015], [Math.cos(a) * 0.7, 1, Math.sin(a) * 0.7 - 0.35], 0.035 + (i % 3) * 0.01, 0.022, i % 3 ? hair : hairD); } }
    if (st === 'moicano') { S(hair, FAB); mb.roundBox(M(0, hy + 0.08, -0.02), 0.05, 0.05, 0.2, hair, 0.02, 2); for (let i = 0; i < 7; i++) { const z = 0.08 - i * 0.028; spike([0, hy + 0.1 - Math.abs(z) * 0.2, z], [0, 1, -0.5], 0.06, 0.026, hair); } }
    if (st === 'rabo') { S(hair, FAB); mb.roundBox(M(0, hy + 0.06, -0.11), 0.07, 0.06, 0.06, hairD, 0.03, 1); for (let i = 0; i < 7; i++) { const sx = (i - 3) * 0.012; spike([sx, hy + 0.06, -0.13], [sx * 2, -1, -0.32 - (i % 2) * 0.1], 0.28 + (i % 3) * 0.04, 0.032, i % 3 ? hair : hairD); } }
    if (st === 'longo') { for (let i = 0; i < 9; i++) { const x = -0.09 + i * 0.0225; spike([x, hy + 0.04, -0.09 - Math.abs(x) * 0.2], [x * 0.8, -1, -0.25], 0.16 + r() * 0.04, 0.032, i % 3 ? hair : hairD); }
      for (const sd of [-1, 1]) spike([sd * 0.1, hy + 0.04, 0.03], [sd * 0.25, -1, 0.1], 0.12, 0.026, hair); } }
  return true; }

// ---------- personagem feminina (GLB modular já posado e com pesos nos ossos do jogo) ----------
let FEM2 = null;
function fem2Data() { if (FEM2 !== null) return FEM2; try { const D = FEM2_GLB, b = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
    FEM2 = { n: D.n, t: D.t, bones: D.bones, P: new Int16Array(b(D.pos).buffer), X: new Uint16Array(b(D.idx).buffer), J: b(D.j), W: b(D.w), PT: b(D.part), C: b(D.col), F: b(D.fl), TB: b(D.tb) }; } catch (e) { console.warn('Fem GLB:', e.message); FEM2 = false; } return FEM2; }
export const FEM_EYE = [0.041, 1.630, 0.1425]; // centro do olho da mulher (frente)
function fem2Body(mb, I, L, r, spike) { const T = fem2Data(); if (!T) return false; const S = (c, f) => mb.setColor(c, f);
  const BI = T.bones.map((n) => I[n] ?? 0), BN = T.bones;
  const skin = hex(L.skin ?? 0xd27e46), hair = hex(L.hair), hairD = shade(hair, 0.6), clothed = !L.bareTop, topC = hex(clothed ? (L.jacket || L.shirt) : L.shirt), pants = hex(L.pants), shoe = hex(L.shoes);
  const st = L.hairStyle || 'espetado', capped = L.hatKind === 'helmet' || L.hatKind === 'pilot';
  const fullHair = st === 'espetado' || st === 'rabo', noHair = st === 'careca' || st === 'moicano' || st === 'raspado';
  // cor base de cada parte no modelo original: a cor nova segue a variação de tom de cada triângulo
  const BASE = [[33, 36, 40], [44, 49, 54], null, [48, 76, 98], [34, 38, 42], [233, 185, 148], [210, 220, 221], null];
  const tint = (c, k, t) => { const B = BASE[k]; return [Math.min(1, c[0] * T.C[t * 3] / B[0]), Math.min(1, c[1] * T.C[t * 3 + 1] / B[1]), Math.min(1, c[2] * T.C[t * 3 + 2] / B[2])]; };
  const P = T.P, X = T.X, V = (k) => [P[k * 3] / 1000, P[k * 3 + 1] / 1000, P[k * 3 + 2] / 1000];
  const wf = (k) => ({ j: [BI[T.J[k * 4]], BI[T.J[k * 4 + 1]], BI[T.J[k * 4 + 2]], BI[T.J[k * 4 + 3]]], w: [T.W[k * 4] / 255, T.W[k * 4 + 1] / 255, T.W[k * 4 + 2] / 255, T.W[k * 4 + 3] / 255] });
  for (let t = 0; t < T.t; t++) { const a = X[t * 3], b = X[t * 3 + 1], c = X[t * 3 + 2], k = T.PT[t], fl = T.F[t]; const pa = V(a), pb = V(b), pc = V(c), cy = (pa[1] + pb[1] + pc[1]) / 3;
    let col, f = SKIN;
    if (k === 0) col = tint(hairD, 0, t);
    else if (k === 1 || k === 2) { if (noHair || capped && cy > 1.66) continue; if ((fl & 16) && !fullHair) continue; col = k === 2 ? [T.C[t * 3] / 255, T.C[t * 3 + 1] / 255, T.C[t * 3 + 2] / 255] : tint(hair, 1, t); f = FAB; }
    else if (k === 3) { col = tint(pants, 3, t); f = FAB; }
    else if (k === 4) { if (L.barefoot) continue; col = tint(shoe, 4, t); f = RUB; }
    else if (k === 6) { col = tint(topC, 6, t); f = FAB; }
    else if (k === 7) continue; /* o olho original era só um risco: olhos novos abaixo */
    else { if ((fl & 1) && !L.barefoot) continue; col = tint(skin, 5, t);
      if (clothed && (fl & 2)) { col = tint(topC, 5, t); f = FAB; } else if (!L.shorts && (fl & 4) && cy > 0.1) { col = tint(pants, 5, t); f = FAB; }
      else if (st === 'raspado' && BN[T.TB[t]] === 'head' && cy > 1.7) col = [skin[0] * 0.5 + hair[0] * 0.5, skin[1] * 0.5 + hair[1] * 0.5, skin[2] * 0.5 + hair[2] * 0.5]; }
    mb.setColor(col, f); const q = [a, b, c]; let qi = 0; mb.weightFn = () => wf(q[qi++]); mb.flatTri(pa, pb, pc, col); }
  mb.weightFn = null;
  mb.setBone(I.head); const hy = 1.66;
  // olhos: branco, íris castanha, pupila, brilho e a linha dos cílios em cima (as pálpebras do piscar ficam por cima, ver blink.js)
  for (const sd of [-1, 1]) { const ex = sd * FEM_EYE[0], ey = FEM_EYE[1], ez = FEM_EYE[2]; const wht = [0.95, 0.94, 0.92], iris = hex(L.eyes ?? 0x5a3418), blk = [0.03, 0.025, 0.02], lash = [0.06, 0.05, 0.05];
    S(wht, 0.3); mb.sphere(M(ex, ey, ez - 0.0135), 0.0168, 10, 7, wht, 0.72); S(iris, 0.25); mb.sphere(M(ex, ey - 0.0005, ez - 0.0035), 0.0086, 10, 7, iris, 1);
    S(blk, 0.1); mb.sphere(M(ex, ey - 0.0005, ez + 0.0012), 0.0042, 8, 6, blk, 1); S([1, 1, 1], 0.02); mb.sphere(M(ex + 0.0032, ey + 0.003, ez + 0.0042), 0.0016, 6, 4, [1, 1, 1], 1);
    S(lash, 0.4); mb.box(M(ex, ey + 0.0105, ez - 0.001, 0, 1, 0, -sd * 0.12), 0.034, 0.0035, 0.008, lash); }
  if (!capped) { if (st === 'afro' || st === 'coque' || st === 'trancas') newHair(mb, S, st, hy, hair, hairD, spike);
    if (st === 'moicano') { S(hair, FAB); mb.roundBox(M(0, hy + 0.1, -0.02), 0.06, 0.07, 0.22, hair, 0.03, 2); for (let i = 0; i < 7; i++) { const z = 0.08 - i * 0.028; spike([0, hy + 0.12 - Math.abs(z) * 0.2, z], [0, 1, -0.5], 0.07, 0.028, hair); } }
    if (st === 'longo') for (let i = 0; i < 10; i++) { const x = -0.1 + i * 0.022; spike([x, hy + 0.08, -0.07 - Math.abs(x) * 0.2], [x * 0.8, -1, -0.2], 0.26 + r() * 0.04, 0.034, i % 3 ? hair : hairD); } }
  return true; }

export const LOOK_DEFAULT = { name: 'Sobrevivente', sex: 'm', hair: 0x3b2417, hairStyle: 'espetado', jacket: 0x34353b, shirt: 0xb4b4b8, pants: 0x29292e, shoes: 0x2a2a2e };
export const HAIR_STYLES = { espetado: 'Espetado', curto: 'Curto', longo: 'Longo', moicano: 'Moicano', rabo: 'Rabo de cavalo', raspado: 'Raspado', careca: 'Careca', afro: 'Black power', coque: 'Coque', trancas: 'Tranças' };
const NEWH = new Set(['raspado', 'careca', 'afro', 'coque', 'trancas']);
export const SKIN_TONES = [0xf3d2b8, 0xe2ae88, 0xc98e62, 0xa86e45, 0x8a5634, 0x5e3a22]; // branca, clara, parda, bronzeada, morena, preta
function newHair(mb, S, st, hy, hair, hairD, spike) { S(hair, FAB);
  if (st === 'raspado') { mb.roundBox(M(0, hy + 0.055, -0.02), 0.212, 0.1, 0.222, hair, 0.05, 2); return; }
  if (st === 'afro') { mb.sphere(M(0, hy + 0.08, -0.03), 0.17, 14, 10, hair, 1.0); return; }
  if (st === 'coque') { mb.roundBox(M(0, hy + 0.06, -0.02), 0.218, 0.11, 0.228, hair, 0.05, 2); S(hairD, FAB); mb.sphere(M(0, hy + 0.15, -0.09), 0.06, 10, 8, hairD, 1.0); return; }
  if (st === 'trancas') { mb.roundBox(M(0, hy + 0.06, -0.02), 0.218, 0.11, 0.228, hair, 0.05, 2); for (let i = 0; i < 9; i++) { const a = -1.2 + i * 0.3, x = Math.sin(a) * 0.1, z = -0.04 - Math.cos(a) * 0.08; spike([x, hy + 0.06, z], [x * 0.6, -1, z * 0.6 - 0.1], 0.24, 0.018, i % 2 ? hair : hairD); } return; } }
const SKIN = 0.76, FAB = 0.83, MET = 0.5, RUB = 0.7, GLOW = 0.02;
const B = (name, parent, pos) => ({ name, parent, pos });

// esqueleto adulto (~1,80 m) com os mesmos ossos do humano (as animações servem)
export function makeChibiSkeleton() {
  return new Skeleton([
    B('hips', -1, [0, 0.98, 0]), B('spine', 0, [0, 0.12, 0]), B('chest', 1, [0, 0.2, 0]), B('neck', 2, [0, 0.2, 0]), B('head', 3, [0, 0.07, 0]),
    B('shoulderL', 2, [0.08, 0.15, 0]), B('upperArmL', 5, [0.145, 0, 0]), B('foreArmL', 6, [0, -0.28, 0]), B('handL', 7, [0, -0.25, 0]),
    B('shoulderR', 2, [-0.08, 0.15, 0]), B('upperArmR', 9, [-0.145, 0, 0]), B('foreArmR', 10, [0, -0.28, 0]), B('handR', 11, [0, -0.25, 0]),
    B('thighL', 0, [0.1, -0.04, 0]), B('shinL', 13, [0, -0.44, 0]), B('footL', 14, [0, -0.43, 0]),
    B('thighR', 0, [-0.1, -0.04, 0]), B('shinR', 16, [0, -0.44, 0]), B('footR', 17, [0, -0.43, 0]),
  ]);
}
const alignTo = (from, dir) => { const l = Math.hypot(...dir) || 1; const n = dir.map((v) => v / l); const q = n[1] < -0.9999 ? [1, 0, 0, 0] : quat.normalize([n[2], 0, -n[0], 1 + n[1]]); return mat4.fromTRS(mat4.create(), from, q, [1, 1, 1]); };

// Mesmo visual da arte (low-poly facetado, cabelo espetado, jaqueta aberta, braços robóticos azuis, cargo e tênis),
// em proporções de adulto.
export function buildChibiMesh(skel, look = {}) {
  const L = { ...LOOK_DEFAULT, ...look }; const I = skel.index; const r = rng(7);
  const mb = new MeshBuilder({ skinned: true });
  const skin = hex(L.skin ?? 0xe2ae88), skinD = shade(skin, 0.88), hair = hex(L.hair), hairD = shade(hair, 0.72), jacket = hex(L.jacket), jacketD = shade(jacket, 0.7), jacketL = shade(jacket, 1.25);
  const shirt = hex(L.shirt), shirtD = shade(shirt, 0.82), pants = hex(L.pants), pantsD = shade(pants, 0.72), shoe = hex(L.shoes), sole = hex(0xc4c4c6), metal = hex(0x4a4d55), metalD = hex(0x26282d), metalL = hex(0x7a7e88), blue = hex(0x2aa8ff), blueD = hex(0x1d4a6e), eyeC = hex(0x1c1410), white = hex(0xf2f2f2), belt = hex(0x1a1a1c), buckle = hex(0x9ea0a6);
  const S = (c, f) => mb.setColor(c, f);
  const spike = (base, dir, len, rad, c, seg = 4) => { S(c, FAB); mb.cylinder(alignTo(base, dir), rad, 0.002, len, seg, c); };
  if (L.suit === 'ratsuit') { ratBody(mb, I); return finish(mb, I); }
  if (L.pack) packMesh(mb, I, L.pack);
  if (L.vestCol) { mb.setBone(I.chest); const vc = hex(L.vestCol); S(vc, L.vestMetal ? MET : FAB); mb.roundBox(M(0, 1.33, 0.01), 0.45, 0.3, 0.27, vc, 0.06, 1); S(shade(vc, 0.75), FAB); for (const sx of [-1, 1]) mb.box(M(sx * 0.11, 1.3, 0.143), 0.13, 0.14, 0.02, shade(vc, 0.75)); for (const sx of [-1, 1]) mb.box(M(sx * 0.12, 1.47, 0), 0.07, 0.03, 0.3, shade(vc, 0.8)); }
  if (L.hatKind === 'nvg') { mb.setBone(I.head); const hy2 = 1.69, bk = hex(0x26272b), bkL = hex(0x3a3c42), gr = hex(0x3cff50);
    S(bk, RUB); mb.roundBox(M(0, hy2 + 0.035, -0.005), 0.225, 0.04, 0.245, bk, 0.015, 1); mb.box(M(0, hy2 + 0.115, -0.01), 0.04, 0.02, 0.22, bk); // tiras
    S(bkL, MET); mb.roundBox(M(0, hy2 + 0.03, 0.15), 0.17, 0.08, 0.07, bkL, 0.015, 1); mb.box(M(0, hy2 + 0.085, 0.14), 0.05, 0.035, 0.05, bk);
    for (const sd of [-1, 1]) { S(bk, MET); mb.cylinder(M(sd * 0.048, hy2 + 0.02, 0.2, 0, 1, Math.PI / 2), 0.033, 0.03, 0.06, 8, bk); S(gr, L.nvgLit ? GLOW : FAB); mb.cylinder(M(sd * 0.048, hy2 + 0.02, 0.232, 0, 1, Math.PI / 2), 0.024, 0.024, 0.006, 8, L.nvgLit ? gr : hex(0x1c3a20)); }
    S(gr, L.nvgCell ? GLOW : FAB); mb.box(M(0, hy2 + 0.068, 0.186), 0.04, 0.01, 0.005, L.nvgCell ? gr : hex(0x1c2a1e)); }
  else if (L.hatKind === 'pilot') { mb.setBone(I.head); const hy2 = 1.69; const hc = hex(0x2c3238), dk = hex(0x16181a), cu = hex(0x3a3e42), vz = hex(0x1c2a36); // capacete de piloto: casco fechado, viseira levantada, fone nas orelhas e microfone na frente da boca
    S(hc, MET); mb.roundBox(M(0, hy2 + 0.09, -0.01), 0.27, 0.17, 0.29, hc, 0.08, 2); mb.box(M(0, hy2 + 0.02, -0.02), 0.285, 0.05, 0.28, shade(hc, 0.85)); S(vz, 0.25); mb.roundBox(M(0, hy2 + 0.17, 0.12, 0, 1, -0.35), 0.22, 0.05, 0.08, vz, 0.02, 1);
    S(cu, FAB); for (const sx of [-1, 1]) { mb.cylinder(M(sx * 0.15, hy2 - 0.01, 0.0, 0, 1, 0, Math.PI / 2), 0.055, 0.055, 0.05, 12, cu); }
    S(dk, FAB); mb.box(M(-0.15, hy2 - 0.055, 0.07, -0.45, 1, 0.35), 0.016, 0.016, 0.15, dk); S(hex(0x0a0a0a), FAB); mb.sphere(M(-0.11, hy2 - 0.1, 0.14), 0.022, 8, 6, hex(0x0a0a0a)); }
  else if (L.hatKind) { mb.setBone(I.head); const hy2 = 1.69; if (L.hatKind === 'helmet') { const hc = hex(0x4a5432); S(hc, MET); mb.roundBox(M(0, hy2 + 0.1, -0.005), 0.25, 0.14, 0.26, hc, 0.07, 2); mb.box(M(0, hy2 + 0.04, 0.0), 0.27, 0.03, 0.28, shade(hc, 0.8)); } else { const st = hex(0xd8c078); S(st, FAB); mb.cylinder(M(0, hy2 + 0.09), 0.25, 0.25, 0.02, 14, st); mb.cylinder(M(0, hy2 + 0.1), 0.12, 0.1, 0.1, 12, st); S(hex(0x8a3020), FAB); mb.cylinder(M(0, hy2 + 0.115), 0.122, 0.122, 0.025, 12, hex(0x8a3020)); } }

  if (L.noBody) return finish(mb, I, 'H'); // corpo vem do modelo GLB original (hero.js): aqui só os acessórios (mochila, colete, chapéu…)
  const skinC = hex(L.skin ?? 0xe2ae88);
  if (L.sex === 'f' && !L.allowFem) { /* mulher removida: só o homem */ } else if (L.sex === 'f') { if (fem2Body(mb, I, L, r, spike)) { const d = finish(mb, I, 'G'); d.eyes = { p: [FEM_EYE[0], FEM_EYE[1], FEM_EYE[2] + 0.0035], s: [0.038, 0.033, 0.0125], skin: skinC, k: 0.7 }; return d; } femBody2(mb, I, L, r, spike); return finish(mb, I, 'F'); }
  if (!L.tom && manBody(mb, I, L, r, spike)) { const d = finish(mb, I, 'H'); d.eyes = { p: [0.035, 1.65, 0.1035], s: [0.034, 0.032, 0.011], skin: skinC }; return d; } /* homem novo (GLB modular) */
  if (tomBody(mb, I, L, r, spike)) { const d = finish(mb, I, 'T'); d.eyes = tomEyes(L, skinC); return d; }
  // ---------- quadril e cinto ----------
  mb.setBone(I.hips);
  S(pants, FAB); mb.roundBox(M(0, 0.93, 0), 0.34, 0.16, 0.21, pants, 0.05);
  if (L.shorts) { S(shade(pants, 0.7), FAB); mb.box(M(0, 1.0, 0), 0.35, 0.03, 0.215, shade(pants, 0.7)); S(hex(0xe8e8e8), FAB); for (const sd of [-1, 1]) mb.box(M(sd * 0.015, 0.96, 0.11, 0, 1, 0, sd * 0.2), 0.008, 0.07, 0.006, hex(0xe8e8e8)); }
  else {   S(belt, RUB); mb.box(M(0, 1.005, 0), 0.35, 0.04, 0.215, belt); S(buckle, MET); mb.box(M(0, 1.005, 0.109), 0.055, 0.035, 0.008, buckle); }
  if (L.bareTop) { /* sem camisa: peito e barriga de pele (personagem começa só de short) */
    mb.setBone(I.spine); S(skin, SKIN); mb.roundBox(M(0, 1.15, 0), 0.32, 0.26, 0.2, skin, 0.07); S(skinD, SKIN); mb.box(M(0, 1.06, 0.1), 0.014, 0.018, 0.008, skinD); mb.box(M(0, 1.15, 0.101), 0.005, 0.12, 0.005, skinD);
    for (const sd of [-1, 1]) for (const y of [1.12, 1.18]) mb.box(M(sd * 0.04, y, 0.1), 0.045, 0.005, 0.005, skinD);
    mb.setBone(I.chest); S(skin, SKIN); mb.roundBox(M(0, 1.37, 0), 0.4, 0.26, 0.22, skin, 0.08); for (const sd of [-1, 1]) mb.roundBox(M(sd * 0.075, 1.36, 0.075), 0.13, 0.1, 0.08, skin, 0.035);
    S(skinD, SKIN); mb.box(M(0, 1.35, 0.112), 0.006, 0.09, 0.006, skinD); for (const sd of [-1, 1]) mb.box(M(sd * 0.075, 1.31, 0.112), 0.11, 0.006, 0.006, skinD); mb.roundBox(M(0, 1.46, -0.01), 0.26, 0.06, 0.16, skin, 0.025); }
  else {
  // ---------- tronco: jaqueta aberta com capuz, camiseta clara em V ----------
  mb.setBone(I.spine);
  S(jacket, FAB); mb.roundBox(M(0, 1.15, 0), 0.36, 0.26, 0.22, jacket, 0.06);
  for (const sd of [-1, 1]) { mb.roundBox(M(sd * 0.13, 1.04, 0.01), 0.12, 0.09, 0.23, jacket, 0.03); S(jacketD, FAB); mb.box(M(sd * 0.12, 1.1, 0.113), 0.07, 0.014, 0.012, jacketD); S(jacket, FAB); }
  mb.setBone(I.chest);
  S(jacket, FAB); mb.roundBox(M(0, 1.37, 0), 0.42, 0.26, 0.235, jacket, 0.07);
  S(shirt, FAB); mb.box(M(0, 1.26, 0.113), 0.14, 0.42, 0.012, shirt); S(shirtD, FAB); mb.box(M(0, 1.455, 0.115), 0.08, 0.05, 0.01, shirtD);
  S(skin, SKIN); mb.box(M(0, 1.46, 0.118), 0.05, 0.04, 0.008, skin);
  for (const sd of [-1, 1]) { S(jacketL, FAB); mb.box(M(sd * 0.084, 1.32, 0.121, 0, 1, 0, sd * 0.05), 0.04, 0.32, 0.02, jacketL);
    S(jacketD, FAB); mb.box(M(sd * 0.075, 1.475, 0.08, 0, 1, -0.4, sd * 0.4), 0.06, 0.06, 0.035, jacketD); }
  S(jacketD, FAB); mb.roundBox(M(0, 1.47, -0.11), 0.27, 0.11, 0.1, jacketD, 0.04); mb.roundBox(M(0, 1.41, -0.14), 0.2, 0.09, 0.045, jacket, 0.02); // capuz caído
  }
  // ---------- pescoço e cabeça ----------
  mb.setBone(I.neck); S(skinD, SKIN); mb.cylinder(M(0, 1.47), 0.05, 0.052, 0.13, 8, skinD);
  mb.setBone(I.head);
  const hy = 1.69;
  S(skin, SKIN); mb.roundBox(M(0, hy, 0.01), 0.2, 0.22, 0.22, skin, 0.06, 2);
  mb.roundBox(M(0, hy - 0.085, 0.035), 0.15, 0.08, 0.16, skin, 0.04, 2); // queixo e mandíbula
  for (const sd of [-1, 1]) mb.roundBox(M(sd * 0.102, hy - 0.01, 0.0), 0.022, 0.05, 0.04, skinD, 0.01, 1);
  const fz = 0.121;
  for (const sd of [-1, 1]) { const ex = sd * 0.043;
    S(white, SKIN); mb.box(M(ex, hy + 0.005, fz), 0.046, 0.04, 0.005, white);
    S(eyeC, SKIN); mb.box(M(ex - sd * 0.003, hy + 0.001, fz + 0.003), 0.03, 0.038, 0.005, eyeC);
    S(white, SKIN); mb.box(M(ex - sd * 0.008 + 0.004, hy + 0.012, fz + 0.006), 0.008, 0.008, 0.003, white);
    S(hairD, FAB); mb.box(M(ex + sd * 0.003, hy + 0.04, fz + 0.004, 0, 1, 0, -sd * 0.2), 0.055, 0.016, 0.012, hairD); }
  S(skinD, SKIN); mb.box(M(0, hy - 0.03, fz + 0.008), 0.018, 0.035, 0.016, skinD);
  S(shade(skinD, 0.75), SKIN); mb.box(M(0, hy - 0.075, fz - 0.002), 0.035, 0.008, 0.008, shade(skinD, 0.75));
  // cabelo em blocos espetados com franja
  const st = L.hairStyle; const big = st === 'curto' ? 0.55 : 1;
  if (NEWH.has(st)) newHair(mb, S, st, hy, hair, hairD, spike);
  else if (st !== 'moicano') { S(hair, FAB); mb.roundBox(M(0, hy + 0.07, -0.02), 0.225, 0.13, 0.235, hair, 0.05, 2); mb.roundBox(M(0, hy + 0.005, -0.065), 0.215, 0.15, 0.12, hair, 0.04, 2);
    for (const sd of [-1, 1]) mb.roundBox(M(sd * 0.1, hy + 0.035, 0.03), 0.026, 0.08, 0.1, hair, 0.012, 1); }
  else { S(hair, FAB); mb.roundBox(M(0, hy + 0.1, -0.02), 0.07, 0.09, 0.22, hair, 0.03, 2); }
  if (st === 'espetado' || st === 'curto') for (let i = 0; i < 26; i++) { const a = r() * Math.PI * 2, el = 0.15 + r() * 1.25; const dx = Math.cos(a) * Math.cos(el), dz = Math.sin(a) * Math.cos(el) - 0.25, dy = Math.sin(el);
    if (dz > 0.35 && dy < 0.6) continue; const base = [dx * 0.075, hy + 0.08 + dy * 0.04, -0.02 + dz * 0.075];
    spike(base, [dx * 0.8, dy + 0.35, dz * 0.8 - 0.35], (0.05 + r() * 0.05) * big, (0.03 + r() * 0.013) * (0.8 + big * 0.2), r() < 0.3 ? hairD : hair); }
  if (st === 'rabo') { S(hair, FAB); mb.roundBox(M(0, hy + 0.115, -0.1), 0.09, 0.08, 0.08, hairD, 0.03, 1); // prendedor do rabo no alto da cabeça
    for (let i = 0; i < 7; i++) { const sx = (i - 3) * 0.012; spike([sx, hy + 0.12, -0.13], [sx * 2, -1, -0.32 - (i % 2) * 0.1], 0.3 + (i % 3) * 0.04, 0.034, i % 3 ? hair : hairD); }
    for (const sd of [-1, 1]) { spike([sd * 0.1, hy + 0.06, 0.05], [sd * 0.18, -1, 0.15], 0.12, 0.024, hair); spike([sd * 0.105, hy + 0.04, 0.0], [sd * 0.2, -1, 0.05], 0.1, 0.022, hairD); } }
  if (st === 'moicano') for (let i = 0; i < 7; i++) { const z = 0.08 - i * 0.028; spike([0, hy + 0.13 - Math.abs(z) * 0.2, z], [0, 1, -0.5], 0.07, 0.028, hair); }
  if (st === 'longo') { for (let i = 0; i < 9; i++) { const x = -0.1 + i * 0.025; spike([x, hy + 0.05, -0.08 - Math.abs(x) * 0.2], [x * 0.8, -1, -0.25], 0.15 + r() * 0.04, 0.034, i % 3 ? hair : hairD); }
    for (const sd of [-1, 1]) spike([sd * 0.095, hy + 0.05, 0.04], [sd * 0.25, -1, 0.1], 0.12, 0.028, hair); }
  if (st !== 'moicano' && !NEWH.has(st)) for (let i = 0; i < 6; i++) { const x = -0.075 + i * 0.03; spike([x, hy + 0.115, 0.075], [x * 1.4 + (r() - 0.5) * 0.4, -0.7, 1.0], (st === 'curto' ? 0.04 : 0.07) + r() * 0.02, 0.026, i % 2 ? hair : hairD); }
  // ---------- braços: manga curta da jaqueta + braço robótico com luzes azuis ----------
  for (const sd of ['L', 'R']) { const x = sd === 'L' ? 0.225 : -0.225, o = sd === 'L' ? 1 : -1;
    if (L.bareTop && L.humanArms) { mb.setBone(I['shoulder' + sd]); S(skin, SKIN); mb.sphere(M(x - o * 0.02, 1.43, 0), 0.07, 10, 7, skin, 1.0); mb.setBone(I['upperArm' + sd]); mb.cylinder(M(x, 1.2), 0.05, 0.06, 0.24, 8, skin); mb.sphere(M(x, 1.31, 0.012), 0.05, 8, 6, skin, 1.4); }
    else if (L.bareTop) { /* sem camisa: o braço robótico inteiro aparece, encaixado no ombro */ mb.setBone(I['shoulder' + sd]); S(skin, SKIN); mb.sphere(M(x - o * 0.035, 1.43, 0), 0.06, 10, 7, skin, 1.0);
      S(metalD, MET); mb.sphere(M(x - o * 0.005, 1.43, 0), 0.066, 10, 7, metalD, 1.0); S(metal, MET); mb.roundBox(M(x + o * 0.005, 1.45, 0), 0.12, 0.07, 0.13, metal, 0.03); S(blueD, MET); mb.box(M(x + o * 0.066, 1.43, 0), 0.006, 0.05, 0.05, blueD); S(blue, GLOW); mb.box(M(x + o * 0.069, 1.43, 0), 0.004, 0.03, 0.012, blue);
      mb.setBone(I['upperArm' + sd]); S(metal, MET); mb.roundBox(M(x, 1.3, 0), 0.1, 0.18, 0.1, metal, 0.03); S(metalD, MET); mb.cylinder(M(x, 1.24), 0.04, 0.04, 0.18, 8, metalD); mb.box(M(x, 1.33, 0.051), 0.07, 0.01, 0.006, metalD); S(blueD, MET); mb.box(M(x + o * 0.051, 1.3, 0), 0.006, 0.12, 0.02, blueD); S(blue, GLOW); mb.box(M(x + o * 0.054, 1.3, 0), 0.004, 0.08, 0.008, blue); }
    else { mb.setBone(I['shoulder' + sd]); S(jacket, FAB); mb.roundBox(M(x - o * 0.025, 1.44, 0), 0.14, 0.12, 0.15, jacket, 0.05);
    mb.setBone(I['upperArm' + sd]); S(jacket, FAB); mb.cylinder(M(x, 1.31), 0.064, 0.07, 0.13, 8, jacket); S(jacketD, FAB); mb.cylinder(M(x, 1.305), 0.066, 0.066, 0.014, 8, jacketD); }
    if (L.humanArms) { // NPCs: braço humano com manga comprida e mão de pele (só o jogador tem braço robótico)
      { const J = L.bareTop ? skin : jacket; S(J, L.bareTop ? SKIN : FAB); if (!L.bareTop) mb.cylinder(M(x, 1.18), 0.058, 0.064, 0.14, 8, J); mb.setBone(I['foreArm' + sd]); mb.sphere(M(x, 1.17), 0.05, 8, 6, J); mb.cylinder(M(x, 0.95), 0.045, 0.052, 0.22, 8, J); }
      S(jacketD, FAB); mb.cylinder(M(x, 0.945), 0.054, 0.054, 0.02, 8, jacketD); S(skinD, SKIN); mb.cylinder(M(x, 0.915), 0.038, 0.04, 0.035, 8, skinD);
      mb.setBone(I['hand' + sd]); S(skin, SKIN); mb.roundBox(M(x, 0.87, 0.005), 0.07, 0.07, 0.042, skin, 0.014);
      for (let f = 0; f < 4; f++) { const fx = x - 0.025 + f * 0.017; mb.box(M(fx, 0.815, 0.01), 0.014, 0.05, 0.015, skin); mb.box(M(fx, 0.783, 0.011), 0.013, 0.022, 0.014, skinD); }
      mb.box(M(x - o * 0.038, 0.86, 0.02, 0, 1, 0, o * 0.5), 0.016, 0.045, 0.016, skin); continue; }
    S(metal, MET); mb.cylinder(M(x, 1.18), 0.046, 0.052, 0.13, 8, metal); S(blueD, MET); mb.box(M(x + o * 0.048, 1.24, 0), 0.008, 0.07, 0.016, blueD);
    mb.setBone(I['foreArm' + sd]); S(metalD, MET); mb.sphere(M(x, 1.17), 0.054, 8, 6, metalD); S(blueD, MET); mb.cylinder(M(x, 1.162), 0.056, 0.056, 0.012, 10, blueD);
    S(metal, MET); mb.roundBox(M(x, 1.03, 0), 0.1, 0.22, 0.105, metal, 0.028); S(metalD, MET); mb.box(M(x, 1.08, 0.054), 0.075, 0.01, 0.006, metalD); mb.box(M(x, 0.99, 0.054), 0.075, 0.01, 0.006, metalD);
    S(blueD, MET); mb.box(M(x + o * 0.051, 1.03, 0), 0.006, 0.14, 0.022, blueD); mb.box(M(x, 1.05, -0.054), 0.03, 0.09, 0.004, blueD);
    S(metalL, MET); mb.cylinder(M(x, 0.915), 0.041, 0.041, 0.022, 8, metalL);
    mb.setBone(I['hand' + sd]); S(metalD, MET); mb.roundBox(M(x, 0.87, 0.005), 0.075, 0.075, 0.045, metalD, 0.012);
    for (let f = 0; f < 4; f++) { const fx = x - 0.027 + f * 0.018; mb.box(M(fx, 0.81, 0.01), 0.015, 0.055, 0.016, metal); mb.box(M(fx, 0.775, 0.012), 0.014, 0.024, 0.015, metalD); }
    mb.box(M(x - o * 0.04, 0.86, 0.02, 0, 1, 0, o * 0.5), 0.017, 0.05, 0.017, metal); }
  // ---------- pernas: calça cargo larga, bolsos, joelheira e tênis de sola clara ----------
  for (const sd of ['L', 'R']) { const x = sd === 'L' ? 0.1 : -0.1, o = sd === 'L' ? 1 : -1;
    if (L.shorts) { /* short / sunga: só o alto da coxa coberto, o resto é perna */ mb.setBone(I['thigh' + sd]); S(skin, SKIN); mb.cylinder(M(x, 0.5), 0.058, 0.08, 0.3, 8, skin); S(pants, FAB); mb.cylinder(M(x, 0.74), 0.084, 0.094, 0.21, 8, pants); S(pantsD, FAB); mb.cylinder(M(x, 0.735), 0.086, 0.086, 0.018, 8, pantsD);
      mb.setBone(I['shin' + sd]); S(skin, SKIN); mb.sphere(M(x, 0.5, 0.01), 0.058, 8, 6, skin); mb.cylinder(M(x, 0.09), 0.042, 0.058, 0.41, 8, skin); mb.sphere(M(x, 0.34, -0.02), 0.058, 8, 6, skin, 1.8); }
    else { mb.setBone(I['thigh' + sd]); S(pants, FAB); mb.cylinder(M(x, 0.5), 0.074, 0.09, 0.44, 8, pants);
    S(pantsD, FAB); mb.roundBox(M(x + o * 0.082, 0.7, 0.005), 0.035, 0.13, 0.11, pantsD, 0.012); mb.box(M(x + o * 0.098, 0.76, 0.005), 0.014, 0.026, 0.114, shade(pants, 0.55));
    mb.setBone(I['shin' + sd]); S(pantsD, FAB); mb.roundBox(M(x, 0.5, 0.012), 0.155, 0.09, 0.16, pantsD, 0.035); S(pants, FAB); mb.cylinder(M(x, 0.1), 0.066, 0.074, 0.4, 8, pants);
    S(pantsD, FAB); mb.roundBox(M(x - o * 0.064, 0.3, 0), 0.03, 0.1, 0.085, pantsD, 0.01); mb.cylinder(M(x, 0.095), 0.074, 0.074, 0.03, 8, pantsD); }
    mb.setBone(I['foot' + sd]); if (L.barefoot) { S(skin, SKIN); mb.roundBox(M(x, 0.05, 0.05), 0.1, 0.07, 0.24, skin, 0.03); for (let k = 0; k < 4; k++) mb.roundBox(M(x - 0.03 + k * 0.02, 0.03, 0.17), 0.016, 0.025, 0.03, skinD, 0.006); continue; }
    S(shoe, RUB); mb.roundBox(M(x, 0.065, 0.04), 0.12, 0.09, 0.27, shoe, 0.035);
    S(sole, RUB); mb.roundBox(M(x, 0.018, 0.04), 0.127, 0.036, 0.28, sole, 0.012); mb.roundBox(M(x, 0.055, 0.165), 0.105, 0.045, 0.03, sole, 0.01);
    S(shade(shoe, 1.6), RUB); for (let k = 0; k < 3; k++) mb.box(M(x, 0.105 - k * 0.006, 0.06 + k * 0.03), 0.07, 0.008, 0.012, shade(shoe, 1.6)); }
  return finish(mb, I, L.sex);
}
// ---------- personagem feminina feita à mão no estilo da referência: atlética, pele morena dourada, olhos grandes castanhos,
// sobrancelhas marcadas, rabo de cavalo alto, top esportivo e calcinha de biquíni (cores = camiseta e calça escolhidas) ----------
function femBody2(mb, I, L, r, spike) {
  const S = (c, f) => mb.setColor(c, f);
  const skin = hex(L.skin ?? 0xd27e46), skinD = shade(skin, 0.84), skinL = shade(skin, 1.07), hair = hex(L.hair), hairD = shade(hair, 0.7), hairL = shade(hair, 1.25);
  const top = hex(L.shirt), topD = shade(top, 0.7), brief = hex(L.pants), briefD = shade(brief, 0.72);
  const iris = hex(0x5a3218), pupil = hex(0x1a0e08), white = hex(0xf6f2ee), lash = hex(0x140c08), lip = hex(0xb4604e);
  // quadril e calcinha
  mb.setBone(I.hips);
  S(skin, SKIN); mb.roundBox(M(0, 0.95, -0.005), 0.31, 0.18, 0.2, skin, 0.07, 2);
  S(brief, FAB); mb.roundBox(M(0, 0.955, -0.005), 0.322, 0.1, 0.212, brief, 0.045, 2);
  mb.roundBox(M(0, 0.905, 0.008), 0.17, 0.08, 0.19, brief, 0.035, 2); // frente em V (cavada)
  for (const sd of [-1, 1]) mb.sphere(M(sd * 0.07, 0.915, -0.05), 0.085, 10, 7, brief, 0.95);
  // cintura fina com barriga definida
  mb.setBone(I.spine);
  S(skin, SKIN); mb.roundBox(M(0, 1.135, -0.005), 0.255, 0.25, 0.165, skin, 0.07, 2); mb.roundBox(M(0, 1.04, -0.005), 0.295, 0.1, 0.185, skin, 0.045, 2);
  S(skinD, SKIN); mb.box(M(0, 1.075, 0.077), 0.012, 0.016, 0.006, skinD); mb.box(M(0, 1.15, 0.0775), 0.004, 0.09, 0.004, skinD);
  // peito com top esportivo de alças (nadador nas costas)
  mb.setBone(I.chest);
  S(skin, SKIN); mb.roundBox(M(0, 1.37, -0.01), 0.33, 0.25, 0.19, skin, 0.08, 2); mb.roundBox(M(0, 1.46, -0.015), 0.27, 0.07, 0.16, skin, 0.03, 2);
  if (L.bareTop) { /* top esportivo (some por baixo da camisa quando ela veste uma) */
  S(top, FAB); mb.roundBox(M(0, 1.33, -0.008), 0.345, 0.15, 0.205, top, 0.06, 2);
  for (const sd of [-1, 1]) { mb.roundBox(M(sd * 0.062, 1.34, 0.062), 0.115, 0.11, 0.085, top, 0.045, 2); mb.box(M(sd * 0.07, 1.44, 0.06, 0, 1, 0, -sd * 0.1), 0.026, 0.08, 0.02, top); }
  mb.box(M(0, 1.42, -0.095), 0.09, 0.12, 0.02, top); S(topD, FAB); mb.roundBox(M(0, 1.265, -0.008), 0.35, 0.02, 0.208, topD, 0.008, 1); }
  S(skinD, SKIN); mb.box(M(0, 1.36, 0.115), 0.006, 0.05, 0.01, skinD);
  // roupa que ela achou/fez por cima (camisa, jaqueta, casaco): todo mundo vê
  const clothed = !L.bareTop, jk = hex(L.jacket || L.shirt), jkD = shade(jk, 0.72), jkL = shade(jk, 1.2), sh = hex(L.shirt);
  if (clothed) { mb.setBone(I.spine); S(jk, FAB); mb.roundBox(M(0, 1.12, -0.005), 0.3, 0.3, 0.195, jk, 0.075, 2); mb.roundBox(M(0, 1.035, -0.005), 0.315, 0.11, 0.205, jk, 0.045, 2); mb.roundBox(M(0, 0.985, -0.005), 0.33, 0.04, 0.215, jkD, 0.015, 1);
    mb.setBone(I.chest); S(jk, FAB); mb.roundBox(M(0, 1.36, -0.01), 0.355, 0.27, 0.215, jk, 0.085, 2); for (const sd of [-1, 1]) mb.roundBox(M(sd * 0.062, 1.34, 0.066), 0.12, 0.115, 0.088, jk, 0.045, 2);
    S(sh, FAB); mb.box(M(0, 1.43, 0.1), 0.07, 0.07, 0.02, sh); S(jkD, FAB); for (const sd of [-1, 1]) mb.box(M(sd * 0.05, 1.44, 0.104, 0, 1, 0, sd * 0.5), 0.05, 0.035, 0.02, jkD); mb.roundBox(M(0, 1.465, -0.02), 0.25, 0.05, 0.17, jkD, 0.02, 1); }
  // pescoço
  mb.setBone(I.neck); S(skin, SKIN); mb.cylinder(M(0, 1.44, -0.005), 0.062, 0.052, 0.15, 8, skin);
  // cabeça: rosto delicado com queixo fino
  mb.setBone(I.head); const hy = 1.69, fz = 0.118;
  S(skin, SKIN); mb.roundBox(M(0, hy + 0.01, 0.005), 0.195, 0.2, 0.215, skin, 0.065, 2);
  mb.roundBox(M(0, hy - 0.07, 0.03), 0.15, 0.08, 0.16, skin, 0.045, 2); mb.roundBox(M(0, hy - 0.105, 0.055), 0.07, 0.04, 0.09, skin, 0.02, 2);
  for (const sd of [-1, 1]) { S(skinD, SKIN); mb.roundBox(M(sd * 0.1, hy - 0.005, 0.0), 0.02, 0.05, 0.04, skinD, 0.01, 1);
    const ex = sd * 0.044;
    S(white, SKIN); mb.box(M(ex, hy + 0.0, fz), 0.052, 0.044, 0.005, white);
    S(iris, SKIN); mb.box(M(ex - sd * 0.004, hy - 0.002, fz + 0.003), 0.032, 0.042, 0.005, iris);
    S(pupil, SKIN); mb.box(M(ex - sd * 0.004, hy - 0.002, fz + 0.005), 0.017, 0.026, 0.004, pupil);
    S(white, GLOW); mb.box(M(ex - sd * 0.004 + 0.007, hy + 0.01, fz + 0.007), 0.009, 0.009, 0.003, white);
    S(lash, FAB); mb.box(M(ex + sd * 0.002, hy + 0.024, fz + 0.005, 0, 1, 0, sd * 0.12), 0.06, 0.009, 0.01, lash); mb.box(M(ex + sd * 0.03, hy + 0.022, fz + 0.002, 0, 1, 0, sd * 0.6), 0.016, 0.006, 0.008, lash);
    S(hairD, FAB); mb.box(M(ex + sd * 0.002, hy + 0.05, fz + 0.006, 0, 1, 0, -sd * 0.22), 0.058, 0.015, 0.012, hairD);
 }
  S(skinD, SKIN); mb.box(M(0, hy - 0.028, fz + 0.006), 0.016, 0.032, 0.014, skinD); mb.box(M(0, hy - 0.045, fz + 0.01), 0.022, 0.008, 0.01, skinD);
  S(lip, SKIN); mb.box(M(0, hy - 0.072, fz - 0.002), 0.034, 0.008, 0.008, lip); mb.box(M(0, hy - 0.08, fz - 0.004), 0.024, 0.006, 0.008, shade(lip, 1.1));
  // cabelo
  const st = L.hairStyle;
  if (NEWH.has(st)) newHair(mb, S, st, hy, hair, hairD, spike);
  else if (st === 'moicano') { S(hair, FAB); mb.roundBox(M(0, hy + 0.1, -0.02), 0.07, 0.09, 0.22, hair, 0.03, 2); for (let i = 0; i < 7; i++) { const z = 0.08 - i * 0.028; spike([0, hy + 0.13 - Math.abs(z) * 0.2, z], [0, 1, -0.5], 0.07, 0.028, hair); } }
  else {
    S(hair, FAB); mb.roundBox(M(0, hy + 0.075, -0.015), 0.22, 0.12, 0.235, hair, 0.05, 2); mb.roundBox(M(0, hy + 0.01, -0.07), 0.21, 0.15, 0.11, hair, 0.04, 2);
    for (const sd of [-1, 1]) mb.roundBox(M(sd * 0.098, hy + 0.045, 0.02), 0.026, 0.07, 0.11, hair, 0.012, 1);
    // franja repartida caindo para os lados da testa
    for (const x of [-0.075, -0.045, -0.02, 0.03, 0.06, 0.085]) { const sd = x < 0 ? -1 : 1; spike([x * 0.85, hy + 0.125, 0.08], [sd * 1.1, -0.75, 0.35], 0.065 + Math.abs(x) * 0.25, 0.026, Math.abs(x) > 0.05 ? hair : hairL); }
    // mechas soltas emoldurando o rosto
    for (const sd of [-1, 1]) { spike([sd * 0.1, hy + 0.07, 0.07], [sd * 0.12, -1, 0.12], 0.15, 0.024, hair); spike([sd * 0.108, hy + 0.06, 0.03], [sd * 0.2, -1, 0.0], 0.13, 0.022, hairD); }
    if (st === 'rabo') { const tie = [0, hy + 0.135, -0.1]; S(hairD, FAB); mb.roundBox(M(tie[0], tie[1], tie[2]), 0.075, 0.06, 0.07, hairD, 0.025, 1);
      if (!L.hatKind) for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; spike(tie, [Math.cos(a) * 0.35, 1, -0.7 + Math.sin(a) * 0.3], 0.1 + (i % 2) * 0.03, 0.04, i % 2 ? hair : hairL); }
      for (let i = 0; i < 9; i++) { const sx = (i - 4) * 0.011; spike([sx, tie[1] + 0.03, tie[2] - 0.05], [sx * 2.5, -0.8, -0.55 - (i % 3) * 0.1], 0.19 + (i % 3) * 0.04, 0.038, i % 3 ? hair : hairD); } }
    if (st === 'longo') for (let i = 0; i < 10; i++) { const x = -0.11 + i * 0.0245; spike([x, hy + 0.06, -0.08 - Math.abs(x) * 0.2], [x * 0.8, -1, -0.2], 0.24 + r() * 0.04, 0.036, i % 3 ? hair : hairD); }
    if (st === 'espetado') for (let i = 0; i < 20; i++) { const a = r() * Math.PI * 2, el = 0.2 + r() * 1.2; const dx = Math.cos(a) * Math.cos(el), dz = Math.sin(a) * Math.cos(el) - 0.25, dy = Math.sin(el); if (dz > 0.35 && dy < 0.6) continue; spike([dx * 0.08, hy + 0.1 + dy * 0.04, -0.02 + dz * 0.08], [dx * 0.8, dy + 0.35, dz * 0.8 - 0.35], 0.05 + r() * 0.05, 0.03, r() < 0.3 ? hairD : hair); }
  }
  // braços tonificados
  for (const sd of ['L', 'R']) { const x = sd === 'L' ? 0.212 : -0.212, o = sd === 'L' ? 1 : -1;
    mb.setBone(I['shoulder' + sd]); S(skin, SKIN); mb.sphere(M(x - o * 0.012, 1.425, 0), 0.064, 10, 7, skin, 1.05);
    mb.setBone(I['upperArm' + sd]); mb.cylinder(M(x, 1.17), 0.042, 0.052, 0.26, 8, skin); mb.sphere(M(x, 1.29, 0.012), 0.045, 8, 6, skin, 1.5); if (clothed) { mb.setBone(I['shoulder' + sd]); S(jk, FAB); mb.sphere(M(x - o * 0.012, 1.425, 0), 0.074, 10, 7, jk, 1.05); mb.setBone(I['upperArm' + sd]); mb.cylinder(M(x, 1.15), 0.054, 0.062, 0.28, 8, jk); S(jkD, FAB); mb.cylinder(M(x, 1.15), 0.056, 0.056, 0.02, 8, jkD); if (L.jacket && L.jacket !== L.shirt) { mb.setBone(I['foreArm' + sd]); S(jk, FAB); mb.cylinder(M(x, 0.93), 0.044, 0.054, 0.25, 8, jk); } S(skin, SKIN); } /* mangas */
    mb.setBone(I['foreArm' + sd]); mb.sphere(M(x, 1.165), 0.042, 8, 6, skin); mb.cylinder(M(x, 0.925), 0.031, 0.044, 0.24, 8, skin); mb.sphere(M(x, 1.08, 0.008), 0.042, 8, 6, skin, 1.6);
    mb.setBone(I['hand' + sd]); mb.roundBox(M(x, 0.875, 0.005), 0.06, 0.065, 0.034, skin, 0.013);
    for (let f = 0; f < 4; f++) { const fx = x - 0.021 + f * 0.014; mb.box(M(fx, 0.825, 0.008), 0.012, 0.045, 0.013, skin); mb.box(M(fx, 0.796, 0.009), 0.011, 0.02, 0.012, skinD); }
    mb.box(M(x - o * 0.034, 0.865, 0.018, 0, 1, 0, o * 0.5), 0.014, 0.04, 0.014, skin); }
  // pernas fortes: coxas cheias, joelhos e panturrilhas marcados
  for (const sd of ['L', 'R']) { const x = sd === 'L' ? 0.095 : -0.095, o = sd === 'L' ? 1 : -1;
    mb.setBone(I['thigh' + sd]); S(skin, SKIN); mb.cylinder(M(x, 0.5), 0.058, 0.092, 0.42, 9, skin); if (L.shorts) { S(brief, FAB); mb.cylinder(M(x, 0.77), 0.095, 0.1, 0.18, 9, brief); S(briefD, FAB); mb.cylinder(M(x, 0.765), 0.097, 0.097, 0.016, 9, briefD); S(skin, SKIN); } /* short curto */ mb.sphere(M(x + o * 0.012, 0.76, 0.0), 0.088, 10, 7, skin, 1.7); mb.sphere(M(x, 0.66, 0.025), 0.065, 8, 6, skin, 1.8);
    mb.setBone(I['shin' + sd]); mb.sphere(M(x, 0.5, 0.012), 0.056, 8, 6, skin); mb.cylinder(M(x, 0.09), 0.036, 0.055, 0.41, 8, skin); mb.sphere(M(x, 0.34, -0.02), 0.058, 8, 6, skin, 1.9);
    if (!L.shorts) { /* calça que ela vestiu */ mb.setBone(I['thigh' + sd]); S(brief, FAB); mb.cylinder(M(x, 0.48), 0.07, 0.104, 0.48, 9, brief); mb.sphere(M(x + o * 0.012, 0.76, 0.0), 0.098, 10, 7, brief, 1.75); mb.sphere(M(x, 0.66, 0.025), 0.075, 8, 6, brief, 1.85); S(briefD, FAB); mb.roundBox(M(x + o * 0.095, 0.66, 0), 0.03, 0.12, 0.1, briefD, 0.01);
      mb.setBone(I['shin' + sd]); S(brief, FAB); mb.sphere(M(x, 0.5, 0.012), 0.066, 8, 6, brief); mb.cylinder(M(x, 0.1), 0.058, 0.068, 0.41, 8, brief); mb.sphere(M(x, 0.34, -0.02), 0.066, 8, 6, brief, 1.9); S(briefD, FAB); mb.cylinder(M(x, 0.1), 0.07, 0.07, 0.025, 8, briefD); S(skin, SKIN); }
    mb.setBone(I['foot' + sd]);
    if (L.barefoot) { S(skin, SKIN); mb.cylinder(M(x, 0.05), 0.04, 0.036, 0.05, 8, skin); mb.roundBox(M(x, 0.035, 0.045), 0.08, 0.06, 0.2, skin, 0.025); for (let k = 0; k < 5; k++) mb.roundBox(M(x - o * (0.026 - k * 0.013), 0.022, 0.15 - Math.abs(k - 1) * 0.006), 0.013, 0.022, 0.026, k ? skin : skinD, 0.005); }
    else { const shoe = hex(L.shoes), sole = hex(0xc4c4c6); S(shoe, RUB); mb.roundBox(M(x, 0.06, 0.04), 0.105, 0.08, 0.245, shoe, 0.035); S(sole, RUB); mb.roundBox(M(x, 0.016, 0.04), 0.112, 0.032, 0.255, sole, 0.012); } }
}
// corpo feminino: aperta ombros/peito/braços e a cintura, alarga um pouco o quadril e afina o queixo
function femShape(d, I) { const up = new Set([I.chest, I.shoulderL, I.shoulderR, I.upperArmL, I.upperArmR, I.foreArmL, I.foreArmR, I.handL, I.handR]), low = new Set([I.hips, I.thighL, I.thighR]);
  for (let v = 0; v < d.pos.length / 3; v++) { const j = d.joints[v * 4], y = d.pos[v * 3 + 1]; let kx = 1, kz = 1;
    if (up.has(j)) { kx = j === I.chest ? 0.9 : 0.93; kz = j === I.chest ? 1 : 0.92; } else if (j === I.spine) { kx = 0.86; kz = 0.9; } else if (low.has(j) && y > 0.75) kx = 1.07; else if (j === I.head && y < 1.65) kx = 0.9;
    d.pos[v * 3] *= kx; d.pos[v * 3 + 2] *= kz; } }
function finish(mb, I, sex) { const d = mb.build(); if (sex === 'H') return d; /* homem novo: liso, sem facetar */ const piv = [0, 1.56, 0], K = 1.1;
  if (sex === 'f') femShape(d, I); const KH = sex === 'F' ? 1.17 : sex === 'T' || sex === 'G' || sex === 'H' ? 1 : K; // cabeça um pouco marcada, como na arte, sem ficar infantil (a mulher com a cabeça um pouco maior, como na referência)
  for (let v = 0; v < d.pos.length / 3; v++) if (d.joints[v * 4] === I.head) for (let c = 0; c < 3; c++) d.pos[v * 3 + c] = piv[c] + (d.pos[v * 3 + c] - piv[c]) * KH;
  return facetize(d, 3, 0.05); }
// símbolo de risco biológico (três crescentes + anel) num plano voltado para a normal dada
function biohazard(mb, c, n, size) { const blk = hex(0x111111); mb.setColor(blk, 0.02); const up = Math.abs(n[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]; const t = [up[1] * n[2] - up[2] * n[1], up[2] * n[0] - up[0] * n[2], up[0] * n[1] - up[1] * n[0]]; const b = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
  const at = (u, v, o = 0.004) => [c[0] + t[0] * u + b[0] * v + n[0] * o, c[1] + t[1] * u + b[1] * v + n[1] * o, c[2] + t[2] * u + b[2] * v + n[2] * o];
  const yaw = Math.atan2(n[0], n[2]); for (let k = 0; k < 3; k++) { const a = k * 2.094 + Math.PI / 2; for (let j = 0; j < 5; j++) { const aa = a - 0.9 + j * 0.45; const p = at(Math.cos(a) * size * 0.45 + Math.cos(aa) * size * 0.28, Math.sin(a) * size * 0.45 + Math.sin(aa) * size * 0.28); mb.box(M(p[0], p[1], p[2], yaw), size * 0.14, size * 0.14, 0.006, blk); } }
  for (let j = 0; j < 10; j++) { const a = j / 10 * 6.283; const p = at(Math.cos(a) * size * 0.3, Math.sin(a) * size * 0.3); mb.box(M(p[0], p[1], p[2], yaw), size * 0.1, size * 0.1, 0.006, blk); } }
// Roupa R.A.T vestida: traje amarelo selado, capuz com visor, máscara de gás com filtros, cinto, luvas e botas pretas e mochila preta com faixa amarela
function ratBody(mb, I) {
  const Y = hex(0xf2b705), Yd = hex(0xd99d00), K = hex(0x1e1f22), G = hex(0x3a3c40), V = hex(0x2a2f3c), Bk = hex(0x6a6c70); const S = (c, f) => mb.setColor(c, f);
  mb.setBone(I.hips); S(Y, FAB); mb.roundBox(M(0, 0.93, 0), 0.38, 0.2, 0.25, Y, 0.06, 2); S(K, RUB); mb.box(M(0, 1.0, 0), 0.4, 0.05, 0.26, K); S(Bk, MET); mb.box(M(0, 1.0, 0.132), 0.07, 0.045, 0.01, Bk); S(K, MET); mb.box(M(0, 1.0, 0.136), 0.04, 0.02, 0.008, K);
  mb.setBone(I.spine); S(Y, FAB); mb.roundBox(M(0, 1.16, 0), 0.4, 0.26, 0.26, Y, 0.08, 2);
  mb.setBone(I.chest); S(Y, FAB); mb.roundBox(M(0, 1.37, 0), 0.47, 0.27, 0.27, Y, 0.09, 2); S(Yd, FAB); mb.box(M(0, 1.3, 0.136), 0.012, 0.32, 0.01, Yd);
  biohazard(mb, [0.11, 1.4, 0.137], [0, 0, 1], 0.1);
  for (const sx of [-1, 1]) { S(K, RUB); mb.box(M(sx * 0.12, 1.36, 0.125, 0, 1, 0, sx * 0.08), 0.05, 0.36, 0.03, K); mb.box(M(sx * 0.12, 1.47, -0.02), 0.05, 0.03, 0.3, K); }
  // mochila preta com faixa amarela
  S(K, RUB); mb.roundBox(M(0, 1.3, -0.21), 0.36, 0.42, 0.17, K, 0.05, 1); S(Y, FAB); mb.box(M(0, 1.24, -0.296), 0.37, 0.07, 0.01, Y); S(G, RUB); mb.roundBox(M(0, 1.14, -0.3), 0.18, 0.12, 0.03, G, 0.01, 1);
  mb.setBone(I.neck); S(Y, FAB); mb.cylinder(M(0, 1.47), 0.09, 0.1, 0.14, 10, Y);
  mb.setBone(I.head); const hy = 1.69; S(Y, FAB); mb.roundBox(M(0, hy + 0.01, -0.01), 0.28, 0.32, 0.29, Y, 0.1, 2); mb.roundBox(M(0, hy - 0.1, 0), 0.26, 0.12, 0.26, Y, 0.06, 2);
  S(V, MET); mb.roundBox(M(0, hy + 0.02, 0.125), 0.19, 0.16, 0.05, V, 0.035, 2); S(hex(0x8a9ab8), MET); mb.box(M(-0.04, hy + 0.06, 0.152), 0.05, 0.02, 0.005, hex(0x8a9ab8));
  S(G, RUB); mb.roundBox(M(0, hy - 0.07, 0.13), 0.14, 0.09, 0.07, G, 0.025, 1); S(K, RUB); mb.cylinder(M(0, hy - 0.08, 0.16, 0, 1, Math.PI / 2), 0.035, 0.035, 0.03, 10, K);
  for (const sx of [-1, 1]) { S(K, RUB); mb.cylinder(M(sx * 0.085, hy - 0.08, 0.15, 0, 1, Math.PI / 2, sx * 0.6), 0.04, 0.04, 0.06, 10, K); S(G, RUB); mb.cylinder(M(sx * 0.11, hy - 0.08, 0.17, 0, 1, Math.PI / 2, sx * 0.6), 0.03, 0.03, 0.01, 10, G); }
  for (const sd of ['L', 'R']) { const x = sd === 'L' ? 0.235 : -0.235, o = sd === 'L' ? 1 : -1;
    mb.setBone(I['shoulder' + sd]); S(Y, FAB); mb.roundBox(M(x - o * 0.025, 1.44, 0), 0.16, 0.14, 0.17, Y, 0.06, 1);
    mb.setBone(I['upperArm' + sd]); S(Y, FAB); mb.cylinder(M(x, 1.17), 0.07, 0.085, 0.28, 10, Y); biohazard(mb, [x + o * 0.085, 1.3, 0], [o, 0, 0], 0.08);
    mb.setBone(I['foreArm' + sd]); S(Y, FAB); mb.cylinder(M(x, 0.93), 0.068, 0.072, 0.25, 10, Y); S(K, RUB); mb.cylinder(M(x, 0.91), 0.075, 0.075, 0.05, 10, K);
    mb.setBone(I['hand' + sd]); S(K, RUB); mb.roundBox(M(x, 0.85, 0.005), 0.085, 0.1, 0.06, K, 0.02, 1); for (let f = 0; f < 4; f++) mb.roundBox(M(x - 0.03 + f * 0.02, 0.79, 0.012), 0.018, 0.06, 0.02, K, 0.006, 1); mb.roundBox(M(x - o * 0.045, 0.85, 0.025), 0.02, 0.05, 0.02, K, 0.006, 1); }
  for (const sd of ['L', 'R']) { const x = sd === 'L' ? 0.1 : -0.1;
    mb.setBone(I['thigh' + sd]); S(Y, FAB); mb.cylinder(M(x, 0.5), 0.085, 0.1, 0.45, 10, Y);
    mb.setBone(I['shin' + sd]); S(Y, FAB); mb.cylinder(M(x, 0.14), 0.085, 0.09, 0.38, 10, Y); S(K, RUB); mb.roundBox(M(x, 0.16, 0.01), 0.18, 0.2, 0.2, K, 0.03, 1);
    mb.setBone(I['foot' + sd]); S(K, RUB); mb.roundBox(M(x, 0.06, 0.04), 0.14, 0.12, 0.29, K, 0.03, 1); mb.box(M(x, 0.012, 0.04), 0.15, 0.025, 0.3, hex(0x101010)); }
}
// mochilas nas costas (osso do peito)
function packMesh(mb, I, id) {
  mb.setBone(I.chest); const K = hex(0x2a2a2e), Kg = hex(0x45474c), S = (c, f) => mb.setColor(c, f); const z0 = -0.14;
  const straps = () => { S(K, RUB); for (const sx of [-1, 1]) { mb.box(M(sx * 0.1, 1.33, 0.118), 0.045, 0.34, 0.02, K); mb.box(M(sx * 0.1, 1.48, -0.01), 0.045, 0.03, 0.26, K); } };
  if (id === 'pack_impro') { const cl = hex(0x6e6a48), wd = hex(0x6a4a2c), rope = hex(0xc8a878); S(cl, FAB); mb.roundBox(M(0, 1.28, z0 - 0.1), 0.32, 0.38, 0.2, cl, 0.08, 2); mb.roundBox(M(0, 1.44, z0 - 0.1), 0.26, 0.08, 0.17, shade(cl, 0.85), 0.04, 1);
    S(wd, 0.63); for (const sx of [-1, 1]) mb.cylinder(M(sx * 0.17, 1.04, z0 - 0.04), 0.018, 0.016, 0.55, 6, wd); S(rope, FAB); for (const y of [1.2, 1.38]) mb.box(M(0, y, z0 - 0.1), 0.36, 0.03, 0.22, rope);
    S(hex(0x7a3a2a), FAB); mb.box(M(0.08, 1.16, z0 - 0.2), 0.1, 0.09, 0.01, hex(0x7a3a2a)); S(cl, FAB); for (const sx of [-1, 1]) mb.box(M(sx * 0.1, 1.33, 0.118), 0.045, 0.34, 0.02, cl); return; }
  const P = { pack_small: [hex(0x3aa52a), 0.3, 0.32, 0.16], pack_medium: [hex(0x1f6fd6), 0.34, 0.4, 0.19], pack_large: [hex(0xd2282a), 0.4, 0.5, 0.22], pack_climb: [hex(0xf06a10), 0.36, 0.62, 0.22] }[id]; if (!P) return;
  const [c, w, h, d] = P; const yc = 1.3 - (h - 0.32) * 0.35, zc = z0 - d / 2;
  S(c, FAB); mb.roundBox(M(0, yc, zc), w, h, d, c, 0.05, 2); S(shade(c, 1.12), FAB); mb.roundBox(M(0, yc + h / 2 - 0.04, zc), w * 0.96, 0.08, d * 1.02, shade(c, 1.12), 0.03, 1); // tampa
  S(K, RUB); mb.box(M(0, yc - h * 0.05, zc - d / 2 - 0.005), w * 0.8, h * 0.08, 0.01, K); S(c, FAB); mb.roundBox(M(0, yc - h * 0.22, zc - d / 2 - 0.04), w * 0.62, h * 0.3, 0.08, shade(c, 0.92), 0.03, 1);
  S(hex(0xb8b8b8), MET); mb.box(M(0, yc - h * 0.2, zc - d / 2 - 0.082), w * 0.25, 0.035, 0.005, hex(0xb8b8b8));
  S(K, RUB); for (const sx of [-0.25, 0.25]) { mb.box(M(sx * w, yc + h * 0.1, zc - d / 2 - 0.006), 0.025, h * 0.7, 0.012, K); S(Kg, MET); mb.box(M(sx * w, yc + h * 0.32, zc - d / 2 - 0.012), 0.035, 0.03, 0.01, Kg); S(K, RUB); }
  if (id === 'pack_large' || id === 'pack_climb') for (const sx of [-1, 1]) { S(id === 'pack_climb' ? hex(0xf8c020) : shade(c, 0.9), FAB); mb.roundBox(M(sx * (w / 2 + 0.035), yc - h * 0.05, zc), 0.07, h * 0.5, d * 0.7, id === 'pack_climb' ? hex(0xf8c020) : shade(c, 0.9), 0.025, 1); }
  if (id === 'pack_climb') { const rope = hex(0xf2c018); S(rope, FAB); for (let k = 0; k < 5; k++) mb.cylinder(M(w / 2 + 0.07, yc + 0.02 - 0.18 + k * 0.08, zc, 0, 1, Math.PI / 2), 0.1 - k * 0.004, 0.1 - k * 0.004, 0.03, 12, k % 2 ? rope : shade(rope, 0.85));
    S(hex(0xf06a10), FAB); mb.cylinder(M(w / 2 + 0.04, yc - h / 2 - 0.06, zc + 0.01, 0, 1, 0, Math.PI / 2), 0.08, 0.08, w + 0.08, 12, hex(0xe25a0a)); S(K, RUB); for (const sx of [-0.3, 0.3]) { mb.cylinder(M(sx * w + 0.015, yc - h / 2 - 0.06, zc + 0.01, 0, 1, 0, Math.PI / 2), 0.083, 0.083, 0.03, 12, K); mb.box(M(sx * w, yc - h / 2 + 0.01, zc - d / 2 + 0.02), 0.025, 0.1, 0.01, K); }
    S(hex(0xc8ccd0), MET); mb.roundBox(M(w * 0.15, yc + h * 0.15, zc - d / 2 - 0.02), 0.03, 0.08, 0.012, hex(0xc8ccd0), 0.006, 1); }
  straps();
}
