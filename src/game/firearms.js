import { iconSrc } from './farm_icons.js';
// Sistema de armas de fogo: mirar sobre o ombro (botão direito), disparo hitscan a partir da mira
// com dispersão, recuo de câmera, dano por região do corpo (cabeça/tronco/membros), queda de dano
// com a distância, recarga com animação e eventos sonoros, impactos por superfície, ruído que atrai inimigos.
import { FLAG_R, flagR, isMember } from './struct.js';
import { mat4, quat, clamp } from '../engine/math.js';
import { GRIPS } from './gunrig.js';
import { ITEMS, TI_DMG } from './items.js';
import { GUNS, SCOPES, SIL_LEN, SIL_NOISE } from './weapons.js';

const REGION = (name) => /head|skull|visor/i.test(name) ? 'head' : /neck/i.test(name) ? 'neck' : /hips|spine|chest|body|torso|abd|thorax|pelvis|root/i.test(name) ? 'torso' : 'limb';
const MULT = { head: 2.4, neck: 1.6, torso: 1.0, limb: 0.65 };

const moving0 = (P) => Math.hypot(P.vel[0], P.vel[2]) > 0.5;
export class Firearms {
  // fuzil de precisão na mão (e Barrett): tem ajuste de distância
  zeroable() { const id = this.g.equip.hand, G = id && GUNS[id]; return !!(G && (G.model === 'sniper' || id === 'barrett')); }
  // ângulo para cima que faz a bala cruzar a linha da mira na distância ajustada (gravidade do jogo + arrasto da bala)
  // alcance máximo do ajuste: sem mira 200 m, mira 4x 300 m, mira 8x 450 m, Barrett 400 m (a luneta dela é fixa)
  zeroMax() { const g = this.g, id = g.equip.hand; if (id === 'barrett') return 400; const sc = g.attOf ? g.attOf(id, 'scope') : null; return sc === 'scope8' ? 450 : sc === 'scope4' ? 300 : 200; }
  zeroAngle(gun) { if (this.zero > this.zeroMax()) this.zero = this.zeroMax(); const d = this.zero, v = gun.speed, k = (gun.drag || 0) * 10, gEff = 9.8 * (gun.grav ?? 3.2); const t = k > 0 && k * d / v < 0.95 ? -Math.log(1 - k * d / v) / k : d / v; return Math.atan2(0.5 * gEff * t * t, d); }
  _zeroHud(flash) { let el = document.getElementById('zeroHud'); if (!el) { el = document.createElement('div'); el.id = 'zeroHud'; el.className = 'zero-hud'; document.body.appendChild(el); }
    const on = this.g.state === 'playing' && this.zeroable() && this.aiming && !(this.g.gore && this.g.gore.kc); el.style.display = on ? 'block' : 'none'; if (!on) return; if (this.zero > this.zeroMax()) this.zero = this.zeroMax(); const t = `🎯 <b>${this.zero} m</b><small>F1 − · F2 + · até ${this.zeroMax()} m</small>`; if (el._t !== t) { el._t = t; el.innerHTML = t; } if (flash) { el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse'); } }
  constructor(game) {
    this.g = game; this.mags = {}; this.reloading = null; this.cool = 0; this.bloom = 0; this.aimT = 0; this.aiming = false;
    // ajuste de distância da luneta (fuzil de precisão / Barrett): 100 m padrão; mirando, F2 aumenta e F1 diminui (de 50 em 50 m)
    this.zero = 100; window.addEventListener('keydown', (e) => { if (e.code !== 'F1' && e.code !== 'F2') return; const g = this.g; if (g.state !== 'playing' || !this.zeroable() || !this.aiming) return; e.preventDefault(); e.stopPropagation();
      this.zero = clamp(this.zero + (e.code === 'F2' ? 50 : -50), 50, this.zeroMax()); if (this.zero >= this.zeroMax() && e.code === 'F2') g.ui.toast(`🎯 Máximo com ${this.g.equip.hand === 'barrett' ? 'a Barrett' : this.scope === 'scope8' ? 'a mira 8x' : this.scope === 'scope4' ? 'a mira 4x' : 'a arma sem mira'}: ${this.zeroMax()} m`, 'info'); g.audio.play('click', { vol: 0.6 }); this._zeroHud(true); }, true);
    this.flash = 0; this.hitMark = 0; this.hitKill = false; this.lastHitRegion = null; this.recoilV = 0; this.shots = 0;
    this.modes = {}; if (game.regSave) game.regSave('fireModes', { save: () => this.modes, load: (d) => { this.modes = d && typeof d === 'object' ? d : {}; } });
  }
  // fuzil de assalto: B alterna Rajada (segura e atira sem parar) ↔ Disparo Único (um tiro por clique)
  canToggle(id) { const G = GUNS[id]; return !!(G && G.auto && G.model === 'rifle'); }
  isAuto(id) { const G = GUNS[id]; return !!(G && G.auto) && this.modes[id] !== 'single'; }
  modeLabel(id) { return this.canToggle(id) ? (this.isAuto(id) ? 'RAJADA' : 'ÚNICO') : ''; }
  toggleMode() { const id = this.gunId; if (!this.canToggle(id)) return false; this.modes[id] = this.isAuto(id) ? 'single' : 'auto'; this.g.audio.play('click'); this.g.ui.toast(`Modo de disparo mudado para ${this.isAuto(id) ? 'Rajada' : 'Único'}`, 'info'); return true; }
  get gunId() { const h = this.g.equip.hand; return h && GUNS[h] ? h : null; }
  get gun() { const id = this.gunId; return id ? GUNS[id] : null; }
  mag(id = this.gunId) { if (!id) return 0; if (GUNS[id].direct) return this.g.inv.count(GUNS[id].ammo); if (this.mags[id] === undefined) this.mags[id] = 0; return this.mags[id]; }
  reserve(id = this.gunId) { return id ? this.g.inv.count(GUNS[id].ammo) : 0; }
  save() { const am = {}; for (const [k, G] of Object.entries(GUNS)) if (G.ammoTypes && G.ammo !== G.ammoTypes[0]) am[k] = G.ammo; return { ...this.mags, _gl: GUNS.gl ? GUNS.gl.ammo : undefined, _ammo: am }; }
  load(m) { this.mags = m && typeof m === 'object' ? { ...m } : {}; this.reloading = null; if (GUNS.gl) GUNS.gl.ammo = this.mags._gl && ITEMS[this.mags._gl] ? this.mags._gl : 'gren_he'; delete this.mags._gl; const am = this.mags._ammo || {}; delete this.mags._ammo; for (const [k, G] of Object.entries(GUNS)) if (G.ammoTypes && k !== 'gl') G.ammo = am[k] && G.ammoTypes.includes(am[k]) ? am[k] : G.ammoTypes[0]; }
  // T: troca o tipo de munição (lança-granadas); a granada carregada volta para a mochila
  _setAmmo(nx) { const g = this.g, gun = this.gun, id = this.gunId; if (!gun) return; if (this.mag(id) > 0) { g.inv.add(gun.ammo, this.mag(id)); this.mags[id] = 0; } gun.ammo = nx; this.reloading = null; g.audio.play('click'); g.ui.toast(`Munição: ${ITEMS[nx].name}`, 'info'); if (g.inv.count(nx) > 0) setTimeout(() => this.reload(), 120); }
  _ammoPicker(gun, act) { const g = this.g; let el = document.getElementById('ammoPick'); if (!el) { el = document.createElement('div'); el.id = 'ammoPick'; document.body.appendChild(el); }
    const L = gun.ammoTypes; if (el.style.display !== 'flex') { this._pickI = Math.max(0, L.indexOf(gun.ammo)); this._pickX = 0; el.style.display = 'flex'; el._sig = ''; }
    this._pickX += g.input.mouse.dx; if (Math.abs(this._pickX) > 70) { this._pickI = (this._pickI + Math.sign(this._pickX) + L.length) % L.length; this._pickX = 0; }
    for (let k = 0; k < L.length; k++) if (g.input.hit && g.input.hit('Digit' + (k + 1))) this._pickI = k;
    const sig = this._pickI + ':' + L.map((a) => g.inv.count(a)).join(','); if (el._sig === sig) return; el._sig = sig;
    el.innerHTML = '<div class="apT">Munição do lança-granadas — solte o R para escolher</div><div class="apL">' + L.map((a, k) => `<div class="apO${k === this._pickI ? ' on' : ''}${g.inv.count(a) ? '' : ' none'}" data-k="${k}"><img src="${iconSrc(ITEMS[a].img || a)}" alt=""><b>${k + 1}</b><span>${ITEMS[a].name}</span><i>${g.inv.count(a)}</i></div>`).join('') + '</div>';
    for (const o of el.querySelectorAll('.apO')) o.onpointerdown = (e) => { e.preventDefault(); this._pickI = +o.dataset.k; el._sig = ''; }; }
  cycleAmmo() { const g = this.g, gun = this.gun, id = this.gunId; if (!gun || !gun.ammoTypes) return; const L = gun.ammoTypes; let k = L.indexOf(gun.ammo);
    for (let n = 1; n <= L.length; n++) { const nx = L[(k + n) % L.length]; if (g.inv.count(nx) > 0 || n === L.length) { k = (k + n) % L.length; break; } }
    const nx = L[k]; if (nx === gun.ammo && this.mag(id) > 0) { g.ui.toast(`Só tem ${ITEMS[nx].name}`, 'info'); return; }
    if (this.mag(id) > 0) { g.inv.add(gun.ammo, this.mag(id)); this.mags[id] = 0; } gun.ammo = nx; this.reloading = null; g.audio.play('click'); g.ui.toast(`Munição: ${ITEMS[nx].name}`, 'info'); if (g.inv.count(nx) > 0) setTimeout(() => this.reload(), 0); }

  // Chamado a cada quadro. Retorna true quando a arma consumiu a entrada (sem ataque corpo a corpo/bloqueio).
  update(dt, act, blocked) {
    const g = this.g, P = g.player, gun = this.gun, id = this.gunId;
    if (P.stunT > 0) blocked = true; // paralisado pelo choque: não atira
    this.cool = Math.max(0, this.cool - dt); this.flash = Math.max(0, this.flash - dt); this.hitMark = Math.max(0, this.hitMark - dt);
    this.bloom = Math.max(0, this.bloom - dt * 2.2);
    const canUse = gun && !(g.thrower && g.thrower.ready) && !P.dead && !P.swimming && !P.climb && !P.ladder && !P.sleeping && !g.build.mode;
    this.aiming = !!(canUse && !blocked && act.block && !P.sprinting);
    this.aimT = clamp(this.aimT + (this.aiming ? dt / 0.16 : -dt / 0.2), 0, 1);
    // luneta encaixada: abre a mira enquanto o botão direito está segurado; a roda ajusta a ampliação
    const scId = gun && g.attOf ? g.attOf(id, 'scope') : null, sc = scId && SCOPES[scId]; this.scope = sc ? scId : null; this.scopes = this.scopes || {};
    if (sc) { let m = this.scopes[id] ?? sc.mag; if (this.aiming && this.aimT > 0.5 && g.input.mouse.wheel) m = clamp(m - Math.sign(g.input.mouse.wheel) * 0.5, sc.min, sc.max); this.scopes[id] = Math.min(sc.max, Math.max(sc.min, m)); this.magX = this.scopes[id]; }
    this.scoped = !!sc && this.aimT > 0.05; this._zeroHud(false);
    // mira viva: com a arma apontada a mira balança um pouco; SHIFT segura a respiração (mira firme) até o fôlego acabar
    { if (this.breath == null) this.breath = 1; const hold = this.aiming && act.sprint && !this.breathLock && this.breath > 0; this.holding = hold;
      if (hold) { this.breath -= dt / 5; if (this.breath <= 0) { this.breath = 0; this.breathLock = true; g.audio.play('breathOut', { vol: 0.6 }); } } else { this.breath = Math.min(1, this.breath + dt / (this.breathLock ? 4 : 3)); if (this.breathLock && this.breath >= 0.65) this.breathLock = false; }
      if (hold && !this._wasHold) g.audio.play('breathIn', { vol: 0.5 }); this._wasHold = hold;
      this._swT = (this._swT || 0) + dt; const t = this._swT; const kuru = g.kuruShake ? g.kuruShake() : 0;
      const amp = this.aiming ? (0.0055 * (P.prone ? 0.28 : P.crouch ? 0.55 : 1) * (hold ? 0.06 : this.breathLock ? 2.2 : 1) * (1 + (moving0(P) ? 0.8 : 0)) + kuru * 0.012) : kuru * 0.006;
      const sy = amp * (Math.sin(t * 1.1) + 0.45 * Math.sin(t * 2.7 + 1.3)), sp = amp * 0.8 * (Math.sin(t * 1.27 + 0.7) * 0.8 + 0.35 * Math.sin(t * 3.3)) + kuru * 0.01 * Math.sin(t * 6.1);
      const py = this._swY || 0, pp = this._swP || 0; g.cam.yaw += sy - py; g.cam.pitch += sp - pp; this._swY = sy; this._swP = sp;
      const bb = document.getElementById('breathBar'); if (bb) { const show = this.aiming && (hold || this.breath < 1); bb.style.display = show ? 'block' : 'none'; if (show) { bb.firstChild.style.width = (this.breath * 100).toFixed(0) + '%'; bb.classList.toggle('lock', !!this.breathLock); } } }
    P.aiming = this.aiming; g.cam.aimZoom = sc ? 1 / this.magX : gun && gun.hold === 'rifle' ? 0.7 : 0.78; g.cam.scopeT = sc ? this.aimT : 0;
    // postura da arma (camada sobre a locomoção)
    const C = P.clips;
    if (g.thrower && g.thrower.ready && C.throwHold && !P.dead) { P.aiming = !!g.thrower.charge; P.anim.setOverlay(C.throwHold, C.masks.upper, 0.12); } // G: item erguido para arremessar
    else if (canUse && C.rifleHold && !P.grapple && !P.hang) { const rifle = gun.hold === 'rifle'; P.anim.setOverlay(this.aiming ? (rifle ? C.rifleAim : C.pistolAim) : (rifle ? C.rifleHold : C.pistolHold), C.masks.upper, 0.14); }
    else if (P.torchPose && C.pistolAim && !P.dead) { P.anim.setOverlay(C.pistolAim, C.masks.upper, 0.15); } // maçarico: braço esticado segurando o bico no corte
    else if (g.equip.hand === 'geiger' && C.pistolHold && !P.dead && !P.swimming && !P.climb && !P.ladder && !P.sleeping && !g.build.mode) { const pt = !!(act.block && !blocked && !P.sprinting); P.aiming = pt; P.anim.setOverlay(pt ? C.pistolAim : C.pistolHold, C.masks.upper, 0.18); } // contador Geiger apontado como uma pistola
    else if (g.grenades && g.grenades.charge && C.throwHold && !P.dead) { P.aiming = true; P.anim.setOverlay(C.throwHold, C.masks.upper, 0.12); } // granada: braço erguido enquanto segura o botão
    else { if (P.aiming && !g.grenades?.charge) P.aiming = false; P.anim.setOverlay(null, null, 0.2); }
    // inclinação do tronco acompanhando a mira (para cima/baixo) e recuo visual
    this.recoilV = Math.max(0, this.recoilV - dt * 6);
    const I = P.assets.skel.index;
    const GR = canUse && !gun.direct && GRIPS[gun.model]; const rifleCls = GR && GR.cls === 'rifle';
    if (canUse && I.spine !== undefined) { const pk = g.cam.pitch * 0.3 * this.aimT; const tw = rifleCls ? -0.38 - 0.12 * this.aimT : 0; // postura de lado (ombro esquerdo à frente) com fuzis
      P.anim.extra.set(I.spine, quat.fromEuler(pk, tw * 0.4, 0)); P.anim.extra.set(I.chest, quat.fromEuler(pk - this.recoilV * 0.15, tw * 0.6, 0)); if (I.neck !== undefined) P.anim.extra.set(I.neck, quat.fromEuler(rifleCls ? 0.14 * this.aimT : 0, -tw * 0.85, rifleCls ? -0.16 * this.aimT : 0)); } // fuzil: cabeça encosta na coronha para mirar
    else if (P.torchPose && P.torchAim && I.chest !== undefined) { const T = P.torchAim, dh = T[1] - (P.pos[1] + 1.3), dd = Math.hypot(T[0] - P.pos[0], T[2] - P.pos[2]) || 1; const pk = -Math.atan2(dh, dd) * 0.75; P.anim.extra.set(I.spine, quat.fromEuler(pk * 0.4, 0, 0)); P.anim.extra.set(I.chest, quat.fromEuler(pk * 0.6, 0, 0)); } /* maçarico: o tronco e o braço sobem e descem seguindo o corte */
    else if (I.spine !== undefined) { P.anim.extra.delete(I.spine); P.anim.extra.delete(I.chest); if (I.neck !== undefined) P.anim.extra.delete(I.neck); }
    // empunhadura por IK (mãos presas no punho e no guarda-mão) + fase da recarga
    // arma encostada (parede, carro, árvore…): levanta o cano e não atira — X vermelho na mira
    { let hit = false; if (gun && !gun.grapple && !P.swimming && !P.dead && !(P.seat) && !g.vehicles.driving) { const d = this._rayDir(), L = gun.model === 'pistol' || gun.model === 'harpoon' ? 0.62 : gun.model === 'rpg' || gun.model === 'barrett' ? 1.15 : 0.95; const hy = Math.hypot(d[0], d[2]) || 1; const fx = d[0] / hy, fz = d[2] / hy;
        const y0 = P.pos[1] + (P.prone ? 0.35 : P.crouch ? 1.0 : 1.38); const o = [P.pos[0] + fx * 0.18, y0, P.pos[2] + fz * 0.18]; const e = [o[0] + d[0] * L, o[1] + d[1] * L, o[2] + d[2] * L]; hit = g.physics.rayFree(o, e, 0.04, P.inCave) < 0.999; }
      this.blockT = Math.max(0, Math.min(1, (this.blockT || 0) + (hit ? dt * 7 : -dt * 5))); this.blocked = this.blockT > 0.35; const ch = document.getElementById('crosshair'), rt = document.getElementById('reticle'); if (ch) ch.classList.toggle('gblock', this.blocked); if (rt) rt.classList.toggle('gblock', this.blocked); }
    if (P.rig) { const a = P.anim.action, C2 = P.clips; let reload = null;
      if (this.reloading && a && (a.clip === C2.reloadRifle || a.clip === C2.reloadPistol || a.clip === C2.loadShell)) reload = { ph: Math.min(1, a.time / a.clip.duration), kind: gun.perShell ? 'shell' : gun.perItem ? 'harpoon' : 'mag' };
      const busyOther = a && !reload && !a.ending; P.rig.set({ active: !!GR && !busyOther && !P.swimming && !P.climb && !P.grapple && !P.hang && !P.dead && !P.sleeping, model: gun && gun.model, aimT: this.aimT, pitch: g.cam.pitch, recoil: this.recoilV, sprint: P.sprinting && !this.aiming, reload, block: this.blockT || 0 }); }
    // arpão-gancho: testa se o ponto sob a mira está ao alcance (mira verde) ou não (vermelha)
    this.grappleOK = false; this.grappleDist = 0; this.grappleBan = null;
    if (canUse && gun.grapple) { const o = this._aimOrigin(), d = this._rayDir(); this._dryTrace = true; const h = this._worldTrace(o, d, gun.range); const hc = this.trace(o, d, gun.range); this._dryTrace = false; this.grappleOK = !!h; this.grappleDist = h ? h.t : 0;
      // não funciona dentro da área (Territoritek) de outro jogador, nem mirando em jogador, NPC ou bicho
      const T = g.territory, me = T && T.me(); const foreign = (x, z) => T && g.build.pieces.some((f) => f.type === 'flag' && f.data && f.data.owner && !isMember(f, me) && T.deployed(f) && Math.hypot(f.x - x, f.z - z) <= flagR(f));
      if (hc && (hc.c || hc.remote) && (!h || hc.t <= h.t + 0.3)) this.grappleBan = 'alvo'; else if (foreign(P.pos[0], P.pos[2]) || (h && foreign(h.p[0], h.p[2]))) this.grappleBan = 'area'; }
    // arpão: 3 disparos por carga, 3 s entre um e outro; vazio recarrega sozinho. Contador com X vermelho enquanto não pode disparar
    if (gun && gun.grapple) { if (canUse && this.mag(id) <= 0 && !this.reloading && !g.grapple.busy && this.reserve(id) > 0 && !blocked) this.reload();
      const el = document.getElementById('harpCd'); if (el) { const wait = canUse && (this.cool > 0.05 || this.reloading || this.grappleBan); el.style.display = wait ? 'flex' : 'none';
        if (wait) el.querySelector('span').textContent = this.grappleBan === 'area' ? 'área de outro jogador' : this.grappleBan === 'alvo' ? 'não pode em pessoas' : this.reloading ? 'recarregando…' : this.cool.toFixed(1) + ' s'; }
      document.getElementById('crosshair')?.classList.toggle('noGrab', !!(canUse && this.grappleBan)); }
    else { const el = document.getElementById('harpCd'); if (el && el.style.display !== 'none') el.style.display = 'none'; document.getElementById('crosshair')?.classList.remove('noGrab'); }
    if (!canUse) { if (this.reloading) this.reloading = null; return false; }
    if (blocked) return true;
    // lança-granadas: toque rápido em R recarrega; SEGURAR R abre a escolha de munição (mexa o mouse ou aperte 1-3 e solte o R)
    if (gun.ammoTypes) { if (act.reload) { this._rHold = true; this._rT = 0; this._pickX = 0; }
      if (this._rHold) { if (act.reloadHeld) { this._rT += dt; if (this._rT > 0.3) this._ammoPicker(gun, act); } else { const el = document.getElementById('ammoPick'); const shown = el && el.style.display === 'flex'; this._rHold = false;
          if (shown) { el.style.display = 'none'; const nx = gun.ammoTypes[this._pickI]; if (nx && nx !== gun.ammo) this._setAmmo(nx); } else this.reload(); } } }
    else if (act.reload) this.reload();
    if (act.ammoNext && !g.player.cover && performance.now() - (g.player._tUsedT || 0) > 80) this.cycleAmmo(); /* T perto de parede = se encostar; longe = troca a munição */
    const trig = this.isAuto(this.gunId) ? act.useHeld : act.use;
    if (trig && gun.grapple && g.grapple.busy) { if (act.use) g.grapple.release(); }
    else if (trig && !this.aiming && !gun.grapple) { if (act.use) { const t = g.env.elapsed || 0; if (!(this._aimTip > t)) { this._aimTip = t + 6; g.ui.toast('🎯 Segure o botão DIREITO (mirar) para poder atirar', 'info'); } } } // só atira mirando
    else if (trig && this.blocked) { if (act.use) g.audio.play('click', { vol: 0.3 }); } // cano encostado: não dispara
    else if (trig && !this.reloading && this.cool <= 0) {
      if (g.hasMag && !g.hasMag(id)) { if (act.use) { g.audio.play('dryfire'); g.ui.toast('Sem pente! Botão direito na arma (inventário) → Verificar para encaixar um', 'warn'); } this.cool = 0.4; }
      else if (this.mag(id) <= 0) { if (act.use) { g.audio.play('dryfire'); if (this.reserve(id) > 0) this.reload(); else g.ui.toast(`Sem munição (${ITEMS[gun.ammo].name})`, 'warn'); } this.cool = 0.25; }
      else this.fire();
    }
    if (!act.useHeld) this.shots = 0;
    return true;
  }

  reload() {
    const g = this.g, P = g.player, id = this.gunId, gun = this.gun; if (!gun || this.reloading) return;
    if (gun.direct) return; // o arco puxa a flecha direto da mochila
    if (gun.perItem && this.mag(id) >= gun.mag) { g.ui.toast(`O arpão já está com ${this.mag(id)} disparos`, 'info'); return; }
    if (g.hasMag && !g.hasMag(id)) { g.ui.toast('Sem pente encaixado nessa arma', 'warn'); return; }
    if (this.mag(id) >= gun.mag) return; if (this.reserve(id) <= 0) { const alt = gun.ammoTypes && this.mag(id) <= 0 && gun.ammoTypes.find((a) => a !== gun.ammo && g.inv.count(a) > 0); if (alt) { this._setAmmo(alt); return; } /* acabou a normal: passa para a de titânio (ou o contrário) */ g.ui.toast(`Sem ${ITEMS[gun.ammo].name} na mochila`, 'warn'); return; }
    if (P.anim.busy) P.anim.stopAction(0.05);
    const C = P.clips; const clip = gun.perShell ? C.loadShell : gun.hold === 'rifle' ? C.reloadRifle : C.reloadPistol;
    this.reloading = { id };
    const finish = () => {
      if (!this.reloading || this.reloading.id !== id || this.gunId !== id) { this.reloading = null; return; }
      if (gun.perItem) { const n = Math.min(gun.mag - this.mag(id), this.reserve(id)); if (n > 0) { g.inv.remove(gun.ammo, n); this.mags[id] = this.mag(id) + n; } this.reloading = null; return; }
      const need = gun.perShell ? 1 : gun.mag - this.mag(id); const got = Math.min(need, this.reserve(id));
      if (got > 0) { g.inv.remove(gun.ammo, got); this.mags[id] = this.mag(id) + got; }
      this.reloading = null;
      if (gun.perShell && this.mag(id) < gun.mag && this.reserve(id) > 0 && this.gunId === id) setTimeout(() => this.reload(), 0);
      else if (gun.perShell) { g.audio.play('pump'); P.rig && P.rig.pump(); }
    };
    const speed = clip.duration / gun.reload;
    P.anim.playAction(clip, { mask: C.masks.arms ? new Set([...C.masks.arms, I_(P, 'chest'), I_(P, 'spine'), I_(P, 'head'), I_(P, 'neck')]) : C.masks.upper, speed, fadeIn: 0.1, fadeOut: 0.18,
      onEvent: (n) => { if (n === 'magOut') { g.audio.play('magOut'); P.rig && P.rig.dropMag(); } if (n === 'magIn') { g.audio.play('magIn'); if (gun.perShell) finish(); } if (n === 'bolt') { g.audio.play('bolt'); if (!gun.perShell) finish(); } },
      onEnd: () => { if (this.reloading && this.reloading.id === id) finish(); } });
    P.fullBodyAction = false; P.faceCam = false;
  }

  _aimOrigin() { const P = this.g.player, e = this.g.cam.eye, d = this._rayDir(); const piv = [P.pos[0], P.pos[1] + 1.5, P.pos[2]]; const t0 = Math.max(0, (piv[0] - e[0]) * d[0] + (piv[1] - e[1]) * d[1] + (piv[2] - e[2]) * d[2]); return [e[0] + d[0] * t0, e[1] + d[1] * t0, e[2] + d[2] * t0]; }
  _rayDir() { const c = this.g.cam; const d = [c.target[0] - c.eye[0], c.target[1] - c.eye[1], c.target[2] - c.eye[2]]; const l = Math.hypot(...d); return d.map((x) => x / l); }
  silencer(id = this.gunId) { return id && this.g.attOf ? this.g.attOf(id, 'sil') : null; }
  muzzle() { const gun = this.gun, sl = this.silencer(); const m = gun ? gun.muzzle : [0, 0, 0.5]; return mat4.transformPoint(this.g.player.toolModel, sl ? [m[0], m[1], m[2] + (SIL_LEN[sl] || 0.15) * ((gun.look && gun.look.scale) || 1)] : m); }

  fire() {
    const g = this.g, P = g.player, id = this.gunId, gun = this.gun, cam = g.cam;
    if (g.admin && g.admin.on.ammo) { /* munição infinita (modo deus) */ } else if (gun.direct) g.inv.remove(gun.ammo, 1); else this.mags[id] = this.mag(id) - 1; this.cool = gun.rate; this.shots++;
    const moving = Math.hypot(P.vel[0], P.vel[2]);
    const spread = (this.aiming ? gun.spread : gun.hipSpread) * (1 + this.bloom * 2.2 + moving * 0.12 + (P.prone ? -0.6 : P.crouch ? -0.35 : 0) + (P.onGround ? 0 : 1.5));
    const dir0 = this._rayDir();
    // origem: ponto do raio da câmera mais próximo do ombro (evita acertar obstáculos atrás do jogador)
    const piv = [P.pos[0], P.pos[1] + 1.5, P.pos[2]]; const e = cam.eye;
    const t0 = Math.max(0, (piv[0] - e[0]) * dir0[0] + (piv[1] - e[1]) * dir0[1] + (piv[2] - e[2]) * dir0[2]);
    const origin = [e[0] + dir0[0] * t0, e[1] + dir0[1] * t0, e[2] + dir0[2] * t0];
    const mz = this.muzzle();
    if (g.net && g.net.active) g.net.onShot(origin, dir0, this.silencer(id) ? 'suppressed' : gun.sound, gun.vol > 1.5 && !this.silencer(id));
    if (gun.grapple && this.grappleBan) { if (!(g.admin && g.admin.on.ammo)) this.mags[id] = this.mag(id) + 1; g.audio.play('dryfire'); g.ui.toast('❌ O arpão não pode ser usado aqui' + (this.grappleBan === 'alvo' ? ' (não funciona em jogadores, NPCs ou animais)' : ' — área de outro jogador'), 'warn'); this.cool = 0.6; return; }
    if (gun.grapple) { g.grapple.fire(origin, dir0, mz, gun); g.audio.play(g.audio.samples && g.audio.samples.gancho_disparo ? 'gancho_disparo' : 'harpoon'); cam.pitch = clamp(cam.pitch - gun.recoil, -1.15, 1.2); this.recoilV = Math.min(1.5, this.recoilV + 0.3); return; }
    // balística: cada bala/flecha é um projétil físico. Sai da boca do cano rumo ao ponto sob a mira
    // e cai com a gravidade: de longe é preciso mirar acima do alvo (calibres mais rápidos caem menos)
    for (let k = 0; k < gun.pellets; k++) {
      // o projétil segue a linha da mira (sem paralaxe entre cano e câmera); só a gravidade o desvia
      let d = jitter(dir0, spread); if (this.zeroable()) { const th = this.zeroAngle(gun); const up = [-d[0] * d[1], 1 - d[1] * d[1], -d[2] * d[1]], ul = Math.hypot(...up) || 1; d = [d[0] + up[0] / ul * Math.tan(th), d[1] + up[1] / ul * Math.tan(th), d[2] + up[2] / ul * Math.tan(th)]; const dl = Math.hypot(...d); d = d.map((x) => x / dl); } /* luneta ajustada para a distância (F1/F2) */
      g.spawnShot(origin, d.map((x) => x * gun.speed), { dmg: gun.dmg * (String(gun.ammo).endsWith('_ti') ? TI_DMG : 1), ti: String(gun.ammo).endsWith('_ti'), arrow: !!gun.direct, drag: gun.drag || 0, falloff: gun.falloff, range: gun.range, tracer: !gun.direct && !gun.boom && k < 3, from: mz, boom: gun.boom || (gun.ammo === 'arrow_exp' || gun.ammo === 'arrow_shock' ? gun.ammo : undefined), btype: gun.ammo, grav: gun.grav ?? (gun.direct || gun.boom ? 1 : 3.2), gid: id, mine: true, aimDir: dir0 }); /* balas caem bem mais (dá para ver de longe: precisa levantar a mira) */
    }
    if (gun.boom) { this.flash = 0.08; g.gunLight = { pos: mz, t: 0.08 }; g.fx.burst(mz, 14, [0.6, 0.6, 0.6], 1.6, 1.0, 0.12, -0.6); g.fx.burst(mz, 8, [6, 3.5, 1.2], 2.5, 0.08, 0.08, 0);
      if (gun.boom === 'rocket') { const P0 = g.player.pos, f = [Math.sin(g.player.yaw), Math.cos(g.player.yaw)]; g.fx.burst([P0[0] - f[0] * 1.2, P0[1] + 1.4, P0[2] - f[1] * 1.2], 22, [0.7, 0.7, 0.7], 3, 1.2, 0.18, -0.5); }
      g.audio.play(gun.sound, { vol: 1 }); cam.pitch = clamp(cam.pitch - gun.recoil, -1.15, 1.2); cam.shake = Math.max(cam.shake, 0.3); this.recoilV = Math.min(1.5, this.recoilV + gun.recoil * 10); g.creatures.hearShot && g.creatures.hearShot(P.pos, 90); return; }
    if (gun.projectile) { g.audio.play(gun.sound); this.bloom = Math.min(1.5, this.bloom + 0.3); cam.pitch = clamp(cam.pitch - gun.recoil, -1.15, 1.2); this.recoilV = Math.min(1.5, this.recoilV + 0.15); return; }
    // efeitos: clarão na boca do cano, luz, fumaça, cápsula, som, recuo
    const sil = this.silencer(id); this.lastSilenced = !!sil;
    if (sil) { this.flash = 0.02; g.fx.burst(mz, 3, [0.45, 0.45, 0.45], 0.5, 0.5, 0.05, -0.5); g.audio.play('suppressed', { vol: 1, rate: (gun.pitch || 1) * (gun.model === 'pistol' ? 1.15 : 0.9) }); }
    else { this.flash = 0.06; g.gunLight = { pos: mz, t: 0.06 };
    g.fx.burst(mz, 5, [7, 4.5, 1.8], 1.5, 0.05, 0.07, 0); g.fx.burst(mz, 3, [0.5, 0.5, 0.5], 0.6, 0.6, 0.06, -0.6);
    g.audio.play(gun.sound, { vol: gun.vol || 1, rate: gun.pitch || 1 }); if (gun.echo) for (const [ms, v] of [[420, 0.45], [950, 0.25], [1600, 0.12]]) setTimeout(() => g.audio.play(gun.sound, { vol: (gun.vol || 1) * v, rate: 0.92 }), ms); /* eco do tiro (Barrett) */ } if (!gun.perShell) g.audio.play('shell', { vol: 0.6 });
    if (this.g.player.rig) this.g.player.rig.onShot(gun, gun.model);
    if (gun.perShell) setTimeout(() => this.g.audio.play('pump'), 380);
    if (gun.bolt) setTimeout(() => this.g.audio.play('bolt'), 450);
    const kick = gun.recoil * (this.aiming ? 0.8 : 1) * (P.prone ? 0.5 : P.crouch ? 0.75 : 1) * (1 + Math.min(this.shots, 8) * 0.06) * (['pistol', 'sniper', 'barrett'].includes(gun.model) ? 0.3 : 1); /* pistola e fuzil de precisão: a mira sobe só um pouco (fuzil de assalto igual) */
    cam.pitch = clamp(cam.pitch - kick, -1.15, 1.2); cam.yaw += (Math.random() - 0.5) * kick * 0.6;
    cam.shake = Math.max(cam.shake, gun.shake || (gun.pellets > 1 ? 0.35 : 0.12)); this.recoilV = Math.min(1.5, this.recoilV + gun.recoil * 12);
    this.bloom = Math.min(1.5, this.bloom + (this.isAuto(this.gunId) ? 0.18 : 0.35));
    // o barulho do tiro atrai androides num raio grande
    const nR = (gun.noiseR || (gun.pellets > 1 ? 70 : gun.bolt ? 140 : 85)) * (sil ? SIL_NOISE[sil] || 0.25 : 1); // silenciador: o barulho alcança bem menos
    if (g.noise) g.noise(P.pos, nR, 'tiro'); else g.creatures.hearShot(P.pos, nR);
  }

  // Raio contra criaturas (esferas por osso, região do corpo) e contra o mundo (terreno/colisores)
  trace(o, d, range) {
    const g = this.g; let best = null;
    const w = this._worldTrace(o, d, range); if (w) best = w;
    const maxT = best ? best.t : range; const tmp = mat4.create();
    for (const c of g.creatures.list) {
      if (c.dead) continue; const sc = c.def.scale; const cx = c.pos[0] - o[0], cy = c.pos[1] + sc * 0.9 - o[1], cz = c.pos[2] - o[2];
      const tc = cx * d[0] + cy * d[1] + cz * d[2]; if (tc < 0 || tc > maxT + 3) continue;
      const br = 1.8 * sc + (c.def.radius || 0.5); const dx = cx - d[0] * tc, dy = cy - d[1] * tc, dz = cz - d[2] * tc; if (dx * dx + dy * dy + dz * dz > br * br) continue;
      const bones = c.skel.bones; const rad = Math.max(0.09, (c.def.radius || 0.4) * 0.55) * Math.min(1.6, sc);
      for (let i = 0; i < bones.length; i++) {
        // zonas de acerto: cabeça centrada no crânio (acima do osso), pescoço estreito, tronco largo, membros finos
        if (c.lostSet && c.lostSet.has(i)) continue; /* parte arrancada */ const reg = REGION(bones[i].name); mat4.mul(tmp, c.model, c.anim.world[i]);
        const up = reg === 'head' ? rad * 0.5 : 0; const bx = tmp[12] + tmp[4] * up - o[0], by = tmp[13] + tmp[5] * up - o[1], bz = tmp[14] + tmp[6] * up - o[2];
        const r = reg === 'head' ? rad * 0.95 : reg === 'neck' ? rad * 0.5 : reg === 'limb' ? rad * 0.8 : rad * 1.15;
        const tb = bx * d[0] + by * d[1] + bz * d[2]; if (tb < 0) continue;
        const ex = bx - d[0] * tb, ey = by - d[1] * tb, ez = bz - d[2] * tb; const d2 = ex * ex + ey * ey + ez * ez; if (d2 > r * r) continue;
        const th = tb - Math.sqrt(r * r - d2); if (th < (best ? best.t : range)) best = { t: th, p: [o[0] + d[0] * th, o[1] + d[1] * th, o[2] + d[2] * th], c, region: reg, bone: bones[i].name };
      }
      if (c.kind === 'butterfly' && !c.grounded && best && best.c === c && best.region !== 'head') { const ex = best.p[0] - c.pos[0], ez = best.p[2] - c.pos[2]; if (Math.abs(ex * Math.cos(c.yaw) - ez * Math.sin(c.yaw)) > 0.22) best.region = 'wing'; }
      if (c.kind === 'butterfly' && !c.grounded && !(best && best.c === c)) { /* asas: placas finas dos lados do corpo */
        const ccx = c.pos[0] - o[0], ccy = c.pos[1] + 0.15 - o[1], ccz = c.pos[2] - o[2]; const t2 = ccx * d[0] + ccy * d[1] + ccz * d[2];
        if (t2 > 0 && t2 < (best ? best.t : range)) { const ex = d[0] * t2 - ccx, ey = d[1] * t2 - ccy, ez = d[2] * t2 - ccz; const lat = Math.abs(ex * Math.cos(c.yaw) - ez * Math.sin(c.yaw)), fw = Math.abs(ex * Math.sin(c.yaw) + ez * Math.cos(c.yaw));
          if (lat > 0.1 && lat < 0.95 && Math.abs(ey) < 0.45 && fw < 0.55) best = { t: t2, p: [o[0] + d[0] * t2, o[1] + d[1] * t2, o[2] + d[2] * t2], c, region: 'wing' }; } }
    }
    if (g.helis && g.helis.list.length) { const h = g.helis.trace(o, d, best ? best.t : range); if (h && (!best || h.t < best.t)) best = h; }
    return best;
  }
  _worldTrace(o, d, range) {
    const g = this.g, ph = g.physics, w = g.world, step = 0.2, inCave = g.player.inCave;
    for (let t = step; t <= range; t += step) {
      const x = o[0] + d[0] * t, y = o[1] + d[1] * t, z = o[2] + d[2] * t;
      if (y < w.height(x, z)) { let a = t - step, b = t; for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (o[1] + d[1] * m < w.height(o[0] + d[0] * m, o[2] + d[2] * m)) b = m; else a = m; } return { t: b, p: [o[0] + d[0] * b, o[1] + d[1] * b, o[2] + d[2] * b], surf: w.caveAt(x, z) ? 'stone' : g.surfaceAt([x, y, z]) }; }
      for (const c of ph.query(x, z, 0.3)) {
        if (c.ghost || (c.dyn && !c.vehicle) || c.creature || c.player || c.shotThru || c.camOnly) continue; if (y < c.y0 || y > c.y1) continue; if (!ph.insideXZ(c, x, z, 0)) continue; /* só bate onde tem material: vãos de móveis, beliches e aberturas deixam a bala passar */
        if (c.vehicle) { if (c.vehicle === g.vehicles.driving) continue; return { t, p: [x, y, z], col: c, veh: c.vehicle, surf: 'metal' }; }
        if (c.glass) { if (!this._dryTrace) g.breakGlass(c.glass, [x, y, z]); continue; } // vidro quebra e a bala segue
        return { t, p: [x, y, z], col: c, surf: c.tree ? 'wood' : c.rock ? 'stone' : c.piece ? (c.piece.type === 'wall' || c.piece.type === 'door' || c.piece.type === 'floor' || c.piece.type === 'chest' ? 'wood' : 'stone') : 'metal' };
      }
      if (inCave && ph.pointBlocked(x, y, z, 0, inCave)) return { t, p: [x, y, z], surf: 'stone' };
    }
    return null;
  }
  _impact(h) {
    const g = this.g, s = h.surf; const vol = clamp(1 - Math.hypot(h.p[0] - g.player.pos[0], h.p[2] - g.player.pos[2]) / 60, 0.15, 1);
    if (s === 'wood') { g.fx.burst(h.p, 8, [0.55, 0.4, 0.25], 2.5, 0.6, 0.03); g.audio.play('impactWood', { vol }); }
    else if (s === 'metal') { g.fx.burst(h.p, 8, [3, 2.2, 1], 5, 0.2, 0.02, 6); g.fx.burst(h.p, 3, [0.4, 0.4, 0.42], 1, 0.6, 0.05, -0.5); g.audio.play('impactMetal', { vol }); }
    else if (s === 'stone') { g.fx.burst(h.p, 8, [0.6, 0.58, 0.55], 3, 0.5, 0.035); g.fx.burst(h.p, 3, [2.5, 2, 1.2], 4, 0.12, 0.02, 6); g.audio.play('impactMetal', { vol: vol * 0.5 }); }
    else { g.fx.burst(h.p, 10, [0.42, 0.34, 0.24], 2.5, 0.7, 0.04); g.fx.burst(h.p, 4, [0.5, 0.45, 0.38], 0.8, 1.0, 0.09, -0.3); g.audio.play('impactDirt', { vol }); }
    // árvores e rochas recebem dano leve de tiro (não derruba, mas marca)
    if (h.col && h.col.fence && g.breakFence) g.breakFence(h.col.fence, h.p, 0.22); /* tiro quebra o pedaço da cerca */
    if (h.col && !h.veh && !(h.col.tree) && h.t !== undefined) { const L = g.bulletHoles || (g.bulletHoles = []); L.push([h.p[0], h.p[1], h.p[2], s === 'metal' ? 1 : 0, (g.env.elapsed || 0)]); if (L.length > 220) L.shift(); } // furo de bala fica marcado na parede/construção
  }
}

function I_(P, name) { return P.assets.skel.index[name]; }
function jitter(d, s) {
  if (s <= 0) return d; const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * s;
  // base ortonormal
  const up = Math.abs(d[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0];
  let u = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const ul = Math.hypot(...u); u = u.map((x) => x / ul);
  const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  const o = [d[0] + (u[0] * Math.cos(a) + v[0] * Math.sin(a)) * r, d[1] + (u[1] * Math.cos(a) + v[1] * Math.sin(a)) * r, d[2] + (u[2] * Math.cos(a) + v[2] * Math.sin(a)) * r];
  const l = Math.hypot(...o); return o.map((x) => x / l);
}
