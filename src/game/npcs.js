// NPCs humanos: saqueadores em acampamentos espalhados pela ilha e soldados nas bases militares (fora da zona tóxica).
// Eles são criaturas (usam o mesmo sistema de dano, colisão e corpos), mas com IA própria: enxergam o jogador e os robôs,
// gritam quando avistam alguém, atiram (fuzil, pistola, escopeta) ou partem para cima (faca, machado, porrete), ouvem
// barulhos, ficam cegos com a granada de luz e não enxergam através da fumaça. Robôs e humanos brigam entre si.
import { mat4, quat, angleDiff, dampAngle, clamp } from '../engine/math.js';
import { WATER, TOXIC } from './world.js';
import { GUNS } from './weapons.js';
import { GunRig } from './gunrig.js';
const RIG_MODEL = { rifle: 'rifle', shotgun: 'shotgun', pistol: 'pistol' };

// visuais (paleta do personagem chibi): civis e militares das referências
export const NPC_LOOKS = {
  // sobreviventes de IA: roupas de jogador com mochila
  survivor: [
    { hair: 0x1e1410, hairStyle: 'curto', jacket: 0x2c3a52, shirt: 0xc8c2b4, pants: 0x34363c, shoes: 0x2a2420, vestCol: 0x5a4a32, humanArms: true },
    { sex: 'f', hair: 0x7a4a22, hairStyle: 'rabo', jacket: 0x6a2e2e, shirt: 0x2a2a2a, pants: 0x4a4a3a, shoes: 0x1e1e20, humanArms: true },
    { hair: 0x0e0e0e, hairStyle: 'curto', jacket: 0x3e4a2e, shirt: 0x3e4a2e, pants: 0x3a3226, shoes: 0x2a2018, vestCol: 0x2a2a24, hatKind: 'helmet', humanArms: true },
    { sex: 'f', hair: 0xc8a060, hairStyle: 'longo', jacket: 0x8a7a5a, shirt: 0xe0d8c8, pants: 0x2a3a5a, shoes: 0x4a3020, humanArms: true },
  ],
  // civis armados dos portos (homens e mulheres com roupa de trabalho)
  civarmed: [
    { sex: 'm', hair: 0x1e1410, hairStyle: 'curto', jacket: 0xe07a1a, shirt: 0x3a3a3c, pants: 0x2a3550, shoes: 0x2a2018, humanArms: true },
    { sex: 'f', hair: 0x3b2417, hairStyle: 'rabo', jacket: 0x2a4a6a, shirt: 0xd8d0c0, pants: 0x34363c, shoes: 0x1e1e20, humanArms: true },
    { sex: 'm', hair: 0x6b4426, hairStyle: 'espetado', jacket: 0xd8c030, shirt: 0x5a5a5e, pants: 0x3d4a2e, shoes: 0x3a2c22, hatKind: 'helmet', humanArms: true },
    { sex: 'f', hair: 0x120f0e, hairStyle: 'longo', jacket: 0x6a2e2e, shirt: 0x2a2a2a, pants: 0x4a3a2e, shoes: 0x2a2a2e, humanArms: true },
  ],
  merchant: [{ sex: 'm', hair: 0x2a1a10, hairStyle: 'curto', jacket: 0x2e5a3a, shirt: 0xe0c060, pants: 0x4a3a2a, shoes: 0x2a1e14, hatKind: 'straw', humanArms: true }, { sex: 'f', hair: 0x5a2a14, hairStyle: 'rabo', jacket: 0x7a2e5a, shirt: 0xe8e0d0, pants: 0x2e3a4a, shoes: 0x2a2020, humanArms: true }],
  arthur: [{ sex: 'm', hair: 0x8a8a86, hairStyle: 'curto', jacket: 0x7a5a32, shirt: 0xd8cfb8, pants: 0x3a4a5a, shoes: 0x3a2a1c, hatKind: 'straw', humanArms: true }], /* Arthur: jaqueta de couro e chapéu */
  helena: [{ sex: 'f', hair: 0x6a3a22, hairStyle: 'coque', jacket: 0x3a5a4a, shirt: 0xe8e0d0, pants: 0x2a2a34, shoes: 0x2a1c14, humanArms: true }], /* Helena: missões na Safe Norte */
  porter: [{ hair: 0x2a1a10, hairStyle: 'curto', jacket: 0x55603e, shirt: 0x4a5436, pants: 0x4e5636, shoes: 0x3a2c22, vestCol: 0x3c4428, hatKind: 'helmet', humanArms: true }],
  bandit: [
    { hair: 0x4a2a16, hairStyle: 'curto', jacket: 0xb02a26, shirt: 0xe2ddd0, pants: 0x3a5a8a, shoes: 0x5a3a22, humanArms: true }, // camisa xadrez vermelha e jeans
    { hair: 0x6a3a1e, hairStyle: 'longo', jacket: 0x55524c, shirt: 0x55524c, pants: 0x5a6a3a, shoes: 0x1e1e20, humanArms: true }, // regata cinza e calça cargo
    { hair: 0x2a1a10, hairStyle: 'curto', jacket: 0x4e5e3a, shirt: 0xd8d8d0, pants: 0x2a2c34, shoes: 0x24221e, humanArms: true }, // jaqueta verde
    { hair: 0x9a9a96, hairStyle: 'curto', jacket: 0xd8d4c8, shirt: 0xd8d4c8, pants: 0x6a4a2a, shoes: 0x4a3020, hatKind: 'straw', humanArms: true }, // velho de chapéu
  ],
  milsoldier: [
    { hair: 0x2a1a10, hairStyle: 'curto', jacket: 0x4e5a36, shirt: 0x4e5a36, pants: 0x4a5634, shoes: 0x24221e, vestCol: 0x3e4a2e, hatKind: 'helmet', humanArms: true }, // camuflado verde
    { hair: 0x1a1a1a, hairStyle: 'curto', jacket: 0x2a3450, shirt: 0x2a3450, pants: 0x262e44, shoes: 0x18181a, vestCol: 0x1e2436, hatKind: 'helmet', humanArms: true }, // tático azul
    { hair: 0x3a2a1a, hairStyle: 'curto', jacket: 0xb09a70, shirt: 0xb09a70, pants: 0xa08a62, shoes: 0x6a4a2a, vestCol: 0x8a7450, hatKind: 'helmet', humanArms: true }, // deserto
    { hair: 0x2a1a10, hairStyle: 'curto', jacket: 0x5a6a3a, shirt: 0x5a6a3a, pants: 0x4e5e34, shoes: 0x24221e, vestCol: 0x2e3424, humanArms: true }, // boina / mata
  ],
};
// armas: dano, cadência, alcance; corpo-a-corpo (melee) ou de fogo
export const NPC_WEAPONS = {
  rifle: { gun: true, dmg: 9, cd: 0.16, burst: 4, pause: 1.6, range: 45, acc: 0.55, sound: 'rifle', ammo: 'ammo555' },
  pistol: { gun: true, dmg: 8, cd: 0.7, burst: 1, pause: 0.9, range: 28, acc: 0.45, sound: 'pistol', ammo: 'ammo42' },
  shotgun: { gun: true, dmg: 22, cd: 1.2, burst: 1, pause: 1.2, range: 16, acc: 0.65, sound: 'shotgun', ammo: 'shells' },
  knife: { melee: true, dmg: 14, cd: 0.9, reach: 1.6 }, axe: { melee: true, dmg: 20, cd: 1.3, reach: 1.9 }, club: { melee: true, dmg: 15, cd: 1.1, reach: 1.8 },
};
const W = NPC_WEAPONS;
// a sentinela (mecha) da base militar é aliada dos soldados: um nunca mira, atira ou revida no outro
// zona tóxica: NPC só entra vestindo a roupa R.A.T (quem já está lá dentro pode sair)
export const hasSuit = (c) => !!(c && (c.suit || (c.loadout && (c.loadout.clothes || []).some((q) => q && q[0] === 'ratsuit'))));
export const milAlly = (a, b) => !!a && !!b && a !== 'player' && b !== 'player' && ((a.kind === 'mecha' && (b.kind === 'milsoldier' || b.garrison !== undefined)) || (b.kind === 'mecha' && (a.kind === 'milsoldier' || a.garrison !== undefined)));
const ITEM_OF = { rifle: 'rifle', pistol: 'pistol', shotgun: 'shotgun', knife: 'knife', axe: 'axe', club: null };

export class NPCManager {
  constructor(game) { this.g = game; this.timer = 0; this.blindFx = 0; this.weapons = NPC_WEAPONS; }
  // ---------- aparecimento: acampamentos e bases militares perto do jogador ----------
  populate(dt) {
    if (this.g.netClient) return;
    const g = this.g, w = g.world, p = g.simCenter ? g.simCenter() : g.player.pos, CM = g.creatures; this.timer -= dt; if (this.timer > 0) return; this.timer = 2;
    const groups = [];
    for (const c of w.camps) groups.push({ key: 'c' + c.id, x: c.x, z: c.z, r: 14, n: c.n, kind: 'bandit', home: c });
    // bases militares: uns 30 soldados armados (mais o mecha sentinela, nas criaturas); a base da zona tóxica é só de robôs
    for (const st of w.sites) if (st.kind === 'military' && !st.toxic) groups.push({ key: 'm' + st.id, x: st.x, z: st.z, r: st.r * 0.8, n: 30, kind: 'milsoldier', home: st, far: 200 });
    // patrulhas militares (4 soldados) em algumas cidades, rodando pelas ruas
    for (const st of w.sites) if (st.kind === 'city' && !st.toxic && st.N && (st.id * 7 + 3) % 10 < 5) groups.push({ key: 'p' + st.id, x: st.x, z: st.z, r: 6, n: 4, kind: 'milsoldier', home: st, far: 170, patrol: true });
    // portos: civis armados vigiando o pátio de contêineres e o navio
    for (const st of w.sites) if (st.kind === 'port') groups.push({ key: 'po' + st.id, x: st.x, z: st.z, r: st.r * 0.75, n: 10, kind: 'civarmed', home: st, far: 220 });
    // bunkers: soldados nas salas de dentro (a sala de entrada fica vazia)
    for (const b of w.bunk2 || []) groups.push({ key: 'bk' + b.id, x: b.cx, z: b.cz, r: 4, n: Math.min(24, b.npc.length + 1), kind: 'milsoldier', home: b, far: 190, pts: b.npc, y: b.y0 });
    for (const G of groups) { const d = Math.hypot(G.x - p[0], G.z - p[2]); if (d > (G.far || 175)) continue; const H = G.home;
      if ((H.npcRespawn || 0) > g.env.day) continue; if (H.npcRespawn && H.npcRespawn <= g.env.day) { H.npcRespawn = 0; H.npcDead = 0; }
      const alive = CM.list.filter((c) => c.group === G.key && !c.dead).length; const want = Math.max(0, Math.round(G.n * ((g.wcfg && g.wcfg.npcs) || 1)) - (H.npcDead || 0)); if (alive >= want) continue;
      let route = null, lead = null; if (G.patrol) { route = this.cityRoute(H); lead = CM.list.find((c) => c.group === G.key && !c.dead && c.patrolLead) || null; }
      for (let k = alive; k < want; k++) { const sp = route ? (lead ? [lead.pos[0], lead.pos[2]] : route[0]) : [G.x, G.z]; let c; if (G.pts) { const pt = G.pts[k % G.pts.length]; c = CM.spawnAt(G.kind, pt[0] + (Math.random() - 0.5), G.y, pt[1] + (Math.random() - 0.5)); if (c) { c.group = G.key; c.home = [pt[0], pt[1]]; c.homeR = 3; this._setup(c, G.kind); if (G.key.startsWith('bk')) { this.vestirNVG(c); c.bk = true; } } continue; } c = CM.spawnNear(G.kind, sp[0], sp[1], route ? 1 : 2, route ? 5 : G.r); if (!c) continue; c.group = G.key; c.home = [G.x, G.z]; c.homeR = G.r; this._setup(c, G.kind);
        if (route) { c.patrol = route; c.pi = 0; if (!lead) { lead = c; c.patrolLead = true; } else { c.leader = lead; c.slot = [[-1.6, -2], [1.6, -2], [0, -4]][(k - 1) % 3]; } c.homeR = 0; } } }
  }
  // rota de patrulha numa cidade: volta pela 2ª rua de dentro da grade (quadrado), no sentido horário
  cityRoute(st) { if (st._route) return st._route; const w = this.g.world, P = 44, q = st.half - P * (st.N > 6 ? 2 : 1); const pts = [[-q, -q], [q, -q], [q, q], [-q, q]].map(([a, b]) => w.cityW(st, a, b)); return (st._route = pts); }
  _setup(c, kind) {
    const r = Math.random(); c.looks = NPC_LOOKS[kind]; c.variant = c.variant ?? 0;
    if (kind === 'milsoldier' || kind === 'porter') c.weapon = r < 0.8 ? 'rifle' : r < 0.9 ? 'shotgun' : 'pistol';
    else if (kind === 'civarmed') c.weapon = r < 0.45 ? 'pistol' : r < 0.7 ? 'shotgun' : r < 0.85 ? 'rifle' : 'axe';
    else if (kind === 'survivor') c.weapon = r < 0.35 ? 'pistol' : r < 0.55 ? 'rifle' : r < 0.7 ? 'shotgun' : r < 0.85 ? 'axe' : 'knife';
    else c.weapon = r < 0.25 ? 'pistol' : r < 0.4 ? 'shotgun' : r < 0.55 ? 'rifle' : r < 0.72 ? 'knife' : r < 0.87 ? 'axe' : 'club';
    c.W = W[c.weapon]; c.burst = 0; c.fireCd = 1 + Math.random(); c.voice = 130 + Math.random() * 90; c.state = 'wander'; c.timer = Math.random() * 3; c.npc = true;
    c.loadout = this._loadout(c, kind);
    if ((kind === 'bandit' || kind === 'civarmed') && Math.random() < 0.06) this.vestirRAT(c); // de vez em quando um NPC anda com a roupa R.A.T
  }
  // NPC vestindo a roupa R.A.T: é o único jeito de um humano entrar na zona tóxica
  vestirRAT(c) { if (!c || c.suit) return; c.suit = true; const m = this.g.creatures.assets.meshes.npcRat; if (m) c.mesh = m; if (c.loadout && !(c.loadout.clothes || []).some((q) => q[0] === 'ratsuit')) c.loadout.clothes.push(['ratsuit', 1]); }
  /* NPC do bunker: óculos de visão noturna (enxerga no breu; o óculos cai no loot) */
  vestirNVG(c) { if (!c || c.nvg) return; c.nvg = true; const mv = this.g.creatures.assets.meshes.milsoldierNVG; if (mv) c.mesh = mv[(c.variant || 0) % mv.length]; if (c.loadout) { c.loadout.clothes = (c.loadout.clothes || []).filter((q) => q[0] !== 'milhelmet'); c.loadout.clothes.push(['nvg', 1]); } }
  _loadout(c, kind) { // o que fica no chão quando o corpo é picotado (ou revistado)
    const out = { weapon: [], pack: null, clothes: [], misc: [] }; const it = ITEM_OF[c.weapon]; if (it) out.weapon.push([it, 1]); const w = W[c.weapon]; if (w.ammo) out.weapon.push([w.ammo, 6 + Math.floor(Math.random() * 14)]);
    if (kind === 'milsoldier' || kind === 'porter') { out.clothes.push(['milshirt', 1], ['milpants', 1]); if (Math.random() < 0.5) out.clothes.push(['milboots', 1]); if (Math.random() < 0.4) out.clothes.push(['milhelmet', 1]); if (Math.random() < 0.3) out.clothes.push(['vest', 1]); }
    else { out.clothes.push(['shirt', 1], ['pants', 1]); if (Math.random() < 0.3) out.clothes.push(['leatherboots', 1]); }
    if (Math.random() < 0.55) out.pack = Math.random() < 0.6 ? 'pack_small' : 'pack_medium';
    const R = Math.random; if (R() < 0.5) out.misc.push(['canned', 1]); if (R() < 0.5) out.misc.push(['water', 1]); if (R() < 0.35) out.misc.push(['bandage', 1 + Math.floor(R() * 2)]); if (kind === 'milsoldier' && R() < 0.3) out.misc.push([['gren_he', 'hg_frag', 'hg_flash', 'hg_smoke'][Math.floor(R() * 4)], 1]);
    if (kind === 'porter' && R() < 0.3) { const ci = this.g.issueCard ? this.g.issueCard() : -1; if (ci >= 0) out.misc.push(['bkcard' + ci, 1]); } /* só existe 1 cartão de cada bunker a cada 4 h reais */ // o carregador da mochila: 30% de levar o cartão de um bunker
    return out; }
  // ---------- percepção ----------
  _visible(c, tp, maxD, lookYaw) {
    if (this.g.inSmoke && this.g.inSmoke(tp)) return false; /* dentro da fumaça da granada ninguém vê */
    const g = this.g, d = Math.hypot(tp[0] - c.pos[0], tp[2] - c.pos[2]); if (d > maxD) return false;
    if (lookYaw !== null && d > 3 && Math.abs(angleDiff(c.yaw, Math.atan2(tp[0] - c.pos[0], tp[2] - c.pos[2]))) > 1.35) return false;
    if (g.smokeBlocks && g.smokeBlocks([c.pos[0], c.pos[1] + 1.5, c.pos[2]], [tp[0], tp[1] + 1.3, tp[2]])) return false;
    if (tp === g.player.pos && g.roofBlocks && g.roofBlocks([c.pos[0], c.pos[1] + 1.55, c.pos[2]])) return false; /* você debaixo do teto, ele lá em cima de fora */
    return g.physics.rayFree([c.pos[0], c.pos[1] + 1.55, c.pos[2]], [tp[0], tp[1] + 1.3, tp[2]], 0.05) > 0.97;
  }
  // chamado pelo CreatureManager para cada NPC vivo
  think(c, dt, dist) {
    const g = this.g, P = g.player, CM = g.creatures, C = c.clips, w = g.world, def = c.def; if (!c.W) this._setup(c, c.kind);
    if (c.convoy && g.convoys && !(c.fainted > 0) && g.convoys.think(c, dt, dist)) return;
    // humano sem a roupa R.A.T dentro da névoa tóxica: perde vida e sai correndo para fora
    if (!def.robot && !hasSuit(c) && !c.dead && w.toxicAt(c.pos[0], c.pos[2]) > 0) { c.toxT = (c.toxT || 0) + dt; if (c.toxT > 0.5) { c.toxT = 0; CM.damage(c, 2.5 * (1 + w.toxicAt(c.pos[0], c.pos[2]) * 2), 0, 'npc'); if (dist < 30) g.audio.play('cough', { at: c.pos }); }
      if (!c.target && !c.surv) { const dx = c.pos[0] - TOXIC.x, dz = c.pos[2] - TOXIC.z, L = Math.hypot(dx, dz) || 1; this._move(c, dt, def.run, Math.atan2(dx / L, dz / L), dist); return; } }
    // desmaiado: caído de bruços até acordar
    if (c.fainted > 0) { c.fainted -= dt; if (c.fainted <= 0) { c.fainted = 0; c.anim.play(C.idle, 0.6); c.state = 'search'; c.lastSeen = P.invis ? [c.pos[0], c.pos[2]] : [P.pos[0], P.pos[2]]; c.timer = 10; } c.anim.update && 0; return; }
    if (c.gore && g.gore && g.gore.npcThink(c, dt)) { c.fireCd -= dt; return; } // perdeu braço/perna: caído gritando, depois amarra o toco
    c.timer -= dt; c.fireCd -= dt; c.attackCd = Math.max(0, c.attackCd - dt); c.shoutCd = (c.shoutCd || 0) - dt; c.scanT = (c.scanT || 0) - dt;
    // cego pela granada de luz: braço no rosto, parado
    if ((c.blindT || 0) > 0) { c.blindT -= dt; if (!c.anim.action || c.anim.action.clip !== C.block) c.anim.playAction(C.block, { mask: C.masks.upper, fadeIn: 0.08, fadeOut: 0.2 }); this._move(c, dt, 0, null, dist); return; }
    // alvos: jogador e robôs à vista
    const detect = def.detect * (c.bk ? 1.45 : 1) * (P.crouch ? 0.55 : 1) * (P.cover ? 0.6 : 1) * (P.inShrub ? (P.crouch || P.prone ? 0.3 : 0.55) : 1) * (g.env.isNight && !c.nvg ? 0.6 : 1);
    if (c.scanT <= 0) { c.scanT = 0.25 + Math.random() * 0.15; const engaged = !!c.target || c.state === 'cover';
      const pv = !P.dead && !P.sleeping && !P.invis && !(P.seat && P.seat.hidden && dist > 6) && this._visible(c, P.pos, engaged ? detect * 1.3 : detect, engaged ? null : c.yaw);
      let best = pv ? { t: 'player', d: dist } : null;
      for (const r of CM.list) { if (r.dead || !r.def.robot || r.def.hostile === false && !(r.angry > 0)) continue; if (r.kind === 'wasp' || r.kind === 'butterfly') continue; if (r.kind === 'mecha' && (c.kind === 'milsoldier' || c.garrison !== undefined)) continue; /* a sentinela da base é aliada dos militares */ const d = Math.hypot(r.pos[0] - c.pos[0], r.pos[2] - c.pos[2]); if (d > 45 || (best && d > best.d)) continue;
        if (this._visible(c, r.pos, 45, engaged ? null : c.yaw)) best = { t: r, d }; }
      // Andarilhos x militares (e Andarilhos rivais): trocam tiro quando se veem; Andarilho agachado é bem mais difícil de notar
      const milC = c.kind === 'milsoldier' || c.garrison !== undefined; /* Andarilho age como um jogador: briga com qualquer NPC (soldado, saqueador, civil armado, carregador) e com Andarilhos de outro clã; e todos os NPCs revidam contra os Andarilhos */ for (const r of CM.list) { if (r === c || r.dead || !r.def.human || r.avatar || r.kind === 'arthur' || r.def.hostile === false) continue; const foe = c.surv ? (!r.surv || r.surv.clan !== c.surv.clan) : !!r.surv; if (!foe) continue;
        const d = Math.hypot(r.pos[0] - c.pos[0], r.pos[2] - c.pos[2]); const rng = (r.sneak ? 0.35 : 1) * (g.env.isNight ? 0.7 : 1) * (engaged ? 60 : 45); if (d > rng || (best && d > best.d)) continue; if (this._visible(c, r.pos, rng, engaged ? null : c.yaw)) best = { t: r, d }; }
      if (best) { const first = !c.target; c.target = best.t; c.lostT = 0;
        if (first && c.shoutCd <= 0) { c.shoutCd = 6; g.audio.play('shout', { at: c.pos, f0: c.voice, vol: 1, max: 70 }); this._alertGroup(c, best.t === 'player' ? P.pos : best.t.pos); } }
      else if (c.target === 'player' && P.invis) { c.target = null; c.lostT = 0; c.lastSeen = [c.pos[0], c.pos[2]]; c.state = 'search'; c.timer = 3; } /* invisível: perde você na hora, sem saber para onde foi */
      else if (c.target) { c.lostT = (c.lostT || 0) + 0.3; if (c.lostT > 1.5) { c.lastSeen = c.target === 'player' ? [P.pos[0], P.pos[2]] : [c.target.pos[0], c.target.pos[2]]; c.target = null; c.state = 'search'; c.timer = 10; } } }
    if (c.target && c.target !== 'player' && (c.target.dead || milAlly(c, c.target))) c.target = null;
    if (c.target === 'player' && P.dead) c.target = null;
    // sobrevivente de IA sem briga (ou dirigindo): vive a rotina de jogador (saquear, caçar, pescar, base, invadir)
    if (c.surv && g.survivors && (c.inVeh || !c.target) && g.survivors.think(c, dt, dist)) return;
    let speed = 0, face = null;
    if (c.target) {
      const T = c.target === 'player' ? P.pos : c.target.pos; const d = Math.hypot(T[0] - c.pos[0], T[2] - c.pos[2]); const ang = Math.atan2(T[0] - c.pos[0], T[2] - c.pos[2]); face = ang;
      if (c.W.gun) {
        if (d > c.W.range * 0.8) speed = def.run; else if (d < 6) { speed = -def.walk; } else if (Math.sin(g.env.elapsed * 0.7 + c.uid) > 0.6) speed = 0.01; // pequenas pausas
        if (c.coverPt && (c.coverUntil || 0) > g.env.elapsed) { const dc = Math.hypot(c.coverPt[0] - c.pos[0], c.coverPt[1] - c.pos[2]); if (dc > 1) { speed = def.run; face = Math.atan2(c.coverPt[0] - c.pos[0], c.coverPt[1] - c.pos[2]); } else speed = 0; } /* correndo pra cobertura / atirando de lá */
        else if (c.coverPt && d < c.W.range * 0.95 && Math.hypot(c.coverPt[0] - c.pos[0], c.coverPt[1] - c.pos[2]) < 1.5) speed = 0; /* atira da posição de cobertura */
        if (d < c.W.range && Math.abs(angleDiff(c.yaw, ang)) < 0.35 && c.fireCd <= 0) this._fire(c, T, d);
        c.anim.playAction && (!c.anim.action || c.anim.action.clip !== (c.weapon === 'pistol' ? C.pistolAim : C.rifleAim)) && C.rifleAim && c.anim.playAction(c.weapon === 'pistol' ? C.pistolAim : C.rifleAim, { mask: C.masks.upper, fadeIn: 0.15, fadeOut: 0.2 });
      } else {
        speed = d > c.W.reach ? def.run : 0;
        if (d < c.W.reach + 0.3 && c.attackCd <= 0) { c.attackCd = c.W.cd; const clip = c.weapon === 'knife' ? C.thrust || C.punch : c.weapon === 'axe' ? C.chop : C.punch; c.anim.playAction(clip, { mask: C.masks.upper, fadeIn: 0.05, fadeOut: 0.15 });
          setTimeout(() => { if (c.dead) return; const T2 = c.target === 'player' ? P.pos : c.target && c.target.pos; if (!T2) return; if (Math.hypot(T2[0] - c.pos[0], T2[2] - c.pos[2]) < c.W.reach + 0.5) { if (c.target === 'player') g.playerHit(c.W.dmg, c); else this.hitRobot(c.target, c.W.dmg, c); g.audio.play('hit', { at: c.pos }); } }, 280); }
      }
      c.state = 'chase';
    } else if (c.state === 'cover' && c.coverPt) { const d = Math.hypot(c.coverPt[0] - c.pos[0], c.coverPt[1] - c.pos[2]); if (d > 0.9) { face = Math.atan2(c.coverPt[0] - c.pos[0], c.coverPt[1] - c.pos[2]); speed = def.run; } else { speed = 0; c.sneak = true; if (c.threat) face = Math.atan2(c.threat[0] - c.pos[0], c.threat[1] - c.pos[2]); }
      if (c.timer <= 0) { c.state = 'search'; c.timer = 8; c.coverPt = null; c.sneak = false; } /* escondido atrás de algo, agachado, olhando para onde veio o tiro */
    } else if (c.state === 'search' && c.lastSeen) { const d = Math.hypot(c.lastSeen[0] - c.pos[0], c.lastSeen[1] - c.pos[2]); face = Math.atan2(c.lastSeen[0] - c.pos[0], c.lastSeen[1] - c.pos[2]); speed = d > 2 ? def.walk * 1.8 : 0; if (c.timer <= 0 || d <= 2 && c.timer < 6) { c.state = 'wander'; c.lastSeen = null; } }
    else { // ronda perto do acampamento/base
      if (c.anim.action && (c.anim.action.clip === C.rifleAim || c.anim.action.clip === C.pistolAim)) c.anim.stopAction && c.anim.stopAction(0.3);
      if (c.patrol) { // patrulha: o líder anda pela rota; os outros seguem em formação atrás dele
        if (c.leader && (c.leader.dead || !this.g.creatures.list.includes(c.leader))) { c.leader = null; c.patrolLead = true; }
        if (c.leader) { const L = c.leader, cy = Math.cos(L.yaw), sy = Math.sin(L.yaw); const gx = L.pos[0] + c.slot[0] * cy + c.slot[1] * sy, gz = L.pos[2] - c.slot[0] * sy + c.slot[1] * cy; const d = Math.hypot(gx - c.pos[0], gz - c.pos[2]); if (d > 0.8) { face = Math.atan2(gx - c.pos[0], gz - c.pos[2]); speed = d > 4 ? def.walk * 1.8 : def.walk; } else face = L.yaw; }
        else { const t = c.patrol[c.pi % c.patrol.length]; const d = Math.hypot(t[0] - c.pos[0], t[1] - c.pos[2]); if (d < 3) c.pi++; face = Math.atan2(t[0] - c.pos[0], t[1] - c.pos[2]); speed = def.walk * 0.9; }
        this._move(c, dt, speed, face, dist); return; }
      const H = c.home || c.origin; if (!c.goal || c.timer <= 0) { const a = Math.random() * 6.28, rr = Math.random() * (c.homeR || 12); c.goal = [H[0] + Math.cos(a) * rr, H[1] + Math.sin(a) * rr]; c.timer = 4 + Math.random() * 8; c.idle = Math.random() < 0.45; }
      if (!c.idle) { const d = Math.hypot(c.goal[0] - c.pos[0], c.goal[1] - c.pos[2]); if (d > 1) { face = Math.atan2(c.goal[0] - c.pos[0], c.goal[1] - c.pos[2]); speed = def.walk; } } }
    this._move(c, dt, speed, face, dist);
  }
  _alertGroup(c, at) { for (const o of this.g.creatures.list) if (o !== c && o.npc && !o.dead && !o.target && (Math.hypot(o.pos[0] - c.pos[0], o.pos[2] - c.pos[2]) < 45 || (c.bk && o.group === c.group))) { /* bunker: o alarme vai para todos lá dentro */ o.state = 'search'; o.lastSeen = [at[0], at[2]]; o.timer = 12; } }
  // barulho (passos, tiros, granada barulhenta…): NPCs perto vão ver o que foi
  hear(pos, radius) { for (const o of this.g.creatures.list) if (o.npc && !o.dead && !o.target && !(o.fainted > 0) && Math.hypot(o.pos[0] - pos[0], o.pos[2] - pos[2]) < radius) { o.lastSeen = [pos[0], pos[2]]; if (o.W && o.W.gun && !o.avatar && !o.surv && this._seekCover(o, pos)) continue; if (o.state === 'cover') continue; o.state = 'search'; o.timer = 10; } }
  // ouviu tiro: corre para trás de alguma coisa (árvore, parede, carro, pedra) entre ele e o tiro, agacha e atira de lá
  _takeCover(o, th) { const st = o.state, tg = o.target; if (this._seekCover(o, th)) { o.coverUntil = this.g.env.elapsed + 14; o.state = st === 'cover' ? 'chase' : st; o.target = tg; } } /* levou tiro no meio da troca: corre pra trás de algo e continua atirando de lá */
  _seekCover(o, th) { const g = this.g, ph = g.physics; if (o.state === 'cover' && o.coverPt && (o.timer || 0) > 3) return true; let best = null, bs = 1e9; const ty = (th[1] ?? g.world.height(th[0], th[2])) + 1.3;
    for (let k = 0; k < 14; k++) { const a = Math.random() * 6.283, d = 2.5 + Math.random() * 9; const x = o.pos[0] + Math.sin(a) * d, z = o.pos[2] + Math.cos(a) * d; const y = g.world.height(x, z); if (y < 0.4) continue;
      if (Math.hypot(x - th[0], z - th[2]) < Math.hypot(o.pos[0] - th[0], o.pos[2] - th[2]) - 6) continue; /* não corre na direção do tiro */
      const f = ph.rayFree([th[0], ty, th[2]], [x, y + 0.8, z], 0.05); if (f > 0.97) continue; const sc = d + (f > 0.9 ? 6 : 0); if (sc < bs) { bs = sc; best = [x, z]; } }
    if (!best) return false; o.coverPt = best; o.threat = [th[0], th[2]]; o.state = 'cover'; o.timer = 14; o.sneak = true; if ((o.shoutCd || 0) <= 0) { o.shoutCd = 6; this.g.audio.play('shout', { at: o.pos, f0: o.voice, vol: 0.8, max: 60 }); } return true; }
  blind(c, t) { c.blindT = Math.max(c.blindT || 0, t); c.target = null; c.state = 'search'; c.timer = t + 4; }
  _fire(c, T, d) {
    const g = this.g, P = g.player, Wp = c.W; c.burst++; if (c.burst >= Wp.burst) { c.burst = 0; c.fireCd = Wp.pause + Math.random() * 0.6; } else c.fireCd = Wp.cd; if (c.bk) c.fireCd *= 0.7; /* bunker: atiram mais rápido */ if (c.armLost) c.fireCd *= 1.4; /* um braço só */
    const mz = this.muzzle(c); c._recoil = 1; const isP = c.target === 'player'; const moving = isP ? Math.hypot(P.vel[0], P.vel[2]) > 2 : (c.target.speed || 0) > 1;
    const smk = g.smokeBlocks && g.smokeBlocks(mz, [T[0], T[1] + 1.2, T[2]]) ? 0.1 : 1; let hit = Math.random() < (isP ? 0.6 * (d > Wp.range * 1.3 ? 0.5 : 1) * smk /* no jogador: 60% de acerto (metade disso bem longe ou na fumaça) */ : Wp.acc * clamp(1.15 - d / (Wp.range * 1.3), 0.2, 1) * (moving ? 0.7 : 1) * smk);
    // a bala não atravessa parede, árvore, pedra, carro nem construção: precisa de linha livre até o corpo (no cover só a cabeça aparece)
    if (hit) { const yy = isP ? (P.inCover ? [0.95] : P.crouch ? [0.8, 1.05] : [1.2, 1.55, 0.7]) : [0.8]; let free = false; for (const y of yy) if (g.physics.rayFree(mz, [T[0], T[1] + y, T[2]], 0.02, null, { seeGlass: true }) > 0.985) { free = true; break; } if (!free) hit = false; if (hit && g.physics.rayFree([c.pos[0], mz[1], c.pos[2]], mz, 0.02, null, { seeGlass: true }) < 0.98) hit = false; /* cano atravessando a parede (NPC encostado do lado de fora) não vale */ }
    const aim = [T[0] + (hit ? 0 : (Math.random() - 0.5) * 2.5), T[1] + (isP ? 1.2 : 0.8) + (hit ? 0 : (Math.random() - 0.3) * 1.5), T[2] + (hit ? 0 : (Math.random() - 0.5) * 2.5)];
    /* o traço da bala para na primeira coisa sólida do caminho (parede, construção, árvore, pedra, carro) */ { const dx = aim[0] - mz[0], dy = aim[1] - mz[1], dz = aim[2] - mz[2], L = Math.hypot(dx, dy, dz) || 1; if (!hit && g.guns && g.guns._worldTrace) { g.guns._dryTrace = true; let h = null; try { h = g.guns._worldTrace(mz, [dx / L, dy / L, dz / L], L); } catch (e) { h = null; } g.guns._dryTrace = false; if (h && h.p) { aim[0] = h.p[0]; aim[1] = h.p[1]; aim[2] = h.p[2]; } } }
    g.fx.tracer(mz, aim); g.fx.burst(mz, 3, [3, 2, 1], 1.5, 0.08, 0.03, 0); g.audio.play(Wp.sound, { at: c.pos, vol: 0.9, max: 160 }); if (!hit && g.envBulletHit && Math.hypot(aim[0] - P.pos[0], aim[2] - P.pos[2]) < 120) g.envBulletHit(mz, aim, Wp.dmg); // errou/bloqueado: a bala bate na parede, construção ou carro no caminho
    if (g.noise) g.noise(c.pos, 70, 'tiro', c);
    const VD = isP && g.vehicles && g.vehicles.driving; if (hit && VD && !VD.wrecked && Math.random() < 0.45) { /* você dirigindo: parte dos tiros acerta o veículo — e às vezes o pneu */ const V = g.vehicles, W = V._wheelPos(VD), Tv = VD.type === 'moto' ? 0.33 : 0.38; let pt; if (Math.random() < 0.4) { const w = W[Math.floor(Math.random() * W.length)]; pt = V.toW(VD, w[0], Tv * 0.9, w[1]); } else pt = V.toW(VD, (Math.random() - 0.5) * 1.4, 0.8, (Math.random() - 0.5) * 2.5); V.shot(VD, pt, Wp.dmg); return; }
    if (hit) { if (isP) g.playerHit(Wp.dmg * (c.weapon === 'shotgun' && d > 9 ? 0.5 : 1), c, { ranged: true, sure: true }); else this.hitRobot(c.target, Wp.dmg * 1.4, c); }
  }
  // empunhadura com as duas mãos (mesma IK do jogador): mão direita no punho, esquerda no guarda-mão; mira no alvo
  rigStep(c, dt) {
    const g = this.g; if (!c.npc || !c.W || !c.W.gun || c.dead || c.fainted > 0 || !RIG_MODEL[c.weapon]) { c._rigOn = false; return; }
    const e = g.cam && g.cam.eye; if (e && Math.hypot(c.pos[0] - e[0], c.pos[2] - e[2]) > 95) { c._rigOn = false; return; }
    if (!c._rig) { const prx = { assets: { skel: c.skel }, toolModel: mat4.create(), game: g }; Object.defineProperties(prx, { anim: { get: () => c.anim }, model: { get: () => c.model }, pos: { get: () => c.pos } }); c._rigP = prx; c._rig = new GunRig(prx); }
    const T = c.target === 'player' ? g.player.pos : c.target && c.target.pos ? c.target.pos : null; const aim = !!T && !(c.blindT > 0);
    c._aimT = clamp((c._aimT || 0) + (aim ? dt / 0.25 : -dt / 0.4), 0, 1); c._recoil = Math.max(0, (c._recoil || 0) - dt * 6);
    let pitch = 0.15; if (T) { const d = Math.hypot(T[0] - c.pos[0], T[2] - c.pos[2]) || 1; const ty = T[1] + (c.target === 'player' ? 1.1 : 0.8); pitch = clamp(Math.atan2(c.pos[1] + (c.mount ? 0.95 : 1.45) - ty, d), -1, 1.1); }
    c._rig.set({ active: true, model: RIG_MODEL[c.weapon], aimT: c._aimT, pitch, recoil: c._recoil, sprint: (c.speed || 0) > 3.5 && !aim, reload: null });
    c._rigOn = c._rig.apply(dt);
  }
  // androides com arma (caçador: fuzil, soldado: submetralhadora) seguram com as duas mãos, igual aos NPCs: a arma está presa na mão direita,
  // a IK leva a mão direita ao punho e a esquerda ao guarda-mão, e o corpo aponta para o alvo
  robotRig(c, dt) {
    const g = this.g; if (c.dead || c.fainted > 0 || !c.skel || c.skel.index.upperArmL === undefined) { c._rigOn = false; return; }
    const e = g.cam && g.cam.eye; if (e && Math.hypot(c.pos[0] - e[0], c.pos[2] - e[2]) > 90) { c._rigOn = false; return; }
    if (!c._rig) { const prx = { assets: { skel: c.skel }, toolModel: mat4.create(), game: g }; Object.defineProperties(prx, { anim: { get: () => c.anim }, model: { get: () => c.model }, pos: { get: () => c.pos } }); c._rigP = prx; c._rig = new GunRig(prx); }
    const P = g.player; const eng = !P.dead && (c.state === 'chase' || c.state === 'attack' || c.state === 'shoot' || c.state === 'cover' || c.state === 'alarm' || (c.alerted || 0) > 0) && Math.hypot(P.pos[0] - c.pos[0], P.pos[2] - c.pos[2]) < 45;
    c._aimT = clamp((c._aimT || 0) + (eng ? dt / 0.3 : -dt / 0.5), 0, 1); c._recoil = Math.max(0, (c._recoil || 0) - dt * 6);
    let pitch = 0.15; if (eng) { const d = Math.hypot(P.pos[0] - c.pos[0], P.pos[2] - c.pos[2]) || 1; pitch = clamp(Math.atan2(c.pos[1] + 1.45 * (c.def.scale || 1) - (P.pos[1] + 1.1), d), -1, 1.1); }
    c._rig.set({ active: true, model: 'rifle', aimT: c._aimT, pitch, recoil: c._recoil, sprint: (c.speed || 0) > 3.5 && !eng, reload: null });
    c._rigOn = c._rig.apply(dt);
  }
  muzzle(c) { if (c._rigOn && c._rigP && GUNS[c.weapon]) return mat4.transformPoint(c._rigP.toolModel, GUNS[c.weapon].muzzle); const I = c.skel.index; const m = mat4.mul(mat4.create(), c.model, c.anim.world[I.handR]); const h = mat4.transformPoint(m, [0, -0.1, 0]); return [h[0] + Math.sin(c.yaw) * 0.6, h[1] + 0.05, h[2] + Math.cos(c.yaw) * 0.6]; }
  hitRobot(r, dmg, src) { if (milAlly(r, src)) return; const CM = this.g.creatures, st = r.state, ls = r.lastSeen; CM.damage(r, dmg, Math.atan2(r.pos[0] - src.pos[0], r.pos[2] - src.pos[2]), 'npc'); if (!r.dead) { r.state = st === 'wander' || st === 'return' ? 'wander' : st; r.lastSeen = ls; if (!(r.npcFoe && !r.npcFoe.dead && r.focusNpc)) r.npcFoe = src; /* já focado em alguém: continua nele até matar */ if (r.def.human && src && src.def && !r.target) { r.target = src; r.lostT = 0; r.sneak = false; } } }
  // movimento com desvio de obstáculos (mesma lógica das criaturas) e animação de andar/correr
  _move(c, dt, speed, face, dist) {
    const g = this.g, w = g.world, def = c.def, C = c.clips; if (face !== null) c.yaw = dampAngle(c.yaw, face, 7, dt); if (c.legLost) { speed = 0; } /* sem perna: atira agachado, parado */
    let mv = Math.abs(speed); const back = speed < 0; let yaw = back ? c.yaw + Math.PI : c.yaw;
    const noTox = !c.def.robot && !hasSuit(c) && !(w.toxicAt(c.pos[0], c.pos[2]) > 0);
    if (mv > 0.02) { const blocked = (yw) => { const x = c.pos[0] + Math.sin(yw) * 1.2, z = c.pos[2] + Math.cos(yw) * 1.2; if (w.height(x, z) < WATER + 0.4 || w.normal(x, z)[1] < 0.6) return true; if (noTox && w.toxicAt(x, z) > 0) return true; for (const k of g.physics.query(x, z, 1)) if (!k.dyn && !k.ghost && !k.camOnly && k.y1 > c.pos[1] + 0.5 && k.y0 < c.pos[1] + 1.2 && g.physics.insideXZ(k, x, z, def.radius * 0.8)) return true; return false; };
      if (blocked(yaw)) { let ok = false; for (const off of [0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) if (!blocked(yaw + off)) { yaw += off; ok = true; break; } if (!ok) mv = 0; if (face === null) c.yaw = dampAngle(c.yaw, back ? yaw - Math.PI : yaw, 8, dt); }
      c.collider.ghost = true; const n = Math.max(1, Math.ceil(mv * dt / 0.12)); for (let k = 0; k < n; k++) { c.pos[0] += Math.sin(yaw) * mv * dt / n; c.pos[2] += Math.cos(yaw) * mv * dt / n; g.physics.resolve(c.pos, def.radius, 1.3, 0.6); } c.collider.ghost = false; }
    const [gy] = g.physics.ground(c.pos[0], c.pos[2], def.radius * 0.5, c.pos[1] + 0.3, 0.6); c.pos[1] += (gy - c.pos[1]) * Math.min(1, 15 * dt);
    const P = g.player, dpx = c.pos[0] - P.pos[0], dpz = c.pos[2] - P.pos[2], dp = Math.hypot(dpx, dpz), minD = def.radius + 0.36; if (dp < minD && dp > 1e-3) { c.pos[0] += dpx / dp * (minD - dp); c.pos[2] += dpz / dp * (minD - dp); }
    c.speed = mv; c.collider.x = c.pos[0]; c.collider.z = c.pos[2]; c.collider.y0 = c.pos[1]; c.collider.y1 = c.pos[1] + 1.7;
    // passos (som posicional e barulho para os outros)
    if (mv > 0.5 && dist < 40) { c.stepT = (c.stepT || 0) - dt * mv / 1.6; if (c.stepT <= 0) { c.stepT = 0.45; g.audio.play('step', { at: c.pos, surface: 'grass', vol: mv > 3 ? 0.9 : 0.5, max: 30 }); } }
    const sn = (c.legLost || (c.sneak && !c.target)) && C.crouchWalk; const clip = sn ? (mv > 0.1 ? C.crouchWalk : C.crouchIdle) : mv > def.walk * 1.5 ? C.run : mv > 0.1 ? C.walk : C.idle; const sp = mv > def.walk * 1.5 ? mv / 4.3 : mv > 0.1 ? mv / 1.75 : 1; c.anim.play(clip, 0.25, Math.max(0.3, Math.min(sp, 2)));
  }
  // robôs também atacam os humanos que estão à vista (quando o jogador não está mais perto deles)
  update(dt) {
    if (this.g.netClient) return;
    const g = this.g, CM = g.creatures, P = g.player; this.populate(dt); this._robT = (this._robT || 0) - dt; if (this._robT > 0) return; this._robT = 0.3;
    const npcs = CM.list.filter((c) => c.npc && !c.dead); if (!npcs.length) return;
    for (const r of CM.list) { if (r.dead || !r.def.robot || !r.def.hostile || r.kind === 'wasp' || r.kind === 'butterfly' || r.kind === 'mecha' && r.blind) continue;
      const dP = Math.hypot(r.pos[0] - P.pos[0], r.pos[2] - P.pos[2]); if (dP > 140) continue; if (milAlly(r, r.npcFoe)) r.npcFoe = null;
      // foco: escolhe um alvo e fica nele até matar ou perder de vista (2 s sem ver); só então procura outro
      let best = r.npcFoe && !r.npcFoe.dead && CM.list.includes(r.npcFoe) ? r.npcFoe : null, bd = best ? Math.hypot(best.pos[0] - r.pos[0], best.pos[2] - r.pos[2]) : 1e9;
      if (best) { const sees = bd < r.def.detect * 1.8 && this._visible({ pos: r.pos, yaw: r.yaw }, best.pos, r.def.detect * 1.8, null); /* sensores do robô: enxerga em volta toda, só a parede/fumaça bloqueia */ if (sees) r.lostFoeT = 0; else { r.goal = [best.pos[0], best.pos[2]]; r.idle = false; r.state = 'wander'; r.timer = 1.5; } /* perdeu de vista: vai atrás do mesmo */ if (!sees && (r.lostFoeT = (r.lostFoeT || 0) + 0.3) > 6) { best = null; bd = 1e9; r.npcFoe = null; r.focusNpc = false; } }
      if (!best) { r.focusNpc = false; r.npcFoe = null; }
      const onP = ['chase', 'attack', 'firing', 'spinup', 'cover'].includes(r.state) && (r.seenT || 0) < 2 && !r.focusNpc; /* já está focado no jogador: continua nele */
      if (onP && !best) continue;
      if (!best) for (const n of npcs) { if (r.kind === 'mecha' && (n.kind === 'milsoldier' || n.garrison !== undefined)) continue; const d = Math.hypot(n.pos[0] - r.pos[0], n.pos[2] - r.pos[2]); if (d < bd && d < r.def.detect * 1.2) { best = n; bd = d; } }
      if (!best) continue;
      if (!r.focusNpc && !this._visible({ pos: r.pos, yaw: r.yaw }, best.pos, r.def.detect * 1.4, null)) { /* o mais perto está atrás de parede: tenta os outros que ele enxerga */ let alt = null, ad = 1e9; for (const n of npcs) { if (n === best || (r.kind === 'mecha' && (n.kind === 'milsoldier' || n.garrison !== undefined))) continue; const d = Math.hypot(n.pos[0] - r.pos[0], n.pos[2] - r.pos[2]); if (d < ad && d < r.def.detect * 1.4 && this._visible({ pos: r.pos, yaw: r.yaw }, n.pos, r.def.detect * 1.4, null)) { alt = n; ad = d; } } if (!alt) continue; best = alt; bd = ad; }
      r.yaw = Math.atan2(best.pos[0] - r.pos[0], best.pos[2] - r.pos[2]); r.npcFoe = best; r.focusNpc = true; r.robCd = (r.robCd || 0) - 0.3; if (best.target === null || best.target === undefined) { best.target = r; }
      const ranged = !!(r.def.shoot || r.def.gatling || r.def.missile);
      if (!ranged && bd > r.def.range + 0.5) { r.goal = [best.pos[0], best.pos[2]]; r.state = 'wander'; r.timer = 2; r.idle = false; continue; }
      if (ranged) { if (bd > r.def.detect * 0.9) { r.goal = [best.pos[0], best.pos[2]]; r.idle = false; } else { r.goal = [r.pos[0], r.pos[2]]; r.idle = true; } r.state = 'wander'; r.timer = 1.5; } /* fica parado mirando no mesmo alvo até ele cair */
      if (r.robCd > 0) continue; r.robCd = ranged ? 1.1 + Math.random() * 0.8 : 1.2;
      const from = ranged ? [r.pos[0], r.pos[1] + 1.3 * r.def.scale, r.pos[2]] : null; const hit = Math.random() < (ranged ? (bd < 30 ? 0.72 : 0.5) : 0.85);
      if (ranged) { const to = [best.pos[0] + (hit ? 0 : (Math.random() - 0.5) * 2), best.pos[1] + 1.1, best.pos[2] + (hit ? 0 : (Math.random() - 0.5) * 2)]; g.fx.tracer(from, to); g.audio.play(r.def.gatling ? 'minigun' : 'laser', { at: r.pos, vol: 0.7, max: 120 }); this.hear(r.pos, 70, r); }
      if (hit) { const dmg = ranged ? (r.def.shoot ? r.def.shoot.dmg : 10) : r.def.dmg; const st = best.state; CM.damage(best, dmg * 1.6, Math.atan2(best.pos[0] - r.pos[0], best.pos[2] - r.pos[2]), 'robot'); if (!best.dead) { best.target = r; best.state = st; if (best.W && best.W.gun && !best.surv && !best.avatar && !(best.coverUntil > g.env.elapsed)) this._takeCover(best, r.pos); } } }
  }
  // arma na mão dos NPCs (malha da arma presa à mão direita, apontando para frente)
  render(items, eye, meshFor) {
    for (const c of this.g.creatures.list) { if (!c.npc || c.dead || !c.weapon) continue; if (Math.hypot(c.pos[0] - eye[0], c.pos[2] - eye[2]) > 120) continue;
      const wid = c.holdTool && !c.target ? c.holdTool : c.weapon; const mesh = meshFor(wid) || (wid === 'hammer' ? meshFor('axe') : null); if (!mesh) continue; const I = c.skel.index; const hm = mat4.mul(mat4.create(), c.model, c.anim.world[I.handR]); const hp = mat4.transformPoint(hm, [0, -0.08, 0]);
      let model; if (wid !== c.weapon) model = mat4.mul(mat4.create(), hm, mat4.fromTRS(mat4.create(), [0, -0.08, 0.015], quat.fromEuler(Math.PI / 2, 0, 0), [1, 1, 1])); else if (c._rigOn && c._rigP) model = c._rigP.toolModel; else if (c.W.gun) { const aiming = !!c.target; model = mat4.compose(hp, c.yaw, 1, aiming ? 0 : 0.9); } else model = mat4.mul(mat4.create(), hm, mat4.fromTRS(mat4.create(), [0, -0.08, 0.015], quat.fromEuler(Math.PI / 2, 0, 0), [1, 1, 1]));
      items.push({ mesh, model, sphere: [c.pos[0], c.pos[1] + 1, c.pos[2], 2] }); }
  }
}
