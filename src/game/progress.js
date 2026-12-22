// Nível e pontos de skill (aba "Skills" do Tab).
// Tudo o que se faz no jogo dá pontuação (coletar, fabricar, construir, abater, andar, sobreviver um dia, missões).
// Cada nível dá 1 ponto para distribuir (máx. 10 em cada):
//   peso: +5 kg sem ficar lento · sede/fome: a barra cai 6% mais devagar por ponto · vitalidade: sangra menos e regenera mais rápido
//   estamina: gasta 6% menos correndo e enche 8% mais rápido · sono: o cansaço sobe 6% mais devagar
import { CARRY_KG } from './items.js';

export const SKILLS = [
  ['peso', '⚖ Peso', 'Carrega mais peso sem cansar (+5 kg por ponto)'],
  ['sede', '💧 Sede', 'Mais resistência à sede (-6% de gasto por ponto)'],
  ['fome', '🍖 Fome', 'Mais resistência à fome (-6% de gasto por ponto)'],
  ['vit', '❤ Vitalidade', 'Sangra menos e se recupera mais rápido'],
  ['est', '🏃 Estamina', 'Cansa menos correndo e a estamina enche mais rápido'],
  ['sono', '🌙 Sono', 'Demora mais para sentir sono'],
];
const MAXP = 10;

export class Progress {
  constructor(g) { this.g = g; this.key = 'prog'; this.xp = 0; this.lv = 1; this.pts = 0; this.al = {}; for (const [k] of SKILLS) this.al[k] = 0; this._walk = 0; this._last = null;
    g.regSave && g.regSave('prog', { save: () => ({ xp: this.xp, lv: this.lv, pts: this.pts, al: this.al }), load: (s) => { if (!s) return; this.xp = s.xp || 0; this.lv = s.lv || 1; this.pts = s.pts || 0; for (const [k] of SKILLS) this.al[k] = (s.al && s.al[k]) || 0; } });
    this._hook(); }
  need(lv = this.lv) { return Math.round(120 * Math.pow(lv, 1.35)); }
  lvl(k) { return Math.min(MAXP, this.al[k] || 0); }
  // multiplicadores usados pelo jogo
  carryCap() { return CARRY_KG + 5 * this.lvl('peso'); }
  mul(k) { return 1 - 0.06 * this.lvl(k); } // sede / fome / sono / estamina (gasto)
  staminaRegen() { return 1 + 0.08 * this.lvl('est'); }
  bleedMul() { return 1 - 0.06 * this.lvl('vit'); }
  regenMul() { return 1 + 0.12 * this.lvl('vit'); }
  gain(n, why) { if (!(n > 0) || this.g.player.dead) return; this.xp += n; let up = 0; while (this.xp >= this.need()) { this.xp -= this.need(); this.lv++; this.pts++; up++; }
    if (up) { this.g.audio.play('skill'); this.g.ui.toast(`⬆ Nível ${this.lv}! +${up} ponto${up > 1 ? 's' : ''} de skill — Tab → Skills para distribuir`, 'ok'); if (this.g.ui.open === 'inv' && this.g.ui.curTab === 'prog') this.g.ui.refresh(); } }
  add(k) { if (this.pts <= 0 || this.lvl(k) >= MAXP) return; this.al[k]++; this.pts--; this.g.audio.play('ui'); this.g.ui.refresh(); }
  // de onde vem a pontuação: embrulha funções do jogo (coletar, fabricar, abater, construir…)
  _hook() { const g = this.g; const wrap = (name, fn) => { const o = g[name]; if (typeof o !== 'function') return; g[name] = function (...a) { const r = o.apply(this, a); try { fn(r, a); } catch (e) { /* ignora */ } return r; }; };
    wrap('give', (r, a) => { if (!a[2]) this.gain(1); });
    wrap('craft', () => this.gain(5));
    wrap('onCreatureKilled', (r, a) => { const c = a[0]; if (!c || c._plHitT == null || this.g.env.elapsed - c._plHitT > 30) return; /* morreu sozinho (queda, fome, raio, outro NPC/robô): não conta */ this.gain(c && c.def && (c.def.robot ? 18 : c.npc ? 22 : c.def.hostile ? 12 : 6)); });
    wrap('onNewDay', () => this.gain(30));
    if (g.build && typeof g.build.place === 'function') { const o = g.build.place.bind(g.build); g.build.place = (...a) => { const r = o(...a); if (r) this.gain(3); return r; }; }
    if (g.missions && typeof g.missions.deliver === 'function') { const o = g.missions.deliver.bind(g.missions); g.missions.deliver = (...a) => { const had = g.missions.cur; const r = o(...a); if (had && !g.missions.cur) this.gain(60); return r; }; } }
  update(dt) { const P = this.g.player; if (P.dead) return; if (this._last) { const d = Math.hypot(P.pos[0] - this._last[0], P.pos[2] - this._last[1]); if (d < 20) this._walk += d; } this._last = [P.pos[0], P.pos[2]]; if (this._walk >= 150) { this._walk -= 150; this.gain(2); } }
  renderPanel(box) { if (!box) return; const pct = Math.min(100, this.xp / this.need() * 100);
    let h = `<div class="prog"><div class="lvl"><span class="big">LV ${this.lv}</span><div style="flex:1"><div class="xpbar"><i style="width:${pct.toFixed(1)}%"></i></div><small class="muted">${Math.floor(this.xp)} / ${this.need()} pontos para o nível ${this.lv + 1} · coletar, fabricar, construir, abater, explorar, missões e sobreviver os dias dão pontos</small></div></div>
      <div class="pts">Pontos de skill para distribuir: ${this.pts}</div>`;
    for (const [k, name, desc] of SKILLS) { const n = this.lvl(k); h += `<div class="row"><div><b>${name}</b><br><small>${desc}</small></div><div class="pips">${Array.from({ length: MAXP }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div><div class="muted">${n}/${MAXP}</div><button class="itb" data-sk="${k}" ${this.pts > 0 && n < MAXP ? '' : 'disabled'}>+</button></div>`; }
    box.innerHTML = h + '</div>'; for (const b of box.querySelectorAll('[data-sk]')) b.onclick = () => this.add(b.dataset.sk); }
}
