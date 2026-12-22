import { iconSrc } from './farm_icons.js';
// Usina nuclear (por dentro): porta de aço do prédio de entrada, armários e baús de urânio — tudo só abre com o MAÇARICO.
// • Baú: 1 a 5 discos de urânio (o maçarico cheio corta só 2 baús). Armário: maleta de contenção e coisas úteis.
// • Maleta de contenção: cabem 15 discos; TRAVAR sela a maleta (não abre mais). Lavar no rio com sabonete e vender a um mercador (só compra travada e lavada).
// • Saldo (🪙): o dinheiro do jogo — vem da venda das maletas e é gasto nos mercadores.
import { mat4 } from '../engine/math.js';
import { ITEMS, RADV } from './items.js';
import { lockerMesh, chestMesh, doorMesh } from './nuclear.js';

export const MALETA_VALOR = 50000; // maleta cheia (15/15)
const JOB = { door: { t: 10, gas: 30, name: 'a porta de aço' }, locker: { t: 5, gas: 20, name: 'a trava do armário' }, chest: { t: 8, gas: 50, name: 'a trava do baú' } };
const REGROW_DAYS = 3;
export const fmtSaldo = (v) => '🪙 ' + Math.round(v).toLocaleString('pt-BR');

export class NukePlant {
  constructor(g) { this.g = g; this.key = 'plant'; this.saldo = 0; this.st = { door: 0, L: {}, C: {}, cut: {} }; this.job = null; this._w = null; this.cols = [];
    g.regSave('plant', { save: () => ({ saldo: this.saldo, st: this.st }), load: (d) => { this.saldo = (d && d.saldo) || 0; this.st = (d && d.st) || { door: 0, L: {}, C: {}, cut: {} }; this.st.cut = this.st.cut || {}; this.job = null; this._syncCols(); this._hud(true); } });
    g.regInteract((p) => this._interacts(p)); }
  get NP() { return this.g.world && this.g.world.nukePlant; }
  // ---------- colisores (refeitos quando o mundo muda) ----------
  _init() { const g = this.g, w = g.world; if (this._w === w) return; this._w = w; for (const c of this.cols) g.physics.remove(c); this.cols = []; const N = w && w.nukePlant; if (!N) return;
    const box = (o, hx, hz, h) => { const c = g.physics.add({ type: 'box', x: o.x, z: o.z, hx, hz, rot: o.rot, y0: o.y - 0.3, y1: o.y + h }); this.cols.push(c); return c; };
    N.lockers.forEach((o) => box(o, 0.45, 0.28, 2.0)); N.chests.forEach((o) => box(o, 0.65, 0.4, 0.72));
    const D = N.door; this.doorCol = g.physics.add({ type: 'box', x: D.hx + Math.cos(D.rot) * 0.75, z: D.hz - Math.sin(D.rot) * 0.75, hx: 0.75, hz: 0.08, rot: D.rot, y0: D.y, y1: D.y + 2.3 }); this.cols.push(this.doorCol); this._syncCols(); }
  _syncCols() { if (this.doorCol) this.doorCol.ghost = !!this.st.door; }
  day() { return this.g.env ? this.g.env.day : 0; }
  isOpen(kind, i) { const m = kind === 'locker' ? this.st.L : this.st.C; return m[i] !== undefined; }
  // ---------- E ----------
  _interacts(p) { const N = this.NP; if (!N) return []; const g = this.g, out = []; if (Math.abs(N.site.x - p[0]) > 140 || Math.abs(N.site.z - p[2]) > 140) return out;
    const torch = g.equip.hand === 'blowtorch', lbl = (kind, i, what) => { const k = this._key(kind, i), c = this.st.cut[k] || 0; if (this.job && this.job.key === k) return '✋ Parar de cortar';
      return torch ? `🔥 Cortar ${JOB[kind].name}${c > 0 ? ` (${Math.round(c * 100)}%)` : ''} · gasta ${JOB[kind].gas}% do gás` : `🔒 ${what} — só abre com o maçarico`; };
    const D = N.door; if (!this.st.door && Math.abs(D.y - p[1]) < 3) out.push({ x: D.x, y: D.y + 1.2, z: D.z, r: 2.4, prio: 2, label: lbl('door', -1, 'Porta de aço trancada'), use: () => this._start('door', -1, D) });
    N.lockers.forEach((o, i) => { if (this.isOpen('locker', i) || Math.abs(o.y - p[1]) > 2.5) return; const f = this._front(o, 0.6); out.push({ x: f[0], y: o.y + 1.1, z: f[1], r: 1.9, prio: 2, label: lbl('locker', i, 'Armário trancado'), use: () => this._start('locker', i, o) }); });
    N.chests.forEach((o, i) => { if (this.isOpen('chest', i) || Math.abs(o.y - p[1]) > 2.5) return; const f = this._front(o, 0.7); out.push({ x: f[0], y: o.y + 0.6, z: f[1], r: 1.9, prio: 2, label: lbl('chest', i, 'Baú de urânio trancado'), use: () => this._start('chest', i, o) }); });
    return out; }
  _front(o, d) { return [o.x + Math.sin(o.rot) * d, o.z + Math.cos(o.rot) * d]; }
  _key(kind, i) { return kind === 'door' ? 'door' : kind + i; }
  _start(kind, i, o) { const g = this.g, T = g.torch, k = this._key(kind, i);
    if (this.job) { const same = this.job.key === k; this._stop(same ? '✋ Corte parado (o progresso fica salvo)' : null); if (same) return; }
    if (g.equip.hand !== 'blowtorch') return g.ui.toast('🔒 Trancado com aço reforçado — precisa do MAÇARICO na mão para cortar', 'warn');
    if (!T || T.fuel <= 0) return g.ui.toast(g.inv.count('gascyl') ? 'Sem gás — aperte R para trocar o cilindro' : 'Sem gás no maçarico — precisa de um cilindro de gás', 'warn');
    const at = kind === 'door' ? [o.x - Math.sin(o.rot) * 0.6, o.y + 1.1, o.z - Math.cos(o.rot) * 0.6] : kind === 'locker' ? [...(() => { const f = this._front(o, 0.3); return [f[0], o.y + 1.05, f[1]]; })()] : [...(() => { const f = this._front(o, 0.42); return [f[0], o.y + 0.45, f[1]]; })()];
    this.job = { kind, i, o, key: k, at, t: (this.st.cut[k] || 0) * JOB[kind].t }; g.ui.toast(`🔥 Cortando ${JOB[kind].name} — aperte E de novo para parar`, 'info'); }
  _stop(msg) { const g = this.g, P = g.player; if (g.torch) g.torch.extJob = false; P.torchPose = false; P.torchAim = null; this.job = null; g.ui.readProgress(null); if (msg) g.ui.toast(msg, 'info'); }
  // ---------- por quadro ----------
  update(dt) { const g = this.g; if (g.state !== 'playing') return; this._init(); this._hud(); const N = this.NP; if (!N) return; const P = g.player, T = g.torch;
    // armários e baús voltam a ficar trancados e cheios depois de alguns dias (com você longe)
    this._rg = (this._rg || 0) - dt; if (this._rg <= 0) { this._rg = 5; const d = this.day(), far = Math.hypot(N.site.x - P.pos[0], N.site.z - P.pos[2]) > N.site.r + 60;
      if (far) for (const m of [this.st.L, this.st.C]) for (const k of Object.keys(m)) if (d >= m[k] + REGROW_DAYS) delete m[k]; }
    const J = this.job; if (!J) return; const spec = JOB[J.kind];
    const away = Math.hypot(J.at[0] - P.pos[0], J.at[2] - P.pos[2]) > 2.8 || Math.abs(J.at[1] - P.pos[1] - 1) > 2.2;
    if (away || g.equip.hand !== 'blowtorch' || P.dead) return this._stop('Corte interrompido');
    if (T.fuel <= 0) return this._stop(g.inv.count('gascyl') ? '⛽ Acabou o gás — troque o cilindro (R) e continue: o corte fica salvo' : '⛽ Acabou o gás — o corte fica salvo até você voltar com outro cilindro');
    T.extJob = true; P.torchPose = true; P.torchAim = J.at; P.vel[0] = P.vel[2] = 0; P.yaw = Math.atan2(J.at[0] - P.pos[0], J.at[2] - P.pos[2]); if (!T.lit() && g.audio.samples && g.audio.samples.macarico_loop) return; /* espera acender */
    J.t += dt; T.fuel = Math.max(0, T.fuel - spec.gas / spec.t * dt); const k = Math.min(1, J.t / spec.t); this.st.cut[J.key] = k;
    const zig = [J.at[0], J.at[1] + Math.sin(J.t * 2.6) * (J.kind === 'door' ? 0.8 : 0.15), J.at[2]]; P.torchAim = zig; T._flame(dt, zig, true);
    g.ui.readProgress(k, `Cortando ${spec.name}`); if (k >= 1) { delete this.st.cut[J.key]; this._stop(null); this._open(J); } }
  _open(J) { const g = this.g, N = this.NP, d = this.day(), o = J.o; if (g.netClient && g.net) { (this._pend || (this._pend = {}))[J.kind === 'door' ? 'door' : (J.kind === 'locker' ? 'L' : 'C') + J.i] = performance.now(); g.net.mirror.act({ a: 'plant', k: J.kind, i: J.i }); } /* multiplayer: o dono marca para todos (loot é um só) */ g.audio.play('metalHit', { at: J.at }); g.fx && g.fx.burst(J.at, 26, [1, 0.6, 0.2], 3, 0.5, 0.04);
    if (J.kind === 'door') { this.st.door = 1; this._syncCols(); g.ui.toast('🚪 Porta de aço cortada — entre na usina', 'ok'); return; }
    const items = []; const f = this._front(o, J.kind === 'chest' ? 0.95 : 0.75);
    if (J.kind === 'chest') { this.st.C[J.i] = d; const n = 1 + Math.floor(Math.random() * 5); items.push(['uranio', n, 100]); g.ui.toast(`☢️ Baú aberto: ${n} disco(s) de urânio`, 'ok'); }
    else { this.st.L[J.i] = d; if (Math.random() < 0.7) items.push(['maleta_u0', 1, 60]); if (Math.random() < 0.4) items.push(['soap', 1, 40]); if (Math.random() < 0.35) items.push(['radpills', 1 + Math.floor(Math.random() * 2), 40]); if (Math.random() < 0.3) items.push(['gascyl', 1, 40]); if (!items.length) items.push(['scrap', 2, 40]);
      g.ui.toast(items.some((q) => q[0] === 'maleta_u0') ? '🧳 Armário aberto: tem uma MALETA DE CONTENÇÃO' : '🔓 Armário aberto', 'ok'); }
    g.drops.push({ items, x: f[0], y: o.y + 0.05, z: f[1], box: true, rot: o.rot }); }
  // ---------- desenho ----------
  render(items, eye) { const N = this.NP; if (!N) return; if (Math.abs(N.site.x - eye[0]) > 260 || Math.abs(N.site.z - eye[2]) > 260) return; const r = this.g.renderer;
    if (!this.M) this.M = { l0: r.createMesh(lockerMesh(false)), l1: r.createMesh(lockerMesh(true)), c0: r.createMesh(chestMesh(false)), c1: r.createMesh(chestMesh(true)), door: r.createMesh(doorMesh()) };
    N.lockers.forEach((o, i) => items.push({ mesh: this.isOpen('locker', i) ? this.M.l1 : this.M.l0, model: mat4.compose([o.x, o.y, o.z], o.rot), sphere: [o.x, o.y + 1, o.z, 1.4] }));
    N.chests.forEach((o, i) => items.push({ mesh: this.isOpen('chest', i) ? this.M.c1 : this.M.c0, model: mat4.compose([o.x, o.y, o.z], o.rot), sphere: [o.x, o.y + 0.5, o.z, 1.2] }));
    const D = N.door, a = this.st.door ? 1.75 : 0; this._da = (this._da || 0) + (a - (this._da || 0)) * 0.06; items.push({ mesh: this.M.door, model: mat4.compose([D.hx, D.y, D.hz], D.rot + this._da), sphere: [D.x, D.y + 1.2, D.z, 2] }); }
  // ---------- saldo (HUD) ----------
  addSaldo(v) { this.saldo = Math.max(0, this.saldo + v); this._hud(true); }
  _hud(force) { const el0 = document.getElementById('pname'); if (!el0) return; let el = this._el; if (!el) { el = this._el = document.createElement('div'); el.id = 'saldoHud'; el.style.cssText = 'position:fixed;left:16px;top:36px;color:#ffe08a;font:700 14px/1.2 Barlow,system-ui,sans-serif;text-shadow:0 1px 3px #000,0 0 6px #000;z-index:31;pointer-events:none'; document.body.appendChild(el); }
    const show = this.g.state === 'playing' && !document.getElementById('hud')?.classList.contains('hidden'); el.style.display = show ? '' : 'none'; const t = 'Saldo ' + fmtSaldo(this.saldo); if (force || el._t !== t) { el._t = t; el.textContent = t; } }
  // ---------- maleta de contenção ----------
  openMaleta(idx) { const g = this.g, e = g.inv.slots[idx]; if (!e || !/^maleta_/.test(e.id)) return; this._me = e; this._renderMaleta(); if (!this._kd) { this._kd = (q) => { if (q.code === 'Escape') { q.preventDefault(); q.stopPropagation(); this.closeMaleta(); } }; window.addEventListener('keydown', this._kd, true); } }
  closeMaleta() { const el = document.getElementById('maletaPanel'); if (el) el.remove(); this._me = null; this._confirm = false; if (this._kd) { window.removeEventListener('keydown', this._kd, true); this._kd = null; } }
  _renderMaleta() { const g = this.g, e = this._me; if (!e || !g.inv.items.includes(e)) return this.closeMaleta(); const it = ITEMS[e.id], sealed = !!it.maletaS, n = sealed ? it.maletaS : it.maleta, have = g.inv.count('uranio');
    let d = document.getElementById('maletaPanel'); if (!d) { d = document.createElement('div'); d.id = 'maletaPanel'; d.style.cssText = 'position:fixed;inset:0;z-index:9400;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.5)'; document.body.appendChild(d); for (const ev of ['mousedown', 'pointerdown', 'wheel']) d.addEventListener(ev, (q) => q.stopPropagation()); }
    const cell = (k) => `<div style="width:54px;height:54px;border-radius:8px;background:${k < n ? '#203a1c' : 'rgba(0,0,0,.35)'};border:2px solid ${k < n ? '#7adf4a' : '#555'};display:flex;align-items:center;justify-content:center">${k < n ? `<img src="${iconSrc('uranio')}" style="width:44px;height:44px">` : ''}</div>`;
    const B = (q, t, bg, dis) => `<button data-m="${q}" ${dis ? 'disabled' : ''} style="font:inherit;font-weight:700;padding:8px 14px;border-radius:8px;border:none;background:${bg};color:#fff;cursor:pointer;${dis ? 'opacity:.4;' : ''}">${t}</button>`;
    d.innerHTML = `<div style="background:#2a2e32;color:#e8ecef;border:3px solid #8a9096;border-radius:14px;padding:16px 20px;font-family:Barlow,sans-serif;min-width:380px;box-shadow:0 12px 40px #000">
      <div style="display:flex;align-items:center;gap:10px"><img src="${iconSrc(sealed ? 'maleta_sel' : 'maleta')}" style="width:56px"><div><div style="font-size:21px;font-weight:800">${sealed ? '🔒 Maleta selada' : 'Maleta de contenção'} — ${n}/15</div><div style="font-size:13px;opacity:.8">${sealed ? `Travada. Lave no rio com sabonete e leve ao Arthur (paga ${fmtSaldo(Math.round(MALETA_VALOR * n / 15))}).` : `Discos de urânio no inventário: <b>${have}</b>`}</div></div></div>
      <div style="display:grid;grid-template-columns:repeat(5,54px);gap:6px;margin:14px 0">${Array.from({ length: 15 }, (_, k) => cell(k)).join('')}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${sealed ? '' : B('put1', '+1 disco', '#2f6a3a', !have || n >= 15) + B('putAll', 'Colocar todos', '#2f6a3a', !have || n >= 15) + B('take1', '−1 disco', '#5a5a5a', n <= 0) + B('lock', this._confirm ? 'Confirmar: TRAVAR (não abre mais)' : '🔒 TRAVAR', '#9a2a2a', n <= 0)}${B('close', 'Fechar', '#44484c')}</div>
      ${!sealed && n > 0 && n < 15 ? '<div style="font-size:12px;opacity:.75;margin-top:8px">A maleta cheia (15/15) vale 🪙 50.000 — incompleta vale menos.</div>' : ''}</div>`;
    d.querySelectorAll('[data-m]').forEach((b) => b.onclick = () => this._maletaAct(b.dataset.m)); }
  _maletaAct(q) { const g = this.g, e = this._me; if (q === 'close') return this.closeMaleta(); if (!e) return; const it = ITEMS[e.id]; if (it.maletaS) return; let n = it.maleta;
    if (q === 'put1' || q === 'putAll') { const k = Math.min(15 - n, q === 'put1' ? 1 : g.inv.count('uranio')); if (k > 0 && g.inv.remove('uranio', k) === k) { n += k; e.id = 'maleta_u' + n; e.rad = 100; g.audio.play('metalHit', { vol: 0.4 }); } this._confirm = false; }
    else if (q === 'take1') { if (n > 0 && g.inv.add('uranio', 1, { rad: 100 })) { n--; e.id = 'maleta_u' + n; } this._confirm = false; }
    else if (q === 'lock') { if (!this._confirm) { this._confirm = true; } else { e.id = 'maleta_s' + n; e.rad = 100; this._confirm = false; g.audio.play('metalHit'); g.ui.toast(`🔒 Maleta travada com ${n}/15 discos. Agora lave no rio com sabonete e venda a um mercador.`, 'ok'); } }
    g.inv._changed(); g.ui.refresh && g.ui.refresh(); this._renderMaleta(); }
  // ---------- venda ao Arthur ----------
  sealedIn() { return this.g.inv.items.filter((e) => ITEMS[e.id] && ITEMS[e.id].maletaS); }
  sellToArthur() { const g = this.g, L = this.sealedIn(); if (!L.length) return g.ui.toast('Você não tem maleta selada', 'warn'); const dirty = L.filter((e) => RADV(e.rad) > 0);
    if (dirty.length) { g.ui.toast(`☢️ O Arthur não aceita: ${dirty.length} maleta(s) ainda contaminada(s). Lave no rio com sabonete primeiro.`, 'warn'); return; }
    let tot = 0; for (const e of L) { const n = ITEMS[e.id].maletaS; tot += Math.round(MALETA_VALOR * n / 15); g.inv.items.splice(g.inv.items.indexOf(e), 1); } g.inv._changed(); this.addSaldo(tot); g.audio.play('skill'); g.ui.toast(`💰 O Arthur comprou ${L.length} maleta(s): +${fmtSaldo(tot)}`, 'ok'); }
}
