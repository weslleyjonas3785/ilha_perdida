// Bunkers subterrâneos (dentro das montanhas), no modelo do desenho: ENTRADA → corredores → LABORATÓRIO / ALOJAMENTO /
// SALA MILITAR → SAÍDA. Cada bunker tem um desenho diferente (salas e corredores sorteados numa grade de 3 m).
// • Na encosta: fachada de concreto com paredes inclinadas, porta de aço e luz vermelha; lá dentro uma escada de
//   mão desce 10 m até a sala de entrada (sem soldados).
// • Corredores com teto em arco, canos, trilho no chão e entulho; alojamento com beliches, laboratório com bancadas,
//   sala militar com mesas, armários e caixas. Muito escuro: só dá para ver com tocha, lanterna ou visão noturna.
// • Saída: outra escada de mão sobe até uma portinha de concreto num morrinho (como a da foto), em outro lugar da montanha.
// O chão de dentro fica abaixo do terreno: world.height() devolve o piso do bunker nas células dele, e uma "pele" de
// colisores na superfície deixa andar normalmente por cima da montanha.
import { MeshBuilder, M, hex, shade } from '../engine/mesh.js';
import { rng } from '../engine/math.js';

export const BK_COLORS = [0xc83030, 0x2a6ad8, 0x2fa850, 0xe0b420]; export const BK_COR = ['vermelho', 'azul', 'verde', 'amarelo']; // cor do cartão = cor da porta de entrada
export const BC = 3, BH = 3.8, DEEP = 10; // célula, altura do teto, profundidade da sala de entrada
const ROOMS = [['lab', 9, 7, 'Laboratório'], ['dorm', 9, 6, 'Alojamento'], ['mil', 8, 7, 'Sala militar'], ['mil', 7, 7, 'Arsenal'], ['lab', 7, 6, 'Enfermaria'], ['exit', 6, 5, 'Saída']]; /* várias salas grandes ligadas por poucos corredores (sem labirinto) */

// ---------- geração (no World) ----------
export function genBunker(world, r, ex, ez, yE, rot) {
  const y0 = yE - DEEP; const c = Math.cos(rot), s = Math.sin(rot);
  const W = (lx, lz) => [ex + lx * c + lz * s, ez - lx * s + lz * c];
  const cells = new Map(); const rooms = []; const key = (i, j) => i * 1000 + j;
  const put = (i, j, kind) => { const k = key(i, j); if (!cells.has(k) || kind !== 'cor') cells.set(k, kind); };
  // poço da entrada (0,1) e sala de entrada 4×4 logo atrás
  put(0, 1, 'shaft'); const E = { kind: 'entry', i0: -2, j0: 2, i1: 1, j1: 5, name: 'Entrada' }; rooms.push(E);
  const free = (o) => rooms.every((q) => o.i0 > q.i1 + 2 || o.i1 < q.i0 - 2 || o.j0 > q.j1 + 2 || o.j1 < q.j0 - 2);
  for (const [kind, w, d, name] of ROOMS) { let ok = null; for (let t = 0; t < 80 && !ok; t++) { const rw = r() < 0.5 ? w : d, rd = rw === w ? d : w; const i0 = -18 + Math.floor(r() * (37 - rw)), j0 = (kind === 'exit' ? 22 : 8) + Math.floor(r() * (kind === 'exit' ? 12 : 22)); const o = { kind, i0, j0, i1: i0 + rw - 1, j1: j0 + rd - 1, name }; if (free(o)) ok = o; } if (!ok) return null; rooms.push(ok); }
  for (const q of rooms) for (let i = q.i0; i <= q.i1; i++) for (let j = q.j0; j <= q.j1; j++) put(i, j, q.kind);
  // corredores em L (como no desenho: entrada → alojamento e laboratório; alojamento → sala militar → saída; às vezes um atalho)
  const ctr = (q) => [Math.round((q.i0 + q.i1) / 2), Math.round((q.j0 + q.j1) / 2)]; const by = (k) => rooms.find((q) => q.kind === k);
  const corridor = (a, b) => { const [ai, aj] = ctr(a), [bi, bj] = ctr(b); const hFirst = r() < 0.5; let i = ai, j = aj; const step = () => { if (!cells.has(key(i, j))) put(i, j, 'cor'); };
    if (hFirst) { while (i !== bi) { i += Math.sign(bi - i); step(); } while (j !== bj) { j += Math.sign(bj - j); step(); } } else { while (j !== bj) { j += Math.sign(bj - j); step(); } while (i !== bi) { i += Math.sign(bi - i); step(); } } };
  // corredores em LABIRINTO: grade de nós a cada 2 células, árvore sorteada (com becos sem saída) ligando todas as salas;
  // cada sala tem uma só porta para o labirinto. Se não couber enterrado, volta para os corredores em L.
  const buried = (i, j) => { for (const [u, v] of [[0, 0], [-1.4, -1.4], [1.4, 1.4], [-1.4, 1.4], [1.4, -1.4]]) { const [x, z] = W(i * BC + u, j * BC + v); if (world.baseHeight(x, z) < y0 + BH + 1.4 && !(j <= 5 && Math.abs(i) <= 2)) return false; } return true; };
  void mazeCells; void buried; /* sem labirinto: corredores retos em L ligando as salas */
  corridor(E, by('dorm')); corridor(E, by('lab')); corridor(by('dorm'), by('mil')); corridor(by('mil'), by('exit'));
  { const main = [E, by('dorm'), by('lab'), by('mil'), by('exit')]; for (const q of rooms) { if (main.includes(q)) continue; let best = null, bd = 1e9; for (const o of main) { const [a, b] = ctr(q), [c2, d2] = ctr(o), d = Math.abs(a - c2) + Math.abs(b - d2); if (d < bd) { bd = d; best = o; } } if (best) corridor(q, best); } } /* salas extras: um corredor até a sala mais perto */
  // tudo enterrado: o terreno precisa ficar pelo menos 5 m acima do piso (menos no poço da entrada)
  const ij = (k) => { const j = ((k % 1000) + 1000) % 1000; const jj = j > 500 ? j - 1000 : j; return [Math.round((k - jj) / 1000), jj]; };
  for (const [k, kind] of cells) { if (kind === 'shaft') continue; const [i, j] = ij(k); for (const [u, v] of [[0, 0], [-1.4, -1.4], [1.4, 1.4], [-1.4, 1.4], [1.4, -1.4]]) { const [x, z] = W(i * BC + u, j * BC + v); if (world.baseHeight(x, z) < y0 + BH + 1.4 && !(j <= 5 && Math.abs(i) <= 2)) return null; } }
  // saída: célula vizinha da sala de saída com terreno entre 6 m e 18 m acima do piso
  const S = by('exit'); let best = null;
  for (let i = S.i0 - 1; i <= S.i1 + 1; i++) for (let j = S.j0 - 1; j <= S.j1 + 1; j++) { const edge = (i === S.i0 - 1 || i === S.i1 + 1) !== (j === S.j0 - 1 || j === S.j1 + 1); if (!edge || cells.has(key(i, j))) continue;
    const [x, z] = W(i * BC, j * BC); const h = world.baseHeight(x, z); if (h < y0 + 6.5 || h > y0 + 18) continue; let ok = true; for (const [u, v] of [[-4.5, -4.5], [4.5, 4.5], [-4.5, 4.5], [4.5, -4.5]]) { const [x2, z2] = W(i * BC + u, j * BC + v); if (Math.abs(world.baseHeight(x2, z2) - h) > 1.6) ok = false; } if (!ok) continue;
    // porta virada para o lado mais baixo
    let dir = null, lo = 1e9; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const [x3, z3] = W((i + di * 3) * BC, (j + dj * 3) * BC); const h3 = world.baseHeight(x3, z3); if (h3 < lo) { lo = h3; dir = [di, dj]; } }
    const sc = Math.abs(h - (y0 + 10)); if (!best || sc < best.sc) best = { i, j, h, dir, sc }; }
  if (!best) return null; put(best.i, best.j, 'shaft2');
  return { x: ex, z: ez, rot, y0, yE, yX: best.h, cells, rooms, exit: best, cos: c, sin: s };
}
// labirinto: devolve as células de corredor [[i,j],…] ou null
function mazeCells(r, rooms, isCell0, okCell) { const isCell = (i, j) => isCell0(i, j) || !okCell(i, j); /* célula fora da montanha conta como ocupada */
  let I0 = 1e9, I1 = -1e9, J0 = 1e9, J1 = -1e9; for (const q of rooms) { I0 = Math.min(I0, q.i0); I1 = Math.max(I1, q.i1); J0 = Math.min(J0, q.j0); J1 = Math.max(J1, q.j1); } I0 -= 3; I1 += 3; J0 -= 1; J1 += 3;
  const ring = (i, j) => (i >= -1 && i <= 1 && j <= 2) || rooms.some((q) => i >= q.i0 - 1 && i <= q.i1 + 1 && j >= q.j0 - 1 && j <= q.j1 + 1); /* sala + 1 de parede (e o poço) */
  const NK = (a, b) => a * 1000 + b; const nodes = new Map(); /* nó (a,b) → célula (I0+2a, J0+2b) */
  for (let a = 0; I0 + 2 * a <= I1; a++) for (let b = 0; J0 + 2 * b <= J1; b++) { const i = I0 + 2 * a, j = J0 + 2 * b; if (!ring(i, j) && !isCell(i, j)) nodes.set(NK(a, b), [a, b, i, j]); }
  const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // porta de cada sala: nó a 2–3 células da parede, alinhado com o meio da sala, caminho reto só pela faixa de parede
  const doors = []; for (const q of rooms) { const cand = [];
    for (const n of nodes.values()) { const [, , i, j] = n; let path = null;
      if (i >= q.i0 && i <= q.i1) { if (j < q.j0 && q.j0 - j <= 3) path = []; else if (j > q.j1 && j - q.j1 <= 3) path = []; if (path) { const sg = j < q.j0 ? 1 : -1; for (let jj = j + sg; jj !== (sg > 0 ? q.j0 : q.j1); jj += sg) path.push([i, jj]); } }
      else if (j >= q.j0 && j <= q.j1) { if (i < q.i0 && q.i0 - i <= 3) path = []; else if (i > q.i1 && i - q.i1 <= 3) path = []; if (path) { const sg = i < q.i0 ? 1 : -1; for (let ii = i + sg; ii !== (sg > 0 ? q.i0 : q.i1); ii += sg) path.push([ii, j]); } }
      if (path && path.every(([a, b]) => !isCell(a, b) && !rooms.some((o) => o !== q && a >= o.i0 - 1 && a <= o.i1 + 1 && b >= o.j0 - 1 && b <= o.j1 + 1))) cand.push({ n, path }); }
    if (!cand.length) return null; doors.push(cand[Math.floor(r() * cand.length)]); }
  // árvore do labirinto (busca em profundidade com sorteio) a partir da porta da entrada
  const seen = new Set(), edges = new Map(), st = [doors[0].n]; seen.add(NK(doors[0].n[0], doors[0].n[1]));
  const link = (x, y) => { const kx = NK(x[0], x[1]), ky = NK(y[0], y[1]); (edges.get(kx) || edges.set(kx, []).get(kx)).push(ky); (edges.get(ky) || edges.set(ky, []).get(ky)).push(kx); };
  while (st.length) { const cur = st[st.length - 1]; const nb = []; for (const [da, db] of D4) { const k = NK(cur[0] + da, cur[1] + db), n = nodes.get(k); if (!n || seen.has(k)) continue; const mi = cur[2] + da, mj = cur[3] + db; if (ring(mi, mj) || isCell(mi, mj)) continue; nb.push(n); }
    if (!nb.length) { st.pop(); continue; } const nx = nb[Math.floor(r() * nb.length)]; seen.add(NK(nx[0], nx[1])); link(cur, nx); st.push(nx); }
  const doorK = new Set(doors.map((d) => NK(d.n[0], d.n[1]))); for (const k of doorK) if (!seen.has(k)) return null;
  // apara os becos curtos (mantém os compridos: ainda é labirinto, mas não enche a montanha toda)
  for (let pass = 0; pass < 6; pass++) { const leaves = [...edges.keys()].filter((k) => !doorK.has(k) && edges.get(k).length === 1); for (const k of leaves) { const o = edges.get(k)[0]; edges.set(o, edges.get(o).filter((x) => x !== k)); edges.delete(k); } }
  const out = new Map(); const add = (i, j) => out.set(i * 1000 + j, [i, j]);
  for (const [k, list] of edges) { const n = nodes.get(k); add(n[2], n[3]); for (const k2 of list) { const m = nodes.get(k2); add((n[2] + m[2]) / 2, (n[3] + m[3]) / 2); } }
  for (const d of doors) { add(d.n[2], d.n[3]); for (const [i, j] of d.path) add(i, j); }
  return [...out.values()]; }
// mundo → célula local
export function cellOf(b, x, z) { const dx = x - b.x, dz = z - b.z; const lx = dx * b.cos - dz * b.sin, lz = dx * b.sin + dz * b.cos; return [Math.round(lx / BC), Math.round(lz / BC)]; }
export function toWorld(b, lx, lz) { return [b.x + lx * b.cos + lz * b.sin, b.z - lx * b.sin + lz * b.cos]; }
// pontos para soldados (salas, menos a de entrada) e para o loot
export function bunkerSpots(b, r) { const loot = [], npc = [];
  for (const q of b.rooms) { const n = q.kind === 'entry' ? 2 : q.kind === 'exit' ? 3 : 3; /* mais guardas: 2 na entrada, 3 na saída e em cada sala */ for (let k = 0; k < n; k++) { const i = q.i0 + 1 + Math.floor(r() * Math.max(1, q.i1 - q.i0 - 1)), j = q.j0 + 1 + Math.floor(r() * Math.max(1, q.j1 - q.j0 - 1)); const [x, z] = toWorld(b, i * BC + (r() - 0.5), j * BC + (r() - 0.5)); npc.push([x, z]); }
    // loot encostado nas duas paredes compridas (salas maiores = bem mais caixas e armários)
    const kinds = q.kind === 'lab' ? ['lab', 'medcab', 'lab', 'locker', 'medcab', 'lab', 'lab', 'medcab'] : q.kind === 'dorm' ? ['locker', 'wardrobe', 'night', 'locker', 'wardrobe', 'night', 'locker', 'crate', 'night', 'locker'] : q.kind === 'mil' ? ['milcrate', 'locker', 'milcrate', 'milcrate', 'locker', 'milcrate', 'crate', 'milcrate'] : q.kind === 'exit' ? ['locker', 'crate', 'locker', 'milcrate'] : [];
    const half = Math.ceil(kinds.length / 2); kinds.forEach((kd, n) => { const side = n < half ? -1 : 1, m = side < 0 ? n : n - half, cnt = side < 0 ? half : kinds.length - half; const along = q.i0 + (m + 1) * (q.i1 - q.i0 + 1) / (cnt + 1); const [x, z] = toWorld(b, (along - 0.5) * BC, (side > 0 ? q.j1 + 0.5 : q.j0 - 0.5) * BC - side * 0.7); loot.push({ x, z, kind: kd, rot: b.rot + (side > 0 ? Math.PI : 0) }); }); }
  const cors = []; for (const [k, kind] of b.cells) if (kind === 'cor') { const [i, j] = ijOf(k); if (j <= 7) continue; cors.push([i, j]); if (r() < 0.06) { const [x, z] = toWorld(b, i * BC + 0.9, j * BC + 0.9); loot.push({ x, z, kind: 'crate', rot: b.rot }); } }
  // guardas espalhados pelos corredores do labirinto
  for (let k = 0; k < Math.min(10, Math.floor(cors.length / 28) + 4) && cors.length; k++) { const [i, j] = cors[Math.floor(r() * cors.length)]; const [x, z] = toWorld(b, i * BC, j * BC); npc.push([x, z]); }
  return { loot, npc }; }
// placas com setas nos cruzamentos do labirinto: para cada destino, a seta aponta o caminho mais curto
export const SIGN_DEST = [['exit', 'Saída', 0x2ecc40], ['entry', 'Entrada', 0xe8e8e8], ['lab', 'Laboratório', 0x2f8cff], ['dorm', 'Alojamento', 0xffc61e], ['mil', 'Sala militar', 0xe0302a]];
export function bunkerSigns(b) { if (b._signs) return b._signs; const has = (i, j) => b.cells.has(i * 1000 + j), D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const dist = {}; for (const [kd] of SIGN_DEST) { const d = new Map(), qu = []; for (const [k, kind] of b.cells) if (kind === kd) { d.set(k, 0); qu.push(k); }
    for (let h = 0; h < qu.length; h++) { const k = qu[h], [i, j] = ijOf(k); for (const [di, dj] of D4) { const nk = (i + di) * 1000 + j + dj; if (!b.cells.has(nk) || d.has(nk)) continue; const nkd = b.cells.get(nk); if (nkd === 'shaft' || nkd === 'shaft2') continue; d.set(nk, d.get(k) + 1); qu.push(nk); } } dist[kd] = d; }
  const out = []; for (const [k, kind] of b.cells) { if (kind !== 'cor') continue; const [i, j] = ijOf(k); const opn = D4.filter(([di, dj]) => has(i + di, j + dj)); let w = null;
    if (opn.length === 3) w = D4.find(([di, dj]) => !has(i + di, j + dj)); /* cruzamento */
    else if (opn.length === 2 && opn[0][0] === -opn[1][0] && opn[0][1] === -opn[1][1] && opn.some(([di, dj]) => { const kd = b.cells.get((i + di) * 1000 + j + dj); return kd && kd !== 'cor' && kd !== 'shaft' && kd !== 'shaft2'; })) w = [-opn[0][1], opn[0][0]]; /* porta de sala: placa na parede do lado */
    if (!w) continue; const rt = [-w[1], w[0]]; const rows = [];
    for (const [kd, name, col] of SIGN_DEST) { const d = dist[kd]; if (!d.has(k)) continue; let best = null, bd = 1e9; for (const [di, dj] of opn) { const v = d.get((i + di) * 1000 + j + dj); if (v !== undefined && v < bd) { bd = v; best = [di, dj]; } } if (!best) continue;
      const arrow = best[0] === rt[0] && best[1] === rt[1] ? '→' : best[0] === -rt[0] && best[1] === -rt[1] ? '←' : '↓'; rows.push({ kd, name, col, arrow, dir: best }); }
    if (rows.length) out.push({ i, j, wall: w, rows }); }
  return (b._signs = out); }
const ijOf = (k) => { const j = ((k % 1000) + 1000) % 1000; const jj = j > 500 ? j - 1000 : j; return [Math.round((k - jj) / 1000), jj]; };

// ---------- malha e colisores (coordenadas locais: x, y absoluto, z) ----------
export function bunkerBuild(b, world) {
  const mb = new MeshBuilder(); const cols = []; const doors = []; const ladders = []; const r = rng(Math.floor(b.x * 13 + b.z * 7) >>> 0);
  const conc = hex(0x5a5650), concD = hex(0x3e3b37), concL = hex(0x76716a), floorC = hex(0x403c37), rust = hex(0x6a3e26), pipe = hex(0x4a4e52), steel = hex(0x7a7e84), wood = hex(0x6a4a2c), rail = hex(0x8a7a66);
  const B = (x, y, z, sx, sy, sz, c, f = 0.93) => { mb.setColor(c, f); mb.box(M(x, y + sy / 2, z), sx, sy, sz, c); };
  const col = (lx, lz, hx, hz, y0, y1, extra = {}) => { const [x, z] = toWorld(b, lx, lz); cols.push({ type: 'box', x, z, hx, hz, rot: b.rot, y0, y1, ...extra }); };
  const open = (i, j) => b.cells.has(i * 1000 + j); const kindAt = (i, j) => b.cells.get(i * 1000 + j); const y0 = b.y0, yc = y0 + BH;
  // pisos, tetos e paredes por célula
  for (const [k, kind] of b.cells) { const [i, j] = ijOf(k); const x = i * BC, z = j * BC; const shaft = kind === 'shaft' || kind === 'shaft2'; const top = kind === 'shaft' ? b.yE : kind === 'shaft2' ? b.yX : yc;
    B(x, y0 - 0.3, z, BC, 0.3, BC, shade(floorC, 0.92 + r() * 0.12)); col(x, z, BC / 2, BC / 2, y0 - 1, y0);
    if (!shaft) { B(x, yc, z, BC, 0.4, BC, concD); col(x, z, BC / 2, BC / 2, yc, yc + 0.6, { roof: true }); }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ni = i + di, nj = j + dj; const wx = x + di * BC / 2, wz = z + dj * BC / 2; const nb = kindAt(ni, nj); const nShaft = nb === 'shaft' || nb === 'shaft2';
      let yb, y1w; if (!nb) { yb = y0; y1w = top; } else if (shaft && !nShaft) { yb = yc; y1w = top; } else continue; // parede cheia contra a rocha; no poço, parede acima do teto do corredor
      const sx = di ? 0.5 : BC + 0.5, sz = dj ? 0.5 : BC + 0.5; B(wx, yb, wz, sx, y1w - yb, sz, shade(conc, 0.9 + r() * 0.15)); col(wx, wz, sx / 2, sz / 2, yb, y1w, { noClimb: true });
      if (!shaft && !nb) { B(wx - di * 0.27, y0, wz - dj * 0.27, di ? 0.04 : BC, 1.1, dj ? 0.04 : BC, concL); // faixa mais clara embaixo (como na foto)
        if (kind === 'cor') { B(wx - di * 0.4, yc - 0.55, wz - dj * 0.4, di ? 0.18 : BC, 0.18, dj ? 0.18 : BC, pipe, 0.5); if (r() < 0.3) B(wx - di * 0.4, yc - 0.9, wz - dj * 0.4, di ? 0.12 : BC, 0.12, dj ? 0.12 : BC, rust, 0.6); } } }
    // arco do teto nos corredores (nervuras) e trilho no chão
    if (kind === 'cor') { const ax = open(i - 1, j) || open(i + 1, j), az = open(i, j - 1) || open(i, j + 1); const along = ax && !az ? 'x' : 'z';
      for (const sd of [-1, 1]) { mb.setColor(conc, 0.93); if (along === 'z') mb.box(M(x + sd * 1.2, yc - 0.35, z, 0, 1, 0, sd * 0.6), 0.9, 0.25, 0.5, conc); else mb.box(M(x, yc - 0.35, z + sd * 1.2, 0, 1, -sd * 0.6, 0), 0.5, 0.25, 0.9, conc); }
      for (const o of [-0.36, 0.36]) { if (along === 'z') B(x + o, y0, z, 0.07, 0.06, BC, rail, 0.5); else B(x, y0, z + o, BC, 0.06, 0.07, rail, 0.5); }
      if (r() < 0.25) B(x, yc - 0.2, z, 0.5, 0.12, 0.25, hex(0x8a8a80), 0.5); // luminária apagada
      if (r() < 0.12) { const sx = (r() < 0.5 ? -1 : 1) * 1.05; const px = along === 'z' ? x + sx : x, pz = along === 'z' ? z : z + sx; mb.setColor(rust, 0.6); mb.cylinder(M(px, y0 + 0.45, pz), 0.3, 0.3, 0.9, 10, shade(rust, 0.8)); col(px, pz, 0.3, 0.3, y0, y0 + 0.9); } // barril
      if (r() < 0.08) { const sx = (r() < 0.5 ? -1 : 1) * 1.1; const px = along === 'z' ? x + sx : x, pz = along === 'z' ? z : z + sx; B(px, y0, pz, along === 'z' ? 0.15 : 1.2, 1.1, along === 'z' ? 1.2 : 0.15, wood, 0.8); } // palete encostado
      if (r() < 0.25) for (let q = 0; q < 3; q++) B(x + (r() - 0.5) * 2, y0, z + (r() - 0.5) * 2, 0.2 + r() * 0.4, 0.08 + r() * 0.12, 0.2 + r() * 0.4, shade(conc, 0.8 + r() * 0.3)); // entulho
    } }
  // móveis das salas
  for (const q of b.rooms) { const cx = (q.i0 + q.i1) / 2 * BC, cz = (q.j0 + q.j1) / 2 * BC, W2 = (q.i1 - q.i0 + 1) * BC, D2 = (q.j1 - q.j0 + 1) * BC;
    if (q.kind === 'dorm') { const frame = hex(0xc8ccd0); for (let k = 0; k < Math.floor(W2 / 2.2) - 1; k++) for (const sd of [-1, 1]) { const bx = q.i0 * BC - 1 + 1.6 + k * 2.2, bz = cz + sd * (D2 / 2 - 1.3); // beliches de ferro encostados nas paredes
        for (const yy of [0.35, 1.35]) { B(bx, y0 + yy, bz, 0.95, 0.08, 2.0, frame, 0.5); B(bx, y0 + yy + 0.08, bz, 0.85, 0.1, 1.9, hex(0x6a6a5a), 0.95); } for (const [u, v] of [[-0.45, -0.95], [0.45, -0.95], [-0.45, 0.95], [0.45, 0.95]]) B(bx + u, y0, bz + v, 0.05, 1.9, 0.05, frame, 0.5); col(bx, bz, 0.5, 1.0, y0, y0 + 1.9, { shotThru: true }); } } /* beliche: a bala passa pelos vãos (entre os colchões) */
    else if (q.kind === 'lab') { for (let k = 0; k < 2; k++) { const tx = cx + (k ? 1 : -1) * W2 * 0.22; B(tx, y0, cz, 1.2, 0.95, D2 * 0.5, hex(0xb8bcc0), 0.5); for (let n = 0; n < 4; n++) B(tx + (r() - 0.5) * 0.8, y0 + 0.95, cz + (r() - 0.5) * D2 * 0.4, 0.18, 0.25, 0.18, [hex(0x6ad0ff), hex(0x9ae06a), hex(0xe0e0e0)][n % 3], 0.1); col(tx, cz, 0.6, D2 * 0.25, y0, y0 + 0.95); }
      B(q.i1 * BC + 0.9, y0, cz, 0.6, 2.0, 2.4, hex(0x8a9098), 0.5); col(q.i1 * BC + 0.9, cz, 0.3, 1.2, y0, y0 + 2.0); }
    else if (q.kind === 'mil') { B(cx, y0, cz, 2.4, 0.85, 1.4, hex(0x4a5432), 0.85); B(cx, y0 + 0.85, cz, 0.6, 0.02, 0.4, hex(0xd8d0b0), 0.95); col(cx, cz, 1.2, 0.7, y0, y0 + 0.85); // mesa com mapa
      for (let k = 0; k < 3; k++) { const rx = q.i0 * BC - 0.9 + 0.3, rz = q.j0 * BC + 1 + k * 1.6; B(rx, y0, rz, 0.4, 1.8, 1.2, hex(0x3a4030), 0.6); for (let n = 0; n < 3; n++) B(rx + 0.1, y0 + 0.9, rz - 0.4 + n * 0.4, 0.06, 0.8, 0.08, hex(0x2a2a2a), 0.5); col(rx, rz, 0.2, 0.6, y0, y0 + 1.8); } }
    else if (q.kind === 'entry' || q.kind === 'exit') { for (let k = 0; k < 3; k++) B(cx + (r() - 0.5) * W2 * 0.6, y0, cz + (r() - 0.5) * D2 * 0.6, 0.7, 0.5, 0.5, hex(0x4a5432), 0.85); }
    // sinal pintado na parede
    B(cx, y0 + 2.2, q.j0 * BC - BC / 2 + 0.27, 1.6, 0.5, 0.02, hex(0xc8b040), 0.9); }
  // ---------- poço da entrada + fachada na encosta (porta de aço, paredes inclinadas, luz vermelha) ----------
  const portal = (si, sj, yS, dir, style) => { const sx = si * BC, sz = sj * BC; const fx = sx - dir[0] * BC * 1.5, fz = sz - dir[1] * BC * 1.5; // frente da casinha (porta)
    const ang = Math.atan2(dir[0], dir[1]); const L2 = (u, v) => [sx + u * Math.cos(ang) + v * Math.sin(ang), sz - u * Math.sin(ang) + v * Math.cos(ang)]; // u: lateral, v: para trás (−frente)
    const box = (u, y, v, wu, h, wv, c, f, collide = true, extra = {}) => { const [lx, lz] = L2(u, v); mb.setColor(c, f ?? 0.93); mb.box(M(lx, y + h / 2, lz, ang), wu, h, wv, c); if (collide) { const [x, z] = toWorld(b, lx, lz); cols.push({ type: 'box', x, z, hx: wu / 2, hz: wv / 2, rot: b.rot + ang, y0: y, y1: y + h, ...extra }); } };
    const H = 3.4, Wd = 12, Dp = 12, rg = (Wd / 2 - 1.5); // casinha 12×12 (piso em yS), poço 3×3 no meio
    box(0, yS - 0.4, -(1.5 + rg / 2), Wd, 0.4, rg, conc); box(0, yS - 0.4, 1.5 + rg / 2, Wd, 0.4, rg, conc); for (const su of [-1, 1]) box(su * (1.5 + rg / 2), yS - 0.4, 0, rg, 0.4, 3, conc); // piso em volta do buraco
    for (const su of [-1, 1]) box(su * (BC / 2 + 0.05), yS - 0.0, 0, 0.1, 1.0, BC, steel, 0.5, true, { noClimb: true }); box(0, yS, BC / 2 + 0.05, BC, 1.0, 0.1, steel, 0.5); // guarda-corpo do poço (frente fica livre p/ a escada)
    for (const su of [-1, 1]) box(su * (Wd / 2 - 0.3), yS, 0, 0.6, H, Dp, style === 'exit' ? concD : conc, 0.93, true, { noClimb: true }); box(0, yS, Dp / 2 - 0.3, Wd, H, 0.6, conc, 0.93, true, { noClimb: true });
    box(0, yS + H, 0, Wd + 1.2, 0.6, Dp + 1.2, concD, 0.93, true, { roof: true }); // laje
    for (const su of [-1, 1]) box(su * (Wd / 4 + 0.7), yS, -Dp / 2 + 0.3, Wd / 2 - 1.4, H, 0.6, conc, 0.93, true, { noClimb: true }); box(0, yS + 2.3, -Dp / 2 + 0.3, 2.8, H - 2.3, 0.6, conc); // fachada com vão da porta
    if (style === 'entry') { box(0, yS + H, -Dp / 2 - 0.2, Wd + 2, 1.4, 1.2, concD, 0.93, true, { noClimb: true }); // viga grossa da fachada
      for (const su of [-1, 1]) for (const [v, h] of [[-Dp / 2 - 2, 3.2], [-Dp / 2 - 5, 2.2], [-Dp / 2 - 8, 1.2]]) box(su * 3.4, yS - 0.5, v, 0.9, h + 0.5, 3, conc, 0.93, true, { noClimb: true }); // muros de arrimo descendo (como na foto)
      box(0, yS - 0.05, -Dp / 2 - 4, 4.2, 0.12, 8, concL, 0.93, false); for (const su of [-0.36, 0.36]) box(su, yS + 0.07, -Dp / 2 - 4, 0.07, 0.05, 8, rail, 0.5, false); // rampa com trilho
      { const [lx, lz] = L2(0.9, -Dp / 2 - 0.05); b.redLight = toWorld(b, lx, lz).concat([yS + 2.5]); mb.setColor(hex(0xff2020), 0.0); mb.box(M(lx, yS + 2.45, lz, ang), 0.25, 0.12, 0.12, hex(0xff3030)); } }
    else { for (const su of [-1, 1]) { const [lx, lz] = L2(su * 2.2, -Dp / 2 - 2.6); mb.setColor(conc, 0.93); mb.box(M(lx, yS + 0.6, lz, ang, 1, 0, 0), 0.8, 1.6, 5, conc); const [x, z] = toWorld(b, lx, lz); cols.push({ type: 'box', x, z, hx: 0.4, hz: 2.5, rot: b.rot + ang, y0: yS - 1, y1: yS + 1.4, noClimb: true }); } // muretas da saída
      const grass = hex(0x6a7a3a); mb.setColor(grass, 0.95); mb.rock(M(sx, yS + H + 0.2, sz), 5.2, 1.3, 0.15, grass, r); } // morrinho de terra por cima
    // porta de aço (articulada) no vão
    { const [hl, hz] = L2(-1.4, -Dp / 2 + 0.3); const [wx, wz] = toWorld(b, hl, hz); const ent = style === 'entry' && BK_COLORS[b.idx] !== undefined; const yc = b.rot + ang; /* abre PRA FORA: escolhe o lado em que a folha gira para o lado da rampa */ const [ox, oz] = toWorld(b, ...L2(-1.4, -Dp / 2 - 4)); const ux = ox - wx, uz = oz - wz; let yo = yc - Math.PI / 2 * 0.95; const yo2 = yc + Math.PI / 2 * 0.95; if (Math.cos(yo2) * ux - Math.sin(yo2) * uz > Math.cos(yo) * ux - Math.sin(yo) * uz) yo = yo2;
      doors.push({ x: wx, z: wz, y: yS, w: 1.4 * 2, h: 2.2, yawC: yc, yawO: yo, color: hex(ent ? BK_COLORS[b.idx] : 0x6a6e74), bunker: true, bkIdx: ent ? b.idx : undefined }); }
    // leitor de cartão na parede, do lado direito da porta de entrada (faixa na cor do cartão)
    if (style === 'entry') { const kc = hex(BK_COLORS[b.idx] ?? 0x888888); const [lx, lz] = L2(2.15, -Dp / 2 - 0.06); mb.setColor(hex(0x2a2c30), 0.6); mb.box(M(lx, yS + 1.35, lz, ang), 0.34, 0.5, 0.1, hex(0x2a2c30)); const [l2, z2] = L2(2.15, -Dp / 2 - 0.12);
      mb.setColor(kc, 0.3); mb.box(M(l2, yS + 1.5, z2, ang), 0.26, 0.06, 0.03, kc); mb.setColor(hex(0x101418), 0.3); mb.box(M(l2, yS + 1.3, z2, ang), 0.08, 0.2, 0.03, hex(0x101418)); mb.setColor(hex(0x40ff70), 0.0); mb.box(M(l2 , yS + 1.62, z2, ang), 0.05, 0.03, 0.03, hex(0x40ff70));
      const [rx, rz] = toWorld(b, lx, lz); b.reader = [rx, yS + 1.35, rz]; }
    // escada de mão no poço (encostada na parede da frente do poço, virada para trás)
    { const [lx, lz] = L2(0, -BC / 2 + 0.3); const [x, z] = toWorld(b, lx, lz); const [ex2, ez2] = toWorld(b, ...L2(0, -BC / 2 - 0.9)); const n = [Math.sin(b.rot + ang + Math.PI) * -1, Math.cos(b.rot + ang + Math.PI) * -1]; ladders.push({ x, z, nx: n[0], nz: n[1], y0, y1: yS, ex: ex2, ez: ez2 });
      for (let k = 0; k < Math.ceil((yS - y0) / 0.3); k++) { mb.setColor(steel, 0.5); mb.box(M(lx, y0 + 0.3 + k * 0.3, lz, ang), 0.5, 0.04, 0.05, steel); } for (const su of [-0.25, 0.25]) { const [ux, uz] = L2(su, -BC / 2 + 0.3); mb.box(M(ux, (y0 + yS) / 2, uz, ang), 0.05, yS - y0, 0.05, steel); } } };
  portal(0, 1, b.yE, [0, 1], 'entry'); portal(b.exit.i, b.exit.j, b.yX, [-b.exit.dir[0], -b.exit.dir[1]], 'exit');
  // pele na superfície: deixa andar por cima da montanha normalmente (o terreno "de verdade" do bunker é o piso)
  for (const [k, kind] of b.cells) { if (kind === 'shaft' || kind === 'shaft2') continue; const [i, j] = ijOf(k); for (const [u, v] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]]) { const [x, z] = toWorld(b, i * BC + u, j * BC + v); const h = world._terrainH(x, z); cols.push({ type: 'box', x, z, hx: 0.76, hz: 0.76, rot: b.rot, y0: h - 1.2, y1: h, skin: true }); } }
    // placas: chapa escura com uma linha por destino (quadrado da cor + seta branca)
  for (const sg of bunkerSigns(b)) { const [wi, wj] = sg.wall, rt = [-wj, wi]; const off = BC / 2 - 0.29; const cx = sg.i * BC + wi * off, cz = sg.j * BC + wj * off; const n = sg.rows.length, H = 0.26, top = y0 + 1.55 + n * H / 2;
    const P = (u, v, w = 0) => [cx + rt[0] * u - wi * w, top - v, cz + rt[1] * u - wj * w]; const BX = (u, v, w, su, sv, c) => { const [x, y, z] = P(u, v, w); B(x, y - sv / 2, z, rt[0] ? su : 0.04, sv, rt[0] ? 0.04 : su, c, 0.6); };
    BX(0, n * H / 2 + 0.03, 0, 1.0, n * H + 0.08, hex(0x1b1d20)); BX(0, -0.04, 0.005, 0.9, 0.025, hex(0xd8c040));
    sg.rows.forEach((rw, q) => { const v = q * H + H / 2 + 0.02; BX(-0.34, v, 0.03, 0.16, 0.16, hex(rw.col));
      const W = hex(0xf2f2f2); if (rw.arrow === '↓') { BX(0.12, v - 0.04, 0.03, 0.05, 0.14, W); BX(0.12, v + 0.05, 0.03, 0.17, 0.04, W); BX(0.12, v + 0.085, 0.03, 0.09, 0.035, W); }
      else { const sgn = rw.arrow === '→' ? 1 : -1; BX(0.08 - sgn * 0.03, v, 0.03, 0.3, 0.05, W); BX(0.08 + sgn * 0.13, v, 0.03, 0.05, 0.17, W); BX(0.08 + sgn * 0.17, v, 0.03, 0.04, 0.09, W); } }); }
  return { data: mb.build(), cols, doors, ladders };
}
