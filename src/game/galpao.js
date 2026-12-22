// Galpão (modelo GLB enviado: ibuilding49.glb) usado do jeito que veio: mesma malha, UVs, normais e texturas (8K).
// Fica em algumas cidades, na cidade tóxica (no lugar de prédios) e nas Safes (sem portas, com calçada; mercador e
// missões dentro). Portas e portões abrem com E; as janelas de baixo da frente são abertas (dá para passar); dentro tem
// piso de cimento e uma escada até uma plataforma: pela janela alta sai no telhado baixo e anda em cima dele.
import { mat4 } from '../engine/math.js';
import { MeshBuilder, M, hex } from '../engine/mesh.js';

const DIR = 'assets/models/galpao/';
const GW = 18.8, GD = 8.75;
// paredes em coordenadas locais (x ao longo, z na profundidade): [eixo, coord, a0, a1, y0, y1, vãos [a0,a1,y0,y1]]
const WALLS = [
  ['z', -8.3, -18.8, 18.8, 0, 5.36, [[-16.75, -15.8, 0, 2.05, 'door:front'], [-12.47, -11.02, 1.96, 2.96], [-7.77, -6.32, 1.96, 2.96], [11.03, 12.48, 1.96, 2.96], [15.88, 17.33, 1.96, 2.96]]],
  ['z', 8.3, -18.8, 18.8, 0, 7.42, [[-16.42, -15.48, 0, 2.05, 'door:back']]],
  ['x', 18.7, -8.65, 8.4, 0, 9.3, [[-6.25, -5.33, 0, 2.05, 'door:right'], [-2.83, 1.07, 0, 3.95, 'gate:2'], [2.77, 6.62, 0, 3.95, 'gate:3']]],
  ['x', -18.7, -8.65, 8.4, 0, 9.3, [[-2.83, 1.07, 0, 3.95, 'gate:0'], [2.77, 6.62, 0, 3.95, 'gate:1']]],
  ['z', -3.7, -18.8, 18.8, 6.62, 9.4, [[-13.78, -12.18, 7.2, 8.6]]], // janela alta aberta (saída para o telhado baixo)
];
const lowRoofY = (z) => 5.34 + (z + 8.6) * (6.65 - 5.34) / 4.9; // telhado baixo: z -8.6 → -3.7
const highRoofY = (z) => 9.39 - (z + 3.7) * (9.39 - 7.44) / 12.3; // telhado alto: z -3.7 → 8.6
const PLAT = { x0: -17.9, x1: 17.9, z0: -3.62, z1: -2.35, y: 7.12 }; // passarela de ponta a ponta (lá em cima)
const STAIR = { x0: 8.4, n: 36, run: 0.28, z0: -2.33, z1: -1.2 }; // escada de degraus subindo para -x até a passarela
const RAIL_GAPS = [[-2.9, -1.3], [-14.55, -13.75]]; // saída da escada e da escada de mão
const LAD = { x: -14.15, zw: -2.35 };

export class Galpoes {
  constructor(g) { this.g = g; g.galpoes = this; this.list = []; this.cols = []; this._w = null;
    setTimeout(() => g.regInteract && g.regInteract((p) => this._targets(p)), 0); }
  // ---------- lugares ----------
  _sync() { const g = this.g, w = g.world; if (!w || this._w === w) return; this._w = w; for (const c of this.cols) g.physics.remove(c); this.cols = []; this.list = [];
    for (const G of w.galpoes || []) this._add({ ...G }); }
  addSafe(S, lx, lz, rot) { this._sync(); const id = 'safe' + S.id; if (this.list.some((G) => G.id === id)) return; const c = Math.cos(S.rot), s = Math.sin(S.rot); const x = S.x + lx * c + lz * s, z = S.z - lx * s + lz * c;
    const w = this.g.world; let y = -1e9; for (const [ax, az] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0], [-1, 0], [1, 0]]) { const px = x + ax * GW * c + az * GD * s, pz = z - ax * GW * s + az * GD * c; y = Math.max(y, w.height(px, pz)); }
    const G = { id, x, z, y, rot: S.rot + rot, safe: true, base: true }; (w.galpaoSafe || (w.galpaoSafe = [])).push({ x, z, rot: G.rot }); this._add(G); }
  at(x, z) { for (const G of this.list) { if (!G.safe) continue; const [lx, lz] = this.L(G, x, z); if (Math.abs(lx) < GW + 3 && Math.abs(lz) < GD + 3) return G; } return null; }
  W(G, lx, lz) { return [G.x + lx * G.c + lz * G.s, G.z - lx * G.s + lz * G.c]; }
  L(G, x, z) { const dx = x - G.x, dz = z - G.z; return [dx * G.c - dz * G.s, dx * G.s + dz * G.c]; }
  _add(G) { const g = this.g, w = g.world, ph = g.physics; G.c = Math.cos(G.rot); G.s = Math.sin(G.rot); if (!G.y) G.y = w.height(G.x, G.z); G.cols = {}; this.list.push(G);
    const box = (lx, lz, hx, hz, y0, y1, ex = {}) => { const [x, z] = this.W(G, lx, lz); const c = ph.add({ type: 'box', x, z, hx, hz, rot: G.rot, y0: G.y + y0, y1: G.y + y1, noClimb: true, ...ex }); this.cols.push(c); return c; };
    // paredes com os vãos de porta, portão e janela
    for (const [ax, c0, a0, a1, y0, y1, gaps] of WALLS) { const T = 0.12; const seg = (b0, b1, z0, z1, tag) => { if (b1 - b0 < 0.02 || z1 - z0 < 0.02) return null; const m = (b0 + b1) / 2, h = (b1 - b0) / 2; return ax === 'z' ? box(m, c0, h, T, z0, z1, tag || {}) : box(c0, m, T, h, z0, z1, tag || {}); };
      const gs = [...gaps].sort((p, q) => p[0] - q[0]); let cur = a0; for (const gp of gs) { seg(cur, gp[0], y0, y1); seg(gp[0], gp[1], y0, gp[2]); seg(gp[0], gp[1], gp[3], y1); if (gp[4]) { const [kind, k] = gp[4].split(':'); if (!G.safe) G.cols[gp[4]] = seg(gp[0], gp[1], gp[2], gp[3], { door: true }); G['gap_' + gp[4]] = gp; } cur = gp[1]; } seg(cur, a1, y0, y1); }
    // telhados (degraus finos seguindo a inclinação: dá para andar em cima)
    for (let z = -8.6; z < -3.7; z += 0.35) { const zz = Math.min(-3.7, z + 0.35), y = lowRoofY((z + zz) / 2); box(0, (z + zz) / 2, GW + 0.05, (zz - z) / 2 + 0.01, y - 0.3, y + 0.02); }
    for (let z = -3.7; z < 8.6; z += 0.5) { const zz = Math.min(8.6, z + 0.5), y = highRoofY((z + zz) / 2); box(0, (z + zz) / 2, GW + 0.05, (zz - z) / 2 + 0.01, y - 0.3, y + 0.02); }
    box(0, 0, GW, GD, -1.5, 0.04); // piso de cimento
    box((PLAT.x0 + PLAT.x1) / 2, (PLAT.z0 + PLAT.z1) / 2, (PLAT.x1 - PLAT.x0) / 2, (PLAT.z1 - PLAT.z0) / 2, PLAT.y - 0.15, PLAT.y); // passarela
    { const h = PLAT.y / STAIR.n; for (let i = 0; i < STAIR.n; i++) { const xa = STAIR.x0 - (i + 1) * STAIR.run, xb = STAIR.x0 - i * STAIR.run, x0 = i === STAIR.n - 1 ? xa - 0.9 : xa; box((x0 + xb) / 2, (STAIR.z0 + STAIR.z1) / 2, (xb - x0) / 2, (STAIR.z1 - STAIR.z0) / 2, Math.max(0, (i + 1) * h - 0.6), (i + 1) * h); } } // escada de degraus
    { let cur = PLAT.x0; for (const [a0, a1] of [...RAIL_GAPS].sort((p, q) => p[0] - q[0])) { if (a0 > cur) box((cur + a0) / 2, PLAT.z1 - 0.03, (a0 - cur) / 2, 0.04, PLAT.y, PLAT.y + 1.05); cur = a1; } box((cur + PLAT.x1) / 2, PLAT.z1 - 0.03, (PLAT.x1 - cur) / 2, 0.04, PLAT.y, PLAT.y + 1.05); } // guarda-corpo
    // escada até a plataforma (sistema de escadas do jogo)
    { const [x, z] = this.W(G, LAD.x, LAD.zw + 0.42), [ex, ez] = this.W(G, LAD.x, (PLAT.z0 + PLAT.z1) / 2 - 0.1); const nx = G.s, nz = G.c; /* normal local +z */ G.ladder = { x, z, nx, nz, y0: G.y + 0.04, y1: G.y + PLAT.y, ex, ez, galpao: G.id }; if (w.ladders) w.ladders.push(G.ladder); }
    this._apply(G); }
  _isOpen(G, k) { return G.safe || this.g.openDoors.has('gp:' + G.id + ':' + k); }
  _apply(G) { for (const [k, c] of Object.entries(G.cols)) if (c) c.ghost = this._isOpen(G, k); }
  // ---------- E nas portas / portões ----------
  _targets(p) { this._sync(); const out = []; for (const G of this.list) { if (G.safe || Math.abs(G.x - p[0]) > 30 || Math.abs(G.z - p[2]) > 30) continue;
      for (const k of Object.keys(G.cols)) { const gp = G['gap_' + k]; if (!gp) continue; const wl = WALLS.find((q) => q[6].includes(gp)); const m = (gp[0] + gp[1]) / 2; const [x, z] = wl[0] === 'z' ? this.W(G, m, wl[1]) : this.W(G, wl[1], m); const gate = k.startsWith('gate'); const open = this._isOpen(G, k);
        out.push({ x, y: G.y + 1.2, z, r: gate ? 3.2 : 1.8, prio: 1.1, label: () => `${this._isOpen(G, k) ? 'Fechar' : 'Abrir'} ${gate ? 'o portão' : 'a porta'} do galpão`, use: () => this.toggle(G, k), open }); } }
    return out; }
  toggle(G, k) { const g = this.g, id = 'gp:' + G.id + ':' + k; if (g.openDoors.has(id)) g.openDoors.delete(id); else g.openDoors.add(id); this._apply(G); const gate = k.startsWith('gate'); const [x, z] = this.W(G, 0, 0); g.audio.play(gate ? 'metalHit' : 'door', { at: [x, G.y + 1, z], vol: gate ? 0.8 : 1 }); }
  // ---------- malhas ----------
  _load() { if (this._lp) return this._lp; this._lp = (async () => { const g = this.g, R = g.renderer;
      try { const r = await fetch(DIR + 'galpao.bin'); if (!r.ok) throw new Error('HTTP ' + r.status); const buf = new Uint8Array(await r.arrayBuffer()); const dv = new DataView(buf.buffer); const hl = dv.getUint32(0, true); const hdr = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + hl))); const base = 4 + hl; const parts = {};
        for (const ph of hdr.parts) { let o = base + ph.off; const take = (Type, n) => { const a = new Type(buf.buffer.slice(o, o + n * Type.BYTES_PER_ELEMENT)); o += n * Type.BYTES_PER_ELEMENT; return a; }; const nv = ph.nv;
          const P = take(Float32Array, nv * 3), N8 = take(Int8Array, nv * 3), T8 = take(Int8Array, nv * 4), UV = take(Float32Array, nv * 2), I = take(ph.i32 ? Uint32Array : Uint16Array, ph.ni);
          const nrm = new Float32Array(nv * 3), tan = new Float32Array(nv * 4), col = new Float32Array(nv * 4); for (let i = 0; i < nv * 3; i++) nrm[i] = N8[i] / 127; for (let i = 0; i < nv * 4; i++) tan[i] = T8[i] / 127; for (let i = 0; i < nv; i++) { col[i * 4] = col[i * 4 + 1] = col[i * 4 + 2] = 1; col[i * 4 + 3] = 0.5; }
          parts[ph.key] = { mesh: R.createMesh({ pos: P, nrm, col, uv: UV, tan, idx: new Uint32Array(I), keepData: false }), meta: ph.meta }; }
        const tex = (src) => new Promise((res) => { const im = new Image(); im.onload = () => { try { const gl = R.gl, mx = gl.getParameter(gl.MAX_TEXTURE_SIZE); let s = im; if (im.width > mx) { const cv = document.createElement('canvas'); cv.width = cv.height = mx; cv.getContext('2d').drawImage(im, 0, 0, mx, mx); s = cv; } res(R.createTexture(s)); } catch (e) { res(null); } }; im.onerror = () => res(null); im.src = DIR + src; });
        const [t0, t1] = await Promise.all([tex('g_cor.jpg'), tex('g_nrm.webp')]); this.M = { parts, tex: t0, nrm: t1, extra: R.createMesh(this._extraMesh()), floor: R.createMesh(this._floorMesh()), walk: R.createMesh(this._walkMesh()) }; }
      catch (e) { console.warn('galpão não carregou:', e.message); } })(); return this._lp; }
  // piso de cimento, escada, plataforma e grade
  _floorMesh() { const mb = new MeshBuilder(), cim = hex(0x8c8a86), cimD = hex(0x75736f);
    mb.setColor(cim, 0.86); mb.box(M(0, 0.02, 0), GW * 2 - 0.2, 0.04, GD * 2 - 0.2, cim); mb.setColor(cimD, 0.86); for (let x = -15; x <= 15; x += 5) mb.box(M(x, 0.045, 0), 0.04, 0.01, GD * 2 - 0.4, cimD); for (let z = -6; z <= 6; z += 4) mb.box(M(0, 0.045, z), GW * 2 - 0.4, 0.01, 0.04, cimD); /* juntas de dilatação */
    return mb.build(); }
  _extraMesh() { const mb = new MeshBuilder(), met = hex(0x5a5e62), yel = hex(0xc8a020);
    mb.setColor(met, 0.5); const lz = LAD.zw; for (const dx of [-0.25, 0.25]) mb.box(M(LAD.x + dx, (PLAT.y + 1) / 2, lz), 0.05, PLAT.y + 1, 0.05, met); for (let y = 0.3; y < PLAT.y + 0.9; y += 0.3) mb.box(M(LAD.x, y, lz), 0.5, 0.035, 0.035, met);
    mb.box(M((PLAT.x0 + PLAT.x1) / 2, PLAT.y - 0.07, (PLAT.z0 + PLAT.z1) / 2), PLAT.x1 - PLAT.x0, 0.12, PLAT.z1 - PLAT.z0, met);
    for (let x = PLAT.x0 + 0.1; x < PLAT.x1; x += 0.6) mb.box(M(x, PLAT.y + 0.003, (PLAT.z0 + PLAT.z1) / 2), 0.03, 0.01, PLAT.z1 - PLAT.z0, hex(0x3a3e42)); /* grade do piso */
    mb.setColor(yel, 0.6); { let cur = PLAT.x0; const seg = (a0, a1) => { if (a1 - a0 < 0.05) return; const m = (a0 + a1) / 2; for (const y of [0.5, 1.02]) mb.box(M(m, PLAT.y + y, PLAT.z1 - 0.03), a1 - a0, 0.05, 0.05, yel); for (let x = a0; x <= a1 + 0.01; x += 1.5) mb.box(M(Math.min(x, a1), PLAT.y + 0.52, PLAT.z1 - 0.03), 0.05, 1.04, 0.05, yel); };
      for (const [a0, a1] of [...RAIL_GAPS].sort((p, q) => p[0] - q[0])) { seg(cur, a0); cur = a1; } seg(cur, PLAT.x1); }
    mb.setColor(met, 0.5); for (let x = PLAT.x0 + 0.6; x < PLAT.x1; x += 5.5) mb.box(M(x, PLAT.y / 2, PLAT.z1 - 0.1), 0.12, PLAT.y, 0.12, met); /* pilares da passarela */
    { const h = PLAT.y / STAIR.n, zc = (STAIR.z0 + STAIR.z1) / 2, wz = STAIR.z1 - STAIR.z0; for (let i = 0; i < STAIR.n; i++) { const xb = STAIR.x0 - i * STAIR.run, x0 = i === STAIR.n - 1 ? xb - STAIR.run - 0.9 : xb - STAIR.run; mb.setColor(met, 0.5); mb.box(M((x0 + xb) / 2, (i + 1) * h - 0.025, zc), xb - x0, 0.05, wz, met); }
      const L = STAIR.n * STAIR.run, ang = Math.atan2(PLAT.y, L), len = Math.hypot(L, PLAT.y); for (const z of [STAIR.z0 + 0.03, STAIR.z1 - 0.03]) mb.box(M(STAIR.x0 - L / 2, PLAT.y / 2 - 0.12, z, 0, 1, 0, -ang), len, 0.22, 0.05, met); /* longarinas */
      mb.setColor(yel, 0.6); mb.box(M(STAIR.x0 - L / 2, PLAT.y / 2 + 0.9, STAIR.z1 - 0.03, 0, 1, 0, -ang), len, 0.05, 0.05, yel); /* corrimão */ for (let i = 0; i <= STAIR.n; i += 6) mb.box(M(STAIR.x0 - i * STAIR.run, i * h + 0.45, STAIR.z1 - 0.03), 0.05, 0.9, 0.05, yel); }
    return mb.build(); }
  // calçada de cimento e base (Safe)
  _walkMesh() { const mb = new MeshBuilder(), cim = hex(0x9a9892), base = hex(0x7a7872); mb.setColor(cim, 0.88); const W2 = GW + 2.6, D2 = GD + 2.6; mb.box(M(0, -0.06, 0), W2 * 2, 0.2, D2 * 2, cim); mb.setColor(base, 0.9); mb.box(M(0, -1.2, 0), GW * 2 + 0.3, 2.2, GD * 2 + 0.3, base); return mb.build(); }
  _pivot(px, py, pz, R) { const T = mat4.compose([px, py, pz], 0), Ti = mat4.compose([-px, -py, -pz], 0); return mat4.mul(mat4.create(), T, mat4.mul(mat4.create(), R, Ti)); }
  update(dt) { this._sync(); for (const G of this.list) { G.anim = G.anim || {}; for (const k of [...Object.keys(G.cols), 'door:front', 'door:back', 'door:right', 'gate:0', 'gate:1', 'gate:2', 'gate:3']) { const t = this._isOpen(G, k) ? 1 : 0; const a = G.anim[k] ?? t; G.anim[k] = a + (t - a) * Math.min(1, dt * (k.startsWith('gate') ? 1.6 : 5)); } this._apply(G); } }
  render(items, eye) { this._sync(); if (!this.list.length) return; const near = this.list.some((G) => Math.abs(G.x - eye[0]) < 700 && Math.abs(G.z - eye[2]) < 700); if (!near) return; if (!this.M) { this._load(); return; } const { parts, tex, nrm } = this.M;
    for (const G of this.list) { if (Math.abs(G.x - eye[0]) > 700 || Math.abs(G.z - eye[2]) > 700) continue; const base = mat4.compose([G.x, G.y, G.z], G.rot); const sph = [G.x, G.y + 5, G.z, 24];
      const put = (mesh, model, ex = {}) => items.push({ mesh, model, sphere: sph, tex: tex || undefined, nrmTex: nrm || undefined, orig: true, rough: 0.8, metal: 0, ...ex });
      put(parts.body.mesh, base, { doubleSided: true }); items.push({ mesh: this.M.extra, model: base, sphere: sph }, { mesh: this.M.floor, model: base, sphere: sph, shadow: false }); if (G.base) items.push({ mesh: this.M.walk, model: base, sphere: sph, shadow: false });
      if (G.safe) continue; /* Safe: sem portas e sem portões (entrada aberta) */
      for (const [k, key] of [['door:front', 'door_front'], ['door:back', 'door_back'], ['door:right', 'door_right']]) { const P = parts[key]; if (!P) continue; const m = P.meta, a = (G.anim[k] || 0) * 1.6; const d = Math.sign((m.a[0] + m.a[1]) / 2 - m.hinge); const sg = m.axis === 'z' ? -m.out * d : m.out * d;
        const piv = m.axis === 'z' ? [m.hinge, 0, m.c] : [m.c, 0, m.hinge]; const R = this._pivot(piv[0], 0, piv[2], mat4.compose([0, 0, 0], sg * a)); put(P.mesh, mat4.mul(mat4.create(), base, R), { doubleSided: true }); }
      for (let i = 0; i < 4; i++) { const P = parts['gate' + i]; if (!P) continue; const m = P.meta, k = 'gate:' + (m.x < 0 ? (m.z0 < 0 ? 0 : 1) : (m.z0 < 0 ? 2 : 3)); const a = (G.anim[k] || 0) * Math.PI / 2 * 0.97; const phi = -Math.sign(m.x) * a; const R = this._pivot(m.x, m.h, 0, mat4.compose([0, 0, 0], 0, 1, 0, phi)); put(P.mesh, mat4.mul(mat4.create(), base, R), { doubleSided: true }); } } }
}

// bancada têxtil: E para costurar a roupa/mochila vestida (2 linhas)
export class SewBench {
  constructor(g) { this.g = g; setTimeout(() => g.regInteract && g.regInteract((p) => { const b = g.nearBench && g.nearBench('bench_textil'); if (!b) return []; return [{ x: b.x, y: b.y + 1, z: b.z, r: 3.5, prio: 0.6, label: '🪡 Costurar roupas vestidas (2 linhas)', use: () => g.sewRepair('bench') }]; }), 0); }
}
