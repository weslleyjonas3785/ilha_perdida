// Laboratórios: corredor de descontaminação logo depois da porta da frente. Para ENTRAR é preciso o Cartão do Laboratório
// (os soldados e o carregador dos comboios levam) — o leitor fica com o cartão: para entrar de novo, só com outro.
// Passa o cartão, a porta de fora abre, você entra, ela fecha, sai a fumaça de desintoxicar e a porta de dentro abre.
// Para SAIR: aperte o botão vermelho do lado de dentro do laboratório (porta interna abre, você entra no corredor, ela
// fecha) e depois o botão vermelho do corredor, ao lado da porta de fora, que abre a porta da rua.
import { MeshBuilder, M, hex } from '../engine/mesh.js';
import { mat4 } from '../engine/math.js';
import { labCorridor } from './interiors.js';

const H = 3.05, T = 0.18;
export class Labs {
  constructor(game) { this.g = game; this.list = []; this.built = false; if (game.regInteract) game.regInteract((p) => this._targets(p)); }
  hasCard() { const g = this.g; return (g.countAll ? g.countAll('labcard') : g.inv.count('labcard')) > 0; }
  // E: leitor de cartão (fora) e botão de saída (dentro)
  _targets(p) { const out = [], g = this.g; for (const a of this.list) { if (Math.abs(a.b.x - p[0]) > 12 || Math.abs(a.b.z - p[2]) > 12) continue; if (Math.abs(p[1] - a.y) > 2.5) continue;
      { const [x, z] = a.toW(a.C.u + 1.2, a.C.v1 + 0.22); out.push({ x, y: a.y + 1.3, z, r: 2.4, prio: 1.5, label: () => a.state === 'card' ? 'Porta do laboratório aberta' : this.hasCard() ? 'Passar o Cartão do Laboratório' : 'Leitor de cartão — precisa do Cartão do Laboratório', use: () => this.swipe(a) }); }
      { const [x, z] = a.toW(a.C.u + 1.2, a.C.v0 - 0.22); out.push({ x, y: a.y + 1.3, z, r: 2.4, prio: 1.5, label: () => 'Apertar o botão para abrir a porta interna', use: () => this.exitBtn(a) }); }
      if (a.state === 'lwait') { const [x, z] = a.toW(a.C.u + 1.2, a.C.v1 - 0.55); out.push({ x, y: a.y + 1.3, z, r: 2.6, prio: 1.6, label: () => 'Apertar o botão para abrir a porta da rua', use: () => this.exitOuter(a) }); } }
    return out; }
  swipe(a) { const g = this.g; if (a.state !== 'idle') return; if (!this.hasCard()) { g.audio.play('error'); g.ui.toast('🔒 Acesso negado — precisa do Cartão do Laboratório (os soldados e o carregador dos comboios levam)', 'warn'); return; }
    g.consumeCard ? g.consumeCard('labcard') : g.inv.remove('labcard', 1); a.state = 'card'; a.t = 0; g.audio.play('click'); g.audio.play('skill', { vol: 0.5 }); g.ui.toast('💳 Cartão aceito (o leitor ficou com ele) — porta do laboratório aberta', 'ok'); }
  exitOuter(a) { const g = this.g; if (a.state !== 'lwait') return; a.state = 'lopen'; a.t = 0; g.audio.play('click'); g.audio.play('steam', { vol: 0.6 }); g.ui.toast('🔴 Porta da rua aberta', 'info'); }
  exitBtn(a) { const g = this.g; if (a.state !== 'idle') return; a.state = 'exit'; a.t = 0; g.audio.play('click'); g.ui.toast('🔴 Botão apertado — entre no corredor para sair', 'info'); }
  build() { const g = this.g, w = g.world, ph = g.physics; for (const a of this.list) for (const c of a.cols) ph.remove(c); this.list = [];
    for (const b of w.buildings) { if (b.style !== 'lab') continue; const C = labCorridor(b); const F = C.F; const cr = Math.cos(b.rot), sr = Math.sin(b.rot);
      const toL = (u, v) => F.L(u, v), toW = (u, v) => { const [lx, lz] = toL(u, v); return [b.x + lx * cr + lz * sr, b.z - lx * sr + lz * cr]; }; const yaw = b.rot + F.yaw; const y = b.y + 0.12;
      const a = { b, C, toW, yaw, y, outer: 0, inner: 0, state: 'idle', t: 0, solved: 0, cols: [] };
      // colisores das paredes do corredor (laterais e parede do fundo com vão da porta interna)
      const box = (u, v, hu, hv, extra = {}) => { const [x, z] = toW(u, v); const c = ph.add({ type: 'box', x, z, hx: hu, hz: hv, rot: yaw, y0: y, y1: y + H, ...extra }); a.cols.push(c); return c; };
      for (const s of [-1, 1]) box(C.u + s * (C.hw + T / 2), (C.v0 + C.v1) / 2 - 0.1, T / 2, (C.v1 - C.v0) / 2 - 0.1);
      box(C.u - (C.hw + 0.8) / 2 - 0.4, C.v0, (C.hw - 0.8) / 2 + 0.05, T / 2); box(C.u + (C.hw + 0.8) / 2 + 0.4, C.v0, (C.hw - 0.8) / 2 + 0.05, T / 2);
      a.outerCol = box(C.u, C.v1 - 0.2, 0.82, 0.06, { labDoor: true }); a.innerCol = box(C.u, C.v0, 0.82, 0.06, { labDoor: true });
      this.list.push(a); }
    this.built = true; }
  _mesh() { if (this.meshes) return this.meshes; const R = this.g.renderer; const wall = hex(0xd8dcdf), steel = hex(0x8c949c), glass = hex(0x9fd8e8), yel = hex(0xe0b020);
    const mb = new MeshBuilder(); mb.setColor(wall, 0.93); const W = (x, y, z, sx, sy, sz, c = wall) => { mb.setColor(c, 0.9); mb.box(M(x, y, z), sx, sy, sz, c); };
    // geometria em espaço do corredor: x ao longo da parede (u - C.u), z para a frente (v - C.v1), comprimento 5.6
    for (const s of [-1, 1]) { W(s * (1.55 + T / 2), H / 2, -2.8, T, H, 5.6); for (let k = 0; k < 4; k++) W(s * 1.5, 2.85, -0.7 - k * 1.4, 0.12, 0.08, 0.12, steel); } // bicos de spray
    W(0, H + 0.05, -2.8, 3.3, 0.1, 5.6, hex(0xbfc4c8)); for (const s of [-1, 1]) W(s * 1.2, H / 2, -5.6, 0.9, H, T); W(0, 2.75, -5.6, 1.7, 0.6, T);
    for (let k = 0; k < 7; k++) W(0, 0.015, -0.4 - k * 0.8, 2.8, 0.02, 0.18, k % 2 ? yel : hex(0x222222)); // faixas no chão
    const frame = R.createMesh(mb.build());
    const d = new MeshBuilder(); d.setColor(steel, 0.5); d.box(M(0, 1.2, 0), 1.64, 2.4, 0.1, steel); d.setColor(glass, 0.3); d.box(M(0, 1.6, 0.052), 0.9, 0.5, 0.01, glass); d.setColor(yel, 0.6); d.box(M(0, 0.35, 0.052), 1.5, 0.12, 0.01, yel);
    const door = R.createMesh(d.build()); const l = new MeshBuilder(); l.setColor(hex(0xffffff), 0.3); l.box(M(0, 0, 0), 0.16, 0.16, 0.05, hex(0xffffff)); const lamp = R.createMesh(l.build());
    const pn = new MeshBuilder(); pn.setColor(hex(0x2a2e33), 0.6); pn.box(M(0, 0, 0), 0.5, 0.36, 0.06, hex(0x2a2e33)); pn.setColor(hex(0x40c8ff), 0.3); pn.box(M(0, 0.02, 0.032), 0.4, 0.22, 0.01, hex(0x40c8ff)); const panel = R.createMesh(pn.build());
    // leitor de cartão (fora) e botão vermelho de saída (dentro)
    const rd = new MeshBuilder(); rd.setColor(hex(0x2a2e33), 0.6); rd.box(M(0, 0, 0), 0.16, 0.26, 0.05, hex(0x2a2e33)); rd.setColor(hex(0x111111), 0.4); rd.box(M(0, -0.03, 0.027), 0.11, 0.015, 0.01, hex(0x111111)); rd.setColor(hex(0x30e0ff), 0.3); rd.box(M(0, 0.08, 0.027), 0.05, 0.03, 0.01, hex(0x30e0ff)); const reader = R.createMesh(rd.build());
    const bt = new MeshBuilder(); bt.setColor(hex(0xd8c020), 0.6); bt.box(M(0, 0, 0), 0.2, 0.2, 0.05, hex(0xd8c020)); bt.setColor(hex(0xdd1a1a), 0.4); bt.cylinder(M(0, 0, 0.02, 0, 1, Math.PI / 2), 0.06, 0.06, 0.05, 12, hex(0xdd1a1a)); const button = R.createMesh(bt.build());
    return (this.meshes = { frame, door, lamp, panel, reader, button }); }
  local(a, p) { const b = a.b, cr = Math.cos(b.rot), sr = Math.sin(b.rot); const dx = p[0] - b.x, dz = p[2] - b.z; const lx = dx * cr - dz * sr, lz = dx * sr + dz * cr; const F = a.C.F;
    // inverso de F.L
    const [u, v] = [[lx, lz], [-lx, -lz], [-lz, lx], [lz, -lx]][F.dw]; return [u - a.C.u, v]; }
  update(dt) { const g = this.g, P = g.player; if (!this.built && g.world) this.build(); for (const a of this.list) { if (Math.abs(a.b.x - P.pos[0]) > 60 || Math.abs(a.b.z - P.pos[2]) > 60) { a.outer = Math.max(0, a.outer - dt); a.inner = Math.max(0, a.inner - dt); continue; }
      const [x, v] = this.local(a, P.pos); const C = a.C; const inCor = Math.abs(x) < C.hw && v > C.v0 + 0.15 && v < C.v1 - 0.15 && Math.abs(P.pos[1] - a.y) < 2.5; const outFront = Math.abs(x) < 2.5 && v > C.v1 - 0.2 && v < C.v1 + 3; const inBack = Math.abs(x) < 2.5 && v < C.v0 - 0.1 && v > C.v0 - 3;
      let wantO = 0, wantI = 0; a.t += dt;
      if (a.state === 'idle' && inCor && a.outer < 0.05 && a.inner < 0.05) { a.state = 'lwait'; a.t = 0; } /* preso no corredor (carregou o jogo aqui): o botão da porta da rua sai */
      if (a.state === 'card') { wantO = 1; if (inCor) { a.state = 'in'; a.t = 0; } else if (a.t > 10 || (!outFront && a.t > 3)) a.state = 'idle'; }
      if (a.state === 'exit') { wantI = 1; if (inCor) { a.state = 'leave'; a.leaving = true; a.t = 0; } else if (a.t > 10 || (!inBack && a.t > 3)) a.state = 'idle'; }
      if (a.state === 'in') { if (v < C.v1 - 1.4 || a.t > 1.5) { a.state = 'decon'; a.t = 0; g.audio.play('steam', { vol: 0.9 }); g.ui.toast('☁️ Descontaminação…', 'info'); } else wantO = 1; if (!inCor && a.t > 0.5) { a.state = 'idle'; } }
      if (a.state === 'decon') { this._spray(a); if (a.t > 5) { this._cleanse(); a.state = 'open'; a.t = 0; g.audio.play('skill', { vol: 0.5 }); g.ui.toast('✅ Descontaminado — porta interna aberta', 'ok'); } if (!inCor) a.state = 'idle'; }
      if (a.state === 'task') { if (!inCor) { a.state = 'idle'; this.closeTask(); } }
      if (a.state === 'open') { wantI = 1; if (!inCor && v < C.v0 - 1.2) { a.state = 'idle'; a.leaving = false; } }
      // saindo: a porta de dentro fecha atrás, e a de fora só abre depois da tarefa no painel
      if (a.state === 'leave') { wantI = inCor && a.t < 1.2 ? 1 : 0; if (!inCor && a.t > 1.6) { a.state = 'idle'; a.leaving = false; } else if (inCor && a.t > 1.6 && a.inner < 0.05) { a.state = 'lwait'; a.t = 0; g.ui.toast('🔴 Aperte o botão ao lado da porta da rua para sair', 'info'); } }
      if (a.state === 'lwait' && !inCor) { a.state = 'idle'; a.leaving = false; }
      if (a.state === 'ltask') { if (!inCor) { a.state = 'idle'; a.leaving = false; this.closeTask(); } }
      if (a.state === 'lopen') { wantO = 1; if (a.t < 2) this._spray(a); if (!inCor && v > C.v1 + 1.2) { a.state = 'idle'; a.leaving = false; } }
      if (a.state === 'idle' && !inCor && !outFront && !inBack) a.leaving = false;
      // desistiu da tarefa (Sair): abre só a porta por onde veio, para voltar e tentar de novo
      if (a.state === 'backO') { wantO = 1; if (!inCor && a.t > 0.5) a.state = 'idle'; }
      if (a.state === 'backI') { wantI = 1; if (!inCor && a.t > 0.5) { a.state = 'idle'; a.leaving = false; } }
      a.outer += Math.max(-dt * 1.6, Math.min(dt * 1.6, wantO - a.outer)); a.inner += Math.max(-dt * 1.6, Math.min(dt * 1.6, wantI - a.inner));
      a.outerCol.ghost = a.outer > 0.7; a.innerCol.ghost = a.inner > 0.7; } }
  _spray(a) { const g = this.g; if (Math.random() < 0.6) for (let k = 0; k < 4; k++) { const s = Math.random() < 0.5 ? -1 : 1, z = -0.7 - Math.floor(Math.random() * 4) * 1.4; const [x, zz] = a.toW(a.C.u + s * 1.45, a.C.v1 + z); g.fx.parts.push({ p: [x, a.y + 2.8, zz], v: [-s * (Math.random() * 1.5 + 0.5) * Math.cos(a.yaw), -0.6, (Math.random() - 0.5) * 0.6], life: 2.2, max: 2.2, col: [0.85, 0.92, 0.9], size: 0.45, grav: -0.05, smoke: true }); } }
  _cleanse() { const g = this.g, S = g.player.stats; if (S) { if (S.rad) S.rad = Math.max(0, S.rad - 40); if (S.tox) S.tox = 0; } if (g.status) for (const k of ['poison', 'toxic', 'rad']) if (g.status[k]) g.status[k] = 0; }
  // ---------- tarefas (estilo Among Us) ----------
  openTask(a) { const g = this.g; this.closeTask(); g.input.exitLock && g.input.exitLock(); if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); const kinds = ['wires', 'code', 'calib']; const kind = kinds[Math.floor(Math.random() * kinds.length)]; const d = document.createElement('div'); d.id = 'labTask'; document.body.appendChild(d);
    const done = () => { a.state = a.state === 'ltask' ? 'lopen' : 'open'; a.t = 0; g.audio.play('skill', { vol: 0.6 }); g.ui.toast('✅ Tarefa concluída — porta liberada', 'ok'); setTimeout(() => this.closeTask(), 500); };
    if (kind === 'wires') { const cols = ['#e33', '#38f', '#fd2', '#e3e'].sort(() => Math.random() - 0.5), right = cols.slice().sort(() => Math.random() - 0.5); let sel = null, ok = 0;
      d.innerHTML = `<div class="ltBox"><h3>🔌 Ligue os fios pela cor</h3><div class="ltW"><div class="ltC">${cols.map((c, i) => `<b data-l="${i}" style="background:${c}"></b>`).join('')}</div><div class="ltC">${right.map((c, i) => `<b data-r="${i}" style="background:${c}"></b>`).join('')}</div></div><button class="ltX">Sair</button></div>`;
      d.querySelectorAll('[data-l]').forEach((e) => e.onclick = () => { if (e.classList.contains('ok')) return; d.querySelectorAll('[data-l]').forEach((q) => q.classList.remove('sel')); e.classList.add('sel'); sel = e; });
      d.querySelectorAll('[data-r]').forEach((e) => e.onclick = () => { if (!sel || e.classList.contains('ok')) return; if (sel.style.background === e.style.background) { sel.classList.add('ok'); e.classList.add('ok'); sel.classList.remove('sel'); sel = null; g.audio.play('click'); if (++ok === 4) done(); } else { g.audio.play('error'); } }); }
    else if (kind === 'code') { const code = String(1000 + Math.floor(Math.random() * 9000)); let typed = '';
      d.innerHTML = `<div class="ltBox"><h3>🔢 Digite o código de acesso</h3><div class="ltCode">Código: <b>${code}</b></div><div class="ltDisp">____</div><div class="ltPad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, 'OK'].map((k) => `<button data-k="${k}">${k}</button>`).join('')}</div><button class="ltX">Sair</button></div>`;
      const disp = d.querySelector('.ltDisp'); d.querySelectorAll('[data-k]').forEach((e) => e.onclick = () => { const k = e.dataset.k; g.audio.play('click'); if (k === 'C') typed = ''; else if (k === 'OK') { if (typed === code) return done(); typed = ''; g.audio.play('error'); disp.classList.add('bad'); setTimeout(() => disp.classList.remove('bad'), 300); } else if (typed.length < 4) typed += k; disp.textContent = (typed + '____').slice(0, 4); }); }
    else { let hits = 0, pos = 0, dir = 1; const zone = 0.3 + Math.random() * 0.3;
      d.innerHTML = `<div class="ltBox"><h3>🎚️ Calibre o medidor: clique quando a agulha estiver na faixa verde (3 vezes)</h3><div class="ltBar"><i class="ltZ" style="left:${zone * 100}%;width:20%"></i><i class="ltN"></i></div><div class="ltHits">0 / 3</div><button class="ltGo">Calibrar</button><button class="ltX">Sair</button></div>`;
      const n = d.querySelector('.ltN'); this._calT = setInterval(() => { pos += dir * 0.009 * (1 + hits * 0.25); /* mais devagar: dá tempo de acertar */ if (pos > 1 || pos < 0) { dir *= -1; pos = Math.max(0, Math.min(1, pos)); } n.style.left = (pos * 100) + '%'; }, 16);
      const calib = () => { if (pos >= zone - 0.015 && pos <= zone + 0.215) { hits++; g.audio.play('click'); d.querySelector('.ltHits').textContent = `${hits} / 3`; if (hits >= 3) done(); } else { g.audio.play('error'); const h = d.querySelector('.ltHits'); h.textContent = `${hits} / 3 — errou, tente de novo`; } }; /* errar não zera mais */
      /* responde na hora que aperta (antes só no soltar, e o mouse podia ser recapturado pelo jogo); Espaço ou E também calibram */
      const go = d.querySelector('.ltGo'); go.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); calib(); }); this._calKey = (e) => { if ((e.code === 'Space' || e.code === 'KeyE') && !e.repeat) { e.preventDefault(); e.stopPropagation(); calib(); } }; window.addEventListener('keydown', this._calKey, true); }
    d.querySelector('.ltX').onclick = () => { if (a.state === 'task' || a.state === 'ltask') { a.state = a.state === 'ltask' ? 'backI' : 'backO'; a.t = 0; g.ui.toast('↩️ Porta de volta aberta — entre de novo no corredor para tentar a tarefa', 'info'); } this.closeTask(); }; for (const ev of ['mousedown', 'touchstart', 'pointerdown']) d.addEventListener(ev, (e) => e.stopPropagation()); this.task = { a, kind }; }
  closeTask() { clearInterval(this._calT); if (this._calKey) { window.removeEventListener('keydown', this._calKey, true); this._calKey = null; } if (this.task) this.g.input.wantLock = true; document.getElementById('labTask')?.remove(); this.task = null; }
  render(items) { const g = this.g, eye = g.cam.eye; if (!this.list.length) return; const Mh = this._mesh();
    for (const a of this.list) { if (Math.abs(a.b.x - eye[0]) > 90 || Math.abs(a.b.z - eye[2]) > 90) continue; const [x, z] = a.toW(a.C.u, a.C.v1); const base = mat4.compose([x, a.y, z], a.yaw); const sph = [x, a.y + 1.5, z, 7];
      items.push({ mesh: Mh.frame, model: base, sphere: sph });
      const dm = (vz, open) => mat4.mul(mat4.create(), base, mat4.compose([open * 1.6, 0, vz], 0)); items.push({ mesh: Mh.door, model: dm(-0.2, a.outer), sphere: sph }); items.push({ mesh: Mh.door, model: dm(-5.6, a.inner), sphere: sph });
      const lit = a.state === 'decon' ? [3, 2.4, 0.4] : a.state === 'open' || a.inner > 0.5 ? [0.4, 3, 0.6] : [3, 0.4, 0.3]; items.push({ mesh: Mh.lamp, model: mat4.mul(mat4.create(), base, mat4.compose([1.2, 2.6, -5.5], 0)), sphere: sph, tint: [lit[0], lit[1], lit[2], 1], emissive: 2 });
      items.push({ mesh: Mh.reader, model: mat4.mul(mat4.create(), base, mat4.compose([1.2, 1.3, 0.2], 0)), sphere: sph, emissive: a.state === 'card' ? 1.5 : 0.6 });
      items.push({ mesh: Mh.button, model: mat4.mul(mat4.create(), base, mat4.compose([1.2, 1.3, -0.2 - 0.12], Math.PI)), sphere: sph, emissive: a.state === 'lwait' ? 1.5 : 0.3 }); /* botão do corredor (abre a porta da rua) */
      items.push({ mesh: Mh.button, model: mat4.mul(mat4.create(), base, mat4.compose([1.2, 1.3, -5.6 - 0.2], Math.PI)), sphere: sph, emissive: a.state === 'exit' ? 1.5 : 0.3 }); } }
}
