// Saúde e clima (parte 10):
//  • Roupa molhada: cada peça vestida (e a mochila) molha na chuva, na neve caindo e na água. Molhada esfria o corpo.
//    Para secar: tire e pendure no varal ao lado de uma fogueira acesa (E no varal) — seca e esquenta a roupa.
//    Vestida ela quase não seca sozinha. Roupa tirada molhada continua molhada na mochila.
//  • Frio molhado → gripe (espirra e funga). Sem chá de ervas ou antibiótico em 4 dias do jogo → pneumonia: dano leve,
//    lento e sem correr até morrer (o antibiótico cura).
//  • Fogueira: bem perto o corpo vai esquentando (bom à noite). No deserto/vulcão, ficar muito tempo perto superaquece:
//    dano e desidratação mais rápida.
//  • Sangue: estripar suja de sangue. Lavar na água (segure E na beira: beber, coletar água, se lavar). Comer ou beber
//    com a mão suja dá infecção no estômago (chá de ervas, comprimido verde ou antibiótico curam).
//  • Radiação: símbolo piscando na tela e dano leve a cada 10 s; quem está com radiação passa para o que pega e para o que está perto.
import { mat4 } from '../engine/math.js';
import { MeshBuilder, M, hex } from '../engine/mesh.js';
import { ITEMS, CLOTH_SLOTS, RADV } from './items.js';
import { fireData, foodPos } from './campfire.js';
import { WATER } from './world.js';

export const WET_SLOTS = [...CLOTH_SLOTS, 'back'];
const RACK_N = 6, CHILL_T = 120, PNEU_DAYS = 4;
function rackMesh() { const mb = new MeshBuilder(); const w = hex(0x6a4a2a); mb.setColor(w, 0.85); for (const x of [-0.7, 0.7]) mb.cylinder(M(x, 0, 0), 0.03, 0.025, 1.3, 6, w); mb.box(M(0, 1.25, 0), 1.5, 0.04, 0.04, w); return mb.build(); }
function clothMesh() { const mb = new MeshBuilder(); const c = hex(0xffffff); mb.setColor(c, 0.9); mb.box(M(0, -0.25, 0), 0.32, 0.5, 0.03, c); return mb.build(); }
const COLS = { hat: [0.5, 0.42, 0.3], shirt: [0.35, 0.45, 0.6], vest: [0.4, 0.42, 0.3], gloves: [0.45, 0.35, 0.25], pants: [0.3, 0.33, 0.4], shoes: [0.3, 0.25, 0.2], back: [0.4, 0.38, 0.28] };

export class Health {
  constructor(g) { this.g = g; this.key = 'health'; g.health = this; this._radT = 10; this._sym = 8; this._spr = 0; const r = g.renderer; this.M = { rack: r.createMesh(rackMesh()), cloth: r.createMesh(clothMesh()) }; this.wrapInv();
    g.regInteract((p) => { const out = []; for (const f of g.build.pieces) { if (f.type !== 'campfire' || Math.abs(f.x - p[0]) > 4 || Math.abs(f.z - p[2]) > 4) continue; const rp = this.rackPos(f);
      out.push({ x: rp[0], y: rp[1] + 0.9, z: rp[2], r: 1.6, prio: 1.1, label: () => this.rackLabel(f), use: () => this.rackUse(f) });
      /* mirando (ponto branco) na comida da grelha: pegar; mirando na fogueira: abre o menu dela */ if (f.data && Array.isArray(f.data.cook) && !f.data.pot) f.data.cook.forEach((c, k) => { if (!c) return; const fp = foodPos(f, k); out.push({ x: fp[0], y: fp[1] + 0.03, z: fp[2], r: 2.6, prio: 1.8, aimOnly: true, label: () => `Pegar ${ITEMS[c.id] ? ITEMS[c.id].name : c.id}`, use: () => { if (f.data.cook[k] !== c) return; if (g.inv.add(c.id, 1) < 1) return g.ui.toast('Inventário cheio', 'warn'); f.data.cook[k] = null; g.audio.play('pickup'); g.player.doAction && g.player.doAction('pickup', null); } }); }); } return out; }); }
  wrapInv() { const g = this.g, inv = g.inv; if (!inv || inv._taintWrap) return; inv._taintWrap = true; const orig = inv.add.bind(inv); inv.add = (id, qty = 1, opt = {}) => { const t = this.taint(id); if (t && !(opt && opt.rad) && !(opt && opt.noTaint)) opt = { ...(opt || {}), rad: t }; return orig(id, qty, opt); }; }
  E() { const e = this.g.equip; e.wetC = e.wetC || {}; e.wetStore = e.wetStore || {}; return e; }
  rackPos(f) { const a = f.rot || 0; return [f.x + Math.sin(a + 1.6) * 1.35, f.y, f.z + Math.cos(a + 1.6) * 1.35]; }
  rack(f) { fireData(f); f.data.rack = f.data.rack || []; return f.data.rack; }
  wetWorn() { const e = this.E(); return WET_SLOTS.filter((k) => e[k] && (e.wetC[k] || 0) > 1); }
  wetPacked() { const e = this.E(); return Object.keys(e.wetStore).filter((id) => e.wetStore[id] > 1 && this.g.inv.count(id) > 0); }
  rackLabel(f) { const rk = this.rack(f); const ww = this.wetWorn().length + this.wetPacked().length; if (rk.length) { const m = Math.max(...rk.map((q) => q.wet)); return m > 1 ? `Varal: ${rk.length} peça(s) secando (${Math.round(m)}% molhada)${f.lit ? '' : ' — acenda a fogueira'} · pegar` : `Varal: ${rk.length} peça(s) seca(s) e quente(s) — vestir`; }
    return ww ? `Tirar a roupa molhada e pendurar no varal da fogueira (${ww} peça(s))` : 'Varal da fogueira (roupa molhada seca aqui)'; }
  rackUse(f) { const g = this.g, e = this.E(), rk = this.rack(f);
    if (rk.length) { const keep = []; let n = 0; for (const q of rk) { const sl = ITEMS[q.id] && (ITEMS[q.id].slot || (ITEMS[q.id].type === 'backpack' ? 'back' : null));
        if (sl && sl !== 'back' && !e[sl] && !e.suit) { e[sl] = q.id; e.dur[sl] = q.dur ?? ITEMS[q.id].dur; e.wetC[sl] = q.wet; if (q.warm && q.wet < 5) e.warmT = Math.max(e.warmT || 0, 240); n++; continue; }
        if (g.inv.add(q.id, 1) > 0) { if (q.wet > 1) e.wetStore[q.id] = q.wet; else delete e.wetStore[q.id]; n++; continue; } keep.push(q); }
      f.data.rack = keep; g._applyBack(); g.applyLook(); g.audio.play('cloth'); g.player.doAction && g.player.doAction('pickup', null); if (n) g.ui.toast(`👕 ${n} peça(s) pegas do varal${keep.length ? ' (o resto não coube)' : ''}`, 'ok'); return; }
    const put = []; for (const k of this.wetWorn()) { if (k === 'back') continue; if (rk.length + put.length >= RACK_N) break; put.push({ id: e[k], wet: e.wetC[k], dur: e.dur[k] }); e[k] = null; delete e.dur[k]; delete e.wetC[k]; }
    for (const id of this.wetPacked()) { if (rk.length + put.length >= RACK_N) break; g.inv.remove(id, 1); put.push({ id, wet: e.wetStore[id] }); delete e.wetStore[id]; }
    if (!put.length) return g.ui.toast('Nenhuma roupa molhada para secar (a roupa molha na chuva, na neve e na água)', 'info');
    rk.push(...put); g._applyBack(); g.applyLook(); g.audio.play('cloth'); g.player.doAction && g.player.doAction('pickup', null);
    g.ui.toast(`👕 ${put.length} peça(s) no varal${f.lit ? ' — secando e esquentando' : ' — acenda a fogueira para secar'}`, 'ok'); }
  onUnequip(slot, id) { const e = this.E(); const w = e.wetC[slot] || 0; delete e.wetC[slot]; if (w > 1) e.wetStore[id] = Math.max(e.wetStore[id] || 0, w); }
  onEquip(slot, id) { const e = this.E(); const w = e.wetStore[id] || 0; if (w > 1) { e.wetC[slot] = w; delete e.wetStore[id]; } else delete e.wetC[slot]; }
  // molhado do corpo (0–100) = média das peças vestidas; sem roupa, a pele seca rápido
  wetTick(dt, P, rainHere, nearFire) { const g = this.g, e = this.E(), s = P.stats; const zone = P.inCave ? null : g.climateZone(); const snowing = zone === 'cold' && ((g.env.cur && g.env.cur.rain) || 0) > 0.2 && !g._shP;
    const add = P.swimming ? 40 : rainHere ? 4 * ((g.env.cur && g.env.cur.rain) || 0) : snowing ? 1.2 : 0; const worn = WET_SLOTS.filter((k) => e[k]);
    for (const k of worn) { let w = e.wetC[k] || 0; if (add > 0) w += add * dt * (k === 'shoes' && P.onGround && !P.swimming && rainHere ? 1.4 : 1); else w -= dt * (nearFire ? 0.25 : zone === 'desert' || zone === 'volcano' ? 0.5 : 0.06); e.wetC[k] = Math.max(0, Math.min(100, w)); if (e.wetC[k] <= 0) delete e.wetC[k]; }
    for (const k of Object.keys(e.wetC)) if (!e[k]) delete e.wetC[k];
    this.skin = Math.max(0, Math.min(100, (this.skin || 0) + (add > 0 ? add * dt : -dt * (nearFire ? 6 : 1.2))));
    // roupa molhada guardada seca devagar perto do fogo
    if (nearFire) for (const id of Object.keys(e.wetStore)) { e.wetStore[id] -= dt * 0.4; if (e.wetStore[id] <= 0) delete e.wetStore[id]; }
    const cl = worn.filter((k) => k !== 'back'); const wetCl = cl.length ? cl.reduce((a, k) => a + (e.wetC[k] || 0), 0) / cl.length : 0; return Math.max(cl.length ? wetCl : 0, cl.length ? this.skin * 0.3 : this.skin); }
  // calor extra: fogueira bem perto vai esquentando; roupa recém-seca no fogo aquece um tempo
  tempBoost(dt, P, zone) { const g = this.g, s = P.stats, e = this.E(); let near = false; for (const q of g.build.pieces) if (q.type === 'campfire' && q.lit && Math.hypot(q.x - P.pos[0], q.z - P.pos[2]) < 2.6) { near = true; break; }
    s.fireT = near ? Math.min(600, (s.fireT || 0) + dt) : Math.max(0, (s.fireT || 0) - dt * 3); const hot = zone === 'desert' || zone === 'volcano'; if (e.warmT > 0) e.warmT -= dt;
    return (hot ? Math.min(4, s.fireT / 45) : Math.min(1.6, s.fireT / 90)) + (e.warmT > 0 ? 0.8 : 0); }
  update(dt) { const g = this.g, P = g.player, s = P.stats; this.wrapInv(); if (P.dead || g.state !== 'playing') return; const e = this.E(); this._washTick(dt); this._bathTick(dt);
    // sujeira: vai subindo com o tempo (mais rápido com sangue, suor e lama); sem banho o corpo adoece
    { const day = g.env.dayLength || 1200; s.dirt = Math.min(100, (s.dirt || 0) + dt * (100 / (day * 1.5)) * (1 + ((s.blood || 0) > 10 ? 1 : 0) + (P.sprinting ? 0.5 : 0) + (P.prone ? 0.5 : 0)));
      if (s.dirt >= 85) { this._dirtT = (this._dirtT || 0) + dt; if (this._dirtT > day / 24) { this._dirtT = 0; if (Math.random() < 0.25) { g.addStatus(Math.random() < 0.5 ? 'fever' : 'poison', 18); g.ui.toast('🦠 Sujeira demais: você ficou doente — tome um banho (na água, sem roupa, com sabonete)', 'warn'); } else if (!this._dirtTip) { this._dirtTip = true; g.ui.toast('🟤 Você está muito sujo — tome um banho antes de adoecer', 'warn'); } } } else { this._dirtT = 0; this._dirtTip = false; } }
    // varais: secam e esquentam com a fogueira acesa
    for (const f of g.build.pieces) { if (f.type !== 'campfire' || !f.data || !f.data.rack) continue; if (!f.lit) continue; for (const q of f.data.rack) { q.wet = Math.max(0, q.wet - dt * 1.3); q.warm = true; } }
    const zone = P.inCave ? null : g.climateZone();
    // superaquecimento na fogueira em lugar quente
    if ((zone === 'desert' || zone === 'volcano') && (s.fireT || 0) > 60 && (s.temp ?? 37) > 39.2) { g.damage(0.12 * dt * ((s.temp ?? 37) - 39), 'calor da fogueira', true); s.thirst = Math.max(0, s.thirst - dt * 0.25); if (!this._hotW) { this._hotW = true; g.ui.toast('🔥 Muito calor perto da fogueira no deserto: você está superaquecendo e desidratando!', 'warn'); } } else if ((s.temp ?? 37) < 38.5) this._hotW = false;
    // gripe: molhado no frio
    if ((s.wet || 0) > 35 && (s.temp ?? 37) < 36.1 && !(s.flu > 0) && !(s.pneu > 0)) { s.chill = (s.chill || 0) + dt; if (s.chill > CHILL_T) { s.chill = 0; s.flu = 1; s.fluDay = g._clock(); g.ui.toast('🤧 Você pegou uma GRIPE (andou molhado no frio). Tome chá de ervas ou antibiótico em até 4 dias, senão vira pneumonia!', 'warn'); } } else s.chill = Math.max(0, (s.chill || 0) - dt * 0.5);
    s.clk = g._clock(); /* relógio do personagem (para descontar o tempo deslogado) */
    if (s.flu > 0) { if (g._clock() - (s.fluDay ?? g._clock()) >= PNEU_DAYS) { s.flu = 0; s.pneu = 1; g.ui.toast('🫁 A gripe virou PNEUMONIA! Você está fraco, lento e sem fôlego para correr. Só o antibiótico cura.', 'danger'); g.audio.play('cough'); }
      this._spr -= dt; if (this._spr <= 0) { this._spr = 14 + Math.random() * 26; const sn = Math.random() < 0.45; g.audio.play(sn ? 'sneeze' : 'sniff', { vol: 0.8 }); g.noise && g.noise(P.pos, sn ? 12 : 5, sn ? 'espirro' : 'fungada'); if (sn) g.cam.shake = Math.max(g.cam.shake, 0.15); } s.stamina = Math.min(s.stamina, 75); }
    if (s.pneu > 0) { g.damage(0.025 * dt, 'pneumonia', true); s.stamina = Math.min(s.stamina, 0); this._spr -= dt; if (this._spr <= 0) { this._spr = 8 + Math.random() * 10; g.audio.play('cough', { vol: 0.9 }); g.noise && g.noise(P.pos, 14, 'tosse'); } }
    // infecção do estômago (mão suja)
    if (s.gut > 0) { s.hunger = Math.max(0, s.hunger - dt * 0.05); s.thirst = Math.max(0, s.thirst - dt * 0.08); g.damage(0.012 * dt, 'infecção intestinal', true); if (Math.random() < dt / 90 && !P.anim.busy) g.vomit('🤮 Infecção no estômago (comeu com a mão suja) — tome chá de ervas, comprimido verde ou antibiótico.', null, 6); }
    // radiação no corpo: dano leve a cada 10 s e passa para o que está perto
    if ((s.rad || 0) > 0.5) { this._radT -= dt; if (this._radT <= 0) { this._radT = 10; g.damage(1, 'radiação', true); }
      this._sym -= dt; if (this._sym <= 0) { this._sym = 5; const v = Math.max(1, Math.round(s.rad / 5)); for (const d of g.drops) { if (Math.hypot(d.x - P.pos[0], d.z - P.pos[2]) > 2) continue; for (const it of d.items) if (ITEMS[it[0]]) it[2] = Math.min(100, Math.max(RADV(it[2] || 0), v)); }
        if (g.net && g.net.mode && g.net.peers) for (const pr of g.net.peers.values()) { const pp = pr && pr.st && pr.st.p; if (pp && Math.hypot(pp[0] - P.pos[0], pp[2] - P.pos[2]) < 1.5) g.net.send({ to: pr.id, t: 'radTouch', v }); } } } else this._radT = 10; }
  // se lavar na beira da água (3 s agachado): tira o sangue e molha a roupa
  startWash() { const g = this.g, P = g.player; if (P.dead || this.wash) return; this.wash = { t: 0, a: 0 }; g.audio.play('wash'); g.audio.play('splash', { vol: 0.5 }); }
  _washTick(dt) { const W = this.wash; if (!W) return; const g = this.g, P = g.player; if (P.dead || Math.hypot(P.vel[0], P.vel[2]) > 2.5) { this.wash = null; g.ui.readProgress(null); return; }
    W.t += dt; W.a -= dt; P.crouch = true; if (W.a <= 0 && !P.anim.busy) { W.a = 0.8; P.doAction('pickup', null, { faceCam: false, cost: 0 }); } if (Math.random() < dt * 5) g.fx.burst([P.pos[0], P.pos[1] + 0.4, P.pos[2]], 3, [0.85, 0.92, 1], 1.4, 0.5, 0.03, -2);
    g.ui.readProgress(Math.min(1, W.t / 3), 'Se lavando'); if (W.t < 3) return; this.wash = null; g.ui.readProgress(null); P.crouch = false; P.stats.blood = 0; const e = this.E();
    for (const k of ['gloves', 'shirt']) if (e[k]) e.wetC[k] = Math.min(100, (e.wetC[k] || 0) + 30); this.skin = Math.min(100, (this.skin || 0) + 40); g.audio.play('splash', { vol: 0.6 }); g.ui.toast('🧼 Você se lavou: sem sangue nas mãos e na roupa', 'ok'); }
  // banho: dentro da água, sabonete na mão e sem roupa (só a roupa de baixo) — limpa a sujeira, o sangue e a radiação do corpo
  inWater() { const g = this.g, P = g.player, w = g.world, p = P.pos; return P.swimming || w.height(p[0], p[2]) < WATER - 0.15 || (w.pondWater && w.pondWater(p[0], p[2]) !== null); }
  startBath() { const g = this.g, P = g.player, e = g.equip; if (P.dead || this.bath) return; if (e.hand !== 'soap' || g.inv.count('soap') < 1) return g.ui.toast('🧼 Segure o sabonete na mão para tomar banho', 'warn'); if (!this.inWater()) return g.ui.toast('🛁 Entre na água (rio ou lago) para tomar banho', 'warn');
    const UNDER = new Set(['sunga', 'short_f', 'top_f']); const on = ['hat', 'shirt', 'vest', 'pants', 'shoes', 'gloves', 'back', 'suit'].filter((k) => e[k] && !UNDER.has(e[k])); if (e.handPack || g.carryBox) on.push('mãos');
    if (on.length) return g.ui.toast('👕 Tire toda a roupa (e a mochila) antes do banho — só a roupa de baixo pode ficar', 'warn');
    this.bath = { t: 0, a: 0 }; g.audio.play('wash'); g.audio.play('splash', { vol: 0.6 }); }
  _bathTick(dt) { const B = this.bath; if (!B) return; const g = this.g, P = g.player, s = P.stats; if (P.dead || g.equip.hand !== 'soap' || !this.inWater() || Math.hypot(P.vel[0], P.vel[2]) > 2.5) { this.bath = null; g.ui.readProgress(null); return; }
    B.t += dt; B.a -= dt; if (B.a <= 0 && !P.anim.busy) { B.a = 0.9; P.doAction('pickup', null, { faceCam: false, cost: 0 }); } if (Math.random() < dt * 10) g.fx.burst([P.pos[0] + (Math.random() - 0.5) * 0.6, P.pos[1] + 0.6 + Math.random() * 0.8, P.pos[2] + (Math.random() - 0.5) * 0.6], 3, [0.95, 0.97, 1], 1.2, 0.6, 0.03, -1.5);
    g.ui.readProgress(Math.min(1, B.t / 6), 'Tomando banho'); if (B.t < 6) return; this.bath = null; g.ui.readProgress(null); const r0 = s.rad || 0; s.dirt = 0; s.blood = 0; s.rad = 0; s.radSick = 0; this.skin = 100;
    const e = g.equip; e.soapUses = (e.soapUses ?? 5) - 1; if (e.soapUses <= 0) { g.inv.remove('soap', 1); e.soapUses = 5; if (g.inv.count('soap') < 1) e.hand = null; }
    g.audio.play('splash', { vol: 0.7 }); g.ui.toast(`🛁 Banho tomado: limpinho${r0 > 0 ? ` e sem a radiação que estava no corpo (${Math.round(r0)}%)` : ''}`, 'ok'); }
  // pegou algo estando com radiação: o item fica contaminado
  taint(id) { const s = this.g.player.stats; if ((s.rad || 0) <= 0.5 || !ITEMS[id]) return 0; return Math.max(1, Math.round(s.rad / 5)); }
  render(items, eye) { for (const f of this.g.build.pieces) { if (f.type !== 'campfire' || !f.data || !f.data.rack || !f.data.rack.length) continue; if (Math.hypot(f.x - eye[0], f.z - eye[2]) > 90) continue; const rp = this.rackPos(f), a = (f.rot || 0) + 1.6;
      const base = mat4.compose(rp, a + Math.PI / 2); items.push({ mesh: this.M.rack, model: base, sphere: [rp[0], rp[1] + 0.8, rp[2], 1.2] });
      f.data.rack.forEach((q, i) => { const sl = ITEMS[q.id] && (ITEMS[q.id].slot || 'back'); const c = COLS[sl] || [0.5, 0.5, 0.5]; const k = 1 - Math.min(0.4, q.wet / 250);
        items.push({ mesh: this.M.cloth, model: mat4.mul(mat4.create(), base, mat4.compose([-0.6 + i * 0.24, 1.25, 0], 0)), tint: [c[0] * k, c[1] * k, c[2] * k, 1], sphere: [rp[0], rp[1] + 1, rp[2], 1] }); }); } }
}
