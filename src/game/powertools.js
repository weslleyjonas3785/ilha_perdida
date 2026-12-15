// Ferramentas a combustível: MOTOSSERRA e BROCA DE MINERAÇÃO.
// • Segure o botão esquerdo: o motor acelera e corta/perfura o que está na mira (árvore, tora, pedra ou bicho).
//   Motosserra: 4 madeiras a cada "mordida" (o dobro do machado de ferro). Broca: 4 pedras/minérios a cada giro.
// • Gasta combustível (tanque de 1 L): R abastece com o combustível do galão (o galão enche na bomba do posto).
// • Som da motosserra dividido do arquivo gravado: o motor pegando (ao pegar na mão), marcha lenta (laço), acelerada ao
//   apertar o botão, corte em rotação alta (laço) enquanto o botão fica apertado e a desacelerada ao soltar. A broca usa o som de perfurar.
import { MeshBuilder, M, hex, shade } from '../engine/mesh.js';
import { ITEMS } from './items.js';

const TANK = 1.0, USE_IDLE = 0.0015, USE_RUN = 0.012, TICK = { saw: 0.5, drill: 0.55 }; // litros/s; mordida a cada 0,5 s

export function chainsawMesh() { const mb = new MeshBuilder(); const Y = hex(0xc89a28), dk = hex(0x2a2c30), st = hex(0xa8aeb4), rs = hex(0x8a5a30);
  // corpo do motor na mão (+Z = para a frente), lâmina comprida para a frente com os dentes da corrente
  mb.setColor(rs, 0.5); mb.roundBox(M(0, 0.02, 0.0), 0.11, 0.14, 0.2, rs, 0.03, 1); mb.setColor(Y, 0.45); mb.box(M(0.057, 0.02, 0.0), 0.01, 0.1, 0.14, Y);
  mb.setColor(dk, 0.6); mb.cylinder(M(0, 0.12, -0.04, 0, 1, Math.PI / 2), 0.012, 0.012, 0.16, 6, dk); mb.box(M(0, 0.1, -0.1), 0.03, 0.05, 0.03, dk); mb.cylinder(M(-0.04, 0.09, 0.05), 0.012, 0.012, 0.05, 6, shade(rs, 0.6));
  mb.setColor(st, 0.35); mb.box(M(0, 0.0, 0.33), 0.012, 0.08, 0.5, st); mb.cylinder(M(0, 0.0, 0.58, 0, 1, Math.PI / 2), 0.04, 0.04, 0.012, 10, st);
  mb.setColor(dk, 0.5); for (let i = 0; i < 12; i++) { const z = 0.12 + i * 0.04; mb.box(M(0, 0.047, z), 0.016, 0.016, 0.02, dk); mb.box(M(0, -0.047, z), 0.016, 0.016, 0.02, dk); }
  return mb.build(); }
export function minerDrillMesh() { const mb = new MeshBuilder(); const Y = hex(0xd8a628), dk = hex(0x2a2c30), st = hex(0x8c949c);
  mb.setColor(Y, 0.45); mb.roundBox(M(0, 0.03, -0.02), 0.13, 0.15, 0.22, Y, 0.03, 1); mb.setColor(dk, 0.6); mb.box(M(0, 0.13, -0.02), 0.03, 0.05, 0.18, dk); mb.box(M(0, -0.07, -0.08), 0.06, 0.08, 0.1, dk);
  mb.setColor(st, 0.35); mb.cylinder(M(0, 0.03, 0.12, 0, 1, Math.PI / 2), 0.075, 0.075, 0.06, 8, st); mb.cylinder(M(0, 0.03, 0.18, 0, 1, Math.PI / 2), 0.07, 0.0, 0.26, 8, st);
  for (let i = 0; i < 3; i++) mb.cylinder(M(0, 0.03, 0.2 + i * 0.06, 0, 1, Math.PI / 2), 0.074 - i * 0.017, 0.07 - i * 0.017, 0.02, 8, shade(st, 0.75));
  return mb.build(); }

export class PowerTools {
  constructor(g) { this.g = g; this.fuel = { chainsaw: 0, mdrill: 0 }; this.thr = 0; this.tickT = 0; this.on = false; }
  serialize() { return { ...this.fuel }; }
  load(o) { this.fuel = { chainsaw: (o && o.chainsaw) || 0, mdrill: (o && o.mdrill) || 0 }; }
  held() { const id = this.g.equip && this.g.equip.hand; const it = id && ITEMS[id]; return it && it.power ? id : null; }
  refill(id) { const g = this.g, cur = this.fuel[id] || 0; if (cur >= TANK - 0.01) { g.ui.toast('⛽ O tanque já está cheio', 'info'); return; }
    if (!g.inv.count('jerrycan') || (g.jerryFuel || 0) < 0.05) { g.ui.toast('⛽ Sem combustível — encha o galão na bomba de um posto e aperte R de novo', 'warn'); return; }
    const L = Math.min(TANK - cur, g.jerryFuel); g.jerryFuel -= L; this.fuel[id] = cur + L; g.audio.play('pour', { vol: 0.7 }) || g.audio.play('splash', { vol: 0.4 }); g.ui.toast(`⛽ ${ITEMS[id].name} abastecida (${Math.round(this.fuel[id] / TANK * 100)}%) — galão: ${g.jerryFuel.toFixed(1)} L`, 'ok'); }
  update(dt, act) {
    const g = this.g, P = g.player, id = this.held(); const bar = this._bar();
    if (!id || P.dead || g.state !== 'playing' || P.swimming) { if (bar) bar.classList.add('hidden'); this._stopSound(); this.thr = 0; this.on = false; if (this._pose) { P.torchPose = false; P.torchAim = null; this._pose = false; } return; }
    const kind = ITEMS[id].power, f = this.fuel[id] || 0;
    if (act && act.reload) this.refill(id);
    const want = !!(g.input.mouse.left && g.input.locked !== false) && !g.ui.anyOpen && f > 0 && !P.anim.busy;
    if (g.input.mouse.left && f <= 0 && !this._emptyMsg && !g.ui.anyOpen) { this._emptyMsg = true; g.ui.toast(`⛽ ${ITEMS[id].name} sem combustível — R abastece com o galão`, 'warn'); } if (!g.input.mouse.left) this._emptyMsg = false;
    this.on = f > 0; this.thr += ((want ? 1 : 0) - this.thr) * Math.min(1, dt * (want ? 5 : 3));
    if (this.on) this.fuel[id] = Math.max(0, f - (USE_IDLE + USE_RUN * this.thr) * dt);
    if (bar) { bar.classList.remove('hidden'); const k = (this.fuel[id] || 0) / TANK * 100; bar.querySelector('i').style.width = k + '%'; bar.querySelector('b').textContent = `${kind === 'saw' ? '🪚' : '🛠️'} ${ITEMS[id].name}: ${k.toFixed(0)}%${k <= 0 ? ' — R abastece com o galão' : want ? '' : ' · segure o botão esquerdo'}`; }
    this._sound(kind, want);
    // pose: segura a ferramenta para a frente enquanto acelera
    if (want) { P.torchPose = true; this._pose = true; const tg = g._curTool; P.torchAim = tg && tg.o ? [tg.o.x, (tg.o.y ?? P.pos[1]) + 1.0, tg.o.z] : null; if (tg && tg.o) P.yaw = Math.atan2(tg.o.x - P.pos[0], tg.o.z - P.pos[2]); }
    else if (this._pose) { P.torchPose = false; P.torchAim = null; this._pose = false; }
    if (want && (this._noiseT = (this._noiseT || 0) - dt) <= 0) { this._noiseT = 1; g.noise && g.noise(P.pos, kind === 'saw' ? 70 : 45, kind === 'saw' ? 'motosserra' : 'broca'); } /* NPCs e bichos também escutam */
    if (!want || this.thr < 0.6) { this.tickT = Math.min(this.tickT, 0.15); return; }
    this.tickT -= dt; const hand = ITEMS[id]; const tg = g._curTool;
    // faíscas/serragem saindo da ponta
    const fx = P.pos[0] + Math.sin(P.yaw) * 0.9, fz = P.pos[2] + Math.cos(P.yaw) * 0.9; if (Math.random() < dt * 12) g.fx.burst([fx, P.pos[1] + 1.0, fz], 2, tg && tg.kind === 'rock' || kind === 'drill' ? [0.6, 0.58, 0.55] : [0.8, 0.65, 0.4], 2.5, 0.35, 0.03);
    if (this.tickT > 0) return; this.tickT = TICK[kind];
    if (kind === 'saw' && tg && tg.kind === 'tree') { g._chop(tg.o, hand, true); return; }
    if (kind === 'saw' && tg && tg.kind === 'log') { g._chopLog(tg.o, { ...hand, chop: 3 }); return; }
    if (kind === 'drill' && tg && tg.kind === 'rock') { g._mine(tg.o, hand, true); return; }
    // bicho/robô/NPC na frente
    let best = null, bd = 2.3; for (const c of g.creatures.list) { if (c.dead) continue; const d = Math.hypot(c.pos[0] - fx, c.pos[2] - fz); if (d < bd && Math.abs(c.pos[1] - P.pos[1]) < 2) { bd = d; best = c; } }
    if (best) { g.creatures.damage(best, hand.dmg * 0.6, P.yaw, 'melee'); g.fx.burst([best.pos[0], best.pos[1] + 0.8, best.pos[2]], 8, best.def.robot ? [3, 2.2, 1] : [0.55, 0.04, 0.04], 3, 0.4, 0.04); }
  }
  _bar() { let el = document.getElementById('ptBar'); if (!el) { el = document.createElement('div'); el.id = 'ptBar'; el.className = 'hidden'; el.style.cssText = 'position:fixed;left:50%;bottom:118px;transform:translateX(-50%);width:260px;background:rgba(10,12,16,.75);border:1px solid #556;border-radius:6px;padding:4px 8px;color:#e8e8e8;font:600 12px system-ui;z-index:25;pointer-events:none;text-align:center'; el.innerHTML = '<b></b><div style="height:5px;background:#333;border-radius:3px;margin-top:3px;overflow:hidden"><i style="display:block;height:100%;width:0;background:#e0a030"></i></div>'; document.body.appendChild(el); } return el; }
  // marcha lenta sempre que o motor está ligado; ao apertar: puxada + corte em rotação alta (crossfade com o acelerador)
  _sound(kind, want) { const A = this.g.audio; if (!A || !A.samples) return;
    if (kind === 'drill') { if (want && A.samples.minerar) { if (!this._dv) this._dv = A.voice('minerar', { loop: true, vol: 0.9 }); if (this._dv) { this._dv.mul = 0.35 + 0.65 * this.thr; if (this._dv.src) this._dv.src.playbackRate.value = 0.8 + 0.5 * this.thr; this._dv.update(); } } else if (this._dv) { this._dv.stop(0.25); this._dv = null; } this._stopSaw(); return; }
    if (this._dv) { this._dv.stop(0.2); this._dv = null; }
    if (!this.on || !A.samples.serra_lenta) { this._stopSaw(); return; }
    if (!this._idle) { this._idle = A.voice('serra_lenta', { loop: true, vol: 0.85 }); if (A.samples.serra_liga) { A.play('serra_liga', { vol: 0.8 }); this._startT = performance.now(); } } /* puxa a cordinha e o motor pega */
    if (want && !this._wasWant && A.samples.serra_acelera) A.play('serra_acelera', { vol: 0.8 });
    if (!want && this._wasWant && this.thr > 0.5 && A.samples.serra_solta) A.play('serra_solta', { vol: 0.7 }); /* soltou o gatilho: o motor desacelera */
    this._wasWant = want;
    if (this.thr > 0.05 && !this._cut) this._cut = A.voice('serra_corte', { loop: true, vol: 1.0 });
    if (this._idle) { this._idle.mul = Math.max(0, 1 - this.thr * 1.2) * Math.min(1, (performance.now() - (this._startT || 0)) / 1500); if (this._idle.src) this._idle.src.playbackRate.value = 1 + this.thr * 0.25; this._idle.update(); }
    if (this._cut) { this._cut.mul = Math.min(1, this.thr * 1.1); if (this._cut.src) this._cut.src.playbackRate.value = 0.85 + this.thr * 0.18; this._cut.update(); if (this.thr < 0.02) { this._cut.stop(0.2); this._cut = null; } } }
  // estado para os outros jogadores: [tipo, acelerador] (0 = desligada). Eles ouvem a motosserra/broca vindo da
  // posição de quem usa (som 3D com direção esquerda/direita e atrás), e dá para seguir o barulho até achar a pessoa
  netState() { const id = this.held(); if (!id || !this.on) return 0; return [ITEMS[id].power === 'saw' ? 1 : 2, +this.thr.toFixed(2)]; }
  peerSound(p) { const A = this.g.audio, s = p.st && p.st.pt; if (!A || !A.loopAt || !s || !p.st.p || p.st.d) return; const at = [p.st.p[0], p.st.p[1] + 1.1, p.st.p[2]], thr = s[1] || 0;
    if (s[0] === 1) { if (thr > 0.1) A.loopAt('ptc' + p.id, 'serra_corte', at, { max: 100, ref: 14, vol: 0.35 + 0.65 * thr, rate: 0.85 + 0.18 * thr }); else A.loopAt('ptl' + p.id, 'serra_lenta', at, { max: 100, ref: 14, vol: 0.9 }); }
    else if (thr > 0.1) A.loopAt('ptd' + p.id, 'minerar', at, { max: 110, vol: 0.4 + 0.6 * thr, rate: 0.8 + 0.5 * thr }); }
  _stopSaw() { if (this._idle) { this._idle.stop(0.3); this._idle = null; } if (this._cut) { this._cut.stop(0.3); this._cut = null; } this._wasWant = false; }
  _stopSound() { this._stopSaw(); if (this._dv) { this._dv.stop(0.2); this._dv = null; } }
}
