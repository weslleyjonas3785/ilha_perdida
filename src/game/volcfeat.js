// Vulcão: trilha de pedra que sobe em zigue-zague do pé do morro até a borda da cratera (quem cair da trilha morre na hora)
// e rios de lava que descem da cratera pelas encostas (queimam muito). Gerado a partir do mapa (sempre igual no mesmo mundo).
import { MeshBuilder, M, hex } from '../engine/mesh.js';
import { mat4 } from '../engine/math.js';

const W = 2.8, GRADE = 0.14, SECT = 0.65, KILL_DROP = 3.2;
export class VolcanoFeatures {
  constructor(storms) { this.s = storms; this.g = storms.g; this.path = []; this.rivers = []; this.cols = []; this.lastPathY = null; this.lastPathT = -99; this._burnT = 0; this._ck = 0; }
  // superfície (terreno + a "saia" de rocha da cratera) a uma distância r do centro
  surf(x, z) { const V = this.s.volc, C = this.s._cr, w = this.g.world; const r = Math.hypot(x - V.x, z - V.z), h = w.height(x, z); if (r < C.R1) return C.top + 0.6; if (r > 46) return h; const t = (r - C.R1) / (46 - C.R1); return Math.max(h + 0.25, C.top + (h - C.top) * Math.pow(t, 0.8)); }
  build() { const V = this.s.volc, C = this.s._cr, w = this.g.world; if (!V || !C || this.built) return; this.built = true;
    const sp = w.spawn || { x: 0, z: 0 }; const a0 = Math.atan2(sp.z - V.z, sp.x - V.x); this.a0 = a0;
    const P = (a, r) => [V.x + Math.cos(a) * r, V.z + Math.sin(a) * r];
    // pé do morro: primeiro trecho plano (andável) indo para fora
    let Rb = 60; for (let r = 50, run = 0; r < 900; r += 2) { const [x, z] = P(a0, r); if (w.normal(x, z)[1] > 0.86) { run += 2; if (run >= 16) { Rb = r - 14; break; } } else run = 0; Rb = r; }
    this.Rb = Rb; const yRim = C.top + 0.6; let ang = a0, dir = 1, r = Rb; let [x, z] = P(ang, r); let y = this.surf(x, z) + 0.2; const pts = [[x, y, z]];
    let fin = false;
    for (let it = 0; it < 9000 && y < yRim; it++) {
      if (!fin) { y = Math.min(yRim, y + GRADE); let na = ang + dir / Math.max(r, 8); if (Math.abs(na - a0) > SECT) { dir = -dir; na = ang; }
        let nr = null; for (let q = Math.min(Rb + 4, r + 6); q >= C.R1 + 2.5; q -= 0.5) { const [qx, qz] = P(na, q); if (this.surf(qx, qz) >= y - 0.25) { nr = q; break; } }
        if (nr === null) { fin = true; nr = Math.max(C.R1 + 2.2, Math.min(r, C.R1 + 3)); } ang = na; r = nr; }
      else { y = Math.min(yRim, y + 0.3); ang += dir / r; } // perto da borda a encosta é quase um paredão: a trilha contorna a cratera subindo
      [x, z] = P(ang, r); pts.push([x, y, z]); }
    { const [qx, qz] = P(ang, C.R1 - 0.8); pts.push([qx, yRim, qz]); } // encosta na borda da cratera
    // pontos a cada ~1 m; a trilha nunca fica enterrada (vira uma passarela onde o chão afunda) e os degraus ficam < 0,45 m
    const fine = [pts[0]]; for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k]; const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.2)); for (let m = 1; m <= n; m++) { const f = m / n; fine.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]); } }
    for (let pass = 0; pass < 3; pass++) { const sm = fine.map((p) => p.slice()); for (let k = 3; k < fine.length - 3; k++) { let sx = 0, sz = 0; for (let d = -3; d <= 3; d++) { sx += fine[k + d][0]; sz += fine[k + d][2]; } sm[k][0] = sx / 7; sm[k][2] = sz / 7; } fine.splice(0, fine.length, ...sm); } // curvas suaves
    const last = fine.length - 1; for (let k = 0; k < last; k++) fine[k][1] = Math.max(fine[k][1], this.surf(fine[k][0], fine[k][2]) + 0.15);
    for (let k = last; k > 0; k--) fine[k - 1][1] = Math.max(fine[k - 1][1], fine[k][1] - 0.42); for (let k = 1; k <= last; k++) fine[k][1] = Math.max(fine[k][1], fine[k - 1][1] - 0.42);
    pts.length = 0; pts.push(...fine);
    this.path = pts; this.yRim = yRim;
    // rios de lava: do lado oposto da trilha, descendo pela encosta
    const grid = new Map(); const key = (x, z) => `${Math.floor(x / 6)},${Math.floor(z / 6)}`; for (const p of pts) { const k = key(p[0], p[2]); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p); }
    const nearPath = (x, z, rad) => { const i = Math.floor(x / 6), j = Math.floor(z / 6); for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) for (const p of grid.get(`${i + di},${j + dj}`) || []) if (Math.hypot(p[0] - x, p[2] - z) < rad) return p; return null; };
    this.rivers = []; for (const da of [Math.PI, Math.PI - 1.05, Math.PI + 1.05]) { const a = a0 + da; let [rx, rz] = P(a, C.R1 + 1.5); const R = []; let len = 0;
      for (let it = 0; it < 260; it++) { const y2 = this.surf(rx, rz); R.push([rx, y2 + 0.12, rz, Math.min(6, 2.6 + len * 0.012)]); const n = w.normal(rx, rz); const rd = Math.hypot(rx - V.x, rz - V.z) || 1; let dx = n[0] * 2 + (rx - V.x) / rd * 0.5, dz = n[2] * 2 + (rz - V.z) / rd * 0.5; const l = Math.hypot(dx, dz) || 1; rx += dx / l * 2; rz += dz / l * 2; len += 2;
        const pp = nearPath(rx, rz, 4.5); if (pp && pp[1] - this.surf(rx, rz) < 2) break; if (w.height(rx, rz) < 1 || len > 460 || (rd > 120 && n[1] > 0.97)) break; }
      if (R.length > 8) this.rivers.push(R); }
    // nada de árvore/pedra em cima da trilha ou dentro da lava
    const block = new Set(); const mark = (x, z, rad) => { for (let i = Math.floor((x - rad) / 4); i <= Math.floor((x + rad) / 4); i++) for (let j = Math.floor((z - rad) / 4); j <= Math.floor((z + rad) / 4); j++) block.add(`${i},${j}`); };
    for (const p of pts) mark(p[0], p[2], 3); for (const R of this.rivers) for (const p of R) mark(p[0], p[2], p[3] / 2 + 1.5);
    w.noScatter = (x, z) => block.has(`${Math.floor(x / 4)},${Math.floor(z / 4)}`);
    for (const list of [w.trees || [], w.rocks || []]) for (const o of list) if (o.collider && w.noScatter(o.x, o.z)) o.collider.ghost = true;
    this._mesh(); this._colliders(); }
  _colliders() { const ph = this.g.physics; if (!ph) return; const pts = this.path;
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz); if (L < 0.05) continue;
      const c = ph.add({ type: 'box', x: (a[0] + b[0]) / 2, z: (a[2] + b[2]) / 2, hx: W / 2, hz: L / 2 + 0.2, rot: Math.atan2(dx, dz), y0: b[1] - 3, y1: b[1], volcPath: true, platform: true }); this.cols.push(c); }
    for (const c of this.s._crCols || []) c.volcPath = true; }
  _mesh() { const r = this.g.renderer, w = this.g.world, pts = this.path; const mb = new MeshBuilder(); const st = [hex(0x4a403a), hex(0x3e3632), hex(0x554a42)], edge = hex(0x2a2422);
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz); if (L < 0.05) continue; const ry = Math.atan2(dx, dz), mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2;
      const ground = w.height(mx, mz); const c = st[Math.floor(i / 4) % 3]; const top = (a[1] + b[1]) / 2;
      mb.setColor(c, 0.95); mb.box(M(mx, top - 0.3, mz, ry), W, 0.6, L + 0.3, c); const hg = top - 0.6 - ground; if (hg > 0.2) { mb.setColor(edge, 0.95); mb.box(M(mx, ground + Math.min(hg, 40) / 2 - 0.2, mz, ry), W * 0.7, Math.min(hg, 40) + 0.4, L + 0.3, edge); } if (i % 3 === 0) { mb.setColor(edge, 0.95); mb.box(M(mx + Math.cos(ry) * (W / 2 - 0.12), b[1] + 0.12, mz - Math.sin(ry) * (W / 2 - 0.12), ry + 0.3), 0.35, 0.28, 0.4, edge); } }
    this.pathM = r.createMesh(mb.build());
    const lb = new MeshBuilder(), lc = hex(0xff5a12), lc2 = hex(0xff8a2a), crust = hex(0x2a1610); lb.setColor(lc, 0.3);
    for (const R of this.rivers) { const side = []; for (let i = 0; i < R.length; i++) { const p = R[i], q = R[Math.min(R.length - 1, i + 1)], o = R[Math.max(0, i - 1)]; let dx = q[0] - o[0], dz = q[2] - o[2]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const hw = p[3] / 2;
        const L = [p[0] - dz * hw, 0, p[2] + dx * hw], Rr = [p[0] + dz * hw, 0, p[2] - dx * hw]; L[1] = Math.max(p[1], this.surf(L[0], L[2]) + 0.1); Rr[1] = Math.max(p[1], this.surf(Rr[0], Rr[2]) + 0.1); side.push([L, Rr]); }
      for (let i = 1; i < side.length; i++) { const [a, b] = side[i - 1], [c, d] = side[i]; const col = i % 2 ? lc : lc2; lb.flatTri(a, c, d, col); lb.flatTri(a, d, b, col); lb.flatTri(a, d, c, col); lb.flatTri(a, b, d, col); }
      for (let i = 3; i < R.length; i += 5) { const p = R[i]; lb.box(M(p[0] + Math.sin(i) * p[3] * 0.2, p[1] + 0.04, p[2] + Math.cos(i * 1.7) * p[3] * 0.2, i), 0.8 + (i % 3) * 0.4, 0.08, 0.6 + (i % 2) * 0.5, crust); } }
    this.lavaM = this.rivers.length ? r.createMesh(lb.build()) : null; }
  // quedas da trilha e lava dos rios
  tick(dt) { const g = this.g, P = g.player, V = this.s.volc; if (!this.built || !V || P.dead) return; const t = g.env.elapsed || 0; const far = Math.hypot(P.pos[0] - V.x, P.pos[2] - V.z) > 700; if (far) { this.lastPathY = null; return; }
    if (P.onGround || P.swimming) { if (P.platform && P.platform.volcPath) { this.lastPathY = P.pos[1]; this.lastPathT = t; } else if (P.swimming || (g.world.normal(P.pos[0], P.pos[2])[1] > 0.74 && t - this.lastPathT > 0.6)) this.lastPathY = null; } // escorregando na encosta íngreme depois de sair da trilha conta como queda
    if (this.lastPathY !== null && !(P.platform && P.platform.volcPath) && this.lastPathY - P.pos[1] > KILL_DROP && t - this.lastPathT < 12) { this.lastPathY = null; g.damage(9999, 'queda do vulcão'); if (P.dead || P.stats.hp <= 0) g.ui.toast('💀 Você caiu do vulcão', 'danger'); return; }
    this._ck -= dt; if (this._ck > 0) return; this._ck = 0.15; const hit = this.lavaAt(P.pos[0], P.pos[1], P.pos[2]);
    if (hit) { this._burnT -= 0.15; if (this._burnT <= 0) { this._burnT = 0.5; g.damage(25, 'rio de lava'); g.fx.burst([P.pos[0], hit[1] + 0.3, P.pos[2]], 10, [3, 1.2, 0.3], 2, 0.4, 0.05, 0); if (!this._tip) { this._tip = 1; g.ui.toast('🔥 RIO DE LAVA! Saia daí!', 'danger'); } } } }
  lavaAt(x, y, z) { for (const R of this.rivers) { if (Math.hypot(R[0][0] - x, R[0][2] - z) > 520) continue; for (const p of R) { if (Math.abs(p[0] - x) > 5 || Math.abs(p[2] - z) > 5) continue; if (Math.hypot(p[0] - x, p[2] - z) < p[3] / 2 + 0.6 && y < p[1] + 1.1) return p; } } return null; }
  nearLava(x, z, rad) { let best = null, bd = rad; for (const R of this.rivers) for (const p of R) { const d = Math.hypot(p[0] - x, p[2] - z); if (d < bd) { bd = d; best = p; } } return best; }
  render(items, eye) { const V = this.s.volc; if (!this.built || Math.hypot(V.x - eye[0], V.z - eye[2]) > 2600) return; const I = this._I || (this._I = mat4.create());
    if (this.pathM) items.push({ mesh: this.pathM, model: I, sphere: [V.x, V.y - 40, V.z, 900] }); if (this.lavaM) { const pul = 1 + Math.sin((this.g.env.elapsed || 0) * 1.3 + 1) * 0.12; items.push({ mesh: this.lavaM, model: I, emissive: 1.5 * pul, sphere: [V.x, V.y - 60, V.z, 600], shadow: false }); } }
  lights(list) { const P = this.g.player.pos; const p = this.nearLava(P[0], P[2], 90); if (p) list.push({ pos: [p[0], p[1] + 2.5, p[2]], range: 30, col: [4.5, 1.6, 0.35], d: 0 }); }
}
