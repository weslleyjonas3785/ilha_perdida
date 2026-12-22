// Eventos do mundo (parte 15):
//  • Avião Hércules: de tempos em tempos cruza o céu e solta um container de paraquedas. Onde cai sai fumaça amarela e
//    aparecem robôs armados. O container abre com o maçarico (E); ao abrir, um painel conta 15 minutos: no fim toca a
//    sirene e ele explode com a força de 3 C4 (30 m).
//  • Satélite: a cada 10 dias do jogo, às 9h, aparece a mensagem "Tem um objeto estranho no céu, o que será isso?".
//    Uma luz forte (como um segundo sol, aparece até de noite) vai crescendo por 3 dias, vira uma bola de fogo com
//    fumaça e cai num lugar aleatório: onda de choque derruba as árvores em volta, cratera (some depois de 5 dias) e uma
//    fumaça enorme marca o lugar. Robôs armados vigiam e robôs sucateiros (com maçarico) desmontam as 10 peças; o
//    sucateiro empurra quem chega perto. Matando todos os robôs você tem 20 minutos para desmontar as peças (maçarico).
//    Se os sucateiros terminarem, levam as peças para o ferro-velho mais próximo.
//  • Ferro-velho (um por região): pilhas de ~30 carros (até 5 de altura) para revistar, uma fábrica gigante que dá para
//    entrar (com mezanino) e robôs armados de guarda.
import { fmtGeo } from './geo.js';
import { mat4 } from '../engine/math.js';
import { MeshBuilder, M, hex, shade } from '../engine/mesh.js';
import { ITEMS } from './items.js';
import { WATER, ISL } from './world.js';
import { carBodyMesh, glbCarMesh, VTYPES } from './vehicles.js';

const DROP_T = 900, SAT_EVERY = 10, SAT_DAYS = 3, SAT_FREE = 1200, CRATER_DAYS = 5; let PARTS = 26; /* = SAT_LAYOUT.length (cada pedaço espalhado é uma peça); conferido abaixo */
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (l) => l[Math.floor(Math.random() * l.length)];
const has = (id) => !!ITEMS[id];
function lootOf(table, n) { const out = []; const T = table.filter(([id]) => has(id)); for (let i = 0; i < n && T.length; i++) { const [id, a, b] = pick(T); const q = a + Math.floor(Math.random() * (b - a + 1)); const s = out.find((x) => x[0] === id); if (s) s[1] += q; else out.push([id, q]); } return out; }
const DROP_LOOT = [['rifle', 1, 1], ['sniper', 1, 1], ['pistol', 1, 1], ['ammo555', 20, 40], ['ammo769', 15, 30], ['ammo42', 20, 40], ['medkit', 1, 2], ['bandage', 2, 5], ['antibiotic', 1, 3], ['radpills', 1, 2], ['c4', 1, 1], ['gren_he', 1, 3], ['hg_frag', 1, 2], ['vest', 1, 1], ['milhelmet', 1, 1], ['scope4', 1, 1], ['gunparts', 2, 5]];
const SAT_LOOT = [['titanium', 4, 8], ['titanium', 4, 8], ['titanium', 3, 6], ['circuit', 4, 8], ['circuit', 4, 8], ['chip', 2, 4], ['pcb', 1, 3], ['copperwire', 3, 6], ['copperwire', 2, 5], ['ingot_lead', 2, 4], ['crystal', 1, 3], ['solarpanel', 1, 1], ['scrap', 1, 3]]; /* o satélite é quase todo titânio (sucata de titânio → forno → lingote), circuitos, fios de cobre e placas de chumbo; sucata comum é pouca */
const CAR_LOOT = [['scrap', 2, 5], ['bolt', 2, 6], ['spring', 1, 2], ['gear', 1, 2], ['carbat_dead', 1, 1], ['tire_sedan', 1, 1], ['circuit', 1, 1], ['sheet_steel', 1, 1], ['ingot_copper', 1, 1]];

function planeMesh() { const mb = new MeshBuilder(); const b = hex(0x6b7262), d = shade(b, 0.7), k = hex(0x2a2c30); mb.setColor(b, 0.6);
  mb.cylinder(M(0, 0, -15, 0, 1, Math.PI / 2), 2.1, 2.1, 30, 12, b); mb.cylinder(M(0, 0, 15, 0, 1, Math.PI / 2), 2.1, 0.6, 5, 12, b); mb.cylinder(M(0, 0.6, -15, 0, 1, -Math.PI / 2), 2.1, 0.9, 6, 12, b);
  mb.box(M(0, 1.6, 2), 40, 0.45, 5, d); mb.box(M(0, 1.2, -19), 14, 0.3, 3, d); mb.box(M(0, 4.2, -19.5), 0.4, 6, 3.5, d);
  for (const x of [-13, -6.5, 6.5, 13]) { mb.setColor(k, 0.5); mb.cylinder(M(x, 1.2, 1.5, 0, 1, Math.PI / 2), 0.7, 0.6, 3.6, 10, k); mb.box(M(x, 1.2, 4.6), 0.25, 3.6, 0.1, hex(0x1a1a1a)); } return mb.build(); }
function containerMesh() { /* container do avião oco: dá para entrar quando a porta abre */ const mb = new MeshBuilder(); const c = hex(0x8a6a2a), d = shade(c, 0.7), k = hex(0x2c2620); mb.setColor(c, 0.6);
  mb.box(M(0, 0.05, 0), 2.4, 0.1, 6, c); mb.box(M(0, 2.55, 0), 2.4, 0.1, 6, c); mb.box(M(1.17, 1.3, 0), 0.06, 2.6, 6, c); mb.box(M(-1.17, 1.3, 0), 0.06, 2.6, 6, c); mb.box(M(0, 1.3, -2.97), 2.4, 2.6, 0.06, c);
  mb.setColor(d, 0.6); for (let i = -5; i <= 5; i++) { mb.box(M(1.22, 1.3, i * 0.55), 0.04, 2.5, 0.12, d); mb.box(M(-1.22, 1.3, i * 0.55), 0.04, 2.5, 0.12, d); } for (let i = -2; i <= 2; i++) mb.box(M(i * 0.45, 1.3, -3.02), 0.12, 2.5, 0.04, d);
  for (const sx of [-1, 1]) mb.box(M(sx * 1.15, 1.3, 2.98), 0.12, 2.6, 0.1, d); mb.box(M(0, 2.45, 2.98), 2.4, 0.3, 0.1, d);
  mb.setColor(k, 0.9); mb.box(M(0, 0.106, 0), 2.24, 0.01, 5.85, k); mb.setColor(hex(0x5a4a2a), 0.7); for (const sx of [-1, 1]) mb.box(M(sx * 1.12, 1.3, 0), 0.01, 2.4, 5.8, hex(0x5a4a2a));
  mb.setColor(hex(0x101010), 0.4); mb.box(M(0, 2.45, 3.045), 0.9, 0.26, 0.03, hex(0x101010)); /* painel da contagem */ return mb.build(); }
function cdoorMesh() { const mb = new MeshBuilder(); const c = shade(hex(0x8a6a2a), 0.82), d = shade(c, 0.7); mb.setColor(c, 0.6); mb.box(M(0.56, 1.2, 0), 1.12, 2.2, 0.05, c); mb.setColor(d, 0.6); for (const x of [0.22, 0.56, 0.9]) mb.box(M(x, 1.2, 0.035), 0.05, 2.1, 0.03, d);
  mb.setColor(hex(0x3a3c40), 0.4); mb.box(M(1.0, 1.15, 0.07), 0.04, 0.5, 0.04, hex(0x3a3c40)); return mb.build(); }
function segMesh() { const mb = new MeshBuilder(); const r = [1, 0.12, 0.06]; mb.setColor(r, 0); mb.box(M(0, 0, 0), 1, 1, 1, r); return mb.build(); }
const SEG7 = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abfgcd'];
function chuteMesh() { const mb = new MeshBuilder(); const c = hex(0xd8d0b8); mb.setColor(c, 0.9); mb.sphere(M(0, 9, 0, 0, [1, 0.45, 1]), 5, 14, 7, c); const l = hex(0x9a9488); mb.setColor(l, 0.8);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; const x = Math.sin(a) * 4.6, z = Math.cos(a) * 4.6; const L = Math.hypot(x, 6.5, z); mb.cylinder(mat4.mul(mat4.create(), M(0, 2.6, 0), mat4.compose([0, 0, 0], Math.atan2(x, z), 1, Math.acos(6.5 / L))), 0.03, 0.03, L, 4, l); } return mb.build(); }
// satélite (estação) despedaçado: módulos octogonais brancos, um dourado, treliças, painéis solares quebrados e antenas
function satMesh() { const mb = new MeshBuilder(); const W = hex(0x8e908c), Wd = hex(0x62645f), G = hex(0x96652a), Gd = hex(0x8a5a28), D = hex(0x3a3e44), Pn = hex(0x2a3550), Pl = hex(0x6a7a96), C = hex(0x55e0ff), K = hex(0x1c1e22);
  const X = (x, y, z, r0, r1, h, col, seg = 8) => mb.cylinder(M(x, y, z, 0, 1, 0, -Math.PI / 2), r0, r1, h, seg, col); // cilindro deitado no eixo X (cresce para +X)
  mb.setColor(W, 0.35); X(-1.2, 1.0, 0, 0.95, 0.95, 2.4, W); mb.setColor(Wd, 0.4); X(-1.35, 1.0, 0, 1.02, 1.02, 0.18, Wd); X(1.05, 1.0, 0, 1.02, 1.02, 0.18, Wd);
  mb.setColor(G, 0.25); X(-3.3, 1.0, 0, 0.85, 0.85, 1.7, G); mb.setColor(Gd, 0.4); X(-3.45, 1.0, 0, 0.6, 0.85, 0.2, Gd); mb.setColor(K, 0.6); X(-3.85, 1.0, 0, 0.32, 0.32, 0.42, K);
  mb.setColor(D, 0.5); for (const [x0, x1] of [[-1.6, -1.2], [1.2, 2.2]]) for (let k = 0; k < 4; k++) { const a = k * 1.571; mb.box(M((x0 + x1) / 2, 1.0 + Math.sin(a) * 0.55, Math.cos(a) * 0.55), x1 - x0, 0.06, 0.06, D); }
  for (let k = 0; k < 5; k++) mb.box(M(1.3 + k * 0.2, 1.0, 0, 0, 1, 0, k % 2 ? 0.6 : -0.6), 0.05, 1.2, 0.05, D);
  mb.setColor(W, 0.35); X(2.2, 1.0, 0, 0.75, 0.75, 1.3, W); mb.setColor(Wd, 0.4); X(3.45, 1.0, 0, 0.5, 0.75, 0.25, Wd);
  mb.setColor(C, 0.2); for (const x of [-0.6, 0.4, 2.8]) mb.box(M(x, 1.0, 0.97), 0.18, 0.06, 0.02, C);
  // painéis solares (um inteiro e outro quebrado/torto), com a grade clara
  const panel = (z0, len, tilt, broken) => { mb.setColor(D, 0.5); mb.box(M(0.2, 1.0, z0 + Math.sign(z0) * 0.5), 0.1, 0.1, 1.0, D);
    for (let k = 0; k < (broken ? 2 : 3); k++) { const zc = z0 + Math.sign(z0) * (1.1 + k * (len / 3) + len / 6); mb.setColor(Pn, 0.15); mb.box(M(0.2, 1.0 + (broken ? k * 0.25 : 0), zc, 0, 1, tilt + (broken ? k * 0.25 : 0), 0), 2.2, 0.05, len / 3 - 0.08, Pn); mb.setColor(Pl, 0.3); for (let q = -1; q <= 1; q++) mb.box(M(0.2 + q * 0.55, 1.03 + (broken ? k * 0.25 : 0), zc, 0, 1, tilt + (broken ? k * 0.25 : 0), 0), 0.03, 0.02, len / 3 - 0.1, Pl); } };
  panel(1.0, 4.5, 0.1, false); panel(-1.0, 4.5, -0.15, true);
  // antena grande (prato) e duas pequenas
  mb.setColor(D, 0.5); mb.cylinder(M(0.6, 1.9, 0), 0.06, 0.06, 0.7, 6, D); mb.setColor(W, 0.3); mb.cylinder(M(0.6, 2.5, 0, 0, 1, 0.5, 0), 1.25, 0.15, 0.45, 12, W); mb.setColor(D, 0.5); mb.cylinder(M(0.6, 2.75, 0.12, 0, 1, 0.5, 0), 0.03, 0.03, 0.6, 5, D);
  for (const [x, z, a] of [[-3.0, 0.9, 0.9], [2.5, -0.8, -1.0]]) { mb.setColor(D, 0.5); mb.box(M(x, 1.3, z), 0.05, 0.5, 0.05, D); mb.setColor(W, 0.3); mb.cylinder(M(x, 1.55, z, 0, 1, a, 0), 0.35, 0.05, 0.15, 10, W); }
  // cabos soltos e pedaços
  mb.setColor(K, 0.7); for (let k = 0; k < 7; k++) { const x = -2 + k * 0.7; mb.box(M(x, 0.3, (k % 2 ? 0.7 : -0.6), k, 1, 0.3, 0.4), 0.03, 0.7, 0.03, K); }
  return mb.build(); }
// pedaços do satélite espalhados pelo chão (cada um vira um modelo): o conjunto ocupa uns 17 m de ponta a ponta
function satPieceMeshes() { const W = hex(0x8e908c), Wd = hex(0x62645f), G = hex(0x96652a), Gd = hex(0x6a4420), D = hex(0x3a3e44), Pn = hex(0x2a3550), Pl = hex(0x6a7a96), C = hex(0x55e0ff), K = hex(0x1c1e22);
  const X = (mb, x, y, z, r0, r1, h, col, seg = 8) => mb.cylinder(M(x, y, z, 0, 1, 0, -Math.PI / 2), r0, r1, h, seg, col);
  const P = []; let mb;
  // 0 módulo central branco com luzes e treliça quebrada
  mb = new MeshBuilder(); mb.setColor(W, 0.35); X(mb, -1.2, 0.9, 0, 0.95, 0.95, 2.4, W); mb.setColor(Wd, 0.4); X(mb, -1.35, 0.9, 0, 1.02, 1.02, 0.18, Wd); X(mb, 1.05, 0.9, 0, 1.02, 1.02, 0.18, Wd); mb.setColor(C, 0.2); for (const x of [-0.6, 0.4]) mb.box(M(x, 0.9, 0.97), 0.18, 0.06, 0.02, C);
  mb.setColor(D, 0.5); for (let k = 0; k < 4; k++) { const a = k * 1.571; mb.box(M(1.6, 0.9 + Math.sin(a) * 0.55, Math.cos(a) * 0.55), 1.0, 0.06, 0.06, D); } for (let k = 0; k < 4; k++) mb.box(M(1.3 + k * 0.2, 0.9, 0, 0, 1, 0, k % 2 ? 0.6 : -0.6), 0.05, 1.2, 0.05, D);
  mb.setColor(D, 0.5); mb.cylinder(M(0.2, 1.8, 0), 0.06, 0.06, 0.5, 6, D); P.push(mb.build());
  // 1 módulo dourado com o bocal
  mb = new MeshBuilder(); mb.setColor(G, 0.25); X(mb, -0.85, 0.85, 0, 0.85, 0.85, 1.7, G); mb.setColor(Gd, 0.4); X(mb, -1.05, 0.85, 0, 0.6, 0.85, 0.2, Gd); mb.setColor(K, 0.6); X(mb, -1.45, 0.85, 0, 0.32, 0.32, 0.42, K); mb.setColor(D, 0.5); for (let k = 0; k < 3; k++) mb.box(M(0.9, 0.85 + (k - 1) * 0.4, 0, 0, 1, 0, 0.4 * k), 0.3, 0.04, 0.04, D); P.push(mb.build());
  // 2 módulo branco da ponta
  mb = new MeshBuilder(); mb.setColor(W, 0.35); X(mb, -0.65, 0.75, 0, 0.75, 0.75, 1.3, W); mb.setColor(Wd, 0.4); X(mb, 0.6, 0.75, 0, 0.5, 0.75, 0.25, Wd); mb.setColor(C, 0.2); mb.box(M(0, 0.75, 0.77), 0.18, 0.06, 0.02, C); P.push(mb.build());
  // 3 asa de painel solar inteira
  mb = new MeshBuilder(); mb.setColor(D, 0.5); mb.box(M(0, 0.1, -0.4), 0.12, 0.12, 0.9, D); for (let k = 0; k < 3; k++) { const z = 0.4 + k * 1.5; mb.setColor(Pn, 0.15); mb.box(M(0, 0.08, z), 2.2, 0.05, 1.42, Pn); mb.setColor(Pl, 0.3); for (let q = -1; q <= 1; q++) mb.box(M(q * 0.55, 0.11, z), 0.03, 0.02, 1.4, Pl); mb.box(M(0, 0.11, z), 2.2, 0.02, 0.03, Pl); } P.push(mb.build());
  // 4 painel quebrado (dois pedaços tortos)
  mb = new MeshBuilder(); for (let k = 0; k < 2; k++) { mb.setColor(Pn, 0.15); mb.box(M(k * 0.9, 0.1 + k * 0.25, k * 1.1, k * 0.5, 1, k * 0.4, 0.2), 1.6 - k * 0.5, 0.05, 1.1, Pn); mb.setColor(Pl, 0.3); mb.box(M(k * 0.9, 0.14 + k * 0.25, k * 1.1, k * 0.5, 1, k * 0.4, 0.2), 0.03, 0.02, 1.0, Pl); } mb.setColor(D, 0.5); mb.box(M(-0.9, 0.1, -0.2, 0.3), 0.8, 0.08, 0.08, D); P.push(mb.build());
  // 5 antena grande (prato) caída de lado
  mb = new MeshBuilder(); mb.setColor(D, 0.5); mb.cylinder(M(0, 0.3, 0, 0, 1, 1.3, 0), 0.07, 0.07, 1.4, 6, D); mb.setColor(W, 0.3); mb.cylinder(M(0, 1.0, 0.9, 0, 1, 1.1, 0), 1.25, 0.15, 0.45, 12, W); mb.setColor(D, 0.5); mb.cylinder(M(0, 1.2, 1.1, 0, 1, 1.1, 0), 0.03, 0.03, 0.6, 5, D); P.push(mb.build());
  // 6 antena pequena
  mb = new MeshBuilder(); mb.setColor(D, 0.5); mb.box(M(0, 0.25, 0), 0.05, 0.5, 0.05, D); mb.setColor(W, 0.3); mb.cylinder(M(0, 0.5, 0, 0, 1, 0.9, 0), 0.35, 0.05, 0.15, 10, W); P.push(mb.build());
  // 7 pedaço de treliça
  mb = new MeshBuilder(); mb.setColor(D, 0.5); for (const z of [-0.3, 0.3]) for (const y of [0.1, 0.7]) mb.box(M(0, y, z), 2.2, 0.06, 0.06, D); for (let k = 0; k < 6; k++) { mb.box(M(-1 + k * 0.4, 0.4, 0.3, 0, 1, 0, k % 2 ? 0.7 : -0.7), 0.05, 0.75, 0.05, D); mb.box(M(-1 + k * 0.4, 0.4, -0.3, 0, 1, 0, k % 2 ? -0.7 : 0.7), 0.05, 0.75, 0.05, D); } P.push(mb.build());
  // 8 placa solta / casco amassado
  mb = new MeshBuilder(); mb.setColor(Wd, 0.4); mb.box(M(0, 0.06, 0, 0, 1, 0.15, 0.1), 1.3, 0.06, 0.9, Wd); mb.setColor(G, 0.25); mb.box(M(0.5, 0.15, 0.3, 0.6, 1, 0.3), 0.6, 0.05, 0.5, G); P.push(mb.build());
  // 9 cabos soltos
  mb = new MeshBuilder(); mb.setColor(K, 0.7); for (let k = 0; k < 7; k++) mb.box(M(-0.9 + k * 0.3, 0.05, (k % 2 ? 0.2 : -0.2), k * 0.7, 1, 0, 1.5), 0.03, 0.9, 0.03, K); P.push(mb.build());
  return P; }
// onde cada pedaço caiu: [pedaço, distância, ângulo, giro, escala] — 26 pedaços espalhados pela cratera (até ~13 m do centro)
let SAT_BB = null; /* tamanho de cada peça (para colisão e peso) */
const satBB = () => SAT_BB || (SAT_BB = satPieceMeshes().map((m) => { const p = m.pos; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 3) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]); } return { hx: Math.max(0.15, (x1 - x0) / 2), hz: Math.max(0.15, (z1 - z0) / 2), cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, y0, h: Math.max(0.2, y1 - y0) }; }));
const SAT_LAYOUT = [[0, 0, 0, 0.4, 1], [1, 3.6, 0.3, 1.9, 1], [2, 4.2, 3.4, -0.6, 1], [3, 6.5, 1.5, 2.4, 1], [4, 7.6, 4.4, 0.9, 1], [5, 5.0, 5.4, 2.8, 1], [6, 8.2, 2.4, 1.2, 1],
  [7, 3.0, 2.2, 0.7, 1], [8, 6.0, 0.9, 2.0, 1], [8, 7.2, 3.9, -1.1, 0.8], [9, 2.4, 4.9, 1.5, 1], [6, 6.8, 5.9, 0.2, 0.8], [7, 8.0, 0.0, -0.4, 0.7], [9, 5.4, 2.9, 2.6, 0.9], [8, 4.0, 6.0, 0.5, 0.7],
  /* mais pedaços espalhados pela cratera inteira */ [8, 9.5, 0.6, 1.1, 0.9], [2, 11.0, 1.2, 0.3, 0.7], [9, 10.5, 1.9, 2.2, 1], [4, 12.0, 2.6, -0.8, 0.8], [6, 9.8, 3.1, 1.7, 0.9], [8, 11.6, 3.7, 0.4, 1], [3, 12.5, 4.3, 2.9, 0.7], [1, 10.2, 4.9, -1.2, 0.7], [7, 12.6, 5.5, 0.8, 0.8], [9, 9.2, 6.1, 1.9, 1], [5, 11.8, 0.1, 2.5, 0.7]];
PARTS = SAT_LAYOUT.length;
// caminhão dos sucateiros (cabine, carroceria com lona e rodas)
function truckMesh() { const mb = new MeshBuilder(); const B = hex(0x5a5e48), Bd = hex(0x3a3d30), L = hex(0x6e6a50), K = hex(0x1a1a1c), Gl = hex(0x7a9ab0), Y = hex(0xd8a628);
  mb.setColor(B, 0.5); mb.roundBox(M(0, 1.55, 2.6), 2.4, 1.7, 1.8, B, 0.12, 1); mb.setColor(Gl, 0.1); mb.box(M(0, 1.95, 3.5), 2.0, 0.7, 0.04, Gl); for (const s of [-1, 1]) mb.box(M(s * 1.21, 1.95, 2.7), 0.04, 0.55, 1.0, Gl);
  mb.setColor(Bd, 0.6); mb.box(M(0, 0.85, 3.55), 2.3, 0.35, 0.2, Bd); mb.setColor(Y, 0.2); for (const s of [-1, 1]) mb.box(M(s * 0.85, 1.1, 3.52), 0.3, 0.15, 0.06, Y);
  mb.setColor(Bd, 0.6); mb.box(M(0, 0.75, -0.6), 2.5, 0.25, 7.4, Bd); mb.setColor(B, 0.5); mb.box(M(0, 1.15, -1.4), 2.5, 0.6, 4.6, B); mb.setColor(L, 0.8); mb.roundBox(M(0, 2.25, -1.4), 2.45, 1.6, 4.55, L, 0.3, 1);
  mb.setColor(K, 0.9); for (const z of [2.6, -0.6, -2.5]) for (const s of [-1, 1]) mb.cylinder(M(s * 1.15, 0.55, z, 0, 1, 0, Math.PI / 2), 0.55, 0.55, 0.4, 12, K);
  return mb.build(); }
function ballMesh(c) { const mb = new MeshBuilder(); const h = hex(c); mb.setColor(h, 0.1); mb.sphere(M(0, 0, 0), 1, 14, 9, h); return mb.build(); }
function factoryMesh() { const mb = new MeshBuilder(); const w = hex(0x6a6e72), d = hex(0x4a4e52), r = hex(0x7a5a3a), k = hex(0x3a3c40); const W = 36, D = 26, H = 12, T = 0.5;
  mb.setColor(w, 0.6); mb.box(M(0, H / 2, -D / 2), W, H, T, w); mb.box(M(-W / 2, H / 2, 0), T, H, D, w); mb.box(M(W / 2, H / 2, 0), T, H, D, w);
  for (const s of [-1, 1]) mb.box(M(s * (W / 4 + 1.5), H / 2, D / 2), W / 2 - 3, H, T, w); mb.box(M(0, H - 2.5, D / 2), 6, 5, T, w); /* portão de 6 m */
  mb.setColor(d, 0.6); mb.box(M(0, H + 0.2, 0), W + 1, 0.4, D + 1, d); for (let i = -2; i <= 2; i++) mb.box(M(i * 7, H - 0.6, 0), 0.4, 0.8, D, k);
  mb.setColor(k, 0.5); mb.box(M(0, 5, -D / 2 + 3), W - 1, 0.3, 6, k); /* mezanino */ for (const x of [-12, -4, 4, 12]) mb.box(M(x, 2.5, -D / 2 + 5.8), 0.3, 5, 0.3, k);
  for (let i = 0; i < 17; i++) mb.box(M(W / 2 - 2.5, (i + 0.5) * 0.3, -D / 2 + 6.2 + i * 0.4), 2, 0.3, 0.4, k); /* escada até o mezanino */
  mb.setColor(r, 0.7); for (const [x, z] of [[-10, 2], [-4, 2], [2, 2], [8, 2]]) { mb.box(M(x, 1.1, z), 4.5, 2.2, 2.4, r); mb.box(M(x, 2.8, z), 1, 1.2, 1, k); } mb.box(M(0, 0.6, 7), 28, 1.2, 1.4, k); /* esteira */
  return mb.build(); }
function factoryCols(f) { const W = 36, D = 26, H = 12, T = 0.5, c = Math.cos(f.rot), s = Math.sin(f.rot), y = f.y; const out = []; const box = (lx, lz, hx, hz, y0, y1, o = {}) => out.push({ type: 'box', x: f.x + lx * c + lz * s, z: f.z - lx * s + lz * c, y0: y + y0, y1: y + y1, hx, hz, rot: f.rot, ...o });
  box(0, -D / 2, W / 2, T / 2, -1, H); box(-W / 2, 0, T / 2, D / 2, -1, H); box(W / 2, 0, T / 2, D / 2, -1, H); for (const sg of [-1, 1]) box(sg * (W / 4 + 1.5), D / 2, (W / 2 - 3) / 2, T / 2, -1, H); box(0, D / 2, 3, T / 2, H - 5, H);
  box(0, 0, W / 2 + 0.5, D / 2 + 0.5, H, H + 0.4, { platform: true }); box(0, -D / 2 + 3, (W - 1) / 2, 3, 4.85, 5.15, { platform: true }); for (let i = 0; i < 17; i++) box(W / 2 - 2.5, -D / 2 + 6.2 + i * 0.4, 1, 0.2, -1, (i + 1) * 0.3, { platform: true });
  for (const [x, z] of [[-10, 2], [-4, 2], [2, 2], [8, 2]]) box(x, z, 2.25, 1.2, -1, 2.2); box(0, 7, 14, 0.7, -1, 1.2); return out; }

export class WorldEvents {
  constructor(g) { this.g = g; this.key = 'events'; g.events = this; this.s = { drop: null, sat: null, nextDrop: null, lastSat: 0 }; this.yards = null; this.cols = []; this._hud = null;
    const r = g.renderer; this.M = { plane: r.createMesh(planeMesh()), box: r.createMesh(containerMesh()), cdoor: r.createMesh(cdoorMesh()), seg: r.createMesh(segMesh()), chute: r.createMesh(chuteMesh()), sat: r.createMesh(satMesh()), satP: satPieceMeshes().map((m) => r.createMesh(m)), truck: r.createMesh(truckMesh()), fire: r.createMesh(ballMesh(0xffa030)), sun: r.createMesh(ballMesh(0xfff2c0)), smoke: r.createMesh(ballMesh(0x5a5652)), bsmoke: r.createMesh(ballMesh(0x0c0b0a)), factory: r.createMesh(factoryMesh()), cars: {} };
    for (const t of ['sedan', 'hatch', 'suv', 'pickup']) for (let ci = 0; ci < 4; ci++) try { this.M.cars[t + ci] = r.createMesh(VTYPES[t].glb ? glbCarMesh(t, ci) : carBodyMesh(t, ci)); } catch (e) { /* sem modelo */ }
    g.regSave('events', { save: () => this._save(), load: (d) => this._load(d) });
    g.regInteract((p) => this._targets(p)); }
  _save() { const s = this.s; const strip = (o) => o && JSON.parse(JSON.stringify(o, (k, v) => (k === 'guards' || k === 'gT' || k === 'scav' || k === 'voice' || k === 'tcol' || k === '_lay' ? undefined : v))); return { drop: strip(s.drop), sat: strip(s.sat), nextDrop: s.nextDrop, lastSat: s.lastSat, yards: this.yards ? this.yards.map((y) => ({ looted: y.cars.map((c) => c.looted || 0) })) : null }; }
  _load(d) { this.s = { drop: null, sat: null, nextDrop: null, lastSat: 0, ...(d || {}) }; this._yardSave = d && d.yards; if (this.yards) this._applyYardSave(); }
  clock() { return this.g._clock(); }
  // ---------- lugares ----------
  landSpot(cx, cz, rMin, rMax, flat = 3) { const w = this.g.world; for (let k = 0; k < 160; k++) { const a = Math.random() * Math.PI * 2, r = rnd(rMin, rMax); const x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r; if (Math.hypot(x, z) > ISL - 300) continue;
      const h = w.height(x, z); if (h < WATER + 2 || h > 90) continue; if (w.toxicAt && w.toxicAt(x, z) > 0) continue; if ((w.bldAt && w.bldAt(x, z)) || (w.caveAt && w.caveAt(x, z)) || (w.onRoad && w.onRoad(x, z, 6))) continue;
      let mn = h, mx = h; for (const [dx, dz] of [[6, 0], [-6, 0], [0, 6], [0, -6]]) { const q = w.height(x + dx, z + dz); mn = Math.min(mn, q); mx = Math.max(mx, q); } if (mx - mn > flat) continue; return [x, h, z]; } return null; }
  // ---------- ferro-velho (um por região) ----------
  _buildYards() { const w = this.g.world; this.yards = []; let seed = (w.seed || 7) * 9301 + 49297; const R = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    for (let q = 0; q < 4; q++) { const a0 = q * Math.PI / 2 + Math.PI / 4; let spot = null;
      for (let k = 0; k < 220 && !spot; k++) { const a = a0 + (R() - 0.5) * 1.0, r = 1500 + R() * 2000; const x = Math.sin(a) * r, z = Math.cos(a) * r; const h = w.height(x, z); if (h < 3 || h > 70) continue; if (w.toxicAt && w.toxicAt(x, z) > 0) continue;
        if ((w.sites || []).some((s) => Math.hypot(s.x - x, s.z - z) < (s.r || 80) + 220)) continue; if (w.onRoad && w.onRoad(x, z, 40)) continue; let mn = h, mx = h; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const hh = w.height(x + i * 18, z + j * 18); mn = Math.min(mn, hh); mx = Math.max(mx, hh); } if (mx - mn > 9 || mn < 2) continue; spot = [x, z]; }
      if (!spot) continue; const [x, z] = spot, rot = R() * Math.PI * 2; const c = Math.cos(rot), s = Math.sin(rot), toW = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
      const Y = { x, z, rot, id: q, cars: [], guards: [], spawnT: 0, name: `Ferro-velho ${['Norte', 'Leste', 'Sul', 'Oeste'][q]}` };
      { const [fx, fz] = toW(0, -40); Y.factory = { x: fx, z: fz, y: w.height(fx, fz) - 0.2, rot }; }
      const types = ['sedan', 'hatch', 'suv', 'pickup']; let n = 0; for (let pi = 0; pi < 6; pi++) { const [px, pz] = toW(-30 + (pi % 3) * 30, 6 + Math.floor(pi / 3) * 16); const gy = w.height(px, pz); const hN = 5;
        for (let k = 0; k < hN && n < 30; k++) { const t = types[(pi + k) % types.length] || 'sedan', T = VTYPES[t] || { roof: 1.5 }; Y.cars.push({ t, ci: Math.floor(R() * 4), x: px + (R() - 0.5) * 0.6, z: pz + (R() - 0.5) * 0.6, y: gy + k * (T.roof * 0.62), rot: rot + (R() - 0.5) * 0.5 + (k % 2 ? 0.25 : 0), tilt: (R() - 0.5) * 0.12, h: T.roof * 0.62, L: T.L || 4.4, W: T.W || 1.8, looted: 0, pile: pi }); n++; } }
      this.yards.push(Y); }
    for (const Y of this.yards) { for (const car of Y.cars) this.cols.push(this.g.physics.add({ type: 'box', x: car.x, z: car.z, y0: car.y - 0.5, y1: car.y + car.h, hx: car.W / 2, hz: car.L / 2, rot: car.rot, platform: true }));
      for (const c of factoryCols(Y.factory)) this.cols.push(this.g.physics.add(c)); }
    this._applyYardSave(); }
  _applyYardSave() { const d = this._yardSave; if (!d || !this.yards) return; d.forEach((y, i) => { const Y = this.yards[i]; if (Y && y && y.looted) y.looted.forEach((v, k) => { if (Y.cars[k]) Y.cars[k].looted = v; }); }); }
  nearestYard(x, z) { if (!this.yards) return null; let b = null, bd = 1e9; for (const Y of this.yards) { const d = Math.hypot(Y.x - x, Y.z - z); if (d < bd) { bd = d; b = Y; } } return b; }
  _yardGuards(dt) { const g = this.g, P = g.player; for (const Y of this.yards || []) { const d = Math.hypot(Y.x - P.pos[0], Y.z - P.pos[2]); Y.guards = Y.guards.filter((c) => c && !c.dead && g.creatures.list.includes(c)); if (d > 260) continue;
      if ((Y.treeT = (Y.treeT || 0) - dt) <= 0) { Y.treeT = 3; for (const t of g.world.trees || []) { if (t.felled || Math.abs(t.x - Y.x) > 75 || Math.abs(t.z - Y.z) > 75) continue; t.felled = true; t.regrowAt = 1e9; if (t.collider) t.collider.ghost = true; try { g.groups[t.type].dirty(t); g.groups.stump.dirty(t); } catch (e) { /* grupo */ } } } /* área do ferro-velho limpa */
      Y.spawnT -= dt; if (Y.guards.length < 5 && Y.spawnT <= 0 && d > 70) { Y.spawnT = 240; for (let k = Y.guards.length; k < 5; k++) { const a = Math.random() * 6.28, r = rnd(8, 40); const x = Y.x + Math.sin(a) * r, z = Y.z + Math.cos(a) * r; const c = g.creatures.spawnAt('soldier', x, g.world.height(x, z), z); if (c) { c.yardGuard = Y.id; c.home = [Y.x, Y.z]; Y.guards.push(c); } } } } }
  // ---------- avião + container ----------
  _startDrop(near) { const g = this.g, P = g.player; const at = this.landSpot(P.pos[0], P.pos[2], near ? 120 : 500, near ? 380 : 1300, 2.5); if (!at) { this.s.nextDrop = this.clock() + 0.2; return; }
    const a = Math.random() * Math.PI * 2, dir = [Math.sin(a), Math.cos(a)]; const alt = Math.max(at[1], 40) + 220; const start = [at[0] - dir[0] * (near ? 1800 : 3200), alt, at[2] - dir[1] * (near ? 1800 : 3200)];
    this.s.drop = { phase: 'fly', at, plane: { p: start, dir }, c: null, t: 0, opened: false, timer: DROP_T, cut: 0 };
    g.ui.toast('✈️ Barulho de avião ao longe: um Hércules está cruzando a ilha…', 'info'); }
  _dropTick(dt) { const g = this.g, D = this.s.drop; if (!D) return; const P = g.player.pos; if ((D.phase === 'landed' || D.phase === 'open') && !(this._dcs && this._dcs.length)) this._dropCol(true); /* carregou o jogo: paredes do container de volta */
    if (D.plane) { const pl = D.plane; pl.p[0] += pl.dir[0] * 75 * dt; pl.p[2] += pl.dir[1] * 75 * dt; const dd = Math.hypot(pl.p[0] - D.at[0], pl.p[2] - D.at[2]);
      if (!pl.voice || pl.voice.done) pl.voice = g.audio.voice && (g.audio.samples && g.audio.samples.aviao ? g.audio.voice('aviao', { at: pl.p, loop: true, max: 2600, vol: 1 }) : g.audio.voice('drone', { at: pl.p, loop: true, max: 2600, vol: 1 })); /* som real do avião (laço sem emenda), aumenta conforme ele se aproxima */ if (pl.voice) { pl.voice.at = pl.p; pl.voice.update(); }
      if (D.phase === 'fly' && dd < 40) { D.phase = 'fall'; D.c = { p: [pl.p[0], pl.p[1] - 4, pl.p[2]], vy: 0, chute: false, rot: Math.atan2(pl.dir[0], pl.dir[1]) }; g.ui.toast('🪂 O avião soltou um container de paraquedas! Vai sair fumaça amarela onde ele cair.', 'warn'); }
      if (D.phase !== 'fly' && dd > 3400) { if (pl.voice) pl.voice.stop(2); D.plane = null; } }
    if (D.phase === 'fall') { const c = D.c; c.vy = c.chute ? Math.max(-6, c.vy - 9.8 * dt) : c.vy - 9.8 * dt; if (!c.chute && c.vy < -14) { c.chute = true; c.vy = -10; g.audio.play('cloth', { at: c.p, max: 300 }); } if (c.chute) c.vy = Math.min(-5.5, c.vy + 12 * dt);
      c.p[1] += c.vy * dt; c.p[0] += (D.at[0] - c.p[0]) * Math.min(1, dt * 0.25); c.p[2] += (D.at[2] - c.p[2]) * Math.min(1, dt * 0.25); const gy = g.world.height(c.p[0], c.p[2]);
      if (c.p[1] <= gy) { c.p[1] = gy; D.phase = 'landed'; D.at = c.p.slice(); D.smokeT = 1200; D.timer = DROP_T; g.ui.toast('📦 O container tocou o chão: a fumaça subiu e o painel dele começou a contar 15 minutos para a AUTODESTRUIÇÃO!', 'danger'); g.audio.play('metalHit', { at: c.p, vol: 1, max: 200 }); g.fx.burst([c.p[0], gy + 0.5, c.p[2]], 30, [0.6, 0.5, 0.35], 4, 1, 0.1); this._dropCol(true); this._spawnGuards(D, 6); } }
    if (D.phase === 'landed' || D.phase === 'open') { D.smokeT -= dt; for (const c of D.guards || []) if (c && !c.dead && Math.hypot(c.pos[0] - D.at[0], c.pos[2] - D.at[2]) > 45) { c.home = [D.at[0], D.at[2]]; }
      // robôs que protegem o drop: sempre de guarda. Morto conta; sumido (longe do jogador, carregou o save) volta quando alguém chega perto
      if (D.need === undefined) D.need = 6; const gs = (D.guards || []).filter(Boolean); for (const c of gs) if (c.dead && !c._dropCounted) { c._dropCounted = true; D.need = Math.max(0, D.need - 1); }
      D.guards = gs.filter((c) => !c.dead && g.creatures.list.includes(c)); D.gT = (D.gT || 0) - dt;
      if (D.gT <= 0 && D.guards.length < D.need) { D.gT = 3; const near = g.creatures._nearAnyPlayer(D.at[0], D.at[2], 320);
        if (near) { const keep = D.guards; this._spawnGuards(D, D.need - keep.length); D.guards = keep.concat(D.guards); } } }
    if (D.cutting) { const T = g.torch, Pl = g.player; const pd = Math.hypot(D.at[0] - P[0], D.at[2] - P[2]); const stop = () => { D.cutting = false; g.ui.readProgress(null); if (T) T.extJob = false; Pl.torchPose = false; Pl.torchAim = null; };
      if (pd > 5 || g.equip.hand !== 'blowtorch' || Pl.dead) stop(); else { if (T) T.extJob = true; Pl.vel[0] = Pl.vel[2] = 0; const ry = D.c ? D.c.rot : 0, cc = Math.cos(ry), ss = Math.sin(ry); const lit = !T || T.lit();
        const aim = [D.at[0] + 0.05 * cc + 3.06 * ss, D.at[1] + 1.2 + (lit ? Math.sin(D.cut * 2.4) * 0.3 : 0), D.at[2] - 0.05 * ss + 3.06 * cc]; Pl.torchPose = true; Pl.torchAim = aim; Pl.yaw = Math.atan2(aim[0] - Pl.pos[0], aim[2] - Pl.pos[2]);
        if (lit) { D.cut += dt; if (T) { T.fuel = Math.max(0, T.fuel - 0.4 * dt); T._flame(dt, aim, true); } g.ui.readProgress(Math.min(1, D.cut / 6), 'Cortando a trava (E cancela)'); }
        if (D.cut >= 6) { stop(); this._openDrop(); } } }
    if (D.phase === 'landed' && D.timer !== undefined) { D.timer -= dt; if (D.timer < 30) { D.sirT = (D.sirT || 0) - dt; if (D.sirT <= 0) { D.sirT = 1.1; g.audio.play('alarm', { at: D.at, vol: 1, max: 600 }); } } if (D.timer <= 0) { this._boomDrop(); return; } }
    if (D.phase === 'open') { D.timer -= dt; if (D.timer < 30) { D.sirT = (D.sirT || 0) - dt; if (D.sirT <= 0) { D.sirT = 1.1; g.audio.play('alarm', { at: D.at, vol: 1, max: 600 }); } } if (D.timer <= 0) this._boomDrop(); }
    if (D.phase === 'gone' && !D.plane) this.s.drop = null; }
  _spawnGuards(o, n) { const g = this.g; o.guards = []; for (let k = 0; k < n; k++) { const a = Math.random() * 6.28, r = rnd(10, 22); const x = o.at[0] + Math.sin(a) * r, z = o.at[2] + Math.cos(a) * r; const c = g.creatures.spawnAt('soldier', x, g.world.height(x, z), z); if (c) { c.home = [o.at[0], o.at[2]]; c.eventGuard = true; o.guards.push(c); } } }
  _dropCol(on) { const g = this.g, D = this.s.drop; for (const c of this._dcs || []) g.physics.remove(c); this._dcs = []; if (this._dc) { g.physics.remove(this._dc); this._dc = null; } this._dcDoor = null;
    if (on && D) { const ry = D.c ? D.c.rot : 0, cc = Math.cos(ry), ss = Math.sin(ry), y = D.at[1]; const box = (lx, lz, hx, hz, y0, y1, o = {}) => { const c = g.physics.add({ type: 'box', x: D.at[0] + lx * cc + lz * ss, z: D.at[2] - lx * ss + lz * cc, y0: y + y0, y1: y + y1, hx, hz, rot: ry, ...o }); this._dcs.push(c); return c; };
      box(-1.17, 0, 0.07, 3, -0.3, 2.6); box(1.17, 0, 0.07, 3, -0.3, 2.6); box(0, -2.97, 1.2, 0.07, -0.3, 2.6); box(0, 0, 1.2, 3, 2.5, 2.62, { platform: true }); box(0, 0, 1.12, 2.95, -0.3, 0.1, { platform: true }); box(0, 2.98, 1.2, 0.07, 2.3, 2.6);
      if (D.phase !== 'open') this._dcDoor = box(0, 2.98, 1.2, 0.07, -0.3, 2.3); } }
  _openDrop() { const g = this.g, D = this.s.drop; D.phase = 'open'; if (D.timer === undefined) D.timer = DROP_T; const ry = D.c ? D.c.rot : 0, cc = Math.cos(ry), ss = Math.sin(ry); if (this._dcDoor) { g.physics.remove(this._dcDoor); this._dcs = (this._dcs || []).filter((c) => c !== this._dcDoor); this._dcDoor = null; }
    const loot = lootOf(DROP_LOOT, 9); if (Math.random() < 0.1) loot.push(['barrett', 1], ['ammo50', 5]); /* 10%: vem a Barrett no container */ const spots = [[-0.62, -2.2], [0.62, -1.3], [-0.62, -0.2]]; D.lootDrops = spots.map(([lx, lz], k) => ({ items: loot.filter((_, i) => i % 3 === k), x: D.at[0] + lx * cc + lz * ss, y: D.at[1] + 0.11, z: D.at[2] - lx * ss + lz * cc, rot: ry + (k % 2 ? 0.2 : -0.15), box: true, dropLoot: true })).filter((d) => d.items.length);
    for (const d of D.lootDrops) g.drops.push(d); D.lootDrop = null; g.audio.play('door', { at: D.at, vol: 1 }); g.audio.play('metalHit', { at: D.at, vol: 0.7 });
    g.ui.toast('📦 Porta do container aberta! Entre e pegue o que tem nas caixas antes da AUTODESTRUIÇÃO (explode como 3 C4, 30 m).', 'danger'); }
  _boomDrop() { const g = this.g, D = this.s.drop, p = [D.at[0], D.at[1] + 1, D.at[2]]; D.phase = 'gone'; this._dropCol(false); for (const ld of [D.lootDrop, ...(D.lootDrops || [])]) { if (!ld) continue; const i = g.drops.indexOf(ld); if (i >= 0) g.drops.splice(i, 1); }
    g.explode(p, null, { r: 30, dmg: 4500, playerDmg: 0, kind: 'c4', cause: 'explosão do container', vis: 'c4', wreck: 18 }); if (g.struct) for (let k = 0; k < 2; k++) g.struct.blast(p, 30, 0, 'c4'); if (g.vehicles && g.vehicles.blast) g.vehicles.blast(p, 14, 2500);
    const P = g.player, d = Math.hypot(P.pos[0] - p[0], P.pos[2] - p[2]); if (!P.dead && d < 30) { if (d < 12) g.damage(9999, 'explosão do container'); else { const k = 1 - (d - 12) / 18; g.damage(25 + 80 * k, 'explosão do container'); g.knockback(Math.atan2(P.pos[0] - p[0], P.pos[2] - p[2]), 12 * k + 4); } }
    g.cam.shake = Math.max(g.cam.shake, Math.max(0.3, 1.6 - d / 60)); }
  // ---------- satélite ----------
  _startSat() { const g = this.g; const at = this.landSpot(rnd(-2500, 2500), rnd(-2500, 2500), 0, 1600, 6) || this.landSpot(0, 0, 300, 3500, 8); if (!at) return; const a = Math.random() * Math.PI * 2;
    const ea = Math.random() * 6.283, er = 0.5 + Math.random() * 0.5; /* erro da estimativa do local (diminui conforme o objeto se aproxima) */
    this.s.sat = { phase: 'sky', t0: this.clock(), at, sky: [Math.sin(a), 0.55, Math.cos(a)], parts: PARTS, fall: 0, skip: 0, speed: 1, err: [Math.sin(ea) * er, Math.cos(ea) * er] }; this.s.lastSat = this.g.env.day;
    g.ui.danger && g.ui.danger('🛰️ Algo estranho foi avistado no céu, o que será aquilo?'); g.ui.toast('🛰️ Algo estranho foi avistado no céu, o que será aquilo? (olhe para o céu — a contagem está no canto da tela)', 'warn'); }
  // idade do objeto no céu, em dias do jogo (o modo Deus pode adiantar)
  satAge(S) { return this.clock() - S.t0 + (S.skip || 0); }
  // local aproximado da queda: erro de até ~600 m no começo, ~40 m perto de cair
  satGuess(S) { const k = Math.min(1, this.satAge(S) / SAT_DAYS), R = 40 + 560 * (1 - k), e = S.err || [0, 0]; return { x: S.at[0] + e[0] * R, z: S.at[2] + e[1] * R, r: Math.round(R / 10) * 10 }; }
  _satSkyPos(S, eye, k) { const L = Math.hypot(...S.sky); const d = [S.sky[0] / L, S.sky[1] / L, S.sky[2] / L]; return [eye[0] + d[0] * 1800, eye[1] + d[1] * 1800, eye[2] + d[2] * 1800]; }
  _satTick(dt) { const g = this.g, S = this.s.sat; if (!S) return; const P = g.player;
    if (S.phase === 'sky') { { const now = this.clock(); if (S.lastC != null && (S.speed || 1) > 1) S.skip = (S.skip || 0) + (now - S.lastC) * (S.speed - 1); S.lastC = now; } if (this.satAge(S) >= SAT_DAYS) { S.phase = 'fall'; S.fall = 0; g.ui.toast('☄️ O objeto do céu está caindo! Uma bola de fogo cruza o céu…', 'danger'); } return; }
    if (S.phase === 'fall') { S.fall += dt; const k = Math.min(1, S.fall / 30); const top = [S.at[0] + S.sky[0] * 2600, S.at[1] + 2600, S.at[2] + S.sky[2] * 2600]; S.p = [top[0] + (S.at[0] - top[0]) * k, top[1] + (S.at[1] - top[1]) * k * k, top[2] + (S.at[2] - top[2]) * k];
      if (!S.passSnd && g.audio.samples && g.audio.samples.meteoro_passando) { S.passSnd = true; g.audio.play('meteoro_passando', { vol: 1 }); } if (k > 0.9 && !S.flashed) { S.flashed = true; this.flash(Math.max(0.35, 1 - Math.hypot(S.at[0] - P.pos[0], S.at[2] - P.pos[2]) / 6000)); }
      if (!S.voice || S.voice.done) S.voice = null; if ((S.rumT = (S.rumT || 0) - dt) <= 0) { S.rumT = 1.6; g.audio.play('rumble', { at: S.p, vol: 1, max: 4000 }); } if (k >= 1) this._satImpact(); return; }
    if (S.phase === 'down' && S.deb) { const w = g.world; for (const d of S.deb) { if (d.rest) continue; d.v[1] -= 9.8 * dt; for (let k = 0; k < 3; k++) d.p[k] += d.v[k] * dt; d.r[0] += d.w[0] * dt; d.r[1] += d.w[1] * dt; const gy = w.height(d.p[0], d.p[2]) + 0.15 * d.s; if (d.p[1] < gy) { d.p[1] = gy; if (Math.abs(d.v[1]) > 2.5) { d.v[1] = -d.v[1] * 0.35; d.v[0] *= 0.6; d.v[2] *= 0.6; d.w[0] *= 0.5; d.w[1] *= 0.5; if (Math.hypot(d.p[0] - P.pos[0], d.p[2] - P.pos[2]) < 150) g.audio.play('metalHit', { at: d.p.slice(), vol: 0.6, max: 150 }); } else { d.rest = true; d.v = [0, 0, 0]; } } } }
    if (S.wave) { S.wave.t += dt; if (S.wave.t > 4) S.wave = null; }
    if (S.phase === 'down') this._truckTick(S, dt);
    if (S.phase === 'down') { S.guards = (S.guards || []).filter((c) => c && !c.dead && g.creatures.list.includes(c)); S.scav = (S.scav || []).filter((c) => c && !c.dead && g.creatures.list.includes(c));
      if (this.clock() - (S.hitDay || 0) < 3 && (S.treeT = (S.treeT || 0) - dt) <= 0) { S.treeT = 2; for (const t of g.world.trees || []) { if (t.felled || Math.abs(t.x - S.at[0]) > 85 || Math.abs(t.z - S.at[2]) > 85 || Math.hypot(t.x - S.at[0], t.z - S.at[2]) > 85) continue; t.felled = true; t.regrowAt = g.env.day + 3; if (t.collider) t.collider.ghost = true; try { g.groups[t.type].dirty(t); g.groups.stump.dirty(t); } catch (e) { /* grupo */ } } } /* árvores que carregaram depois (longe na hora da queda) também ficam derrubadas */
      if (S.fireT > 0) { S.fireT -= dt; if (Math.hypot(S.at[0] - P.pos[0], S.at[2] - P.pos[2]) < 220 && Math.random() < dt * 6) g.fx.fire([S.at[0] + rnd(-6, 6), S.at[1] - 1, S.at[2] + rnd(-6, 6)], 1); }
      /* sucateiros: andam por conta própria (scrapStep) */
      if (S.parts <= 0 && !S.taken) { S.taken = true; const Y = this.nearestYard(S.at[0], S.at[2]); for (const c of S.guards) g.creatures.remove(c); S.guards = []; for (const c of S.scav) c.leave = true; S.goneT = 40; if ((S.byBots || 0) > 0) g.ui.toast(`🚚 O satélite foi todo desmontado: os sucateiros levaram ${S.byBots} peça${S.byBots === 1 ? '' : 's'} para o ${Y ? Y.name : 'ferro-velho mais próximo'} e estão indo embora.`, 'warn'); else g.ui.toast('🛰️ Satélite todo desmontado!', 'ok'); }
      if (!S.taken && !S.freeT && !S.guards.length && !S.scav.length && S.spawned) { S.freeT = SAT_FREE; g.ui.toast(`🛰️ Todos os robôs do satélite foram destruídos! Você tem 20 minutos para desmontar as ${S.parts} peças com o maçarico.`, 'ok'); }
      if (S.freeT > 0) { S.freeT -= dt; if (S.freeT <= 0) { S.taken = true; S.goneT = 1; g.ui.toast('🚚 Outros robôs vieram e levaram o que sobrou do satélite.', 'info'); } }
      this._disTick(dt, false);
      if (S.goneT > 0) { S.goneT -= dt; if (S.goneT <= 0) S.wreckGone = true; }
      if (S.crater && this.clock() >= S.crater.until) { g.world.setDigs(S.crater.orig); S.crater = null; }
      if (S.wreckGone && !S.crater) { if (this._sc) { g.physics.remove(this._sc); this._sc = null; } this.s.sat = null; } } }
  flash(k) { if (typeof document === 'undefined') return; let el = this._fl; if (!el) { el = this._fl = document.createElement('div'); el.style.cssText = 'position:fixed;inset:0;background:#fffbe8;pointer-events:none;z-index:35;opacity:0;transition:opacity 3.5s ease-out'; document.body.appendChild(el); }
    el.style.transition = 'none'; el.style.opacity = String(Math.min(1, k)); void el.offsetWidth; el.style.transition = 'opacity 3.5s ease-out'; requestAnimationFrame(() => { el.style.opacity = '0'; }); this.g.cam.shake = Math.max(this.g.cam.shake || 0, 0.4 * k); } /* clarão muito forte */
  // caminhão dos sucateiros: vem de longe por cima do terreno, para perto do satélite e descarrega 4 robôs armados e
  // 2 sucateiros com maçarico; quando os sucateiros levam as peças, o caminhão vai embora
  _truckTick(S, dt) { const g = this.g, T = S.truck; if (!T) { if (!S.spawned && !S.taken) S.truck = { wait: 10 }; return; } const w = g.world;
    if (T.wait > 0) { T.wait -= dt; if (T.wait > 0) return; for (let k = 0; k < 24; k++) { const a = Math.random() * 6.283, x = S.at[0] + Math.sin(a) * 230, z = S.at[2] + Math.cos(a) * 230; if (w.height(x, z) > 1.5) { T.p = [x, w.height(x, z), z]; break; } } if (!T.p) T.p = [S.at[0] + 120, w.height(S.at[0] + 120, S.at[2]), S.at[2]]; T.phase = 'come'; T.yaw = Math.atan2(S.at[0] - T.p[0], S.at[2] - T.p[2]); g.ui.toast('🚚 Um caminhão está indo para o satélite caído…', 'warn'); }
    const dx = S.at[0] - T.p[0], dz = S.at[2] - T.p[2], d = Math.hypot(dx, dz);
    if (T.phase === 'come') { const sp = d > 60 ? 13 : Math.max(2, (d - 25) * 0.35 + 2); const want = Math.atan2(dx, dz); T.yaw = want; const stopD = 16 + 5 + 4; /* raio da cratera + 5 m + meio caminhão */ if (d > stopD) { T.p[0] += Math.sin(T.yaw) * sp * dt; T.p[2] += Math.cos(T.yaw) * sp * dt; } else { T.phase = 'park'; this._unload(S); } T.p[1] = this._truckY(T); }
    if (T.phase === 'park' && !this._tcol) this._tcol = g.physics.add({ type: 'box', x: T.p[0] - Math.sin(T.yaw) * 0.6, z: T.p[2] - Math.cos(T.yaw) * 0.6, y0: T.p[1], y1: T.p[1] + 3.1, hx: 1.3, hz: 3.8, rot: T.yaw });
    if (T.phase === 'park' && (S.taken || S.wreckGone) && !(S.scav || []).some((c) => g.creatures.list.includes(c) && !c.dead)) { T.phase = 'leave'; if (this._tcol) { g.physics.remove(this._tcol); this._tcol = null; } }
    if (T.phase === 'leave') { T.yaw += (Math.atan2(-dx, -dz) - T.yaw) * Math.min(1, dt * 0.8); T.p[0] += Math.sin(T.yaw) * 11 * dt; T.p[2] += Math.cos(T.yaw) * 11 * dt; T.p[1] = this._truckY(T); if (d > 260) S.truck = null; }
    if (T.phase !== 'park' && T.p) { const P = g.player; if (Math.hypot(P.pos[0] - T.p[0], P.pos[2] - T.p[2]) < 2.2 && !P.dead) { g.damage(35, 'atropelado pelo caminhão'); g.knockback(T.yaw, 12); } }
    if (T.p && g.audio && g.audio.loopAt && g.audio.samples) { if (g.audio.samples.carro && T.phase !== 'park') g.audio.loopAt('satTruck', 'carro', [T.p[0], T.p[1] + 1, T.p[2]], { max: 160, vol: 0.9, rate: 0.7 }); /* ronco grave de caminhão */ } }
  _truckY(T) { const w = this.g.world, s = Math.sin(T.yaw), c = Math.cos(T.yaw); let y = -1e9; for (const [a, b] of [[3, 1.1], [3, -1.1], [-3, 1.1], [-3, -1.1], [0, 0]]) y = Math.max(y, w.height(T.p[0] + s * a + c * b, T.p[2] + c * a - s * b)); return y; } /* rodas no chão: usa o ponto mais alto embaixo dele */
  _unload(S) { const g = this.g, T = S.truck, back = [T.p[0] - Math.sin(T.yaw) * 4.5, T.p[2] - Math.cos(T.yaw) * 4.5];
    S.guards = []; for (let k = 0; k < 4; k++) { const a = Math.random() * 6.28, x = back[0] + Math.sin(a) * 2.5, z = back[1] + Math.cos(a) * 2.5; const c = g.creatures.spawnAt('soldier', x, g.world.height(x, z), z); if (c) { c.home = [S.at[0], S.at[2]]; c.eventGuard = true; S.guards.push(c); } }
    S.scav = []; for (let k = 0; k < 2; k++) { const x = back[0] + (k ? 1 : -1), z = back[1]; const c = g.creatures.spawnAt('hunter', x, g.world.height(x, z), z); if (c) { c.scav = true; c.scrapAI = true; c.weapon = null; c.W = null; c.home = [S.at[0], S.at[2]]; c.holdTool = 'blowtorch'; S.scav.push(c); } }
    S.spawned = true; if (Math.hypot(g.player.pos[0] - S.at[0], g.player.pos[2] - S.at[2]) < 400) g.ui.toast('🚚 O caminhão chegou: robôs armados descendo e os sucateiros (só com maçarico, não atacam) vão desmontar o satélite!', 'danger'); }
  // ---------- peças do satélite com física ----------
  // na queda elas saem voando do ponto do impacto até onde param (girando, quicando e tombando); paradas viram obstáculo
  // sólido; explosão perto (granada, C4, foguete) joga elas longe de novo
  _satLay(S) { const g = this.g, base = (S.at[0] * 0.37 + S.at[2] * 0.13) % 6.283, fresh = this._satFresh && performance.now() - this._satFresh < 4000; const BB = satBB();
    S._lay = SAT_LAYOUT.map(([pi, d, a, rr, sc], i) => { const x = S.at[0] + Math.sin(a + base) * d, z = S.at[2] + Math.cos(a + base) * d, y = g.world.height(x, z) - 0.05; const q = { pi, x, z, y, rot: rr + base, sc, rx: 0, rz: 0, bb: BB[pi], rest: true, col: null };
      if (fresh) { const T = 0.9 + (d / 17) * 1.1 + Math.random() * 0.3; q.x = S.at[0]; q.z = S.at[2]; q.y = S.at[1] + 1.5; q.v = [(x - q.x) / T, (y - q.y + 0.5 * 9.8 * T * T) / T, (z - q.z) / T]; q.w = [rnd(-5, 5), rnd(-6, 6), rnd(-5, 5)]; q.rest = false; }
      else { const h = (i * 7.31) % 1; q.rx = (h - 0.5) * 0.25; q.rz = (((i * 3.7) % 1) - 0.5) * 0.25; } if ((S.gone || []).includes(i)) { q.gone = true; q.rest = true; } return q; }); }
  _satCol(q, on) { const g = this.g; if (q.col) { g.physics.remove(q.col); q.col = null; } if (!on) return; const b = q.bb, s = q.sc, c = Math.cos(q.rot), sn = Math.sin(q.rot);
    q.col = g.physics.add({ type: 'box', x: q.x + (b.cx * c + b.cz * sn) * s, z: q.z + (-b.cx * sn + b.cz * c) * s, hx: b.hx * s * 0.9, hz: b.hz * s * 0.9, rot: q.rot, y0: q.y - 0.2, y1: q.y + (b.y0 + b.h) * s * 0.9, platform: true }); }
  _satPieces(dt) { const g = this.g, S = this.s.sat; const L = this._layRef;
    if (!S || S.phase !== 'down' || S.wreckGone) { if (L) { for (const q of L) this._satCol(q, false); this._layRef = null; } return; }
    if (!S._lay) this._satLay(S); if (L !== S._lay) { if (L) for (const q of L) this._satCol(q, false); this._layRef = S._lay; for (const q of S._lay) if (q.rest && !q.gone) this._satCol(q, true); }
    if (S.gone && S.gone.length) S.gone.forEach((i) => { const q = S._lay[i]; if (q && !q.gone) { q.gone = true; q.rest = true; this._satCol(q, false); } }); /* peças que o outro jogador / os sucateiros desmontaram */
    const P = g.player.pos; if (Math.hypot(S.at[0] - P[0], S.at[2] - P[2]) > 600) return;
    for (const q of S._lay) { if (q.rest || q.gone) continue; const v = q.v; v[1] -= 9.8 * dt; q.x += v[0] * dt; q.y += v[1] * dt; q.z += v[2] * dt; q.rot += q.w[1] * dt; q.rx += q.w[0] * dt; q.rz += q.w[2] * dt;
      const gy = g.world.height(q.x, q.z) - 0.05; if (q.y <= gy) { q.y = gy; if (v[1] < -2.5) { v[1] = -v[1] * 0.3; v[0] *= 0.55; v[2] *= 0.55; for (let k = 0; k < 3; k++) q.w[k] *= 0.5; if (Math.hypot(q.x - P[0], q.z - P[2]) < 120) g.audio.play('metalHit', { at: [q.x, q.y, q.z], vol: Math.min(1, -v[1] / 6), max: 120 }); if (g.fx && g.fx.dust) g.fx.dust([q.x, q.y + 0.3, q.z], 6); }
        else { v[1] = 0; v[0] *= Math.max(0, 1 - dt * 6); v[2] *= Math.max(0, 1 - dt * 6); for (let k = 0; k < 3; k++) q.w[k] *= Math.max(0, 1 - dt * 6); const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)); q.rx = wrap(q.rx) * Math.max(0, 1 - dt * 5); q.rz = wrap(q.rz) * Math.max(0, 1 - dt * 5);
          if (Math.hypot(v[0], v[2]) < 0.25) { q.rest = true; q.v = null; q.w = null; if (!q.gone) this._satCol(q, true); } } } } }
  // peça mais perto (que ainda existe)
  _satNear(p, r) { const S = this.s.sat; if (!S || !S._lay) return -1; let b = -1, bd = r; S._lay.forEach((q, i) => { if (q.gone) return; const d = Math.hypot(q.x - p[0], q.z - p[2]); if (d < bd) { bd = d; b = i; } }); return b; }
  // peça desmontada (jogador ou sucateiro): some do cenário (sem colisor) e não volta; quem desmontou fica com o material
  _pieceGone(S, i, bot) { S.gone = S.gone || []; if (!S.gone.includes(i)) S.gone.push(i); S.parts = Math.max(0, PARTS - S.gone.length); if (bot) S.byBots = (S.byBots || 0) + 1; const q = S._lay && S._lay[i]; if (q) { q.gone = true; this._satCol(q, false); this.g.fx.burst([q.x, q.y + 0.5, q.z], 10, [0.5, 0.5, 0.52], 2, 0.6, 0.06, -0.4); this.g.audio.play('metalHit', { at: [q.x, q.y, q.z], vol: 0.8, max: 90 }); } }
  // jogador desmontando a peça mirada: 5 s de maçarico; vira material reciclado (titânio, circuitos…) no inventário
  _disTick(dt, client) { const g = this.g, S = this.s.sat, P = g.player, T = g.torch; if (!S || !S.dis) return; const q = S._lay && S._lay[S.dis.i];
    const stop = () => { S.dis = null; g.ui.readProgress(null); if (T) T.extJob = false; P.torchPose = false; P.torchAim = null; };
    if (!q || q.gone || Math.hypot(q.x - P.pos[0], q.z - P.pos[2]) > 4.2 || g.equip.hand !== 'blowtorch' || P.dead || (T && T.fuel <= 0)) return stop();
    const aim = [q.x, q.y + 0.5 * q.sc, q.z]; if (T) { T.extJob = true; T.fuel = Math.max(0, T.fuel - 0.4 * dt); T._flame && T._flame(dt, aim, true); } P.torchPose = true; P.torchAim = aim; P.vel[0] = P.vel[2] = 0; P.yaw = Math.atan2(aim[0] - P.pos[0], aim[2] - P.pos[2]);
    S.dis.t += dt; if (Math.random() < dt * 14) g.fx.burst(aim, 3, [3, 2.2, 1], 3, 0.25, 0.02, 6); g.ui.readProgress(Math.min(1, S.dis.t / 5), 'Desmontando peça');
    if (S.dis.t < 5) return; const i = S.dis.i; stop(); this._pieceGone(S, i, false); if (client) g.net && g.net.mirror.act({ a: 'satPart', i });
    for (const [id, n] of [...lootOf(SAT_LOOT, 2), ['titanium', 1 + Math.floor(Math.random() * 2)], ['circuit', 1]]) g.give(id, n); g.ui.toast(`🛰️ Peça desmontada e reciclada (${S.parts} restante${S.parts === 1 ? '' : 's'})`, 'ok'); }
  // robô sucateiro: só maçarico, não ataca ninguém; vai de peça em peça desmontando e, no fim, volta para o caminhão e vai embora
  scrapStep(c, dt) { const g = this.g, w = g.world, S = this.s.sat; const C = c.clips;
    const walk = (x, z) => { const dx = x - c.pos[0], dz = z - c.pos[2], d = Math.hypot(dx, dz) || 1; c.yaw = Math.atan2(dx, dz); const sp = Math.min(d, 1.6 * dt); c.pos[0] += dx / d * sp; c.pos[2] += dz / d * sp; c.pos[1] = w.height(c.pos[0], c.pos[2]); c.anim.play(C.walk, 0.2, 0.9); c.torchOn = false; return d; };
    if (!S || S.phase !== 'down' || S.parts <= 0 || c.leave) { c.leave = true; c.job = null; const Tk = S && S.truck && S.truck.p ? S.truck : null; const to = Tk ? [Tk.p[0] - Math.sin(Tk.yaw) * 4.5, Tk.p[2] - Math.cos(Tk.yaw) * 4.5] : [c.pos[0] + Math.sin(c.yaw) * 30, c.pos[2] + Math.cos(c.yaw) * 30];
      if (walk(to[0], to[1]) < 1.5 || !Tk) { c.goneT = (c.goneT || 0) + dt; if (Tk || c.goneT > 15) g.creatures.remove(c); } return; }
    if (!S._lay) this._satLay(S); let q = c.job != null ? S._lay[c.job] : null;
    if (!q || q.gone) { const taken = new Set((S.scav || []).filter((o) => o !== c && o.job != null).map((o) => o.job)); let b = -1, bd = 1e9; S._lay.forEach((p, i) => { if (p.gone || taken.has(i) || (S.dis && S.dis.i === i)) return; const d = Math.hypot(p.x - c.pos[0], p.z - c.pos[2]); if (d < bd) { bd = d; b = i; } }); c.job = b >= 0 ? b : null; c.workT = 0; q = b >= 0 ? S._lay[b] : null; if (!q) { c.anim.play(C.idle, 0.3); return; } }
    if (Math.hypot(q.x - c.pos[0], q.z - c.pos[2]) > 1.5) { walk(q.x, q.z); return; }
    c.yaw = Math.atan2(q.x - c.pos[0], q.z - c.pos[2]); c.anim.play(C.crouchIdle || C.idle, 0.3); c.torchOn = true; c.workT = (c.workT || 0) + dt; const P = g.player.pos;
    if (Math.abs(q.x - P[0]) < 120 && Math.abs(q.z - P[2]) < 120) { if (Math.random() < dt * 12) g.fx.burst([q.x + rnd(-0.3, 0.3), q.y + 0.5 * q.sc, q.z + rnd(-0.3, 0.3)], 3, [3, 2.2, 1], 3, 0.25, 0.02, 6); if ((c.hissT = (c.hissT || 0) - dt) <= 0) { c.hissT = 2.2; g.audio.play('torchHiss', { at: [q.x, q.y, q.z], vol: 0.7, max: 70 }); } }
    if (c.workT >= 20) { this._pieceGone(S, c.job, true); c.job = null; c.workT = 0; } }
  blastSat(p, R) { const S = this.s.sat; if (!S || !S._lay || S.phase !== 'down') return; for (const q of S._lay) { if (q.gone) continue; const dx = q.x - p[0], dz = q.z - p[2], d = Math.hypot(dx, dz); if (d > R + 3) continue; const k = Math.max(0, 1 - d / (R + 3)), m = Math.max(0.4, q.sc * q.bb.hx * q.bb.hz); const f = 14 * k / Math.sqrt(m);
      if (f < 1) continue; this._satCol(q, false); q.rest = false; q.v = [dx / (d || 1) * f, 3 + f * 0.8, dz / (d || 1) * f]; q.w = [rnd(-4, 4) * k, rnd(-6, 6) * k, rnd(-4, 4) * k]; q.y += 0.1; } }
  _satImpact() { const g = this.g, S = this.s.sat, p = S.at; this._satFresh = performance.now(); S._lay = null; S.phase = 'down'; S.fireT = 600; S.hitDay = this.clock(); S.smokeUntil = this.clock() + 1; S.p = p.slice();
    g.explode([p[0], p[1] + 1, p[2]], null, { r: 40, dmg: 3000, playerDmg: 0, kind: 'c4', cause: 'queda do satélite', vis: 'c4', wreck: 30 }); g.audio.play('meteoro_caindo', { at: p, vol: 1, max: 7000 }) || g.audio.play('carBoom', { at: p, vol: 1, max: 5000 }); g.audio.play('thunder', { at: p, vol: 1, max: 6000 }); setTimeout(() => g.audio.play('rumble', { at: p, vol: 1, max: 6000 }), 900); /* estrondo longo */
    S.wave = { t: 0 }; S.smokeUntil = this.clock() + 1.5; this.flash(Math.max(0.5, 1 - Math.hypot(p[0] - g.player.pos[0], p[2] - g.player.pos[2]) / 4000)); /* clarão e onda de choque */
    S.deb = []; for (let k = 0; k < 14; k++) { const a = Math.random() * 6.283, sp = 8 + Math.random() * 22; S.deb.push({ p: [p[0], p[1] + 2, p[2]], v: [Math.sin(a) * sp, 10 + Math.random() * 18, Math.cos(a) * sp], r: [Math.random() * 6, Math.random() * 6], w: [rnd(-4, 4), rnd(-4, 4)], s: 0.5 + Math.random() * 0.9, rest: false }); } /* pedaços do satélite voam com física */
    let n = 0; for (const t of g.world.trees || []) { if (t.felled) continue; const d = Math.hypot(t.x - p[0], t.z - p[2]); if (d > 85 || n > 90) continue; n++; try { g._fellTree(t, Math.atan2(t.x - p[0], t.z - p[2])); } catch (e) { /* árvore já caída */ } }
    const P = g.player, dP = Math.hypot(P.pos[0] - p[0], P.pos[2] - p[2]); if (!P.dead) { if (dP < 25) g.damage(9999, 'queda do satélite'); else if (dP < 170) { const k = 1 - (dP - 25) / 145; g.damage(15 + 70 * k, 'onda de choque'); g.knockback(Math.atan2(P.pos[0] - p[0], P.pos[2] - p[2]), 8 + 16 * k); if (k > 0.3 && g.faintPlayer) g.faintPlayer(3 + 6 * k, '💥 A onda de choque te derrubou'); } }
    g.cam.shake = Math.max(g.cam.shake, Math.max(0.25, 2 - dP / 700)); g.windGust = Math.max(g.windGust || 0, 5); g.gustAt = p.slice();
    // cratera (some depois de 5 dias): guarda a altura original de cada vértice
    { const w = g.world, C = 3, R = 16, depth = 4, seen = new Set(), list = [], orig = []; const nn = Math.ceil(R / C) + 1; for (let i = -nn; i <= nn; i++) for (let j = -nn; j <= nn; j++) { const v = w.digVertex(p[0] + i * C, p[2] + j * C); const key = v.gi + ',' + v.gj; if (seen.has(key)) continue; seen.add(key); const dd = Math.hypot(v.x - p[0], v.z - p[2]); if (dd > R) continue; const add = depth * (1 - Math.pow(dd / R, 2)); if (add < 0.08) continue; list.push([v.gi, v.gj, Math.min(6, v.d + add)]); orig.push([v.gi, v.gj, v.d]); }
      if (list.length) { w.setDigs(list); S.crater = { orig, list, until: this.clock() + CRATER_DAYS }; } /* list vai junto para os outros jogadores cavarem a mesma cratera */ S.at = [p[0], w.height(p[0], p[2]) + 0.3, p[2]]; }
    this._sc = g.physics.add({ type: 'box', x: S.at[0], z: S.at[2], y0: S.at[1] - 1, y1: S.at[1] + 2, hx: 1.2, hz: 1.6, rot: 0.4, platform: true });
    S.guards = []; S.scav = []; S.truck = { wait: 25 + Math.random() * 150 }; /* em até ~3 min chega o caminhão com os robôs armados e os sucateiros */
    g.ui.toast('☄️ O SATÉLITE CAIU! A fumaça mostra onde. Logo chega um caminhão com robôs armados e sucateiros para desmontar as peças…', 'danger'); }
  // ---------- E: container, satélite e carros do ferro-velho ----------
  _targets(p) { const g = this.g, out = [], D = this.s.drop, S = this.s.sat;
    if (D && D.phase === 'landed' && Math.abs(D.at[0] - p[0]) < 5 && Math.abs(D.at[2] - p[2]) < 5) out.push({ x: D.at[0], y: D.at[1] + 1.3, z: D.at[2], r: 4, prio: 1.4, label: () => D.cutting ? 'Cancelar o corte' : g.equip.hand === 'blowtorch' ? 'Cortar a trava do container com o maçarico (6 s)' : 'Container trancado — segure o maçarico na mão para cortar a trava', use: () => { if (D.cutting) { D.cutting = false; g.ui.readProgress(null); if (g.torch) g.torch.extJob = false; g.player.torchPose = false; g.player.torchAim = null; g.ui.toast('✋ Corte cancelado', 'info'); return; } if (g.equip.hand !== 'blowtorch') return g.ui.toast('🔥 Precisa do maçarico na mão para abrir o container', 'warn'); if (g.torch && g.torch.fuel <= 0) return g.ui.toast('Sem gás no maçarico', 'warn'); D.cutting = true; D.cut = D.cut && D.cut < 6 ? D.cut : 0; g.ui.toast('🔥 Cortando a trava — aperte E de novo para cancelar', 'info'); } });
    if (S && S.phase === 'down' && !S.taken && S.parts > 0 && S._lay && Math.abs(S.at[0] - p[0]) < 25 && Math.abs(S.at[2] - p[2]) < 25) { const k = this._satNear(p, 3.2); if (k >= 0) { const q = S._lay[k];
      out.push({ x: q.x, y: q.y + 0.6, z: q.z, r: 3, prio: 1.3, label: () => S.dis && S.dis.i === k ? 'Desmontando…' : (S.guards && S.guards.length) ? `Peça do satélite (${S.parts} restantes) — destrua os robôs armados primeiro` : g.equip.hand === 'blowtorch' ? `Desmontar esta peça com o maçarico (${S.parts} restantes)` : `Peça do satélite — segure o maçarico para desmontar`,
        use: () => { if (S.guards && S.guards.length) return g.ui.toast('🤖 Destrua os robôs armados primeiro', 'warn'); if (g.equip.hand !== 'blowtorch') return g.ui.toast('🔥 Precisa do maçarico na mão', 'warn'); if (g.torch && g.torch.fuel <= 0) return g.ui.toast('Sem gás no maçarico', 'warn'); S.dis = { t: 0, i: k }; } }); } }
    for (const Y of this.yards || []) { if (Math.abs(Y.x - p[0]) > 70 || Math.abs(Y.z - p[2]) > 70) continue; for (const c of Y.cars) { if (Math.abs(c.x - p[0]) > 4 || Math.abs(c.z - p[2]) > 4 || Math.abs(c.y + c.h * 0.5 - p[1] - 1) > 2.2) continue;
        out.push({ x: c.x, y: c.y + c.h * 0.6, z: c.z, r: 3, prio: 0.9, label: () => this.clock() - (c.looted || 0) < 2 && c.looted ? 'Carro velho (já revistado — volte em uns dias)' : 'Revistar carro velho', use: () => this._lootCar(c) }); } }
    return out; }
  _lootCar(c) { const g = this.g; if (c.looted && this.clock() - c.looted < 2) return g.ui.toast('Nada de útil aqui por enquanto', 'info'); c.looted = this.clock(); g.player.doAction && g.player.doAction('pickup', null); g.audio.play('metalHit', { at: [c.x, c.y, c.z], vol: 0.6 }); const got = lootOf(CAR_LOOT, 2 + Math.floor(Math.random() * 2)); for (const [id, n] of got) g.give(id, n); }
  smokeSources() { const out = [], D = this.s.drop, S = this.s.sat; if (D && (D.phase === 'landed' || D.phase === 'open') && D.smokeT > 0) out.push({ x: D.at[0], y: D.at[1] + 2.6, z: D.at[2], cov: false, seed: 0.3, col: [1.35, 1.15, 0.25, 1], big: 0.8 });
    if (S && S.phase === 'down' && this.clock() < (S.smokeUntil || 0)) { out.push({ x: S.at[0], y: S.at[1], z: S.at[2], cov: false, seed: 0.1, col: [0.45, 0.42, 0.4, 1], big: 3 }); out.push({ x: S.at[0] + 5, y: S.at[1], z: S.at[2] - 4, cov: false, seed: 0.6, col: [0.5, 0.47, 0.45, 1], big: 2.5 }); } return out; }
  // ---------- laço ----------
  update(dt) { const g = this.g; if (g.state !== 'playing' && g.state !== 'paused') return; if (!this.yards) this._buildYards(); this._satPieces(dt); if (g.netClient) { this._clientTick(dt); return; }
    const s = this.s, cl = this.clock(), h = g.env.hours; if (s.nextDrop == null) s.nextDrop = cl + rnd(0.1, 1.5);
    if (!s.drop && cl >= s.nextDrop && h > 6 && h < 19) { this._startDrop(); s.nextDrop = cl + rnd(0.15, 2.2); } /* o avião do drop passa em horários aleatórios (de algumas horas a 2 dias) */
    if (!s.sat && g.env.day % SAT_EVERY === 0 && h >= 9 && s.lastSat !== g.env.day) this._startSat();
    this._dropTick(dt); this._satTick(dt); this._yardGuards(dt); this._hudTick(); }
  // amigo no multiplayer: o drop e o satélite vêm do dono; aqui roda o som do avião, as paredes do container,
  // o corte da trava e a desmontagem das peças (no fim, avisa o dono, que abre/desconta para todos)
  _clientTick(dt) { const g = this.g, D = this.s.drop, S = this.s.sat, P = g.player, Pl = P, T = g.torch, act = (o) => g.net && g.net.mirror.act(o);
    if (D) { if (D.plane) { const pl = D.plane; pl.p[0] += pl.dir[0] * 75 * dt; pl.p[2] += pl.dir[1] * 75 * dt; /* segue andando entre as atualizações do dono */ if (!pl.voice || pl.voice.done) pl.voice = g.audio.voice && g.audio.samples && (g.audio.samples.aviao ? g.audio.voice('aviao', { at: pl.p, loop: true, max: 2600, vol: 1 }) : null); if (pl.voice) { pl.voice.at = pl.p; pl.voice.update(); } }
      if ((D.phase === 'landed' || D.phase === 'open') && !(this._dcs && this._dcs.length)) this._dropCol(true);
      if (D.phase === 'landed' && D.timer !== undefined && D.timer < 30) { D.sirT = (D.sirT || 0) - dt; if (D.sirT <= 0) { D.sirT = 1.1; g.audio.play('alarm', { at: D.at, vol: 1, max: 600 }); } }
      if (D.cutting) { const pd = Math.hypot(D.at[0] - P.pos[0], D.at[2] - P.pos[2]); const stop = () => { D.cutting = false; g.ui.readProgress(null); if (T) T.extJob = false; Pl.torchPose = false; Pl.torchAim = null; };
        if (pd > 5 || g.equip.hand !== 'blowtorch' || Pl.dead || D.phase !== 'landed') stop(); else { if (T) T.extJob = true; Pl.vel[0] = Pl.vel[2] = 0; const ry = D.c ? D.c.rot : 0, cc = Math.cos(ry), ss = Math.sin(ry); const lit = !T || T.lit() || !(g.audio.samples && g.audio.samples.macarico_loop);
          const aim = [D.at[0] + 0.05 * cc + 3.06 * ss, D.at[1] + 1.2 + (lit ? Math.sin((D.cut || 0) * 2.4) * 0.3 : 0), D.at[2] - 0.05 * ss + 3.06 * cc]; Pl.torchPose = true; Pl.torchAim = aim; Pl.yaw = Math.atan2(aim[0] - Pl.pos[0], aim[2] - Pl.pos[2]);
          if (lit) { D.cut = (D.cut || 0) + dt; if (T) { T.fuel = Math.max(0, T.fuel - 0.4 * dt); T._flame(dt, aim, true); } g.ui.readProgress(Math.min(1, D.cut / 6), 'Cortando a trava (E cancela)'); }
          if (D.cut >= 6) { stop(); act({ a: 'dropOpen' }); g.audio.play('door', { at: D.at, vol: 1 }); g.ui.toast('🔓 Trava cortada: o container abriu', 'ok'); } } } }
    this._disTick(dt, true);
    // cratera, colisão do satélite e do caminhão também nos outros jogadores (antes só existiam no dono do mundo)
    { const w = g.world; const ck = S && S.crater && S.crater.list ? S.at[0].toFixed(1) + ',' + S.at[2].toFixed(1) : null; if (ck !== this._crK) { if (this._crOrig) { try { w.setDigs(this._crOrig); } catch (e) { /* */ } this._crOrig = null; } if (ck) { try { w.setDigs(S.crater.list); this._crOrig = S.crater.orig; } catch (e) { /* */ } } this._crK = ck; }
      if (S && S.phase === 'down' && !S.wreckGone) { if (!this._sc) this._sc = g.physics.add({ type: 'box', x: S.at[0], z: S.at[2], y0: S.at[1] - 1, y1: S.at[1] + 2, hx: 1.2, hz: 1.6, rot: 0.4, platform: true }); } else if (this._sc) { g.physics.remove(this._sc); this._sc = null; }
      const Tk = S && S.truck; if (Tk && Tk.phase === 'park' && Tk.p) { if (!this._tcol) this._tcol = g.physics.add({ type: 'box', x: Tk.p[0] - Math.sin(Tk.yaw) * 0.6, z: Tk.p[2] - Math.cos(Tk.yaw) * 0.6, y0: Tk.p[1], y1: Tk.p[1] + 3.1, hx: 1.3, hz: 3.8, rot: Tk.yaw }); } else if (this._tcol) { g.physics.remove(this._tcol); this._tcol = null; } }
    if (S && S.phase === 'down' && S.fireT > 0 && Math.hypot(S.at[0] - P.pos[0], S.at[2] - P.pos[2]) < 220 && Math.random() < dt * 6) g.fx.fire([S.at[0] + rnd(-6, 6), S.at[1] - 1, S.at[2] + rnd(-6, 6)], 1);
    this._hudTick(); }
  _satHud() { const S = this.s.sat; let html = ''; if (S && (S.phase === 'sky' || S.phase === 'fall') && !this.g.ui.open) {
      if (S.phase === 'fall') html = '☄️ <b>O OBJETO ESTÁ CAINDO!</b>'; else { const left = Math.max(0, SAT_DAYS - this.satAge(S)) * 1440; const d = Math.floor(left / 1440), h = Math.floor((left % 1440) / 60), m = Math.floor(left % 60);
        html = `🛰️ <b>Objeto estranho no céu</b><br>Cai em <b>${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m</b>${S.speed > 1 ? ` <span style="color:#ffcf6a">(x${S.speed})</span>` : ''}`; }
      const q = this.satGuess(S); html += `<br><span style="opacity:.85">Local aproximado: ${fmtGeo(q.x, q.z, 3)} (±${q.r} m)</span>`; }
    let el = this._satEl; if (!html) { if (el) el.style.display = 'none'; return; } if (!el) { el = this._satEl = document.createElement('div'); el.style.cssText = 'position:fixed;left:14px;top:54px;background:rgba(10,14,24,.82);border:1px solid #6a8cc8;color:#dfe8ff;padding:8px 12px;border-radius:8px;font:500 13px/1.45 system-ui;z-index:30;pointer-events:none;text-align:left'; document.body.appendChild(el); }
    if (el._h !== html) { el._h = html; el.innerHTML = html; } el.style.display = ''; }
  _hudTick() { this._satHud(); const g = this.g, D = this.s.drop, P = g.player; let html = ''; if (D && (D.phase === 'open' || D.phase === 'landed') && D.timer !== undefined && Math.hypot(D.at[0] - P.pos[0], D.at[2] - P.pos[2]) < 90) { const t = Math.max(0, D.timer); html = `💣 AUTODESTRUIÇÃO DO CONTAINER <b>${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}</b>${t < 30 ? ' — CORRA!' : ''}`; }
    let el = this._hud; if (!html) { if (el) el.style.display = 'none'; return; } if (!el) { el = this._hud = document.createElement('div'); el.style.cssText = 'position:fixed;left:50%;top:14%;transform:translateX(-50%);background:rgba(40,8,6,.85);border:2px solid #e04030;color:#ffd8c8;padding:8px 16px;border-radius:8px;font:600 16px system-ui;z-index:30;pointer-events:none'; document.body.appendChild(el); }
    if (el._h !== html) { el._h = html; el.innerHTML = html; } el.style.display = ''; }
  render(items, eye) { const g = this.g, D = this.s.drop, S = this.s.sat;
    if (D) { if (D.plane) { const pl = D.plane; if (Math.hypot(pl.p[0] - eye[0], pl.p[2] - eye[2]) < 4000) items.push({ mesh: this.M.plane, model: mat4.compose(pl.p, Math.atan2(pl.dir[0], pl.dir[1])), sphere: [pl.p[0], pl.p[1], pl.p[2], 25], fogMul: 0.35 }); }
      if (D.c && D.phase !== 'gone') { const c = D.c, pp = D.phase === 'fall' ? c.p : D.at; items.push({ mesh: this.M.box, model: mat4.compose(pp, c.rot), sphere: [pp[0], pp[1] + 1.3, pp[2], 4] }); { const base = mat4.compose(pp, c.rot); const tgt = D.phase === 'open' ? 1.9 : 0; D._da = (D._da || 0) + (tgt - (D._da || 0)) * 0.06; const a2 = D._da;
          items.push({ mesh: this.M.cdoor, model: mat4.mul(mat4.create(), base, mat4.compose([-1.12, 0.1, 3.0], -a2)), sphere: [pp[0], pp[1] + 1.3, pp[2], 4] }); items.push({ mesh: this.M.cdoor, model: mat4.mul(mat4.create(), base, mat4.compose([1.12, 0.1, 3.0], Math.PI + a2)), sphere: [pp[0], pp[1] + 1.3, pp[2], 4] });
          if (D.phase !== 'fall' && D.timer !== undefined && Math.hypot(pp[0] - eye[0], pp[2] - eye[2]) < 120) { const t = Math.max(0, Math.ceil(D.timer)), dg = [Math.floor(t / 600) % 10, Math.floor(t / 60) % 10, Math.floor((t % 60) / 10), t % 10]; const blink = t < 30 && Math.floor(performance.now() / 300) % 2;
            const SEG = { a: [0, 0.08, 0.09, 0.02], b: [0.045, 0.04, 0.02, 0.07], c: [0.045, -0.04, 0.02, 0.07], d: [0, -0.08, 0.09, 0.02], e: [-0.045, -0.04, 0.02, 0.07], f: [-0.045, 0.04, 0.02, 0.07], g: [0, 0, 0.09, 0.02] };
            const put = (x, y, w, h) => items.push({ mesh: this.M.seg, model: mat4.mul(mat4.create(), base, mat4.compose([x, 2.45 + y, 3.064], 0, [w, h, 0.01])), emissive: blink ? 1 : 3.5, shadow: false, sphere: [pp[0], pp[1] + 2.4, pp[2], 3] });
            [-0.3, -0.13, 0.13, 0.3].forEach((x, k) => { for (const ch of SEG7[dg[k]]) { const q = SEG[ch]; put(x + q[0], q[1], q[2], q[3]); } }); put(0, 0.035, 0.02, 0.02); put(0, -0.035, 0.02, 0.02); } } if (D.phase === 'fall' && c.chute) items.push({ mesh: this.M.chute, model: mat4.compose(pp, c.rot), sphere: [pp[0], pp[1] + 8, pp[2], 8] }); } }
    if (S) { if (S.phase === 'sky') { const k = Math.min(1, this.satAge(S) / SAT_DAYS); const sp = this._satSkyPos(S, eye, k); const sz = 16 + 62 * k * k; const fire = k > 0.66; items.push({ mesh: fire ? this.M.fire : this.M.sun, model: mat4.compose(sp, 0, sz), emissive: 4, fogMul: 0, shadow: false, sphere: [sp[0], sp[1], sp[2], sz] });
        if (fire) for (let i = 1; i <= 6; i++) { const q = [sp[0] + S.sky[0] * sz * i * 1.4, sp[1] + sz * 0.6 * i, sp[2] + S.sky[2] * sz * i * 1.4]; items.push({ mesh: this.M.smoke, model: mat4.compose(q, i, sz * (0.6 + i * 0.25)), alpha: 0.5 - i * 0.06, fogMul: 0, shadow: false, sphere: [q[0], q[1], q[2], sz * 3] }); } }
      // bola de fogo cruzando o céu com rastro de fumaça (o que está além do alcance da câmera é trazido para perto em escala, então dá para ver de qualquer lugar do mapa)
      if ((S.phase === 'fall' && S.p) || (S.trail && S.trail.length)) { const near = (p, sc) => { const d = Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]), M = 1500; if (d <= M) return [p, sc]; const k = M / d; return [[eye[0] + (p[0] - eye[0]) * k, eye[1] + (p[1] - eye[1]) * k, eye[2] + (p[2] - eye[2]) * k], sc * k]; };
        const now = performance.now(); if (S.phase === 'fall' && S.p) { const T = this._trail || (this._trail = []); if (!T.length || Math.hypot(T[T.length - 1].p[0] - S.p[0], T[T.length - 1].p[1] - S.p[1], T[T.length - 1].p[2] - S.p[2]) > 25) T.push({ p: S.p.slice(), t: now }); }
        const T = this._trail || []; while (T.length && now - T[0].t > 70000) T.shift(); /* o rastro fica no céu ~1 min */
        for (let i = 0; i < T.length; i++) { const age = (now - T[i].t) / 70000; const [q, sc] = near(T[i].p, 10 + age * 40); items.push({ mesh: this.M.smoke, model: mat4.compose(q, i, sc), alpha: Math.max(0.03, 0.55 * (1 - age)), tint: age < 0.05 ? [1, 0.6, 0.3, 1] : [0.55, 0.52, 0.5, 1], fogMul: 0.05, shadow: false, sphere: [q[0], q[1], q[2], sc * 3] }); }
        if (S.phase === 'fall' && S.p) { const [p, sc] = near(S.p, 1); items.push({ mesh: this.M.fire, model: mat4.compose(p, now * 0.003, 16 * sc), emissive: 8, fogMul: 0.02, shadow: false, sphere: [p[0], p[1], p[2], 20 * sc] }); items.push({ mesh: this.M.fire, model: mat4.compose(p, -now * 0.002, 26 * sc), emissive: 4, alpha: 0.45, fogMul: 0.02, shadow: false, sphere: [p[0], p[1], p[2], 30 * sc] }); items.push({ mesh: this.M.sat, model: mat4.compose(p, S.fall, 2 * sc), tint: [0.3, 0.2, 0.15, 1], sphere: [p[0], p[1], p[2], 8 * sc] }); } }
      if (S.phase === 'down') { const p0 = S.p || S.at; if (S.wave) { const t = S.wave.t, R = 20 + t * 110, al = Math.max(0, 0.55 - t * 0.14); if (al > 0) for (let i = 0; i < 36; i++) { const a = i / 36 * 6.283; const q = [p0[0] + Math.sin(a) * R, g.world.height(p0[0] + Math.sin(a) * R, p0[2] + Math.cos(a) * R) + 2 + t * 1.5, p0[2] + Math.cos(a) * R]; items.push({ mesh: this.M.smoke, model: mat4.compose(q, a, 8 + t * 5), alpha: al, tint: [0.75, 0.68, 0.58, 1], fogMul: 0.3, shadow: false, sphere: [q[0], q[1], q[2], 20] }); } } /* onda de choque: anel de poeira se abrindo */
        /* sem as bolas pretas: a fumaça que sai do satélite são só as partículas (smokeSources) */
        for (const d of S.deb || []) items.push({ mesh: this.M.sat, model: mat4.compose(d.p, d.r[0], d.s * 0.35, d.r[1], 0), tint: [0.35, 0.3, 0.25, 1], sphere: [d.p[0], d.p[1], d.p[2], 2] }); }
      if (S.truck && S.truck.p) { const T = S.truck; items.push({ mesh: this.M.truck, model: mat4.compose([T.p[0], T.p[1], T.p[2]], T.yaw), sphere: [T.p[0], T.p[1] + 1.5, T.p[2], 5] }); }
      if (S.phase === 'down' && !S.wreckGone) { const k = S.parts / PARTS, tn = [0.5 + 0.35 * k, 0.49 + 0.35 * k, 0.47 + 0.33 * k, 1]; const base = (S.at[0] * 0.37 + S.at[2] * 0.13) % 6.283; /* pedaços espalhados (~17 m) */
        if (!S._lay) this._satLay(S);
        for (const q of S._lay) if (!q.gone) items.push({ mesh: this.M.satP[q.pi], model: mat4.compose([q.x, q.y, q.z], q.rot, q.sc, q.rx, q.rz), tint: tn, sphere: [q.x, q.y + 1, q.z, 4] }); } }
    for (const Y of this.yards || []) { if (Math.hypot(Y.x - eye[0], Y.z - eye[2]) > 700) continue; const F = Y.factory; items.push({ mesh: this.M.factory, model: mat4.compose([F.x, F.y, F.z], F.rot), sphere: [F.x, F.y + 6, F.z, 26] });
      for (const c of Y.cars) { const m = this.M.cars[c.t + (c.ci || 0)]; if (!m) continue; items.push({ mesh: m, model: mat4.compose([c.x, c.y, c.z], c.rot, 1, 0, c.tilt), tint: [0.72, 0.58, 0.48, 1], sphere: [c.x, c.y + 0.8, c.z, 3] }); } } }
}
