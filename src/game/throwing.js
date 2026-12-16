// Arremesso de itens (G): toque rápido no G arremessa o item da mão (coisas pequenas e armas), com a animação;
// segurar G solta o item no chão. O item arremessado voa com gravidade, pode machucar quem acertar e fica no chão (pega com E).
import { ITEMS, itemSize } from './items.js';

const WEAPON_TOOLS = new Set(['axe', 'knife', 'spear', 'pickaxe', 'gun', 'club', 'hammer', 'machete', 'bat', 'sword', 'bow', 'crossbow']);
const DMG_K = { knife: 4.2, spear: 6, axe: 5, pickaxe: 4.5, club: 3, hammer: 3, gun: 1.6 }; // dano ≈ velocidade × fator

export function canThrow(id) {
  const it = ITEMS[id]; if (!it) return false;
  if (it.tool === 'grenade' || id === 'jerrycan' || it.type === 'backpack' || it.type === 'suit' || it.type === 'machine') return false;
  if (it.type === 'tool' && WEAPON_TOOLS.has(it.tool)) return true; // armas (brancas e de fogo)
  const [w, h] = itemSize(id); return w * h <= 2; // coisas pequenas
}

export class Thrower {
  constructor(game) { this.g = game; this.ready = null; this.charge = null; this.waitRelease = false; this.list = []; }
  power() { if (!this.charge) return 0; const T = 1.6, x = (this.charge.t % T) / T; return x < 0.5 ? x * 2 : 2 - x * 2; }
  cancel() { this.ready = null; this.charge = null; }
  // G: toque rápido = arremessa o item da mão (com a animação); segurar G = solta o item no chão aos seus pés
  input(act, dt, blocked) {
    const g = this.g, P = g.player;
    if (this.ready && (P.dead || P.swimming || P.ladder || P.fainted > 0 || g.vehicles.driving)) this.cancel();
    if (blocked) { this.gPend = null; return !!this.ready; }
    if (act.throwItem && !this.gPend) this.gPend = { t: 0 };
    if (this.gPend) { const held = g.input.down('KeyG') || !!(g.input.btn && g.input.btn('throwItem')); this.gPend.t += dt;
      if (held && this.gPend.t >= 0.4) { this.gPend = null; this.dropHand(); }
      else if (!held) { this.gPend = null; this.tap(); } }
    return !!this.ready;
  }
  tap() {
    const g = this.g, P = g.player, id = g.equip.hand;
    if (g.equip.handPack) return g.ui.toast('Mochila não se arremessa — segure G para largar no chão', 'info');
    if (!id) return g.ui.toast('Segure um item na mão: G arremessa, segurar G solta no chão', 'info');
    if (ITEMS[id] && ITEMS[id].tool === 'grenade') return g.ui.toast('Granada: F puxa o pino e o botão esquerdo arremessa', 'info');
    if (!canThrow(id)) return g.ui.toast(`${ITEMS[id] ? ITEMS[id].name : 'Isso'} é grande demais para arremessar — segure G para largar`, 'warn');
    if (P.anim.busy || this.ready) return;
    this.ready = id; this.charge = null;
    if (!P.doAction(P.clips.throwGo ? 'throwGo' : 'throw', (n) => { if (n === 'release') this._throw(0.6); }, { faceCam: true, speed: 1 })) this._throw(0.6);
  }
  // solta o que está na mão no chão, na frente do jogador
  dropHand() {
    const g = this.g, P = g.player; this.cancel();
    if (g.equip.handPack) { g.dropHandPack(); return; }
    const id = g.equip.hand; if (!id) return g.ui.toast('Nada na mão para soltar', 'info');
    const i = g.inv.slots.findIndex((q) => q && q.id === id);
    if (i < 0) { const k = ['backA', 'backB'].find((q) => g.equip[q] === id); if (!k) { g.equip.hand = null; return; } // arma grande que estava nas costas
      g.equip[k] = null; const f = [Math.sin(P.yaw), Math.cos(P.yaw)]; g.dropItem(id, 1, [P.pos[0] + f[0] * 0.8, P.pos[1], P.pos[2] + f[1] * 0.8]); g.equip.hand = null; g._applyBack && g._applyBack(); g.ui.toast(`Soltou ${ITEMS[id].name}`, 'info'); return; }
    g.dropFromSlot(i, 1); if (g.inv.count(id) <= 0 && g.equip.hand === id) { g.equip.hand = null; g.syncHand && g.syncHand(); }
    P.doAction && !P.anim.busy && P.doAction('pickup', null, { faceCam: false }); g.audio.play('cloth', { vol: 0.5 });
  }
  _throw(pw) {
    const g = this.g, P = g.player, id = this.ready; this.ready = null; this.charge = null; if (!id || g.inv.count(id) <= 0) return;
    g.inv.remove(id, 1); if (g.inv.count(id) <= 0 && g.equip.hand === id) { g.equip.hand = null; g.syncHand && g.syncHand(); }
    const f = g.cam.forward3 ? g.cam.forward3() : null; const yaw = g.cam.yaw, pit = g.cam.pitch; const dir = f || [Math.sin(yaw) * Math.cos(-pit), Math.sin(-pit) + 0.25, Math.cos(yaw) * Math.cos(-pit)];
    const it = ITEMS[id]; const heavy = Math.min(1, (it.kg || 0.5) / 4); const sp = (5 + pw * 19) * (1 - heavy * 0.35); const l = Math.hypot(...dir) || 1;
    const hp = P.handWorldPos ? P.handWorldPos() : [P.pos[0], P.pos[1] + 1.5, P.pos[2]];
    this.list.push({ id, p: [hp[0], hp[1] + 0.1, hp[2]], v: [dir[0] / l * sp, dir[1] / l * sp + 1.5 + pw * 2.2, dir[2] / l * sp], spin: 0, yaw: P.yaw, hit: new Set(), life: 12 });
    g.audio.play('swing', { vol: 0.4 + pw * 0.4 }); g.noise && g.noise(P.pos, 5, 'arremesso');
  }
  update(dt) {
    const g = this.g, w = g.world, CM = g.creatures;
    if (this.ready && this.charge && g.ui.throwBar) g.ui.throwBar(this.power(), null, `✋ ${ITEMS[this.ready] ? ITEMS[this.ready].name : ''}`);
    for (const n of this.list) {
      n.life -= dt; n.v[1] -= 9.8 * dt; const np = [n.p[0] + n.v[0] * dt, n.p[1] + n.v[1] * dt, n.p[2] + n.v[2] * dt]; const spd = Math.hypot(...n.v);
      const free = g.physics.rayFree(n.p, np, 0.05); if (free < 0.99) { n.v[0] *= -0.3; n.v[2] *= -0.3; np[0] = n.p[0]; np[2] = n.p[2]; g.audio.play('metalHit', { at: n.p, vol: 0.25 }); }
      // acerta criaturas e NPCs no caminho
      if (spd > 4) for (const c of CM.list) { if (c.dead || c.avatar || n.hit.has(c)) continue; const r = (c.def.radius || 0.5) * (c.def.scale || 1) + 0.25; const dy = np[1] - c.pos[1];
        if (dy < -0.2 || dy > (c.def.height || 1.8) * (c.def.scale || 1) + 0.2) continue; if (Math.hypot(np[0] - c.pos[0], np[2] - c.pos[2]) > r) continue;
        n.hit.add(c); const it = ITEMS[n.id]; const k = DMG_K[it.tool] || 0.8; CM.damage(c, spd * k, Math.atan2(n.v[0], n.v[2]), 'player'); g.audio.play('hit', { at: np, vol: 0.6 }); n.v[0] *= 0.25; n.v[2] *= 0.25; }
      const gy = w.height(np[0], np[2]); if (np[1] < gy + 0.05) { np[1] = gy + 0.05; if (!n.bumped) { n.bumped = true; const it1 = ITEMS[n.id] || {}; const met1 = it1.tool === 'gun' || /iron|steel|scrap|can|metal/.test(n.id); g.audio.play(met1 ? 'metalHit' : 'impactDirt', { at: np, vol: 1, max: 60 }); if (!met1) g.audio.play('thud', { at: np, vol: n.id === 'stone' ? 1 : 0.7, max: 60, rate: n.id === 'stone' ? 1.3 : 0.9 }); g.noise && g.noise(np, 30, 'impacto'); } /* primeira batida: som de impacto e os inimigos vêm ver */ if (Math.abs(n.v[1]) > 1.2 && n.bounce1) { const it0 = ITEMS[n.id] || {}; const met = it0.tool === 'gun' || it0.tool === 'axe' || it0.tool === 'pickaxe' || it0.tool === 'knife' || /iron|steel|scrap|can|metal/.test(n.id); g.audio.play(met ? 'metalHit' : 'impactDirt', { at: np, vol: Math.min(0.7, 0.15 + Math.abs(n.v[1]) * 0.06), max: 40 }); g.noise && g.noise(np, 8, 'objeto caindo'); } n.bounce1 = true; n.v[1] = Math.abs(n.v[1]) * 0.25; n.v[0] *= 0.5; n.v[2] *= 0.5; if (Math.hypot(...n.v) < 0.7) n.rest = true; }
      n.p = np; n.spin += dt * (6 + spd); if (n.life <= 0) n.rest = true;
      if (n.rest) { g.dropItem(n.id, 1, [n.p[0], n.p[1] + 0.3, n.p[2]]); n.done = true; } // fica no chão: pega com E
    }
    this.list = this.list.filter((n) => !n.done);
  }
  render(items, eye) { const g = this.g; if (!this.list.length) return; if (!g.gloot) return; for (const n of this.list) g.gloot.push(items, n.id, n.p[0], n.p[1] - 0.05, n.p[2], n.yaw + n.spin, 1, eye); }
  // ao salvar: o que ainda está no ar cai onde está (não some)
  flush() { for (const n of this.list) this.g.dropItem(n.id, 1, [n.p[0], n.p[1], n.p[2]]); this.list = []; }
}
