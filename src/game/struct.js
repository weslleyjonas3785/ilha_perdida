// Construção por projeto (estilo base de sobrevivência):
// • "Projeto" na mão + segurar o botão direito → roda com as peças (fundação, fundação triangular, parede, meia parede,
//   parede com porta, escada, escada vertical, telhado, rampa, telhado com alçapão, telhado triangular). Escolhe soltando
//   o botão em cima da peça; a prévia encaixa sozinha (bordas das fundações/telhados, topo das paredes) e o botão esquerdo
//   constrói — o personagem abre o projeto nas mãos e a peça vai subindo.
// • "Martelo de madeira" na mão: botão esquerdo olhando para a peça → repara (gasta material do nível dela);
//   segurar o direito → roda "Upar / Mudar posição / Demolir". Demolir devolve metade do material do nível atual.
//   Níveis: Projeto (galhos) → Madeira → Pedra → Metal.
// • Só se constrói dentro da área de uma Bandeira de território do próprio dono (raio 32 m). Peças sem apoio caem.
import { MeshBuilder, M, hex, shade } from '../engine/mesh.js';
import { mat4, quat } from '../engine/math.js';
import { PIECES, ITEMS } from './items.js';
import { WOOD_GLB } from './wood_glb.js';
import { stoneRect, stoneFlat } from './glbprops.js';
// peças de madeira do pacote low poly (nível Madeira): parede, meia parede, parede com porta e piso de tábuas
function woodPiece(mb, key, c, fx, fy, fz) { const dk = shade(c, 0.72); for (const r of WOOD_GLB[key].tris) { const col = r[0] ? dk : c; mb.setColor(col, 0.85); const v = [0, 1, 2].map((k) => [fx(r[1 + k * 3]), fy(r[2 + k * 3]), fz(r[3 + k * 3])]); mb.flatTri(v[0], v[1], v[2], col); } }
const pw = (x, a, b) => { const s = Math.sign(x), ax = Math.abs(x); return s * (ax <= a[0] ? ax * b[0] / a[0] : b[0] + (ax - a[0]) * (b[1] - b[0]) / (a[1] - a[0])); };
const wy = (y, a, b) => (y <= a[0] ? y * b[0] / a[0] : b[0] + (y - a[0]) * (b[1] - b[0]) / (a[1] - a[0]));

export const flagR = (f) => (f && f.data && f.data.lv >= 2 ? 65 : 43); /* nível 2 do Territoritek: área maior */
export const isMember = (f, id) => { const d = (f && f.data) || {}; return d.owner === id || (d.team || []).includes(id); }; /* dono ou alguém da equipe */
export const CELL = 3, WALL_H = 3, FLAG_R = 43, FLAG_GAP = 200, FLAG_SITE_GAP = 150; /* área do Territoritek 43 m; outro território só a 200 m; no mínimo 150 m de cidade ou base militar */
const TRI_IN = Math.sqrt(3) / 2, TRI_CR = Math.sqrt(3);
export const TIERS = [
  { id: 0, name: 'Projeto (galhos)', short: 'Galhos', cost: { wood: 2 }, hp: 60, col: 0xc8a466 },
  { id: 1, name: 'Madeira', short: 'Madeira', cost: { wood: 6 }, hp: 260, col: 0x8a5a32 },
  { id: 2, name: 'Pedra', short: 'Pedra', cost: { stone: 8 }, hp: 520, col: 0x8e8b84 }, // o dobro da madeira
  { id: 3, name: 'Metal', short: 'Metal', cost: { scrap: 5 }, hp: 1100, col: 0x6c737a },
  { id: 4, name: 'Titânio', short: 'Titânio', cost: { ingot_titanium: 2 }, hp: 4000, col: 0xaeb6c0 }, // só com o titânio do satélite: muito mais resistente
];
// peças do projeto (ordem da roda)
export const STYPES = {
  s_found: { name: 'Fundação', icon: '⬛', kind: 'floor', shape: 'sq', mul: 1 },
  s_tfound: { name: 'Fundação triangular', icon: '🔺', kind: 'floor', shape: 'tri', mul: 0.5 },
  s_fhatch: { name: 'Fundação com alçapão', icon: '🔳', kind: 'floor', shape: 'sq', mul: 1, hatch: true, extra: { fiber: 1 } },
  s_wall: { name: 'Parede', icon: '🧱', kind: 'wall', h: 3, mul: 1 },
  s_halfwall: { name: 'Meia parede', icon: '▬', kind: 'wall', h: 1.5, mul: 0.5 },
  s_doorway: { name: 'Parede com porta', icon: '🚪', kind: 'wall', h: 3, mul: 1, door: true, extra: { fiber: 2 } },
  s_window: { name: 'Parede com janela', icon: '🪟', kind: 'wall', h: 3, mul: 1 },
  s_stairs: { name: 'Escada', icon: '🪜', kind: 'cell', mul: 1.5 },
  s_ladder: { name: 'Escada vertical', icon: '🪜', kind: 'ladder', fixed: { wood: 3, fiber: 1 } },
  s_roof: { name: 'Telhado', icon: '⬜', kind: 'ceil', shape: 'sq', mul: 1 },
  s_ramp: { name: 'Telhado inclinado (rampa)', icon: '◢', kind: 'cell', mul: 1 },
  s_hatch: { name: 'Telhado com alçapão', icon: '🔳', kind: 'ceil', shape: 'sq', mul: 1, hatch: true, extra: { fiber: 1 } },
  s_troof: { name: 'Telhado triangular', icon: '🔻', kind: 'ceil', shape: 'tri', mul: 0.5 },
  s_bars: { name: 'Grade de ferro', icon: '▦', kind: 'wall', h: 3, mul: 1, fixed: { iron: 6 }, metal: true },
  s_gate: { name: 'Portão de ferro', icon: '🚧', kind: 'wall', h: 3, mul: 1, fixed: { iron: 10 }, metal: true },
};
export const isStruct = (t) => !!STYPES[t];
// menu do projeto (botão direito): primeiro a categoria, depois as peças dela
export const BP_CATS = [
  ['fund', 'Fundações', '⬛', ['s_found', 's_tfound', 's_fhatch']],
  ['wall', 'Paredes', '🧱', ['s_wall', 's_halfwall', 's_doorway', 's_window', 's_bars', 's_gate', 'm:kit_s_door', 'm:kit_s_window', 'm:lock_wood']],
  ['roof', 'Telhados', '⬜', ['s_roof', 's_ramp', 's_troof', 's_hatch']],
  ['muro', 'Muros', '🪵', ['p:wall', 'p:wallgate']],
  ['misc', 'Escadas', '🪜', ['s_stairs', 's_ladder']],
];
// também no projeto: muro de madeira e armadilhas (colocados direto com os materiais, sem kit)
/* também no projeto (construção de mão): porta e janela de madeira (já saem encaixando no vão) e tranca simples */
export const BP_MAKE = { kit_s_door: { name: 'Porta de madeira', icon: '🚪', cost: { wood: 8, fiber: 4 }, install: 'door' }, kit_s_window: { name: 'Janela de madeira', icon: '🪟', cost: { wood: 6, fiber: 3 }, install: 'window' }, lock_wood: { name: 'Tranca simples', icon: '🔒', cost: { wood: 3, stick: 2, fiber: 2 } } };
export const BP_EXTRA = { wall: { name: 'Muro de madeira', cost: { wood: 4 } }, wallgate: { name: 'Portão de muro', cost: { wood: 6, fiber: 2 } } }; /* armadilhas saíram do projeto; o muro é o único que não precisa de fundação */
// toda peça do projeto precisa de uma entrada em PIECES (nome/ícone na tela de construção e no uso); faltava a parede com janela, a grade e o portão — o jogo travava ao escolher a parede com janela
for (const [k, d] of Object.entries(STYPES)) if (!PIECES[k]) PIECES[k] = { hidden: true, name: d.name, icon: d.icon, cost: d.fixed ? { ...d.fixed } : { wood: 2 }, desc: '', shape: { type: 'box', hx: 1.5, hz: 0.15, h: d.h || 3 } };
// dano de explosão nas peças por nível [galhos, madeira, pedra, metal]
const C4N = [1, 2, 4, 5, 12]; /* titânio: 12 C4 */ /* quantos C4 cada material aguenta: galhos 1, madeira 2, pedra 4, ferro 5 */
const BLAST = { c4: [Infinity, Infinity, 360, 370], rocket: [240, 200, 130, 80], grenade: [70, 40, 16, 7] }; /* granada quase não derruba muro: madeira ~7, pedra ~30 granadas */
// combinações que podem se encostar (o encaixe já impede duas peças no mesmo lugar)
const compat = (a, b) => { const A = STYPES[a].kind, B = STYPES[b].kind; if (A === 'ladder' || B === 'ladder') return true; const pa = A === 'floor' || A === 'ceil', pb = B === 'floor' || B === 'ceil'; if (pa && pb) return true; if (A === 'wall' || B === 'wall') return true; if ((A === 'cell' && pb) || (B === 'cell' && pa)) return true; return false; };
const plat = (t) => STYPES[t] && (STYPES[t].kind === 'floor' || STYPES[t].kind === 'ceil');
/* fundação já sai de madeira (fechada), paga com madeira; as outras peças começam no projeto de galhos */
export const placeTier = (type) => (type === 's_found' || type === 's_tfound' || type === 's_fhatch' ? 1 : 0);
export function costOf(type, tier) {
  const d = STYPES[type]; if (d.fixed) return { ...d.fixed }; const out = {};
  for (const [k, n] of Object.entries(TIERS[tier].cost)) out[k] = Math.max(1, Math.ceil(n * d.mul));
  if (tier === 0 && d.extra) for (const [k, n] of Object.entries(d.extra)) out[k] = (out[k] || 0) + n;
  return out;
}
export const maxHp = (type, tier) => STYPES[type].metal ? TIERS[3].hp : Math.round(TIERS[STYPES[type].fixed ? 1 : tier].hp * (STYPES[type].mul && STYPES[type].mul < 1 ? 0.75 : 1));

// bordas de uma peça de piso (quadrada: 4, triangular: 3): ponto médio, normal para fora, ângulo
const A_SQ = [0, Math.PI / 2, Math.PI, -Math.PI / 2], A_TRI = [Math.PI, Math.PI / 3, -Math.PI / 3];
export function edges(p) {
  const tri = STYPES[p.type].shape === 'tri'; const r = tri ? TRI_IN : 1.5;
  return (tri ? A_TRI : A_SQ).map((a) => { const g = p.rot + a, nx = Math.sin(g), nz = Math.cos(g); return { mx: p.x + nx * r, mz: p.z + nz * r, nx, nz, ang: g }; });
}
const inr = (shape) => (shape === 'tri' ? TRI_IN : 1.5);
const L = (x, z, rot) => (lx, lz) => [x + lx * Math.cos(rot) + lz * Math.sin(rot), z - lx * Math.sin(rot) + lz * Math.cos(rot)];

// ---------- colisores ----------
// partes que sobram de um painel 3×3 m com buracos (cortes de maçarico): colunas entre as bordas dos buracos, cada uma com as faixas de altura livres
export function panelRects(holes) { const us = [-1.5, 1.5]; for (const h of holes || []) us.push(h[0], h[2]); us.sort((a, b) => a - b); const out = [];
  for (let i = 0; i < us.length - 1; i++) { const a = us[i], b = us[i + 1]; if (b - a < 0.02) continue; const m = (a + b) / 2; const cut = (holes || []).filter((h) => m > h[0] && m < h[2]).map((h) => [h[1], h[3]]).sort((p, q) => p[0] - q[0]); let v = 0;
    for (const [v0, v1] of cut) { if (v0 > v + 0.02) out.push([a, v, b, v0]); v = Math.max(v, v1); } if (v < 2.98) out.push([a, v, b, 3]); } return out; }
// fundação: pernas de madeira em cada canto, cada uma até o chão (ou até a fundação de baixo, quando empilhada na água)
export const LEG_MAX = 3.4, STACK_H = 2.0;
export const legPts = (type) => (type === 's_tfound' ? TRI_PTS.map(([a, b]) => [a * 0.8, b * 0.8]) : SQ_PTS.map(([a, b]) => [a * 0.87, b * 0.87]));
function legShapes(type, data, box) { const L0 = data && data.legs; if (!L0) return []; return legPts(type).map(([lx, lz], i) => { const len = Math.max(0, L0[i] || 0); return box(lx, lz, 0.13, 0.13, -0.32 - len, -0.32, { noClimb: true, leg: true }); }).filter((b) => b.y1 - b.y0 > 0.05); }
export function structShapes(type, x, y, z, rot, data) {
  const W = L(x, z, rot); const box = (lx, lz, hx, hz, y0, y1, extra = {}) => { const [px, pz] = W(lx, lz); return { type: 'box', x: px, z: pz, hx, hz, rot, y0: y + y0, y1: y + y1, ...extra }; };
  const triSlices = (y0, y1) => { const out = [], N = 5, z0 = -TRI_IN, z1 = TRI_CR; for (let k = 0; k < N; k++) { const a = z0 + (z1 - z0) * k / N, b = z0 + (z1 - z0) * (k + 1) / N, m = (a + b) / 2; const hw = 1.5 * (TRI_CR - m) / (TRI_CR + TRI_IN); out.push(box(0, m, Math.max(0.08, hw), (b - a) / 2, y0, y1, { platform: true })); } return out; };
  switch (type) {
    case 's_found': return [box(0, 0, 1.5, 1.5, -0.45, 0, { platform: true }), ...legShapes(type, data, box)];
    case 's_tfound': return [...triSlices(-0.45, 0), ...legShapes(type, data, box)];
    case 's_wall': return [box(0, 0, 1.5, 0.15, 0, 3, { noClimb: true })];
    case 's_halfwall': return [box(0, 0, 1.5, 0.15, 0, 1.5)];
    case 's_window': return [box(-1.05, 0, 0.45, 0.15, 0, 3, { noClimb: true }), box(1.05, 0, 0.45, 0.15, 0, 3, { noClimb: true }), box(0, 0, 0.6, 0.15, 0, 1.0), box(0, 0, 0.6, 0.15, 2.1, 3), box(0, 0, 0.6, 0.05, 1.0, 2.1, { leaf: true, noClimb: true })]; /* folha da janela (só bloqueia com a janela colocada e fechada) */
    case 's_bars': case 's_gate': return panelRects(data && data.holes).map(([u0, v0, u1, v1]) => box((u0 + u1) / 2, 0, (u1 - u0) / 2, 0.08, v0, v1, { noClimb: true, metalPanel: true }));
    case 's_doorway': return [box(-1.05, 0, 0.45, 0.15, 0, 3, { noClimb: true }), box(1.05, 0, 0.45, 0.15, 0, 3, { noClimb: true }), box(0, 0, 0.6, 0.15, 2.2, 3), box(0, 0, 0.6, 0.06, 0, 2.2, { leaf: true, noClimb: true })];
    case 's_roof': return [box(0, 0, 1.5, 1.5, -0.25, 0, { platform: true })];
    case 's_fhatch': return [box(0, 1.05, 1.5, 0.45, -0.45, 0, { platform: true }), box(0, -1.05, 1.5, 0.45, -0.45, 0, { platform: true }), box(1.05, 0, 0.45, 0.6, -0.45, 0, { platform: true }), box(-1.05, 0, 0.45, 0.6, -0.45, 0, { platform: true }), box(0, 0, 0.6, 0.6, -0.2, 0, { leaf: true, platform: true }), ...legShapes(type, data, box)]; // fundação com alçapão: vão 1,2 m no meio
    case 's_hatch': return [box(0, 1.05, 1.5, 0.45, -0.25, 0, { platform: true }), box(0, -1.05, 1.5, 0.45, -0.25, 0, { platform: true }), box(1.05, 0, 0.45, 0.6, -0.25, 0, { platform: true }), box(-1.05, 0, 0.45, 0.6, -0.25, 0, { platform: true }), box(0, 0, 0.6, 0.6, -0.2, 0, { leaf: true, platform: true })];
    case 's_troof': return triSlices(-0.25, 0);
    case 's_stairs': { const out = []; for (let k = 0; k < 12; k++) out.push(box(0, -1.5 + 0.125 + k * 0.25, 0.7, 0.125, 0, (k + 1) * 0.25)); return out; }
    case 's_ramp': { const out = []; for (let k = 0; k < 20; k++) out.push(box(0, -1.5 + 0.075 + k * 0.15, 1.5, 0.075, 0, (k + 1) * 0.15)); return out; }
    case 's_ladder': return [];
    case 'flag': return [{ type: 'cyl', x, z, r: 0.22, y0: y - 0.1, y1: y + 2.0 }];
  }
  return [];
}

// ---------- malhas por nível ----------
// folha de janela (metade): moldura de madeira, vidro e travessa; x de -0,3 a 0,3, altura 1,0–2,1
// perna da fundação: tronco roliço com casca (escala [diâmetro, comprimento, diâmetro], centro no meio)
function logLegMesh() { const mb = new MeshBuilder(); const b = [0.72, 0.62, 0.55], l = [0.95, 0.85, 0.72]; mb.setColor(b, 0.95); mb.cylinder(M(0, -0.5, 0), 0.5, 0.46, 1, 8, b, true); mb.setColor(l, 0.9); mb.cylinder(M(0, 0.495, 0), 0.4, 0.4, 0.01, 8, l, true); mb.setColor([0.6, 0.5, 0.44], 0.95); for (const y of [-0.28, 0.12]) mb.cylinder(M(0, y, 0), 0.51, 0.51, 0.03, 8, [0.6, 0.5, 0.44], false); return mb.build(); }
function winLeafMesh(col) { const mb = new MeshBuilder(); const c = hex(col), gl = hex(0x9fc8d8); mb.setColor(c, 0.8); for (const [x, y, w, h] of [[-0.27, 1.55, 0.06, 1.1], [0.27, 1.55, 0.06, 1.1], [0, 1.03, 0.6, 0.06], [0, 2.07, 0.6, 0.06], [0, 1.55, 0.6, 0.05], [0, 1.55, 0.05, 1.1]]) mb.box(M(x, y, 0), w, h, 0.07, c); mb.setColor(gl, 0.15); mb.box(M(0, 1.55, 0), 0.5, 1.0, 0.015, gl); return mb.build(); }
function prism(mb, pts, y0, y1, c) { // polígono convexo extrudado (pts no sentido anti-horário visto de cima)
  const n = pts.length; const top = [], bot = [];
  for (const [x, z] of pts) { top.push(mb.vert([x, y1, z], [0, 1, 0], c)); bot.push(mb.vert([x, y0, z], [0, -1, 0], c)); }
  for (let i = 1; i < n - 1; i++) { mb.tri(top[0], top[i + 1], top[i]); mb.tri(top[0], top[i], top[i + 1]); mb.tri(bot[0], bot[i], bot[i + 1]); } /* tampa dos dois lados: a fundação/piso nunca fica 'aberta' */
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; const ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez) || 1; const nrm = [ez / l, 0, -ex / l];
    const v0 = mb.vert([a[0], y0, a[1]], nrm, c), v1 = mb.vert([b[0], y0, b[1]], nrm, c), v2 = mb.vert([b[0], y1, b[1]], nrm, c), v3 = mb.vert([a[0], y1, a[1]], nrm, c); mb.tri(v0, v2, v1); mb.tri(v0, v3, v2); }
}
var TRI_PTS = [[-1.5, -TRI_IN], [0, TRI_CR], [1.5, -TRI_IN]];
var SQ_PTS = [[-1.5, -1.5], [-1.5, 1.5], [1.5, 1.5], [1.5, -1.5]];
const ROUGH = [0.9, 0.85, 0.95, 0.45, 0.35];
// painel vertical (parede) com o acabamento do nível nas duas faces
function wallPanel(mb, tier, cx, w, y0, y1, t, c) {
  const S = (col) => mb.setColor(col, ROUGH[tier]); S(c); mb.box(M(cx, (y0 + y1) / 2, 0), w, y1 - y0, t, c);
  const dk = shade(c, 0.72), lt = shade(c, 1.15), h = y1 - y0;
  for (const sd of [-1, 1]) { const zf = sd * (t / 2 + 0.006);
    if (tier === 0) { S(dk); for (const lx of [-w / 2 + 0.06, w / 2 - 0.06]) mb.box(M(cx + lx, (y0 + y1) / 2, zf), 0.08, h, 0.02, dk); mb.box(M(cx, y1 - 0.06, zf), w, 0.08, 0.02, dk); mb.box(M(cx, y0 + 0.06, zf), w, 0.08, 0.02, dk);
      const ang = Math.atan2(h, w); for (const s2 of [-1, 1]) mb.box(mat4.mul(mat4.create(), M(cx, (y0 + y1) / 2, zf), M(0, 0, 0, 0, 1, 0, s2 * ang)), Math.hypot(w, h) * 0.95, 0.06, 0.02, dk); }
    else if (tier === 1) { S(dk); const n = Math.max(2, Math.round(w / 0.3)); for (let k = 1; k < n; k++) mb.box(M(cx - w / 2 + k * w / n, (y0 + y1) / 2, zf), 0.025, h, 0.012, dk); S(lt); mb.box(M(cx, y0 + h * 0.3, zf * 1.01), w, 0.12, 0.03, shade(c, 0.85)); mb.box(M(cx, y0 + h * 0.75, zf * 1.01), w, 0.12, 0.03, shade(c, 0.85)); }
    else if (tier === 2) { S(dk); const rows = Math.max(2, Math.round(h / 0.38)); for (let k = 1; k < rows; k++) mb.box(M(cx, y0 + k * h / rows, zf), w, 0.03, 0.012, dk);
      for (let k = 0; k < rows; k++) { const off = k % 2 ? 0.3 : 0; for (let x = -w / 2 + 0.6 + off; x < w / 2 - 0.05; x += 0.6) mb.box(M(cx + x, y0 + (k + 0.5) * h / rows, zf), 0.03, h / rows, 0.012, dk); } }
    else { S(lt); const n = Math.max(2, Math.round(h / 0.75)); for (let k = 0; k <= n; k++) mb.box(M(cx, y0 + 0.05 + k * (h - 0.1) / n, zf), w, 0.06, 0.03, lt); S(dk); for (let k = 0; k <= n; k++) for (const lx of [-w / 2 + 0.1, w / 2 - 0.1]) mb.box(M(cx + lx, y0 + 0.05 + k * (h - 0.1) / n, zf * 1.02), 0.035, 0.035, 0.035, dk); } }
}
// acabamento de cima dos pisos
function floorTop(mb, tier, pts, y, c, hole) {
  const dk = shade(c, 0.72); mb.setColor(dk, ROUGH[tier]); const tri = pts.length === 3;
  const inside = (x, z) => { if (hole && Math.abs(x) < 0.62 && Math.abs(z) < 0.62) return false; if (!tri) return Math.abs(x) < 1.48 && Math.abs(z) < 1.48; return z > -TRI_IN + 0.02 && Math.abs(x) < 1.5 * (TRI_CR - z) / (TRI_CR + TRI_IN) - 0.02; };
  const lines = (along) => { for (let k = -1.2; k <= 1.21; k += tier === 1 ? 0.3 : tier === 2 ? 0.6 : 0.75) { const seg = []; for (let s = -1.5; s <= 1.5; s += 0.1) { const [x, z] = along ? [s, k] : [k, s]; if (inside(x, z)) seg.push(s); }
      if (seg.length < 2) continue; const a = seg[0], b = seg[seg.length - 1]; const m = (a + b) / 2; mb.box(M(along ? m : k, y + 0.006, along ? k : m), along ? b - a : 0.025, 0.012, along ? 0.025 : b - a, dk); } };
  if (tier === 0) { lines(true); } else if (tier === 1) lines(false); else { lines(true); lines(false); }
}
// grade (barras redondas) ou portão (chapa com moldura e travessas) — os buracos cortados ficam vazios
export function metalPanelMesh(type, holes) { const mb = new MeshBuilder(); const st = hex(0x5a6066), lt = hex(0x8a9098), dk = hex(0x3a3e44); const H = holes || [];
  const inHole = (u, v) => H.some((h) => u > h[0] && u < h[2] && v > h[1] && v < h[3]);
  const segs = (fixed, along, a0, a1, isU) => { const out = []; let s = null; for (let t = a0; t <= a1 + 1e-6; t += 0.05) { const free = !(isU ? inHole(fixed, t) : inHole(t, fixed)); if (free && s === null) s = t; if ((!free || t + 0.05 > a1 + 1e-6) && s !== null) { const e = free ? t : t - 0.05; if (e - s > 0.04) out.push([s, e]); s = null; } } return out; };
  if (type === 's_bars') { for (let u = -1.42; u <= 1.43; u += 0.16) for (const [a, b] of segs(u, 'v', 0, 3, true)) { mb.setColor(st, 0.45); mb.cylinder(M(u, (a + b) / 2, 0), 0.022, 0.022, b - a, 6, st); }
    for (const v of [0.08, 1.0, 2.0, 2.92]) for (const [a, b] of segs(v, 'u', -1.5, 1.5, false)) { mb.setColor(dk, 0.45); mb.box(M((a + b) / 2, v, 0), b - a, 0.06, 0.06, dk); } }
  else { for (const [u0, v0, u1, v1] of panelRects(H)) { mb.setColor(st, 0.5); mb.box(M((u0 + u1) / 2, (v0 + v1) / 2, 0), u1 - u0, v1 - v0, 0.07, st); }
    for (const sd of [-1, 1]) { for (const v of [0.1, 1.5, 2.9]) for (const [a, b] of segs(v, 'u', -1.5, 1.5, false)) { mb.setColor(lt, 0.45); mb.box(M((a + b) / 2, v, sd * 0.05), b - a, 0.1, 0.03, lt); }
      for (const u of [-1.45, 0, 1.45]) for (const [a, b] of segs(u, 'v', 0, 3, true)) { mb.setColor(dk, 0.45); mb.box(M(u, (a + b) / 2, sd * 0.05), 0.1, b - a, 0.03, dk); } } }
  // bordas do corte com rebarba escura
  for (const h of H) { mb.setColor(hex(0x2a1c14), 0.6); for (const [x, y, w, hh] of [[(h[0] + h[2]) / 2, h[1], h[2] - h[0], 0.03], [(h[0] + h[2]) / 2, h[3], h[2] - h[0], 0.03], [h[0], (h[1] + h[3]) / 2, 0.03, h[3] - h[1]], [h[2], (h[1] + h[3]) / 2, 0.03, h[3] - h[1]]]) if (hh > 0.02 && w > 0.02) mb.box(M(x, y, 0), w, hh, 0.09, hex(0x2a1c14)); }
  return mb.build(); }
export function structMesh(type, tier) { if (STYPES[type] && STYPES[type].metal) return metalPanelMesh(type, null);
  const mb = new MeshBuilder(); const c = hex(TIERS[tier].col); const S = (col) => mb.setColor(col, ROUGH[tier]); const dk = shade(c, 0.7);
  if (tier === 1) { const W = WOOD_GLB, sx = 3 / W.wall.size[0], sz = 0.3 / W.wall.size[2];
    if (type === 's_wall' || type === 's_halfwall') { const sy = (type === 's_wall' ? 3 : 1.5) / W.wall.size[1]; woodPiece(mb, 'wall', c, (x) => x * sx, (y) => y * sy, (z) => z * sz); return mb.build(); }
    if (type === 's_doorway') { woodPiece(mb, 'door', c, (x) => pw(x, [0.52, 1.494], [0.6, 1.5]), (y) => wy(y, [2.02, 2.518], [2.2, 3]), (z) => z * 0.3 / W.door.size[2]); return mb.build(); }
    if (type === 's_found' || type === 's_roof') { S(dk); prism(mb, SQ_PTS, type === 's_found' ? -0.3 : -0.25, -0.12, dk); const k = 3 / W.planks.size[0]; woodPiece(mb, 'planks', c, (x) => x * k, (y) => y * (0.12 / W.planks.size[1]), (z) => z * k);
      if (type === 's_roof') { S(dk); for (const z of [-0.75, 0.75]) mb.box(M(0, -0.29, z), 2.9, 0.08, 0.12, dk); } return mb.build(); } }
  if (tier === 2) { const R = (cx, w, y0, y1) => stoneRect(mb, cx, w, y0, y1, 0.3); // nível Pedra: tudo feito da parede de pedra do pacote
    const HOLE = [[0, 1.05, 3, 0.9], [0, -1.05, 3, 0.9], [1.05, 0, 0.9, 1.2], [-1.05, 0, 0.9, 1.2]];
    switch (type) {
      case 's_wall': R(0, 3, 0, 3); return mb.build();
      case 's_halfwall': R(0, 3, 0, 1.5); return mb.build();
      case 's_window': R(-1.05, 0.9, 0, 3); R(1.05, 0.9, 0, 3); R(0, 1.2, 0, 1.0); R(0, 1.2, 2.1, 3); return mb.build();
      case 's_doorway': R(-1.05, 0.9, 0, 3); R(1.05, 0.9, 0, 3); R(0, 1.2, 2.2, 3); return mb.build();
      case 's_found': stoneFlat(mb, 0, 0, 3, 3, -0.3, 0); return mb.build();
      case 's_roof': stoneFlat(mb, 0, 0, 3, 3, -0.25, 0); return mb.build();
      case 's_fhatch': case 's_hatch': for (const [x, z, w, d] of HOLE) stoneFlat(mb, x, z, w, d, type === 's_hatch' ? -0.25 : -0.3, 0); return mb.build();
      case 's_stairs': { for (let k = 0; k < 12; k++) { const top = (k + 1) * 0.25; stoneFlat(mb, 0, -1.5 + 0.125 + k * 0.25, 1.4, 0.25, 0, top); } return mb.build(); }
      case 's_ramp': { const ang = Math.atan2(3, 3), len = Math.hypot(3, 3); stoneFlat(mb, 0, 0, 3, len, 1.5 - 0.2, 1.5, -ang, 1.5, 0); return mb.build(); }
    } }
  switch (type) {
    case 's_found': S(c); prism(mb, SQ_PTS, -0.3, 0, c); floorTop(mb, tier, SQ_PTS, 0, c); break; // bloco maciço (sem vão embaixo); as 4 pernas são desenhadas à parte (cada uma até o chão)
    case 's_tfound': S(c); prism(mb, TRI_PTS, -0.3, 0, c); floorTop(mb, tier, TRI_PTS, 0, c); break;
    case 's_wall': wallPanel(mb, tier, 0, 3, 0, 3, 0.3, c); break;
    case 's_halfwall': wallPanel(mb, tier, 0, 3, 0, 1.5, 0.3, c); break;
    case 's_window': wallPanel(mb, tier, -1.05, 0.9, 0, 3, 0.3, c); wallPanel(mb, tier, 1.05, 0.9, 0, 3, 0.3, c); wallPanel(mb, tier, 0, 1.2, 0, 1.0, 0.3, c); wallPanel(mb, tier, 0, 1.2, 2.1, 3, 0.3, c); break;
    case 's_doorway': wallPanel(mb, tier, -1.05, 0.9, 0, 3, 0.3, c); wallPanel(mb, tier, 1.05, 0.9, 0, 3, 0.3, c); wallPanel(mb, tier, 0, 1.2, 2.2, 3, 0.3, c); break;
    case 's_roof': S(c); prism(mb, SQ_PTS, -0.25, 0, c); floorTop(mb, tier, SQ_PTS, 0, c); S(dk); for (const z of [-0.75, 0.75]) mb.box(M(0, -0.29, z), 2.9, 0.08, 0.12, dk); break;
    case 's_troof': S(c); prism(mb, TRI_PTS, -0.25, 0, c); floorTop(mb, tier, TRI_PTS, 0, c); break;
    case 's_fhatch': S(c); for (const [x, z, w, d] of [[0, 1.05, 3, 0.9], [0, -1.05, 3, 0.9], [1.05, 0, 0.9, 1.2], [-1.05, 0, 0.9, 1.2]]) prism(mb, [[x - w / 2, z - d / 2], [x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2]], -0.3, 0, c); floorTop(mb, tier, SQ_PTS, 0, c, true); break;
    case 's_hatch': S(c); for (const [x, z, w, d] of [[0, 1.05, 3, 0.9], [0, -1.05, 3, 0.9], [1.05, 0, 0.9, 1.2], [-1.05, 0, 0.9, 1.2]]) prism(mb, [[x - w / 2, z - d / 2], [x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2]], -0.25, 0, c); floorTop(mb, tier, SQ_PTS, 0, c, true);
      S(dk); for (const [x, z, w, d] of [[0, 0.62, 1.28, 0.05], [0, -0.62, 1.28, 0.05], [0.62, 0, 0.05, 1.28], [-0.62, 0, 0.05, 1.28]]) mb.box(M(x, 0.02, z), w, 0.05, d, dk); break;
    case 's_stairs': { S(c); for (let k = 0; k < 12; k++) { mb.box(M(0, (k + 1) * 0.25 - 0.06, -1.5 + 0.125 + k * 0.25), 1.4, 0.12, 0.25, c); } S(dk); for (const sx of [-0.72, 0.72]) { const len = Math.hypot(3, 3); mb.box(mat4.mul(mat4.create(), M(sx, 1.4, 0), M(0, 0, 0, 0, 1, -Math.PI / 4, 0)), 0.08, 0.3, len, dk); } S(shade(c, 0.85)); for (let k = 0; k < 12; k += 3) mb.box(M(0, (k + 1) * 0.125, -1.5 + 0.125 + k * 0.25), 1.36, (k + 1) * 0.25 - 0.12, 0.08, shade(c, 0.85)); break; }
    case 's_ramp': { S(c); const ang = Math.atan2(3, 3), len = Math.hypot(3, 3); mb.box(mat4.mul(mat4.create(), M(0, 1.5 - 0.1, 0), M(0, 0, 0, 0, 1, -ang, 0)), 3, 0.2, len, c); S(dk); for (let k = 1; k < 8; k++) { const t = k / 8; mb.box(mat4.mul(mat4.create(), M(0, t * 3 + 0.005, -1.5 + t * 3), M(0, 0, 0, 0, 1, -ang, 0)), 2.95, 0.02, 0.05, dk); } prism(mb, [[-1.5, 1.5], [1.5, 1.5], [1.5, 1.35], [-1.5, 1.35]], 0, 3, dk); break; }
    case 's_ladder': { const wd = hex(0x7a5634); mb.setColor(wd, 0.8); for (const sx of [-0.25, 0.25]) mb.box(M(sx, 1.5, 0), 0.06, 3, 0.06, wd); for (let k = 0; k < 10; k++) mb.box(M(0, 0.25 + k * 0.29, 0), 0.5, 0.04, 0.05, shade(wd, 0.85)); break; }
  }
  return mb.build();
}
export function flagMesh(col = 0xc0302a) {
  const mb = new MeshBuilder(); const wd = hex(0x5a4430), cl = hex(col), st = hex(0x8a8a88);
  mb.setColor(st, 0.6); mb.cylinder(M(0, 0, 0), 0.32, 0.28, 0.25, 10, st); mb.setColor(wd, 0.8); mb.cylinder(M(0, 0.2, 0), 0.06, 0.05, 4.0, 8, wd); mb.sphere(M(0, 4.22, 0), 0.08, 8, 6, hex(0xd0b040));
  mb.setColor(cl, 0.85); for (let k = 0; k < 6; k++) { const x = 0.06 + k * 0.2; mb.box(M(x + 0.1, 3.6 + Math.sin(k * 1.1) * 0.05, Math.sin(k * 0.9) * 0.06), 0.2, 0.75, 0.02, k % 2 ? cl : shade(cl, 0.85)); }
  mb.setColor(hex(0xf0e0b0), 0.85); mb.box(M(0.65, 3.6, 0.015), 0.3, 0.3, 0.02, hex(0xf0e0b0));
  return mb.build();
}
// projeto aberto nas mãos (folha azul) e itens de mão
export function blueprintSheetMesh() { const mb = new MeshBuilder(); const b = hex(0x2a5aa8), l = hex(0x9ac0f0); mb.setColor(b, 0.9); mb.box(M(0, 0, 0), 0.95, 0.62, 0.012, b); mb.setColor(l, 0.9);
  for (let k = -2; k <= 2; k++) { mb.box(M(k * 0.16, 0, 0.008), 0.008, 0.5, 0.004, l); mb.box(M(0, k * 0.1, 0.008), 0.8, 0.008, 0.004, l); } mb.box(M(-0.1, 0.05, 0.01), 0.35, 0.22, 0.004, shade(l, 1.1)); return mb.build(); }
export function blueprintRollMesh() { const mb = new MeshBuilder(); const b = hex(0x2a5aa8); mb.setColor(b, 0.9); mb.cylinder(M(0, -0.12, 0), 0.04, 0.04, 0.5, 10, b); mb.setColor(hex(0xc8b080), 0.9); mb.cylinder(M(0, 0.1, 0), 0.042, 0.042, 0.03, 10, hex(0xc8b080)); return mb.build(); }
export function hammerMesh() { const mb = new MeshBuilder(); const wd = hex(0x8a6038), hd = hex(0x6a4a2c); mb.setColor(wd, 0.8); mb.cylinder(M(0, -0.05, 0), 0.022, 0.02, 0.42, 8, wd); mb.setColor(hd, 0.8); mb.roundBox(M(0, 0.38, 0), 0.075, 0.075, 0.2, hd, 0.012, 1); mb.setColor(hex(0x4a3420), 0.9); mb.cylinder(M(0, 0.0, 0), 0.026, 0.026, 0.1, 8, hex(0x4a3420)); return mb.build(); }

// ---------- sistema ----------
export class StructSystem {
  constructor(game) { this.g = game; this.mode = null; this.ghost = null; this.rot = 0; this.meshes = {}; this.radial = null; this.target = null; this.grow = new Map(); }
  meshFor(p) { const d = p.data || {}; if (STYPES[p.type] && STYPES[p.type].metal && d.holes && d.holes.length) { const k = p.type + JSON.stringify(d.holes); return this.meshes[k] || (this.meshes[k] = this.g.renderer.createMesh(metalPanelMesh(p.type, d.holes))); } return this.mesh(p.type, d.tier || 0); }
  rebuildCols(p) { const g = this.g; for (const c of p.colliders || []) g.physics.remove(c); p.colliders = g.build._shapes(p.type, p.x, p.y, p.z, p.rot, p.data).map((s) => { s.piece = p; return g.physics.add(s); }); }
  mesh(type, tier) { const k = type + tier; return this.meshes[k] || (this.meshes[k] = this.g.renderer.createMesh(structMesh(type, tier))); }
  myId() { const g = this.g; return g.net ? g.net.pid() : 'me'; }
  flags() { return this.g.build.pieces.filter((p) => p.type === 'flag'); }
  // área de construção: bandeira do próprio dono
  ownFlagAt(x, z) { const me = this.myId(); return this.flags().find((f) => isMember(f, me) && Math.hypot(f.x - x, f.z - z) <= flagR(f) && (!f.data.dep || f.data.dep === 'done')); }
  foreignFlagNear(x, z, r) { const me = this.myId(); return this.flags().find((f) => !isMember(f, me) && Math.hypot(f.x - x, f.z - z) <= r - 43 + flagR(f)); }
  structs() { return this.g.build.pieces.filter((p) => STYPES[p.type]); }

  // ---------- entrada (chamada quando o projeto ou o martelo está na mão) ----------
  input(act, dt) {
    const g = this.g, P = g.player, hand = g.equip.hand, I = g.input;
    const rightHeld = (g.input.enabled && I.mouse.right) || I.btn('block');
    if (!rightHeld) this._needRelease = false;
    if (rightHeld && !this.radial && !P.anim.busy && !this._needRelease) this.openRadial(hand === 'blueprint' ? 'build' : 'hammer');
    if (this.radial) { this.radial.vx += I.mouse.dx; this.radial.vy += I.mouse.dy; const R = this.radial; const m = Math.hypot(R.vx, R.vy); if (m > 160) { R.vx *= 160 / m; R.vy *= 160 / m; }
      R.sel = m > 28 ? Math.floor(((Math.atan2(R.vx, -R.vy) + Math.PI * 2 + Math.PI / R.opts.length) % (Math.PI * 2)) / (Math.PI * 2 / R.opts.length)) : -1; g.ui.radial && g.ui.radial(R);
      if (R.sticky) { if (!rightHeld) R.armed = true; if (act.use && R.sel >= 0) { act.use = false; this.closeRadial(true); } else if (R.armed && rightHeld) { this.closeRadial(false); this._needRelease = true; } return; }
      if (!rightHeld) this.closeRadial(true); return; }
    if (hand === 'blueprint') this._buildInput(act, dt); else this._hammerInput(act, dt);
  }
  openRadial(kind) {
    const g = this.g; let opts;
    if (kind === 'build') { opts = BP_CATS.map(([id, name, icon, L]) => ({ id: 'cat:' + id, label: name, icon, sub: L.map((q) => this._optFor(q)).filter(Boolean).map((o) => o.label.replace(/^(Fundação|Parede|Telhado|Muro) ?/, '') || o.label).slice(0, 4).join(' · ') })); }
    else if (kind === 'cat') { const C = BP_CATS.find((c) => c[0] === this._cat); opts = (C ? C[3] : []).map((q) => this._optFor(q)).filter(Boolean); }
    else { const t = this.aimPiece(); if (!t) { const now = performance.now(); if (!(this._noAimT > now)) { this._noAimT = now + 2500; g.ui.toast('Olhe para uma construção para ver as opções do martelo', 'info'); } this.radial = null; this._needRelease = true; return; } this.target = t; const d = t.data || {}; const nt = d.tier + 1;
      if (!STYPES[t.type] && t.type !== 'flag') { const kit = PIECES[t.type] && PIECES[t.type].kit; opts = [{ id: 'rot', label: 'Girar', icon: '↻', sub: '' }, { id: 'pick', label: 'Remover', icon: '✖', sub: kit ? 'devolve o kit' : 'devolve metade' }]; } /* bancadas, baús, armário, cama, enfeites… */
      else if (t.type === 'flag') opts = [{ id: 'demo', label: 'Demolir', icon: '✖', sub: 'devolve metade' }]; else opts = [{ id: 'up', label: nt <= 4 && !STYPES[t.type].fixed ? `Upar → ${TIERS[nt].short}` : 'Nível máximo', icon: '⬆', sub: nt <= 4 && !STYPES[t.type].fixed ? this._costTxt(costOf(t.type, nt)) : '' }, { id: 'rot', label: 'Mudar posição', icon: '↻', sub: '' }, { id: 'demo', label: 'Demolir', icon: '✖', sub: 'devolve metade' }]; }
    if (this._needRelease) return;
    this.radial = { kind, opts, sel: -1, vx: 0, vy: 0 }; g.ui.radial && g.ui.radial(this.radial);
  }
  _optFor(id) { if (id.startsWith('p:')) { const pid = id.slice(2), x = BP_EXTRA[pid]; return x && PIECES[pid] ? { id, label: x.name, icon: PIECES[pid].icon, sub: this._costTxt(x.cost) } : null; }
    if (id.startsWith('m:')) { const x = BP_MAKE[id.slice(2)]; return x ? { id, label: x.name, icon: x.icon, sub: this._costTxt(x.cost) } : null; }
    const d = STYPES[id]; if (!d) return null; return { id, label: d.name, icon: d.icon, sub: Object.entries(costOf(id, placeTier(id))).map(([k, n]) => `${n} ${k === 'wood' ? 'madeira' : k === 'fiber' ? 'fibra' : k}`).join(' + ') + (this.kitFor(id) ? ` · 🧰 kit ×${this.g.inv.count(this.kitFor(id))}` : '') }; }
  // faz na mão (com o projeto) a porta/janela de madeira ou a tranca simples; porta e janela já entram no modo de encaixar no vão
  makeHand(id) { const g = this.g, x = BP_MAKE[id]; if (!x) return; if (!g.inv.has(x.cost)) return g.ui.toast(`Faltam materiais: ${this._costTxt(x.cost)}`, 'warn'); g.inv.pay(x.cost); g.give(id, 1); g.audio.play('craft'); this.mode = null; this.ghost = null;
    if (x.install && g.startInstall) { g.startInstall(x.install, id); return; } g.ui.toast(`${x.icon} ${x.name} pronta (na mochila) — use numa porta, portão ou baú`, 'ok'); }
  closeRadial(apply) {
    const g = this.g, R = this.radial; this.radial = null; g.ui.radial && g.ui.radial(null); if (!apply || !R || R.sel < 0) return; const o = R.opts[R.sel];
    if (o.id.startsWith('cat:')) { this._cat = o.id.slice(4); this.openRadial('cat'); if (this.radial) { this.radial.sticky = true; this.radial.title = BP_CATS.find((c) => c[0] === this._cat)[1]; } return; } /* 2º nível: as peças da categoria (mexa o mouse e clique) */
    if ((R.kind === 'build' || R.kind === 'cat') && o.id.startsWith('m:')) { this.makeHand(o.id.slice(2)); return; }
    if ((R.kind === 'build' || R.kind === 'cat') && o.id.startsWith('p:')) { const pid = o.id.slice(2), x = BP_EXTRA[pid]; this.mode = null; this.ghost = null; g.build.start(pid, 0, x.cost); if (g.build.mode) g.ui.toast(`${PIECES[pid].icon} ${x.name}: mire e clique para colocar (gasta ${this._costTxt(x.cost)})`, 'info'); return; }
    if (R.kind === 'build' || R.kind === 'cat') { this.mode = o.id; this.rot = 0; g.ui.toast(`${STYPES[o.id].icon} ${STYPES[o.id].name}: mire e clique para construir (Espaço ou R gira)`, 'info'); }
    else { const t = this.target; if (!t || !g.build.pieces.includes(t)) return; if (o.id === 'pick') this.pickUp(t); else if (o.id === 'up') this.upgrade(t); else if (o.id === 'rot') this.rotate(t); else this.demolish(t); }
  }
  _costTxt(c) { const N = { wood: 'madeira', stone: 'pedra', scrap: 'sucata', fiber: 'fibra' }; return Object.entries(c).map(([k, n]) => `${n} ${N[k] || k}`).join(' + '); }
  _hint(html) { const el = document.getElementById('buildHint'); if (!el) return; if (!html) { if (this._hintOn) { el.classList.add('hidden'); this._hintOn = false; } return; } el.classList.remove('hidden'); el.innerHTML = html; this._hintOn = true; }
  cancel() { this.mode = null; this.ghost = null; if (this.radial) this.closeRadial(false); this.g.ui.buildStatus && this.g.ui.buildStatus(null); }
  update(dt) { // fora do input: animação das peças subindo e soltar o botão
    this._hpBar(dt); this._debUpdate(dt);
    for (const [p, t] of this.grow) { const n = t + dt / 1.4; if (n >= 1) this.grow.delete(p); else this.grow.set(p, n); }
    const g = this.g; if (!(g.input.mouse.right) && !g.input.btn('block')) this._needRelease = false;
    if (this.radial && (g.ui.anyOpen || !['blueprint', 'hammer'].includes(g.equip.hand))) this.closeRadial(false);
    if (this.mode && g.equip.hand !== 'blueprint') this.cancel();
    if (this._hintOn && g.equip.hand !== 'hammer' && !this.mode) this._hint(null);
    if (!this.mode && g.equip.hand === 'blueprint' && !this.radial) this._hint('<div>📜 <b>Projeto</b></div><div class="muted">Segure o botão direito e escolha a categoria (Fundações, Paredes, Telhados, Muros, Escadas), depois clique na peça</div>');
  }

  // ---------- prévia e encaixe ----------
  _ray() { const g = this.g, c = g.cam; const e = c.eye, t = c.target; const d = [t[0] - e[0], t[1] - e[1], t[2] - e[2]]; const l = Math.hypot(...d) || 1; return { o: e.slice(), d: d.map((v) => v / l) }; }
  _rayDist(ray, p) { const v = [p[0] - ray.o[0], p[1] - ray.o[1], p[2] - ray.o[2]]; const t = v[0] * ray.d[0] + v[1] * ray.d[1] + v[2] * ray.d[2]; if (t < 0) return [1e9, t]; const q = [ray.o[0] + ray.d[0] * t - p[0], ray.o[1] + ray.d[1] * t - p[1], ray.o[2] + ray.d[2] * t - p[2]]; return [Math.hypot(...q), t]; }
  // distância até onde a mira bate (terreno ou construção) — encaixes atrás disso não contam
  _hitT(ray) { const g = this.g, w = g.world; const S = this.structs().filter((p) => Math.hypot(p.x - ray.o[0], p.z - ray.o[2]) < 18);
    for (let t = 0.5; t < 14; t += 0.12) { const q = [ray.o[0] + ray.d[0] * t, ray.o[1] + ray.d[1] * t, ray.o[2] + ray.d[2] * t]; if (q[1] < w.height(q[0], q[2])) return t;
      for (const p of S) for (const c of p.colliders) if (!c.ghost && q[1] > c.y0 && q[1] < c.y1 && g.physics.insideXZ(c, q[0], q[2], 0)) return t; }
    return 1e9; }
  occupied(type, x, y, z, rot) { const k = STYPES[type].kind; return this.structs().find((q) => { const kq = STYPES[q.type].kind; const same = (k === kq) || (plat(type) && plat(q.type)); if (!same || Math.abs(q.y - y) > 0.3 || Math.hypot(q.x - x, q.z - z) > 0.35) return false; if (k === 'ladder') return Math.abs(Math.sin(q.rot - rot)) < 0.3; return true; }); }
  candidates(type) {
    const d = STYPES[type], out = [], near = this.structs().filter((q) => Math.hypot(q.x - this.g.player.pos[0], q.z - this.g.player.pos[2]) < 16);
    if (d.kind === 'floor' || d.kind === 'ceil') {
      for (const q of near) { if (!plat(q.type)) continue; const sameLevelOk = d.kind === 'floor' ? STYPES[q.type].kind === 'floor' : STYPES[q.type].kind === 'ceil';
        if (sameLevelOk) for (const e of edges(q)) { const r = inr(d.shape); out.push({ x: e.mx + e.nx * r, z: e.mz + e.nz * r, y: q.y, rot: Math.atan2(e.nx, e.nz), sup: q }); }
        if (d.kind === 'ceil' && STYPES[q.type].shape === d.shape) out.push({ x: q.x, z: q.z, y: q.y + WALL_H, rot: q.rot, sup: q, above: true });
        if (d.kind === 'floor' && STYPES[q.type].kind === 'floor' && STYPES[q.type].shape === d.shape) out.push({ x: q.x, z: q.z, y: q.y + STACK_H, rot: q.rot, sup: q, stack: true }); } // fundação em cima de outra (na água: empilha até sair da água)
    } else if (d.kind === 'wall') { for (const q of near) if (plat(q.type)) for (const e of edges(q)) out.push({ x: e.mx, z: e.mz, y: q.y, rot: e.ang, sup: q }); }
    else if (d.kind === 'cell') { for (const q of near) if (plat(q.type) && STYPES[q.type].shape === 'sq') { for (let k = 0; k < 4; k++) out.push({ x: q.x, z: q.z, y: q.y, rot: q.rot + (k + this.rot) * Math.PI / 2, sup: q, k });
        // do CANTO da fundação para BAIXO: a escada/rampa fica do lado de fora, subindo até a borda (todas as direções; R troca)
        for (const e of edges(q)) { const cx = e.mx + e.nx * 1.5, cz = e.mz + e.nz * 1.5; for (let k = 0; k < 4; k++) out.push({ x: cx, z: cz, y: q.y - WALL_H, rot: q.rot + k * Math.PI / 2, sup: q, k: 0, down: true }); } } }
    else if (d.kind === 'ladder') { for (const q of near) { const s = STYPES[q.type]; if (s.kind === 'wall' && !s.door) for (const sd of [1, -1]) { const nx = Math.sin(q.rot) * sd, nz = Math.cos(q.rot) * sd; out.push({ x: q.x + nx * 0.2, z: q.z + nz * 0.2, y: q.y, rot: Math.atan2(nx, nz), sup: q, h: s.h }); }
      if (s.hatch) { const nx = Math.sin(q.rot), nz = Math.cos(q.rot); out.push({ x: q.x - nx * 0.5, z: q.z - nz * 0.5, y: q.y - WALL_H, rot: Math.atan2(nx, nz), sup: q, h: WALL_H, hatch: true }); } } }
    return out;
  }
  _buildInput(act, dt) {
    const g = this.g, P = g.player, type = this.mode; if (!type) { this.ghost = null; if (act.use && !this._hint) { this._hint = true; g.ui.toast('Segure o botão direito com o projeto na mão para escolher a peça', 'info'); } return; }
    const d = STYPES[type], ray = this._ray(); let best = null; const tHit = this._hitT(ray);
    // encaixes livres perto da mira, do mais perto para o mais longe; R passa para o próximo encaixe (até acertar o lugar) — sem encaixe, R gira a peça
    const socks = []; for (const c of this.candidates(type)) { if (d.kind === 'cell' && c.k !== 0) continue; const anchor = [c.x, c.y + (d.kind === 'wall' ? 1.4 : d.kind === 'ladder' ? 1.5 : d.kind === 'cell' ? (c.down ? WALL_H - 0.6 : 1.0) : 0), c.z]; const [dist, t] = this._rayDist(ray, anchor); if (t > 12 || t > tHit + (d.kind === 'ceil' ? 3 : 2.4)) continue; if (dist < 4.5 && !this.occupied(type, c.x, c.y, c.z, c.rot)) socks.push({ c, dist }); }
    socks.sort((a, b) => a.dist - b.dist); const sig = type + ':' + socks.map((q) => Math.round(q.c.x * 2) + ',' + Math.round(q.c.z * 2) + ',' + Math.round(q.c.y) + ',' + Math.round(q.c.rot * 10)).sort().join('|');
    if (sig !== this._sockSig) { /* mudou o conjunto de encaixes: tenta manter o escolhido */ const prev = this._sockSel; this._sockSig = sig; this.sockIdx = 0; if (prev) { const k = socks.findIndex((q) => Math.abs(q.c.x - prev.x) < 0.1 && Math.abs(q.c.z - prev.z) < 0.1 && Math.abs(q.c.y - prev.y) < 0.1 && Math.abs(q.c.rot - prev.rot) < 0.05); if (k >= 0 && socks[0].dist < 1.9) this.sockIdx = k; } }
    const near = socks.length && socks[0].dist < 1.9;
    // fundação: Shift + rodinha trava a peça no lugar e sobe/desce a altura (verde enquanto os pés tocam o chão)
    const HL = this._hLock && this._hLock.type === type ? this._hLock : null; if (this._hLock && !HL) this._hLock = null;
    if (HL && (act.rotate || Math.hypot(HL.x - P.pos[0], HL.z - P.pos[2]) > 10)) { this._hLock = null; g.ui.toast('Altura destravada', 'info'); }
    if (d.kind === 'floor' && act.sprint && g.input.mouse.wheel && g.input.locked) { const dir = g.input.mouse.wheel > 0 ? -1 : 1; g.input.mouse.wheel = 0;
      if (!this._hLock) { const gh0 = this.ghost; if (gh0 && gh0.type === type) { const legs0 = gh0.legs || []; this._hLock = { type, x: gh0.x, z: gh0.z, rot: gh0.rot, y0: gh0.y, off: 0, legs0: legs0.slice(), stack: gh0.stack, sup: !gh0.free }; g.ui.toast('🔒 Fundação travada: Shift + rodinha sobe e desce · R destrava', 'info'); } }
      else this._hLock.off = Math.max(-1.5, Math.min(3, +(this._hLock.off + dir * 0.1).toFixed(2))); }
    if (act.rotate && !HL) { if (near && socks.length > 1) this.sockIdx = ((this.sockIdx || 0) + 1) % socks.length; else this.rot++; } if (g.input.mouse.wheel && g.input.locked) { this.rot += g.input.mouse.wheel > 0 ? 1 : -1; g.input.mouse.wheel = 0; }
    if (near) { best = socks[Math.min(this.sockIdx || 0, socks.length - 1)].c; this._sockSel = best; this._sockInfo = socks.length > 1 ? `R: próximo encaixe (${(this.sockIdx || 0) + 1}/${socks.length})` : ''; } else { this._sockSel = null; this._sockInfo = ''; }
    let reason = null; const HL2 = this._hLock && this._hLock.type === type ? this._hLock : null;
    if (HL2) best = { x: HL2.x, z: HL2.z, rot: HL2.rot, y: HL2.y0 + HL2.off, free: true, locked: true };
    if (!best && d.kind === 'floor') { // fundação solta no terreno
      const f = g.cam.forward(); const x = P.pos[0] + f[0] * 4.2, z = P.pos[2] + f[1] * 4.2, rot = Math.round((g.cam.yaw + this.rot * Math.PI / 4) / (Math.PI / 12)) * Math.PI / 12; const w = g.world;
      const pts = (d.shape === 'tri' ? TRI_PTS : SQ_PTS).concat([[0, 0]]).map(([lx, lz]) => L(x, z, rot)(lx * 0.95, lz * 0.95)); let hmin = 1e9, hmax = -1e9; for (const [px, pz] of pts) { const h = w.height(px, pz); hmin = Math.min(hmin, h); hmax = Math.max(hmax, h); }
      best = { x, z, y: hmax + 0.45, rot, free: true }; if (hmax - hmin > LEG_MAX - 0.6) reason = 'Terreno muito inclinado (as pernas não alcançam o chão)';
      if (!reason) for (const s of structShapes(type, x, best.y, z, rot)) { const hit = g.physics.overlaps({ ...s, hx: s.hx * 0.95, hz: s.hz * 0.95, y0: hmin + 0.1 }, (c) => c.dyn || c.isPlayer || (c.piece && plat(c.piece.type))); if (hit) { reason = 'Sem espaço (obstáculo)'; break; } } }
    if (!best) { this.ghost = null; g.ui.buildStatus && g.ui.buildStatus({ type, reason: d.kind === 'wall' ? 'Mire na borda de uma fundação ou telhado' : d.kind === 'ceil' ? 'Mire em cima das paredes ou na borda de outro telhado' : d.kind === 'ladder' ? 'Mire numa parede ou alçapão' : 'Mire numa fundação ou telhado', valid: false, struct: true }); return; }
    if (!reason && !this.ownFlagAt(best.x, best.z)) reason = this.flags().length ? 'Fora da área da sua bandeira' : 'Coloque uma Bandeira de território primeiro';
    if (!reason && Math.hypot(best.x - P.pos[0], best.z - P.pos[2]) > 9) reason = 'Longe demais';
    if (!reason && g.safes && g.safes.inSafe([best.x, 0, best.z])) reason = 'Área Safe: não é permitido construir aqui';
    if (!reason && !best.free && d.kind !== 'ladder') for (const s of structShapes(type, best.x, best.y, best.z, best.rot)) { if (s.leaf) continue; const sh = { ...s, hx: s.hx ? s.hx * 0.9 : s.hx, hz: s.hz ? s.hz * 0.9 : s.hz, y0: s.y0 + 0.08, y1: s.y1 - 0.08 };
      const hit = g.physics.overlaps(sh, (c) => c.dyn || c.isPlayer || (c.piece && STYPES[c.piece.type] && compat(type, c.piece.type))); if (hit) { this._lastHit = hit; reason = 'Sem espaço'; break; }
      if (sh.type === 'box' && g.physics.insideXZ({ ...sh, cos: Math.cos(sh.rot), sin: Math.sin(sh.rot) }, P.pos[0], P.pos[2], 0.36) && sh.y1 > P.pos[1] + 0.1 && sh.y0 < P.pos[1] + 1.8) { reason = 'Você está no caminho'; break; } }
    if (d.kind === 'floor' && best.locked) { const L0 = HL2.legs0, real = this.legsFor(type, best); // troncos com o comprimento da altura travada: subiu além dele → pés no ar
      best.legs = real.map((r, i) => Math.min(r, Math.max(0, L0[i] || 0)));
      const air = real.some((r, i) => r > (L0[i] || 0) + 0.05); best.legFloat = air ? real.map((r, i) => Math.max(0, r - (L0[i] || 0))) : null;
      if (!reason && air) reason = 'Os pés não tocam o chão — desça a fundação (Shift + rodinha)'; }
    else if (d.kind === 'floor') { best.legs = this.legsFor(type, best); if (!reason && Math.max(...best.legs) > LEG_MAX) reason = 'As pernas não alcançam o chão (alto demais) — na água, empilhe uma fundação em cima da outra'; }
    const cost = costOf(type, placeTier(type)), kitId = this.kitFor(type), afford = !!kitId || g.inv.has(cost);
    this.ghost = { type, x: best.x, y: best.y, z: best.z, rot: best.rot, valid: !reason && afford, reason: reason || (afford ? null : 'Recursos insuficientes: ' + this._costTxt(cost)), struct: true, h: best.h, hatch: best.hatch, free: !!best.free, sockInfo: this._sockInfo || '', legs: best.legs, legFloat: best.legFloat || null, locked: !!best.locked, lockOff: HL2 ? HL2.off : 0, stack: !!best.stack, down: !!best.down };
    g.ui.buildStatus && g.ui.buildStatus(this.ghost);
    if (act.use) this.place();
  }
  // kit fabricado na bancada (ex.: Parede de madeira): a peça sai pronta no nível do kit, sem gastar material
  legsFor(type, b) { const g = this.g, w = g.world; const c = Math.cos(b.rot), s = Math.sin(b.rot); return legPts(type).map(([lx, lz]) => { const px = b.x + lx * c + lz * s, pz = b.z - lx * s + lz * c; let gy = w.height(px, pz);
      for (const q of this.structs()) { if (STYPES[q.type].kind !== 'floor' || q.y > b.y - 0.5 || Math.hypot(q.x - px, q.z - pz) > 2.2) continue; for (const cl of q.colliders || []) if (cl.platform && g.physics.insideXZ(cl, px, pz, 0) && cl.y1 <= b.y - 0.4) gy = Math.max(gy, cl.y1); }
      return +Math.max(0, b.y - 0.32 - gy).toFixed(3); }); }
  kitFor(type) { const g = this.g; let best = null; for (const [id, it] of Object.entries(ITEMS)) if (it.kit && it.kit.type === type && g.inv.count(id) > 0 && (!best || it.kit.tier > ITEMS[best].kit.tier)) best = id; return best; }
  place() {
    const g = this.g, gh = this.ghost, P = g.player; if (!gh) return; if (!gh.valid) { g.ui.toast(gh.reason, 'warn'); g.audio.play('error'); return; } if (P.anim.busy) return;
    const kit = this.kitFor(gh.type); let tier = placeTier(gh.type), cost = costOf(gh.type, tier); if (kit) { g.inv.remove(kit, 1); tier = Math.max(tier, Math.min(3, ITEMS[kit].kit.tier || 0)); cost = costOf(gh.type, tier); } else if (!g.inv.pay(cost)) { g.ui.toast('Recursos insuficientes', 'warn'); return; }
    if ((gh.type === 's_found' || gh.type === 's_tfound' || gh.type === 's_fhatch') && g._dropGrass) g._dropGrass(gh.x, gh.z, 3);
    const p = g.build.add({ type: gh.type, x: gh.x, y: gh.y, z: gh.z, rot: gh.rot, data: { empty: gh.type === 's_doorway' || gh.type === 's_window' ? true : undefined /* vão aberto: a porta/janela é feita na bancada de carpinteiro e colocada depois */, tier, hp: maxHp(gh.type, tier), owner: this.myId(), h: gh.h, hatchLadder: !!gh.hatch, spent: cost, legs: gh.legs, stack: gh.stack || undefined, down: gh.down || undefined } });
    if (kit) g.ui.toast(`🧰 ${ITEMS[kit].name} usado: ${STYPES[gh.type].name} já em ${TIERS[STYPES[gh.type].fixed ? 1 : tier].name.toLowerCase()}`, 'ok');
    this.grow.set(p, 0); this.onAdded(p);
    P.doAction(P.clips.blueprint ? 'blueprint' : 'use', null, { speed: 1, faceCam: true }); g.audio.play('build'); g.fx.burst([gh.x, gh.y + 0.3, gh.z], 20, [0.55, 0.45, 0.32], 2.5, 0.8, 0.08); g.noise && g.noise(P.pos, 25, 'construção');
    this._hLock = null; g.stats.built++; g.net && g.net.onBuild && g.net.onBuild('add', p);
  }
  // escadas verticais entram na lista de escadas do mundo (subir/descer com E, igual às dos prédios)
  onAdded(p) { if (p.type !== 's_ladder') return; const w = this.g.world; const d = p.data || {}; const nx = Math.sin(p.rot), nz = Math.cos(p.rot); const h = d.h || WALL_H;
    const L = d.hatchLadder ? { x: p.x, z: p.z, nx: -nx, nz: -nz, y0: p.y, y1: p.y + h, ex: p.x + nx * 1.4, ez: p.z + nz * 1.4, piece: p } : { x: p.x + nx * 0.35, z: p.z + nz * 0.35, nx, nz, y0: p.y, y1: p.y + h, ex: p.x - nx * 1.0, ez: p.z - nz * 1.0, piece: p };
    p._ladder = L; w.ladders.push(L); }
  onRemoved(p) { this.grow.delete(p); if (p._ladder) { const w = this.g.world, i = w.ladders.indexOf(p._ladder); if (i >= 0) w.ladders.splice(i, 1); if (this.g.player.ladder === p._ladder) this.g.player.ladder = null; } }

  // ---------- martelo ----------
  /* martelo: tira qualquer coisa colocada (bancada, baú, armário…) — o que estava dentro cai no chão */
  pickUp(p) { const g = this.g; if (!this.ownerOk(p)) return; const nm = (PIECES[p.type] && PIECES[p.type].name) || p.type; g.build.remove(p, true); g.audio.play('build'); g.fx.burst([p.x, p.y + 0.6, p.z], 16, [0.5, 0.42, 0.32], 2.5, 0.7, 0.08); g.player.doAction && g.player.doAction('chop', null, { faceCam: true, cost: 2 }); g.ui.toast(`✖ ${nm} removido`, 'ok'); g.net && g.net.onBuild && g.net.onBuild('del', p); }
  aimPiece(maxD = 6) { const g = this.g, ray = this._ray(); const cand = g.build.pieces.filter((p) => (STYPES[p.type] || p.type === 'flag' || (PIECES[p.type] && p.colliders && p.colliders.length)) && Math.hypot(p.x - ray.o[0], p.z - ray.o[2]) < maxD + 6); if (!cand.length) return null;
    const startT = Math.max(0, Math.hypot(g.player.pos[0] - ray.o[0], g.player.pos[2] - ray.o[2]) - 0.6);
    for (let t = startT; t < startT + maxD; t += 0.08) { const q = [ray.o[0] + ray.d[0] * t, ray.o[1] + ray.d[1] * t, ray.o[2] + ray.d[2] * t];
      for (const p of cand) for (const c of p.colliders) { if (q[1] < c.y0 - 0.05 || q[1] > c.y1 + 0.05) continue; if (g.physics.insideXZ(c, q[0], q[2], 0.04)) return p; }
      if (STYPES.s_ladder) for (const p of cand) if (p.type === 's_ladder' && Math.hypot(q[0] - p.x, q[2] - p.z) < 0.35 && q[1] > p.y && q[1] < p.y + 3) return p; }
    return null; }
  _hammerInput(act) {
    const g = this.g, P = g.player; const t = this.aimPiece(); this.target = t;
    if (t && !STYPES[t.type] && t.type !== 'flag') { const pc = PIECES[t.type] || {}; this._hint(`<div>${pc.icon || ''} <b>${pc.name || t.type}</b></div><div class="muted">Segure o botão direito: Girar / Remover</div>`); if (act.use && !P.anim.busy) g.ui.toast('Isso não precisa de reparo — segure o botão direito para Girar ou Remover', 'info'); return; }
    if (t && t.type !== 'flag') { const d = t.data || {}; const mx = maxHp(t.type, d.tier || 0); this._hint(`<div>${STYPES[t.type].icon} <b>${STYPES[t.type].name}</b> — ${TIERS[d.tier || 0].name}</div><div class="st ${d.hp < mx - 0.5 ? 'no' : 'ok'}">Vida: ${Math.round(d.hp)}/${mx}</div><div class="muted">Clique: reparar · segure o botão direito: Upar / Mudar posição / Demolir</div>`); }
    else if (t) this._hint(`<div>🚩 <b>Bandeira de território</b></div><div class="muted">Segure o botão direito: Demolir</div>`); else this._hint(null);
    if (act.use && !P.anim.busy) { if (!t) { g.ui.toast('Mire em uma construção para reparar', 'info'); return; } this.repair(t); }
  }
  ownerOk(p) { const d = p.data || {}; const me = this.myId(); if (d.owner && d.owner !== me && !this.flags().some((f) => isMember(f, me) && isMember(f, d.owner) && Math.hypot(f.x - p.x, f.z - p.z) <= flagR(f))) { this.g.ui.toast('Essa construção é de outro jogador', 'warn'); return false; } return true; }
  repair(p) { const g = this.g, P = g.player; if (p.type === 'flag') { g.ui.toast('A bandeira não precisa de reparo', 'info'); return; } const d = p.data; const mx = maxHp(p.type, d.tier);
    if (d.hp >= mx - 0.5) { g.ui.toast(`${STYPES[p.type].name} já está inteira (${Math.round(d.hp)}/${mx})`, 'info'); return; }
    const full = costOf(p.type, d.tier), frac = (mx - d.hp) / mx; const need = {}; for (const [k, n] of Object.entries(full)) need[k] = Math.max(1, Math.ceil(n * frac));
    if (!g.inv.has(need)) { g.ui.toast(`Para reparar precisa de: ${this._costTxt(need)}`, 'warn'); g.audio.play('error'); return; }
    g.inv.pay(need); P.doAction('chop', (n) => { if (n !== 'hit') return; d.hp = mx; g.audio.play('build'); g.fx.burst([p.x, p.y + 1.2, p.z], 10, [0.6, 0.5, 0.35], 2, 0.5, 0.05); g.ui.toast(`🔨 ${STYPES[p.type].name} reparada`, 'ok'); g.net && g.net.onBuild && g.net.onBuild('data', p); }, { faceCam: true, cost: 3 }); }
  upgrade(p) { const g = this.g, P = g.player; if (!this.ownerOk(p)) return; if (p.type === 'flag') return; const d = p.data, nt = d.tier + 1;
    if (STYPES[p.type].fixed || nt > 4) { g.ui.toast('Essa peça já está no nível máximo', 'info'); return; }
    const c = costOf(p.type, nt); if (!g.inv.has(c)) { g.ui.toast(`Para upar para ${TIERS[nt].name} precisa de: ${this._costTxt(c)}`, 'warn'); g.audio.play('error'); return; }
    g.inv.pay(c); d.tier = nt; d.hp = maxHp(p.type, nt); d.spent = c; this.grow.set(p, 0.35);
    P.doAction('chop', null, { faceCam: true, cost: 3 }); g.audio.play('build'); g.fx.burst([p.x, p.y + 1.2, p.z], 24, nt === 2 ? [0.6, 0.6, 0.6] : nt === 3 ? [0.7, 0.72, 0.75] : [0.55, 0.42, 0.28], 3, 0.8, 0.08);
    g.ui.toast(`⬆ ${STYPES[p.type].name}: ${TIERS[nt].name}`, 'ok'); g.net && g.net.onBuild && g.net.onBuild('data', p); }
  rotate(p) { const g = this.g; if (!this.ownerOk(p)) return; if (!STYPES[p.type] && p.type !== 'flag') { const np = this.replace(p, { rot: (p.rot || 0) + Math.PI / 4 }); g.audio.play('build'); g.ui.toast('↻ Girado', 'ok'); g.net && g.net.onBuild && g.net.onBuild('rot', np, p.id); return; }
    const k = STYPES[p.type] ? STYPES[p.type].kind : 'flag';
    let nr = null; if (k === 'wall') nr = p.rot + Math.PI; else if (k === 'cell') nr = p.rot + Math.PI / 2; else if (k === 'floor' && !this._hasNeighbors(p)) nr = p.rot + (STYPES[p.type].shape === 'tri' ? Math.PI / 3 : Math.PI / 4);
    if (nr === null) { g.ui.toast(k === 'ladder' ? 'A escada vertical não gira' : 'Essa peça já está encaixada — não dá para girar', 'info'); return; }
    const np = this.replace(p, { rot: nr }); g.audio.play('build'); g.ui.toast('↻ Posição alterada', 'ok'); g.net && g.net.onBuild && g.net.onBuild('rot', np, p.id); }
  _hasNeighbors(p) { return this.structs().some((q) => q !== p && Math.hypot(q.x - p.x, q.z - p.z) < 3.2 && Math.abs(q.y - p.y) < 3.2); }
  replace(p, ch) { const g = this.g, B = g.build; const o = { type: p.type, x: p.x, y: p.y, z: p.z, rot: p.rot, open: p.open, data: p.data, items: p.items, lit: p.lit, ...ch }; p.items = null; /* conteúdo vai junto (não cai no chão ao girar) */ this.onRemoved(p); B.remove(p, false); const np = B.add(o); np.id = p.id; this.onAdded(np); return np; }
  demolish(p) { const g = this.g; if (!this.ownerOk(p)) return; const d = p.data || {}; const spent = p.type === 'flag' ? PIECES.flag.cost : costOf(p.type, d.tier || 0);
    this.onRemoved(p); g.build.remove(p, false); for (const [k, n] of Object.entries(spent)) { const h = Math.ceil(n / 2); const a = g.inv.add(k, h); if (a < h) g.dropItem(k, h - a, [p.x, p.y + 0.5, p.z]); }
    g.audio.play('build'); g.fx.burst([p.x, p.y + 1, p.z], 26, [0.5, 0.42, 0.32], 3.5, 0.9, 0.1); g.ui.toast(`✖ ${p.type === 'flag' ? 'Bandeira' : STYPES[p.type].name} demolida — voltou metade do material`, 'ok');
    g.net && g.net.onBuild && g.net.onBuild('del', p); this.collapse(); }
  // peças sem apoio caem: fundações apoiam paredes e escadas; paredes apoiam telhados; telhados apoiam telhados vizinhos e paredes
  supported() {
    const S = this.structs(), ok = new Set(); const near = (a, b, t = 0.35) => Math.hypot(a[0] - b[0], a[1] - b[1]) < t;
    for (const p of S) if (STYPES[p.type].kind === 'floor' && !(p.data && p.data.stack)) ok.add(p); // fundação com pernas no chão = base; empilhada precisa da de baixo
    let changed = true, guard = 0; while (changed && guard++ < 60) { changed = false;
      for (const p of S) { if (ok.has(p)) continue; const k = STYPES[p.type].kind; let sup = false;
        if (k === 'wall') sup = S.some((q) => ok.has(q) && plat(q.type) && Math.abs(q.y - p.y) < 0.3 && edges(q).some((e) => near([e.mx, e.mz], [p.x, p.z])));
        else if (k === 'cell') sup = S.some((q) => ok.has(q) && plat(q.type) && ((Math.abs(q.y - p.y) < 0.3 && near([q.x, q.z], [p.x, p.z])) || (p.data && p.data.down && Math.abs(q.y - (p.y + WALL_H)) < 0.3 && Math.hypot(q.x - p.x, q.z - p.z) < 3.4)));
        else if (k === 'ladder') sup = S.some((q) => ok.has(q) && Math.hypot(q.x - p.x, q.z - p.z) < 1.2 && (STYPES[q.type].kind === 'wall' || STYPES[q.type].hatch));
        else if (k === 'ceil') { const E = edges(p); sup = S.some((q) => ok.has(q) && ((STYPES[q.type].kind === 'wall' && Math.abs(q.y + STYPES[q.type].h - p.y) < 0.3 && E.some((e) => near([e.mx, e.mz], [q.x, q.z]))) || (STYPES[q.type].kind === 'ceil' && Math.abs(q.y - p.y) < 0.3 && edges(q).some((e) => E.some((f) => near([e.mx, e.mz], [f.mx, f.mz]))))));
          if (!sup) sup = S.some((q) => ok.has(q) && STYPES[q.type].kind === 'cell' && Math.abs(q.y + WALL_H - p.y) < 0.3 && Math.hypot(q.x - p.x, q.z - p.z) < 1.6); }
        if (k === 'floor' && p.data && p.data.stack) sup = S.some((q) => ok.has(q) && STYPES[q.type].kind === 'floor' && Math.abs(q.x - p.x) < 0.3 && Math.abs(q.z - p.z) < 0.3 && Math.abs(q.y + STACK_H - p.y) < 0.3);
        if (sup) { ok.add(p); changed = true; } } }
    return ok;
  }
  collapse() { const g = this.g; const ok = this.supported(); const fall = this.structs().filter((p) => !ok.has(p)); for (const p of fall) { this.onRemoved(p); g.build.remove(p, false); this.debris(p); g.fx.burst([p.x, p.y + 1, p.z], 18, [0.45, 0.4, 0.32], 3, 1.0, 0.1); g.net && g.net.onBuild && g.net.onBuild('del', p); }
    if (fall.length) { g.ui.toast(`${fall.length} peça${fall.length > 1 ? 's' : ''} sem apoio caíram`, 'warn'); } }
  // explosões danificam construções. Por nível [galhos, madeira, pedra, metal]:
  //  C4: galhos/madeira caem na hora em todo o raio (20 m); pedra perde 360 (2 C4); metal perde 370 (aguenta 2, cai na 3ª).
  //  Foguete, granada de fragmentação e do lança-granadas: dano bom na madeira, pouco na pedra e quase nada no metal.
  blast(p0, R, dmg, kind, target) { const g = this.g; let hit = false; const T = BLAST[kind] || null;
    for (const p of [...this.structs()]) { const d = Math.hypot(p.x - p0[0], p.y + 1 - p0[1], p.z - p0[2]); if (d > R + 1.5) continue; const D = p.data; const tier = STYPES[p.type].metal ? 3 : STYPES[p.type].fixed ? 1 : (D.tier || 0); let dd;
      if (T) { /* C4: a peça em que ele grudou leva o golpe inteiro; as do lado só uma parte (não caem juntas) */ const f = kind === 'c4' ? (target ? (p === target ? 1 : d < 4 ? 0.22 : Math.max(0.04, 0.22 * (1 - (d - 4) / Math.max(1, R - 4)))) : (d < 3 ? 1 : d < 6 ? 0.35 : Math.max(0.05, 0.35 * (1 - (d - 6) / Math.max(1, R - 6))))) : 1 - Math.min(1, d / (R + 1.5)) * 0.6; dd = kind === 'c4' ? (maxHp(p.type, tier) / C4N[tier] + 2) * f : T[tier] * f; }
      else { const k = [1, 0.8, 0.45, 0.28, 0.08][tier]; dd = dmg * 4 * k * (1 - Math.min(1, d / (R + 1.5)) * 0.6); }
      const ai = String(D.owner || '').startsWith('ai:'); if (D.orphan && !ai) dd *= 1.6; /* sem Territoritek: mais frágil */ if (ai && kind !== 'c4') dd *= 0.15; /* base dos NPCs: muros bem resistentes (só C4 derruba rápido) */ if (kind === 'grenade' && STYPES[p.type].kind === 'wall') dd *= 0.6; D.hp -= dd; hit = true; this.showHp(p);
      if (D.hp <= 0) this._break(p); else g.net && g.net.onBuild && g.net.onBuild('data', p); }
    // C4 arranca a folha da porta das paredes com porta próximas: ela cai no chão (para o lado contrário da explosão),
    // a tranca vai junto e o vão fica aberto para sempre (mesmo que a parede aguente)
    if (kind === 'c4') for (const p of [...this.structs()]) { if (p.type !== 's_doorway' || !p.data || p.data.blown || !g.build.pieces.includes(p)) continue; if (Math.hypot(p.x - p0[0], p.y + 1 - p0[1], p.z - p0[2]) > (target ? (target === p ? 5 : 0) : 3.5)) continue;
      const side = Math.sign((p0[0] - p.x) * Math.sin(p.rot) + (p0[2] - p.z) * Math.cos(p.rot)) || 1; this.blowDoor(p, side); hit = true; g.net && g.net.onBuild && g.net.onBuild('data', p); }
    // C4 leva junto tudo o que foi construído no raio (bancadas, baús, fogueiras, máquinas…)
    if (kind === 'c4') for (const q of [...g.build.pieces]) { if (STYPES[q.type] || ['flag', 'chest', 'chest_wi', 'chest_iron', 'cabinet'].includes(q.type) || Math.hypot(q.x - p0[0], q.z - p0[2]) > (q === target ? 99 : 4) || Math.abs(q.y - p0[1]) > 8) continue; /* só o que está colado na explosão */
      if (['wall', 'wallgate', 'door'].includes(q.type)) { q.data = q.data || {}; q.data.c4 = (q.data.c4 || 0) + 1; if (q.data.c4 < (q.type === 'wall' ? 3 : 2)) { g.fx.burst([q.x, q.y + 1.5, q.z], 14, [0.45, 0.35, 0.25], 3, 0.8, 0.08); hit = true; g.net && g.net.onBuild && g.net.onBuild('data', q); continue; } } /* muro de madeira aguenta 2 C4 */ g.build.remove(q, false); g.fx.burst([q.x, q.y + 0.6, q.z], 20, [0.45, 0.4, 0.32], 4, 1, 0.1); g.net && g.net.onBuild && g.net.onBuild('del', q); hit = true; }
    if (hit) this.collapse(); }
  blowDoor(p, side) { const g = this.g, D = p.data; D.blown = side; delete D.lock; p.open = false; p._blowT = performance.now(); for (const c of p.colliders || []) if (c.leaf) c.ghost = true;
    const n = [Math.sin(p.rot) * -side, Math.cos(p.rot) * -side]; g.fx.burst([p.x + n[0] * 0.6, p.y + 1.1, p.z + n[1] * 0.6], 26, [0.35, 0.3, 0.26], 6, 1.2, 0.1); g.fx.burst([p.x, p.y + 1.2, p.z], 14, [1, 0.6, 0.25], 5, 0.4, 0.05); g.audio.play('ferro', { at: [p.x, p.y + 1, p.z], vol: 0.7 }); }
  // destroços quando a peça quebra: madeira = troncos que rolam (som de toras), pedra = blocos que caem (som de pedras),
  // metal = chapas retorcidas (som de ferro). Ficam ~12 s no chão e afundam.
  debris(p) { const g = this.g, d = p.data || {}, st = STYPES[p.type]; if (!st) return; const tier = st.metal ? 3 : st.fixed ? 1 : (d.tier || 0); const kind = tier >= 3 ? 'metal' : tier === 2 ? 'stone' : 'wood';
    const L = this.deb || (this.deb = []); if (L.length > 160) L.splice(0, L.length - 160); const wall = st.kind === 'wall', h = st.h || 3, c = Math.cos(p.rot), sn = Math.sin(p.rot);
    const nx = sn, nz = c, ax = c, az = -sn; // normal da parede e direção ao longo dela
    const add = (o) => L.push({ t: 0, life: 11 + Math.random() * 4, spin: 0, roll: 0, rx: 0, rz: 0, ...o });
    const n = kind === 'wood' ? (wall ? Math.max(2, Math.round(h / 0.6)) : 4) : kind === 'stone' ? (wall ? 9 : 7) : 4;
    for (let i = 0; i < n; i++) { const sd = Math.random() < 0.5 ? -1 : 1, along = (Math.random() - 0.5) * (wall ? 2.4 : 2.4), up = wall ? 0.3 + (i + 0.5) / n * (h - 0.4) : 0.2;
      const x = p.x + ax * along + (wall ? 0 : (Math.random() - 0.5) * 2.4) * nx, z = p.z + az * along + (wall ? 0 : (Math.random() - 0.5) * 2.4) * nz, sp = 1.2 + Math.random() * 2.6;
      if (kind === 'wood') add({ kind, x: p.x + ax * (Math.random() - 0.5) * 0.3, y: p.y + up, z: p.z + az * (Math.random() - 0.5) * 0.3, yaw: p.rot + (Math.random() - 0.5) * 0.4, vx: nx * sd * sp, vz: nz * sd * sp, vy: 0.5 + Math.random() * 2, len: tier === 0 ? 2.6 : 2.9, r: tier === 0 ? 0.08 : 0.15, tier });
      else add({ kind, x, y: p.y + up, z, yaw: Math.random() * 6.28, vx: nx * sd * sp + (Math.random() - 0.5) * 1.5, vz: nz * sd * sp + (Math.random() - 0.5) * 1.5, vy: 1 + Math.random() * 2.5, sc: kind === 'stone' ? 0.6 + Math.random() * 0.7 : 0.8 + Math.random() * 0.4, w: (Math.random() - 0.5) * 6, rx: Math.random() * 3, rz: Math.random() * 3 }); }
    const now = performance.now(), k = 'sndT_' + kind; if (!this[k] || now - this[k] > 350) { this[k] = now; g.audio.play(kind === 'wood' ? 'toras' : kind === 'stone' ? 'pedras_caindo' : 'ferro', { at: [p.x, p.y + 1, p.z], vol: 1, max: 120 }); } }
  _debUpdate(dt) { const L = this.deb; if (!L || !L.length) return; const ph = this.g.physics;
    for (let i = L.length - 1; i >= 0; i--) { const o = L[i]; o.t += dt; if (o.t > o.life + 1.5) { L.splice(i, 1); continue; }
      const [gy] = ph.ground(o.x, o.z, 0.1, o.y + 0.4, 0.6); const rad = o.kind === 'wood' ? o.r : o.kind === 'stone' ? 0.2 * o.sc : 0.05; o.vy -= 9.8 * dt; o.x += o.vx * dt; o.z += o.vz * dt; o.y += o.vy * dt;
      if (o.y < gy + rad) { o.y = gy + rad; if (o.vy < -2) o.vy *= -0.25; else o.vy = 0; const fr = o.kind === 'wood' ? 0.55 : o.kind === 'stone' ? 3.5 : 5; const sp = Math.hypot(o.vx, o.vz); const ns = Math.max(0, sp - fr * dt); if (sp > 1e-4) { o.vx *= ns / sp; o.vz *= ns / sp; }
        // tronco no chão rola morro abaixo
        if (o.kind === 'wood') { const e = 0.6, sx = this.g.world.height(o.x + e, o.z) - this.g.world.height(o.x - e, o.z), sz = this.g.world.height(o.x, o.z + e) - this.g.world.height(o.x, o.z - e); const nx = Math.sin(o.yaw), nz = Math.cos(o.yaw); const sl = -(sx * nx + sz * nz) / (2 * e); o.vx += nx * sl * 6 * dt; o.vz += nz * sl * 6 * dt; }
        o.w *= Math.max(0, 1 - dt * 4); }
      if (o.kind === 'wood') { const nx = Math.sin(o.yaw), nz = Math.cos(o.yaw); o.roll += (o.vx * nx + o.vz * nz) * dt / o.r; } else { o.rx += (o.w || 0) * dt; o.rz += (o.w || 0) * 0.7 * dt; }
      if (o.t > o.life) o.y -= dt * 0.4; } }
  _debMeshes() { if (this.debM) return this.debM; const R = this.g.renderer; const log = (r, bark) => { const mb = new MeshBuilder(); mb.setColor(hex(bark), 0.85); mb.cylinder(M(-1.45, 0, 0, 0, 1, 0, -Math.PI / 2), r, r * 0.92, 2.9, 7, hex(bark)); mb.setColor(hex(0xc8a070), 0.85); return R.createMesh(mb.build()); };
    const stone = (() => { const mb = new MeshBuilder(); mb.setColor(hex(0x8e8b84), 0.95); mb.roundBox(M(0, 0, 0), 0.5, 0.34, 0.42, hex(0x8e8b84), 0.06, 1); mb.setColor(hex(0x7a776f), 0.95); mb.box(M(0.1, 0.12, 0.05, 0.4), 0.3, 0.16, 0.26, hex(0x7a776f)); return R.createMesh(mb.build()); })();
    const plate = (() => { const mb = new MeshBuilder(); const c = hex(0x6c737a); mb.setColor(c, 0.5); mb.box(M(-0.4, 0, 0, 0, 1, 0, 0.25), 0.85, 0.05, 0.9, c); mb.box(M(0.38, 0.12, 0, 0, 1, 0, -0.45), 0.8, 0.05, 0.9, shade(c, 0.85)); mb.box(M(0, -0.02, 0.48, 0.3), 1.4, 0.06, 0.08, shade(c, 0.7)); return R.createMesh(mb.build()); })();
    return (this.debM = { log: log(0.15, 0x6a4a2c), stick: log(0.08, 0x8a6a40), stone, plate }); }
  _debRender(items) { const L = this.deb; if (!L || !L.length) return; const D = this._debMeshes();
    for (const o of L) { let m; if (o.kind === 'wood') { m = mat4.fromTRS(mat4.create(), [o.x, o.y, o.z], quat.fromEuler(0, o.yaw, 0), [1, 1, 1]); mat4.mul(m, m, mat4.fromTRS(mat4.create(), [0, 0, 0], quat.fromEuler(o.roll, 0, 0), [1, 1, 1])); items.push({ mesh: o.tier === 0 ? D.stick : D.log, model: m, sphere: [o.x, o.y, o.z, 1.6] }); }
      else { m = mat4.fromTRS(mat4.create(), [o.x, o.y, o.z], quat.fromEuler(o.rx, o.yaw, o.rz), [o.sc, o.sc, o.sc]); items.push({ mesh: o.kind === 'stone' ? D.stone : D.plate, model: m, sphere: [o.x, o.y, o.z, 1] }); } } }
  // tiro em construção: aguenta muitos (madeira ~30 tiros de fuzil); pedra e metal quase não sentem
  shot(p, dmg, at) { const g = this.g; if (!STYPES[p.type] || !p.data) return; const D = p.data, tier = STYPES[p.type].metal ? 3 : STYPES[p.type].fixed ? 1 : (D.tier || 0); D.hp -= Math.min(dmg, 40) * [0.35, 0.28, 0.08, 0.03, 0.008][tier]; /* bala grossa (Barrett) não derruba parede: o dano por tiro em construção é limitado */ this.showHp(p);
    if (at) g.fx.burst(at, 5, tier >= 2 ? [0.6, 0.6, 0.6] : [0.6, 0.45, 0.3], 2.5, 0.35, 0.04);
    if (D.hp <= 0) { this._break(p); this.collapse(); } else { this._netT = (this._netT || 0); if (g.net && g.net.onBuild && performance.now() - this._netT > 300) { this._netT = performance.now(); g.net.onBuild('data', p); } } }
  _break(p) { const g = this.g; this.onRemoved(p); g.build.remove(p, false); g.fx.burst([p.x, p.y + 1, p.z], 30, [0.45, 0.4, 0.32], 4, 1.1, 0.12); this.debris(p); g.net && g.net.onBuild && g.net.onBuild('del', p); if (this.hpT && this.hpT.p === p) this.hpT = null; }
  // barra de vida da peça atingida (some depois de alguns segundos)
  showHp(p) { this.hpT = { p, t: 3.5 }; }
  _hpBar(dt) {
    const g = this.g; let el = document.getElementById('pieceHp'); const H = this.hpT; if (H) H.t -= dt;
    if (!H || H.t <= 0 || !g.build.pieces.includes(H.p) || g.ui.anyOpen) { if (el) el.style.display = 'none'; if (H && H.t <= 0) this.hpT = null; return; }
    if (!el) { el = document.createElement('div'); el.id = 'pieceHp'; el.innerHTML = '<div class="nm"></div><div class="bar"><i></i></div>'; document.body.appendChild(el); }
    const p = H.p, D = p.data, tier = D.tier || 0, mx = maxHp(p.type, tier); const k = Math.max(0, D.hp) / mx; const h = STYPES[p.type].kind === 'wall' ? (STYPES[p.type].h || 3) + 0.4 : 1.4;
    const VP = g.renderer.viewProj, x = p.x, y = p.y + h, z = p.z; const cx = VP[0] * x + VP[4] * y + VP[8] * z + VP[12], cy = VP[1] * x + VP[5] * y + VP[9] * z + VP[13], cw = VP[3] * x + VP[7] * y + VP[11] * z + VP[15];
    if (cw <= 0.1) { el.style.display = 'none'; return; } const W = window.innerWidth, Hh = window.innerHeight; el.style.display = 'block'; el.style.left = (((cx / cw) * 0.5 + 0.5) * W) + 'px'; el.style.top = ((1 - ((cy / cw) * 0.5 + 0.5)) * Hh) + 'px'; el.style.opacity = Math.min(1, H.t / 0.6).toFixed(2);
    el.querySelector('.nm').textContent = `${STYPES[p.type].name} (${TIERS[STYPES[p.type].metal ? 3 : STYPES[p.type].fixed ? 1 : tier].short}) ${Math.max(0, Math.round(D.hp))}/${mx}`; const b = el.querySelector('i'); b.style.width = (k * 100).toFixed(1) + '%'; b.style.background = k > 0.6 ? '#4ad66a' : k > 0.3 ? '#e8c440' : '#e84a3a'; }

  // ---------- desenho ----------
  modelOf(p) { const t = this.grow.get(p); const base = mat4.fromTRS(mat4.create(), [p.x, p.y, p.z], quat.fromEuler(0, p.rot, 0), [1, 1, 1]); if (t === undefined) return base;
    const k = STYPES[p.type].kind; const e = 1 - Math.pow(1 - t, 3); if (k === 'floor') return mat4.fromTRS(mat4.create(), [p.x, p.y - (1 - e) * 1.2, p.z], quat.fromEuler(0, p.rot, 0), [1, 1, 1]); return mat4.mul(mat4.create(), base, mat4.fromTRS(mat4.create(), [0, k === 'ceil' ? -(1 - e) * 0.25 : 0, 0], [0, 0, 0, 1], [1, Math.max(0.02, e), 1])); }
  render(items, eye) { this._debRender(items); if (!this.legM) { this.legM = this.g.renderer.createMesh(logLegMesh()); }
    const g = this.g, B = g.build; if (!this.flagM) { this.flagM = g.renderer.createMesh(flagMesh()); this.flagF = g.renderer.createMesh(flagMesh(0x2a6ac0)); this.leafM = g.renderer.createMesh((() => { const mb = new MeshBuilder(); const c = hex(0x6a4a2c); mb.setColor(c, 0.8); mb.box(M(0, 1.1, 0), 1.18, 2.18, 0.08, c); mb.setColor(hex(0x2a2a2a), 0.5); mb.box(M(0.45, 1.1, 0.06), 0.06, 0.06, 0.05, hex(0x2a2a2a)); return mb.build(); })()); this.winM = g.renderer.createMesh(winLeafMesh(0x7a5634)); this.winM2 = g.renderer.createMesh(winLeafMesh(0x6c737a)); this.lidM = g.renderer.createMesh((() => { const mb = new MeshBuilder(); const c = hex(0x6a4a2c); mb.setColor(c, 0.8); mb.box(M(0, -0.06, 0.6), 1.18, 0.1, 1.18, c); mb.setColor(hex(0x3a3a3a), 0.5); mb.box(M(0, 0.0, 1.05), 0.3, 0.04, 0.06, hex(0x3a3a3a)); return mb.build(); })()); }
    const me = this.myId();
    for (const p of B.pieces) {
      if (p.type === 'flag') continue; // Territoritek: desenhado pelo sistema de território
      if (!STYPES[p.type]) continue; const d = p.data || {}; const dist = Math.hypot(p.x - eye[0], p.z - eye[2]); if (dist > 400) continue;
      if (!d.legs && STYPES[p.type].kind === 'floor' && p.data) { d.legs = this.legsFor(p.type, p); this.rebuildCols(p); } // fundações antigas: ganham pernas até o chão
      if (d.legs && dist < 220) { if (!this.legM) { this.legM = this.g.renderer.createMesh(logLegMesh()); } // as 4 pernas de madeira até o chão
        const c = Math.cos(p.rot), sn = Math.sin(p.rot), col = hex(TIERS[Math.min(2, d.tier || 0) === 0 ? 0 : 1].col); const tint = [col[0] * 1.1, col[1] * 1.1, col[2] * 1.1, 1]; legPts(p.type).forEach(([lx, lz], i) => { const len = d.legs[i] || 0; if (len < 0.05) return; const px = p.x + lx * c + lz * sn, pz = p.z - lx * sn + lz * c; items.push({ mesh: this.legM, model: mat4.compose([px, p.y - 0.32 - len / 2, pz], p.rot, [0.24, len, 0.24]), sphere: [px, p.y - len / 2, pz, len / 2 + 0.3], tint }); }); }
      let m = this.modelOf(p); const dmg = d.hp !== undefined ? d.hp / maxHp(p.type, d.tier || 0) : 1; if ((d.tier || 0) >= 3 && !STYPES[p.type].fixed && dmg < 0.97) { const k = 1 - dmg, sg = (p.id || 0) % 2 ? 1 : -1; m = mat4.mul(mat4.create(), m, mat4.fromTRS(mat4.create(), [0, 0, 0], quat.fromEuler(sg * k * 0.22, sg * k * 0.12, k * 0.16), [1, 1 - k * 0.1, 1])); } /* metal amassado: vai retorcendo com o dano */ items.push({ mesh: this.meshFor(p), model: m, sphere: [p.x, p.y + 1, p.z, 3], tint: dmg < 0.5 ? [0.75 + dmg * 0.5, 0.7 + dmg * 0.5, 0.65 + dmg * 0.5, 1] : undefined });
      if (p.type === 's_doorway' && d.blown) { for (const c of p.colliders || []) if (c.leaf && !c.ghost) c.ghost = true; // folha arrancada pela C4: caída e torta no chão
        const k = p._blowT ? Math.min(1, (performance.now() - p._blowT) / 650) : 1, f = k * k, sd = d.blown; const lm = mat4.mul(mat4.create(), m, mat4.fromTRS(mat4.create(), [0.12 * sd * f, 0.1 * f, -sd * (0.15 + 0.4 * f)], quat.fromEuler(-sd * f * 1.36, 0.35 * f * sd, 0.2 * f), [1, 1, 1]));
        items.push({ mesh: this.leafM, model: lm, sphere: [p.x, p.y + 1, p.z, 3], tint: [0.45, 0.4, 0.36, 1] }); continue; }
      if ((p.type === 's_doorway' || p.type === 's_window') && d.empty) { for (const c of p.colliders || []) if (c.leaf && !c.ghost) c.ghost = true; continue; } /* vão vazio */
      if (p.type === 's_window') { const a = (p.openAng || 0) * 0.95; for (const sd of [-1, 1]) { const lm = mat4.mul(mat4.create(), m, mat4.fromTRS(mat4.create(), [sd * 0.6, 0, 0], quat.fromEuler(0, sd * a, 0), [1, 1, 1])); mat4.mul(lm, lm, mat4.fromTRS(mat4.create(), [-sd * 0.3, 0, 0], [0, 0, 0, 1], [1, 1, 1])); items.push({ mesh: d.win === 2 ? this.winM2 : this.winM, model: lm, sphere: [p.x, p.y + 1.5, p.z, 2] }); } continue; }
      if (p.type === 's_doorway') { const a = p.openAng || 0; const lm = mat4.mul(mat4.create(), m, mat4.fromTRS(mat4.create(), [-0.6, 0, 0], quat.fromEuler(0, -a, 0), [1, 1, 1])); mat4.mul(lm, lm, mat4.fromTRS(mat4.create(), [0.6, 0, 0], [0, 0, 0, 1], [1, 1, 1])); items.push({ mesh: this.leafM, model: lm, sphere: [p.x, p.y + 1, p.z, 2] }); }
      if (p.type === 's_hatch' || p.type === 's_fhatch') { const a = (p.openAng || 0) * 1.05; const lm = mat4.mul(mat4.create(), m, mat4.fromTRS(mat4.create(), [0, 0, -0.6], quat.fromEuler(-a, 0, 0), [1, 1, 1])); items.push({ mesh: this.lidM, model: lm, sphere: [p.x, p.y, p.z, 2] }); }
    }
    // prévia
    const gh = this.ghost; if (this.mode && gh && g.equip.hand === 'blueprint') { const m = mat4.fromTRS(mat4.create(), [gh.x, gh.y, gh.z], quat.fromEuler(0, gh.rot, 0), [1, 1, 1]); if (gh.legs && this.legM) { const c = Math.cos(gh.rot), sn = Math.sin(gh.rot); legPts(gh.type).forEach(([lx, lz], i) => { const len = gh.legs[i] || 0; if (gh.legFloat && gh.legFloat[i] > 0.05) { const px = gh.x + lx * c + lz * sn, pz = gh.z - lx * sn + lz * c, gy = this.g.world.height(px, pz); items.push({ mesh: this.legM, model: mat4.compose([px, gy + 0.03, pz], gh.rot, [0.5, 0.06, 0.5]), alpha: 0.6, tint: [1.8, 0.4, 0.3, 1], shadow: false, sphere: [px, gy, pz, 1] }); } if (len < 0.05) return; const px = gh.x + lx * c + lz * sn, pz = gh.z - lx * sn + lz * c; items.push({ mesh: this.legM, model: mat4.compose([px, gh.y - 0.32 - len / 2, pz], gh.rot, [0.24, len, 0.24]), sphere: [px, gh.y, pz, len + 1], alpha: 0.45, tint: gh.valid ? [0.45, 1.5, 0.6, 1] : [1.6, 0.4, 0.35, 1] }); }); } items.push({ mesh: this.mesh(gh.type, placeTier(gh.type)), model: m, alpha: 0.45, tint: gh.valid ? [0.45, 1.5, 0.6, 1] : [1.7, 0.4, 0.35, 1], shadow: false, sphere: [gh.x, gh.y, gh.z, 3] }); }
    // limite da área da bandeira (estacas) com o projeto na mão
    if (g.equip.hand === 'blueprint' || g.equip.hand === 'hammer' || (g.build.mode === 'flag')) { if (!this.postM) { const mb = new MeshBuilder(); const c = hex(0xffd040); mb.setColor(c, 0.5); mb.box(M(0, 0.6, 0), 0.12, 1.2, 0.12, c); this.postM = g.renderer.createMesh(mb.build()); }
      const P = g.player; for (const f of this.flags()) { const FR = flagR(f); if (Math.hypot(f.x - P.pos[0], f.z - P.pos[2]) > FR + 40) continue; const own = isMember(f, me); for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2, x = f.x + Math.cos(a) * FR, z = f.z + Math.sin(a) * FR, y = g.world.height(x, z); items.push({ mesh: this.postM, model: mat4.fromTRS(mat4.create(), [x, y, z], [0, 0, 0, 1], [1, 1, 1]), tint: own ? [0.6, 1.4, 0.6, 1] : [1.6, 0.5, 0.4, 1], emissive: 0.4, shadow: false, alpha: 0.75, sphere: [x, y, z, 1] }); } } }
  }
}
