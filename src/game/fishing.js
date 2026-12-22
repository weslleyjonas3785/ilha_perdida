// Pescaria: vara de pesca com isca na ponta (minhoca ou isca artificial), lançamento na água, boia, fisgada e briga com o peixe
// (barra de tensão: segurar o botão puxa a linha; se esticar demais, arrebenta). Cada peixe rende filés (Robalo 3, Carpa 2, Acará 1).
import { MeshBuilder, M, hex, shade } from '../engine/mesh.js';
import { mat4 } from '../engine/math.js';
import { ITEMS } from './items.js';
import { WATER } from './world.js';

const WOOD = 0.63, MET = 0.5, POLY = 0.86;
export const ROD_TIP = 1.98;
export const FISH = {
  fish_bass: { str: 1.0, speed: 0.11 },
  fish_koi: { str: 0.72, speed: 0.15 },
  fish_angel: { str: 0.45, speed: 0.2 },
};
export const BAITS = ['bait_worm', 'bait_lure'];

// ---------- modelos ----------
export function rodMesh() {
  const mb = new MeshBuilder(); const wood = hex(0x9a6a3c), woodD = hex(0x7a5030), iron = hex(0x55524e), line = hex(0xd8d2c0);
  mb.setColor(wood, WOOD);
  mb.cylinder(M(0, -0.32, 0), 0.03, 0.034, 0.5, 7, wood); // cabo
  mb.setColor(woodD, WOOD); mb.cylinder(M(0, 0.16, 0), 0.038, 0.038, 0.09, 7, woodD); // anel
  mb.setColor(wood, WOOD); mb.cylinder(M(0, 0.25, 0), 0.024, 0.007, ROD_TIP - 0.25, 7, wood); // vara
  mb.setColor(iron, MET);
  mb.cylinder(M(0.06, -0.08, 0, 0, 1, 0, Math.PI / 2), 0.05, 0.05, 0.04, 9, iron); // carretilha
  mb.cylinder(M(0.1, -0.08, 0, 0, 1, 0, Math.PI / 2), 0.012, 0.012, 0.03, 6, iron); mb.box(M(0.118, -0.05, 0), 0.012, 0.07, 0.012, iron);
  for (const [y, r] of [[0.6, 0.02], [1.05, 0.016], [1.5, 0.013], [ROD_TIP - 0.04, 0.012]]) { mb.box(M(0.024, y, 0), 0.022, 0.012, r * 2, iron); }
  mb.setColor(line, POLY); mb.cylinder(M(0.04, -0.06, 0, 0, 1, 0, -0.012), 0.0025, 0.0025, ROD_TIP - 0.02, 3, line, false);
  return mb.build();
}
export function lineMesh() { const mb = new MeshBuilder(); const c = hex(0xe8e2d0); mb.setColor(c, POLY); mb.cylinder(M(0, 0, 0), 1, 1, 1, 4, c, false); return mb.build(); }
export function bobberMesh() { const mb = new MeshBuilder(); const r = hex(0xd8302a), w = hex(0xf2efe6); mb.setColor(r, POLY); mb.cylinder(M(0, -0.04, 0), 0.012, 0.04, 0.04, 8, r); mb.setColor(w, POLY); mb.cylinder(M(0, 0, 0), 0.04, 0.012, 0.045, 8, w); mb.cylinder(M(0, 0.045, 0), 0.004, 0.004, 0.05, 4, w); return mb.build(); }
export function sinkerMesh() { const mb = new MeshBuilder(); const c = hex(0x9a958a), k = hex(0xb0aaa0); mb.setColor(c, MET); mb.cylinder(M(0, -0.03, 0), 0.006, 0.016, 0.03, 6, c); mb.cylinder(M(0, 0, 0), 0.016, 0.006, 0.03, 6, c); mb.setColor(k, MET); mb.cylinder(M(0, -0.09, 0), 0.0025, 0.0025, 0.06, 3, k); return mb.build(); }
// minhoca: gomos em S pendurados no anzol (ponta em y=0, pendurada para baixo)
export function wormMesh() {
  const mb = new MeshBuilder(); const c = hex(0xb06a52), d = shade(c, 0.82); const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push([Math.sin(t * 7.5) * 0.035 * (0.4 + t), -t * 0.2, Math.cos(t * 5) * 0.008]); }
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; const dx = b[0] - a[0], dy = b[1] - a[1]; const len = Math.hypot(dx, dy); const ang = Math.atan2(dx, -dy); const col = i % 2 ? d : c; mb.setColor(col, POLY);
    mb.cylinder(M(a[0], a[1], a[2], 0, 1, 0, Math.PI + ang), 0.011 - i * 0.0003, 0.011 - (i + 1) * 0.0003, len + 0.004, 6, col); }
  return mb.build();
}
// isca artificial: peixinho de metal listrado com garatéias
export function lureMesh() {
  const mb = new MeshBuilder(); const s = hex(0xc8ccd2), b = hex(0x2a3c8a), r = hex(0xc82a2a), k = hex(0x8a8a8a);
  mb.setColor(s, MET); mb.roundBox(M(0, -0.06, 0, 0, [1, 1, 1], 0, 0), 0.018, 0.11, 0.032, s, 0.009, 2);
  mb.setColor(b, POLY); for (let i = 0; i < 4; i++) mb.box(M(0, -0.03 - i * 0.022, 0), 0.02, 0.008, 0.034, b);
  mb.setColor(r, POLY); mb.box(M(0, -0.018, 0.012), 0.02, 0.016, 0.012, r);
  mb.setColor(k, MET); for (const y of [-0.08, -0.12]) { mb.cylinder(M(0, y, 0.018, 0, 1, Math.PI / 2), 0.002, 0.002, 0.03, 3, k); mb.box(M(0, y - 0.008, 0.048), 0.012, 0.016, 0.004, k); }
  return mb.build();
}
// peixes (frente = +Z, comprimento ~0.5 m para o robalo)
export function fishMesh(id) {
  const mb = new MeshBuilder();
  if (id === 'fish_bass') {
    const body = hex(0x6f6e3a), belly = hex(0xc8c08a), dark = hex(0x3a3a22), fin = hex(0x7a6a3a);
    mb.setColor(body, POLY); mb.roundBox(M(0, 0, 0), 0.13, 0.17, 0.42, body, 0.06, 2); mb.roundBox(M(0, -0.01, 0.2), 0.11, 0.13, 0.12, body, 0.05, 2);
    mb.setColor(belly, POLY); mb.roundBox(M(0, -0.05, 0.02), 0.11, 0.08, 0.36, belly, 0.04, 2);
    mb.setColor(dark, POLY); for (let i = 0; i < 6; i++) mb.box(M(0, 0.0, -0.15 + i * 0.06), 0.134, 0.03, 0.04, dark);
    mb.setColor(fin, POLY); mb.box(M(0, 0.0, -0.27, 0, [1, 1, 1]), 0.02, 0.2, 0.1, fin); mb.box(M(0, 0.11, -0.02, 0, 1, 0.25), 0.015, 0.07, 0.22, fin); mb.box(M(0, -0.09, -0.08), 0.015, 0.05, 0.08, fin);
    for (const sx of [-1, 1]) { mb.setColor(fin, POLY); mb.box(M(sx * 0.07, -0.04, 0.1, sx * 0.5), 0.01, 0.04, 0.07, fin); mb.setColor(hex(0x111111), 0.1); mb.box(M(sx * 0.058, 0.03, 0.2), 0.012, 0.025, 0.025, hex(0x111111)); }
  } else if (id === 'fish_koi') {
    const w = hex(0xf0ece4), o = hex(0xe8622a), k = hex(0x2a2826);
    mb.setColor(w, POLY); mb.roundBox(M(0, 0, 0), 0.1, 0.12, 0.36, w, 0.05, 2); mb.roundBox(M(0, -0.005, 0.16), 0.085, 0.095, 0.1, w, 0.04, 2);
    mb.setColor(o, POLY); mb.box(M(0, 0.02, 0.1), 0.104, 0.09, 0.07, o); mb.box(M(0, 0.01, -0.06), 0.104, 0.1, 0.06, o); mb.box(M(0, 0.02, -0.15), 0.06, 0.06, 0.04, o);
    mb.setColor(k, POLY); mb.box(M(0, 0.03, 0.03), 0.105, 0.08, 0.035, k); mb.box(M(0, 0.03, -0.11), 0.105, 0.07, 0.03, k);
    mb.setColor(w, POLY); mb.box(M(0, 0.03, -0.26), 0.012, 0.18, 0.12, w); mb.box(M(0, 0.08, -0.02), 0.012, 0.05, 0.16, w);
    for (const sx of [-1, 1]) { mb.box(M(sx * 0.06, -0.05, 0.08, sx * 0.6), 0.008, 0.03, 0.08, w); mb.setColor(hex(0x111111), 0.1); mb.box(M(sx * 0.045, 0.02, 0.18), 0.01, 0.02, 0.02, hex(0x111111)); mb.setColor(w, POLY); mb.cylinder(M(sx * 0.02, -0.03, 0.21, 0, 1, 1.2), 0.004, 0.002, 0.05, 3, w); }
  } else {
    const s = hex(0xc8ccd8), b = hex(0x2e3a78);
    mb.setColor(s, POLY); mb.roundBox(M(0, 0, 0), 0.035, 0.16, 0.16, s, 0.03, 2);
    mb.setColor(b, POLY); for (const z of [-0.04, 0.02, 0.07]) mb.box(M(0, 0, z), 0.037, 0.16, 0.022, b);
    mb.box(M(0, 0.16, -0.05, 0, 1, -0.5), 0.01, 0.2, 0.06, b); mb.box(M(0, -0.16, -0.05, 0, 1, 0.5), 0.01, 0.2, 0.06, b); mb.box(M(0, 0, -0.12), 0.01, 0.12, 0.07, b);
    for (const sx of [-1, 1]) { mb.setColor(hex(0x111111), 0.1); mb.box(M(sx * 0.018, 0.02, 0.06), 0.006, 0.018, 0.018, hex(0x111111)); }
  }
  return mb.build();
}

// matriz que estica um cilindro unitário (eixo +Y, base na origem) de a até b com raio r
function segModel(a, b, r) {
  const Y = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const L = Math.hypot(Y[0], Y[1], Y[2]) || 1e-4; const n = [Y[0] / L, Y[1] / L, Y[2] / L];
  const up = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let X = [n[1] * up[2] - n[2] * up[1], n[2] * up[0] - n[0] * up[2], n[0] * up[1] - n[1] * up[0]]; const xl = Math.hypot(X[0], X[1], X[2]); X = X.map((v) => v / xl);
  const Z = [X[1] * n[2] - X[2] * n[1], X[2] * n[0] - X[0] * n[2], X[0] * n[1] - X[1] * n[0]];
  const m = mat4.create(); m.set([X[0] * r, X[1] * r, X[2] * r, 0, Y[0], Y[1], Y[2], 0, Z[0] * r, Z[1] * r, Z[2] * r, 0, a[0], a[1], a[2], 1]); return m;
}

export class Fishing {
  constructor(g) { this.g = g; g.fishing = this; setTimeout(() => g.regInteract && g.regInteract((p) => this._gutSpots(p)), 0); this.st = 'idle'; this.t = 0; this.bob = null; this.fish = null; this.T = 0; this.prog = 0; this.m = null; this.el = null; }
  // peixe no chão + faca na mão: E estripa e saem os filés
  _gutSpots(p) { const g = this.g, h = g.equip.hand; if (!h || !/knife|machete|faca/.test(h)) return []; const out = []; for (const d of g.drops || []) { if (d.death || Math.abs(d.x - p[0]) > 2.2 || Math.abs(d.z - p[2]) > 2.2) continue; const fi = (d.items || []).findIndex((q) => q && FISH[q[0]] && q[1] > 0); if (fi < 0) continue; const id = d.items[fi][0];
      out.push({ x: d.x, y: d.y + 0.2, z: d.z, r: 1.8, prio: 1.3, label: `🔪 Estripar ${ITEMS[id].name.toLowerCase()} (sai ${ITEMS[id].fish} filé${ITEMS[id].fish > 1 ? 's' : ''})`, use: () => this.gut(d, id) }); } return out; }
  gut(d, id) { const g = this.g, P = g.player; const q = d.items.find((e) => e && e[0] === id && e[1] > 0); if (!q) return; if (!P.doAction('pickup', null) && P.anim.busy) return; q[1]--; if (q[1] <= 0) d.items.splice(d.items.indexOf(q), 1); if (!d.items.length) g.drops.splice(g.drops.indexOf(d), 1);
    const n = ITEMS[id].fish || 1; g.dropItem('fish_fillet', n, [d.x, d.y + 0.1, d.z]); g.audio.play('splat', { at: [d.x, d.y, d.z], max: 20, vol: 0.6 }); g.fx && g.fx.burst([d.x, d.y + 0.1, d.z], 10, [0.55, 0.05, 0.05], 1.2, 0.5, 0.03); g.ui.toast(`🔪 Peixe estripado: ${n} filé${n > 1 ? 's' : ''} de peixe no chão`, 'ok'); }
  lv() { const S = this.g.skills; return !S ? 0 : S.has('pesca3') ? 3 : S.has('pesca2') ? 2 : S.has('pesca') ? 1 : 0; } // livros de pesca
  // ---------- vara: linha, boia, anzol e isca em encaixes (examinar) ----------
  gear() { const e = this.g.equip; if (!e.rodGear) e.rodGear = e.rodRig === false ? { line: 0, bobber: 0, hook: 0 } : { line: 1, bobber: 1, hook: 1 }; return e.rodGear; }
  examine() { const g = this.g, G = this.gear(); const SL = [['line', 'fishline', 'Linha de pesca'], ['bobber', 'bobber', 'Boia'], ['hook', 'hook', 'Anzol']]; document.querySelector('.rodBox')?.remove(); const d = document.createElement('div'); d.className = 'askbox rodBox'; g.input.exitLock();
    const draw = () => { const b = this.bait(); d.innerHTML = `<div class="askin" style="min-width:420px"><p>🎣 <b>Vara de pesca</b> <small class="muted">— clique no encaixe para colocar ou tirar</small></p><div class="rodSlots">${SL.map(([k, id, n]) => `<div class="rodS ${G[k] ? 'on' : ''}" data-k="${k}"><div class="ri">${G[k] ? g.ui._icon(id) : '<span class="ghost">+</span>'}</div><small>${n}</small><em>${G[k] ? 'colocado' : g.inv.count(id) ? `tem ${g.inv.count(id)}` : 'falta'}</em></div>`).join('')}<div class="rodS ${b ? 'on' : ''}" data-k="bait"><div class="ri">${b ? g.ui._icon(b) : '<span class="ghost">+</span>'}</div><small>Isca (minhoca)</small><em>${b ? `×${g.inv.count(b)}` : 'sem isca'}</em></div></div><p class="muted" style="font-size:12px">Pesca: livro nível ${this.lv()} de 3 ${this.lv() ? '— pescaria mais fácil' : '(leia os livros de pesca para facilitar)'}</p><div class="acts"><button class="n">Fechar</button></div></div>`;
      for (const el of d.querySelectorAll('.rodS')) el.onclick = () => { const k = el.dataset.k; if (k === 'bait') { this.cycleBait(); return draw(); } const it = SL.find((q) => q[0] === k)[1]; if (G[k]) { G[k] = 0; g.give(it, 1); g.audio.play('click'); } else if (g.inv.count(it) > 0) { g.inv.remove(it, 1); G[k] = 1; g.audio.play('click'); } else g.ui.toast(`Você não tem ${ITEMS[it].name.toLowerCase()}`, 'warn'); g.equip.rodRig = !!(G.line && G.bobber && G.hook); draw(); };
      d.querySelector('.n').onclick = () => { d.remove(); if (!g.ui.open) g.onPanelClosed && g.onPanelClosed(); }; };
    draw(); document.body.appendChild(d); }
  bait() { const g = this.g, e = g.equip; if (e.bait && g.inv.count(e.bait) > 0) return e.bait; for (const b of BAITS) if (g.inv.count(b) > 0) { e.bait = b; return b; } return null; }
  cycleBait() { const g = this.g, have = BAITS.filter((b) => g.inv.count(b) > 0); if (!have.length) return g.ui.toast('🪱 Sem isca: tire minhocas da terra com a faca (olhando para o chão), ou fabrique uma isca artificial', 'warn'); const i = have.indexOf(g.equip.bait); g.equip.bait = have[(i + 1) % have.length]; g.audio.play('click'); g.ui.toast(`🎣 Isca: ${ITEMS[g.equip.bait].name}`, 'info'); }
  // ponto da água para onde a câmera aponta
  aimPoint() { const g = this.g, c = g.cam, P = g.player.pos; const e = c.eye, t = c.target; let d = [t[0] - e[0], t[1] - e[1], t[2] - e[2]]; const l = Math.hypot(...d); d = d.map((v) => v / l);
    let p = null; if (d[1] < -0.02) { const k = (WATER - e[1]) / d[1]; p = [e[0] + d[0] * k, WATER, e[2] + d[2] * k]; }
    const fx = Math.sin(g.cam.yaw), fz = Math.cos(g.cam.yaw);
    if (!p || Math.hypot(p[0] - P[0], p[2] - P[2]) > 22) { const fwd = [d[0], d[2]]; const fl = Math.hypot(...fwd) || 1; const dir = fl > 0.1 ? [fwd[0] / fl, fwd[1] / fl] : [fx, fz]; p = [P[0] + dir[0] * 16, WATER, P[2] + dir[1] * 16]; }
    const dist = Math.hypot(p[0] - P[0], p[2] - P[2]); if (dist < 2.5) return null;
    return g.world.height(p[0], p[2]) < WATER - 0.35 ? p : null; }
  fresh(p) { const w = this.g.world; return !!(w.inLake && w.inLake(p[0], p[2])) || (w.riverDist && w.riverDist(p[0], p[2])[0] < 20); }
  pickFish(p, bait) { const fresh = this.fresh(p); const W = fresh ? { fish_koi: 0.5, fish_bass: 0.3, fish_angel: 0.2 } : { fish_bass: 0.45, fish_angel: 0.55, fish_koi: 0 };
    if (bait === 'bait_lure') { W.fish_bass *= 2.2; W.fish_angel *= 0.6; } let s = 0; for (const k in W) s += W[k]; let r = Math.random() * s; for (const k in W) { r -= W[k]; if (r <= 0) return k; } return 'fish_bass'; }
  _net(st) { const N = this.g.net; if (!N || !N.active) return; const b = this.bob; N.send({ to: 'all', t: 'fsh', st, b: b ? b.p.map((v) => +v.toFixed(2)) : null, f: this.fish || null, ba: this.biteAt ? +(this.biteAt - this.t).toFixed(2) : 0 }); }
  onNet(o) { if (o.t !== 'fsh') return false; const R = this.rem || (this.rem = new Map()); if (o.st === 'idle' || o.st === 'snap') R.delete(o.from); else R.set(o.from, { st: o.st, b: o.b, f: o.f, t: 0, ba: o.ba || 0, at: performance.now() }); return true; }
  reset(msg, kind = 'info') { this.st = 'idle'; this.t = 0; this.bob = null; this.fish = null; this.T = 0; this.prog = 0; if (msg) this.g.ui.toast(msg, kind); this._ui(); }
  tip() { return mat4.transformPoint(this.g.player.toolModel, [0, ROD_TIP, 0]); }
  update(dt, act) {
    const g = this.g, P = g.player; const holding = g.equip.hand === 'fishing_rod' && !P.dead && !P.swimming && !g.vehicles.driving && g.state === 'playing';
    if (!holding) { if (this.st !== 'idle') this.reset(this.st === 'reel' ? '🐟 Você largou a vara — o peixe escapou' : null); this._ui(); return; }
    const blocked = g.ui.anyOpen || !!document.querySelector('.askbox');
    this.pose();
    this.t += dt; const S = this.st;
    if (!blocked && act.reload && S === 'idle') this.cycleBait();
    if (!blocked && act.cancel && S === 'hook') return this._snap('💥 Você soltou na hora errada — a linha arrebentou!');
    if (!blocked && act.cancel && S !== 'idle' && S !== 'caught') { g.audio.play('click'); return this.reset(S === 'reel' ? '🐟 Você soltou a linha — o peixe foi embora' : '🎣 Linha recolhida'); }
    if (this.bob && Math.hypot(this.bob.p[0] - P.pos[0], this.bob.p[2] - P.pos[2]) > 30) return this.reset('🎣 Você se afastou demais — a linha foi recolhida');
    if (S === 'idle') { if (!blocked && act.use) this.cast(); }
    else if (S === 'cast') { const k = Math.min(1, this.t / 0.75), a = this.bob.from, b = this.bob.to; this.bob.p = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + Math.sin(k * Math.PI) * 3, a[2] + (b[2] - a[2]) * k];
      if (k >= 1) { this.st = 'wait'; this.t = 0; this.bob.p = b.slice(); setTimeout(() => this._net('wait'), 0); g.audio.play('splash', { at: b, vol: 0.5 }); g.fx && g.fx.burst([b[0], WATER + 0.05, b[2]], 10, [1.6, 1.8, 2], 1.6, 0.5, 0.04, 6); this.biteAt = this._biteDelay(); } }
    else if (S === 'wait') { this.bob.dip = this.t > this.biteAt - 1.2 && Math.sin(this.t * 19) > 0.7 ? 0.03 : 0;
      if (this.t >= this.biteAt) { this.st = 'hook'; this.t = 0; this.hk = { pos: 0, dir: 1, zone: 0.25 + Math.random() * 0.5, hits: 0, life: 7 + this.lv() * 1.5, w: 0.17 + this.lv() * 0.05 }; this._net('hook'); this.fish = this._preFish || this.pickFish(this.bob.p, this.bait()); this._preFish = null; g.audio.play('splash', { at: this.bob.p, vol: 0.7 }); g.fx && g.fx.burst([this.bob.p[0], WATER + 0.05, this.bob.p[2]], 14, [1.6, 1.8, 2], 2, 0.5, 0.04, 6); }
      else if (!blocked && act.use) { g.ui.toast('🎣 Fique parado esperando — quando o peixe morder aparece a barra', 'info'); } }
    else if (S === 'hook') { // barra: acerte a faixa verde 3 vezes; errar ou demorar arrebenta a linha
      const H = this.hk; this.bob.dip = 0.12 + Math.sin(this.t * 22) * 0.04; H.pos += H.dir * dt * (0.55 + H.hits * 0.18) * [1, 0.82, 0.68, 0.55][this.lv()]; if (H.pos > 1) { H.pos = 1; H.dir = -1; } if (H.pos < 0) { H.pos = 0; H.dir = 1; } H.life -= dt;
      if (!blocked && act.use) { if (H.pos >= H.zone - 0.01 && H.pos <= H.zone + (H.w || 0.17)) { H.hits++; g.audio.play('reelin'); P.doAction('chop', null); if (H.hits >= 3) return this._land(); H.zone = 0.1 + Math.random() * (0.89 - (H.w || 0.17)); H.life = Math.max(H.life, 4); } else return this._snap('💥 Errou a hora — a linha arrebentou! Faça outra linha, boia e anzol para a vara'); }
      if (H.life <= 0) return this._snap('💥 Demorou demais — o peixe arrebentou a linha! Faça outra linha, boia e anzol para a vara'); }
    else if (S === 'bite') { this.bob.dip = 0.12;
      if (!blocked && act.use) { this.st = 'reel'; this.t = 0; this.T = 0.35; this.prog = 0.25; this.bob.dip = 0.06; this.from = this.bob.p.slice(); g.audio.play('swing', { vol: 0.6 }); P.doAction('chop', null); }
      else if (this.t > 1.15) { const b = this.bait(); if (b === 'bait_worm' && Math.random() < 0.4) { g.inv.remove('bait_worm', 1); this.st = 'wait'; this.t = 0; this.biteAt = this._biteDelay(); this.fish = null; this.bob.dip = 0; g.ui.toast('🪱 O peixe comeu a minhoca e fugiu — lance de novo', 'warn'); return this.reset(); } this.st = 'wait'; this.t = 0; this.biteAt = this._biteDelay(); this.fish = null; this.bob.dip = 0; g.ui.toast('🐟 Escapou! Clique logo que a boia afundar', 'info'); } }
    else if (S === 'reel') { const F = FISH[this.fish]; const pull = (0.5 + 0.5 * Math.sin(this.t * 2.3 + Math.sin(this.t * 0.7) * 3)) * F.str;
      const held = !blocked && act.useHeld; if (held) { this.T += (0.32 + pull * 0.62) * dt * (1 - this.lv() * 0.15); this.prog += F.speed * 1.6 * dt * (this.T < 0.85 ? 1 : 0.4); this._clk = (this._clk || 0) - dt; if (this._clk <= 0) { this._clk = 0.11; g.audio.play('reelin'); } }
      else { this.T -= (0.55 - pull * 0.2) * dt; this.prog -= (0.02 + pull * 0.05) * dt; }
      this.T = Math.max(0, this.T);
      // a boia vem em direção ao jogador conforme puxa, balançando para os lados
      const fr = this.from, to = P.pos; const k = Math.min(1, Math.max(0, (this.prog - 0.25) / 0.75)); const side = Math.sin(this.t * 1.7) * 1.2 * (1 - k);
      let x = fr[0] + (to[0] - fr[0]) * k * 0.85, z = fr[2] + (to[2] - fr[2]) * k * 0.85; const dx = to[0] - fr[0], dz = to[2] - fr[2], dl = Math.hypot(dx, dz) || 1; x += -dz / dl * side; z += dx / dl * side;
      if (g.world.height(x, z) < WATER - 0.2) this.bob.p = [x, WATER, z];
      if (Math.random() < dt * 1.5) g.fx && g.fx.burst([this.bob.p[0], WATER + 0.05, this.bob.p[2]], 6, [1.6, 1.8, 2], 1.5, 0.4, 0.035, 6);
      if (this.T >= 1) { const b = this.bait(); if (b) g.inv.remove(b, 1); g.audio.play('snap'); return this.reset(`💥 A linha arrebentou! Você perdeu a ${b ? ITEMS[b].name.toLowerCase() : 'isca'}`, 'warn'); }
      if (this.prog <= 0) return this.reset('🐟 O peixe escapou — puxe com mais firmeza', 'info');
      if (this.prog >= 1) { const id = this.fish, b = this.bait(); if (b === 'bait_worm') g.inv.remove('bait_worm', 1); this.st = 'caught'; this.t = 0; this.caughtFrom = this.bob.p.slice(); g.audio.play('splash', { at: this.bob.p, vol: 0.8 }); g.give(id, 1); g.ui.toast(`🎣 Você pescou: ${ITEMS[id].icon} ${ITEMS[id].name}! (rende ${ITEMS[id].fish} filé${ITEMS[id].fish > 1 ? 's' : ''} — clique nele com uma faca)`, 'ok'); } }
    else if (S === 'caught') { if (this.t > 1.1 && this._give) { const id = this._give; this._give = null; P.doAction('pickup', null); g.give(id, 1); g.ui.toast(`🎣 Você pescou: ${ITEMS[id].icon} ${ITEMS[id].name}! Foi para o inventário — no chão, com a faca na mão, aperte E para estripar`, 'ok'); } if (this.t > 1.6) { this.reset(); this._net('idle'); } }
    this._ui();
  }
  // segura a vara apontada para a frente e para cima (fora da animação de lançar)
  pose() { const P = this.g.player, A = P.anim; if (A.action && !A.action.ending) return; const hi = P.assets.skel.index.handR; if (hi === undefined || !A.world || !A.world[hi]) return;
    const hw = mat4.mul(mat4.create(), P.model, A.world[hi]); const hp = [hw[12], hw[13], hw[14]];
    const tilt = this.st === 'reel' ? 0.55 - Math.min(1, this.T) * 0.25 + Math.sin(this.t * 17) * 0.03 * this.T : this.st === 'bite' ? 0.75 + Math.sin(this.t * 30) * 0.05 : 0.9;
    P.toolModel.set(mat4.mul(mat4.create(), mat4.compose(hp, P.yaw), mat4.compose([0, 0, 0], 0, 1, tilt))); }
  _biteDelay() { const k = [1, 0.8, 0.65, 0.5][this.lv()]; return (this.bait() === 'bait_lure' ? 6 + Math.random() * 8 : 3 + Math.random() * 6) * k + 3.5; } /* +3,5 s: o peixe aparece chegando perto da isca */
  /* pegou: puxa a vara e o peixe cai nos seus pés */
  _land() { const g = this.g, P = g.player, id = this.fish, b = this.bait(); if (b === 'bait_worm') g.inv.remove('bait_worm', 1); this.st = 'caught'; this.t = 0; this.caughtFrom = this.bob.p.slice(); this._give = id; g.audio.play('splash', { at: this.bob.p, vol: 0.8 }); P.doAction('chop', null); this._net('caught'); } /* o peixe sai da água preso na linha; no fim vai para a mão → inventário */
  /* linha arrebentou: perde linha, boia e anzol (a vara fica sem montar) */
  _snap(msg) { const g = this.g; g.audio.play('snap'); g.equip.rodRig = false; g.equip.rodGear = { line: 0, bobber: 0, hook: 0 }; this._net('snap'); const b = this.bait(); if (b) g.inv.remove(b, 1); this.reset(msg, 'warn'); }
  rigged() { const G = this.gear(); return !!(G.line && G.bobber && G.hook); }
  rig() { const g = this.g, need = [['fishline', 'Linha de pesca'], ['bobber', 'Boia'], ['hook', 'Anzol']]; const G0 = this.gear(); const miss = need.filter(([id]) => !G0[id === 'fishline' ? 'line' : id] && g.inv.count(id) < 1); if (miss.length) { g.ui.toast(`🎣 A vara está sem linha. Precisa de: ${miss.map((m) => m[1]).join(', ')} (bancada comum e têxtil)`, 'warn'); return false; }
    const G = this.gear(); for (const [id] of need) { const k = id === 'fishline' ? 'line' : id; if (!G[k]) { g.inv.remove(id, 1); G[k] = 1; } } g.equip.rodRig = true; g.audio.play('click'); g.ui.toast('🎣 Linha, boia e anzol colocados na vara', 'ok'); return true; }
  cast() { const g = this.g, P = g.player; if (!this.rigged() && !this.rig()) return; const b = this.bait(); if (!b) return g.ui.toast('🪱 Sem isca! Tire minhocas da terra com a faca (olhando para o chão) ou fabrique uma isca artificial', 'warn');
    const p = this.aimPoint(); if (!p) return g.ui.toast('🎣 Mire na água funda (até 22 m)', 'warn');
    if (!P.doAction('chop', null)) return; g.audio.play('swing', { vol: 0.7 }); this.st = 'cast'; this.t = 0; this.bob = { from: this.tip(), to: p, p: this.tip(), dip: 0 }; }
  _ui() { const g = this.g; if (!this.el) { if (typeof document === 'undefined') return; this.el = document.createElement('div'); this.el.id = 'fishUi'; document.body.appendChild(this.el); }
    const on = g.equip.hand === 'fishing_rod' && g.state === 'playing' && !g.ui.anyOpen; if (!on) { this.el.style.display = 'none'; return; } this.el.style.display = 'block';
    const b = this.bait(); const bn = b ? `${ITEMS[b].icon} ${ITEMS[b].name} ×${g.inv.count(b)}` : '🪱 sem isca';
    const S = this.st; let h;
    if (S === 'idle') h = this.rigged() ? `🎣 Clique: lançar na água · R: trocar isca <span class="bt">${bn}</span>` : `🎣 Vara sem linha — clique para colocar linha, boia e anzol`;
    else if (S === 'hook') { const H = this.hk; h = `<b class="now">❗ Fisgou! Clique na faixa verde (${H.hits}/3)</b><div style="position:relative;width:260px;height:16px;margin:6px auto 0;background:rgba(0,0,0,.6);border:1px solid rgba(255,255,255,.35);border-radius:8px;overflow:hidden"><i style="position:absolute;left:${H.zone * 100}%;width:17%;top:0;bottom:0;background:#3fbf5a"></i><i style="position:absolute;left:calc(${H.pos * 100}% - 2px);width:4px;top:-2px;bottom:-2px;background:#fff;box-shadow:0 0 4px #000"></i></div>`; }
    else if (S === 'cast' || S === 'wait') h = `🎣 Esperando o peixe morder… (botão direito: recolher) <span class="bt">${bn}</span>`;
    else if (S === 'bite') h = `<b class="now">❗ FISGOU! Clique agora!</b>`;
    else if (S === 'reel') { const T = Math.min(1, this.T), pr = Math.max(0, Math.min(1, this.prog)); h = `🐟 Segure o botão para puxar · solte se a linha esticar<div class="fb"><span>Tensão</span><div class="bar"><i style="width:${T * 100}%;background:${T > 0.85 ? '#e04a3a' : T > 0.6 ? '#e0b03a' : '#4ac07a'}"></i></div></div><div class="fb"><span>Peixe</span><div class="bar"><i style="width:${pr * 100}%;background:#5aa8e8"></i></div></div>`; }
    else h = `🎣 Pegou!`;
    if (this._h !== h) { this._h = h; this.el.innerHTML = h; } }
  _meshes() { const r = this.g.renderer; if (!this.m) { this.m = { line: r.createMesh(lineMesh()), bob: r.createMesh(bobberMesh()), sink: r.createMesh(sinkerMesh()), worm: r.createMesh(wormMesh()), lure: r.createMesh(lureMesh()), fish: {} }; for (const k of Object.keys(FISH)) this.m.fish[k] = r.createMesh(fishMesh(k)); } return this.m; }
  _renderRemote(items) { const g = this.g, N = g.net, m = this._meshes(), now = performance.now(); for (const [id, R] of this.rem) { if (now - R.at > 60000 || !R.b) { this.rem.delete(id); continue; } const pr = N && N.peers && N.peers.get(id), av = pr && pr.av; if (!av) continue; const dt = (now - R.at) / 1000;
      const tip = [av.pos[0] + Math.sin(av.yaw) * 1.4, av.pos[1] + 2.1, av.pos[2] + Math.cos(av.yaw) * 1.4], b = R.b, sph = [b[0], b[1], b[2], 30]; const seg = (a, c) => items.push({ mesh: m.line, model: segModel(a, c, 0.004), shadow: false, sphere: sph });
      if (R.st === 'caught') { const k = Math.min(1, dt / 0.9); const p = [b[0] + (tip[0] - b[0]) * k, WATER + Math.sin(k * Math.PI) * 2.5 + (tip[1] - 0.5 - WATER) * k, b[2] + (tip[2] - b[2]) * k]; seg(tip, p); if (R.f && m.fish[R.f]) items.push({ mesh: m.fish[R.f], model: mat4.compose([p[0], p[1] - 0.2, p[2]], dt * 6, 1, Math.PI / 2), sphere: [p[0], p[1], p[2], 1] }); if (dt > 1.6) this.rem.delete(id); continue; }
      const bob = [b[0], WATER - (R.st === 'hook' ? 0.12 : 0) + Math.sin(dt * 3) * 0.012, b[2]]; const mid = [(tip[0] + bob[0]) / 2, Math.max(WATER + 0.05, (tip[1] + bob[1]) / 2 - 0.5), (tip[2] + bob[2]) / 2]; seg(tip, mid); seg(mid, bob); items.push({ mesh: m.bob, model: mat4.compose(bob, 0, 1.3), sphere: [bob[0], bob[1], bob[2], 1] });
      const fk = Object.keys(FISH)[id % Object.keys(FISH).length]; if (R.st === 'wait' && R.ba) { const left = R.ba - dt; if (left < 3.5 && left > 0) { const k = left / 3.5, a = dt * 1.4, rr = 0.25 + 1.8 * k; const fp = [b[0] + Math.sin(a) * rr, WATER - 0.18, b[2] + Math.cos(a) * rr]; items.push({ mesh: m.fish[fk], model: mat4.compose(fp, a + Math.PI / 2), sphere: [fp[0], fp[1], fp[2], 1] }); } }
      if (R.st === 'hook') { const j = Math.sin(dt * 18) * 0.12; items.push({ mesh: m.fish[R.f || fk], model: mat4.compose([b[0] + j, WATER - 0.15, b[2] - j], dt * 3), sphere: [b[0], WATER, b[2], 1] }); } } }
  // ---------- desenho ----------
  render(items) {
    const g = this.g, P = g.player; const r = g.renderer; if (this.rem && this.rem.size) this._renderRemote(items);
    if (g.equip.hand !== 'fishing_rod' || P.dead || P.swimming || g.menuMode) return;
    this._meshes();
    const m = this.m, tip = this.tip(), sph = [tip[0], tip[1], tip[2], 30]; const L = (a, b) => items.push({ mesh: m.line, model: segModel(a, b, 0.004), shadow: false, sphere: sph });
    const T = (p, ry = 0, s = 1, rx = 0, rz = 0) => mat4.compose(p, ry, s, rx, rz);
    const bait = this.bait(); const S = this.st;
    if (S === 'idle' || (S === 'caught' && this.t > 0.9)) { // isca pendurada na ponta
      const sw = Math.sin((g.env.elapsed || 0) * 2.2) * 0.03; const end = [tip[0] + sw, tip[1] - 0.38, tip[2]]; L(tip, end);
      items.push({ mesh: m.sink, model: T([tip[0] + sw * 0.6, tip[1] - 0.22, tip[2]]), sphere: sph });
      if (bait) items.push({ mesh: bait === 'bait_lure' ? m.lure : m.worm, model: T(end, g.cam.yaw), sphere: sph });
      return; }
    if (S === 'caught') { const k = Math.min(1, this.t / 0.9); const a = this.caughtFrom; const p = [a[0] + (tip[0] - a[0]) * k, WATER + Math.sin(k * Math.PI) * 2.5 + (tip[1] - 0.5 - WATER) * k, a[2] + (tip[2] - a[2]) * k]; L(tip, p);
      items.push({ mesh: m.fish[this.fish], model: T([p[0], p[1] - 0.2, p[2]], g.cam.yaw + Math.sin(this.t * 25) * 0.4, 1, Math.PI / 2), sphere: [p[0], p[1], p[2], 1] }); return; }
    if (!this.bob) return; const bp = this.bob.p; const bob = S === 'cast' ? bp : [bp[0], WATER - (this.bob.dip || 0) + Math.sin(this.t * 3) * 0.012, bp[2]];
    if (S === 'wait' && this.biteAt) { const left = this.biteAt - this.t; if (left < 3.5) { const k = Math.max(0, left / 3.5), a = this.t * 1.4 + 1.3, r = 0.25 + 1.8 * k; const fid = this._preFish || (this._preFish = this.pickFish(bp, this.bait())); const fp = [bp[0] + Math.sin(a) * r, WATER - 0.18, bp[2] + Math.cos(a) * r]; items.push({ mesh: m.fish[fid], model: T(fp, a + Math.PI / 2, 1, 0, Math.sin(this.t * 12) * 0.25), sphere: [fp[0], fp[1], fp[2], 1] }); } } /* peixe rondando e chegando na isca */
    if (S === 'hook' && this.fish) { const j = Math.sin(this.t * 18) * 0.12; items.push({ mesh: m.fish[this.fish], model: T([bp[0] + j, WATER - 0.15, bp[2] - j], this.t * 3, 1, 0, Math.sin(this.t * 20) * 0.4), sphere: [bp[0], WATER, bp[2], 1] }); } /* mordeu: debatendo e puxando a linha */
    // linha com barriga (2 trechos) até a boia
    const mid = [(tip[0] + bob[0]) / 2, Math.max(WATER + 0.05, (tip[1] + bob[1]) / 2 - (S === 'reel' ? 0.1 * (1 - this.T) : 0.6)), (tip[2] + bob[2]) / 2]; L(tip, mid); L(mid, bob);
    items.push({ mesh: m.bob, model: T(bob, 0, 1.3, S === 'reel' ? Math.sin(this.t * 6) * 0.4 : 0), sphere: [bob[0], bob[1], bob[2], 1] });
    if (S === 'reel' && this.fish && Math.sin(this.t * 1.3) > 0.6) items.push({ mesh: m.fish[this.fish], model: T([bob[0], WATER - 0.12, bob[2]], this.t * 2, 1, 0, Math.sin(this.t * 9) * 0.3), sphere: [bob[0], bob[1], bob[2], 1] });
  }
}
