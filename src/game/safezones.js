// Áreas Safe: duas clareiras dentro da mata fechada (raio 100 m), cercadas por paliçada alta de madeira com 4 saídas e
// carros destruídos em volta (cobertura). Lá dentro: ninguém saca arma (guarda ao entrar), árvores e construções protegidas,
// fogueira de pedra com fogo eterno (só para assar carne), barril de água potável infinito, cabana do mercador com balcão,
// armários de vestiário (os mesmos nas duas Safes), caixa eletrônico (sacar, depositar, transferir) o Arthur (Safe Sul, motorhome) e a Helena (Safe Norte, barraca) dão as missões. Nenhuma criatura nasce ou fica lá dentro.
import { MeshBuilder, M, hex, shade } from '../engine/mesh.js';
import { mat4, rng } from '../engine/math.js';
import { ITEMS, RECIPES } from './items.js';
import { GUNS } from './weapons.js';
import { TOXIC, HALF, TILES } from './world.js';
import { fmtSaldo } from './plant.js';
import { rollStock } from './merchants.js';
import * as FIRE from './campfire.js';

export const SAFE_R = 52; const GATE = 12, WALL_H = 5.5, LEAF = GATE - 0.4, LOCK_FREE = 32, LOCK_ALL = 80;
const WEAPON_TOOLS = new Set(['gun', 'grenade', 'knife', 'spear', 'remote']);
export const isWeapon = (id) => !!id && (!!GUNS[id] || (ITEMS[id] && WEAPON_TOOLS.has(ITEMS[id].tool)) || /^(c4|molotov|gren_|mine)/.test(id));
// lugares locais (x para a direita, z para a frente) de cada coisa na Safe
const L = { fire: [0, 14.2], barrel: [3.6, 15.4], cabin: [999, 999], counter: -1.4, merch: [12, -3.1], quest: [-12.5, -1.0], lockers: [0, 7.72], atm: [8, -5], van: [13, 14.5], tent: [-11, 3], ruins: [999, 999] }; /* galpão no meio da Safe: mercador e missões dentro dele */ // mini cidade: praça no meio, anel de rua (r 19) e 4 ruas até os portões
const RING = 24, ROAD_W = 6.5, GEN_R = 100; // GEN_R: raio antigo, só para escolher o lugar (a Safe continua no mesmo ponto do mapa)

export class SafeZones {
  constructor(g) { this.g = g; this.key = 'safes'; g.safes = this; this.list = null; this.cols = []; this.locker = new Array(LOCK_FREE).fill(null); this._lockLoad(); this.inside = false;
    g.regSave('safes', { save: () => ({ locker: (this._lockSave(), this.locker), fire: Object.fromEntries((this.list || []).filter((S) => S.fireP && S.fireP.data).map((S) => [S.id, S.fireP.data])) }), load: (d) => { this._fireSave = (d && d.fire) || {}; for (const S of this.list || []) S.fireP = null; if (!this._lockLocal) { this.locker = this._lockFit(d && Array.isArray(d.locker) ? d.locker : []); this._lockSave(); } } }); /* armário antigo do mundo vira o do jogador uma vez */
    g.regInteract((p) => this._targets(p)); }
  // ---------- lugar (determinístico pela semente do mundo) ----------
  _gen() { const g = this.g, w = g.world; if (!w || this._w === w) return; this._w = w; this._clear(); const r = rng((w.seed || 7) * 31 + 9001); const out = [];
    for (let t = 0; t < 6000 && out.length < 2; t++) { const x = (r() * 2 - 1) * HALF * 0.8, z = (r() * 2 - 1) * HALF * 0.8; if (Math.hypot(x - TOXIC.x, z - TOXIC.z) < TOXIC.r + 500) continue; if (w.biome && w.biome(x, z) !== 'forest' && t < 4000) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 2600)) continue; if (w.siteAt && w.siteAt(x, z, GEN_R + 80)) continue; if (w.inLake && w.inLake(x, z, GEN_R + 20)) continue;
      let lo = 1e9, hi = -1e9, ok = true; for (let k = 0; k < 24 && ok; k++) { const a = k / 24 * 6.283, d = k % 2 ? GEN_R + 12 : GEN_R * 0.5; const h = w.baseHeight(x + Math.cos(a) * d, z + Math.sin(a) * d); if (h < 3 || h > 80) ok = false; lo = Math.min(lo, h); hi = Math.max(hi, h); }
      const hc = w.baseHeight(x, z); if (!ok || hi - lo > 9 || hc < 3) continue; out.push({ x, z, y: hc, rot: r() * 6.283, name: out.length ? 'Safe Leste' : 'Safe Oeste', id: out.length }); }
    if (out.length === 2) { const [a, b] = out[0].z <= out[1].z ? [out[0], out[1]] : [out[1], out[0]]; a.name = 'Safe Norte'; a.side = 'N'; b.name = 'Safe Sul'; b.side = 'S'; } /* norte = z menor (topo do mapa) */
    this.list = out; for (const S of out) { S.c = Math.cos(S.rot); S.s = Math.sin(S.rot); S.stock = rollStock(rng((w.seed || 7) + S.id * 77)); S.merchant = { name: `Mercador da ${S.name}`, stock: S.stock, safe: true }; this._addCols(S); }
    this._fellT = 0; }
  W(S, lx, lz) { return [S.x + lx * S.c + lz * S.s, S.z - lx * S.s + lz * S.c]; }
  L(S, x, z) { const dx = x - S.x, dz = z - S.z; return [dx * S.c - dz * S.s, dx * S.s + dz * S.c]; }
  y(S, lx, lz) { const [x, z] = this.W(S, lx, lz); return this.g.world.height(x, z); }
  at(p) { if (!this.list) return null; for (const S of this.list) if (Math.abs(p[0] - S.x) < SAFE_R && Math.abs(p[2] - S.z) < SAFE_R && Math.hypot(p[0] - S.x, p[2] - S.z) < SAFE_R) return S; return null; }
  inSafe(p) { return !!this.at(p); }
  arthurSpot() { if (!this.list || !this.list.length) return null; const b = this.list.find((S) => S.side === 'S') || this.list[0]; const [x, z] = this.W(b, L.quest[0], L.quest[1]); return [x, z, b.rot, b]; } /* Arthur: dentro do galpão da Safe Sul, do lado oposto ao mercador */
  questSpot2() { if (!this.list || this.list.length < 2) return null; const b = this.list.find((S) => S.side === 'N'); if (!b) return null; const [x, z] = this.W(b, L.quest[0], L.quest[1]); return [x, z, b.rot + Math.PI / 2, b]; } /* Helena: dentro do galpão da Safe Norte, do lado oposto ao mercador */
  // ---------- colisores ----------
  _clear() { for (const c of this.cols) this.g.physics.remove(c); this.cols = []; }
  _box(S, lx, lz, hx, hz, y0, y1, turn = 0, ex = {}) { const [x, z] = this.W(S, lx, lz), y = this.y(S, lx, lz); this.cols.push(this.g.physics.add({ type: 'box', x, z, hx, hz, rot: S.rot + turn, y0: y + y0, y1: y + y1, noClimb: true, ...ex })); }
  _gates() { return [0, Math.PI / 2, Math.PI, Math.PI * 1.5]; }
  _ring(S, fn) { const n = 148; for (let k = 0; k < n; k++) { const a = (k + 0.5) / n * Math.PI * 2; const gap = this._gates().some((q) => Math.abs(Math.atan2(Math.sin(a - q), Math.cos(a - q))) * SAFE_R < GATE + 1.3); if (gap) continue; fn(a, 2 * SAFE_R * Math.sin(Math.PI / n) + 0.15); } }
  // chão nivelado sob o galpão da Safe (o piso fica colado no chão, sem degrau)
  _pad(S) { const w = this.g.world, y = w.height(S.x, S.z); (w.pads || (w.pads = [])).push({ x: S.x, z: S.z, y: y - 0.04, R: 30 }); this._repad(S); }
  // reconstrói o chão (malha do terreno) em volta da Safe: o piso do galpão fica colado no chão mesmo se o terreno já tinha carregado antes
  _repad(S) { const w = this.g.world; const ks = new Set(); for (let dx = -48; dx <= 48; dx += 16) for (let dz = -48; dz <= 48; dz += 16) { const [i, j] = w.tileAt(S.x + dx, S.z + dz); ks.add(j * TILES + i); } for (const k of ks) w.refreshTile && w.refreshTile(k); w._lt = null; if (this.g.stream) this.g.stream._htDirty = true; }
  _addCols(S) { this._pad(S); this._ring(S, (a, len) => this._box(S, Math.sin(a) * SAFE_R, Math.cos(a) * SAFE_R, len / 2, 0.35, -1, WALL_H, a)); /* muro fechando em volta (tangente) */
    for (const q of this._gates()) for (const sd of [-1, 1]) { const ax = q + sd * (GATE + 0.6) / SAFE_R; this._box(S, Math.sin(ax) * SAFE_R, Math.cos(ax) * SAFE_R, 0.6, 0.6, -1, WALL_H + 4); const ox = Math.sin(q) * SAFE_R + Math.cos(q) * sd * (GATE - 0.2), oz = Math.cos(q) * SAFE_R - Math.sin(q) * sd * (GATE - 0.2); this._box(S, ox + Math.sin(q) * LEAF / 2, oz + Math.cos(q) * LEAF / 2, 0.15, LEAF / 2, -1, WALL_H, q); } /* portões enormes abertos (folhas viradas para fora) */
    if (this.g.galpoes) this.g.galpoes.addSafe(S, 0, 0, 0); /* galpão (sem portas, com calçada) no lugar da cabana */
    this._box(S, L.lockers[0], L.lockers[1], 13.1, 0.32, -0.5, 3.1); /* parede de armários no fundo do galpão */ this._box(S, L.atm[0], L.atm[1] - 0.2, 0.45, 0.35, -0.5, 1.9); this._box(S, L.barrel[0], L.barrel[1], 0.45, 0.45, -0.5, 1.1);
    for (const H of this._houses(S)) this._box(S, H.x, H.z, H.w / 2, H.d / 2, -1, H.h + 2.2, H.yaw); /* casas de enfeite: maciças, não dá para entrar */
    this._box(S, L.tent[0], L.tent[1], 1.6, 1.4, -0.5, 1.8);
    for (const [a, d, t] of this._wrecks(S)) this._box(S, Math.sin(a) * d, Math.cos(a) * d, 2.1, 0.95, -0.5, 1.5, t); }
  // casas de enfeite: 3 por quarteirão (entre as ruas), viradas para a praça
  _houses(S) { if (S._houses) return S._houses; const r = rng((S.x | 0) * 5 + (S.z | 0) * 3 + 11), out = [];
    for (let k = 0; k < 4; k++) { const q0 = Math.PI / 4 + k * Math.PI / 2; for (const [da, rr] of [[-0.36, 34], [0.36, 34], [0, 44]]) { const a = q0 + da, x = Math.sin(a) * rr, z = Math.cos(a) * rr;
        out.push({ x, z, yaw: a + Math.PI, w: 7 + r() * 2.5, d: 6 + r() * 2, h: 2.9 + r() * 0.9, wall: [0xd8cfb8, 0xb8c8d0, 0xd8b8a0, 0xc8d4b0, 0xe0d8d0, 0xa8b8c8][Math.floor(r() * 6)], roof: [0x7a3a2a, 0x4a4a52, 0x5a3a2a, 0x3a4a5a][Math.floor(r() * 4)], two: r() < 0.3 }); } }
    return (S._houses = out); }
  _townMesh(S) { if (S.town) return S.town; const mb = new MeshBuilder(), hy = (lx, lz) => this.y(S, lx, lz) - S.y; const asf = hex(0x3c3d40), line = hex(0xd8c050), curb = hex(0x8a8a86);
    const quad = (a, b, c, d, col, f = 0.7, up = false) => { if (up) { const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); if (ny < 0) { const t = b; b = d; d = t; } } mb.setColor(col, f); mb.flatTri(a, b, c, col); mb.flatTri(a, c, d, col); }; /* up: chão (rua) sempre virado para cima */
    const P = (lx, lz, up = 0.05) => [lx, hy(lx, lz) + up, lz];
    // anel em volta da praça
    const N = 72; for (let i = 0; i < N; i++) { const a0 = i / N * 6.283, a1 = (i + 1) / N * 6.283, ri = RING - ROAD_W / 2, ro = RING + ROAD_W / 2; const p = (a, r) => P(Math.sin(a) * r, Math.cos(a) * r);
      quad(p(a0, ri), p(a1, ri), p(a1, ro), p(a0, ro), asf, 0.7, true); quad(p(a0, ri - 0.4, 0.09), p(a1, ri - 0.4, 0.09), p(a1, ri, 0.09), p(a0, ri, 0.09), curb, 0.7, true); if (i % 2) { const rm = RING; const pl = (a, r) => P(Math.sin(a) * r, Math.cos(a) * r, 0.07); quad(pl(a0, rm - 0.08), pl(a0 + 0.04, rm - 0.08), pl(a0 + 0.04, rm + 0.08), pl(a0, rm + 0.08), line, 0.4, true); } }
    // 4 ruas até os portões
    for (const q of this._gates()) { const ux = Math.sin(q), uz = Math.cos(q), vx = Math.cos(q), vz = -Math.sin(q), hw = ROAD_W / 2; for (let t = RING + ROAD_W / 2 - 0.3; t < SAFE_R + 3; t += 2) { const t1 = Math.min(SAFE_R + 3, t + 2); const pt = (tt, ss) => P(ux * tt + vx * ss, uz * tt + vz * ss);
        quad(pt(t, -hw), pt(t, hw), pt(t1, hw), pt(t1, -hw), asf, 0.7, true); if (Math.floor(t / 2) % 2) { const pl = (tt, ss) => P(ux * tt + vx * ss, uz * tt + vz * ss, 0.07); quad(pl(t, -0.08), pl(t, 0.08), pl(t + 1, 0.08), pl(t + 1, -0.08), line, 0.4, true); } } }
    // casas
    for (const H of this._houses(S)) { const c = Math.cos(H.yaw), sn = Math.sin(H.yaw); const Wp = (x, z) => [H.x + x * c + z * sn, H.z - x * sn + z * c]; let base = 1e9; for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [lx, lz] = Wp(x * H.w / 2, z * H.d / 2); base = Math.min(base, hy(lx, lz)); }
      const wall = hex(H.wall), roof = hex(H.roof), trim = shade(wall, 0.75), glass = hex(0x2a3440), door = hex(0x5a3a24), hh = H.two ? H.h * 1.75 : H.h, T = (x, y, z) => { const [lx, lz] = Wp(x, z); return [lx, base + y, lz]; };
      const box = (x, y, z, w, h, d, col, f = 0.8) => { const xs = [x - w / 2, x + w / 2], ys = [y, y + h], zs = [z - d / 2, z + d / 2]; const v = (i, j, k) => T(xs[i], ys[j], zs[k]);
        quad(v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1), col, f); quad(v(1, 0, 0), v(0, 0, 0), v(0, 1, 0), v(1, 1, 0), col, f); quad(v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0), col, f); quad(v(1, 0, 1), v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), col, f); quad(v(0, 1, 1), v(1, 1, 1), v(1, 1, 0), v(0, 1, 0), col, f); };
      box(0, -1.5, 0, H.w + 0.3, 1.7, H.d + 0.3, hex(0x8a8580), 0.9); box(0, 0.2, 0, H.w, hh, H.d, wall);
      box(0, 0.2 + hh, 0, H.w + 0.25, 0.18, H.d + 0.25, trim);
      // telhado de duas águas
      { const y0 = 0.38 + hh, rh = 1.6, ov = 0.45, x0 = -H.w / 2 - ov, x1 = H.w / 2 + ov, z0 = -H.d / 2 - ov, z1 = H.d / 2 + ov; quad(T(x0, y0, z1), T(x1, y0, z1), T(x1, y0 + rh, 0), T(x0, y0 + rh, 0), roof, 0.85); quad(T(x1, y0, z0), T(x0, y0, z0), T(x0, y0 + rh, 0), T(x1, y0 + rh, 0), roof, 0.85);
        for (const sx of [-1, 1]) { const x = sx * H.w / 2; mb.setColor(wall, 0.8); const a = T(x, y0, -H.d / 2), b = T(x, y0, H.d / 2), cc = T(x, y0 + rh * (H.d / 2) / (H.d / 2 + ov), 0); if (sx > 0) mb.flatTri(a, cc, b, wall); else mb.flatTri(b, cc, a, wall); } }
      // porta (sempre fechada) e janelas na frente (+z) e nos lados
      box(0, 0.2, H.d / 2 + 0.01, 1.1, 2.1, 0.08, door, 0.7); box(0.35, 1.2, H.d / 2 + 0.06, 0.08, 0.08, 0.06, hex(0xc8a040), 0.3); box(0, 0.2, H.d / 2 + 0.9, 2.2, 0.15, 1.6, hex(0x9a948c), 0.9);
      for (const fl of H.two ? [0, 1] : [0]) { const y = 1.1 + fl * H.h * 0.8; for (const x of [-H.w / 2 + 1.4, H.w / 2 - 1.4]) { box(x, y, H.d / 2 + 0.01, 1.2, 1.0, 0.06, glass, 0.15); box(x, y - 0.08, H.d / 2 + 0.06, 1.4, 0.08, 0.15, trim); }
        for (const sx of [-1, 1]) { box(sx * (H.w / 2 + 0.01), y, 0, 0.06, 1.0, 1.2, glass, 0.15); } } }
    return (S.town = this.g.renderer.createMesh(mb.build())); }
  _ruinParts() { return [[0, 0, 3, 0.15, 2.2], [-3, 2.5, 0.15, 2.5, 3.0], [3, 3, 0.15, 1.6, 1.2], [0, 5.5, 1.8, 0.15, 1.6]]; }
  _wrecks(S) { const r = rng((S.x | 0) * 13 + (S.z | 0)); const out = []; for (let k = 0; k < 14; k++) { let a = (k + 0.5) / 14 * Math.PI * 2; if (this._gates().some((q) => Math.abs(Math.atan2(Math.sin(a - q), Math.cos(a - q))) < 0.12)) a += 0.18; out.push([a, SAFE_R + 9 + r() * 10, r() * 3]); } return out; }
  // ---------- malhas ----------
  _mesh() { if (this.M) return this.M; const R = this.g.renderer, b = (f) => R.createMesh(f());
    const log = hex(0x6a4a2c), logD = shade(log, 0.75), stone = hex(0x7a7672), wood = hex(0x8a6a44), roof = hex(0x5a3a26), met = hex(0x6a6e72);
    this.M = {
      gate: b(() => { const mb = new MeshBuilder(); const GH = WALL_H + 4; mb.setColor(logD, 0.85); for (const sd of [-1, 1]) { mb.cylinder(M(sd * (GATE + 0.6), (GH - 3) / 2, 0), 0.6, 0.66, GH + 3, 8, logD); mb.cylinder(M(sd * (GATE + 0.6), GH + 0.35, 0), 0.05, 0.62, 0.7, 8, logD); } mb.setColor(log, 0.85); mb.box(M(0, GH - 0.6, 0), GATE * 2 + 2.8, 0.9, 0.9, log); mb.box(M(0, GH - 1.6, 0), GATE * 2 + 1.6, 0.35, 0.6, logD); mb.setColor(hex(0xe8c84a), 0.6); mb.box(M(0, GH - 0.6, 0.47), 6, 0.6, 0.04, hex(0xe8c84a)); mb.box(M(0, GH - 0.6, -0.47), 6, 0.6, 0.04, hex(0xe8c84a)); return mb.build(); }),
      leaf: b(() => { const mb = new MeshBuilder(); const n = Math.round(LEAF / 0.58); mb.setColor(log, 0.85); for (let i = 0; i < n; i++) mb.box(M(-LEAF / 2 + 0.29 + i * 0.58, WALL_H / 2 - 0.6, 0), 0.5, WALL_H + 0.4, 0.22, i % 2 ? log : logD); mb.setColor(logD, 0.85); for (const y of [0.8, WALL_H / 2, WALL_H - 1.0]) mb.box(M(0, y, 0.15), LEAF, 0.3, 0.1, logD); const ang = Math.atan2(LEAF - 0.6, WALL_H - 1.8); mb.box(mat4.mul(mat4.create(), M(0, WALL_H / 2 - 0.1, 0.17), M(0, 0, 0, 0, 1, 0, ang)), 0.3, Math.hypot(LEAF - 0.6, WALL_H - 1.8), 0.1, logD); return mb.build(); }),
      fire: b(() => { const mb = new MeshBuilder(); mb.setColor(stone, 0.9); for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; mb.roundBox(M(Math.sin(a) * 0.75, 0.18, Math.cos(a) * 0.75, a), 0.42, 0.36, 0.34, k % 2 ? stone : shade(stone, 0.8), 0.08, 1); } mb.setColor(hex(0x2a1a10), 0.9); for (let k = 0; k < 4; k++) mb.cylinder(mat4.mul(mat4.create(), M(0, 0.22, 0, k * 0.8), M(0, 0, 0, 0, 1, 0, Math.PI / 2 - 0.3)), 0.07, 0.07, 1.1, 6, hex(0x2a1a10)); mb.setColor(met, 0.5); mb.box(M(0, 0.75, 0), 1.3, 0.04, 0.9, met); for (const sx of [-0.7, 0.7]) mb.box(M(sx, 0.4, 0), 0.05, 0.8, 0.05, met); return mb.build(); }),
      flame: b(() => { const mb = new MeshBuilder(); mb.setColor(hex(0xff8a20), 0.02); mb.cylinder(M(0, 0.45, 0), 0.02, 0.32, 0.55, 7, hex(0xff8a20)); mb.setColor(hex(0xffd040), 0.02); mb.cylinder(M(0.05, 0.4, 0.05), 0.01, 0.18, 0.4, 6, hex(0xffd040)); return mb.build(); }),
      barrel: b(() => { const mb = new MeshBuilder(); const bl = hex(0x2a5a8a); mb.setColor(bl, 0.6); mb.cylinder(M(0, 0.5, 0), 0.42, 0.42, 1.0, 14, bl); mb.setColor(met, 0.5); for (const y of [0.2, 0.8]) mb.cylinder(M(0, y, 0), 0.44, 0.44, 0.05, 14, met); mb.box(M(0.42, 0.45, 0), 0.18, 0.05, 0.05, met); mb.box(M(0.5, 0.4, 0), 0.04, 0.1, 0.04, met); return mb.build(); }),
      cabin: b(() => { const mb = new MeshBuilder(); mb.setColor(wood, 0.85); mb.box(M(0, 1.6, -3), 8.3, 3.2, 0.3, wood); for (const sx of [-1, 1]) mb.box(M(sx * 4, 1.6, 0), 0.3, 3.2, 6, wood); mb.setColor(roof, 0.8); for (const sz of [-1, 1]) mb.box(mat4.mul(mat4.create(), M(0, 3.6, sz * 1.7), M(0, 0, 0, 0, 1, sz * 0.32, 0)), 9, 0.2, 3.9, roof);
        mb.setColor(shade(wood, 0.8), 0.8); mb.box(M(0, 0.55, 3.1), 8, 1.1, 0.6, shade(wood, 0.8)); mb.box(M(0, 1.12, 3.1), 8.2, 0.06, 0.8, shade(wood, 0.6)); mb.setColor(hex(0x4a3a2a), 0.8); mb.box(M(0, 0.04, 0), 8, 0.08, 6, hex(0x4a3a2a));
        mb.setColor(hex(0x8a7a5a), 0.8); for (let i = 0; i < 3; i++) mb.box(M(-2.4 + i * 2.4, 1.6 + (i % 2) * 0.6, -2.7), 2, 0.06, 0.45, hex(0x8a7a5a)); mb.setColor(hex(0xe0c060), 0.4); mb.box(M(0, 3.05, 3.05), 3.2, 0.5, 0.06, hex(0xe0c060)); return mb.build(); }),
      lockers: b(() => { const mb = new MeshBuilder(); const C = [hex(0x4a6a8a), hex(0x52728f), hex(0x44647f)], d = hex(0x2a3a4a), met = hex(0xc0c0c0); /* parede inteira de armários (26 portas) */
        for (let i = 0; i < 26; i++) { const x = -12.5 + i, c = C[i % 3]; mb.setColor(c, 0.4); mb.box(M(x, 1.5, 0), 0.96, 3.0, 0.6, c); mb.setColor(d, 0.4); for (const y of [2.6, 2.5, 2.4, 1.1, 1.0]) mb.box(M(x, y, 0.305), 0.55, 0.03, 0.01, d); mb.box(M(x, 1.5, 0.305), 0.02, 2.9, 0.01, d); mb.setColor(met, 0.3); mb.box(M(x + 0.34, 1.45, 0.32), 0.04, 0.2, 0.03, met); mb.setColor(hex(0xe0e0e0), 0.6); mb.box(M(x - 0.2, 2.8, 0.31), 0.22, 0.1, 0.01, hex(0xe0e0e0)); }
        mb.setColor(hex(0x2e3a46), 0.5); mb.box(M(0, 3.04, 0), 26.1, 0.08, 0.66, hex(0x2e3a46)); mb.box(M(0, 0.05, 0.05), 26.1, 0.1, 0.62, hex(0x22282e)); return mb.build(); }),
      atm: b(() => { const mb = new MeshBuilder(); const c = hex(0x3a3e44); mb.setColor(c, 0.4); mb.box(M(0, 0.95, 0), 0.9, 1.9, 0.7, c); mb.setColor(hex(0x2a8ac8), 0.1); mb.box(M(0, 1.35, 0.36), 0.5, 0.36, 0.02, hex(0x2a8ac8)); mb.setColor(hex(0x1a1a1a), 0.4); mb.box(M(0, 1.0, 0.38), 0.4, 0.05, 0.1, hex(0x1a1a1a)); mb.setColor(hex(0x2fa84a), 0.3); mb.box(M(0, 1.8, 0.36), 0.8, 0.16, 0.02, hex(0x2fa84a)); return mb.build(); }),
      tent: b(() => { const mb = new MeshBuilder(); const t = hex(0x5a6a3a); mb.setColor(t, 0.9); for (const s of [-1, 1]) mb.box(mat4.mul(mat4.create(), M(s * 0.8, 0.9, 0), M(0, 0, 0, 0, 1, 0, s * 0.72)), 0.06, 2.3, 2.8, t); mb.setColor(hex(0x3a2a1a), 0.8); mb.cylinder(M(0, 0.9, 1.4), 0.04, 0.04, 1.8, 6, hex(0x3a2a1a)); return mb.build(); }),
      ruins: b(() => { const mb = new MeshBuilder(); const br = hex(0x9a5a3e); for (const [x, z, hx, hz, h] of this._ruinParts()) { mb.setColor(br, 0.9); mb.box(M(x, h / 2, z), hx * 2, h, hz * 2, br); for (let k = 0; k < 3; k++) mb.box(M(x + (k - 1) * hx * 0.6, h + 0.12, z + (k - 1) * hz * 0.6, k), 0.4, 0.25, 0.3, shade(br, 0.8)); } mb.setColor(hex(0x8a8680), 0.9); for (let k = 0; k < 8; k++) mb.box(M(-1 + (k % 4), 0.15, 1 + Math.floor(k / 4), k), 0.5, 0.3, 0.4, hex(0x8a8680)); mb.setColor(hex(0x5a5a5a), 0.6); for (const x of [-2, 2]) mb.box(M(x, 1.8, 1.5), 0.12, 3.6, 0.12, hex(0x5a5a5a)); mb.box(M(0, 3.5, 1.5), 4.2, 0.12, 0.12, hex(0x5a5a5a)); return mb.build(); }),
      wreck: b(() => { const mb = new MeshBuilder(); const rust = hex(0x5a3a2a), burnt = hex(0x2a2220); mb.setColor(rust, 0.9); mb.box(M(0, 0.6, 0), 4.0, 0.7, 1.75, rust); mb.setColor(burnt, 0.9); mb.box(M(-0.3, 1.2, 0, 0, 1, 0.06), 2.0, 0.6, 1.6, burnt); for (const x of [-1.4, 1.4]) for (const z of [-0.85, 0.85]) mb.cylinder(mat4.mul(mat4.create(), M(x, 0.3, z), M(0, 0, 0, 0, 1, Math.PI / 2, 0)), 0.3, 0.3, 0.2, 10, hex(0x1a1a1a)); return mb.build(); }),
      noGun: null };
    return this.M; }
  // muro: cada tora no próprio chão (segue o relevo, sem frestas), enterrada 2,5 m; travessas por dentro; 16 pedaços (recorte de câmera)
  _wallMesh(S) { if (S.wall) return S.wall; const R = this.g.renderer, log = hex(0x6a4a2c), logD = shade(log, 0.75), N = 16, out = [];
    const n = Math.round(2 * Math.PI * SAFE_R / 0.5), gap = (a) => this._gates().some((q) => Math.abs(Math.atan2(Math.sin(a - q), Math.cos(a - q))) * SAFE_R < GATE + 1.0); const r = rng((S.x | 0) * 7 + 3);
    for (let c = 0; c < N; c++) { const mb = new MeshBuilder(); let cx = 0, cz = 0, cy = 0, k0 = Math.floor(c * n / N), k1 = Math.floor((c + 1) * n / N), cnt = 0; const hs = [];
      for (let k = k0; k < k1; k++) { const a = (k + 0.5) / n * Math.PI * 2; const v = r(); if (gap(a)) { hs.push(null); continue; } const lx = Math.sin(a) * SAFE_R, lz = Math.cos(a) * SAFE_R, h = this.y(S, lx, lz) - S.y; hs.push([a, h]);
        const top = WALL_H + (v - 0.5) * 0.5, col = k % 2 ? log : logD; mb.setColor(col, 0.85); mb.cylinder(M(lx, h - 2.5, lz), 0.26, 0.28, top + 2.5, 6, col); /* o cilindro cresce da base: começa 2,5 m dentro do chão */ mb.cylinder(M(lx, h + top, lz), 0.26, 0.02, 0.45, 6, logD); cx += lx; cz += lz; cy += h; cnt++; }
      mb.setColor(logD, 0.85); for (let i = 0; i + 1 < hs.length; i += 8) { const seg = hs.slice(i, i + 9).filter(Boolean); if (seg.length < 2) continue; const a0 = seg[0][0], a1 = seg[seg.length - 1][0], am = (a0 + a1) / 2, len = (a1 - a0) * SAFE_R + 0.3, hm = Math.min(...seg.map((q) => q[1])); const rr = SAFE_R - 0.34; for (const y of [1.1, WALL_H * 0.72]) mb.box(M(Math.sin(am) * rr, hm + y, Math.cos(am) * rr, am), len, 0.22, 0.14, logD); }
      if (!cnt) continue; cx /= cnt; cz /= cnt; cy /= cnt; const [wx, wz] = this.W(S, cx, cz); out.push({ mesh: R.createMesh(mb.build()), model: mat4.compose([S.x, S.y, S.z], S.rot), c: [wx, S.y + cy + 2, wz, 2 * Math.PI * SAFE_R / N * 0.6 + 6] }); }
    return (S.wall = out); }
  // ---------- desenho ----------
  render(items, eye) { this._gen(); if (!this.list) return; const m = this._mesh(); const g = this.g;
    for (const S of this.list) { if (Math.abs(S.x - eye[0]) > SAFE_R + 260 || Math.abs(S.z - eye[2]) > SAFE_R + 260) continue;
      const put = (mesh, lx, lz, turn = 0, dy = 0, extra = {}) => { const [x, z] = this.W(S, lx, lz); const y = this.y(S, lx, lz) + dy; items.push({ mesh, model: mat4.compose([x, y, z], S.rot + turn), sphere: [x, y + 1.5, z, 6], ...extra }); };
      for (const ch of this._wallMesh(S)) if (Math.hypot(ch.c[0] - eye[0], ch.c[2] - eye[2]) < 420) items.push({ mesh: ch.mesh, model: ch.model, sphere: ch.c });
      { const T = this._townMesh(S); items.push({ mesh: T, model: mat4.compose([S.x, S.y, S.z], S.rot), sphere: [S.x, S.y + 3, S.z, SAFE_R + 4] }); } // ruas e casas
      for (const q of this._gates()) { put(m.gate, Math.sin(q) * SAFE_R, Math.cos(q) * SAFE_R, q); for (const sd of [-1, 1]) { const ox = Math.sin(q) * SAFE_R + Math.cos(q) * sd * (GATE - 0.2), oz = Math.cos(q) * SAFE_R - Math.sin(q) * sd * (GATE - 0.2); put(m.leaf, ox + Math.sin(q) * LEAF / 2, oz + Math.cos(q) * LEAF / 2, q + Math.PI / 2); } }
      put(m.fire, L.fire[0], L.fire[1]); put(m.flame, L.fire[0], L.fire[1], g.env.elapsed * 2, 0, { emissive: 1 }); put(m.barrel, L.barrel[0], L.barrel[1]);
      put(m.lockers, L.lockers[0], L.lockers[1], Math.PI); put(m.atm, L.atm[0], L.atm[1]); put(m.tent, L.tent[0], L.tent[1], Math.PI / 2);
      for (const [a, d, t] of this._wrecks(S)) put(m.wreck, Math.sin(a) * d, Math.cos(a) * d, t, 0, { tint: [0.8, 0.75, 0.7, 1] }); } }
  _lightsUnused(out) { if (!this.list) return; for (const S of this.list) { const [x, z] = this.W(S, L.fire[0], L.fire[1]); out.push({ pos: [x, this.y(S, 0, 0) + 0.9, z], col: [3, 1.6, 0.5], range: 12 }); } }
  drawMap(c, map) { if (!this.list) return; for (const S of this.list) { const [a, b] = map.toScreen(S.x, S.z), [a2] = map.toScreen(S.x + SAFE_R, S.z); const rr = Math.max(8, Math.abs(a2 - a)); c.fillStyle = 'rgba(255,230,110,0.22)'; c.strokeStyle = 'rgba(255,220,90,0.9)'; c.lineWidth = 2; c.beginPath(); c.arc(a, b, rr, 0, 6.29); c.fill(); c.stroke(); c.fillStyle = '#fff3b0'; c.font = '700 12px Barlow, sans-serif'; c.textAlign = 'center'; c.fillText('🛡 ' + S.name, a, b - rr - 6); c.font = '600 11px Barlow, sans-serif'; c.fillStyle = '#ffd400'; c.fillText(S.side === 'S' ? '📖 Arthur (missões)' : S.side === 'N' ? '📖 Helena (missões)' : '', a, b + rr + 14); } }
  // ---------- regras da Safe ----------
  update(dt) { const g = this.g; if (g.state !== 'playing') return; this._gen(); if (!this.list) return; const P = g.player, S = this.at(P.pos);
    if ((this._fellT -= dt) <= 0) { this._fellT = 5; this._clearTrees(); }
    // mercador atrás do balcão (aparece quando alguém chega perto)
    for (const Z of this.list) { const d = Math.hypot(Z.x - P.pos[0], Z.z - P.pos[2]); const [mx, mz] = this.W(Z, L.merch[0], L.merch[1]);
      if (d < 220 && (!Z.mc || !g.creatures.list.includes(Z.mc))) { const c = g.creatures.spawnAt('merchant', mx, g.world.height(mx, mz), mz); if (c) { c.quest = true; c.safeMerch = true; Z.mc = c; } }
      else if (d > 260 && Z.mc) { g.creatures.remove(Z.mc); Z.mc = null; }
      if (Z.mc) { const c = Z.mc; c.pos[0] = mx; c.pos[2] = mz; c.pos[1] = g.world.height(mx, mz); c.yaw = Z.rot - Math.PI / 2; /* olha para o meio do galpão */ c.state = 'idle'; c.target = null; } }
    if (S && !this.inside) { this.inside = true; if (isWeapon(g.equip.hand)) g.equip.hand = null; g.ui.toast('🛡 Você entrou em uma área Safe, aqui você está seguro', 'ok'); }
    else if (!S && this.inside) { this.inside = false; g.ui.toast(`Você saiu da área Safe`, 'info'); }
    if (S && isWeapon(g.equip.hand)) { g.equip.hand = null; if (!(this._wT > g.env.elapsed)) { this._wT = g.env.elapsed + 3; g.ui.toast('🚫 Não é permitido sacar armas na área Safe', 'warn'); } }
    let el = document.getElementById('safeIcon'); if (!el) { el = document.createElement('div'); el.id = 'safeIcon'; el.className = 'safe-icon'; el.innerHTML = '<span class="g">🔫</span><span class="x"></span><small>SAFE</small>'; document.body.appendChild(el); } el.style.display = S && !g.ui.anyOpen ? 'flex' : 'none';
    // nada hostil entra na Safe
    if ((this._crT = (this._crT || 0) - dt) <= 0) { this._crT = 0.5; for (const c of [...g.creatures.list]) { if (c.net || c.avatar || c.playerBody || c.quest || c.safeMerch || c.mount) continue; if (this.at(c.pos)) g.creatures.remove(c); } } /* nenhuma criatura dentro da Safe (só o mercador e quem dá missão) */
    // a fogueira assando
    const J = this.roast; if (J) { if (!S || Math.hypot(...[0, 2].map((i) => J.p[i] - P.pos[i])) > 3.5 || P.dead) { this.roast = null; g.ui.readProgress(null); } else { J.t += dt; g.ui.readProgress(Math.min(1, J.t / 6), 'Assando a carne'); if (J.t >= 6) { this.roast = null; g.ui.readProgress(null); if (g.inv.count(J.r.in) > 0) { g.inv.remove(J.r.in, 1); g.give(J.r.out, 1); g.audio.play('cooked'); } } } } }
  // árvores no caminho da paliçada, da praça e das construções somem (a mata em volta fica)
  _clearTrees() { const g = this.g, w = g.world; { const P = g.player && g.player.pos; if (P) for (const S of this.list) if (!S._repaded && Math.hypot(P[0] - S.x, P[2] - S.z) < 260) { S._repaded = true; this._repad(S); } } for (const S of this.list) for (const t of w.trees || []) { if (t.felled || Math.abs(t.x - S.x) > SAFE_R + 25 || Math.abs(t.z - S.z) > SAFE_R + 25) continue; const [lx, lz] = this.L(S, t.x, t.z), d = Math.hypot(lx, lz);
      const clear = d < SAFE_R + 3 || this._wrecks(S).some(([a, dd]) => Math.hypot(lx - Math.sin(a) * dd, lz - Math.cos(a) * dd) < 4) || this._gates().some((q) => Math.hypot(lx - Math.sin(q) * SAFE_R, lz - Math.cos(q) * SAFE_R) < 10);
      if (!clear) continue; t.felled = true; t.regrowAt = 1e9; t.safeClear = true; if (t.collider) t.collider.ghost = true; try { g.groups[t.type].dirty(t); g.groups.stump && g.groups.stump.dirty(t); } catch (e) { /* grupo */ } } }
  // ---------- E: fogueira, barril, mercador, armários, caixa eletrônico ----------
  _targets(p) { this._gen(); const g = this.g, out = []; const S = this.at(p); if (!S) return out; const [lx, lz] = this.L(S, p[0], p[2]); const near = (q, r) => Math.hypot(lx - q[0], lz - q[1]) < r; const pt = (q, h) => { const [x, z] = this.W(S, q[0], q[1]); return { x, y: this.y(S, q[0], q[1]) + h, z }; };
    if (near(L.fire, 3)) out.push({ ...pt(L.fire, 0.8), r: 2.6, prio: 2, label: 'Fogueira da Safe — assar carne / ferver água', use: () => { const p = this._fire(S); FIRE.fireData(p).stand = true; /* suporte já montado: só pôr a panela */ g.ui.openPanel('fire', { piece: p }); g.audio.play('cloth', { vol: 0.5 }); } });
    if (near(L.barrel, 2.6)) out.push({ ...pt(L.barrel, 1), r: 2.2, prio: 2, label: 'Barril de água potável — beber / encher garrafa', use: () => g.ui.choose('🛢️ Água potável (infinita)', [['🥤 Beber', () => { const st = g.player.stats; st.thirst = Math.min(100, st.thirst + 35); g.audio.play('drink'); g.ui.toast('💧 Água limpa: +35 sede', 'ok'); }], ['🫙 Encher garrafa (água potável)', () => { if (g.inv.room('water') < 1) return g.ui.toast('Inventário cheio', 'warn'); g.give('water', 1); g.audio.play('pour'); }]]) });
    if (near([L.merch[0], L.counter + 1.6], 2.8)) out.push({ ...pt(L.merch, 1.5), r: 3, prio: 3, label: `Falar com o ${S.merchant.name}`, use: () => { if (!g.merchants) return; const q = pt(L.merch, 1.5); S.merchant.ax = q.x; S.merchant.az = q.z; S.merchant.y = q.y; S.merchant.safe = true; g.merchants.openShop(S.merchant); } }); /* abre o mercado: comprar, vender e trocar */
    if (Math.abs(lx - L.lockers[0]) < 13.3 && Math.abs(lz - (L.lockers[1] - 0.9)) < 1.4) { const q = [Math.max(-12.5, Math.min(12.5, lx)), L.lockers[1] - 0.35]; out.push({ ...pt(q, 1.2), r: 2.6, prio: 2, label: 'Seu armário (só você abre · o mesmo em todas as Safes, até no multiplayer)', use: () => this.openLocker() }); }
    if (near([L.atm[0], L.atm[1] + 0.8], 2.4)) out.push({ ...pt(L.atm, 1.3), r: 2.2, prio: 2, label: 'Caixa eletrônico', use: () => this.openATM() });
    return out; }
  // fogueira de fogo eterno: vira uma fogueira de verdade (grelha e panela), guardada com a Safe
  _fire(S) { if (!S.fireP) { const [x, z] = this.W(S, L.fire[0], L.fire[1]); S.fireP = { type: 'campfire', safeFire: true, id: 'safeFire' + S.id, x, y: this.y(S, L.fire[0], L.fire[1]), z, rot: S.rot || 0, lit: true, data: (this._fireSave || {})[S.id] || null }; } return S.fireP; }
  firePieces() { return (this.list || []).filter((S) => S.fireP).map((S) => S.fireP); }
  _roastStart(S) { const g = this.g; if (this.roast) return; const r = RECIPES.find((q) => q.station === 'fire' && /^cooked_?(meat|cow|boar|chicken|deer|fillet)|^cookedmeat$/.test(q.out) && Object.keys(q.cost).every((k) => g.inv.count(k) >= q.cost[k]));
    if (!r) return g.ui.toast('🔥 Essa fogueira serve só para assar carne — você não tem carne crua', 'info'); const [x, z] = this.W(S, L.fire[0], L.fire[1]); this.roast = { t: 0, p: [x, 0, z], r: { in: Object.keys(r.cost)[0], out: r.out } }; g.audio.play('sizzle'); }
  // armário compartilhado: 50 espaços livres, o resto travado (X vermelho)
  // armário é do jogador (fica no aparelho dele, não no mundo): o mesmo em qualquer Safe e em qualquer mundo/multiplayer; ninguém mais abre
  _lockFit(a) { const it = (a || []).filter(Boolean); const out = it.slice(0, LOCK_FREE); this._lockOver = it.slice(LOCK_FREE); while (out.length < LOCK_FREE) out.push(null); return out; } /* 32 abertos: itens juntados no começo; o que sobrar volta para você ao abrir */
  _lockLoad() { try { const a = JSON.parse(localStorage.getItem('ilha_armario') || 'null'); if (Array.isArray(a)) { this.locker = this._lockFit(a); while (this.locker.length < LOCK_FREE) this.locker.push(null); this._lockLocal = true; } } catch (e) { /* sem armazenamento */ } }
  _lockSave() { try { localStorage.setItem('ilha_armario', JSON.stringify(this.locker)); this._lockLocal = true; } catch (e) { /* sem armazenamento */ } }
  openLocker() { const g = this.g, me = this; if (this._lockOver && this._lockOver.length) { const L0 = this._lockOver.map((q) => (Array.isArray(q) ? q : [q.id, q.qty || q.n || 1])); this._lockOver = null; g.dropNear(L0); g.ui.toast('🗄️ O armário agora tem 32 espaços: o que não coube foi deixado no chão do seu lado', 'warn'); } g.ui.openPanel('chest', { piece: { type: 'loot', cap: LOCK_FREE, title: '🗄️ Seu armário (só você abre · o mesmo em todas as Safes)', lockedSlots: LOCK_ALL - LOCK_FREE, get items() { return me.locker; }, set items(x) { me.locker = (x || []).slice(0, LOCK_FREE); while (me.locker.length < LOCK_FREE) me.locker.push(null); me._lockSave(); g.saveGame && g.saveGame(false); }, data: {} } }); g.audio.play('door'); }
  // caixa eletrônico: saldo do banco ↔ dinheiro na mão; transferência pelo código do jogador
  openATM() { const g = this.g, B = g.plant; if (!B) return; const cash = () => g.inv.count('dinheiro');
    const ask = (txt, fn) => g.ui.askText(txt, '', (v) => { const n = Math.floor(+String(v || '').replace(/\D/g, '')); if (!(n > 0)) return g.ui.toast('Valor inválido', 'warn'); fn(n); });
    g.ui.choose(`🏧 <b>Caixa eletrônico</b><br><small>No banco: ${fmtSaldo(B.saldo)} · Na mão: 💵 ${cash().toLocaleString('pt-BR')}</small>`, [
      ['💵 Sacar', () => ask('Quanto sacar?', (n) => { if (n > B.saldo) return g.ui.toast('Saldo insuficiente', 'warn'); const k = g.inv.add('dinheiro', n); if (k < n) g.dropNear([['dinheiro', n - k]]); B.addSaldo(-n); g.audio.play('click'); g.ui.toast(`💵 Sacou ${n.toLocaleString('pt-BR')}`, 'ok'); })],
      ['🏦 Depositar', () => ask('Quanto depositar?', (n) => { if (n > cash()) return g.ui.toast('Você não tem esse dinheiro na mão', 'warn'); g.inv.remove('dinheiro', n); B.addSaldo(n); g.audio.play('click'); g.ui.toast(`🏦 Depositou ${n.toLocaleString('pt-BR')}`, 'ok'); })],
      ['🔁 Transferir', () => g.ui.askText('Código do jogador (ID):', '', (code) => { const id = 'p' + String(code || '').replace(/[^a-z0-9]/gi, '').toLowerCase(); const N = g.net, pr = N && N.active && [...N.peers.values()].find((q) => q.pid === id); if (!pr) return g.ui.toast('Esse jogador não está online no seu mundo', 'warn');
        ask(`Quanto transferir para ${g.players ? g.players.nameOf(pr) : pr.name}?`, (n) => { if (n > B.saldo) return g.ui.toast('Saldo insuficiente', 'warn'); B.addSaldo(-n); N.send({ to: pr.id, t: 'bankTx', v: n, name: (g.look && g.look.name) || 'Jogador', pid: N.pid() }); g.ui.toast(`🔁 ${n.toLocaleString('pt-BR')} transferido para ${pr.name}`, 'ok'); }); })]]); }
  onNet(o) { if (o.t !== 'bankTx') return false; const g = this.g; if (g.plant && o.v > 0) { g.plant.addSaldo(o.v); g.ui.toast(`🏦 ${g.players && g.players.known(o.pid) ? o.name : 'Um jogador (código ' + String(o.pid || '—').replace(/^p/, '').toUpperCase() + ')'} transferiu ${fmtSaldo(o.v)} para você`, 'ok'); g.audio.play('skill', { vol: 0.6 }); } return true; }
}
