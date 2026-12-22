// Controlador do personagem: física (gravidade, pulo, colisão, degraus, escalada, natação),
// estados de animação com crossfade e ações (coletar, cortar, minerar, atacar, defender).
import { Animator } from '../engine/skeleton.js';
import { mat4, quat, clamp, dampAngle, angleDiff } from '../engine/math.js';
import { WATER } from './world.js';
import { GunRig } from './gunrig.js';

const RAD = 0.34, H_STAND = 1.8, H_CROUCH = 1.2, H_PRONE = 0.55, STEP = 0.5, GRAV = 22;
export class Player {
  constructor(game, assets) {
    this.game = game; this.assets = assets; this.rig = null;
    this.anim = new Animator(assets.skel); this.clips = assets.clips; this.anim.play(this.clips.idle, 0);
    this.pos = [0, 0, 0]; this.vel = [0, 0, 0]; this.yaw = 0; this.onGround = true; this.crouch = false; this.swimming = false;
    this.airTime = 0; this.jumpTime = 0; this.climb = null; this.ladder = null; this.hang = null; this.leanX = 0; this.dead = false; this.sleeping = false; this.locked = 0; this.moveSlow = 1;
    this.stats = { hp: 100, hunger: 100, thirst: 100, energy: 100, stamina: 100 }; this.staminaLock = false; this.staminaDelay = 0;
    this.blocking = false; this.attackCd = 0; this.punchAlt = false; this.speed = 0; this.lastYaw = 0; this.turnTimer = 0; this.hurtFlash = 0;
    this.model = mat4.create(); this.toolModel = mat4.create(); this.dust = []; this.alpha = 1; this.inCave = null; this.lastGroundY = 0; this.footPhase = 0;
  }
  setAssets(a) { this.assets = a; this.clips = a.clips; this.anim = new Animator(a.skel); this.anim.play(a.clips.idle, 0); }
  get height() { return this.prone ? H_PRONE : this.crouch ? H_CROUCH : H_STAND; }
  _canRise(h) { const p = this.pos; for (const c of this.game.physics.query(p[0], p[2], 1)) { if (c.ghost || c.camOnly) continue; if (c.y0 > p[1] + H_PRONE && c.y0 < p[1] + h && this.game.physics.insideXZ(c, p[0], p[2], RAD)) return false; } return true; }
  setPosition(x, y, z) { this.pos = [x, y, z]; this.vel = [0, 0, 0]; this.ladder = null; this.lastGroundY = y; }

  update(dt, act, camYaw) { this._dt = dt; this._act = act; this._slideSnd();
    const g = this.game, ph = g.physics, w = g.world, st = this.stats;
    this.attackCd = Math.max(0, this.attackCd - dt); this.locked = Math.max(0, this.locked - dt); this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    if (this.seat) { if (this.fainted > 0) { this.fainted -= dt; if (this.fainted <= 0) { this.fainted = 0; this.slump = 0; this.game.onWake && this.game.onWake(); } } const c = this.clips[this.seat.clip]; if (c && this._seatClip !== c) { this._seatClip = c; this.anim.play(c, 0.25); } this.vel = [0, 0, 0]; this.onGround = true; if (!this.seat.inv) this.crouch = false; /* inventário aberto agachado: continua agachado (escondido) */ this.slide = null; this.anim.update(dt); this._matrices(); return; } else this._seatClip = null;
    if (this.dead) { this._physicsStep(dt, 0, 0, 0); this.anim.update(dt); this._matrices(); return; }
    if (this._flySafe > 0) { this._flySafe -= dt; this.airTime = Math.min(this.airTime || 0, 0.04); }
    if (this.fly) return this._flyStep(dt, act, camYaw);
    if (this.fainted > 0) { this.fainted -= dt; this.crouch = false; this.slide = null; this.ladder = null; this.sprinting = false; if (!this.seat) this._physicsStep(dt, 0, 0, 0); // desmaiado no banco do carro: fica sentado, tombado para a frente
      if (this.fainted <= 0) { this.fainted = 0; if (this.seat) this.slump = 0; else { this._roll = { t: 0 }; this.anim.play(this.clips.supine || this.clips.idle, 0.2); } this.game.onWake && this.game.onWake(); } this.anim.update(dt); this._matrices(); return; }
    if (this._roll) { const R = this._roll; R.t += dt; this.vel[0] = this.vel[2] = 0; this._physicsStep(dt, 0, 0, 0); if (R.t >= 1.1) { this._roll = null; this.prone = true; this.crouch = false; this.yaw += Math.PI; if (this.game.cam) this.game.cam.yaw += Math.PI; this.anim.play(this.clips.proneIdle || this.clips.idle, 0.05); } this.anim.update(dt); this._matrices(); return; } // acordou: vira de bruços (a câmera gira junto)
    if (this.sleeping) { this.anim.update(dt); this._matrices(); return; }

    // ----- escalada em andamento -----
    if (this.climb) {
      const c = this.climb; c.t += dt / c.dur; const t = Math.min(1, c.t);
      const up = clamp(t / 0.55, 0, 1), fw = clamp((t - 0.35) / 0.65, 0, 1);
      this.pos[1] = c.from[1] + (c.to[1] - c.from[1]) * (1 - (1 - up) * (1 - up)) + (c.arc ? Math.sin(Math.PI * t) * c.arc : 0);
      this.pos[0] = c.from[0] + (c.to[0] - c.from[0]) * fw; this.pos[2] = c.from[2] + (c.to[2] - c.from[2]) * fw;
      if (t >= 1) { this.climb = null; this.vel = [0, 0, 0]; this.onGround = true; }
      this.anim.update(dt); this._matrices(); return;
    }

    // ----- escada vertical -----
    if (this.ladder) return this._ladderStep(dt, act);
    // ----- pendurado na beirada (gancho): E sobe, Espaço solta -----
    if (this.hang) { this._hangStep(dt, act); this._lean(dt, 0); this.anim.update(dt); this._matrices(); return; }
    // pulou na direção de uma beirada (contêiner, muro, telhado baixo, caixa…): agarra e fica pendurado; W ou E sobe, Espaço solta
    this._noGrabT = Math.max(0, (this._noGrabT || 0) - dt);
    if (!this.onGround && !this.swimming && !this.grapple && !this.climb && !this.dead && !(this.fainted > 0) && this.airTime > 0.08 && act.mz > 0.3 && this.vel[1] < 3 && !(this._noGrabT > 0) && !this.game.vehicles?.driving && this._tryGrab()) { this.anim.update(dt); this._matrices(); return; }
    // ----- puxado pelo gancho (deitado, voando na direção da corda) -----
    if (this.grapple) { this._grappleStep(dt, act); this.anim.update(dt); this._matrices(); return; }
    // ----- entrada de movimento relativa à câmera -----
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw); const rx = -fz, rz = fx;
    let wx = fx * act.mz + rx * act.mx, wz = fz * act.mz + rz * act.mx; let wl = Math.hypot(wx, wz);
    if (wl > 1) { wx /= wl; wz /= wl; }
    // ----- T: encostar na parede (flanquear), em pé ou agachado; anda de lado pela parede e para na quina para espiar -----
    if (act.cover && !this.swimming && !this.dead && !this.anim.busy) { if (this.cover) { this._coverOff(); this._tUsedT = performance.now(); } else if (this._coverOn()) this._tUsedT = performance.now(); }
    if (this.cover) { const C = this.cover; const along = wx * C.t[0] + wz * C.t[1], away = wx * C.n[0] + wz * C.n[1];
      if (away > 0.7 || act.jump || this.swimming || (!this.onGround && this.airTime > 0.35) || ((this._cvT = (this._cvT || 0) - dt) <= 0 && (this._cvT = 0.3, !this._wallAt(C, 0)))) this._coverOff();
      else { let a = Math.abs(along) > 0.2 ? Math.sign(along) : 0; if (a) C.side = a; if (a && !this._wallAt(C, a * 0.5)) { a = 0; C.edge = Math.sign(along); const vt = this.vel[0] * C.t[0] + this.vel[2] * C.t[1]; this.vel[0] -= C.t[0] * vt; this.vel[2] -= C.t[1] * vt; } else if (a) C.edge = 0; wx = C.t[0] * a - C.n[0] * (a ? 0.12 : 0); wz = C.t[1] * a - C.n[1] * (a ? 0.12 : 0); wl = Math.hypot(wx, wz); if (wl > 1) { wx /= wl; wz /= wl; } } }
    const moving = wl > 0.05 && this.locked <= 0;

    // carrinho: correndo (Shift) e apertando C, escorrega no chão. No plano dura pouco; em descida continua enquanto a ladeira empurrar.
    const hsNow = Math.hypot(this.vel[0], this.vel[2]);
    // botão DESLIZAR (celular): escorrega estando em movimento rápido (correndo)
    if (act.slide && !(hsNow > 4.2) && !this.slide) { if (!this._slideTip || this._slideTip < Date.now()) { this._slideTip = Date.now() + 4000; g.ui.toast('Corra para deslizar (CORRER ou trava de corrida no joystick)', 'info'); } }
    if ((act.crouch || act.slide) && !this.slide && this.onGround && !this.swimming && !this.climb && (act.sprint || act.slide) && hsNow > (act.slide ? 4.2 : 5.2) && !this.anim.busy) {
      const d = [this.vel[0] / hsNow, this.vel[2] / hsNow]; this.slide = { dir: d, s: Math.max(hsNow, 7.2) + 1.8, t: 0, air: 0, lastSprint: !!act.sprint }; this.crouch = true; st.stamina = Math.max(0, st.stamina - 6); if (!(g.audio.samples && g.audio.samples.deslize)) g.audio.play('land', { vol: 0.5 });
    } else if (act.crouch && !this.swimming && !this.slide) { if (this.prone) { if (this._canRise(H_CROUCH)) { this.prone = false; this.crouch = true; } } else if (this.crouch) { if (this._canStand()) this.crouch = false; } else this.crouch = true; }
    if (act.prone && !this.swimming && !this.slide && this.onGround && !this.carryBox && !this.anim.busy) { if (this.prone) { if (this._canRise(H_STAND)) this.prone = false; else if (this._canRise(H_CROUCH)) { this.prone = false; this.crouch = true; } } else { this.prone = true; this.crouch = false; this.game.audio.play('land', { vol: 0.4 }); } }
    if (this.prone && (this.swimming || !this.onGround && this.airTime > 0.4)) this.prone = false;
    if (this.prone && act.jump && this._canRise(H_STAND)) { this.prone = false; act = { ...act, jump: false }; } // espaço deitado: levanta
    if (this.slide) return this._slideStep(dt, act);

    const wantSprint = act.sprint && moving && !this.carryBox && !this.prone && !this.staminaLock && !this.crouch && !this.blocking && !this.aiming && (this.anim.action ? false : true);
    let speed = (this.swimming ? (wantSprint ? 3.4 : 2.1) : this.crouch ? 1.7 : this.blocking ? 1.6 : (act.walk || act.analog < 0.55) ? 1.9 : wantSprint ? 6.9 : 4.3) * (this.weightMul || 1) * (this.webbed > 0 ? 0.35 : 1) * (this.stunT > 0 ? 0 : 1); /* choque: paralisado */
    const lowEnergy = st.energy < 15 ? 0.75 : 1; speed *= lowEnergy * this.moveSlow;
    if (this.carryBox && !this.swimming) speed = Math.min(speed, 1.55); // carregando baú: só anda, não corre
    if (this.prone && !this.swimming) speed = Math.min(speed, this.aiming ? 0.35 : 0.8); // rastejando
    if (this.anim.busy && !this.swimming) speed *= this.fullBodyAction ? 0 : 0.5;
    if (this.aiming && !this.swimming) speed = Math.min(speed, this.crouch ? 1.4 : 2.2);
    if (this.cover) speed = Math.min(speed, this.crouch ? 1.2 : 1.6);
    if (!moving) speed = 0;
    this.sprinting = wantSprint && speed > 5;

    // estamina
    let drain = 0; if (this.sprinting) drain = 14; if (this.swimming) drain = wantSprint ? 11 : (moving ? 2.5 : 1.5);
    { const PR = g.prog; if (drain > 0) { st.stamina -= drain * dt * (PR ? PR.mul('est') : 1); this.staminaDelay = 0.9; } else { this.staminaDelay -= dt; if (this.staminaDelay <= 0) st.stamina += (st.energy < 15 ? 9 : 20) * dt * (PR ? PR.staminaRegen() : 1); } } /* skill Estamina */
    const maxSt = st.energy < 25 ? 60 : 100; st.stamina = clamp(st.stamina, 0, maxSt);
    if (st.stamina <= 0) { this.staminaLock = true; if (this.swimming) this.game.damage(4 * dt, 'afogamento', true); }
    if (this.staminaLock && st.stamina > 25) this.staminaLock = false;

    // orientação do personagem
    const combatFace = (this.anim.busy && this.faceCam) || this.aiming || (this.fp && !this.seat && !this.swimming); /* primeira pessoa: o corpo vira junto com a câmera */
    if (combatFace) this.yaw = dampAngle(this.yaw, camYaw, this.aiming || this.fp ? 22 : 14, dt);
    else if (this.cover) { const C = this.cover, sd = C.side || 1; this.yaw = dampAngle(this.yaw, Math.atan2(C.t[0] * sd + C.n[0] * 0.25, C.t[1] * sd + C.n[1] * 0.25), 12, dt); } /* espreitando: ombro colado na parede, olhando ao longo dela para a quina */
    else if (moving && speed > 0) this.yaw = dampAngle(this.yaw, Math.atan2(wx, wz), this.swimming ? 5 : 11, dt);
    else if (this.blocking) this.yaw = dampAngle(this.yaw, this.blockFace ?? camYaw, 10, dt);

    // pulo / escalada
    if (act.jump && this.onGround && !this.swimming && !this.anim.busy && this.locked <= 0 && !this.carryBox && !(this.stunT > 0)) {
      if (this.crouch) { if (this._canStand()) this.crouch = false; }
      else if (!this._tryVault() && !this._tryClimb()) {
        if (st.stamina >= 8) { this.vel[1] = 7.4; this.onGround = false; this.jumpTime = 0.32; st.stamina -= 8; this.staminaDelay = 0.9; this.anim.play(this.clips.jump, 0.08, 1, true); g.audio.play('jump'); }
      }
      if (this.climb) { this.anim.update(dt); this._matrices(); return; }
    }
    this._physicsStep(dt, wx * speed, wz * speed, speed);
    this._animate(dt);
    this.anim.update(dt); this._matrices();
  }

  // agarra uma escada (E): W sobe, S desce, Shift = sobe rápido / escorrega descendo, Espaço solta
  _coverY() { return this.pos[1] + (this.crouch ? 0.55 : 1.05); }
  _wallAt(C, off) { const ph = this.game.physics, y = this._coverY(); const a = [this.pos[0] + C.t[0] * off + C.n[0] * 0.1, y, this.pos[2] + C.t[1] * off + C.n[1] * 0.1], b = [a[0] - C.n[0] * 1.0, y, a[2] - C.n[1] * 1.0]; return ph.rayFree(a, b, 0.02) < 0.999; }
  _coverOn() { const g = this.game, ph = g.physics, y = this._coverY(), p = this.pos, R = 1.25; let best = null;
    for (let i = 0; i < 32; i++) { const an = i / 32 * Math.PI * 2, d = [Math.sin(an), Math.cos(an)]; const f = ph.rayFree([p[0], y, p[2]], [p[0] + d[0] * R, y, p[2] + d[1] * R], 0.02); if (f < 0.999 && (!best || f < best.f)) best = { f, an, d }; }
    if (!best) { if (!(g.guns && g.guns.gun)) g.ui.toast('Chegue perto de uma parede (ou de um carro, muro, caixa…) e aperte T para se encostar', 'info'); return false; }
    const hit = (an) => { const d = [Math.sin(an), Math.cos(an)]; const f = ph.rayFree([p[0], y, p[2]], [p[0] + d[0] * R * 1.6, y, p[2] + d[1] * R * 1.6], 0.02); return f < 0.999 ? [p[0] + d[0] * R * 1.6 * f, p[2] + d[1] * R * 1.6 * f] : null; };
    let n = [-best.d[0], -best.d[1]]; const h1 = hit(best.an - 0.3), h2 = hit(best.an + 0.3); if (h1 && h2) { let tx = h2[0] - h1[0], tz = h2[1] - h1[1]; const L = Math.hypot(tx, tz); if (L > 0.05) { tx /= L; tz /= L; let nx = -tz, nz = tx; if (nx * n[0] + nz * n[1] < 0) { nx = -nx; nz = -nz; } n = [nx, nz]; } }
    const t = [-n[1], n[0]]; const dist = best.f * R; const move = Math.max(0, dist - 0.4); p[0] -= n[0] * move; p[2] -= n[1] * move; this.vel[0] = this.vel[2] = 0; this.sprinting = false;
    const cf = [Math.sin(g.cam ? g.cam.yaw : this.yaw), Math.cos(g.cam ? g.cam.yaw : this.yaw)]; this.cover = { n, t, edge: 0, side: (cf[0] * t[0] + cf[1] * t[1]) >= 0 ? 1 : -1 }; this._cvT = 0.3; if (!this._coverTip) { this._coverTip = true; g.ui.toast('🧱 Espreitando na parede (mais furtivo) — A/D anda colado e para na quina · C agacha · T ou se afastar sai', 'info'); } g.audio && g.audio.play('step', { vol: 0.4 }); return true; }
  _coverOff() { this.cover = null; }
  grabLadder(L) { const p = this.pos; this.ladder = L; this.crouch = false; this.slide = null; this.vel = [0, 0, 0]; this._ladT = 0.25; this._rung = p[1];
    p[1] = Math.max(L.y0, Math.min(p[1], L.y1 - 1.4)); this.yaw = Math.atan2(-L.nx, -L.nz); this.anim.play(this.clips.ladder, 0.15, 0); this.game.audio.play('ladder'); this.game.noise && this.game.noise(p, 10, 'escada'); }
  _ladderStep(dt, act) {
    const L = this.ladder, p = this.pos, g = this.game; this._ladT = Math.max(0, this._ladT - dt); this.onGround = false; this.sprinting = false;
    if (act.jump && this._ladT <= 0) { this.ladder = null; this.vel = [L.nx * 2.2, 0, L.nz * 2.2]; this.anim.play(this.clips.idle, 0.2); return this._animate(dt), this.anim.update(dt), this._matrices(); }
    const dir = act.mz || 0; let v = 0; this.ladderSlide = false;
    if (dir > 0.2) v = act.sprint ? 3.0 : 1.5; else if (dir < -0.2) { v = act.sprint ? -7.5 : -1.7; this.ladderSlide = !!act.sprint; }
    p[1] += v * dt; p[0] = L.x; p[2] = L.z; this.yaw = Math.atan2(-L.nx, -L.nz); this.lastGroundY = p[1]; // na escada a referência de chão acompanha (senão, ao descer, o chão "lembra" da altura de cima)
    if (p[1] <= L.y0) { p[1] = L.y0; if (dir < -0.2) { this.ladder = null; this.onGround = true; if (this.ladderSlide) g.audio.play('land', { vol: 0.6 }); this.anim.play(this.clips.idle, 0.2); } }
    if (this.ladder && p[1] >= L.y1 - 1.3) { if (dir > 0.2) { this.ladder = null; this.climb = { from: p.slice(), to: [L.ex, L.y1, L.ez], t: 0, dur: 0.75 }; this.anim.playAction(this.clips.climb, { fadeIn: 0.08, fadeOut: 0.15 }); this.fullBodyAction = true; g.audio.play('climb'); g.noise && g.noise(p, 12, 'escada'); this.anim.update(dt); this._matrices(); return; } p[1] = L.y1 - 1.3; }
    if (this.ladder) { this.anim.play(this.clips.ladder, 0.15, this.ladderSlide ? 0 : Math.abs(v) / 1.5 * 0.9);
      if (Math.abs(p[1] - this._rung) > (this.ladderSlide ? 1.2 : 0.62)) { this._rung = p[1]; g.audio.play(this.ladderSlide ? 'ladderSlide' : 'ladder', { vol: 0.6 }); g.noise && g.noise(p, this.ladderSlide ? 16 : 10, 'escada'); } }
    this.anim.update(dt); this._matrices();
  }
  // som de arrastar no chão (deslize): começa ao deslizar, abaixa junto com a velocidade e some quando para
  _slideSnd() { const A = this.game.audio; if (!A) return; const S = this.slide;
    if (S && !this._slideV && A.samples && A.samples.deslize) this._slideV = A.voice('deslize', { vol: 0.9 });
    if (this._slideV) { if (!S || this._slideV.done || this.dead) { this._slideV.stop(0.25); this._slideV = null; } else { this._slideV.mul = Math.max(0.25, Math.min(1, S.s / 9)) * (this.onGround ? 1 : 0.4); this._slideV.update(); } } }
  _slideStep(dt, act) {
    const g = this.game, w = g.world, p = this.pos, S = this.slide; S.t += dt;
    // inclinação do terreno ao longo da direção do escorregão
    const e = 1.2, gx = (w.height(p[0] + e, p[2]) - w.height(p[0] - e, p[2])) / (2 * e), gz = (w.height(p[0], p[2] + e) - w.height(p[0], p[2] - e)) / (2 * e);
    const along = -(S.dir[0] * gx + S.dir[1] * gz); const slope = along / Math.sqrt(1 + gx * gx + gz * gz); // >0 = descida
    S.s += (9.8 * slope * 1.3 - (S.drag || 4.6)) * dt; S.s = Math.min(S.s, S.cap || 19); if (S.cap && S.s < 19) S.cap = 0; // embalo do gancho: começa bem mais rápido e vai perdendo até o normal
    // em descida a direção puxa para o lado que desce
    const gl = Math.hypot(gx, gz); if (gl > 0.05) { const k = Math.min(1, gl * 1.6 * dt); S.dir[0] -= gx / gl * k; S.dir[1] -= gz / gl * k; const l = Math.hypot(S.dir[0], S.dir[1]); S.dir[0] /= l; S.dir[1] /= l; }
    this.yaw = dampAngle(this.yaw, Math.atan2(S.dir[0], S.dir[1]), 8, dt);
    const v = this.vel; v[0] = S.dir[0] * S.s; v[2] = S.dir[1] * S.s; const before = [p[0], p[2]];
    this._physicsStep(dt, v[0], v[2], S.s);
    const moved = Math.hypot(p[0] - before[0], p[2] - before[1]) / Math.max(dt, 1e-4); if (moved < S.s * 0.5 && S.t > 0.05) S.s = moved; // bateu em algo
    S.air = this.onGround ? 0 : S.air + dt;
    const sprintTap = !!act.sprint && !S.lastSprint && S.t > 0.1; S.lastSprint = !!act.sprint; const toRun = sprintTap && this._canStand();
    const end = S.s < 2.6 || S.air > 0.35 || this.swimming || (act.jump && S.t > 0.15) || S.t > (S.maxT || 12) || toRun;
    if (toRun) { this.slide = null; this.crouch = false; this.sprinting = true; const sp = Math.max(S.s, 6); this.vel[0] = S.dir[0] * sp; this.vel[2] = S.dir[1] * sp; this.anim.play(this.clips.run || this.clips.walk, 0.12); return; }
    if (end) { this.slide = null; if (this._canStand()) this.crouch = false; if (act.jump && this.onGround && this.crouch === false) { this.vel[1] = 6.5; this.onGround = false; this.jumpTime = 0.3; } }
    if (this.slide) { const sp = Math.min(1, S.s / 9); this._dustAcc = (this._dustAcc || 0) + dt * 14 * sp;
      while (this._dustAcc > 1) { this._dustAcc--; const n = 2 + Math.floor(Math.random() * 3); // tufos em rajadas, como na arte
        for (let q = 0; q < n; q++) { const side = (Math.random() - 0.5) * 0.6, back = 0.15 + Math.random() * 0.35; this.dust.push({ p: [p[0] - S.dir[0] * back + S.dir[1] * side, p[1] + 0.05 + Math.random() * 0.12, p[2] - S.dir[1] * back - S.dir[0] * side], v: [-S.dir[0] * S.s * 0.12 + (Math.random() - 0.5) * 1.2, 0.6 + Math.random() * 1.1, -S.dir[1] * S.s * 0.12 + (Math.random() - 0.5) * 1.2], t: 0, life: 0.28 + Math.random() * 0.32, s0: 0.2 + Math.random() * 0.22, g: 0.82 + Math.random() * 0.14, debris: false }); }
        for (let q = 0; q < 2; q++) this.dust.push({ p: [p[0] + (Math.random() - 0.5) * 0.3, p[1] + 0.05, p[2] + (Math.random() - 0.5) * 0.3], v: [-S.dir[0] * S.s * 0.25 + (Math.random() - 0.5) * 2, 1.5 + Math.random() * 2, -S.dir[1] * S.s * 0.25 + (Math.random() - 0.5) * 2], t: 0, life: 0.5 + Math.random() * 0.3, s0: 0.03, debris: true }); } }
    this._animate(dt); this.anim.update(dt); this._matrices();
  }
  // poeira do carrinho: nuvens que crescem, sobem um pouco e somem; pedrinhas saltando
  drawDust(r, dt) {
    const D = this.dust; for (let i = D.length - 1; i >= 0; i--) { const d = D[i]; d.t += dt; if (d.t > d.life) { D.splice(i, 1); continue; } const k = d.t / d.life;
      d.v[1] -= (d.debris ? 6 : 0.6) * dt; const drag = d.debris ? 0.4 : 2.2; for (let c = 0; c < 3; c++) { d.v[c] *= Math.exp(-drag * dt); d.p[c] += d.v[c] * dt; } if (d.debris && d.p[1] < this.game.world.height(d.p[0], d.p[2])) d.v[1] = Math.abs(d.v[1]) * 0.3;
      if (d.debris) r.particle(d.p[0], d.p[1], d.p[2], 0.035, 0.32, 0.28, 0.24, 1 - k);
      else { const sz = d.s0 + Math.sqrt(k) * 0.6, a = 0.85 * (1 - k * k) * Math.min(1, d.t * 12); r.particle(d.p[0], d.p[1] + k * 0.25, d.p[2], sz, 0.9 * d.g, 0.8 * d.g, 0.7 * d.g, a); } }
  }
  _canStand() { const p = this.pos; for (const c of this.game.physics.query(p[0], p[2], 1)) { if (c.ghost || c.camOnly) continue; if (c.y0 > p[1] + H_CROUCH && c.y0 < p[1] + H_STAND && this.game.physics.insideXZ(c, p[0], p[2], RAD)) return false; } return true; }

  // janela perto e de frente: Espaço pula por ela (passa por cima do peitoril; vidro inteiro quebra)
  windowNear() { const g = this.game, p = this.pos; const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw); let best = null;
    for (const b of g.stream.buckets.values()) if (b.wins) for (const W of b.wins) { if (Math.abs(W.x - p[0]) > 3 || Math.abs(W.z - p[2]) > 3) continue;
      const nl = Math.hypot(W.nx, W.nz) || 1, nx = W.nx / nl, nz = W.nz / nl; const dx = p[0] - W.x, dz = p[2] - W.z; const dn = dx * nx + dz * nz, dt = -dx * nz + dz * nx;
      if (Math.abs(dn) > 1.25 || Math.abs(dn) < 0.12 || Math.abs(dt) > W.w / 2 - 0.12) continue; const side = Math.sign(dn); if (-(fx * nx + fz * nz) * side < 0.45) continue; // de frente para a janela
      const sill = W.y0 - p[1]; if (sill < 0.25 || sill > 1.45 || W.y1 - W.y0 < 0.9 || W.y1 - p[1] < 1.2) continue;
      const d = Math.abs(dn) + Math.abs(dt) * 0.5; if (!best || d < best.d) best = { W, nx, nz, side, d, dt }; }
    return best; }
  _tryVault() { const g = this.game, ph = g.physics, b = this.windowNear(); if (!b) return false; const W = b.W, p = this.pos;
    const tx = W.x - b.nx * b.side * 0.75 + (-b.nz) * 0 , tz = W.z - b.nz * b.side * 0.75; const [gy] = ph.ground(tx, tz, RAD, W.y0 + 0.3, 1.5); const ty = Math.max(gy, W.y0 - 1.6);
    const t = [tx, ty + 0.02, tz]; ph.resolve(t, RAD, H_STAND, 0.05); if (Math.hypot(t[0] - tx, t[2] - tz) > 0.2) return false; if (gy > W.y0 - 0.25 && gy > g.world.height(tx, tz) + 0.3) return false; for (const k of [0.3, 0.55]) if (ph.pointBlocked(W.x - b.nx * b.side * k, W.y0 + 0.45, W.z - b.nz * b.side * k, 0.12, null, { seeGlass: true })) return false; // janela tapada (armário/móvel na frente): não dá para pular por ela
    // vidro inteiro no caminho: quebra ao atravessar
    for (const bk of g.stream.buckets.values()) if (bk.glass) for (const gp of bk.glass) if (!gp.broken && Math.hypot(gp.x - W.x, gp.z - W.z) < 0.3 && Math.abs(gp.y - (W.y0 + W.y1) / 2) < 0.6) { g.breakGlass(gp); }
    this.yaw = Math.atan2(-b.nx * b.side, -b.nz * b.side); this.climb = { from: p.slice(), to: [t[0], ty, t[2]], t: 0, dur: 0.7, arc: Math.max(0.25, W.y0 + 0.35 - Math.max(p[1], ty)) * 0.9 };
    this.anim.playAction(this.clips.climb, { fadeIn: 0.06, fadeOut: 0.15, speed: 1.3 }); this.fullBodyAction = true; g.audio.play('climb'); g.noise && g.noise(p, 8, 'janela'); return true; }
  _tryClimb() {
    const g = this.game, ph = g.physics; const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw); const p = this.pos;
    for (const d of [0.55, 0.85]) {
      const x = p[0] + fx * d, z = p[2] + fz * d; let top = null;
      for (const c of ph.query(x, z, 0.6)) { if (c.ghost || c.noClimb || c.camOnly) continue; if (!ph.insideXZ(c, x, z, 0.05)) continue; const rel = c.y1 - p[1]; if (rel > 0.45 && rel < 1.65) top = Math.max(top ?? -1e9, c.y1); }
      const th = g.world.height(x, z); const trel = th - p[1]; if (trel > 0.45 && trel < 1.4) top = Math.max(top ?? -1e9, th);
      if (top === null) continue;
      const tx = p[0] + fx * (d + 0.45), tz = p[2] + fz * (d + 0.45);
      const tgt = [tx, top, tz]; const test = tgt.slice(); ph.resolve(test, RAD, H_STAND, 0.05);
      if (Math.hypot(test[0] - tx, test[2] - tz) > 0.05) continue; // sem espaço no topo
      const [gy] = ph.ground(tx, tz, RAD, top + 0.1, 0.2); if (Math.abs(gy - top) > 0.35) continue;
      this.climb = { from: p.slice(), to: [tx, gy, tz], t: 0, dur: 0.75 };
      this.anim.playAction(this.clips.climb, { fadeIn: 0.08, fadeOut: 0.15 }); this.fullBodyAction = true; g.audio.play('climb');
      return true;
    }
    return false;
  }

  // procura onde se agarrar no ponto do gancho: topo de construção/casa/muro perto acima, ou paredão de montanha
  findLedge(hp, dir, col) {
    const g = this.game, ph = g.physics, w = g.world; const hl = Math.hypot(dir[0], dir[2]) || 1; let fx = dir[0] / hl, fz = dir[2] / hl; if (hl < 0.25) return null; // mirando reto para cima/baixo: não agarra
    const free = (x, y, z) => { const t = [x, y, z]; ph.resolve(t, RAD, H_STAND, 0.05); return Math.hypot(t[0] - x, t[2] - z) < 0.06; };
    let top = null;
    if (col && !col.tree && col.y1 - hp[1] < 2.3 && col.y1 - hp[1] > -0.25) top = col.y1; // beirada de casa, prédio, muro, construção
    if (top === null && !col) { // terreno: paredão íngreme (montanha / barranco)
      const n = w.normal(hp[0], hp[2]); if (n[1] > 0.8) return null;
      let best = -1e9; for (let k = 0.3; k <= 1.6; k += 0.2) best = Math.max(best, w.height(hp[0] + fx * k, hp[2] + fz * k)); top = best - hp[1] < 2.4 ? best : null;
      if (top === null) { const nh = Math.hypot(n[0], n[2]) || 1; fx = -n[0] / nh; fz = -n[2] / nh; return { face: true, top: hp[1], fx, fz, hangAt: [hp[0] - fx * 0.38, hp[1] - 1.95, hp[2] - fz * 0.38], hook: hp.slice() }; }
    }
    if (top === null) return null;
    // ponto em cima da beirada, um pouco para dentro, e precisa caber em pé
    let stand = null; for (const k of [0.5, 0.8, 1.1]) { const x = hp[0] + fx * k, z = hp[2] + fz * k; const [gy] = ph.ground(x, z, RAD, top + 0.15, 0.3); const ty = Math.max(gy, col ? -1e9 : w.height(x, z)); if (Math.abs(ty - top) < 0.4 && free(x, ty + 0.02, z)) { stand = [x, ty, z]; break; } }
    const auto = !!stand && hp[1] > top - 0.35; // sem lugar para ficar em pé em cima (telhado, beiral): só se pendura // o gancho cravou em cima da beirada: já sobe de uma vez
    return { top, fx, fz, stand, auto, hangAt: [hp[0] - fx * 0.38, top - 1.95, hp[2] - fz * 0.38], hook: hp.slice() };
  }
  _tryGrab() { const g = this.game, ph = g.physics, p = this.pos; const cy = g.cam ? g.cam.yaw : this.yaw; const fx = Math.sin(cy), fz = Math.cos(cy);
    for (const k of [0.45, 0.65]) { const x = p[0] + fx * k, z = p[2] + fz * k; const [top, col] = ph.ground(x, z, 0.08, p[1] + 2.35, 0); if (!col || col.noClimb || col.tree || col.ghost || col.water) continue;
      const rise = top - p[1]; if (rise < 1.15 || rise > 2.35) continue; const [here] = ph.ground(p[0], p[2], 0.2, p[1] + 0.3, 0.3); if (top - here < 1.0) continue;
      const L = this.findLedge([x, top, z], [fx, 0, fz], col); if (!L || L.face) continue; L.auto = false; this.startHang(L); this.hang.grab = true; return true; } return false; }
  startHang(L) { this.anim.setOverlay(null, null, 0.1); this.hang = { ...L, t: 0 }; this.yaw = Math.atan2(L.fx, L.fz); this.vel = [0, 0, 0]; this.onGround = false; this.crouch = false; this.slide = null; this.anim.play(this.clips.ladder, 0.15, 0); this.game.audio.play('climb', { vol: 0.6 });
    if (!(this._hangTip > 1)) { this._hangTip = (this._hangTip || 0) + 1; this.game.ui.toast(L.face ? 'Agarrado no paredão — Espaço escala, S solta' : 'Pendurado na beirada — Espaço sobe, S solta', 'info'); } }
  _ledgeClimb(L) { this.hang = null; const p = this.pos; this.yaw = Math.atan2(L.fx, L.fz); this.climb = { from: p.slice(), to: L.stand.slice(), t: 0, dur: Math.max(0.75, Math.min(1.2, (L.stand[1] - p[1]) * 0.45)) };
    this.anim.playAction(this.clips.climb, { fadeIn: 0.08, fadeOut: 0.15 }); this.fullBodyAction = true; this.game.audio.play('climb'); return true; }
  _hangStep(dt, act) {
    const H = this.hang, g = this.game, p = this.pos; H.t += dt; this.onGround = false; this.sprinting = false; this.airTime = 0; this.lastGroundY = p[1]; this.vel = [0, 0, 0];
    p[0] = H.hangAt[0]; p[1] = H.hangAt[1]; p[2] = H.hangAt[2]; this.yaw = Math.atan2(H.fx, H.fz);
    if (act.mz < -0.5 && H.t > 0.2) { /* S solta */ this.hang = null; this._noGrabT = 0.7; this.vel = [-H.fx * 1.5, 0, -H.fz * 1.5]; this.anim.play(this.clips.fall || this.clips.idle, 0.2); return; }
    if (H.grab && !(act.mz > 0.3)) H.released = true; // agarrou pulando com W: solta o W e aperta de novo para subir
    if ((act.interact || (act.jump && H.t > 0.3) || (act.mz > 0.5 && H.t > 0.4 && (!H.grab || H.released))) && H.t > 0.2) {
      if (H.face) { // paredão: escala um pedaço por vez seguindo o terreno
        const w = g.world, x = H.hook[0] + H.fx * 0.6, z = H.hook[2] + H.fz * 0.6, th = w.height(x, z);
        if (th - H.hook[1] < 1.9 && th >= H.hook[1] - 0.3) { const tgt = [x + H.fx * 0.4, w.height(x + H.fx * 0.4, z + H.fz * 0.4), z + H.fz * 0.4]; return this._ledgeClimb({ ...H, stand: tgt }); }
        const n = w.normal(H.hook[0], H.hook[2]); const ny = H.hook[1] + 1.4, nx = H.hook[0] + H.fx * 0.25, nz = H.hook[2] + H.fz * 0.25; // sobe 1,4 m pela parede
        const L = this.findLedge([nx, Math.min(ny, w.height(nx, nz)), nz], [H.fx, 0, H.fz], null);
        if (L) { if (L.face) { this.hang = { ...L, t: 0.15 }; g.audio.play('climb', { vol: 0.5 }); this.anim.play(this.clips.ladder, 0.1, 1); } else this._ledgeClimb(L); } else { this.hang = null; this.vel = [0, 0, 0]; }
        void n; return; }
      if (!H.stand) { if (!H._warn) { H._warn = true; g.ui.toast('Não tem como subir aqui — S solta', 'info'); } return; }
      return this._ledgeClimb(H);
    }
    this.anim.play(this.clips.ladder, 0.2, 0);
  }
  startGrapple() { this.anim.setOverlay(null, null, 0.08); this.crouch = false; this.slide = null; this.onGround = false; this.anim.play(this.clips.grappleFly || this.clips.fall || this.clips.jump, 0.12); this.grapple.moved = []; }
  endGrapple() { const v = this.vel; v[1] = Math.max(-3, Math.min(5, v[1] + 2.5)); v[0] *= 0.35; v[2] *= 0.35; this.airTime = 0; this.lastGroundY = this.pos[1]; }
  _grappleStep(dt, act) {
    const g = this.game, ph = g.physics, p = this.pos, v = this.vel, G = this.grapple; G.t += dt;
    const Lg = G.ledge; const tgt = Lg ? Lg.hangAt : [G.p[0], G.p[1] - 1.0, G.p[2]]; const d = [tgt[0] - p[0], tgt[1] - p[1], tgt[2] - p[2]]; const L = Math.hypot(...d);
    const done = (why) => { this.grapple = null; g.grapple.hook = null; this.endGrapple(); if (why) g.ui.toast(why, 'info'); };
    // perto do chão: SHIFT + C (ou DESLIZAR no celular) solta a corda e escorrega aproveitando o embalo do gancho (mais rápido que o escorregão normal)
    if ((act.crouch || act.slide) && (act.sprint || act.slide) && G.t > 0.15 && !this.swimming) { const hv = Math.hypot(v[0], v[2]); const [gy] = ph.ground(p[0], p[2], RAD, p[1] + 0.3, 0.6); const hgt = p[1] - Math.max(gy, g.world.height(p[0], p[2]));
      if (hgt < 1.7 && hv > 3) { this.grapple = null; g.grapple.hook = null; p[1] = p[1] - hgt; v[1] = 0; this.onGround = true; this.airTime = 0; this.lastGroundY = p[1]; this.leanX = Math.min(this.leanX || 0, 0.5);
        this.slide = { dir: [v[0] / hv, v[2] / hv], s: Math.min(30, Math.max(14, hv * 1.35)), cap: 30, drag: 3.2, maxT: 3, t: 0, air: 0, lastSprint: true, boost: true }; this.crouch = true; this.stats.stamina = Math.max(0, this.stats.stamina - 8);
        g.audio.play('land', { vol: 0.7 }); g.cam.shake = Math.max(g.cam.shake || 0, 0.25); return; } }
    // deitado: o corpo acompanha a corda (cabeça na frente), voando como se estivesse sendo arrastado
    { const hz = Math.hypot(d[0], d[2]); const el = Math.atan2(d[1], hz); this._lean(dt, clamp(Math.PI / 2 - el, 0.35, 1.45)); }
    if (Lg && L < 0.55) { this.grapple = null; g.grapple.hook = null; v[0] = v[1] = v[2] = 0; p[0] = tgt[0]; p[1] = tgt[1]; p[2] = tgt[2]; return Lg.auto ? this._ledgeClimb(Lg) : this.startHang(Lg); }
    // ESPAÇO durante a puxada: solta o gancho e sai lançado com o embalo da tração (um pouco mais forte e para cima)
    if (act.jump && G.t > 0.1) { const hv = Math.hypot(v[0], v[2]), f = 1.2; v[0] *= f; v[2] *= f; v[1] = Math.max(v[1], 0) + 3.5 + hv * 0.06; this.onGround = false; this.airTime = 0.3; this._flingT = 1.6; g.audio.play('jump', { vol: 0.8 }); g.cam.shake = Math.max(g.cam.shake || 0, 0.15); const keep = v.slice(); done(); v[0] = keep[0]; v[1] = keep[1]; v[2] = keep[2]; this.onGround = false; return; } // (endGrapple freia: aqui o embalo fica)
    if ((!Lg && L < 1.3) || G.t > 5) { if (!Lg && L < 1.3) { v[1] = 4.5; } return done(); }
    const sp = Math.min(21, 8 + G.t * 30); const k = sp / L; v[0] = d[0] * k; v[1] = d[1] * k; v[2] = d[2] * k;
    this.yaw = Math.atan2(d[0], d[2]);
    const before = p.slice(); p[0] += v[0] * dt; p[2] += v[2] * dt; ph.resolve(p, 0.36, this.height, 0.3); p[1] += v[1] * dt;
    const [gy] = ph.ground(p[0], p[2], 0.36, p[1] + 0.3, 0.3); if (p[1] < gy) p[1] = gy;
    // teto
    for (const c of ph.query(p[0], p[2], 1)) if (!c.ghost && !c.camOnly && c.y0 > before[1] + 0.5 && c.y0 < p[1] + this.height && ph.insideXZ(c, p[0], p[2], 0.3)) { p[1] = Math.min(p[1], c.y0 - this.height); }
    const LIM = 5050; p[0] = Math.max(-LIM, Math.min(LIM, p[0])); p[2] = Math.max(-LIM, Math.min(LIM, p[2]));
    // travou num obstáculo: solta
    G.moved.push(Math.hypot(p[0] - before[0], p[1] - before[1], p[2] - before[2]) / Math.max(1e-4, sp * dt)); if (G.moved.length > 12) G.moved.shift();
    if (G.t > 0.4 && G.moved.length >= 12 && G.moved.reduce((a, b) => a + b, 0) / G.moved.length < 0.25) return done('Algo bloqueou o caminho da corda');
    this.onGround = false; this.airTime = 0; this.lastGroundY = p[1]; this.inCave = g.world.caveAt(p[0], p[2]) || (g.world.bunkerAt && g.world.bunkerAt(p[0], p[1] + 0.5, p[2]));
  }
  _physicsStep(dt, vx, vz, speed) {
    const g = this.game, ph = g.physics, w = g.world, p = this.pos, v = this.vel;
    if (this._flingT > 0) { this._flingT = this.onGround || this.swimming ? 0 : this._flingT - dt; } // lançado pelo gancho: o embalo dura no ar
    const accel = this.onGround || this.swimming ? (speed > 0 ? 14 : 18) : this._flingT > 0 ? 0.35 : 3.5;
    v[0] += (vx - v[0]) * Math.min(1, accel * dt); v[2] += (vz - v[2]) * Math.min(1, accel * dt);
    const th = w.height(p[0], p[2]); const depth = WATER - th;
    // natação
    if (!this.swimming && depth > 1.35 && p[1] < WATER - 0.9) { this.swimming = true; this.crouch = false; g.audio.play('splash'); }
    if (this.swimming && depth < 1.15) this.swimming = false;
    if (this.swimming) {
      // mergulho: segurando C desce; ESPAÇO sobe; solto, boia de volta devagar. Debaixo d'água o fôlego vai acabando.
      const A = this._act || {}; const surf = WATER - 1.25; const floor = th + 0.4;
      if (A.diveHeld && !A.upHeld) { this.diving = true; v[1] += (-2.4 - v[1]) * Math.min(1, 4 * dt); if (p[1] < floor) { p[1] = floor; v[1] = Math.max(0, v[1]); } }
      else if (A.upHeld && p[1] < surf - 0.05) { v[1] += (3.2 - v[1]) * Math.min(1, 5 * dt); }
      else if (p[1] < surf - 0.3) { v[1] += (0.9 - v[1]) * Math.min(1, 3 * dt); }
      else { this.diving = false; v[1] += ((surf - p[1]) * 5 - v[1]) * Math.min(1, 6 * dt); }
      if (p[1] > surf) { p[1] = Math.min(p[1], surf + 0.05); if (v[1] > 0) v[1] = 0; }
    } else if (!this.onGround) v[1] -= GRAV * dt;
    // fôlego: só quando a cabeça está debaixo d'água
    { const under = this.swimming && p[1] + 1.55 < WATER; this.underwater = under; if (this.air == null) this.air = 1;
      if (under) { this.air = Math.max(0, this.air - dt / 35); if (this.air <= 0) g.damage(6 * dt, 'afogamento', true); } else this.air = Math.min(1, this.air + dt / 4);
      const ab = document.getElementById('airBar'); if (ab) { const show = this.air < 0.999; ab.style.display = show ? 'flex' : 'none'; if (show) { ab.lastChild.firstChild.style.width = (this.air * 100).toFixed(0) + '%'; ab.classList.toggle('low', this.air < 0.25); } } }
    // terreno íngreme: desliza
    if (this.onGround && !this.swimming && !this.platform) {
      const n = w.normal(p[0], p[2]);
      // encosta íngreme (montanha): não dá para subir a pé — escorrega; só sobe com gancho, escada ou corda
      if (n[1] < 0.74) { const hn = Math.hypot(n[0], n[2]) || 1, nx = n[0] / hn, nz = n[2] / hn; const s = (0.74 - n[1]) * 60 + 2; v[0] += nx * s * dt; v[2] += nz * s * dt; const into = v[0] * nx + v[2] * nz; if (into < 0) { v[0] -= nx * into; v[2] -= nz * into; } }
    }
    const before = [p[0], p[2]];
    { const mv = Math.hypot(v[0], v[2]) * dt, n = Math.min(8, Math.max(1, Math.ceil(mv / 0.12))); for (let k = 0; k < n; k++) { p[0] += v[0] * dt / n; p[2] += v[2] * dt / n; ph.resolve(p, RAD, this.height, this.onGround ? STEP : 0.15); } }
    p[1] += v[1] * dt;
    // limites do mundo
    const LIM = 5050; p[0] = Math.max(-LIM, Math.min(LIM, p[0])); p[2] = Math.max(-LIM, Math.min(LIM, p[2]));
    // chão
    const [gy, plat] = ph.ground(p[0], p[2], RAD, Math.max(p[1], this.lastGroundY), STEP);
    this.platform = plat;
    this.inCave = w.caveAt(p[0], p[2]) || (w.bunkerAt && w.bunkerAt(p[0], p[1] + 0.5, p[2]));
    { const sh = w.inShrub ? w.inShrub(p[0], p[2]) : null; this.inShrub = !!(sh && p[1] < sh.y + 1.2 * sh.s) || !!(w.inReed && w.inReed(p[0], p[2]) && p[1] < 2.2); if (this.inShrub && !this._shrubWas && this.game && this.game.audio) { this.game.audio.play('leaves', { vol: 0.5 }); const nw = performance.now(); if (this.game.ui && nw - (this._shrubTip || -1e9) > 90000) { this._shrubTip = nw; this.game.ui.toast('🌿 Escondido no mato — agachado fica quase invisível', 'info'); } } this._shrubWas = this.inShrub; } // dentro do arbusto denso: escondido
    if (this.swimming) { if (p[1] < gy) p[1] = gy; this.onGround = false; this.airTime = 0; this._unstuck(); return; }
    if (p[1] <= gy + 0.02 || (this.onGround && v[1] <= 0 && p[1] - gy < STEP + 0.05 && p[1] > gy - 0.01)) {
      const impact = -v[1];
      if (!this.onGround && this.airTime > 0.05) this._land(impact);
      // sobe degraus suavemente / acompanha descidas
      if (gy > p[1]) p[1] = Math.min(gy, p[1] + 6 * dt + (gy - p[1]) * 0.5); else p[1] = gy;
      if (p[1] < gy - 0.2) p[1] = gy;
      v[1] = 0; this.onGround = true; this.airTime = 0; this.lastGroundY = p[1];
    } else { this.onGround = false; this.airTime += dt; this.lastGroundY = gy; }
    // cabeça bate em teto
    if (v[1] > 0) for (const c of ph.query(p[0], p[2], 1)) if (!c.ghost && !c.camOnly && c.y0 > p[1] && c.y0 < p[1] + this.height + 0.1 && ph.insideXZ(c, p[0], p[2], RAD * 0.8)) v[1] = 0;
    // anti-travamento: se estiver dentro de algo sólido, procura espaço livre
    this._unstuck();
    this.inCave = w.caveAt(p[0], p[2]) || (w.bunkerAt && w.bunkerAt(p[0], p[1] + 0.5, p[2]));
  }
  _unstuck() {
    const ph = this.game.physics, p = this.pos;
    const inside = () => { for (const c of ph.query(p[0], p[2], 1)) { if (c.ghost || c.platform || c.camOnly) continue; if (c.y1 <= p[1] + STEP || c.y0 >= p[1] + this.height) continue; if (ph.insideXZ(c, p[0], p[2], 0)) return true; } return false; };
    if (!inside()) { this.stuckT = 0; return; }
    this.stuckT = (this.stuckT || 0) + 1; if (this.stuckT < 3) return;
    for (let r = 0.5; r < 6; r += 0.5) for (let a = 0; a < 16; a++) { const x = p[0] + Math.cos(a * 0.39) * r, z = p[2] + Math.sin(a * 0.39) * r; const q = [x, p[1], z];
      const save = p.slice(); p[0] = x; p[2] = z; if (!inside()) { p[1] = Math.max(p[1], this.game.world.height(x, z)); this.stuckT = 0; return; } p[0] = save[0]; p[2] = save[2]; void q; }
  }
  // voar (modo deus): sem gravidade e sem colisão, na direção da câmera
  _flyStep(dt, act, camYaw) {
    const g = this.game, K = g.input.keys; const pit = g.cam.pitch || 0; const fx = Math.sin(camYaw), fz = Math.cos(camYaw), rx = -fz, rz = fx;
    const sp = (act.sprint ? 80 : 24); const up = (K.has('Space') ? 1 : 0) - (K.has('KeyC') ? 1 : 0);
    const cp = Math.cos(pit), spn = Math.sin(pit); let vx = (fx * cp * act.mz + rx * act.mx), vz = (fz * cp * act.mz + rz * act.mx), vy = -spn * act.mz + up;
    this.pos[0] += vx * sp * dt; this.pos[1] += vy * sp * dt; this.pos[2] += vz * sp * dt; const h = g.world.height(this.pos[0], this.pos[2]); if (this.pos[1] < h + 0.05) this.pos[1] = h + 0.05; this.pos[1] = Math.min(this.pos[1], 900);
    this.vel = [0, 0, 0]; this.onGround = false; this.airTime = 0; this.swimming = false; this.crouch = false; this.prone = false; this._roll = null; this.slide = null; this.ladder = null; this._flySafe = 1.5;
    if (Math.hypot(act.mx, act.mz) > 0.1) this.yaw = Math.atan2(vx, vz); const C = this.clips; const want = C.swim || C.fall || C.idle; if (this.anim.current !== want) this.anim.play(want, 0.25);
    this.anim.update(dt); this._matrices();
  }
  _land(impact) {
    if (this._flySafe > 0) return;
    const g = this.game;
    // queda: dano a partir de uns 3 m (4 m ≈ 10, 6 m ≈ 30, 10 m ≈ 65, 15 m ≈ 90, 20 m ou mais mata); na água não machuca
    if (impact > 11.5 && !this.swimming) { const d = Math.min(150, (impact - 11.5) * 6.5); g.damage(d, 'queda'); if (d >= 8) { g.ui.toast(d >= 40 ? '🦴 Queda feia!' : '🤕 Machucou na queda', d >= 40 ? 'warn' : 'info'); g.cam.shake = Math.max(g.cam.shake || 0, Math.min(1.2, d / 40)); } }
    if (impact > 8.5 && !this.anim.busy) { this.anim.playAction(this.clips.land, { fadeIn: 0.05, fadeOut: 0.2 }); this.locked = impact > 11 ? 0.35 : 0.12; this.fullBodyAction = false; }
    g.audio.play('land', { vol: Math.min(1, impact / 10) });
  }
  _animate(dt) {
    const C = this.clips, a = this.anim; const hs = Math.hypot(this.vel[0], this.vel[2]); this.speed = hs;
    if (!a.action) this.fullBodyAction = false;
    let clip, sp = 1;
    if (this.swimming) { clip = hs > 0.4 ? C.swim : C.swimIdle; sp = hs > 2.6 ? 1.4 : 1; }
    else if (!this.onGround && (this.airTime > 0.22 || this.jumpTime > 0)) { this.jumpTime -= dt; clip = this.jumpTime > 0 && this.vel[1] > 0 ? C.jump : C.fall; }
    else if (this.slide && C.slide) { clip = C.slide; sp = 1; }
    else if (this.prone && C.crawl && !this.swimming) { clip = hs > 0.12 ? C.crawl : C.proneIdle; sp = Math.max(0.5, hs / 0.7); }
    else if (this.carryBox && C.boxWalk && !this.swimming) { clip = hs > 0.2 ? C.boxWalk : C.boxIdle; sp = Math.max(0.6, hs / 1.4); }
    else if (this.pushing && C.pushWalk) { const ps = this.pushSpd || 0; clip = ps > 0.12 ? C.pushWalk : C.pushIdle; sp = Math.max(0.5, ps / 1.1); } // empurrando veículo
    else if (this.crouch) { clip = hs > 0.25 ? C.crouchWalk : C.crouchIdle; sp = Math.max(0.6, hs / 1.5); }
    else if (hs < 0.2) {
      const yr = Math.abs(angleDiff(this.lastYaw, this.yaw)) / Math.max(dt, 1e-3);
      this.turnTimer = yr > 1.2 ? 0.35 : this.turnTimer - dt;
      clip = this.turnTimer > 0 ? C.turn : C.idle;
    }
    else if (hs < 2.7) { clip = C.walk; sp = hs / 1.75; }
    else if (hs < 5.4) { clip = C.run; sp = hs / 4.3; }
    else { clip = C.sprint; sp = hs / 6.9; }
    this.lastYaw = this.yaw;
    a.play(clip, clip === C.jump ? 0.08 : 0.22, sp);
    // passos sincronizados ao ciclo
    if (this.onGround && !this.swimming && hs > 0.5) {
      const st = a.states[a.states.length - 1]; if (st) { const phs = (st.time / st.clip.duration) * 2 % 1; if (phs < this.footPhase && !this.slide) this.game.audio.play('step', { surface: this.game.surfaceAt(this.pos), vol: this.crouch ? 0.3 : hs > 5 ? 1 : 0.6 }); this.footPhase = phs; }
    } else if (this.swimming && hs > 0.4) { const st = a.states[a.states.length - 1]; if (st) { const phs = (st.time / st.clip.duration) % 1; if (phs < this.footPhase) this.game.audio.play('swim'); this.footPhase = phs; } }
  }
  // Ações de ferramenta/ataque. type: 'chop'|'mine'|'punch'|'thrust'
  doAction(type, onHit, opts = {}) {
    if (this.anim.busy || this.attackCd > 0 || this.dead || this.swimming || this.climb) return false;
    const C = this.clips; let clip = C[type];
    if (type === 'punch') { clip = this.punchAlt ? C.punchL : C.punch; this.punchAlt = !this.punchAlt; }
    const calm = ['dress', 'pickup', 'use', 'eat', 'drink', 'pillBottle', 'blister', 'cough', 'read', 'pour', 'packOff', 'packOn'].includes(type);
    const st = this.stats; if (st.stamina < 5 && !calm) { this.game.ui.toast('Sem fôlego!', 'warn'); return false; }
    if (!calm) { st.stamina -= opts.cost ?? 7; this.staminaDelay = 0.9; }
    const full = type === 'pickup';
    this.fullBodyAction = full; this.faceCam = !full && !calm && opts.faceCam !== false;
    if (opts.faceYaw !== undefined) this.yaw = opts.faceYaw;
    this.anim.playAction(clip, { mask: full ? null : C.masks.upper, speed: opts.speed || 1, fadeIn: 0.08, fadeOut: 0.18,
      onEvent: (n) => onHit && onHit(n), onEnd: () => { this.fullBodyAction = false; this.prop = null; opts.onEnd && opts.onEnd(); } });
    this.attackCd = clip.duration * 0.9 / (opts.speed || 1);
    return true;
  }
  setBlocking(b) {
    if (b && !this.blocking && !this.anim.busy && !this.swimming) { this.blocking = true; this.anim.playAction(this.clips.block, { mask: this.clips.masks.upper, fadeIn: 0.12, fadeOut: 0.15 }); }
    else if (!b && this.blocking) { this.blocking = false; if (this.anim.action && this.anim.action.clip === this.clips.block) this.anim.stopAction(0.15); }
  }
  hitReact() { if (!this.anim.busy) this.anim.playAction(this.clips.hit, { mask: this.clips.masks.upper, fadeIn: 0.04, fadeOut: 0.15 }); this.hurtFlash = 0.35; }
  die(finished) { this.dead = true; this.blocking = false; this.anim.action = null; this.anim.play(finished && this.clips.finish ? this.clips.finish : this.clips.die, finished ? 0.05 : 0.15); this.vel[0] = this.vel[2] = 0; this.fainted = 0; }
  // desmaio: cai de peito no chão e fica desacordado t segundos
  faint(t) { this.fainted = t; this.prone = false; this._roll = null; this.blocking = false; this.anim.action = null; this.prop = null; if (this.seat) this.slump = 1; else this.anim.play(this.clips.faint, 0.1); this.vel[0] = this.vel[2] = 0; this.grapple = null; this.hang = null; this.climb = null; }
  revive() { this.dead = false; this.fainted = 0; this.anim.play(this.clips.idle, 0); this.anim.action = null; }
  _lean(dt, target) { this.leanX = (this.leanX || 0) + (target - (this.leanX || 0)) * Math.min(1, dt * 9); if (Math.abs(this.leanX) < 1e-3 && !target) this.leanX = 0; }
  _matrices() {
    if (!this.grapple && !this.hang && this.leanX) this._lean(this._dt || 1 / 60, 0);
    if (this.cover && !this.leanX) { const C = this.cover, f = [Math.sin(this.yaw), Math.cos(this.yaw)], right = [f[1], -f[0]]; const ws = (right[0] * -C.n[0] + right[1] * -C.n[1]) > 0 ? 1 : -1; const c = 0.02; /* corpo inclinado com o ombro apoiado na parede */
      mat4.fromTRS(this.model, [this.pos[0] - C.n[0] * 0.06, this.pos[1] + c, this.pos[2] - C.n[1] * 0.06], quat.fromEuler(this.crouch ? 0.12 : 0.05, this.yaw, -ws * (this.crouch ? 0.1 : 0.14)), [1, 1, 1]); }
    else if (this.leanX) { const c = 0.95; mat4.fromTRS(this.model, [this.pos[0], this.pos[1] + c, this.pos[2]], quat.fromEuler(0, this.yaw, 0), [1, 1, 1]); mat4.mul(this.model, this.model, mat4.fromTRS(mat4.create(), [0, 0, 0], quat.fromEuler(this.leanX, 0, 0), [1, 1, 1])); mat4.mul(this.model, this.model, mat4.fromTRS(mat4.create(), [0, -c, 0], [0, 0, 0, 1], [1, 1, 1])); }
    else if (this.seat && (this.seatPitch || this.seatRoll || this.slump)) { const sl = this.slump ? 0.55 : 0; mat4.fromTRS(this.model, [this.pos[0] + Math.sin(this.yaw) * sl * 0.25, this.pos[1] - sl * 0.08, this.pos[2] + Math.cos(this.yaw) * sl * 0.25], quat.fromEuler((this.seatPitch || 0) + sl, this.yaw, this.seatRoll || 0), [1, 1, 1]); } // desmaiado/morto no banco: tombado para a frente (cabeça no volante) // sentado: inclina junto com o carro/moto
    else if (this._roll) { const k = Math.min(1, this._roll.t / 1.1), a = Math.PI * (k * k * (3 - 2 * k)), c = 0.16; mat4.fromTRS(this.model, [this.pos[0], this.pos[1] + c, this.pos[2]], quat.fromEuler(0, this.yaw, 0), [1, 1, 1]); mat4.mul(this.model, this.model, mat4.fromTRS(mat4.create(), [0, 0, 0], quat.fromEuler(0, 0, a), [1, 1, 1])); mat4.mul(this.model, this.model, mat4.fromTRS(mat4.create(), [0, -c, 0], [0, 0, 0, 1], [1, 1, 1])); }
    else mat4.fromTRS(this.model, this.pos, quat.fromEuler(0, this.yaw, 0), [1, 1, 1]);
    if (this.assets.offset) mat4.mul(this.model, this.model, this.assets.offset);
    if (!this.rig && this.assets.skel.index.upperArmL !== undefined) this.rig = new GunRig(this);
    if (this.rig && this.seat && this.rideGrips) this.rig.handsTo(this.rideGrips[0], this.rideGrips[1]); // moto: mãos firmes nas manoplas do guidão
    if (this.rig && !this.grapple && !this.hang && !this.prone && !this._roll && this.rig.apply(this._dt || 1 / 60)) return; // empunhadura de arma por IK (puxado pelo gancho/pendurado: pose da animação)
    const hand = this.anim.world[this.assets.skel.index.handR ?? 0];
    const tmp = mat4.mul(mat4.create(), this.model, hand);
    mat4.mul(this.toolModel, tmp, TOOL_OFFSET);
    if (this.blocking) mat4.mul(this.toolModel, this.toolModel, BLOCK_ROT); // defendendo: arma deitada atravessada na frente do rosto
    if (this.assets.toolScale) { const k = this.assets.toolScale; mat4.mul(this.toolModel, this.toolModel, mat4.fromTRS(mat4.create(), [0, 0, 0], [0, 0, 0, 1], [k, k, k])); }
  }
  handWorldPos() { return mat4.transformPoint(this.toolModel, [0, 0.45, 0]); }
}
const BLOCK_ROT = mat4.fromTRS(mat4.create(), [0, 0.05, 0.12], quat.fromEuler(0, 0, -1.5), [1, 1, 1]);
const TOOL_OFFSET = mat4.fromTRS(mat4.create(), [0, -0.08, 0.015], quat.fromEuler(Math.PI / 2, 0, 0), [1, 1, 1]);
