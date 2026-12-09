// Rádio (sucata + circuito + fios de cobre, bancada tecnológica). Na mão: F liga/desliga. Ligado (na mão ou na mochila),
// chia quando tem jogador ou NPC por perto (quanto mais perto, mais forte). O chiado sai do rádio: os outros jogadores
// perto de você também ouvem (os NPCs não).
import { MeshBuilder, M, hex } from '../engine/mesh.js';
const RANGE = 70;
export class Radio {
  constructor(g) { this.g = g; this.key = 'radio'; this.on = false; this._t = 0;
    const mb = new MeshBuilder(); const b = hex(0x2a2c30), gr = hex(0x6a6e74); mb.setColor(b, 0.5); mb.box(M(0, 0, 0), 0.08, 0.13, 0.04, b); mb.setColor(gr, 0.4); mb.box(M(0, 0.02, 0.021), 0.06, 0.05, 0.004, gr); mb.cylinder(M(0.025, 0.065, 0), 0.004, 0.003, 0.12, 5, b); g.tools.radio = g.renderer.createMesh(mb.build());
    g.regSave('radio', { save: () => ({ on: this.on }), load: (d) => { this.on = !!(d && d.on); } }); }
  wantsHand(h) { return h === 'radio'; }
  input(act) { const g = this.g; if (act.pin) { this.on = !this.on; g.audio.play('click', { vol: 0.8 }); g.ui.toast(this.on ? '📻 Rádio LIGADO — chia quando tem alguém por perto' : '📻 Rádio desligado', 'info'); if (this.on) this._t = 0; } }
  promptHtml() { return `<kbd>F</kbd>${this.on ? 'Desligar o rádio' : 'Ligar o rádio'}`; }
  // intensidade 0–1: alguém (NPC ou jogador) mais perto
  level() { const g = this.g, P = g.player.pos; let best = 1e9; for (const c of g.creatures.list) if (c.npc && !c.dead) best = Math.min(best, Math.hypot(c.pos[0] - P[0], c.pos[2] - P[2]));
    if (g.net && g.net.peers) for (const pr of g.net.peers.values()) { const p = pr.st && pr.st.p; if (p && !pr.st.d) best = Math.min(best, Math.hypot(p[0] - P[0], p[2] - P[2])); } return best > RANGE ? 0 : 1 - best / RANGE; }
  update(dt) { const g = this.g; if (!this.on) { this._stopV(); return; } if (g.countAll ? g.countAll('radio') < 1 : g.inv.count('radio') < 1) { this.on = false; this._stopV(); return; } if (g.player.dead || g.state !== 'playing') { this._stopV(); return; }
    const lv = this.level(), A = g.audio; const P = g.player.pos;
    if (A.samples && A.samples.radio_sinal) { /* interferência real em laço: mais forte quanto mais perto tiver jogador/NPC */ if (lv > 0 && !this._v) this._v = A.voice('radio_sinal', { loop: true, vol: 1 }); if (this._v) { this._v.mul = lv > 0 ? 0.2 + lv * 0.8 : 0; this._v.update(); if (lv <= 0) { this._v.stop(0.4); this._v = null; } } }
    this._t -= dt; if (lv <= 0 || this._t > 0) return; this._t = this._v ? 1.2 : 0.25 + (1 - lv) * 1.4 + Math.random() * 0.3;
    if (!this._v) A.play('static', { vol: 0.25 + lv * 0.75 }); if (g.net && g.net.mode) g.net.send({ to: 'all', t: 'sfxAt', n: 'static', p: [P[0], P[1] + 1, P[2]], v: 0.25 + lv * 0.75 }); }
  _stopV() { if (this._v) { this._v.stop(0.3); this._v = null; } }
}
