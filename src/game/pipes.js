// Encanamento: bomba d'água + canos de ferro + reservatório.
// • A bomba (bancada tecnológica) precisa do MOTOR DA BOMBA e do FILTRO instalados (E na bomba → painel) e de energia:
//   fio de cobre da SAÍDA de uma bateria (direto, por painel elétrico ou por um interruptor) até a bomba.
// • Canos (bancada do ferreiro): com um cano na mão, olhe para o motor da bomba (entrada) ou para a saída da bomba,
//   ou para a ponta de um cano já colocado: fica VERDE → clique para encaixar. R muda a direção (joelho / T) ou o
//   tamanho (cano reto: 2 m, 1 m, 0,5 m). X recolhe o último cano daquela ponta.
// • ENTRADA (motor): a ponta solta do cano tem que estar DENTRO da água de rio ou lago (água do mar é salgada).
// • SAÍDA: a ponta do cano tem que chegar na boca, em cima do reservatório. A bomba enche o reservatório e desliga
//   sozinha quando ele enche (volta a ligar quando baixa de 90%).
import { mat4 } from '../engine/math.js';
import { MeshBuilder, M, hex } from '../engine/mesh.js';
import { segMesh } from './machines.js';
import { ITEMS } from './items.js';
import { WATER } from './world.js';
import { PUMP_GLB } from './pump_glb.js';
import * as FARM from './farm.js';

export const PIPE_ITEMS = { pipe_s: 's', pipe_l: 'l', pipe_t: 't' };
export const TANK_CAP = 500, PUMP_W = 80, FLOW = 2.5; // litros, watts, litros por segundo
const R = 0.07, REACH = 5, MAXP = 160, LENS = [2, 1, 0.5], LEN_NM = ["grande 2 m", "médio 1 m", "pequeno 0,5 m"];
const PORTS = { in: { p: [-0.62, 0.32, 0], d: [-1, 0, 0] }, out: { p: [0.62, 0.62, 0], d: [1, 0, 0] } };
const TANK_IN = [0, 2.02, 0], SPR_IN = [0.3, 0.36, 0], SPR_R = 6; // boca do reservatório (em cima) e do chuveiro de irrigação (do lado); raio que o chuveiro molha
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const near = (a, b, e = 0.06) => Math.abs(a[0] - b[0]) < e && Math.abs(a[1] - b[1]) < e && Math.abs(a[2] - b[2]) < e;
const rnd = (v) => v.map((x) => Math.round(x * 1000) / 1000);
const norm = (v) => { const l = Math.hypot(...v) || 1; return rnd(v.map((x) => x / l)); };
const neg = (v) => v.map((x) => -x || 0);
const horiz = (v) => Math.abs(v[1]) < 0.5;

export function pipeHandMesh(k) {
  const mb = new MeshBuilder(); const c = hex(0x8a8e94), dk = hex(0x55585c); mb.setColor(c, 0.5);
  if (k === 's') mb.cylinder(M(0, -0.25, 0), 0.04, 0.04, 0.55, 8, c);
  else { mb.cylinder(M(0, -0.1, 0), 0.045, 0.045, 0.28, 8, c); mb.box(M(0, 0.18, 0), 0.11, 0.11, 0.11, dk); mb.box(M(0.14, 0.18, 0), 0.26, 0.08, 0.08, c); if (k === 't') mb.box(M(-0.14, 0.18, 0), 0.26, 0.08, 0.08, c); }
  return mb.build();
}
// peças com modelo (pump_glb.js): motor elétrico, cano reto, joelho e T
function glbPart(name) { const D = PUMP_GLB[name], b = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0)); const P = new Int16Array(b(D.pos).buffer), C = b(D.col); const mb = new MeshBuilder();
  for (let t = 0; t < D.n; t++) { const o = t * 9, v = [0, 1, 2].map((q) => [P[o + q * 3] / 1000, P[o + q * 3 + 1] / 1000, P[o + q * 3 + 2] / 1000]); let c = [C[t * 3] / 255, C[t * 3 + 1] / 255, C[t * 3 + 2] / 255]; if (name !== 'motor') c = c.map((v, k) => [0.5, 0.52, 0.55][k] * 0.8 + v * 0.2); /* cano: ferro liso (a textura pontilhava) */ mb.setColor(c, 0.45); mb.flatTri(v[0], v[1], v[2], c); } return mb.build(); }
function motorMesh() { return glbPart('motor'); }
function filterMesh() { const mb = new MeshBuilder(); const w = hex(0xd8dde2), b = hex(0x2a6ab0); mb.setColor(w, 0.7); mb.cylinder(M(-0.57, 0.12, 0.05), 0.08, 0.08, 0.24, 10, w); mb.setColor(b, 0.6); mb.cylinder(M(-0.57, 0.36, 0.05), 0.085, 0.085, 0.04, 10, b); return mb.build(); } // filtro na linha de entrada
function sprHeadMesh() { const mb = new MeshBuilder(); const m = hex(0x8a8e94), b = hex(0x2a8a4a); mb.setColor(b, 0.5); mb.cylinder(M(0, 0, 0), 0.05, 0.05, 0.08, 8, b); mb.setColor(m, 0.5); for (const s of [1, -1]) { mb.box(M(0, 0.06, s * 0.14), 0.03, 0.03, 0.28, m); mb.box(M(0, 0.08, s * 0.28, 0, 1, s * 0.5), 0.03, 0.06, 0.04, m); } return mb.build(); } // cabeça do chuveiro (2 braços que giram)
function leverMesh() { const mb = new MeshBuilder(); const k = hex(0x1a1a1a), r = hex(0xc83020); mb.setColor(k, 0.5); mb.box(M(0, 0.05, 0), 0.025, 0.1, 0.025, k); mb.setColor(r, 0.6); mb.box(M(0, 0.11, 0), 0.05, 0.03, 0.04, r); return mb.build(); }
// matriz a partir dos eixos X, Y (colunas), escala e posição
function axesMat(X, Y, s, c) { const Z = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]]; const m = mat4.create(); m[0] = X[0] * s; m[1] = X[1] * s; m[2] = X[2] * s; m[4] = Y[0] * s; m[5] = Y[1] * s; m[6] = Y[2] * s; m[8] = Z[0] * s; m[9] = Z[1] * s; m[10] = Z[2] * s; m[12] = c[0]; m[13] = c[1]; m[14] = c[2]; return m; }
function cubeMesh(col) { const mb = new MeshBuilder(); const c = hex(col); mb.setColor(c, 0.02); mb.box(M(0, 0, 0), 1, 1, 1, c); return mb.build(); }

export class PipeSystem {
  constructor(g) { this.g = g; this.rot = 0; this.target = null; this.ghost = null; this._t = 0; const r = g.renderer;
    this._faucet(); this._sprUse(); this.mesh = { seg: r.createMesh(glbPart('straight')), elbow: r.createMesh(glbPart('elbow')), tee: r.createMesh(glbPart('tee')), lever: r.createMesh(leverMesh()), fit: r.createMesh(segMesh(hex(0x55585c))), motor: r.createMesh(motorMesh()), filter: r.createMesh(filterMesh()), cube: r.createMesh(cubeMesh(0x3a8ad8)), head: r.createMesh(sprHeadMesh()), led: r.createMesh(cubeMesh(0xffffff)) }; }
  _faucet() { this.g.regInteract((p) => { const out = []; for (const pp of this.pumps()) { if (Math.abs(pp.x - p[0]) > 3 || Math.abs(pp.z - p[2]) > 3) continue; const d = this.data(pp), q = mat4.transformPoint(pp.model, [0.2, 0.26, 0.33]); out.push({ x: q[0], y: q[1], z: q[2], r: 1.1, prio: 1.2, label: () => (d.on ? '🔴 Desligar a bomba' : '🟢 Ligar a bomba') + (d.on && !d.run ? ' (sem energia, motor, filtro ou água)' : ''), use: () => { d.on = !d.on; this.g.audio.play('click'); this.g.ui.toast(d.on ? '🟢 Bomba ligada' : '🔴 Bomba desligada', 'info'); } }); } /* chave da bomba */ for (const tk of this.tanks()) { if (Math.abs(tk.x - p[0]) > 3 || Math.abs(tk.z - p[2]) > 3) continue; const f = mat4.transformPoint(tk.model, [0.32, 0.3, 1.05]); const lv = Math.floor((tk.data && tk.data.level) || 0);
      out.push({ x: f[0], y: f[1] - 0.3, z: f[2], r: 1.6, prio: 0.8, label: `🚰 Torneira do reservatório (${lv} L)`, use: () => this.g.ui.choose(`🚰 Torneira — ${lv} L de água filtrada`, [['💧 Encher garrafas (10 L cada)', () => this.fillBottles(tk), lv >= 10 ? null : 'pouca água'], ['🥤 Beber', () => this.drink(tk), lv >= 2 ? null : 'vazio']]) }); } return out; }); }
  _sprUse() { this.g.regInteract((p) => { const out = []; for (const q of this.sprinklers()) { if (Math.abs(q.x - p[0]) > 3 || Math.abs(q.z - p[2]) > 3) continue; const d = q.data = q.data || {};
      out.push({ x: q.x, y: q.y + 1.2, z: q.z, r: 1.4, prio: 1.2, label: () => (d.open ? '🚿 Fechar o chuveiro' : '🚿 Abrir o chuveiro') + (d.open && !d.run ? ' (sem água: leve o cano da SAÍDA da bomba ligada até a boca dele)' : ''), use: () => { d.open = !d.open; this.g.audio.play('click'); this.g.ui.toast(d.open ? '🚿 Chuveiro aberto: com a bomba bombeando ele rega os canteiros em volta (6 m)' : '🚿 Chuveiro fechado', 'info'); } }); } return out; }); }
  pumps() { return this.g.build.pieces.filter((p) => p.type === 'pump'); }
  tanks() { return this.g.build.pieces.filter((p) => p.type === 'wtank'); }
  sprinklers() { return this.g.build.pieces.filter((p) => p.type === 'sprinkler'); }
  sinks() { return this.g.build.pieces.filter((p) => p.type === 'wtank' || p.type === 'sprinkler'); } // onde o cano da saída pode chegar
  holding() { const h = this.g.equip.hand; return !!(h && PIPE_ITEMS[h] && this.g.inv.count(h) > 0); }
  data(p) { const d = p.data = p.data || {}; d.pipes = d.pipes || []; if (d.on === undefined) d.on = true; return d; }
  port(p, side) { const P = PORTS[side]; const a = mat4.transformPoint(p.model, P.p), b = mat4.transformPoint(p.model, add(P.p, P.d)); const d = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); return { p: rnd(a), d, ref: d }; }
  tankIn(t) { return mat4.transformPoint(t.model, t.type === 'sprinkler' ? SPR_IN : TANK_IN); }
  // pontas livres (porta da bomba sem cano + ponta de cano sem nada encaixado)
  ends(p, side) { const d = this.data(p); const out = []; const used = (q) => d.pipes.some((x) => near(x.o, q.p));
    const pt = this.port(p, side); if (!used(pt)) out.push({ ...pt, pump: p, side, port: true });
    for (const x of d.pipes) if (x.side === side) for (const e of x.ends) if (!e.sealed && !used(e)) out.push({ ...e, pump: p, side, pipe: x }); return out; }
  // geometria do cano novo encaixado numa ponta: segmentos para desenhar e pontas novas
  shape(t, e, rot) { if (t === 'c') { const segs = []; for (let i = 1; i < e.pts.length; i++) segs.push([e.pts[i - 1], e.pts[i]]); return { segs, joint: e.pts[1], ends: [{ p: e.pts[e.pts.length - 1], d: [0, -1, 0], ref: e.ref || [0, 0, 1], sealed: true }], label: 'conexão do reservatório' }; }
    const d = e.d, o = e.p; const ref = horiz(d) ? d : e.ref || [0, 0, 1]; const s1 = horiz(d) ? norm([d[2], 0, -d[0]]) : norm([ref[2], 0, -ref[0]]); const s2 = neg(s1); const dn = [0, -1, 0], up = [0, 1, 0];
    const mk = (v) => ({ d: v, ref: horiz(v) ? v : ref });
    if (t === 's') { const L = LENS[rot % LENS.length]; const b = add(o, d, L); return { segs: [[o, b]], ends: [{ p: rnd(b), ...mk(d) }], label: LEN_NM[rot % LENS.length] }; }
    if (t === 'l') { const opts = horiz(d) ? [[dn, 'para baixo'], [s1, 'para o lado'], [s2, 'para o outro lado'], [up, 'para cima']] : [[ref, 'frente'], [s1, 'lado'], [neg(ref), 'trás'], [s2, 'outro lado']]; const [v, nm] = opts[rot % opts.length]; const c = add(o, d, 0.25), b = add(c, v, 0.25);
      return { segs: [[o, c], [c, b]], joint: c, ends: [{ p: rnd(b), ...mk(v) }], label: nm }; }
    const opts = horiz(d) ? [[[s1, s2], 'lados'], [[d, dn], 'reto + baixo'], [[d, s1], 'reto + lado'], [[d, s2], 'reto + outro lado']] : [[[s1, s2], 'lados'], [[ref, neg(ref)], 'frente e trás'], [[d, ref], 'reto + frente'], [[d, s1], 'reto + lado']];
    const [vs, nm] = opts[rot % opts.length]; const c = add(o, d, 0.3); return { segs: [[o, c], ...vs.map((v) => [c, add(c, v, 0.3)])], joint: c, ends: vs.map((v) => ({ p: rnd(add(c, v, 0.3)), ...mk(v) })), label: nm };
  }
  inWater(q) { const w = this.g.world; if (q[1] > WATER - 0.15) return 0; if (w.height(q[0], q[2]) > q[1] + 0.25) return 0; return w.isSalt(q[0], q[2]) ? -1 : 1; }

  // ---------- mão: mirar, girar, encaixar, recolher ----------
  _aim() { const g = this.g, e = g.cam.eye, t = g.cam.target; let v = [t[0] - e[0], t[1] - e[1], t[2] - e[2]]; const l = Math.hypot(...v) || 1; v = v.map((x) => x / l); const P = g.player.pos; let best = null, bd = 1e9;
    for (const p of this.pumps()) { if (Math.hypot(p.x - P[0], p.z - P[2]) > 60) continue; for (const side of ['in', 'out']) for (const en of this.ends(p, side)) {
      const w = [en.p[0] - e[0], en.p[1] - e[1], en.p[2] - e[2]]; const k = w[0] * v[0] + w[1] * v[1] + w[2] * v[2]; if (k < 0.2 || Math.hypot(en.p[0] - P[0], en.p[1] - P[1] - 1, en.p[2] - P[2]) > REACH) continue;
      const perp = Math.hypot(w[0] - v[0] * k, w[1] - v[1] * k, w[2] - v[2] * k); const lim = 0.35 + k * 0.05; if (perp < lim && perp / lim + k * 0.02 < bd) { bd = perp / lim + k * 0.02; best = en; } } }
    if (this.g.equip.hand && PIPE_ITEMS[this.g.equip.hand]) for (const tk of this.sinks()) { const q = this.tankIn(tk); if (Math.hypot(q[0] - P[0], q[2] - P[2]) > REACH + 2) continue; // mirando na boca do reservatório: liga a ponta de saída mais perto até ela
      const w = [q[0] - e[0], q[1] - e[1], q[2] - e[2]]; const k = w[0] * v[0] + w[1] * v[1] + w[2] * v[2]; if (k < 0.2) continue; const perp = Math.hypot(w[0] - v[0] * k, w[1] - v[1] * k, w[2] - v[2] * k); if (perp > 0.7) continue;
      let fe = null, fd = 3.2; for (const p of this.pumps()) for (const en of this.ends(p, 'out')) { if (en.port) continue; const dd = Math.hypot(en.p[0] - q[0], en.p[1] - q[1], en.p[2] - q[2]); if (dd < fd) { fd = dd; fe = en; } }
      if (fe && !this._tankOf([fe])) { const top = [q[0], Math.max(q[1] + 0.3, fe.p[1]), q[2]]; const mid = [fe.p[0], top[1], fe.p[2]]; const pts = [fe.p, mid, top, [q[0], q[1] - 0.05, q[2]]].map(rnd); return { ...fe, conn: true, tank: tk, pts, label: tk.type === 'sprinkler' ? 'na BOCA do chuveiro' : 'na BOCA do reservatório' }; }
      if (!fe && !best) return { none: true, tank: tk, msg: tk.type === 'sprinkler' ? 'Traga um cano da SAÍDA da bomba até perto (3 m) da boca do chuveiro' : 'Traga um cano da SAÍDA da bomba até perto (3 m) da boca do reservatório' }; }
    return best; }
  _leafAim() { const g = this.g, e = g.cam.eye, t = g.cam.target; let v = [t[0] - e[0], t[1] - e[1], t[2] - e[2]]; const l = Math.hypot(...v) || 1; v = v.map((x) => x / l); let best = null, bd = 0.5;
    for (const p of this.pumps()) { const d = this.data(p); for (const x of d.pipes) { if (x.ends.some((en) => d.pipes.some((y) => near(y.o, en.p)))) continue; const c = x.ends.reduce((a, en) => add(a, en.p, 1 / x.ends.length), [0, 0, 0]); const m = add(c, x.o); const q = m.map((z) => z / 2);
      const w = [q[0] - e[0], q[1] - e[1], q[2] - e[2]]; const k = w[0] * v[0] + w[1] * v[1] + w[2] * v[2]; if (k < 0.2 || k > REACH + 2) continue; const perp = Math.hypot(w[0] - v[0] * k, w[1] - v[1] * k, w[2] - v[2] * k); if (perp < bd) { bd = perp; best = { p, x }; } } }
    return best; }
  input(act, dt) { const g = this.g, h = g.equip.hand; if (!this.holding()) return; const t = PIPE_ITEMS[h];
    if (!this._told) { this._told = true; g.ui.toast('🔧 Olhe para o MOTOR da bomba (entrada) ou para a SAÍDA dela, ou para a ponta de um cano: ficou verde → clique. R muda a direção/tamanho, X recolhe o último cano.', 'info'); }
    if (act.rotate || act.reload) { this.rot = (this.rot + 1) % 4; g.audio.play('click', { vol: 0.4 }); }
    if (act.block) { this.rot = (this.rot + 1) % 4; g.audio.play('click', { vol: 0.4 }); } // botão direito: escolhe o tamanho (cano reto: grande 2 m, médio 1 m, pequeno 0,5 m) ou a direção
    { const tg = this._aim(); this.hint = tg && tg.none ? tg.msg : null; this.target = tg && !tg.none ? tg : null; }
    this.ghost = this.target ? (this.target.conn ? this.shape('c', { pts: this.target.pts, ref: this.target.ref }, 0) : this.shape(t, this.target, this.rot)) : null;
    // encaixa sozinho: mirando no lugar certo (verde) por meio segundo. Depois de encaixar, tire a mira e mire na próxima ponta
    { const key = this.target ? this.target.p.join(',') + (this.target.conn ? 'c' : '') : null; if (!key) this.armed = true; if (key !== this._lastKey) { this._lastKey = key; this._dwell = 0; } else this._dwell = (this._dwell || 0) + (dt || 1 / 60);
      if (key && this.armed && this._dwell > 0.5) act = { ...act, use: true }; }
    if (act.demolish) { const L = this._leafAim(); if (L) { const d = this.data(L.p); d.pipes = d.pipes.filter((y) => y !== L.x); this._geo(L.p, true); g.give(L.x.t === 'c' ? 'pipe_' + (L.x.item || 's') : 'pipe_' + L.x.t, 1); g.audio.play('pickup'); g.ui.toast('Cano recolhido', 'info'); } }
    if (act.use && this.target && this.ghost) { const tg = this.target, d = this.data(tg.pump); if (d.pipes.length >= MAXP) return g.ui.toast(`Máximo de ${MAXP} canos por bomba`, 'warn');
      g.inv.remove(h, 1); if (tg.conn) d.pipes.push({ t: 'c', item: t, o: rnd(tg.p), d: tg.d, ref: tg.ref, side: 'out', rot: 0, pts: tg.pts, ends: this.ghost.ends }); else d.pipes.push({ t, o: rnd(tg.p), d: tg.d, ref: tg.ref, side: tg.side, rot: this.rot, ends: this.ghost.ends }); this.armed = false; this._dwell = 0; if (g.inv.count(h) < 1) g.equip.hand = null;
      g.audio.play('build', { vol: 0.6 }); this._t = 0; this._geo(tg.pump, true);
      const wet = this.ghost.ends.map((en) => this.inWater(en.p)); if (tg.side === 'in' && wet.includes(1)) g.ui.toast('💧 A ponta do cano está dentro da água', 'ok'); if (tg.side === 'in' && wet.includes(-1)) g.ui.toast('🌊 Água do mar é salgada — puxe de rio ou lago', 'warn');
      { const sk = tg.side === 'out' && this._tankOf(this.ghost.ends); if (sk) g.ui.toast(sk.type === 'sprinkler' ? '🚿 Cano encaixado no chuveiro — E no chuveiro abre' : '🛢️ Cano encaixado no reservatório', 'ok'); } }
  }
  promptHtml() { const g = this.g, t = this.target; const key = (k, s) => `<kbd>${k}</kbd>${s}`; const nm = ITEMS[g.equip.hand].name; const parts = [];
    if (t) parts.push(key('🖱', `Encaixar ${nm} (${this.ghost.label}) ${t.conn ? 'na BOCA do reservatório' : t.port ? (t.side === 'in' ? 'no MOTOR da bomba (entrada, seta verde)' : 'na SAÍDA da bomba (seta vermelha)') : 'na ponta do cano'} <span class="sub">— segure a mira que encaixa sozinho</span>`)); else if (this.hint) parts.push(`<span class="sub">${this.hint}</span>`); else parts.push(`<span class="sub">Olhe para o motor/saída da bomba ou a ponta de um cano (até ${REACH} m)</span>`);
    parts.push(key('🖱 dir. / R', g.equip.hand === 'pipe_s' ? 'tamanho (grande/médio/pequeno)' : 'direção')); parts.push(key('X', 'recolher último cano')); return parts.join('&nbsp;&nbsp;&nbsp;'); }

  // ---------- funcionamento ----------
  _sinksOf(ends) { const out = []; for (const tk of this.sinks()) { const q = this.tankIn(tk); if (ends.some((en) => Math.hypot(en.p[0] - q[0], en.p[2] - q[2]) < 0.75 && en.p[1] > q[1] - 0.4 && en.p[1] < q[1] + 0.9)) out.push(tk); } return out; }
  _tankOf(ends) { for (const tk of this.sinks()) { const q = this.tankIn(tk); for (const en of ends) if (Math.hypot(en.p[0] - q[0], en.p[2] - q[2]) < 0.75 && en.p[1] > q[1] - 0.4 && en.p[1] < q[1] + 0.9) return tk; } return null; }
  // parte "pesada" (canos, água, reservatório) a cada 0,5 s; energia/liga-desliga/cheio a cada quadro
  _geo(p, force) { const d = this.data(p); if (!force && p._geo && this.g.env.elapsed - p._geoT < 0.5) return p._geo; p._geoT = this.g.env.elapsed;
    const ins = d.pipes.some((x) => x.side === 'in') ? this.ends(p, 'in') : [], outs = d.pipes.some((x) => x.side === 'out') ? this.ends(p, 'out') : [];
    const w = ins.map((en) => this.inWater(en.p)); let msg = '';
    if (!ins.length) msg = 'Sem cano na ENTRADA (motor) — leve os canos até a água'; else if (w.includes(-1)) msg = 'A ponta do cano está no MAR: água salgada não serve';
    else if (!w.includes(1)) msg = 'A ponta do cano da entrada não está DENTRO da água (rio ou lago)'; else if (w.includes(0)) msg = 'Tem ponta de cano solta FORA da água na entrada (a bomba puxa ar)';
    const SK = this._sinksOf(outs.concat(d.pipes.filter((x) => x.side === 'out' && x.t === 'c').flatMap((x) => x.ends))); const tank = SK.find((q) => q.type === 'wtank') || null, sprs = SK.filter((q) => q.type === 'sprinkler');
    if (!msg && !tank && !sprs.length) msg = 'O cano da SAÍDA não chega na boca do reservatório (em cima dele) nem de um chuveiro de irrigação';
    return (p._geo = { msg, tank, sprs }); }
  status(p, force) { const d = this.data(p), G = this._geo(p, force); const st = { ok: false, msg: '', tank: G.tank, sprs: G.sprs || [] }; p._st = st; const sprOpen = st.sprs.some((q) => q.data && q.data.open), tankFull = !G.tank || (G.tank.data && G.tank.data.full);
    const sw = (d.links || []).map((u) => this.g.power.byUid(u)).find((o) => o && o.type === 'eswitch');
    if (!d.motor) st.msg = 'Falta instalar o MOTOR DA BOMBA'; else if (!d.filter) st.msg = 'Falta instalar o FILTRO da bomba'; else if (G.msg) st.msg = G.msg;
    else if (d.on === false) st.msg = 'Bomba desligada'; else if (sw && sw.data.on === false) st.msg = 'Interruptor desligado';
    else if (!p.powered) st.msg = 'Sem energia — puxe fio de cobre da SAÍDA de uma bateria (ou de um interruptor) até a bomba';
    else if (tankFull && !sprOpen) st.msg = G.tank ? 'Reservatório cheio — bomba desligada' : 'Chuveiro fechado — E no chuveiro para abrir'; else { st.ok = true; st.msg = sprOpen ? 'Bombeando água (chuveiro aberto)' : 'Bombeando água'; }
    return st; }
  update(dt) { const g = this.g; for (const tk of this.tanks()) { const d = tk.data = tk.data || {}; d.level = d.level || 0; if (d.full && d.level < TANK_CAP * 0.9) d.full = false; }
    for (const p of this.pumps()) { const d = this.data(p); const st = this.status(p); const was = d.run; d.run = st.ok;
      for (const q of st.sprs) q._flowT = st.ok && q.data && q.data.open ? g.env.elapsed : q._flowT; // chuveiro recebendo água agora
      if (st.ok && st.tank && !(st.tank.data && st.tank.data.full)) { const td = st.tank.data = st.tank.data || {}; td.level = Math.min(TANK_CAP, (td.level || 0) + FLOW * dt); if (td.level >= TANK_CAP) { td.full = true; d.run = false; if (Math.hypot(p.x - g.player.pos[0], p.z - g.player.pos[2]) < 40) g.ui.toast('🛢️ Reservatório cheio — a bomba desligou sozinha', 'ok'); }
        if (Math.hypot(p.x - g.player.pos[0], p.z - g.player.pos[2]) < 25) g.audio.loopAt && g.audio.loopAt('pump' + (p.data.uid || ''), 'carro', [p.x, p.y + 0.4, p.z], { max: 22, vol: 0.18, rate: 2.4 }); }
      if (was !== d.run) g.power.dirty = true; }
    { const auth = !(g.net && g.net.active && !g.net.host), now = g._clock(); this._sprT = (this._sprT || 0) - dt; const tick = this._sprT <= 0; if (tick) this._sprT = 1;
      for (const q of this.sprinklers()) { const d = q.data = q.data || {}; if (!auth) continue; const run = !!d.open && g.env.elapsed - (q._flowT || -9) < 0.6; if (d.run !== run) d.run = run;
        if (run && tick) for (const pl of g.build.pieces) { if (pl.type !== 'planter' || Math.hypot(pl.x - q.x, pl.z - q.z) > SPR_R) continue; const pd = pl.data = pl.data || {}; if ((pd.wet || 0) < now + 0.05) { FARM.rebase(pd, now); pd.wet = now + 0.12; } } } } // chuveiro aberto molha os canteiros (~3 h a cada rega)
    if (!this.holding()) { this.target = null; this.ghost = null; } }
  // reservatório: pegar água / beber
  fillBottles(tk) { const g = this.g, d = tk.data; const n = Math.min(Math.floor((d.level || 0) / 10), g.inv.room('water')); if (n < 1) return g.ui.toast((d.level || 0) < 10 ? 'O reservatório está quase vazio' : 'Inventário cheio', 'info'); d.level -= n * 10; g.give('water', n); g.audio.play('drink', { vol: 0.5 }); g.ui.toast(`💧 Encheu ${n} garrafa${n > 1 ? 's' : ''} de água potável (10 L cada)`, 'ok'); }
  drink(tk) { const g = this.g, d = tk.data, st = g.player.stats; if ((d.level || 0) < 2) return g.ui.toast('O reservatório está vazio', 'info'); if (st.thirst > 97) return g.ui.toast('Você não está com sede', 'info'); d.level -= 2; st.thirst = Math.min(100, st.thirst + 35); g.audio.play('drink'); }
  // bomba desmontada: devolve canos, motor e filtro
  onRemove(p) { const g = this.g, d = p.data; if (!d) return; const at = [p.x, p.y + 0.4, p.z]; const cnt = {}; for (const x of d.pipes || []) { const k = 'pipe_' + (x.t === 'c' ? x.item || 's' : x.t); cnt[k] = (cnt[k] || 0) + 1; }
    for (const [id, n] of Object.entries(cnt)) g.dropItem(id, n, at); if (d.motor) g.dropItem('pump_motor', 1, at); if (d.filter) g.dropItem('pump_filter', 1, at); d.pipes = []; }
  collectAll(p) { const g = this.g, d = this.data(p); let n = 0; for (const x of [...d.pipes]) { if (g.inv.add('pipe_' + (x.t === 'c' ? x.item || 's' : x.t), 1) < 1) break; d.pipes.splice(d.pipes.indexOf(x), 1); n++; } if (n) { g.audio.play('pickup'); g.ui.toast(`${n} cano(s) recolhido(s)`, 'ok'); } else g.ui.toast(d.pipes.length ? 'Inventário cheio' : 'Não há canos', 'info'); }

  // ---------- desenho ----------
  _seg(items, a, b, r, mesh, extra) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d); if (len < 1e-3) return; const h = Math.hypot(d[0], d[2]);
    items.push({ mesh, model: mat4.compose(a, h < 1e-4 ? 0 : Math.atan2(d[0], d[2]), [r, r, len], -Math.atan2(d[1], h)), sphere: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, len / 2 + 0.3], ...extra }); }
  _fit(items, c, d, mesh, extra) { this._seg(items, add(c, d, -0.06), add(c, d, 0.06), R * 1.35, mesh, extra); }
  _drawShape(items, sh, o, d, extra) { for (const [a, b] of sh.segs) this._seg(items, a, b, R, this.mesh.seg, extra); this._fit(items, o, d, this.mesh.fit, extra); if (sh.joint) { const c = sh.joint, dirs = sh.segs.map(([a, b]) => { const q = near(a, c, 0.01) ? b : a; return norm([q[0] - c[0], q[1] - c[1], q[2] - c[2]]); }); let done = false;
      if (dirs.length === 2) { items.push({ mesh: this.mesh.elbow, model: axesMat(dirs[0], neg(dirs[1]), R, c), sphere: [...c, 0.4], ...extra }); done = true; } // joelho do modelo
      else if (dirs.length === 3) { for (let i = 0; i < 3 && !done; i++) for (let k = i + 1; k < 3 && !done; k++) { const dt = dirs[i][0] * dirs[k][0] + dirs[i][1] * dirs[k][1] + dirs[i][2] * dirs[k][2]; if (dt < -0.9) { const br = dirs[3 - i - k]; items.push({ mesh: this.mesh.tee, model: axesMat(dirs[i], br, R, c), sphere: [...c, 0.4], ...extra }); done = true; } } } // T do modelo
      if (!done) items.push({ mesh: this.mesh.fit, model: mat4.compose(add(c, [0, -0.1, 0]), 0, [R * 1.5, R * 1.5, 0.2], -Math.PI / 2), sphere: [...c, 0.4], ...extra }); } }
  render(items) { const g = this.g, eye = g.renderer.camPos || g.player.pos;
    for (const p of this.pumps()) { if (Math.hypot(p.x - eye[0], p.z - eye[2]) > 160) continue; const d = this.data(p); const sph = [p.x, p.y + 0.5, p.z, 1.5];
      if (d.motor) items.push({ mesh: this.mesh.motor, model: p.model, sphere: sph }); if (d.filter) items.push({ mesh: this.mesh.filter, model: p.model, sphere: sph });
      items.push({ mesh: this.mesh.led, model: mat4.mul(mat4.create(), p.model, mat4.compose([0.2, 0.39, 0.27], 0, [0.04, 0.04, 0.04])), sphere: sph, emissive: 1.5, tint: d.run ? [0.3, 2.2, 0.4, 1] : d.on ? [2.2, 1.6, 0.2, 1] : [2, 0.3, 0.2, 1] }); // luz da chave: verde rodando, amarela ligada sem água/energia, vermelha desligada
      items.push({ mesh: this.mesh.lever, model: mat4.mul(mat4.create(), p.model, mat4.compose([0.2, 0.24, 0.315], 0, 1, d.on ? -0.7 : 0.7)), sphere: sph }); // alavanca: para cima = ligada
      for (const x of d.pipes) this._drawShape(items, this.shape(x.t, { p: x.o, d: x.d, ref: x.ref, pts: x.pts }, x.rot || 0), x.o, x.d, {});
      // setas: VERDE na entrada (motor) e VERMELHA na saída — para não confundir onde vai cada cano
      if (Math.hypot(p.x - eye[0], p.z - eye[2]) < 25) for (const [side, col] of [['in', [0.3, 2.4, 0.4, 1]], ['out', [2.6, 0.3, 0.25, 1]]]) { const pt = this.port(p, side); const bob = Math.sin((g.env.elapsed || 0) * 3) * 0.04; const a = add(pt.p, [0, 0.45 + bob, 0]); const tipDir = side === 'in' ? neg(pt.d) : pt.d; const b = add(a, tipDir, 0.3);
        this._seg(items, add(a, tipDir, -0.12), b, 0.025, this.mesh.led, { tint: col, emissive: 1.2, shadow: false }); for (const sg of [1, -1]) { const side2 = [tipDir[2] * sg, 0, -tipDir[0] * sg]; this._seg(items, b, add(add(b, tipDir, -0.13), side2, 0.1), 0.022, this.mesh.led, { tint: col, emissive: 1.2, shadow: false }); } } }
    for (const tk of this.tanks()) { if (Math.hypot(tk.x - eye[0], tk.z - eye[2]) > 160) continue; const f = Math.min(1, ((tk.data && tk.data.level) || 0) / TANK_CAP); if (f > 0.005) items.push({ mesh: this.mesh.cube, model: mat4.mul(mat4.create(), tk.model, mat4.compose([0, 0.12 + 0.9 * f, 0.905], 0, [0.12, 1.8 * f, 0.02])), sphere: [tk.x, tk.y + 1, tk.z, 2], emissive: 0.7 }); }
    for (const q of this.sprinklers()) { const dd = Math.hypot(q.x - eye[0], q.z - eye[2]); if (dd > 120) continue; const d = q.data || {}, t = g.env.elapsed || 0; const run = d.run && d.open; q._ang = (q._ang || 0) + (run ? 0.12 : 0);
      items.push({ mesh: this.mesh.head, model: mat4.compose([q.x, q.y + 1.38, q.z], q._ang, 1), sphere: [q.x, q.y + 1.4, q.z, 0.5] });
      if (run && dd < 70) for (let i = 0; i < 110; i++) { const arm = i % 2, u = (t * 0.9 + i * 0.0617) % 1, a = q._ang + arm * Math.PI + (i % 7) * 0.05 - u * 0.5, R = 0.2 + u * SPR_R * (0.75 + ((i * 37) % 10) / 40);
        const x = q.x + Math.sin(a) * R, z = q.z + Math.cos(a) * R, y = q.y + 1.4 + Math.sin(Math.PI * u) * 1.1 - u * 1.25; g.renderer.particle(x, y, z, 0.07 + u * 0.08, 0.8, 0.9, 1.0, 0.75 * (1 - u * 0.5), 0.8); } }
    if (this.holding() && this.target && this.ghost) { const ex = { tint: [0.4, 2.4, 0.5, 1], emissive: 0.6, shadow: false }; this._drawShape(items, this.ghost, this.target.p, this.target.d, ex); this._fit(items, this.target.p, this.target.d, this.mesh.led, ex); }
  }
}
