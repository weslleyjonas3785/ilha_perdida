// Armadilha de fio (2 gravetos + 1 arame, bancada comum). Na mão: olhe para o chão e clique para fincar a 1ª estaca, vá
// esticando o fio (até 2 m: verde; passou do limite: vermelho) e clique de novo para fincar a 2ª. O fio quase não aparece de
// longe. Na ponta (estaca com a caixinha) aparece E: coloque uma granada ou um C4. Quem passar pelo fio (jogador, NPC, bicho do
// chão ou robô) aciona e explode NA HORA. Botão direito / X cancela a 1ª estaca.
import { mat4 } from '../engine/math.js';
import { MeshBuilder, M, hex } from '../engine/mesh.js';
import { segMesh } from './machines.js';
import { grenadeMesh, GREN } from './grenades.js';
import * as MXS from './machines.js';
import { ITEMS } from './items.js';

const MAXL = 5, MINL = 0.5, C4_NEAR = 5; /* fio até 5 m; o C4 do controle precisa estar implantado a até 5 m da armadilha */
const WIRE_COLS = [['vermelho', '#d83a2a'], ['azul', '#2a6ad8'], ['amarelo', '#e8c020'], ['verde', '#2aa040'], ['branco', '#e8e8e8'], ['preto', '#202020']];
const segDist = (px, pz, ax, az, bx, bz) => { const vx = bx - ax, vz = bz - az, L = vx * vx + vz * vz || 1; const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / L)); return Math.hypot(px - ax - vx * t, pz - az - vz * t); };
function stakeMesh(box) { const mb = new MeshBuilder(); const w = hex(0x6a4a2a); mb.setColor(w, 0.8); mb.cylinder(M(0, -0.12, 0), 0.025, 0.012, 0.42, 6, w); if (box) { const k = hex(0x3a3e30); mb.setColor(k, 0.6); mb.box(M(0, 0.12, 0.06), 0.12, 0.1, 0.08, k); } return mb.build(); }
function handMesh() { const mb = new MeshBuilder(); const w = hex(0x6a4a2a), wr = hex(0xb8b4a8); mb.setColor(w, 0.8); for (const x of [-0.05, 0.05]) mb.cylinder(M(x, -0.12, 0), 0.015, 0.01, 0.3, 5, w); mb.setColor(wr, 0.4); for (let k = 0; k < 5; k++) mb.box(M(0, 0.0 + k * 0.012, 0), 0.12, 0.005, 0.005, wr); return mb.build(); }

export class Tripwires {
  constructor(g) { this.g = g; g.tripwires = this; this.key = 'tripwires'; this.list = []; this.a = null; this.tip = null; const r = g.renderer;
    this.M = { stake: r.createMesh(stakeMesh(false)), box: r.createMesh(stakeMesh(true)), wire: r.createMesh(segMesh(hex(0xc8c4b8))), gren: r.createMesh(grenadeMesh(Object.keys(GREN).includes('hg_frag') ? 'hg_frag' : Object.keys(GREN)[0])), c4: r.createMesh(MXS.c4Mesh ? MXS.c4Mesh() : stakeMesh(true)) };
    g.tools.tripwire = r.createMesh(handMesh()); { const mb = new MeshBuilder(); const m = hex(0x8a8e92), h = hex(0xc83a2a); mb.setColor(m, 0.3); mb.box(M(0.012, 0.06, 0), 0.012, 0.06, 0.012, m); mb.box(M(-0.012, 0.06, 0), 0.012, 0.06, 0.012, m); mb.setColor(h, 0.6); mb.box(M(0.018, -0.03, 0), 0.016, 0.11, 0.016, h); mb.box(M(-0.018, -0.03, 0), 0.016, 0.11, 0.016, h); g.tools.pliers = r.createMesh(mb.build()); }
    g.regSave('tripwires', { save: () => this.list.map((t) => ({ a: t.a, b: t.b, item: t.item, ctl: t.ctl })), load: (d) => { this.list = (d || []).map((t) => ({ a: t.a, b: t.b, item: t.item || null, ctl: t.ctl || null, age: 10 })); this.a = null; } });
    g.regInteract((p) => { const out = []; for (const t of this.list) { const e = t.a; if (Math.abs(e[0] - p[0]) > 3 || Math.abs(e[2] - p[2]) > 3) continue;
      if (g.equip.hand === 'pliers') { out.push({ x: e[0], y: e[1], z: e[2], r: 1.8, prio: 1.4, label: '✂️ Cortar e remover a armadilha de fio (alicate)', use: () => this.cut(t) }); continue; }
      out.push({ x: e[0], y: e[1], z: e[2], r: 1.8, prio: 0.6, label: () => t.ctl ? 'Armadilha de fio ligada ao controle de um C4 (retirar / desmontar)' : t.item ? `Armadilha de fio: ${t.item === 'c4' ? 'C4' : 'granada'} armada (retirar / desmontar)` : g.equip.hand === 'c4_remote' ? 'Armadilha de fio — colocar o controle do C4' : 'Armadilha de fio — colocar granada ou o controle de um C4', use: () => this.menu(t) }); }
      // C4 implantado: com o alicate na mão qualquer um tenta desarmar (sequência de fios)
      if (g.equip.hand === 'pliers') for (const b of g.c4s || []) { if (b.done || Math.abs(b.p[0] - p[0]) > 3 || Math.abs(b.p[2] - p[2]) > 3) continue; out.push({ x: b.p[0], y: b.p[1], z: b.p[2], r: 1.8, prio: 1.5, label: '✂️ Desarmar o C4 (cortar os fios na sequência)', use: () => this.defuse(b) }); }
      return out; }); }
  // alicate: corta o fio — a armadilha some e o que estava nela cai no chão
  cut(t) { const g = this.g; const i = this.list.indexOf(t); if (i < 0) return; this.list.splice(i, 1); g.player.doAction && g.player.doAction('pickup', null); g.audio.play('snap', { at: t.a }); const drop = [['tripwire', 1]]; if (t.item) drop.push([t.item, 1]); g.dropItem && drop.forEach(([id, n]) => g.dropItem(id, n, [t.a[0], t.a[1] + 0.2, t.a[2]])); g.ui.toast('✂️ Armadilha de fio cortada — as peças ficaram no chão', 'ok'); }
  // desarmar o C4: fios coloridos; a sequência certa aparece na tela; errar um fio = explode
  defuse(b) { const g = this.g; if (document.querySelector('.defuse')) return; const n = 4 + Math.floor(Math.random() * 3); const cols = [...WIRE_COLS].sort(() => Math.random() - 0.5).slice(0, n); const seq = [...cols].sort(() => Math.random() - 0.5).slice(0, Math.min(n, 3 + Math.floor(Math.random() * 2)));
    g.input.exitLock(); const d = document.createElement('div'); d.className = 'askbox defuse'; let k = 0; const end = (ok) => { d.remove(); if (!g.ui.open) g.onPanelClosed && g.onPanelClosed(); if (ok === null) return;
        if (ok) { g.c4s = g.c4s.filter((q) => q !== b); b.done = true; if (g.c4Links) g.c4Links = g.c4Links.filter((id) => id !== b.id); g.dropItem('c4', 1, [b.p[0], b.p[1] + 0.1, b.p[2]]); g.audio.play('snap', { at: b.p }); g.ui.toast('✅ C4 desarmado! Ele caiu no chão — pegue com E', 'ok'); }
        else { b.t = 0.15; b.remote = false; g.audio.play('beep', { at: b.p, vol: 1 }); g.ui.toast('💥 Fio errado!', 'danger'); } };
    d.innerHTML = `<div class="askin" style="min-width:340px"><p>✂️ <b>Desarmar o C4</b><br>Corte nesta ordem: ${seq.map((c, i) => `<b style="color:${c[1]};text-shadow:0 0 2px #000">${i + 1}. ${c[0]}</b>`).join(' → ')}</p><div class="wires" style="display:flex;flex-direction:column;gap:6px;margin:10px 0"></div><div class="acts"><button class="n">Sair sem cortar</button></div></div>`;
    const box = d.querySelector('.wires'); for (const c of cols) { const w = document.createElement('button'); w.style.cssText = `height:22px;border-radius:11px;border:2px solid #111;background:${c[1]};cursor:pointer`; w.title = c[0]; w.onclick = () => { w.disabled = true; w.style.opacity = 0.35; w.style.background = `repeating-linear-gradient(90deg, ${c[1]} 0 40%, transparent 40% 60%, ${c[1]} 60% 100%)`; g.audio.play('snap', { vol: 0.7 });
        if (seq[k] !== c) return end(false); k++; if (k >= seq.length) end(true); }; box.appendChild(w); }
    d.querySelector('.n').onclick = () => end(null); document.body.appendChild(d); }
  // ponta (estaca com a caixinha) mais perto do jogador, até 2 m — usada pelo TAB
  nearEnd(p) { let best = null, bd = 2; for (const t of this.list) { const d = Math.hypot(t.a[0] - p[0], t.a[2] - p[2]); if (d < bd && Math.abs(t.a[1] - p[1]) < 2.5) { bd = d; best = t; } } return best; }
  // quadro da armadilha dentro do inventário (TAB perto dela): slot do explosivo + granadas da mochila para colocar
  renderBox(el, t) { const g = this.g, ui = g.ui; if (!t || !this.list.includes(t)) { el.innerHTML = ''; el.style.display = 'none'; return; } el.style.display = '';
    const icon = (id) => ui._icon(id); const slot = t.ctl ? `<div class="slot trapslot on" title="Controle do C4 — clique para retirar">${icon('c4_remote')}</div>` : t.item ? `<div class="slot trapslot on" title="${ITEMS[t.item] ? ITEMS[t.item].name : t.item} — clique para retirar">${icon(t.item)}</div>` : `<div class="slot trapslot empty" title="Vazio: clique numa granada abaixo para armar">💣</div>`;
    const grens = t.item || t.ctl ? [] : Object.keys(GREN).filter((id) => g.inv.count(id) > 0);
    el.innerHTML = `<h3 class="hbtitle">🪤 Armadilha de fio <span class="muted">— ${t.ctl ? 'ligada ao controle do C4' : t.item ? 'armada' : 'vazia: coloque uma granada'}</span></h3><div class="trapRow">${slot}<div class="trapGrens">${grens.map((id) => `<div class="slot trapgren" data-id="${id}" title="Colocar ${ITEMS[id] ? ITEMS[id].name : id}">${icon(id)}<b class="qty">${g.inv.count(id)}</b></div>`).join('') || (t.item || t.ctl ? '' : '<span class="muted">Você não tem granada.</span>')}</div><button class="trapMore">Mais opções…</button></div>`;
    const s0 = el.querySelector('.trapslot'); if (t.item || t.ctl) s0.onclick = () => { if (t.ctl) { g.give('c4_remote', 1); (g.c4Links = g.c4Links || []).push(t.ctl); t.ctl = null; } else { g.give(t.item, 1); t.item = null; } g.audio.play('pin', { vol: 0.4 }); ui.refresh(); };
    for (const b of el.querySelectorAll('.trapgren')) b.onclick = () => this.arm(t, b.dataset.id);
    el.querySelector('.trapMore').onclick = () => this.menu(t); }
  arm(t, id) { const g = this.g; if (t.item || t.ctl || g.inv.count(id) < 1) return; g.inv.remove(id, 1); t.item = id; t.age = 0; g.audio.play('pin', { vol: 0.5 }); g.ui.toast('💣 Armadilha armada', 'ok'); g.ui.refresh(); }
  wantsHand(h) { return h === 'tripwire'; }
  // ponto do chão (ou de cima de algo) para onde a mira aponta, até 5 m
  aimGround() { const g = this.g, e = g.cam.eye, tg = g.cam.target; const d = [tg[0] - e[0], tg[1] - e[1], tg[2] - e[2]]; const L = Math.hypot(...d) || 1; for (let k = 0; k < 3; k++) d[k] /= L;
    const P = g.player.pos; let best = null; for (let s = 0.5; s < 9; s += 0.12) { const q = [e[0] + d[0] * s, e[1] + d[1] * s, e[2] + d[2] * s]; const [gy] = g.physics.ground(q[0], q[2], 0.05, q[1] + 0.05, 0.1); if (q[1] <= gy + 0.02) { best = [q[0], gy, q[2]]; break; } }
    if (!best || Math.hypot(best[0] - P[0], best[2] - P[2]) > 4.5) return null; return best; }
  input(act) { const g = this.g; if (g.inv.count('tripwire') < 1) return; this.tip = this.aimGround();
    if ((act.block || act.demolish) && this.a) { this.a = null; g.audio.play('click', { vol: 0.4 }); }
    if (!act.use) return; if (!this.tip) return g.ui.toast('Olhe para o chão (até 4 m) para fincar a estaca', 'info');
    if (!this.a) { this.a = this.tip.slice(); g.audio.play('click', { vol: 0.6 }); g.ui.toast('1ª estaca fincada — estique o fio (até 5 m) e clique de novo para fincar a 2ª. Botão direito cancela.', 'info'); return; }
    const L = Math.hypot(this.tip[0] - this.a[0], this.tip[2] - this.a[2]); if (L > MAXL) return g.ui.toast('🔴 Passou do limite: o fio só estica 5 m', 'warn'); if (L < MINL) return g.ui.toast('Fio curto demais', 'info');
    g.inv.remove('tripwire', 1); this.list.push({ a: this.a, b: this.tip.slice(), item: null, age: 0 }); this.a = null; g.player.doAction && g.player.doAction('pickup', null); g.audio.play('build', { vol: 0.5 });
    g.ui.toast('🪤 Armadilha de fio montada. Chegue na ponta com a caixinha e aperte E para colocar granada ou C4.', 'ok'); if (g.inv.count('tripwire') < 1) g.equip.hand = null; }
  promptHtml() { if (!this.a) return `<kbd>🖱</kbd>Fincar a 1ª estaca${this.tip ? '' : ' <span class="sub">(olhe para o chão)</span>'}`; const L = this.tip ? Math.hypot(this.tip[0] - this.a[0], this.tip[2] - this.a[2]) : 0; return `<kbd>🖱</kbd>Fincar a 2ª estaca <b style="color:${L > MAXL ? '#ff6a5a' : '#6aff8a'}">${L.toFixed(1)} / 5 m</b>&nbsp;&nbsp;&nbsp;<kbd>🖱 dir.</kbd>cancelar`; }
  menu(t) { const g = this.g; const opts = [];
    if (!t.item && !t.ctl) { for (const id of Object.keys(GREN)) if (g.inv.count(id) > 0) opts.push([`💣 Colocar ${ITEMS[id] ? ITEMS[id].name : id}`, () => { if (g.inv.count(id) < 1) return; g.inv.remove(id, 1); t.item = id; t.age = 0; g.audio.play('pin', { vol: 0.5 }); g.ui.toast('Armadilha armada! Afaste-se (arma em 2 s)', 'warn'); }]);
      if (!t.ctl && g.countAll('c4_remote') > 0) { const b = this._ctlC4(t); opts.push(b ? ['📟 Colocar o controle do C4 na armadilha', () => { if (g.countAll('c4_remote') < 1 || !this._ctlC4(t)) return; const bb = this._ctlC4(t); g.inv.remove('c4_remote', 1); if (g.c4Links) g.c4Links = g.c4Links.filter((id) => id !== bb.id); t.ctl = bb.id; t.age = 0; g.audio.play('click'); g.ui.toast('📟 Controle preso na armadilha: quem passar no fio explode o C4', 'warn'); if (g.equip.hand === 'c4_remote' && g.countAll('c4_remote') < 1) g.equip.hand = null; }] : ['📟 Colocar o controle do C4', null, `Implante o C4 a até ${C4_NEAR} m da armadilha primeiro`]); }
      if (!opts.length) opts.push(['(você não tem granada nem controle de C4)', null, 'sem explosivo']); }
    if (t.ctl) opts.push(['↩️ Retirar o controle do C4', () => { g.give('c4_remote', 1); (g.c4Links = g.c4Links || []).push(t.ctl); t.ctl = null; }]);
    if (t.item) opts.push([`↩️ Retirar o explosivo`, () => { g.give(t.item, 1); t.item = null; }]);
    opts.push(['🪵 Desmontar a armadilha', () => { if (t.item) g.give(t.item, 1); if (t.ctl) { g.give('c4_remote', 1); (g.c4Links = g.c4Links || []).push(t.ctl); } g.give('tripwire', 1); this.list.splice(this.list.indexOf(t), 1); }]);
    g.ui.choose('🪤 Armadilha de fio', opts); }
  _ctlC4(t) { const g = this.g; const links = g.c4Links || []; return (g.c4s || []).find((b) => !b.done && links.includes(b.id) && Math.min(Math.hypot(b.p[0] - t.a[0], b.p[2] - t.a[2]), Math.hypot(b.p[0] - t.b[0], b.p[2] - t.b[2])) <= C4_NEAR) || null; }
  update(dt) { const g = this.g, P = g.player; for (const t of [...this.list]) { t.age = (t.age || 0) + dt; if ((!t.item && !t.ctl) || t.age < 2) continue;
      if (Math.abs(t.a[0] - P.pos[0]) > 150 || Math.abs(t.a[2] - P.pos[2]) > 150) continue; const y = (t.a[1] + t.b[1]) / 2;
      const hit = (q, r) => segDist(q[0], q[2], t.a[0], t.a[2], t.b[0], t.b[2]) < r && q[1] < y + 0.9 && q[1] > y - 1.2;
      let trig = !P.dead && hit(P.pos, 0.35); if (!trig) for (const c of g.creatures.list) if (!c.dead && !c.flyer && !c.def.flyer && hit(c.pos, (c.def.radius || 0.4) * (c.def.scale || 1) + 0.1)) { trig = true; break; }
      if (!trig && g.net && g.net.peers) for (const q of g.net.peers.values()) if (q.av && !q.av.dead && hit(q.av.pos, 0.35)) { trig = true; break; }
      if (trig) { const at = [t.a[0], t.a[1] + 0.2, t.a[2]]; const it = t.item; this.list.splice(this.list.indexOf(t), 1); g.audio.play('pin', { at, max: 30 });
        if (t.ctl) { const b = (g.c4s || []).find((q) => q.id === t.ctl && !q.done); if (b) { b.t = 0.2; b.remote = false; } continue; } /* fio acionou o controle: explode o C4 */
        if (it === 'c4') g.bigExplosion(at); else g.explode(at, null, { r: 9, dmg: 150, playerDmg: 100, pr: 8, kind: 'grenade', cause: 'armadilha de fio', vis: 'frag', flash: 1 }); g.noise && g.noise(at, 120, 'explosão'); } } }
  render(items, eye) { const g = this.g; const seg = (a, b, r, ex) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d); if (len < 1e-3) return; const h = Math.hypot(d[0], d[2]); items.push({ mesh: this.M.wire, model: mat4.compose(a, Math.atan2(d[0], d[2]), [r, r, len], -Math.atan2(d[1], h)), sphere: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, len], shadow: false, ...ex }); };
    for (const t of this.list) { const de = Math.hypot(t.a[0] - eye[0], t.a[2] - eye[2]); if (de > 60) continue; items.push({ mesh: this.M.box, model: mat4.compose([t.a[0], t.a[1], t.a[2]], Math.atan2(t.b[0] - t.a[0], t.b[2] - t.a[2])), sphere: [...t.a, 0.6] }); items.push({ mesh: this.M.stake, model: mat4.compose([t.b[0], t.b[1], t.b[2]], 0), sphere: [...t.b, 0.6] });
      if (de < 7) seg([t.a[0], t.a[1] + 0.14, t.a[2]], [t.b[0], t.b[1] + 0.14, t.b[2]], 0.004, { alpha: Math.max(0.15, 1 - de / 7) }); // fio: só dá para ver direito bem de perto
      if (t.item) items.push({ mesh: t.item === 'c4' ? this.M.c4 : this.M.gren, model: mat4.compose([t.a[0], t.a[1] + 0.22, t.a[2] + 0.02], 0, t.item === 'c4' ? 0.8 : 1), sphere: [...t.a, 0.5] }); }
    if (g.equip.hand === 'tripwire' && (this.a || this.tip)) { const a = this.a || this.tip, b = this.tip || this.a; const L = Math.hypot(b[0] - a[0], b[2] - a[2]); const col = L > MAXL ? [2.4, 0.3, 0.3, 1] : [0.4, 2.4, 0.5, 1];
      items.push({ mesh: this.M.stake, model: mat4.compose(a, 0), sphere: [...a, 0.6], tint: col, emissive: 0.5 }); if (this.a && this.tip) { items.push({ mesh: this.M.stake, model: mat4.compose(b, 0), sphere: [...b, 0.6], tint: col, emissive: 0.5 }); seg([a[0], a[1] + 0.14, a[2]], [b[0], b[1] + 0.14, b[2]], 0.012, { tint: col, emissive: 0.8 }); } } }
}
