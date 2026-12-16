// Chat do mundo: ENTER abre (e manda, se tiver texto; vazio fecha), TAB troca o canal:
//   Equipe (quem está no mesmo Territoritek) · Próximo (até 300 m) · Global (todo mundo).
// As mensagens ficam num cantinho da tela e somem sozinhas; com o chat aberto, clicar numa mensagem mostra "Copiar"
// (copia só o texto que o jogador mandou).
const CH = [{ id: 'equipe', name: 'Equipe', col: '#7fe08a' }, { id: 'proximo', name: 'Próximo (300 m)', col: '#ffd36a' }, { id: 'global', name: 'Global', col: '#8fc8ff' }];
const NEAR_R = 300, SHOW_T = 14, MAX = 60;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export class Chat {
  constructor(g) { this.g = g; this.key = 'chat'; this.ch = 2; this.open = false; this.msgs = []; if (typeof document === 'undefined') return;
    const st = document.createElement('style'); st.textContent = `
#chatBox{position:fixed;left:12px;top:96px;bottom:auto;width:min(420px,46vw);z-index:40;font:500 13px system-ui,sans-serif;pointer-events:none}
#chatLog{max-height:190px;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;gap:2px}
#chatBox.open #chatLog{overflow-y:auto;pointer-events:auto;background:rgba(0,0,0,.28);border-radius:6px;padding:4px}
.cmsg{color:#eee;text-shadow:0 1px 2px #000,0 0 3px #000;padding:1px 4px;border-radius:4px;transition:opacity .6s;line-height:1.35;word-break:break-word;display:flex;gap:6px;align-items:flex-start}
.cmsg.old{opacity:0}#chatBox.open .cmsg.old{opacity:.85}
#chatBox.open .cmsg{cursor:pointer}#chatBox.open .cmsg:hover{background:rgba(255,255,255,.08)}
.cmsg .ct{font-weight:700;font-size:11px;opacity:.9}.cmsg .cn{font-weight:700}
.cmsg .ccopy{margin-left:auto;font:600 11px system-ui;padding:1px 8px;border-radius:4px;border:1px solid #889;background:#2a2e36;color:#fff;cursor:pointer;flex:none}
#chatIn{display:none;margin-top:4px;pointer-events:auto;align-items:center;gap:6px;background:rgba(10,12,16,.82);border:1px solid #556;border-radius:6px;padding:4px 6px}
#chatBox.open #chatIn{display:flex}
#chatCh{font:700 11px system-ui;white-space:nowrap;padding:2px 6px;border-radius:4px;background:rgba(255,255,255,.08);cursor:pointer}
#chatTxt{flex:1;background:transparent;border:0;outline:0;color:#fff;font:500 13px system-ui;min-width:0}
#chatHint{font:500 10px system-ui;color:#aab;white-space:nowrap}`;
    document.head.appendChild(st);
    const box = document.createElement('div'); box.id = 'chatBox'; box.innerHTML = '<div id="chatLog"></div><div id="chatIn"><span id="chatCh"></span><input id="chatTxt" maxlength="160" autocomplete="off" placeholder="Escreva e aperte ENTER"><span id="chatHint">TAB canal</span></div>';
    document.body.appendChild(box); this.box = box; this.log = box.querySelector('#chatLog'); this.inp = box.querySelector('#chatTxt'); this.chEl = box.querySelector('#chatCh'); this._chLabel();
    this.chEl.onclick = () => { this.ch = (this.ch + 1) % CH.length; this._chLabel(); this.inp.focus(); };
    const stop = (e) => e.stopPropagation();
    this.inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Tab') { e.preventDefault(); this.ch = (this.ch + 1) % CH.length; this._chLabel(); }
      else if (e.key === 'Enter') { e.preventDefault(); const t = this.inp.value.trim(); if (t) this.send(t); this.close(); } else if (e.key === 'Escape') { e.preventDefault(); this.close(); } });
    this.inp.addEventListener('keyup', stop); this.inp.addEventListener('keypress', stop);
    // ENTER no jogo abre o chat (captura antes dos controles)
    window.addEventListener('keydown', (e) => { if (e.key !== 'Enter' || this.open || e.repeat) return; const g = this.g; if (g.state !== 'playing') return; const a = document.activeElement; if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) return; if (document.querySelector('.askbox')) return; if (g.ui && g.ui.anyOpen) return; e.preventDefault(); e.stopPropagation(); this.show(); }, true);
    this.log.addEventListener('click', (e) => { if (!this.open) return; const b = e.target.closest('.ccopy'); const row = e.target.closest('.cmsg'); if (!row) return;
      if (b) { e.stopPropagation(); const m = this.msgs.find((q) => q.id === +row.dataset.id); if (m) { try { navigator.clipboard.writeText(m.txt); } catch (x) { /* sem área de transferência */ } b.textContent = 'Copiado ✓'; setTimeout(() => { b.remove(); }, 900); } this.inp.focus(); return; }
      for (const o of this.log.querySelectorAll('.ccopy')) o.remove(); if (row.dataset.sys) return; const c = document.createElement('button'); c.className = 'ccopy'; c.textContent = 'Copiar'; row.appendChild(c); });
  }
  _chLabel() { const c = CH[this.ch]; if (this.chEl) { this.chEl.textContent = c.name; this.chEl.style.color = c.col; } }
  show() { const g = this.g; this.open = true; this.box.classList.add('open'); if (g.input) { g.input.keys.clear(); g.input.exitLock && g.input.exitLock(); } this.inp.value = ''; this.inp.focus(); setTimeout(() => this.inp.focus(), 0); this._render(); }
  close() { const g = this.g; this.open = false; this._closedAt = performance.now(); this.box.classList.remove('open'); this.inp.blur(); for (const o of this.log.querySelectorAll('.ccopy')) o.remove(); if (g.input) { g.input.keys.clear(); if (g.input.requestLock && !g.input.touchActive && g.state === 'playing') try { g.input.requestLock(); } catch (e) { /* trava de novo na próxima tecla */ } } this._render(); }
  myName() { const g = this.g; return (g.look && g.look.name) || 'Sobrevivente'; }
  send(txt) { const g = this.g, ch = CH[this.ch].id, P = g.player.pos, pid = g.net ? g.net.pid() : 'pme';
    const o = { t: 'chat', ch, txt: txt.slice(0, 160), name: this.myName(), pid, p: [Math.round(P[0]), Math.round(P[2])] };
    if (g.net && g.net.active) g.net.send({ to: 'all', ...o }); this.add(o, true); }
  // mensagem que chegou pela rede
  recv(o) { const g = this.g; if (!o || typeof o.txt !== 'string') return; const me = g.net ? g.net.pid() : 'pme'; if (o.pid === me) return; const P = g.player.pos;
    if (o.ch === 'proximo' && Array.isArray(o.p) && Math.hypot(o.p[0] - P[0], o.p[1] - P[2]) > NEAR_R) return;
    if (o.ch === 'equipe' && !(g.teamtek && g.teamtek.teamOf(me).has(o.pid))) return;
    if (!(g.players && g.players.known(o.pid))) o = { ...o, name: 'Desconhecido' }; // nome só para amigos / mesma equipe
    this.add(o, false); if (g.audio && !this.open) g.audio.play('click', { vol: 0.25 }); }
  system(txt) { this.add({ ch: 'sys', txt, name: '' }, true); }
  add(o, mine) { this.msgs.push({ id: (this._id = (this._id || 0) + 1), ch: o.ch, txt: String(o.txt).slice(0, 160), name: String(o.name || '').slice(0, 24), mine, at: performance.now() }); if (this.msgs.length > MAX) this.msgs.shift(); this._render(); }
  _render() { if (!this.log) return; const now = performance.now(); let h = '';
    for (const m of this.msgs) { const c = CH.find((q) => q.id === m.ch); const old = (now - m.at) / 1000 > SHOW_T;
      if (m.ch === 'sys') { h += `<div class="cmsg${old ? ' old' : ''}" data-id="${m.id}" data-sys="1"><span style="color:#c8c8d0">${esc(m.txt)}</span></div>`; continue; }
      h += `<div class="cmsg${old ? ' old' : ''}" data-id="${m.id}"><span><span class="ct" style="color:${c ? c.col : '#ccc'}">[${c ? c.name.replace(/ \(.*/, '') : ''}]</span> <span class="cn" style="color:${m.mine ? '#fff' : (c ? c.col : '#ddd')}">${esc(m.name)}:</span> ${esc(m.txt)}</span></div>`; }
    this.log.innerHTML = h; this.log.scrollTop = this.log.scrollHeight; }
  update(dt) { this._t = (this._t || 0) - dt; if (this._t > 0) return; this._t = 1; if (this.open || !this.log) return; const now = performance.now(); for (const el of this.log.children) { const m = this.msgs.find((q) => q.id === +el.dataset.id); if (m && (now - m.at) / 1000 > SHOW_T) el.classList.add('old'); }
    if (this.box) this.box.style.display = this.g.state === 'playing' || this.g.state === 'paused' ? '' : 'none'; }
}
