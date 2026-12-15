// Trens: rodam sempre nas ferrovias do mapa. Na Linha Circular dois trens dão a volta na ilha parando em cada estação
// (freiam, ficam um tempo parados e saem de novo); na Linha dos Portos um trem de carga vai e volta.
// A posição é calculada pelo relógio do trem (this.T), que é salvo no jogo e enviado aos amigos no multiplayer.
// Tem colisão (dá para subir em cima quando está parado) e atropela quem estiver nos trilhos.
import { MeshBuilder, M, hex, shade } from '../engine/mesh.js';
import { mat4 } from '../engine/math.js';
import { parseGLB, readAccessor } from '../engine/gltf.js';
import { TREM_GLB } from './trem_glb.js';

const CRUISE = 17, ACC = 0.85, DWELL = 30, LOCO = 17, CAR = 15, GAP = 0.8;
// modelo do trem (assets/models/trem.glb: locomotiva + 6 vagões, Z para cima, frente da locomotiva em -X)
const GLB_URL = 'assets/models/trem.glb', GS = 1.6, GGAP = 0.72;
let GLB = null, glbP = null;
function loadTrainGLB() { if (glbP) return glbP;
  glbP = Promise.resolve(TREM_GLB).then((b64) => { const bs = atob(b64), u = new Uint8Array(bs.length); for (let i = 0; i < bs.length; i++) u[i] = bs.charCodeAt(i); return u.buffer; }).then((buf) => { GLB = splitTrain(buf); return GLB; }).catch((e) => { console.warn('trem GLB:', e.message); GLB = false; return null; });
  return glbP; }
// separa o GLB em unidades (locomotiva, vagão 1..6), cada uma centrada no próprio chassi, já na escala e eixos do jogo
function splitTrain(buf) { const { json: g, bin } = parseGLB(buf); const parts = new Map();
  for (const n of g.nodes) { if (n.mesh === undefined || !n.name) continue; const m = /^Wagon_(\d+)_/.exec(n.name); const key = m ? 'w' + m[1] : 'loco'; const pr = g.meshes[n.mesh].primitives[0];
    const P = readAccessor(g, bin, pr.attributes.POSITION).data, C = pr.attributes.COLOR_0 !== undefined ? readAccessor(g, bin, pr.attributes.COLOR_0) : null; const I = pr.indices !== undefined ? readAccessor(g, bin, pr.indices).data : null;
    if (!parts.has(key)) parts.set(key, []); parts.get(key).push({ name: n.name, P, C, I }); }
  const out = {};
  for (const [key, list] of parts) { const fr = list.find((q) => /underframe/.test(q.name)); if (!fr) continue; let x0 = Infinity, x1 = -Infinity, zb = Infinity;
    const scan = (q, f) => { for (let k = 0; k < q.P.length; k += 3) f(q.P[k], q.P[k + 1], q.P[k + 2]); };
    scan(fr, (x) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }); if (key === 'loco') for (const q of list) if (/cowcatcher/.test(q.name)) scan(q, (x) => { x0 = Math.min(x0, x); });
    for (const q of list) if (/wheel/i.test(q.name)) scan(q, (x, y, z) => { zb = Math.min(zb, z); }); if (!isFinite(zb)) zb = 0;
    const cx = (x0 + x1) / 2; const mb = new MeshBuilder();
    // modelo (x frente-trás, y lado, z cima) -> jogo (x lado, y cima, z frente); mx/my espelham para completar rodas e nervuras do outro lado e na outra ponta
    const tf = (x, y, z, mx, my) => { const xx = mx ? 2 * cx - x : x, yy = my ? -y : y; return [-yy * GS, (z - zb) * GS + 0.03, -(xx - cx) * GS]; };
    for (const q of list) { const nm = q.name; const wheel = /wheel|hub/i.test(nm), rib = /side_rib|top_rail/.test(nm);
      const flex = /window/i.test(nm) ? 0.1 : /headlight/i.test(nm) ? 0.0 : (wheel || /underframe|coupler|roof|stack|cowcatcher|rail|rib/i.test(nm)) ? 0.5 : 0.8;
      const copies = wheel ? [[0, 0], [0, 1], [1, 0], [1, 1]] : rib ? [[0, 0], [0, 1]] : [[0, 0]];
      const nv = q.P.length / 3; const idx = q.I || Array.from({ length: nv }, (_, k) => k);
      for (const [mx, my] of copies) { mb.setColor([1, 1, 1], flex);
        for (let t = 0; t + 2 < idx.length; t += 3) { let a = idx[t], b = idx[t + 1], c = idx[t + 2]; if (mx !== my) [b, c] = [c, b]; // espelho inverte a ordem dos vértices
          const V = (i) => tf(q.P[i * 3], q.P[i * 3 + 1], q.P[i * 3 + 2], mx, my); let col = [0.5, 0.5, 0.5]; if (q.C) { const n = q.C.n, d = q.C.data, f = d instanceof Float32Array ? 1 : 1 / 255; col = [d[a * n] * f, d[a * n + 1] * f, d[a * n + 2] * f]; }
          mb.flatTri(V(a), V(b), V(c), col); } } }
    out[key] = { data: mb.build(), len: (x1 - x0) * GS }; }
  return out; }
loadTrainGLB();

export class Trains {
  constructor(g) { this.g = g; this.T = 0; this.list = []; this.built = false; this.meshes = null; this.hornT = 0; }
  // agenda da linha: [{ dwell, s } | { run, s0, D, dir }], repetida em ciclo
  _schedule(rd) { const P = []; const st = rd.stations.map((m) => m.s); let cyc = 0;
    const runT = (D) => { const ta = CRUISE / ACC, da = CRUISE * CRUISE / (2 * ACC); return D >= 2 * da ? 2 * ta + (D - 2 * da) / CRUISE : 2 * Math.sqrt(D / ACC); };
    if (rd.loop) { for (let i = 0; i < st.length; i++) { const a = st[i], b = i + 1 < st.length ? st[i + 1] : st[0] + rd.L; P.push({ dwell: DWELL, s: a, st: rd.stations[i] }); const D = b - a; P.push({ run: runT(D), s0: a, D, dir: 1 }); } }
    else { const seq = st.map((s, i) => [s, i]);
      // vai até o fim e volta (o último trecho termina na primeira estação)
      const order = [...seq, ...seq.slice(0, -1).reverse()]; for (let k = 0; k < order.length - 1; k++) { const [a, ia] = order[k], [b] = order[k + 1]; P.push({ dwell: DWELL, s: a, st: rd.stations[ia] }); P.push({ run: runT(Math.abs(b - a)), s0: a, D: Math.abs(b - a), dir: Math.sign(b - a) || 1 }); } }
    for (const p of P) { p.t0 = cyc; cyc += p.dwell || p.run; } return { P, cycle: cyc }; }
  _build() { const w = this.g.world; this.list = []; this.built = true; if (!w.rails || !w.rails.length) return;
    w.rails.forEach((rd, li) => { if (!rd.stations || rd.stations.length < 2) return; const sc = this._schedule(rd); const n = rd.loop ? 2 : 1;
      for (let k = 0; k < n; k++) { const cars = 6; const G = GLB && GLB.loco ? GLB : null; const units = [{ kind: 'loco', len: G ? G.loco.len : LOCO }]; for (let c = 0; c < cars; c++) { const wk = 'w' + (c + 1); units.push(G && G[wk] ? { kind: wk, len: G[wk].len } : { kind: rd.loop ? 'coach' : (c % 2 ? 'tank' : 'box'), len: CAR }); }
        const tr = { id: li * 10 + k, rd, sc, off: k * sc.cycle / n, units, s: 0, v: 0, dir: 1, stop: null, cols: [], name: rd.name }; for (const u of units) { u.col = { type: 'box', x: 0, z: 0, hx: G ? 1.32 : 1.6, hz: u.len / 2, rot: 0, cos: 1, sin: 0, y0: -999, y1: -998, dyn: true, r: u.len / 2 + 0.5, train: tr, noClimb: true }; this.g.physics.dynamic.push(u.col); }
        this.list.push(tr); } }); }
  reset() { const ph = this.g.physics; if (ph) ph.dynamic = ph.dynamic.filter((c) => !c.train); this.list = []; this.built = false; }
  serialize() { return +this.T.toFixed(1); }
  load(T) { this.T = typeof T === 'number' ? T : 0; }
  // onde o trem está no tempo dado
  _state(tr) { const { P, cycle } = tr.sc; const t = (((this.T + tr.off) % cycle) + cycle) % cycle; let ph = P[0]; for (const q of P) { if (q.t0 <= t) ph = q; else break; } const lt = t - ph.t0;
    if (ph.dwell) return { s: ph.s, v: 0, dir: tr.dir, stop: ph.st, left: ph.dwell - lt };
    const ta = CRUISE / ACC, da = CRUISE * CRUISE / (2 * ACC); let d, v; const D = ph.D, T = ph.run;
    if (D >= 2 * da) { if (lt < ta) { v = ACC * lt; d = 0.5 * ACC * lt * lt; } else if (lt < T - ta) { v = CRUISE; d = da + (lt - ta) * CRUISE; } else { const r = T - lt; v = ACC * r; d = D - 0.5 * ACC * r * r; } }
    else { const h = T / 2; if (lt < h) { v = ACC * lt; d = 0.5 * ACC * lt * lt; } else { const r = T - lt; v = ACC * r; d = D - 0.5 * ACC * r * r; } }
    return { s: ph.s0 + ph.dir * d, v, dir: ph.dir, stop: null, left: T - lt }; }
  _wrap(rd, s) { return rd.loop ? ((s % rd.L) + rd.L) % rd.L : Math.max(0, Math.min(rd.L, s)); }
  _pose(rd, s, dir) { const a = rd.at(this._wrap(rd, s - 1)), b = rd.at(this._wrap(rd, s + 1)); const [x, z] = rd.at(this._wrap(rd, s)); const y = rd.profAt(this._wrap(rd, s)) + 0.36;
    const yaw = Math.atan2((b[0] - a[0]) * dir, (b[1] - a[1]) * dir); const pitch = Math.atan2((rd.profAt(this._wrap(rd, s + 4)) - rd.profAt(this._wrap(rd, s - 4))) * dir, 8); return { x, y, z, yaw, pitch }; }
  // tem algo no trilho na frente do trem (até 50 m em linha reta)?
  _obstacle(tr) { const g = this.g; const objs = []; const P = g.player; if (!P.dead) objs.push(P.pos); if (g.vehicles) for (const v of g.vehicles.list) objs.push([v.x, v.y, v.z]); for (const c of g.creatures.list) if (!c.dead && !c.flyer) objs.push(c.pos);
    if (g.net && g.net.peers) for (const pr of g.net.peers.values()) if (pr.st && pr.st.p && !pr.st.d) objs.push(pr.st.p); const lo = tr.units[0].pose; const near = objs.filter((o) => Math.hypot(o[0] - lo.x, o[2] - lo.z) < 62); if (!near.length) return false;
    for (let k = 8; k <= 52; k += 3) { const q = this._pose(tr.rd, tr.s + tr.dir * k, tr.dir); for (const o of near) if (Math.hypot(o[0] - q.x, o[2] - q.z) < 2.4 && Math.abs(o[1] - q.y) < 3) return true; } return false; }
  update(dt) {
    const g = this.g; if (GLB === null) return; if (!this.built) this._build(); if (!this.list.length) return; this.T += dt; const P = g.player.pos;
    for (const tr of this.list) { const st = this._state(tr); const was = tr.v; tr.s = st.s; tr.v = st.v; tr.dir = st.dir; tr.stop = st.stop; tr.left = st.left; let off = 0;
      const gap = tr.units[1] && tr.units[1].kind[0] === 'w' ? GGAP : GAP; tr.units.forEach((u, i) => { const sc = tr.s - tr.dir * (off + u.len / 2); off += u.len + gap; const q = this._pose(tr.rd, sc, tr.dir); u.pose = q; const c = u.col; c.x = q.x; c.z = q.z; c.rot = q.yaw; c.cos = Math.cos(q.yaw); c.sin = Math.sin(q.yaw); c.y0 = q.y - 1.0; c.y1 = q.y + (gap === GGAP ? (u.kind === 'loco' ? 5.9 : 4.7) : (u.kind === 'loco' ? 4.1 : 3.9)); });
      const lo = tr.units[0].pose; const d = Math.hypot(lo.x - P[0], lo.z - P[2]); tr.near = d;
      // buzina saindo da estação e chegando nela
      /* buzina quando passa perto de QUALQUER jogador (avisa os outros que tem gente por perto) */ let dn = d; if (g.net && g.net.mode && g.net.peers) for (const pr of g.net.peers.values()) { const pp = pr && pr.st && pr.st.p; if (pp && !pr.st.d) dn = Math.min(dn, Math.hypot(lo.x - pp[0], lo.z - pp[2])); }
      if (dn < 150 && tr.v > 2 && !((tr.hornT || 0) > g.env.elapsed)) { tr.hornT = g.env.elapsed + 25; g.audio.play('buzina_trem', { at: [lo.x, lo.y + 3, lo.z], vol: 0.5, max: 900 }) || g.audio.play('trainHorn', { at: [lo.x, lo.y + 3, lo.z], vol: 0.55 }); }
      if (d < 600) { if (was === 0 && tr.v > 0) (g.audio.play('buzina_trem', { at: [lo.x, lo.y + 3, lo.z], vol: 0.5, max: 900 }) || g.audio.play('trainHorn', { at: [lo.x, lo.y + 3, lo.z], vol: 0.55 })); if (!tr.stop && tr.left < 14 && tr.left > 13.5 - dt) (g.audio.play('buzina_trem', { at: [lo.x, lo.y + 3, lo.z], vol: 0.5, max: 600 }) || g.audio.play('trainHorn', { at: [lo.x, lo.y + 3, lo.z], vol: 0.45 }));
        /* som real do trem passando no trilho, em laço, saindo do meio do trem: some aos poucos com a distância (até ~500 m) */ { const mid = tr.units[Math.min(1, tr.units.length - 1)].pose, at = [mid.x, mid.y + 1, mid.z]; const A = g.audio; if (tr.v > 0.6 && A.samples && A.samples.trilho) { if (!tr.rollV || tr.rollV.done) tr.rollV = A.voice('trilho', { at, loop: true, max: 420, vol: 0.22 }); }
          else if (!(A.samples && A.samples.trilho)) { tr.clackT = (tr.clackT || 0) - dt * Math.max(0.35, Math.min(1.25, tr.v / 8)); if (tr.v > 0.6 && tr.clackT <= 0) { tr.clack2 = !tr.clack2; tr.clackT = tr.clack2 ? 0.16 : 0.5; A.play('trainClack', { at, vol: (tr.clack2 ? 0.42 : 0.32) * Math.min(1, 0.4 + tr.v / CRUISE), max: 450 }); } }
          if (tr.rollV) { tr.rollV.at = at; tr.rollV.mul = Math.min(1, tr.v / CRUISE) * (tr.v > 0.6 ? 1 : 0); tr.rollV.update(); if (tr.v <= 0.3) { tr.rollV.stop(1.5); tr.rollV = null; } } }
        /* algo parado no trilho à frente (carro, bicho, NPC, jogador) a até ~50 m: buzina */ if (tr.v > 2 && !((tr.obsT || 0) > g.env.elapsed) && this._obstacle(tr)) { tr.obsT = g.env.elapsed + 8; g.audio.play('buzina_trem', { at: [lo.x, lo.y + 3, lo.z], vol: 0.5, max: 900 }) || g.audio.play('trainHorn', { at: [lo.x, lo.y + 3, lo.z], vol: 0.55 }); } }
      // atropela: trem andando por cima do jogador ou de criaturas
      if (tr.v > 1.5 && d < 200) { for (const u of tr.units) { const q = u.pose, c = Math.cos(q.yaw), s = Math.sin(q.yaw); const hit = (p, extra = 0) => { const dx = p[0] - q.x, dz = p[2] - q.z; const lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.abs(lx) < (u.kind[0] === 'w' || gap === GGAP ? 1.6 : 1.9) + extra && Math.abs(lz) < u.len / 2 + 0.4 + extra && p[1] < q.y + 4 && p[1] > q.y - 1.5; };
          const VD = g.vehicles && g.vehicles.driving; if (VD && !VD.wrecked && hit([VD.x, VD.y, VD.z], VD.type === 'moto' ? 1.2 : 2.4) && !((this._hitT || 0) > g.env.elapsed)) { this._hitT = g.env.elapsed + 1; g.vehicles.damage(VD, tr.v * 60); g.damage(tr.v * 3.5, 'atingido pelo trem'); VD.speed = 0; const sd = ((VD.x - q.x) * c - (VD.z - q.z) * s) >= 0 ? 1 : -1; VD.x += c * sd * 3; VD.z -= s * sd * 3; g.cam.shake = 1; g.audio.play('metalHit', { at: [VD.x, VD.y, VD.z] }); g.audio.play('hit', { vol: 1 }); }
          if (!g.player.dead && !VD && hit(P, 0.45) && !((this._hitT || 0) > g.env.elapsed) && !(g.admin && g.admin.on.immortal)) { this._hitT = g.env.elapsed + 0.8; const dmg = tr.v * 7; const side = ((P[0] - q.x) * c - (P[2] - q.z) * s) >= 0 ? 1 : -1; P[0] += c * side * 2.4; P[2] -= s * side * 2.4; g.damage(dmg, 'atropelado pelo trem', false, { shot: false }); if (g.cam) g.cam.shake = 1; g.audio.play('hit', { vol: 1 }); }
          for (const cr of g.creatures.list) if (!cr.dead && !cr.avatar && hit(cr.pos, 0.45)) g.creatures.damage(cr, 400, 0, 'npc');
          // construção fechando a linha: o trem passa por cima e derruba (parede, porta, baú, Territoritek… tudo)
          if (!g.netClient && g.build && (u._bT = (u._bT || 0) - dt) <= 0) { u._bT = 0.15; for (const pc of [...g.build.pieces]) { if (Math.abs(pc.x - q.x) > u.len / 2 + 4 || Math.abs(pc.z - q.z) > u.len / 2 + 4 || !hit([pc.x, pc.y + 0.5, pc.z], 0.9)) continue; this._smash(pc); } } } } }
  }
  _smash(pc) { const g = this.g; if (!g.build.pieces.includes(pc)) return; g.audio.play('metalHit', { at: [pc.x, pc.y + 1, pc.z], vol: 1, max: 120 }); g.fx.burst([pc.x, pc.y + 1, pc.z], 26, [0.45, 0.4, 0.32], 6, 1.1, 0.12);
    if (pc.type === 'flag' && g.territory && g.territory.destroyTC) return g.territory.destroyTC(pc);
    if (g.struct && g.struct.structs().includes(pc)) { g.struct._break(pc); g.struct.collapse && g.struct.collapse(); return; }
    g.build.remove(pc, false); g.net && g.net.onBuild && g.net.onBuild('del', pc); }
  // ---------- malhas ----------
  _meshes() { if (this.meshes) return this.meshes; const r = this.g.renderer; const out = {};
    const wheels = (mb, len) => { const blk = hex(0x1e1f22), st = hex(0x55585e); for (const z of [-len / 2 + 2.4, len / 2 - 2.4]) { mb.setColor(blk, 0.6); mb.box(M(0, 0.45, z), 2.4, 0.5, 3.0, blk); for (const sz of [-0.8, 0.8]) for (const sx of [-0.74, 0.74]) { mb.setColor(st, 0.4); mb.cylinder(M(sx, 0.42, z + sz, 0, 1, 0, Math.PI / 2), 0.42, 0.42, 0.14, 10, st); } } };
    { const mb = new MeshBuilder(); const yel = hex(0xe8b21a), red = hex(0xb02a22), dk = hex(0x2a2c30), gl = hex(0x8fb4c8), L = LOCO; wheels(mb, L);
      mb.setColor(dk, 0.5); mb.box(M(0, 1.0, 0), 3.0, 0.4, L, dk); mb.setColor(yel, 0.8); mb.box(M(0, 2.3, -1.5), 2.7, 2.2, L - 6, yel); mb.setColor(red, 0.8); mb.box(M(0, 1.45, -1.5), 2.75, 0.35, L - 6, red);
      mb.setColor(yel, 0.8); mb.box(M(0, 2.55, L / 2 - 2.6), 3.0, 2.7, 4.6, yel); mb.setColor(dk, 0.5); mb.box(M(0, 4.0, L / 2 - 2.6), 3.1, 0.25, 4.8, dk); mb.setColor(gl, 0.1); mb.box(M(0, 3.2, L / 2 - 0.28), 2.4, 0.9, 0.06, gl); for (const sx of [-1, 1]) mb.box(M(sx * 1.51, 3.2, L / 2 - 2.6), 0.05, 0.8, 2.4, gl);
      mb.setColor(red, 0.8); mb.box(M(0, 1.4, L / 2 + 0.05), 3.0, 0.7, 0.3, red); mb.setColor(hex(0xfff2c0), 0.0); for (const sx of [-0.9, 0.9]) mb.box(M(sx, 1.95, L / 2 + 0.2), 0.35, 0.25, 0.05, hex(0xfff2c0));
      mb.setColor(dk, 0.5); for (let k = 0; k < 6; k++) mb.box(M(0, 3.45, -L / 2 + 2 + k * 1.6), 1.6, 0.06, 0.9, dk); mb.cylinder(M(0, 3.7, -2), 0.3, 0.3, 0.6, 8, dk); out.loco = r.createMesh(mb.build()); }
    { const mb = new MeshBuilder(); const L = CAR, body = hex(0x2f5d8a), str = hex(0xd8d4c8), dk = hex(0x2a2c30), gl = hex(0x9ab8cc); wheels(mb, L); mb.setColor(dk, 0.5); mb.box(M(0, 1.0, 0), 2.9, 0.4, L, dk);
      mb.setColor(body, 0.8); mb.box(M(0, 2.45, 0), 2.9, 2.5, L - 0.4, body); mb.setColor(str, 0.8); mb.box(M(0, 2.1, 0), 2.95, 0.22, L - 0.4, str); mb.setColor(hex(0x5e6268), 0.5); mb.roundBox(M(0, 3.85, 0), 2.8, 0.4, L - 0.6, hex(0x5e6268), 0.15);
      mb.setColor(gl, 0.1); for (const sx of [-1, 1]) for (let k = 0; k < 7; k++) mb.box(M(sx * 1.46, 2.9, -L / 2 + 1.6 + k * 1.95), 0.05, 0.75, 1.3, gl); out.coach = r.createMesh(mb.build()); }
    { const mb = new MeshBuilder(); const L = CAR, c = hex(0x8a3a24), dk = hex(0x2a2c30); wheels(mb, L); mb.setColor(dk, 0.5); mb.box(M(0, 1.0, 0), 2.9, 0.4, L, dk); mb.setColor(c, 0.85); mb.box(M(0, 2.6, 0), 2.9, 2.8, L - 0.4, c);
      mb.setColor(shade(c, 0.7), 0.85); for (let k = 0; k < 9; k++) mb.box(M(0, 2.6, -L / 2 + 0.8 + k * 1.68), 2.95, 2.8, 0.1, shade(c, 0.7)); mb.setColor(hex(0x3a3c40), 0.5); for (const sx of [-1, 1]) mb.box(M(sx * 1.47, 2.4, 0), 0.05, 2.2, 3.2, hex(0x3a3c40)); out.box = r.createMesh(mb.build()); }
    { const mb = new MeshBuilder(); const L = CAR, c = hex(0xc8ccd0), dk = hex(0x2a2c30); wheels(mb, L); mb.setColor(dk, 0.5); mb.box(M(0, 1.0, 0), 2.9, 0.4, L, dk); mb.setColor(c, 0.45); mb.cylinder(M(0, 2.55, 0, 0, 1, Math.PI / 2), 1.45, 1.45, L - 1.2, 14, c);
      mb.setColor(shade(c, 0.8), 0.45); for (const z of [-L / 2 + 0.6, L / 2 - 0.6]) mb.sphere(M(0, 2.55, z), 1.42, 10, 6, shade(c, 0.8)); mb.cylinder(M(0, 4.05, 0), 0.4, 0.4, 0.3, 8, dk); out.tank = r.createMesh(mb.build()); }
    if (GLB) for (const [k, v] of Object.entries(GLB)) out[k] = r.createMesh(v.data); this.meshes = out; return out; }
  render(items, eye) { if (!this.list.length) return; const ms = this._meshes(); const lights = [];
    for (const tr of this.list) { if (tr.near > 900) continue; for (const u of tr.units) { const q = u.pose; if (!q) continue; if (Math.hypot(q.x - eye[0], q.z - eye[2]) > 700) continue;
        items.push({ mesh: ms[u.kind], model: mat4.compose([q.x, q.y, q.z], q.yaw, 1, -q.pitch, 0), sphere: [q.x, q.y + 2, q.z, u.len / 2 + 2] }); }
      const lo = tr.units[0].pose; if (lo && (this.g.env.time < 0.27 || this.g.env.time > 0.73)) lights.push({ pos: [lo.x + Math.sin(lo.yaw) * 10, lo.y + 2, lo.z + Math.cos(lo.yaw) * 10], range: 26, col: [1.6, 1.4, 1.0] }); }
    return lights; }
  // estado para o mapa e para o HUD
  info() { return this.list.map((tr) => { const q = tr.units[0].pose; return q ? { x: q.x, z: q.z, name: tr.name, stop: tr.stop && tr.stop.name, left: tr.left } : null; }).filter(Boolean); }
}
