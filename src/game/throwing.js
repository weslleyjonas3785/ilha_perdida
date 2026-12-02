// Arremesso de itens (G): coisas pequenas e armas. G ergue o item da mão; segurar o botão esquerdo enche a barra de força
// (o marcador vai e volta, como na granada); soltar arremessa. O item voa com gravidade, pode machucar quem acertar
// e fica no chão onde parar (pega com E). G de novo (ou trocar de item) abaixa sem jogar.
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
  // chamado todo quadro com as ações; devolve true quando o arremesso está ocupando o clique (arma e ferramenta não usam)
  input(act, dt, blocked) {
    const g = this.g, P = g.player, id = g.equip.hand;
    if (this.ready && (this.ready !== id || P.dead || P.swimming || P.ladder || P.fainted > 0 || g.vehicles.driving || g.build.mode)) this.cancel();
    if (blocked) { this.charge = null; return !!this.ready; }
    if (act.throwItem) {
      if (this.ready) { this.cancel(); g.ui.toast('Arremesso cancelado', 'info'); }
      else if (!id) g.ui.toast('Segure um item na mão (1–8) e aperte G para arremessar', 'info');
      else if (ITEMS[id] && ITEMS[id].tool === 'grenade') g.ui.toast('Granada: F puxa o pino e o botão esquerdo arremessa', 'info');
      else if (!canThrow(id)) g.ui.toast(`${ITEMS[id] ? ITEMS[id].name : 'Isso'} é grande demais para arremessar`, 'warn');
      else { this.ready = id; this.charge = null; this.waitRelease = !!act.throwHeld; g.audio.play('cloth', { vol: 0.5 }); g.ui.toast(`✋ ${ITEMS[id].name} erguido — segure o botão esquerdo para a força e solte para arremessar (G cancela)`, 'info'); }
    }
    if (!this.ready) return false;
    if (!act.throwHeld) this.waitRelease = false;
    if (act.throwHeld && !this.waitRelease && !this.charge && !P.anim.busy) this.charge = { t: 0 };
    if (this.charge) { if (act.throwHeld) this.charge.t += dt; else { const pw = this.power(); this.charge = null; P.anim.setOverlay(null, null, 0.05);
      if (!P.doAction(P.clips.throwGo ? 'throwGo' : 'throw', (n) => { if (n === 'release') this._throw(pw); }, { faceCam: true, speed: 1 })) this._throw(pw); } }
    return true;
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
      const gy = w.height(np[0], np[2]); if (np[1] < gy + 0.05) { np[1] = gy + 0.05; n.v[1] = Math.abs(n.v[1]) * 0.25; n.v[0] *= 0.5; n.v[2] *= 0.5; if (Math.hypot(...n.v) < 0.7) n.rest = true; }
      n.p = np; n.spin += dt * (6 + spd); if (n.life <= 0) n.rest = true;
      if (n.rest) { g.dropItem(n.id, 1, [n.p[0], n.p[1] + 0.3, n.p[2]]); n.done = true; } // fica no chão: pega com E
    }
    this.list = this.list.filter((n) => !n.done);
  }
  render(items, eye) { const g = this.g; if (!this.list.length) return; if (!g.gloot) return; for (const n of this.list) g.gloot.push(items, n.id, n.p[0], n.p[1] - 0.05, n.p[2], n.yaw + n.spin, 1, eye); }
  // ao salvar: o que ainda está no ar cai onde está (não some)
  flush() { for (const n of this.list) this.g.dropItem(n.id, 1, [n.p[0], n.p[1], n.p[2]]); this.list = []; }
}
