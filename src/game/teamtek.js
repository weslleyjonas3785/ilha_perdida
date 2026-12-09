// Territoritek: o dono chega perto e aperta E → upar para o nível 2 (área maior) e chamar amigos para a equipe pelo
// código de jogador. Quem está na equipe abre os baús e trancas, constrói, repara e mexe na base como se fosse o dono.
import { flagR } from './struct.js';
import { ITEMS } from './items.js';

export const TK_UP_COST = { scrap: 25, iron: 8, wood: 30 };
export class TeamTek {
  constructor(g) { this.g = g; this.key = 'teamtek';
    g.regInteract((p) => { const T = g.territory; if (!T || !g.build) return []; const me = T.me(), out = [];
      for (const f of g.build.pieces) { if (f.type !== 'flag' || Math.abs(f.x - p[0]) > 3 || Math.abs(f.z - p[2]) > 3) continue; const d = f.data || {}; if (d.owner !== me || !T.deployed(f)) continue;
        out.push({ x: f.x, y: f.y + 1.2, z: f.z, r: 2.6, prio: 3, label: `📡 Territoritek (nível ${d.lv >= 2 ? 2 : 1})`, use: () => this.menu(f) }); } return out; });
  }
  costTxt(c) { const I = (k) => (ITEMS[k] ? ITEMS[k].name : k); return Object.entries(c).map(([k, v]) => `${v} ${I(k)}`).join(', '); }
  menu(f) { const g = this.g, d = f.data = f.data || {}; const team = d.team || []; const lv = d.lv >= 2 ? 2 : 1;
    const head = `📡 <b>Territoritek — nível ${lv}</b> · área de ${flagR(f)} m<br><small class="muted">Equipe: ${team.length ? team.map((q) => q.replace(/^p/, '').toUpperCase()).join(', ') : 'só você'}</small>`;
    const opts = []; if (lv < 2) { const ok = g.inv.has(TK_UP_COST); opts.push([`⬆ Upar para nível 2 (área de 65 m)<br><small>${this.costTxt(TK_UP_COST)}</small>`, () => this.upgrade(f), ok ? null : 'Falta material: ' + this.costTxt(TK_UP_COST)]); }
    opts.push(['👥 Chamar para a equipe', () => this.invite(f)]); g.ui.choose(head, opts); }
  upgrade(f) { const g = this.g, d = f.data; if (d.lv >= 2) return; if (!g.inv.has(TK_UP_COST)) { g.ui.toast('Falta material: ' + this.costTxt(TK_UP_COST), 'warn'); return; }
    g.inv.pay(TK_UP_COST); d.lv = 2; g.audio.play('build', { at: [f.x, f.y, f.z] }); g.fx.burst([f.x, f.y + 2, f.z], 24, [6, 8, 9], 6, 0.4, 0.06, -3); g.player.doAction && g.player.doAction('chop', null, { faceCam: true, cost: 3 });
    g.ui.toast('📡 Territoritek no nível 2: a área da base agora tem 65 m de raio', 'ok'); g.net && g.net.onBuild && g.net.onBuild('data', f); }
  invite(f) { const g = this.g, d = f.data;
    g.ui.askText('👥 Código de jogador do amigo (ele vê no Menu do jogo → "Seu código de jogador"):', '', (v) => { const code = String(v || '').replace(/[^a-z0-9]/gi, '').toLowerCase(); if (code.length < 4) { g.ui.toast('Código inválido', 'warn'); return; }
      const id = 'p' + code; if (id === d.owner) { g.ui.toast('Esse é o seu próprio código', 'info'); return; } d.team = d.team || []; if (d.team.includes(id)) { g.ui.toast('Esse jogador já está na equipe', 'info'); return; }
      d.team.push(id); g.audio.play('click'); g.ui.toast(`👥 ${code.toUpperCase()} entrou na equipe: abre seus baús e trancas e constrói na sua área`, 'ok'); g.net && g.net.onBuild && g.net.onBuild('data', f);
      if (g.chat) g.chat.system(`👥 ${code.toUpperCase()} agora faz parte da sua equipe`); }); }
  // a equipe do jogador: dono e membros de todos os Territoriteks em que ele está
  teamOf(id) { const set = new Set(); for (const f of (this.g.build ? this.g.build.pieces : [])) { if (f.type !== 'flag' || !f.data) continue; const d = f.data, all = [d.owner, ...(d.team || [])]; if (all.includes(id)) for (const q of all) if (q) set.add(q); } set.delete(id); return set; }
}
