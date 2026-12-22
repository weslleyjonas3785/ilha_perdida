// Lista de jogadores (tecla P): quem está online no mundo, distância e direção; pedir amizade (o outro aceita ou recusa).
// Amigos aparecem no mapa (📍) e dá para ver onde cada um está. Amizades ficam salvas no navegador (pelo código de jogador).
const LS = 'ilha_friends';
export class PlayerList {
  constructor(g) { this.g = g; this.key = 'players'; g.players = this; this.open = false; this.sent = new Set();
    try { this.friends = new Set(JSON.parse(localStorage.getItem(LS) || '[]')); } catch (e) { this.friends = new Set(); } }
  _save() { try { localStorage.setItem(LS, JSON.stringify([...this.friends])); } catch (e) { /* sem armazenamento */ } }
  isFriend(pid) { return !!pid && this.friends.has(pid); }
  // nome dos outros só aparece para amigos e para quem é da mesma equipe/clã (bandeira Teamtek); o resto é "Desconhecido"
  known(pid) { if (!pid) return false; if (this.isFriend(pid)) return true; const g = this.g, now = performance.now(); if (!this._tm || now - this._tmAt > 1000) { this._tmAt = now; try { this._tm = g.teamtek && g.net ? g.teamtek.teamOf(g.net.pid()) : new Set(); } catch (e) { this._tm = new Set(); } } return this._tm.has(pid); }
  nameOf(p) { return p && this.known(p.pid) ? (p.name || 'Jogador') : 'Desconhecido'; }
  list() { const g = this.g, N = g.net, P = g.player.pos, out = [{ me: true, name: (g.look && g.look.name) || 'Você', pid: N && N.pid ? N.pid() : '', pos: P }];
    if (N && N.active) for (const p of N.peers.values()) { const pos = p.av ? p.av.pos : p.st && p.st.p; out.push({ id: p.id, name: this.nameOf(p), pid: p.pid || '', pos, host: p.id === 1 }); } return out; }
  toggle() { if (this.open) this.close(); else this.show(); }
  close() { const el = document.getElementById('plList'); if (el) el.remove(); this.open = false; if (this._kd) { window.removeEventListener('keydown', this._kd, true); this._kd = null; } this.g.input.wantLock = true; }
  show() { this.open = true; this.g.input.wantLock = false; this._draw(); this.g.input.exitLock(); /* só a lista de jogadores (sem o menu de pausa) */
    if (!this._kd) { this._kd = (e) => { if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); e.stopPropagation(); this.close(); } }; setTimeout(() => window.addEventListener('keydown', this._kd, true), 0); } }
  _dir(from, to) { const dx = to[0] - from[0], dz = to[2] - from[2]; const a = (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360; return ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'][Math.round(a / 45) % 8]; }
  _draw() { const g = this.g, N = g.net, L = this.list(), P = g.player.pos; let el = document.getElementById('plList');
    if (!el) { el = document.createElement('div'); el.id = 'plList'; el.className = 'plList'; document.body.appendChild(el); for (const ev of ['mousedown', 'pointerdown', 'wheel']) el.addEventListener(ev, (e) => e.stopPropagation()); }
    const online = N && N.active; const rows = L.map((q) => { const d = q.pos && !q.me ? Math.round(Math.hypot(q.pos[0] - P[0], q.pos[2] - P[2])) : 0; const fr = this.isFriend(q.pid);
      const st = q.me ? '<span class="pl-tag">você</span>' : fr ? '<span class="pl-tag ok">🤝 amigo</span>' : this.sent.has(q.pid) ? '<span class="pl-tag">pedido enviado</span>' : '';
      const btn = q.me ? '' : fr ? `<button class="itb plMap" data-id="${q.id}">📍 Ver no mapa</button><button class="itb plDel" data-pid="${esc(q.pid || '')}">💔 Desfazer amizade</button>` : this.sent.has(q.pid) ? `<button class="itb plUndo" data-pid="${esc(q.pid || '')}">↩️ Desfazer pedido</button>` : `<button class="itb plAdd" data-id="${q.id}">🤝 Pedir amizade</button>`;
      return `<div class="pl-row"><div class="pl-name"><b>${esc(q.name)}</b>${q.host ? ' <span class="pl-tag">dono do mundo</span>' : ''} ${st}<br><small class="muted">código ${esc(String(q.pid || '—').replace(/^p/, '').toUpperCase())}${q.me ? '' : ` · ${fr ? `${d} m ao ${this._dir(P, q.pos || P)}` : 'posição só para amigos'}`}</small></div>${btn}</div>`; }).join('');
    el.innerHTML = `<div class="pl-head">👥 Jogadores online <span class="muted">(${L.length})</span><button class="itb plClose">✕</button></div>${online ? '' : '<div class="muted pl-solo">Você está jogando sozinho. Abra o mundo ou entre no de um amigo para ver outros jogadores.</div>'}${rows}<div class="muted pl-foot">P ou Esc fecha · amigos aparecem no mapa (M)</div>`;
    el.querySelector('.plClose').onclick = () => this.close();
    for (const b of el.querySelectorAll('.plAdd')) b.onclick = () => this.request(+b.dataset.id);
    for (const b of el.querySelectorAll('.plMap')) b.onclick = () => this.showOnMap(+b.dataset.id);
    for (const b of el.querySelectorAll('.plDel')) b.onclick = () => { const pid = b.dataset.pid; this.friends.delete(pid); this._save(); const p = N && [...N.peers.values()].find((q) => q.pid === pid); if (p) N.send({ to: p.id, t: 'friendDel', pid: N.pid() }); g.audio.play('click'); g.ui.toast('💔 Amizade desfeita', 'info'); this._draw(); };
    for (const b of el.querySelectorAll('.plUndo')) b.onclick = () => { this.sent.delete(b.dataset.pid); g.audio.play('click'); this._draw(); }; }
  request(id) { const g = this.g, N = g.net, p = N && N.peers.get(id); if (!p) return; if (this.isFriend(p.pid)) return; this.sent.add(p.pid); N.send({ to: id, t: 'friendReq', name: (g.look && g.look.name) || 'Jogador', pid: N.pid() }); g.audio.play('click'); g.ui.toast(`🤝 Pedido de amizade enviado para ${p.name}`, 'ok'); this._draw(); }
  showOnMap(id) { const g = this.g, p = g.net && g.net.peers.get(id); const pos = p && (p.av ? p.av.pos : p.st && p.st.p); if (!pos) return; this.close(); g.ui.openPanel('map'); if (g.map && g.map.view) { g.map.view.cx = pos[0]; g.map.view.cz = pos[2]; g.map.draw(); } }
  // mensagens da rede
  onNet(o) { const g = this.g, N = g.net;
    if (o.t === 'friendReq') { if (this.isFriend(o.pid)) { N.send({ to: o.from, t: 'friendOk', name: (g.look && g.look.name) || 'Jogador', pid: N.pid() }); return true; }
      g.audio.play('ping'); g.ui.choose(`🤝 Um jogador (código <b>${esc(String(o.pid || '—').replace(/^p/, '').toUpperCase())}</b>) quer ser seu amigo`, [['✔ Aceitar', () => { this.friends.add(o.pid); this._save(); N.send({ to: o.from, t: 'friendOk', name: (g.look && g.look.name) || 'Jogador', pid: N.pid() }); g.ui.toast(`🤝 Agora você e ${o.name} são amigos`, 'ok'); if (this.open) this._draw(); }], ['✕ Recusar', () => N.send({ to: o.from, t: 'friendNo', name: (g.look && g.look.name) || 'Jogador', pid: N.pid() })]]); return true; }
    if (o.t === 'friendOk') { this.friends.add(o.pid); this.sent.delete(o.pid); this._save(); g.ui.toast(`🤝 ${o.name} aceitou: agora vocês são amigos (aparecem no mapa)`, 'ok'); if (this.open) this._draw(); return true; }
    if (o.t === 'friendDel') { this.friends.delete(o.pid); this._save(); if (this.open) this._draw(); return true; }
    if (o.t === 'friendNo') { this.sent.delete(o.pid); g.ui.toast(`${o.name} recusou o pedido de amizade`, 'info'); if (this.open) this._draw(); return true; }
    return false; }
  update() { if (this.open && (this._t = (this._t || 0) + 1) % 30 === 0) this._draw(); }
  // amigos no mapa
  mapMarks() { const g = this.g, N = g.net, out = []; if (!N || !N.active) return out; for (const p of N.peers.values()) { if (!this.isFriend(p.pid)) continue; const pos = p.av ? p.av.pos : p.st && p.st.p; if (pos) out.push({ x: pos[0], z: pos[2], name: p.name }); } return out; }
}
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); }
