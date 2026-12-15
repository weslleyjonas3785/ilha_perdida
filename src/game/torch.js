// Maçarico (cilindro de gás + bico): segurando o botão esquerdo sai a chama.
// • Portão de ferro e grade de ferro: onde a chama passa fica uma marca vermelha incandescente; quando o contorno fecha,
//   aquele pedaço é cortado e cai no chão (vira um buraco de verdade na peça, com colisão).
// • Contêiner do porto: "E" na porta com o maçarico na mão → o personagem corta a trava (animação com faíscas) e depois
//   "E" abre as portas; dentro tem caixas com loot bom. Alguns contêineres são reforçados e não cortam.
// • Barra no topo da tela mostra quanto gás ainda tem; R troca o cilindro (precisa de um cilindro de gás na mochila).
import { MeshBuilder, M, hex, shade } from '../engine/mesh.js';
import { mat4 } from '../engine/math.js';
import { carSpec } from './props.js';
import { STYPES } from './struct.js';
import { cargoDoorMesh } from './bigprops.js';

const BURN = 1.6, CARGO_T = 6, CUT_TYPES = new Set(['s_bars', 's_gate']), CAR_T = 120; /* desmontar um carro velho leva uns 2 minutos */
const CCOL = [0x8a3a2a, 0x2a5a8a, 0x3a7a4a, 0xa07a2a, 0x6a6e72];

export function blowtorchMesh() { const mb = new MeshBuilder(); const red = hex(0xb02a22), st = hex(0x9aa0a6), dk = hex(0x2a2c30), br = hex(0xc8a040);
  mb.setColor(red, 0.5); mb.cylinder(M(0, -0.02, 0), 0.055, 0.055, 0.26, 10, red); mb.sphere(M(0, 0.11, 0), 0.055, 10, 6, red); mb.setColor(br, 0.4); mb.cylinder(M(0, 0.17, 0), 0.02, 0.02, 0.05, 8, br);
  mb.setColor(dk, 0.6); mb.box(M(0, 0.2, 0.04), 0.03, 0.03, 0.1, dk); mb.setColor(st, 0.4); mb.cylinder(M(0, 0.2, 0.17, 0, 1, Math.PI / 2), 0.012, 0.009, 0.2, 8, st); mb.cylinder(M(0, 0.2, 0.28, 0, 1, Math.PI / 2), 0.016, 0.012, 0.03, 8, shade(st, 0.7));
  return mb.build(); }

export class Torch {
  constructor(g) { this.g = g; this.fuel = 100; this.cargo = new Map(); this.trails = new Map(); this.deb = []; this.active = false; this.auto = null; this.hissT = 0; }
  serialize() { return { fuel: +this.fuel.toFixed(1), cargo: [...this.cargo.entries()] }; }
  load(o) { this.fuel = o && typeof o.fuel === 'number' ? o.fuel : 100; this.cargo = new Map(o && o.cargo ? o.cargo : []); this._syncDoors(); }
  reset() { this.fuel = 100; this.cargo.clear(); this.trails.clear(); this.deb = []; this.auto = null; }
  isOpen(p) { const s = this.cargo.get(p.cid); return !!(s && s.open); }
  stateOf(p) { return this.cargo.get(p.cid) || { cut: 0, open: false }; }
  setCargo(cid, st, remote) { this.cargo.set(cid, st); this._syncDoors(); const N = this.g.net; if (!remote && N && N.active) N.send({ to: 'all', t: 'cargo', cid, st }); }
  _syncDoors() { const w = this.g.world; for (const p of w.cargos || []) if (p.doorCol) p.doorCol.ghost = this.isOpen(p); }
  holding() { return this.g.equip.hand === 'blowtorch'; }
  // ---------- por quadro ----------
  update(dt, act) { this._update(dt, act); this._sound(dt); this._share(dt); }
  // chama acesa: luz forte (vê-se de longe à noite) e, em multiplayer, os outros veem a luz e ouvem o maçarico e o metal retorcendo
  burning() { const on = this.active || !!this.auto || !!this.carJob || !!this.extJob; return on && this.lit() && !!this._tip; }
  _share(dt) { const g = this.g, N = g.net; const now = performance.now(); this.remote = (this.remote || []).filter((r) => r.until > now);
    if (!this.burning()) return; if ((this._metT = (this._metT || 0) - dt) <= 0) { this._metT = 1.4 + Math.random() * 1.6; g.audio.play('metalHit', { at: this._tip, vol: 0.4, rate: 0.55 + Math.random() * 0.2 }); }
    if (N && N.active && (this._shT = (this._shT || 0) - dt) <= 0) { this._shT = 0.4; N.send({ to: 'all', t: 'tch', p: this._tip.map((v) => +(+v).toFixed(2)) }); } }
  remoteTip(o) { if (!Array.isArray(o.p)) return; const g = this.g, now = performance.now(); let r = this.remote.find((q) => Math.hypot(q.p[0] - o.p[0], q.p[2] - o.p[2]) < 3); if (!r) { r = { p: o.p, until: 0, snd: 0 }; this.remote.push(r); g.audio.play('macarico_liga', { at: o.p, vol: 0.8, max: 60 }); } r.p = o.p; r.until = now + 700;
    if (now - r.snd > 1900) { r.snd = now; g.audio.play(g.audio.samples && g.audio.samples.macarico_loop ? 'macarico_loop' : 'torchHiss', { at: o.p, vol: 0.7, max: 60 }); } if (Math.random() < 0.18) g.audio.play('metalHit', { at: o.p, vol: 0.45, rate: 0.6, max: 60 }); if (Math.random() < 0.5) g.fx.burst(o.p, 3, [1, 0.7, 0.2], 2.5, 0.35, 0.025, -6); }
  lights(list) { const t = performance.now() / 1000; const fl = 0.8 + 0.2 * Math.sin(t * 47) * Math.sin(t * 13); const add = (p) => list.push({ pos: [p[0], p[1] + 0.15, p[2]], range: 26, col: [3.2 * fl, 4.4 * fl, 7.5 * fl] }); if (this.burning()) add(this._tip); for (const r of this.remote || []) add(r.p); }
  // som real do maçarico: acende (liga), chama contínua (laço) enquanto corta, e desliga no fim ou ao cancelar
  _sound(dt) { const g = this.g, A = g.audio; if (!A || !A.samples || !A.samples.macarico_loop) return; const now = performance.now(), on = this.active || !!this.auto || !!this.carJob || !!this.extJob; const at = this.g.player.pos.slice();
    if (on && !this._burn) { this._burn = now; A.play('macarico_liga', { vol: 0.9 }); }
    if (on && this._burn && !this._loopV && now - this._burn > 2300) this._loopV = A.voice('macarico_loop', { loop: true, vol: 0.75 });
    if (this._loopV) this._loopV.update();
    if (!on && this._burn) { if (this._loopV) { this._loopV.stop(0.25); this._loopV = null; } if (now - this._burn > 400) A.play('macarico_desliga', { vol: 0.85 }); this._burn = 0; } void at; void dt; }
  lit() { return !!this._burn && performance.now() - this._burn > 700; } /* a chama azul só sai depois que acende */
  cancelJob(msg) { const P = this.g.player; if (!this.auto && !this.carJob) return false; this.auto = null; this.carJob = null; P.torchPose = false; P.torchAim = null; this.active = false; this._cancelT = performance.now(); this.g.ui.toast(msg || '✋ Corte cancelado', 'info'); return true; }
  _update(dt, act) {
    const g = this.g, P = g.player, bar = document.getElementById('torchBar'); const on = this.holding() && !P.dead && g.state === 'playing';
    if (bar) { bar.classList.toggle('hidden', !on); if (on) { const k = Math.max(0, this.fuel); bar.querySelector('i').style.width = k + '%'; bar.querySelector('b').textContent = `🔥 Maçarico: ${k.toFixed(0)}%${k <= 0 ? (g.inv.count('gascyl') ? ' — R troca o cilindro' : ' — sem gás') : ''}`; } }
    this._debUpdate(dt);
    if (!on) { this.active = false; this.auto = null; this.carJob = null; P.torchPose = false; return; }
    if ((this.auto || this.carJob) && act && act.interact && performance.now() - (this._jobT0 || 0) > 400) { this.cancelJob(); return; } /* E de novo: cancela o corte na hora */
    if (act.reload || (g.input.keys && g.input.keys.has && g.input.keys.has('KeyR') && this.fuel <= 0)) this.refill();
    // desmontando um carro velho (automático, depois do E)
    if (this.carJob) { const a = this.carJob, car = a.car; const d = Math.hypot(car.x - P.pos[0], car.z - P.pos[2]); if (d > 6 || this.fuel <= 0) { this.carJob = null; P.torchPose = false; g.ui.toast(this.fuel <= 0 ? 'Acabou o gás do maçarico' : 'Desmonte interrompido', 'warn'); return; }
      if (!this.lit()) { this.active = true; return; } a.t += dt; this.fuel = Math.max(0, this.fuel - BURN * 0.8 * dt * 12 / CAR_T); /* gasta o gás de um desmonte (não o tempo todo em chama cheia) */ this.active = true;
      // vai de um ponto para outro do carro: anda até a emenda, estica o braço e corta de ponta a ponta (porta, capô, porta-malas, rodas…)
      if (!a.cuts) { const ry = car.rot || 0, c = Math.cos(ry), s = Math.sin(ry); const cs = carSpec(car.seed || 1); const L = cs.L / 2 + 0.05, W = cs.W / 2 + 0.08; const toW = (lx, ly, lz) => [car.x + lx * c + lz * s, (car.y ?? g.world.height(car.x, car.z)) + ly, car.z - lx * s + lz * c];
        // comprimento do carro no eixo x local, largura no z: portas dos dois lados, capô e porta-malas
        a.cuts = [[[-0.5, 0.9, W], [0.5, 0.45, W]], [[0.6, 0.95, W], [-0.9, 0.5, W]], [[L, 0.85, 0.5], [L, 0.85, -0.5]], [[0.5, 0.45, -W], [-0.5, 0.9, -W]], [[-0.9, 0.95, -W], [0.6, 0.5, -W]], [[-L, 0.8, -0.5], [-L, 0.8, 0.5]]].map(([p0, p1]) => { const nx = Math.abs(p0[0]) >= L - 0.01 ? Math.sign(p0[0]) : 0, nz = Math.abs(p0[2]) >= W - 0.01 ? Math.sign(p0[2]) : 0; return { a: toW(...p0), b: toW(...p1), stand: toW((p0[0] + p1[0]) / 2 + nx * 0.95, 0, (p0[2] + p1[2]) / 2 + nz * 0.95) }; }); }
      const seg = CAR_T / a.cuts.length, i = Math.min(a.cuts.length - 1, Math.floor(a.t / seg)), u = (a.t - i * seg) / seg, C = a.cuts[i]; const walk = Math.min(1, u / 0.12), cutU = Math.max(0, (u - 0.12) / 0.88);
      { const st = C.stand; P.pos[0] += (st[0] - P.pos[0]) * Math.min(1, dt * 3 * walk + dt); P.pos[2] += (st[2] - P.pos[2]) * Math.min(1, dt * 3 * walk + dt); P.pos[1] = g.world.height(P.pos[0], P.pos[2]); }
      const zig = Math.sin(cutU * Math.PI * 6) * 0.05; const at = [C.a[0] + (C.b[0] - C.a[0]) * cutU, C.a[1] + (C.b[1] - C.a[1]) * cutU + zig, C.a[2] + (C.b[2] - C.a[2]) * cutU]; P.torchPose = u > 0.08; P.torchAim = at; if (u > 0.1) this._flame(dt, at, true); else this.active = false; P.yaw = Math.atan2(at[0] - P.pos[0], at[2] - P.pos[2]);

      if (bar) { const left = Math.max(0, CAR_T - a.t); bar.querySelector('b').textContent = `🔥 Desmontando o carro… ${Math.round(Math.min(1, a.t / CAR_T) * 100)}% · falta ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')} · gás ${this.fuel.toFixed(0)}%`; const fi = bar.querySelector('i'); if (fi) fi.style.width = Math.min(100, a.t / CAR_T * 100) + '%'; } if ((a.clank = (a.clank || 0) - dt) <= 0) { a.clank = 1.2 + Math.random(); g.audio.play('metalHit', { at, vol: 0.5 }); }
      if (a.t >= CAR_T) { this.carJob = null; P.torchPose = false; P.torchAim = null; g.dismantleCar(car); } return; }
    // cortando a trava do contêiner (automático, depois do E)
    if (this.auto) { const a = this.auto; const p = a.p; const d = Math.hypot(p.x - P.pos[0], p.z - P.pos[2]); if (d > 5 || this.fuel <= 0) { this.auto = null; g.ui.toast(this.fuel <= 0 ? 'Acabou o gás do maçarico' : 'Corte interrompido', 'warn'); return; }
      this.active = true; P.torchPose = true; P.yaw = Math.atan2(a.at[0] - P.pos[0], a.at[2] - P.pos[2]); if (!this.lit()) return; /* acendendo */
      a.t += dt; this.fuel = Math.max(0, this.fuel - BURN * dt); const at2 = [a.at[0], a.at[1] + Math.sin(a.t * 2.4) * 0.3, a.at[2]]; this._flame(dt, at2, true); P.torchAim = at2; /* corta subindo e descendo pela trava */ const st = this.stateOf(p); st.cut = Math.min(1, a.t / CARGO_T); this.cargo.set(p.cid, st);
      if (bar) bar.querySelector('b').textContent = `🔥 Cortando a trava… ${Math.round(st.cut * 100)}% · gás ${this.fuel.toFixed(0)}%`;
      if (a.t >= CARGO_T) { this.auto = null; P.torchPose = false; P.torchAim = null; st.cut = 1; this.setCargo(p.cid, st); g.audio.play('metalHit', { at: a.at }); g.ui.toast('🔓 Trava cortada — aperte E para abrir o contêiner', 'ok'); } return; }
    this.active = !!(g.input.mouse.left && g.input.locked !== false) && this.fuel > 0 && !g.ui.anyOpen;
    if (g.input.mouse.left && this.fuel <= 0 && !this._emptyMsg) { this._emptyMsg = true; g.ui.toast(g.inv.count('gascyl') ? 'Sem gás — aperte R para trocar o cilindro' : 'Sem gás — precisa de um cilindro de gás', 'warn'); }
    if (!g.input.mouse.left) this._emptyMsg = false;
    if (!this.active) return; this.fuel = Math.max(0, this.fuel - BURN * dt);
    const ray = this._ray(); const hit = this._hitPanel(ray); const tip = hit ? hit.at : [ray.o[0] + ray.d[0] * 1.2, ray.o[1] + ray.d[1] * 1.2, ray.o[2] + ray.d[2] * 1.2]; this._flame(dt, tip, !!hit);
    if (hit) this._cutAt(hit, dt); else { const ch = this._hitCargo(ray); if (ch) { const st = this.stateOf(ch.p); if (!ch.p.torch) { if (!this._hardMsg) { this._hardMsg = true; g.ui.toast('Esse contêiner é reforçado — o maçarico não corta', 'warn'); } } else if (!st.cut || st.cut < 1) { st.cut = Math.min(1, (st.cut || 0) + dt / CARGO_T); this.cargo.set(ch.p.cid, st); if (st.cut >= 1) { this.setCargo(ch.p.cid, st); g.ui.toast('🔓 Trava cortada — aperte E para abrir o contêiner', 'ok'); } } } }
  }
  refill() { const g = this.g; if (this.fuel >= 99) return; if (!g.inv.count('gascyl')) { g.ui.toast('Precisa de um cilindro de gás para trocar', 'warn'); return; } g.inv.remove('gascyl', 1); this.fuel = 100; g.audio.play('click'); g.ui.toast('🔥 Cilindro de gás trocado (100%)', 'ok'); }
  // E num carro velho do cenário com o maçarico na mão: desmonta (sucata, ferro e às vezes uma peça de veículo)
  carCut(car) { const g = this.g; if (this.carJob || this.auto) { this.cancelJob(); return; } if (performance.now() - (this._cancelT || 0) < 500) return; if (!this.holding()) return g.ui.toast('Precisa do maçarico na mão para desmontar o carro', 'warn'); if (this.fuel <= 0) return g.ui.toast('Sem gás no maçarico', 'warn'); if (car.cut) return; this._jobT0 = performance.now(); this.carJob = { car, t: 0 }; g.ui.toast('🔥 Desmontando o carro com o maçarico… fique perto (E cancela)', 'info'); }
  // E na porta do contêiner
  interact(p) { const g = this.g; const st = this.stateOf(p); if (this.auto || this.carJob) { this.cancelJob(); return; } if (performance.now() - (this._cancelT || 0) < 500) return;
    if (st.open) return; if (st.cut >= 1) { st.open = true; this.setCargo(p.cid, st); g.audio.play('metalHit', { at: [p.x, p.y + 1, p.z] }); g.ui.toast('Contêiner aberto', 'ok'); return; }
    if (!this.holding()) { g.ui.toast(p.torch ? '🔒 Trancado com cadeado de aço — corte a trava com um maçarico' : '🔒 Contêiner reforçado — não dá para abrir', 'warn'); return; }
    if (!p.torch) { g.ui.toast('Esse contêiner é reforçado — o maçarico não corta', 'warn'); return; }
    if (this.fuel <= 0) { g.ui.toast('Sem gás no maçarico', 'warn'); return; }
    const c = Math.cos(p.rot), s = Math.sin(p.rot); this._jobT0 = performance.now(); g.ui.toast('🔥 Cortando a trava — aperte E de novo para cancelar', 'info'); this.auto = { p, t: (st.cut || 0) * CARGO_T, at: [p.x + 0.9 * c + 3.05 * s, p.y + 1.25, p.z - 0.9 * s + 3.05 * c] }; }
  promptFor(p) { const st = this.stateOf(p); if (st.open) return null; if (st.cut >= 1) return 'Abrir o contêiner'; if (!p.torch) return 'Contêiner reforçado (não abre)'; return this.holding() ? 'Cortar a trava com o maçarico' : 'Contêiner trancado (precisa de maçarico)'; }
  // ---------- mira ----------
  _ray() { const c = this.g.cam; const e = c.eye, t = c.target; const d = [t[0] - e[0], t[1] - e[1], t[2] - e[2]]; const l = Math.hypot(...d) || 1; return { o: e, d: d.map((q) => q / l) }; }
  // portão/grade de ferro: acerta o plano da peça (u ao longo da largura, v altura)
  _hitPanel(ray) { const g = this.g, P = g.player.pos; let best = null;
    for (const p of g.build.pieces) { if (!CUT_TYPES.has(p.type) || Math.hypot(p.x - P[0], p.z - P[2]) > 4) continue; const nx = Math.sin(p.rot), nz = Math.cos(p.rot), xx = Math.cos(p.rot), xz = -Math.sin(p.rot);
      const den = ray.d[0] * nx + ray.d[2] * nz; if (Math.abs(den) < 1e-4) continue; const t = ((p.x - ray.o[0]) * nx + (p.z - ray.o[2]) * nz) / den; if (t < 0 || t > 4.5) continue;
      const hx = ray.o[0] + ray.d[0] * t, hy = ray.o[1] + ray.d[1] * t, hz = ray.o[2] + ray.d[2] * t; const u = (hx - p.x) * xx + (hz - p.z) * xz, v = hy - p.y; if (Math.abs(u) > 1.5 || v < 0 || v > 3) continue;
      if (Math.hypot(hx - P[0], hz - P[2]) > 2.8) continue; if ((p.data && p.data.holes || []).some((h) => u > h[0] && u < h[2] && v > h[1] && v < h[3])) continue; if (!best || t < best.t) best = { p, t, u, v, at: [hx, hy, hz] }; }
    return best; }
  _hitCargo(ray) { const g = this.g, P = g.player.pos; for (const p of g.world.cargos || []) { if (Math.abs(p.x - P[0]) > 6 || Math.abs(p.z - P[2]) > 6 || this.isOpen(p)) continue; const c = Math.cos(p.rot), s = Math.sin(p.rot); const dx = p.x + 3 * s, dz = p.z + 3 * c; // centro da porta
      const nx = s, nz = c; const den = ray.d[0] * nx + ray.d[2] * nz; if (Math.abs(den) < 1e-4) continue; const t = ((dx - ray.o[0]) * nx + (dz - ray.o[2]) * nz) / den; if (t < 0 || t > 4.5) continue; const hx = ray.o[0] + ray.d[0] * t, hy = ray.o[1] + ray.d[1] * t, hz = ray.o[2] + ray.d[2] * t;
      const u = (hx - dx) * c + (hz - dz) * -s; if (Math.abs(u) < 1.25 && hy > p.y && hy < p.y + 2.6 && Math.hypot(hx - P[0], hz - P[2]) < 2.8) return { p, at: [hx, hy, hz] }; } return null; }
  // marca o caminho da chama; quando o contorno fecha, corta o pedaço
  _cutAt(h, dt) { const g = this.g, p = h.p; let tr = this.trails.get(p); if (!tr) { tr = { pts: [], len: 0, t: 0 }; this.trails.set(p, tr); } tr.t = 0; const last = tr.pts[tr.pts.length - 1];
    if (last && Math.hypot(h.u - last[0], h.v - last[1]) < 0.045) return; if (last) tr.len += Math.hypot(h.u - last[0], h.v - last[1]); tr.pts.push([h.u, h.v, performance.now()]); if (tr.pts.length > 900) tr.pts.splice(0, 300);
    const n = tr.pts.length; if (tr.len < 1.0 || n < 20) return;
    for (let k = 0; k < n - 18; k++) { const q = tr.pts[k]; if (Math.hypot(q[0] - h.u, q[1] - h.v) > 0.14) continue; const poly = tr.pts.slice(k); let A = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; A += a[0] * b[1] - b[0] * a[1]; } A = Math.abs(A) / 2;
      if (A < 0.12) continue; let u0 = 9, v0 = 9, u1 = -9, v1 = -9; for (const q2 of poly) { u0 = Math.min(u0, q2[0]); u1 = Math.max(u1, q2[0]); v0 = Math.min(v0, q2[1]); v1 = Math.max(v1, q2[1]); }
      u0 = Math.max(-1.5, u0); u1 = Math.min(1.5, u1); v0 = Math.max(0, v0 < 0.15 ? 0 : v0); v1 = Math.min(3, v1); this._makeHole(p, [+u0.toFixed(2), +v0.toFixed(2), +u1.toFixed(2), +v1.toFixed(2)]); this.trails.delete(p); return; } }
  _makeHole(p, h) { const g = this.g; p.data = p.data || {}; p.data.holes = (p.data.holes || []).concat([h]); if (g.struct && g.struct.rebuildCols) g.struct.rebuildCols(p);
    const xx = Math.cos(p.rot), xz = -Math.sin(p.rot); const cu = (h[0] + h[2]) / 2, cv = (h[1] + h[3]) / 2; const at = [p.x + xx * cu, p.y + cv, p.z + xz * cu];
    this.deb.push({ at, w: h[2] - h[0], h: h[3] - h[1], rot: p.rot, vy: 0, vx: Math.sin(p.rot) * (Math.random() < 0.5 ? 1 : -1) * 1.2, vz: Math.cos(p.rot) * 0.4, ang: 0, t: 0, gate: p.type === 's_gate', land: false });
    g.audio.play('metalHit', { at }); g.fx.burst(at, 30, [1, 0.55, 0.15], 3, 0.6, 0.05); g.ui.toast('✂ Pedaço cortado', 'ok'); }
  _debUpdate(dt) { const g = this.g; for (const d of this.deb) { d.t += dt; if (d.land) continue; d.vy -= 9.8 * dt; d.at[0] += d.vx * dt; d.at[2] += d.vz * dt; d.at[1] += d.vy * dt; d.ang = Math.min(1.5, d.ang + dt * 2.2); const gy = g.world.height(d.at[0], d.at[2]) + 0.05; if (d.at[1] - d.h / 2 * Math.cos(d.ang) <= gy) { d.at[1] = gy + 0.03; d.ang = Math.PI / 2; d.land = true; g.audio.play('metalHit', { at: d.at, vol: 0.7 }); } }
    this.deb = this.deb.filter((d) => d.t < 90); for (const [p, tr] of this.trails) { tr.t += dt; if (tr.t > 25 || !g.build.pieces.includes(p)) this.trails.delete(p); } }
  // chama azul + faíscas no ponto
  _flame(dt, at, onMetal) { const g = this.g, fx = g.fx; this.hissT -= dt; if (this.hissT <= 0 && !(g.audio.samples && g.audio.samples.macarico_loop)) { this.hissT = 0.32; g.audio.play('torchHiss', { at, vol: 0.8 }); }
    const hp = g.player.handWorldPos ? g.player.handWorldPos() : at; this._tip = at; this._hand = hp;
    if (fx && fx.burst && Math.random() < dt * 30) fx.burst(at, onMetal !== false ? 4 : 1, [1, 0.7, 0.2], 2.5, 0.35, 0.025, -6); }
  // ---------- desenho ----------
  _meshes() { if (this.M) return this.M; const r = this.g.renderer; const mk = (fn) => { const mb = new MeshBuilder(); fn(mb); return r.createMesh(mb.build()); };
    this.M = { doors: CCOL.map((c) => r.createMesh(cargoDoorMesh(hex(c)))), dot: mk((mb) => { mb.setColor([1, 0.3, 0.05], 0); mb.box(M(0, 0, 0), 0.05, 0.05, 0.05, [1, 0.3, 0.05]); }), flame: mk((mb) => { mb.setColor([0.4, 0.7, 1], 0); mb.cylinder(M(0, 0, 0, 0, 1, Math.PI / 2), 0.012, 0.03, 0.22, 6, [0.45, 0.75, 1]); }),
      plate: mk((mb) => { const c = hex(0x5a6066); mb.setColor(c, 0.5); mb.box(M(0, 0, 0), 1, 1, 0.05, c); }) }; return this.M; }
  render(items, eye) { const g = this.g, ms = this._meshes(), now = performance.now();
    for (const p of g.world.cargos || []) { if (Math.abs(p.x - eye[0]) > 140 || Math.abs(p.z - eye[2]) > 140) continue; const st = this.stateOf(p); const k = st.open ? 1 : 0; p._ang = (p._ang || 0) + (k * 1.9 - (p._ang || 0)) * 0.08; const a = p._ang;
      const base = mat4.compose([p.x, p.y, p.z], p.rot); const mesh = ms.doors[(p.hue || 0) % 5];
      items.push({ mesh, model: mat4.mul(mat4.create(), base, mat4.compose([-1.22, 0, 3.0], -a)), sphere: [p.x, p.y + 1.3, p.z, 4] });
      items.push({ mesh, model: mat4.mul(mat4.create(), base, mat4.compose([1.22, 0, 3.0], Math.PI + a)), sphere: [p.x, p.y + 1.3, p.z, 4] });
      if (st.cut > 0 && !st.open) { const c = Math.cos(p.rot), s = Math.sin(p.rot); const n = Math.floor(st.cut * 18); for (let i = 0; i < n; i++) { const an = i / 18 * 6.283; const lx = 0.9 + Math.cos(an) * 0.18, ly = 1.25 + Math.sin(an) * 0.18; items.push({ mesh: ms.dot, model: mat4.compose([p.x + lx * c + 3.09 * s, p.y + ly, p.z - lx * s + 3.09 * c], p.rot), sphere: [p.x, p.y + 1, p.z, 1], emissive: 3, shadow: false }); } } }
    // marcas vermelhas do corte (esfriam devagar)
    for (const [p, tr] of this.trails) { const xx = Math.cos(p.rot), xz = -Math.sin(p.rot), nx = Math.sin(p.rot), nz = Math.cos(p.rot); for (let i = 0; i < tr.pts.length; i += 1) { const [u, v, t0] = tr.pts[i]; const age = (now - t0) / 1000; const heat = Math.max(0.25, 1 - age / 20);
        for (const sd of [-1, 1]) items.push({ mesh: ms.dot, model: mat4.compose([p.x + xx * u + nx * sd * 0.07, p.y + v, p.z + xz * u + nz * sd * 0.07], p.rot), sphere: [p.x, p.y + 1.5, p.z, 3], emissive: 1 + heat * 3, tint: [1, 0.25 + heat * 0.3, 0.05, 1], shadow: false }); } }
    for (const d of this.deb) items.push({ mesh: ms.plate, model: mat4.mul(mat4.create(), mat4.compose(d.at, d.rot, 1, d.ang, 0), mat4.compose([0, 0, 0], 0, [d.w, d.h, d.gate ? 1 : 0.6])), sphere: [d.at[0], d.at[1], d.at[2], 2], tint: d.t < 6 ? [1.6, 0.6, 0.35, 1] : undefined });
    if ((this.active || this.extJob) && this.lit() && this.g.player.toolModel) { const TM = this.g.player.toolModel; const t = mat4.transformPoint(TM, [0, 0.2, 0.31]); const fl = 0.9 + Math.random() * 0.35; // a chama sai do bico do maçarico (na mão)
      items.push({ mesh: ms.flame, model: mat4.mul(mat4.create(), TM, mat4.compose([0, 0.2, 0.31], 0, [1, 1, fl])), sphere: [t[0], t[1], t[2], 1], emissive: 4, alpha: 0.85, shadow: false });
      items.push({ mesh: ms.flame, model: mat4.mul(mat4.create(), TM, mat4.compose([0, 0.2, 0.31], 0, [0.55, 0.55, fl * 0.6])), sphere: [t[0], t[1], t[2], 1], emissive: 7, tint: [1, 1, 1.4, 1], shadow: false }); } }
  light() { if (!(this.active || this.extJob) || !this.lit()) return null; const TM = this.g.player.toolModel; const p = TM ? mat4.transformPoint(TM, [0, 0.2, 0.45]) : this._tip; return p ? { pos: p, range: 6, col: [1.2, 1.4, 2.2] } : null; }
}
export const TORCH_CUTS = CUT_TYPES; export { STYPES };
