// Roda do TAB (segurar TAB): 🚽 Vaso (necessidades) e 🧍 Corpo (ferimentos por parte do corpo).
// Corpo: cabeça, tronco, braços e pernas. Parte vermelha = sangramento ou hematoma. O sangramento SÓ para arrastando
// uma bandagem (ou curativo/kit) até a parte cortada; hematoma some sozinho com o tempo (ou analgésico alivia a dor).
// Ferimentos ficam em P.stats.wounds = { head|torso|armL|armR|legL|legR: { bleed, bruise } } (salvos com as estatísticas).
import { ITEMS } from './items.js';

export const PARTS = [['head', 'Cabeça'], ['torso', 'Tronco'], ['armL', 'Braço esquerdo'], ['armR', 'Braço direito'], ['legL', 'Perna esquerda'], ['legR', 'Perna direita']];
const BANDS = ['bandage', 'bandage_impro', 'sterile', 'firstaid', 'antiseptic', 'suture', 'medkit'];
const W = (s) => s.wounds || (s.wounds = {});
const pick = (kind) => { const r = Math.random(); if (kind === 'queda') return r < 0.5 ? 'legL' : 'legR'; if (kind === 'tiro' || kind === 'golpe') return r < 0.1 ? 'head' : r < 0.45 ? 'torso' : r < 0.6 ? 'armL' : r < 0.75 ? 'armR' : r < 0.88 ? 'legL' : 'legR'; return PARTS[Math.floor(r * PARTS.length)][0]; };

export class BodyCare {
  constructor(g) { this.g = g; this.key = 'bodycare'; this.el = null; this.wheel = null; this.marks = [];
    // todo sangramento novo vira um corte numa parte do corpo
    const o = g.addStatus.bind(g); g.addStatus = (kind, amt, part) => { const s = g.player.stats; if (kind === 'bleed' && amt > 0) { const w = W(s), p = part || this._lastPart || pick(this._lastKind); (w[p] || (w[p] = {})).bleed = true; this._lastPart = null; } return o(kind, amt); };
    const d = g.damage.bind(g); g.damage = (n, cause, quiet, opt) => { const c = String(cause || ''); this._lastKind = /tiro|bala|disparo/.test(c) ? 'tiro' : /queda/.test(c) ? 'queda' : /golpe|atacad|soco|mordid/.test(c) ? 'golpe' : ''; const r = d(n, cause, quiet, opt);
      if (n >= 6 && this._lastKind && !g.player.dead) { const s = g.player.stats, w = W(s), p = pick(this._lastKind); if (!(w[p] && w[p].bleed)) (w[p] || (w[p] = {})).bruise = Math.max((w[p] && w[p].bruise) || 0, 240); this._lastPart = p; } return r; }; }
  // sangramento sem parte marcada (save antigo): marca o tronco para dar onde pôr a bandagem
  _sync() { const s = this.g.player.stats, w = W(s); const any = PARTS.some(([k]) => w[k] && w[k].bleed); if ((s.bleed || 0) > 0 && !any) (w.torso || (w.torso = {})).bleed = true; if (!(s.bleed > 0)) for (const [k] of PARTS) if (w[k]) w[k].bleed = false; }
  // vontade: xixi enche em ~0,4 dia de jogo, cocô em ~0,9 dia; beber e comer adiantam
  _needs(dt) { const g = this.g, P = g.player, s = P.stats; if (P.dead || g.state !== 'playing') return; const day = g.env.dayLength || 1200;
    if (this._lt !== undefined) { const dT = s.thirst - this._lt, dH = s.hunger - this._lh; if (dT > 0.5) s.pee = Math.min(100, (s.pee || 0) + dT * 0.35); if (dH > 0.5) s.poo = Math.min(100, (s.poo || 0) + dH * 0.25); } this._lt = s.thirst; this._lh = s.hunger;
    s.pee = Math.min(100, (s.pee || 0) + dt * 100 / (day * 0.4)); s.poo = Math.min(100, (s.poo || 0) + dt * 100 / (day * 0.9));
    if ((s.pee >= 95 || s.poo >= 95) && (this._urgeT = (this._urgeT || 0) - dt) <= 0) { this._urgeT = 150; g.ui.toast(`🚽 Você está com muita vontade de ${s.pee >= 95 ? 'fazer xixi' : 'fazer cocô'} — segure TAB → Vaso`, 'warn'); } }
  healAll() { const s = this.g.player.stats; if (s && s.wounds) s.wounds = {}; } // modo deus (imortal): limpa sangramentos e hematomas na hora
  want(k) { const s = this.g.player.stats; return ((k === 'xixi' ? s.pee : s.poo) || 0) >= 30; }
  update(dt) { const g = this.g, P = g.player, s = P.stats; if (!s) return; const w = W(s); this._needs(dt); this._censor(dt); for (const [k] of PARTS) if (w[k] && w[k].bruise > 0) w[k].bruise = Math.max(0, w[k].bruise - dt);
    // segurar TAB: a roda; soltar em cima da opção escolhe
    /* a roda fica aberta com o mouse depois de segurar o TAB: clique na opção (ou fora / ESC / TAB para fechar) */
    for (const m of this.marks) m.t -= dt; this.marks = this.marks.filter((m) => m.t > 0);
    if (this.el && !this.el.classList.contains('hidden')) this._draw(); }
  openWheel() { const g = this.g; if (this.wheel || g.player.dead) return; g.input.exitLock(); let el = document.getElementById('tabWheel'); if (!el) { el = document.createElement('div'); el.id = 'tabWheel'; document.body.appendChild(el); }
    const wx = this.want('xixi'), wc = this.want('coco'), s = g.player.stats;
    el.innerHTML = `<div class="tw-bg"></div><div class="tw-c">Clique na opção · ESC ou clique fora fecha</div><div class="tw-vaso"><div class="tw-o" data-o="vaso"><span>🚽</span><b>Vaso</b><small>necessidades</small></div><div class="tw-sub"><div class="tw-s ${wx ? '' : 'off'}" data-o="xixi"><span>💧</span><b>Xixi</b><small>${wx ? 'com vontade' : 'sem vontade'} · ${Math.round(s.pee || 0)}%</small></div><div class="tw-s ${wc ? '' : 'off'}" data-o="coco"><span>💩</span><b>Cocô</b><small>${wc ? 'com vontade' : 'sem vontade'} · ${Math.round(s.poo || 0)}%</small></div></div></div><div class="tw-o" data-o="corpo"><span>🧍</span><b>Corpo</b><small>ferimentos e curativos</small></div>`; el.classList.remove('hidden');
    this.wheel = { hover: null }; const vb = el.querySelector('.tw-vaso');
    const set = (o) => { if (!this.wheel) return; const k = o.dataset.o; if ((k === 'xixi' || k === 'coco') && o.classList.contains('off')) { this.wheel.hover = 'vaso'; return; } this.wheel.hover = k; for (const q of el.querySelectorAll('.tw-o,.tw-s')) q.classList.toggle('on', q === o); vb.classList.toggle('open', k === 'vaso' || k === 'xixi' || k === 'coco'); };
    for (const o of el.querySelectorAll('.tw-o,.tw-s')) { o.onpointerenter = () => set(o); o.onclick = (ev) => { ev.stopPropagation(); set(o); const h = this.wheel && this.wheel.hover; if (h === 'vaso') return; this.closeWheel(); if (h === 'corpo') this.openBody(); else if (h === 'xixi' || h === 'coco') this._go(h); }; }
    el.classList.remove('hidden'); el.querySelector('.tw-bg').onclick = () => this.closeWheel(); if (!this._wEsc) { this._wEsc = true; window.addEventListener('keydown', (e) => { if (this.wheel && (e.code === 'Escape')) { e.preventDefault(); this.closeWheel(); } }, true); } }
  closeWheel() { const was = !!this.wheel; this.wheel = null; const el = document.getElementById('tabWheel'); if (el) el.classList.add('hidden'); if (was && !this.g.ui.open && this.g.onPanelClosed) this.g.onPanelClosed(); }
  // necessidades: agacha (homem faz xixi em pé de costas para a câmera), embaça a região, som e partículas; marca no chão some em 3 min
  openVaso() { const g = this.g; g.ui.choose('🚽 Necessidades', [['💧 Fazer xixi', () => this._go('xixi')], ['💩 Fazer cocô', () => this._go('coco')]]); }
  _go(k) { const g = this.g, P = g.player; if (this._busy) return; if (P.swimming || P.seat || P.dead || P.sleeping) return g.ui.toast('Agora não dá', 'warn'); if (!this.want(k)) return g.ui.toast(`Você está sem vontade de ${k === 'xixi' ? 'fazer xixi' : 'fazer cocô'} agora`, 'info');
    const fem = g.look && g.look.sex === 'f', stand = k === 'xixi' && !fem; const T = k === 'xixi' ? 7 : 10; /* cocô: 10 s — dá para cancelar andando, pulando ou com ESC */
    if (stand) P.yaw = (g.cam.yaw || 0); /* de costas para a câmera */ P.crouch = !stand; P.vel[0] = P.vel[2] = 0; g.equip.hand = null; g.audio.play('cloth');
    this._busy = { k, t: 0, T, fem, stand }; g.ui.readProgress(0, k === 'xixi' ? 'Fazendo xixi' : 'Fazendo cocô'); if (g.net && g.net.active) g.net.send({ to: 'all', t: 'wc', k, f: fem ? 1 : 0, d: T }); }
  _wcTick(dt) { const g = this.g, P = g.player, B = this._busy; if (!B) return; if (P.dead || P.swimming || P.seat) { this._end(false); return; } { const K = g.input.keys; if (B.t > 0.3 && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'Escape', 'KeyX'].some((c) => K.has(c))) { this._end(false); g.ui.toast('Cancelado', 'info'); if (g.net && g.net.active) g.net.send({ to: 'all', t: 'wc', k: B.k, stop: 1 }); return; } } B.t += dt; P.vel[0] = P.vel[2] = 0; if (B.stand) P.yaw = g.cam.yaw || P.yaw; P.crouch = !B.stand; g.ui.readProgress(Math.min(1, B.t / B.T), (B.k === 'xixi' ? 'Fazendo xixi' : 'Fazendo cocô') + ' — ande ou ESC cancela');
    this._fxAt(P.pos, P.yaw, B, dt); if (B.t >= B.T) this._end(true); }
  _fxAt(pos, yaw, B, dt) { const g = this.g, f = [Math.sin(yaw), Math.cos(yaw)];
    const A = g.audio, nm = B.k === 'xixi' ? 'xixi' : 'coco'; if (B.v === undefined) { B.v = A.samples && A.samples[nm] && A.voice ? A.voice(nm, { at: pos, vol: 0.9, max: 30 }) : null; } /* som gravado (xixi.mp3 / coco.mp3); sem ele, o som sintetizado */
    if (B.v) { B.v.update && B.v.update(); if (B.t >= B.T - 0.4) { B.v.stop(0.4); B.v = null; B.snd = 1e9; B.fart = 1e9; } }
    if (B.v || B.snd === 1e9) { B.snd = 1e9; B.fart = 1e9; }
    if (B.k === 'xixi') { const st = B.stand && !B.fem; const o = st ? [pos[0] + f[0] * 0.25, pos[1] + 0.78, pos[2] + f[1] * 0.25] : [pos[0] - f[0] * 0.05, pos[1] + 0.28, pos[2] - f[1] * 0.05];
      if (Math.random() < dt * 40) g.fx.burst(o, 2, [0.95, 0.85, 0.35], 0.4, 0.5, 0.018, -9.8); if ((B.snd = (B.snd || 0) - dt) <= 0) { B.snd = 0.55; this._water(pos); } }
    else { if ((B.fart = (B.fart === undefined ? 1.2 : B.fart) - dt) <= 0) { B.fart = 1.6 + Math.random() * 2.2; this._fart(pos); } if (!B.drop && B.t > B.T * 0.55) { B.drop = true; g.fx.burst([pos[0] - f[0] * 0.12, pos[1] + 0.25, pos[2] - f[1] * 0.12], 4, [0.36, 0.22, 0.1], 0.3, 0.8, 0.05, -9.8); } } }
  _end(ok) { const g = this.g, P = g.player, B = this._busy; this._busy = null; if (B && B.v) { B.v.stop(0.3); B.v = null; } g.ui.readProgress(null); P.crouch = false; if (!ok || !B) return; const s = P.stats;
    if (B.k === 'xixi') s.pee = 0; else s.poo = 0; s.dirt = Math.min(100, (s.dirt || 0) + (B.k === 'coco' ? 4 : 1)); this.marks.push({ k: B.k, p: [P.pos[0] - Math.sin(P.yaw) * (B.k === 'coco' ? 0.15 : -0.35), P.pos[1], P.pos[2] - Math.cos(P.yaw) * (B.k === 'coco' ? 0.15 : -0.35)], t: 180 }); g.audio.play('cloth'); g.ui.toast(B.k === 'xixi' ? '😌 Aliviado' : '😌 Aliviado — lave as mãos (água + sabonete)', 'ok'); }
  // som: água caindo (xixi) e pum (cocô) feitos na hora (Web Audio)
  _water(pos) { const A = this.g.audio, c = A.ctx; if (!c || !A.sfx) return; const fall = this._fall(pos); if (fall <= 0.01) return; const t = c.currentTime, n = Math.floor(c.sampleRate * 0.6), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.sin(i / 90));
    const s = c.createBufferSource(); s.buffer = b; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700 + Math.random() * 500; bp.Q.value = 0.9; const gn = c.createGain(); gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(0.16 * fall, t + 0.05); gn.gain.linearRampToValueAtTime(0, t + 0.6); s.connect(bp); bp.connect(gn); gn.connect(A.sfx); s.start(t); s.stop(t + 0.62); }
  _fart(pos) { const A = this.g.audio, c = A.ctx; if (!c || !A.sfx) return; const fall = this._fall(pos); if (fall <= 0.01) return; const t = c.currentTime, dur = 0.35 + Math.random() * 0.5; const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(95 + Math.random() * 40, t); o.frequency.exponentialRampToValueAtTime(55, t + dur);
    const lfo = c.createOscillator(); lfo.frequency.value = 22 + Math.random() * 14; const lg = c.createGain(); lg.gain.value = 0.5; const am = c.createGain(); am.gain.value = 0.5; lfo.connect(lg); lg.connect(am.gain); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; const gn = c.createGain(); gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(0.35 * fall, t + 0.03); gn.gain.setValueAtTime(0.3 * fall, t + dur * 0.7); gn.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(am); am.connect(lp); lp.connect(gn); gn.connect(A.sfx); o.start(t); lfo.start(t); o.stop(t + dur + 0.02); lfo.stop(t + dur + 0.02); }
  _fall(pos) { const P = this.g.player, d = Math.hypot(pos[0] - P.pos[0], pos[2] - P.pos[2]); return d > 25 ? 0 : 1 - d / 25; }
  // embaçado em cima da região (de quem está fazendo: eu e os outros jogadores)
  _censor(dt) { const g = this.g, P = g.player; this._wcTick(dt); const list = []; if (this._busy) list.push({ pos: P.pos, B: this._busy });
    if (g.net && g.net.peers) for (const pr of g.net.peers.values()) { const R = pr.wc; if (!R || !pr.av) continue; R.t += dt; if (R.t >= R.T) { if (R.v) R.v.stop(0.3); pr.wc = null; continue; } list.push({ pos: pr.av.pos, B: R }); this._fxAt(pr.av.pos, pr.av.yaw || 0, R, dt); }
    let box = document.getElementById('wcBlur'); if (!list.length) { if (box) box.innerHTML = ''; return; } if (!box) { box = document.createElement('div'); box.id = 'wcBlur'; document.body.appendChild(box); }
    const r = g.renderer, VP = r.viewProj, cv = r.canvas, Wd = cv.clientWidth, H = cv.clientHeight, eye = g.cam.eye || P.pos; let h = '';
    for (const q of list) { const y = q.pos[1] + (q.B.stand && !q.B.fem ? 0.85 : 0.45), x = q.pos[0], z = q.pos[2]; const cx = VP[0] * x + VP[4] * y + VP[8] * z + VP[12], cy = VP[1] * x + VP[5] * y + VP[9] * z + VP[13], cw = VP[3] * x + VP[7] * y + VP[11] * z + VP[15]; if (cw <= 0.1) continue;
      const d = Math.max(1, Math.hypot(x - eye[0], y - eye[1], z - eye[2])), sz = Math.round(Math.min(260, 420 / d)); const sx = ((cx / cw) * 0.5 + 0.5) * Wd, sy = (1 - ((cy / cw) * 0.5 + 0.5)) * H; h += `<div class="wcb" style="left:${sx - sz / 2}px;top:${sy - sz / 2}px;width:${sz}px;height:${sz}px"></div>`; }
    box.innerHTML = h; }
  onNet(o) { if (o.t !== 'wc') return false; const g = this.g, pr = g.net && g.net.peers && g.net.peers.get(o.from); if (pr && o.stop) { pr.wc = null; return true; } if (pr) pr.wc = { k: o.k, fem: !!o.f, stand: o.k === 'xixi' && !o.f, t: 0, T: o.d || 6 }; return true; }
  // corpo: boneco com as partes; arraste a bandagem até a parte vermelha com sangramento
  openBody() { const g = this.g; this._sync(); let el = this.el; if (!el) { el = this.el = document.createElement('div'); el.id = 'bodyPanel'; el.className = 'panel hidden'; document.body.appendChild(el); }
    el.classList.remove('hidden'); g.ui.open = 'body'; g.input.exitLock(); this._sig = null; this._draw(); }
  closeBody() { if (this.el) this.el.classList.add('hidden'); if (this.g.ui.open === 'body') this.g.ui.open = null; }
  _draw() { const g = this.g, s = g.player.stats, w = W(s); const bands = BANDS.filter((id) => g.inv.count(id) > 0).map((id) => [id, g.inv.count(id)]);
    const sig = JSON.stringify([w, bands]); if (sig === this._sig) return; this._sig = sig;
    const st = (k) => { const q = w[k] || {}; return q.bleed ? 'bleed' : q.bruise > 0 ? 'bruise' : ''; };
    const lab = (k) => { const q = w[k] || {}; return q.bleed ? '🩸 Sangramento' : q.bruise > 0 ? '🟣 Hematoma' : '✔ Normal'; };
    const shapes = { head: '<circle cx="60" cy="22" r="16"/>', torso: '<rect x="38" y="42" width="44" height="62" rx="10"/>', armL: '<rect x="84" y="44" width="14" height="60" rx="6"/>', armR: '<rect x="22" y="44" width="14" height="60" rx="6"/>', legL: '<rect x="62" y="108" width="17" height="74" rx="7"/>', legR: '<rect x="41" y="108" width="17" height="74" rx="7"/>' };
    const svg = `<svg viewBox="0 0 120 190" class="bdoll">${PARTS.map(([k]) => `<g class="bp ${st(k)}" data-part="${k}">${shapes[k]}</g>`).join('')}</svg>`;
    const list = PARTS.map(([k, n]) => `<div class="bpl ${st(k)}" data-part="${k}"><b>${n}</b><span>${lab(k)}</span></div>`).join('');
    const chips = bands.length ? bands.map(([id, n]) => `<div class="bchip" data-id="${id}">${g.ui._icon(id)}<span>${ITEMS[id].name} ×${n}</span></div>`).join('') : '<div class="muted small">Sem bandagem/curativo no inventário.</div>';
    this.el.innerHTML = `<div class="phead"><b>🧍 Corpo</b><button class="close" data-x>✕</button></div><div class="bwrap"><div class="bfig">${svg}<div class="muted small">Esquerda/direita do personagem (de frente para você)</div></div><div class="binfo">${list}<h4>Arraste para a parte machucada</h4><div class="bchips">${chips}</div><div class="muted small">O sangramento só para com bandagem na parte cortada. Hematoma some sozinho com o tempo.</div></div></div>`;
    this.el.querySelector('[data-x]').onclick = () => this.closeBody();
    for (const c of this.el.querySelectorAll('.bchip')) this._dragChip(c); }
  _dragChip(el) { el.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; const id = el.dataset.id; const gh = el.cloneNode(true); gh.classList.add('ghost'); Object.assign(gh.style, { position: 'fixed', pointerEvents: 'none', zIndex: 99999, left: e.clientX - 20 + 'px', top: e.clientY - 20 + 'px' }); document.body.appendChild(gh);
    const mv = (ev) => { gh.style.left = ev.clientX - 20 + 'px'; gh.style.top = ev.clientY - 20 + 'px'; for (const q of this.el.querySelectorAll('[data-part]')) q.classList.remove('hov'); const t = document.elementFromPoint(ev.clientX, ev.clientY); const pt = t && t.closest && t.closest('[data-part]'); if (pt) for (const q of this.el.querySelectorAll(`[data-part="${pt.dataset.part}"]`)) q.classList.add('hov'); };
    const up = (ev) => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); gh.remove(); const t = document.elementFromPoint(ev.clientX, ev.clientY); const pt = t && t.closest && t.closest('[data-part]'); if (pt) this.applyTo(pt.dataset.part, id); };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); }); }
  applyTo(part, id) { const g = this.g, P = g.player, s = P.stats, w = W(s), q = w[part] || {}; const nm = PARTS.find((p) => p[0] === part)[1];
    if (!q.bleed) return g.ui.toast(q.bruise > 0 ? `🟣 ${nm}: é só hematoma — bandagem não ajuda, ele some sozinho` : `${nm} não está sangrando`, 'info');
    if (g.inv.count(id) <= 0) return; g.inv.remove(id, 1); q.bleed = false; w[part] = q; const it = ITEMS[id]; s.hp = Math.min(100, s.hp + Math.min(15, (it.heal || 10) * 0.4)); g.audio.play('cloth'); P.doAction && P.doAction('use', null);
    const left = PARTS.filter(([k]) => w[k] && w[k].bleed).length; if (!left) { s.bleed = 0; g.ui.toast(`🩹 ${nm} enfaixado — sangramento estancado`, 'ok'); } else { s.bleed = Math.max(1, (s.bleed || 0) * (left / (left + 1))); g.ui.toast(`🩹 ${nm} enfaixado — ainda sangrando em ${left} lugar(es)`, 'warn'); }
    this._sig = null; this._draw(); g.ui.refresh && g.ui.refresh(); }
  render(items) { /* marcas no chão são desenhadas como partículas (simples) */ for (const m of this.marks) if (Math.random() < 0.05) this.g.fx.burst([m.p[0], this.g.world.height(m.p[0], m.p[2]) + 0.03, m.p[2]], 1, m.k === 'xixi' ? [0.8, 0.7, 0.25] : [0.35, 0.22, 0.1], 0.05, 3, 0.05, 0); }
}
