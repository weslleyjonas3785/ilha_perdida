// ANDARILHOS — sobreviventes de IA: "jogadores" controlados pelo computador, cada um com nome e código (AND-xxxx).
// Andam pelo mapa todo, entram agachados nas bases militares para saquear as caixas militares (trocam tiro com os
// soldados se forem vistos) e invadem tanto a base do jogador quanto as bases dos outros Andarilhos. Cada um tem nome de jogador, uma base própria
// (Territoritek, baú, fogueira e barraca), e passa o dia como um jogador faria: saqueia caixas e carros, caça,
// pesca, guarda o que achou no baú da base, pega veículos prontos para ir longe e, de vez em quando, invade a
// base do jogador (quebra paredes/portas e rouba dos baús). São hostis: se te virem, atacam (usam a IA de combate dos NPCs).
// Só o dono do mundo roda a IA (no multiplayer os amigos recebem as criaturas sincronizadas).
import { ITEMS } from './items.js';
import { WATER } from './world.js';

const NAMES = ['Lobo_77', 'xX_Rafa_Xx', 'Nanda.BR', 'ZeDaMata', 'Kraken99', 'Bia_Sobrevive', 'Dudu_PvP', 'Sombra_13', 'Tonhao', 'Mari_Raid', 'Caveira_BR', 'Juninho2k', 'Ruivo.SP', 'Gaviao_X', 'Neguinho_RJ', 'Pantera22', 'Tati_Bala', 'Marreta', 'Biel_Snipe', 'Duda.Zika', 'Cabral_01', 'Viking_BR', 'Lia_Rush', 'Fumaça', 'Tiao_Faca'];
const CLAN_TAGS = ['LOBOS', 'CORVOS', 'SERPENTES', 'HIENAS', 'ABUTRES', 'ESCORPIÕES', 'CHACAIS', 'URUBUS', 'TUBARÕES'];
// clãs: uns 7 grupos espalhados por regiões diferentes do mapa, cada um com a sua base e no máximo 3 Andarilhos.
// Morreu: volta ~3 horas (tempo real) depois, nascendo num lugar diferente, e caminha de volta para a base do clã.
export const N_CLANS = 7, CLAN_MAX = 3, RESPAWN_MS = 3 * 3600 * 1000;
const N_AGENTS = N_CLANS * CLAN_MAX, LOAD_R = 210, ACTS = ['loot', 'loot', 'hunt', 'fish', 'stash', 'raid', 'raidai', 'military', 'military', 'roam', 'roam'];
const MIL_POOL = ['rifle', 'ammo555', 'ammo42', 'pistol', 'bandage', 'medkit', 'gren_he', 'gren_smoke', 'canned', 'vest', 'milhelmet'];
export const andCode = (a, seed) => 'AND-' + (1000 + (((a.id + 3) * 7919 + (seed || 1337) * 31) >>> 0) % 9000);

export class Survivors {
  constructor(game) { this.g = game; this.agents = []; this.t = 0; this.simT = 0; }
  // ---------- bases (uma vez por mundo) ----------
  init() { const g = this.g, w = g.world; this._inited = true; if ((this.clans || []).length >= N_CLANS && this.agents.length) return; let sd = (w.seed || 1337) * 7919 + 17; const R = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; }; this._R = R;
    const P = g.player.pos; this.clans = this.clans || []; const used = new Set(this.clans.map((c) => c.tag)); const tags = CLAN_TAGS.filter((t) => !used.has(t)).map((t) => [R(), t]).sort((p, q) => p[0] - q[0]).map((q) => q[1]);
    // um clã por região: o mapa é dividido em faixas e cada clã sorteia um lugar dentro da sua
    for (let k = 0; k < 6000 && this.clans.length < N_CLANS; k++) { const reg = this.clans.length; const a0 = (reg / N_CLANS) * 6.283 + R() * 0.8, rr = 900 + R() * 3300; const x = Math.cos(a0) * rr, z = Math.sin(a0) * rr; if (!this._okSpot(x, z)) continue; if (Math.hypot(x - P[0], z - P[2]) < 300) continue; if (this.clans.some((c) => Math.hypot(c.base[0] - x, c.base[1] - z) < 900)) continue;
      this.clans.push({ id: this._clanId(), tag: tags.shift() || ('CLÃ' + this.clans.length), base: [x, z], built: false, kuru: R() < 0.3 }); }
    this._fill(); }
  _clanId() { let i = 0; while ((this.clans || []).some((c) => c.id === i)) i++; return i; }
  // completa os clãs: 2 ou 3 membros cada (aleatório)
  _fill() { const g = this.g, w = g.world, R = this._R || Math.random; let nid = Math.max(-1, ...this.agents.map((a) => a.id)) + 1; const takenN = new Set(this.agents.map((a) => a.name));
    for (const cl of this.clans) { if (!cl.size) cl.size = R() < 0.65 ? 3 : 2; const have = this.agents.filter((a) => a.clan === cl.id).length;
      for (let k = have; k < Math.min(CLAN_MAX, cl.size); k++) { let nm = NAMES[Math.floor(R() * NAMES.length)]; for (let t = 0; t < 30 && takenN.has(nm); t++) nm = NAMES[Math.floor(R() * NAMES.length)]; takenN.add(nm);
        const a = { id: nid++, clan: cl.id, name: nm, base: cl.base, pos: [cl.base[0] + 3 + k, cl.base[1] + 3], act: 'roam', goal: null, bag: [], dead: 0, raids: 0, kuru: cl.kuru }; a.code = andCode(a, w.seed); this.agents.push(a); }
      if (!cl.built) this._buildBase(cl); } }
  clanOf(a) { return (this.clans || []).find((c) => c.id === a.clan); }
  tagOf(a) { const c = this.clanOf(a); return c ? `[${c.tag}] ` : ''; }
  _okSpot(x, z) { const w = this.g.world, h = w.height(x, z); if (h < WATER + 3 || h > 60) return false; if (w.normal(x, z)[1] < 0.95) return false; for (const [a, b] of [[6, 0], [-6, 0], [0, 6], [0, -6]]) if (Math.abs(w.height(x + a, z + b) - h) > 1.2) return false;
    if ((w.cityAt && w.cityAt(x, z, 40)) || (w.onRoad && w.onRoad(x, z, 8)) || (w.bldAt && w.bldAt(x, z)) || (w.caveAt && w.caveAt(x, z)) || (w.toxicAt && w.toxicAt(x, z) > 0)) return false; return true; }
  _buildBase(a) { const g = this.g; if (a.built) return; const [x, z] = a.base; const own = 'ai:' + a.id; /* a = clã */ const put = (type, dx, dz, rot, data) => { const px = x + dx, pz = z + dz; const [y] = g.physics.ground(px, pz, 0.3, g.world.height(px, pz) + 1, 0.6); const p = g.build.add({ type, x: px, y, z: pz, rot: rot || 0, data }); if (type === 'flag' && g.territory) g.territory.onPlaced(p); return p; };
    put('flag', 0, 0, 0, { owner: own, ai: a.id }); put('chest', 2.2, 0, Math.PI / 2, { owner: own }); put('campfire', -2.4, 1.2, 0); put('tent', 0.5, -3.6, 0, { owner: own }); a.built = true; }
  chestOf(a) { const id = a.clan !== undefined ? a.clan : a.id; return this.g.build.pieces.find((p) => p.type === 'chest' && p.data && p.data.owner === 'ai:' + id); }
  serialize() { return { v: 2, clans: (this.clans || []).map((c) => ({ id: c.id, tag: c.tag, base: c.base, built: c.built, kuru: !!c.kuru, size: c.size })), agents: this.agents.map((a) => ({ id: a.id, clan: a.clan, name: a.name, pos: a.pos.map((v) => +v.toFixed(1)), act: a.act, goal: a.goal, bag: a.bag, dead: a.dead, raids: a.raids, code: a.code, kuru: !!a.kuru })) }; }
  load(st) { const fix = (a) => ({ ...a, c: null, veh: null, tgt: null, prey: null, act: a.act === 'raid' || a.act === 'raidai' || a.act === 'military' ? 'roam' : a.act, code: a.code || andCode(a, this.g.world.seed) });
    this.clans = []; this.agents = [];
    if (Array.isArray(st)) { // save antigo (3 Andarilhos soltos): cada um vira um clã com a base que já tinha; o resto é criado no init
      st.forEach((a, i) => { this.clans.push({ id: a.id ?? i, tag: CLAN_TAGS[i], base: a.base, built: true, kuru: !!a.kuru }); this.agents.push(fix({ ...a, clan: a.id ?? i, dead: a.dead ? Date.now() + RESPAWN_MS : 0 })); });
      this._inited = false; return; }
    if (st && st.clans) { this.clans = st.clans.map((c) => ({ ...c })); const by = new Map(this.clans.map((c) => [c.id, c])); this.agents = (st.agents || []).filter((a) => by.has(a.clan)).map((a) => fix({ ...a, base: by.get(a.clan).base })); } this._inited = false; }
  reset() { for (const a of this.agents) if (a.c) this.g.creatures.remove(a.c); this.agents = []; this.clans = []; this._inited = false; }

  // ---------- por quadro (só o dono do mundo) ----------
  update(dt) {
    const g = this.g; if (g.netClient || g.state !== 'playing') return; if (typeof location !== 'undefined' && location.port === '8765' && !window.__TEST_AI) return; // servidor dos testes automáticos: os testes antigos contam peças/NPCs sem a IA (play51 liga com __TEST_AI)
    if (!this._inited) this.init(); const P = g.player.pos, CM = g.creatures, now = Date.now();
    this.t -= dt; if (this.t > 0) { this._tags(); return; } this.t = 0.5; const sdt = 0.5;
    for (const a of this.agents) {
      if (a.c && (!CM.list.includes(a.c) || a.c.dead)) { if (a.c.dead) { a.dead = now + RESPAWN_MS; this._deathLoot(a); g.ui.toast(`☠ Andarilho ${this.tagOf(a)}${a.name} foi eliminado`, 'info'); } else a.pos = [a.c.pos[0], a.c.pos[2]]; if (a.veh) this._leaveVeh(a); a.c = null; }
      if (a.dead) { if (now < a.dead) continue; this._respawn(a); }
      const d = Math.hypot(a.pos[0] - P[0], a.pos[1] - P[2]);
      if (!a.c && d < LOAD_R) this._spawn(a); else if (a.c && d > LOAD_R + 60 && !a.veh) { a.pos = [a.c.pos[0], a.c.pos[2]]; CM.remove(a.c); a.c = null; }
      if (!a.c) this._sim(a, sdt);
      // Andarilho com kuru (come carne humana): solta a risada de vez em quando — quem estiver perto ouve e fica alerta
      if (a.kuru && !a.dead) { a.lt = (a.lt ?? 30 + Math.random() * 90) - sdt; if (a.lt <= 0) { const r = Math.random(); a.lt = r < 0.3 ? 25 + Math.random() * 60 : r < 0.75 ? 200 + Math.random() * 300 : 700 + Math.random() * 1200; const at = a.c ? a.c.pos : [a.pos[0], g.world.height(a.pos[0], a.pos[1]), a.pos[1]]; if (Math.hypot(at[0] - P[0], at[2] - P[2]) < 90) g.kuruLaughAt(at, false); if (g.net && g.net.active) g.net.send({ to: 'all', t: 'sfx', n: 'risada', p: at.map((v) => +v.toFixed(1)) }); } } }
    this._tags(); }
  // volta da morte num lugar diferente (longe do jogador) e vai para a base do clã
  _respawn(a) { a.dead = 0; a.bag = []; const P = this.g.player.pos; let spot = null; for (let k = 0; k < 400 && !spot; k++) { const ang = Math.random() * 6.283, r = 400 + Math.random() * 1600; const x = a.base[0] + Math.cos(ang) * r, z = a.base[1] + Math.sin(ang) * r; if (Math.abs(x) > 4400 || Math.abs(z) > 4400 || Math.hypot(x - P[0], z - P[2]) < 260) continue; if (this._okSpot(x, z)) spot = [x, z]; } a.pos = spot || [a.base[0] + 2, a.base[1] + 2]; a.act = 'stash'; a.goal = [a.base[0] + 1.2, a.base[1]]; a.tgt = null; }
  _spawn(a) { const g = this.g, CM = g.creatures; let c = null, w = g.world; for (let k = 0; k < 12 && !c; k++) { const ang = k * 2.4, r = k ? 1.5 + k * 0.8 : 0; const x = a.pos[0] + Math.cos(ang) * r, z = a.pos[1] + Math.sin(ang) * r; const h = w.height(x, z); if (h < WATER + 0.2) continue; if (g.physics.query(x, z, 1.5).some((q) => !q.ghost && g.physics.insideXZ(q, x, z, 0.6))) continue; c = CM.spawnAt('survivor', x, h, z); } if (!c) return; // (spawnAt: pode aparecer perto de bases — é assim que invadem)
    c.surv = a; a.c = c; c.home = a.base; c.homeR = 20; c.group = 'clan' + a.clan; g.npcs._setup(c, 'survivor'); c.variant = a.id % 4; const mv = CM.assets.meshes.survivorV; if (mv) c.mesh = mv[c.variant % mv.length];
    for (const s of a.bag) c.loadout.misc.push([s[0], s[1]]); }
  _deathLoot(a) { a.bag = []; } // o que estava na mochila já foi para o corpo (loadout)
  // longe do jogador: anda "no papel" (sem corpo) — é assim que uma invasão chega na sua base
  _sim(a, dt) { if (!a.goal || Math.random() < 0.01) this._pick(a); const [gx, gz] = a.goal; const dx = gx - a.pos[0], dz = gz - a.pos[1], L = Math.hypot(dx, dz); if (L < 3) { this._arrive(a); return; } const v = 1.6 * dt * 4; a.pos[0] += dx / L * Math.min(v, L); a.pos[1] += dz / L * Math.min(v, L); }
  // escolhe a próxima atividade, como um jogador
  // o clã anda junto nas missões grandes: invasão e base militar (quem está livre e longe do jogador vai junto)
  _pick(a) { this._pick0(a); if (!['raid', 'raidai', 'military'].includes(a.act) || !a.goal) return; for (const m of this.agents) if (m !== a && m.clan === a.clan && !m.dead && !m.c && !m.veh && !['raid', 'raidai', 'military'].includes(m.act)) { m.act = a.act; m.goal = [a.goal[0] + (Math.random() - 0.5) * 4, a.goal[1] + (Math.random() - 0.5) * 4]; m.tgt = a.tgt; m.site = a.site; m.rival = a.rival; m.wait = 0; } }
  _pick0(a) { const g = this.g; let act = ACTS[Math.floor(Math.random() * ACTS.length)]; const mine = this._playerPieces(); if (act === 'raid' && (!mine.length || g.env.day < 3)) act = 'loot'; if (a.bag.length >= 10) act = 'stash';
    a.act = act; a.wait = 0; a.goal = null; const w = g.world; const near = (list, maxD) => { let b = null, bd = maxD; for (const o of list) { const d = Math.hypot(o.x - a.pos[0], o.z - a.pos[1]); if (d < bd) { bd = d; b = o; } } return b; };
    if (act === 'loot') { const cr = near(w.crates.filter((c) => !c.looted), 400); if (cr) { a.goal = [cr.x, cr.z]; a.tgt = cr; } }
    else if (act === 'fish') { for (let k = 0; k < 60 && !a.goal; k++) { const ang = Math.random() * 6.28, r = 30 + Math.random() * 300; const x = a.pos[0] + Math.cos(ang) * r, z = a.pos[1] + Math.sin(ang) * r; const h = w.height(x, z); const shore = h > WATER + 0.3 && h < WATER + 1.8; const wet = [[6, 0], [-6, 0], [0, 6], [0, -6]].some(([u, q]) => w.height(x + u, z + q) < WATER); if (shore && wet) a.goal = [x, z]; } }
    else if (act === 'stash') a.goal = [a.base[0] + 1.2, a.base[1]];
    else if (act === 'raid') { const t = near(mine, 1e9); if (t) { a.goal = [t.x, t.z]; a.tgt = t; a.raids++; } }
    else if (act === 'raidai' && g.env.day >= 2) { const others = (this.clans || []).filter((q) => q.id !== a.clan).sort((p, q) => Math.hypot(p.base[0] - a.pos[0], p.base[1] - a.pos[1]) - Math.hypot(q.base[0] - a.pos[0], q.base[1] - a.pos[1])).slice(0, 3); const riv = others[Math.floor(Math.random() * others.length)]; const ps = riv ? this._aiPieces(riv.id) : []; const t = ps.find((p) => p.type === 'chest') || ps[0]; if (t) { a.goal = [t.x, t.z]; a.tgt = t; a.rival = riv.id; a.raids++; } }
    else if (act === 'military') { const sites = (w.sites || []).filter((s) => s.kind === 'military' && !s.toxic); const st = near(sites, 2600); if (st) { const cr = near(w.crates.filter((c) => !c.looted && (c.kind === 'milcrate' || c.mil) && Math.hypot(c.x - st.x, c.z - st.z) < (st.r || 115) + 20), 1e9); a.site = st; if (cr) { a.goal = [cr.x, cr.z]; a.tgt = cr; } else a.goal = [st.x, st.z]; } }
    if (!a.goal) { a.act = act === 'hunt' ? 'hunt' : 'roam'; const ang = Math.random() * 6.28, r = 40 + Math.random() * 160; a.goal = [a.base[0] + Math.cos(ang) * r, a.base[1] + Math.sin(ang) * r]; } }
  _aiPieces(clanId) { return this.g.build.pieces.filter((p) => p.data && p.data.owner === 'ai:' + clanId); }
  inMilSite(a, x, z) { const st = a.site; return !!st && Math.hypot(x - st.x, z - st.z) < (st.r || 115) + 25; }
  _playerPieces() { const g = this.g, me = g.struct ? g.struct.myId() : 'me'; return g.build.pieces.filter((p) => { const o = p.data && p.data.owner; if ((this.clans || []).some((q) => Math.hypot(q.base[0] - p.x, q.base[1] - p.z) < 14)) return false; return !(o && String(o).startsWith('ai:')) && (!o || o === me || (g.net && g.net.peers && [...g.net.peers.values()].some((q) => q.pid === o))); }); }
  // chegou no objetivo (simulado ou com corpo)
  _arrive(a) { const g = this.g;
    if (a.act === 'loot' && a.tgt && !a.tgt.looted) { a.tgt.looted = true; const pool = ['canned', 'water', 'bandage', 'scrap', 'cloth', 'ammo42', 'pistol', 'wood', 'iron']; for (let i = 0; i < 2; i++) { const id = pool[Math.floor(Math.random() * pool.length)]; if (ITEMS[id]) a.bag.push([id, ITEMS[id].stack > 1 ? 1 + Math.floor(Math.random() * 4) : 1]); } if (g._dirtyAll) g._dirtyAll(); }
    else if (a.act === 'fish') a.bag.push([['fish_bass', 'fish_koi', 'fish_angel'][Math.floor(Math.random() * 3)], 1 + Math.floor(Math.random() * 2)]);
    else if (a.act === 'stash') { const ch = this.chestOf(a); if (ch) { ch.items = ch.items || []; for (const s of a.bag) if (ITEMS[s[0]] && ch.items.length < 16) ch.items.push([s[0], s[1]]); } a.bag = []; }
    else if ((a.act === 'raid' || a.act === 'raidai') && a.tgt) { if (!a.c) this._raidHit(a, a.tgt, 400); }
    else if (a.act === 'military') { // longe do jogador: a infiltração é "no papel" — às vezes é pego e morre no tiroteio
      if (!a.c && Math.random() < 0.22) { a.dead = Date.now() + RESPAWN_MS; a.bag = []; a.goal = null; a.site = null; return; }
      if (a.tgt && !a.tgt.looted) a.tgt.looted = true; for (let i = 0; i < 3; i++) { const id = MIL_POOL[Math.floor(Math.random() * MIL_POOL.length)]; if (ITEMS[id]) a.bag.push([id, ITEMS[id].stack > 1 ? 1 + Math.floor(Math.random() * 3) : 1]); } if (g._dirtyAll) g._dirtyAll(); a.site = null; }
    a.tgt = null; a.goal = null; this._pick(a); }
  // invasão: quebra a peça e leva o que tiver no baú
  _raidHit(a, p, dmg) { const g = this.g; if (!g.build.pieces.includes(p)) return true; const S = g.struct;
    if (p.items && p.items.length) { const take = p.items.splice(0, 4).filter(Boolean); for (const s of take) a.bag.push([s[0], s[1]]); if (take.length && !(p.data && String(p.data.owner || '').startsWith('ai:'))) g.ui.toast(`🚨 ${a.name} está saqueando a sua base!`, 'warn'); }
    if (S && p.data && p.data.hp != null && S.shot) { S.shot(p, dmg, [p.x, p.y + 1, p.z]); if (!g.build.pieces.includes(p)) return true; return false; }
    p._aiHp = (p._aiHp ?? (p.type === 'flag' ? 600 : 260)) - dmg; if (p._aiHp <= 0) { g.build.remove(p, false); g.fx.burst([p.x, p.y + 0.8, p.z], 24, [0.45, 0.38, 0.3], 3.5, 1, 0.1); g.audio.play('rockbreak', { at: [p.x, p.y, p.z], vol: 0.8 }); return true; } return false; }

  // ---------- com corpo (chamado pela IA dos NPCs quando não há alvo de combate) ----------
  think(c, dt, dist) {
    const g = this.g, a = c.surv, def = c.def, C = c.clips, NP = g.npcs; if (!a) return false; a.pos = [c.pos[0], c.pos[2]];
    if (a.veh) return this._drive(a, c, dt, dist);
    if (!a.goal) this._pick(a); let [gx, gz] = a.goal; let speed = def.walk * 1.5, face = null;
    // base militar: entra agachado devagar para não ser percebido (se for visto, a IA de combate assume e troca tiro)
    c.sneak = a.act === 'military' && this.inMilSite(a, c.pos[0], c.pos[2]); if (c.sneak) speed = def.walk * 0.75;
    // caça: procura um bicho perto e atira nele
    if (a.act === 'hunt') { let prey = a.prey && !a.prey.dead && g.creatures.list.includes(a.prey) ? a.prey : null; if (!prey) { let bd = 70; for (const o of g.creatures.list) { if (o.dead || o.def.robot || o.def.human || o.avatar || o.npc || o.def.fly) continue; const d = Math.hypot(o.pos[0] - c.pos[0], o.pos[2] - c.pos[2]); if (d < bd) { bd = d; prey = o; } } a.prey = prey; }
      if (prey) { const d = Math.hypot(prey.pos[0] - c.pos[0], prey.pos[2] - c.pos[2]); const ang = Math.atan2(prey.pos[0] - c.pos[0], prey.pos[2] - c.pos[2]); face = ang;
        if (c.W.gun && d < c.W.range * 0.9) { speed = 0; if (c.fireCd <= 0 && Math.abs(((c.yaw - ang + 9.42) % 6.283) - 3.14) < 0.3) { const T0 = c.target; c.target = prey; NP._fire(c, prey.pos, d); c.target = T0; } }
        else if (!c.W.gun && d < c.W.reach + 0.3) { speed = 0; if (c.attackCd <= 0) { c.attackCd = c.W.cd; c.anim.playAction(C.chop || C.punch, { mask: C.masks.upper, fadeIn: 0.05, fadeOut: 0.15 }); NP.hitRobot(prey, c.W.dmg, c); } }
        else speed = def.run;
        if (prey.dead) { a.bag.push(['meat', 2]); a.prey = null; this._pick(a); }
        NP._move(c, dt, speed, face, dist); return true; } }
    // pesca: para na beira d'água um tempo
    if (a.act === 'fish' && Math.hypot(gx - c.pos[0], gz - c.pos[2]) < 3) { a.wait = (a.wait || 0) + dt; if (a.wait > 20) this._arrive(a); NP._move(c, dt, 0, c.yaw, dist); return true; }
    // invasão: bate na peça da sua base até cair
    if ((a.act === 'raid' || a.act === 'raidai') && a.tgt) { const p = a.tgt; if (!g.build.pieces.includes(p)) { const nx = (a.act === 'raidai' ? this._aiPieces(a.rival) : this._playerPieces()).filter((q) => Math.hypot(q.x - p.x, q.z - p.z) < 25)[0]; if (nx) { a.tgt = nx; a.goal = [nx.x, nx.z]; } else { a.tgt = null; this._pick(a); } NP._move(c, dt, 0, null, dist); return true; }
      const d = Math.hypot(p.x - c.pos[0], p.z - c.pos[2]); if (d < 2.4) { face = Math.atan2(p.x - c.pos[0], p.z - c.pos[2]); c.raidCd = (c.raidCd || 0) - dt; if (c.raidCd <= 0) { c.raidCd = 1.3; c.anim.playAction(C.chop || C.punch, { mask: C.masks.upper, fadeIn: 0.05, fadeOut: 0.15 }); g.audio.play('hit', { at: c.pos }); if (g.noise) g.noise(c.pos, 35, 'pancada', c); this._raidHit(a, p, 45); } NP._move(c, dt, 0, face, dist); return true; } }
    // longe do objetivo: se tiver um veículo pronto perto, vai de carro
    const far = Math.hypot(gx - c.pos[0], gz - c.pos[2]); if (far > 140 && !a.noVeh && !c.sneak) { const v = this._freeVeh(c.pos, 45); if (v) { const dv = Math.hypot(v.x - c.pos[0], v.z - c.pos[2]); if (dv < 2.8) { this._enterVeh(a, c, v); return true; } gx = v.x; gz = v.z; speed = def.run * 0.8; } }
    if (Math.hypot(gx - c.pos[0], gz - c.pos[2]) < 2.2) { a.wait = (a.wait || 0) + dt; NP._move(c, dt, 0, c.yaw, dist); if (a.wait > (a.act === 'loot' ? 3 : 1.5)) { a.wait = 0; this._arrive(a); } return true; }
    face = Math.atan2(gx - c.pos[0], gz - c.pos[2]); c.stuckT = (c.stuckT || 0) + dt; if (c.stuckT > 25) { c.stuckT = 0; a.goal = null; }
    NP._move(c, dt, speed, face, dist); return true;
  }
  _freeVeh(p, R) { const VS = this.g.vehicles; return VS.list.find((v) => v !== VS.driving && !v.aiBy && !v.wrecked && VS.complete(v) && v.fuel > 2 && !v.jack && Math.hypot(v.x - p[0], v.z - p[2]) < R); }
  _enterVeh(a, c, v) { a.veh = v; v.aiBy = a.id; c.inVeh = v; c.collider.ghost = true; this.g.audio.play('click', { at: c.pos }); }
  _leaveVeh(a) { const v = a.veh; if (v) { v.aiBy = null; v.speed = 0; } if (a.c) { a.c.inVeh = null; a.c.collider.ghost = false; } a.veh = null; a.noVeh = 30; }
  // dirige: vira para o objetivo e acelera (sai do carro perto do destino)
  _drive(a, c, dt, dist) { const g = this.g, VS = g.vehicles, v = a.veh, w = g.world; if (!VS.list.includes(v) || v.wrecked || v === VS.driving || !a.goal) { this._leaveVeh(a); return true; }
    const [gx, gz] = a.goal; const d = Math.hypot(gx - v.x, gz - v.z); const want = Math.atan2(gx - v.x, gz - v.z); let dy = want - v.yaw; while (dy > Math.PI) dy -= 6.283; while (dy < -Math.PI) dy += 6.283;
    v.yaw += Math.max(-1, Math.min(1, dy)) * dt * 0.9; const top = Math.min(14, d * 0.4); v.speed += (top - v.speed) * Math.min(1, dt * 0.8); const nx = v.x + Math.sin(v.yaw) * v.speed * dt, nz = v.z + Math.cos(v.yaw) * v.speed * dt;
    const blocked = w.height(nx, nz) < WATER + 0.3 || Math.abs(w.height(nx, nz) - w.height(v.x, v.z)) > 0.9 * Math.max(0.2, v.speed * dt * 2) || g.physics.query(nx, nz, 2.5).some((q) => q !== v.col && !q.ghost && !q.camOnly && !q.isPlayer && q.y1 > v.y + 0.4 && q.y0 < v.y + 1.2 && g.physics.insideXZ(q, nx, nz, 0.9));
    if (blocked) { v.speed = 0; c.stuckT = (c.stuckT || 0) + dt; if (c.stuckT > 4) { c.stuckT = 0; this._exitAt(a, c, v); } }
    else { v.x = nx; v.z = nz; v.y = w.height(nx, nz); v.fuel = Math.max(0, v.fuel - v.speed * dt / 500); VS._syncCol(v); }
    const sp = VS.seatPos(v); c.pos[0] = sp[0]; c.pos[1] = sp[1] - 0.5; c.pos[2] = sp[2]; c.yaw = v.yaw; a.pos = [c.pos[0], c.pos[2]];
    if (d < 30 || v.fuel <= 0.5) this._exitAt(a, c, v);
    if (Math.hypot(v.x - g.player.pos[0], v.z - g.player.pos[2]) < 60 && g.audio.engineAt) g.audio.engineAt(v, v.speed);
    g.npcs._move(c, dt, 0, v.yaw, dist); return true; }
  _exitAt(a, c, v) { const s = Math.sin(v.yaw + Math.PI / 2), co = Math.cos(v.yaw + Math.PI / 2); c.pos[0] = v.x + s * 2; c.pos[2] = v.z + co * 2; c.pos[1] = this.g.world.height(c.pos[0], c.pos[2]); this._leaveVeh(a); }
  // nome em cima da cabeça (como um jogador)
  _tags() { const g = this.g, r = g.renderer; let box = document.getElementById('aiTags'); if (!box) { box = document.createElement('div'); box.id = 'aiTags'; document.body.appendChild(box); } const VP = r.viewProj; if (!VP) return; const cv = r.canvas, W = cv.clientWidth, H = cv.clientHeight, P = g.player.pos;
    for (const a of this.agents) { let el = document.getElementById('aitag' + a.id); const c = a.c; const show = c && !c.dead && !c.inVeh && Math.hypot(c.pos[0] - P[0], c.pos[2] - P[2]) < 45 && g.state === 'playing';
      if (!show) { if (el) el.style.display = 'none'; continue; } if (!el) { el = document.createElement('div'); el.id = 'aitag' + a.id; el.className = 'ntag ai'; box.appendChild(el); }
      const x = c.pos[0], y = c.pos[1] + 2.25, z = c.pos[2]; const cx = VP[0] * x + VP[4] * y + VP[8] * z + VP[12], cy = VP[1] * x + VP[5] * y + VP[9] * z + VP[13], cw = VP[3] * x + VP[7] * y + VP[11] * z + VP[15];
      if (cw <= 0.1 || !g.physics.rayFree(g.cam.eye, [x, y - 0.4, z], 0.05)) { el.style.display = 'none'; continue; } el.style.display = ''; el.style.left = ((cx / cw) * 0.5 + 0.5) * W + 'px'; el.style.top = (1 - ((cy / cw) * 0.5 + 0.5)) * H + 'px'; el.textContent = this.tagOf(a) + a.name; } }
  // modo deus (esqueletos): posição de todos os Andarilhos, mesmo longe (sem corpo carregado)
  where(a) { if (a.c && !a.c.dead) return [a.c.pos[0], a.c.pos[1], a.c.pos[2]]; return [a.pos[0], this.g.world.height(a.pos[0], a.pos[1]), a.pos[1]]; }
}
