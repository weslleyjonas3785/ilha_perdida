// ANDARILHOS — sobreviventes de IA: "jogadores" controlados pelo computador, cada um com nome e código (AND-xxxx).
// Andam pelo mapa todo, entram agachados nas bases militares para saquear as caixas militares (trocam tiro com os
// soldados se forem vistos) e invadem tanto a base do jogador quanto as bases dos outros Andarilhos. Cada um tem nome de jogador, uma base própria
// (Territoritek, baú, fogueira e barraca), e passa o dia como um jogador faria: saqueia caixas e carros, caça,
// pesca, guarda o que achou no baú da base, pega veículos prontos para ir longe e, de vez em quando, invade a
// base do jogador (quebra paredes/portas e rouba dos baús). São hostis: se te virem, atacam (usam a IA de combate dos NPCs).
// Só o dono do mundo roda a IA (no multiplayer os amigos recebem as criaturas sincronizadas).
import { ITEMS, PIECES } from './items.js';
import { NPC_WEAPONS } from './npcs.js';
const npcW = (id) => { const it = ITEMS[id]; if (!it) return null; if (/^(rifle|sniper|smg|ak)/.test(id)) return 'rifle'; if (/^pistol/.test(id)) return 'pistol'; if (/^shotgun/.test(id)) return 'shotgun'; if (it.tool === 'knife') return 'knife'; if (it.tool === 'axe') return 'axe'; return null; };
const WRANK = { knife: 1, axe: 1.5, pistol: 2, shotgun: 3, rifle: 4 }; // arma que o Andarilho prefere (pega do chão se for melhor)
import { STYPES, costOf, maxHp, edges, WALL_H } from './struct.js';
import { COOK, fireData } from './campfire.js';
const FOOD_S = 1500, WATER_S = 1000; // segundos reais para a fome / sede irem de 100 a 0
import { WATER, TOXIC } from './world.js';

const NAMES = ['Lobo_77', 'xX_Rafa_Xx', 'Nanda.BR', 'ZeDaMata', 'Kraken99', 'Bia_Sobrevive', 'Dudu_PvP', 'Sombra_13', 'Tonhao', 'Mari_Raid', 'Caveira_BR', 'Juninho2k', 'Ruivo.SP', 'Gaviao_X', 'Neguinho_RJ', 'Pantera22', 'Tati_Bala', 'Marreta', 'Biel_Snipe', 'Duda.Zika', 'Cabral_01', 'Viking_BR', 'Lia_Rush', 'Fumaça', 'Tiao_Faca'];
const CLAN_TAGS = ['LOBOS', 'CORVOS', 'SERPENTES', 'HIENAS', 'ABUTRES', 'ESCORPIÕES', 'CHACAIS', 'URUBUS', 'TUBARÕES'];
// clãs: uns 7 grupos espalhados por regiões diferentes do mapa, cada um com a sua base e no máximo 3 Andarilhos.
// Morreu: volta ~3 horas (tempo real) depois, nascendo num lugar diferente, e caminha de volta para a base do clã.
export const N_CLANS = 4, CLAN_MAX = 3, RESPAWN_MS = 3 * 3600 * 1000;
const N_AGENTS = N_CLANS * CLAN_MAX, LOAD_R = 210, ACTS = ['loot', 'loot', 'hunt', 'fish', 'stash', 'raid', 'raidai', 'military', 'military', 'roam', 'roam'];
const MIL_POOL = ['rifle', 'ammo555', 'ammo42', 'pistol', 'bandage', 'medkit', 'gren_he', 'gren_smoke', 'canned', 'vest', 'milhelmet'];
export const andCode = (a, seed) => 'AND-' + (1000 + (((a.id + 3) * 7919 + (seed || 1337) * 31) >>> 0) % 9000);

export class Survivors {
  constructor(game) { this.g = game; this.agents = []; this.t = 0; this.simT = 0; }
  // ---------- bases (uma vez por mundo) ----------
  init() { const g = this.g, w = g.world; this._inited = true; if ((this.clans || []).length > N_CLANS) { const keep = new Set(this.clans.slice(0, N_CLANS).map((c) => c.id)); for (const a of this.agents.filter((q) => !keep.has(q.clan))) { if (a.c) g.creatures.remove(a.c); } this.agents = this.agents.filter((q) => keep.has(q.clan)); this.clans = this.clans.filter((c) => keep.has(c.id)); } /* mundos antigos: fica só a metade dos clãs */ if ((this.clans || []).length >= N_CLANS && this.agents.length) return; let sd = (w.seed || 1337) * 7919 + 17; const R = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; }; this._R = R;
    const P = g.player.pos; this.clans = this.clans || []; const used = new Set(this.clans.map((c) => c.tag)); const tags = CLAN_TAGS.filter((t) => !used.has(t)).map((t) => [R(), t]).sort((p, q) => p[0] - q[0]).map((q) => q[1]);
    // um clã por região: o mapa é dividido em faixas e cada clã sorteia um lugar dentro da sua
    for (let k = 0; k < 6000 && this.clans.length < N_CLANS; k++) { const reg = this.clans.length; const a0 = (reg / N_CLANS) * 6.283 + R() * 0.8, rr = 900 + R() * 3300; const x = Math.cos(a0) * rr, z = Math.sin(a0) * rr; if (!this._okSpot(x, z)) continue; if (Math.hypot(x - P[0], z - P[2]) < 300) continue; if (this.clans.some((c) => Math.hypot(c.base[0] - x, c.base[1] - z) < 900)) continue;
      this.clans.push({ id: this._clanId(), tag: tags.shift() || ('CLÃ' + this.clans.length), base: [x, z], built: false, kuru: R() < 0.3, rot: Math.floor(R() * 8) * Math.PI / 4, res: { wood: 10, stone: 0 } }); }
    this._fill(); }
  _clanId() { let i = 0; while ((this.clans || []).some((c) => c.id === i)) i++; return i; }
  // completa os clãs: 2 ou 3 membros cada (aleatório)
  _fill() { const g = this.g, w = g.world, R = this._R || Math.random; let nid = Math.max(-1, ...this.agents.map((a) => a.id)) + 1; const takenN = new Set(this.agents.map((a) => a.name));
    for (const cl of this.clans) { if (!cl.size) cl.size = R() < 0.65 ? 3 : 2; const have = this.agents.filter((a) => a.clan === cl.id).length;
      for (let k = have; k < Math.min(CLAN_MAX, cl.size); k++) { let nm = NAMES[Math.floor(R() * NAMES.length)]; for (let t = 0; t < 30 && takenN.has(nm); t++) nm = NAMES[Math.floor(R() * NAMES.length)]; takenN.add(nm);
        const a = { id: nid++, clan: cl.id, name: nm, base: cl.base, pos: [cl.base[0] + 3 + k, cl.base[1] + 3], act: 'roam', goal: null, bag: [], dead: 0, raids: 0, kuru: cl.kuru, rat: R() < 0.15 }; a.code = andCode(a, w.seed); this.agents.push(a); }
      if (!cl.built) this._buildBase(cl); } }
  clanOf(a) { return (this.clans || []).find((c) => c.id === a.clan); }
  tagOf(a) { const c = this.clanOf(a); return c ? `[${c.tag}] ` : ''; }
  _okSpot(x, z) { const w = this.g.world, h = w.height(x, z); if (h < WATER + 3 || h > 60) return false; if (Math.hypot(x - TOXIC.x, z - TOXIC.z) < TOXIC.r + 30) return false; /* nunca dentro da área tóxica */ if (w.normal(x, z)[1] < 0.95) return false; for (const [a, b] of [[6, 0], [-6, 0], [0, 6], [0, -6]]) if (Math.abs(w.height(x + a, z + b) - h) > 1.2) return false;
    if ((w.cityAt && w.cityAt(x, z, 40)) || (w.onRoad && w.onRoad(x, z, 8)) || (w.bldAt && w.bldAt(x, z)) || (w.caveAt && w.caveAt(x, z)) || (w.toxicAt && w.toxicAt(x, z) > 0)) return false; return true; }
  _buildBase(a) { const g = this.g; if (a.built) return; const [x, z] = a.base; const own = 'ai:' + a.id; /* a = clã */ const put = (type, dx, dz, rot, data) => { const px = x + dx, pz = z + dz; const [y] = g.physics.ground(px, pz, 0.3, g.world.height(px, pz) + 1, 0.6); const p = g.build.add({ type, x: px, y, z: pz, rot: rot || 0, data }); if (type === 'flag' && g.territory) g.territory.onPlaced(p); return p; };
    put('flag', 0, 0, 0, { owner: own, ai: a.id }); put('chest', 2.2, 0, Math.PI / 2, { owner: own }); put('campfire', -2.4, 1.2, 0); put('tent', 0.5, -3.6, 0, { owner: own }); a.built = true; }
  chestOf(a) { const id = a.clan !== undefined ? a.clan : a.id; const L = this.g.build.pieces.filter((p) => p.type === 'chest' && p.data && p.data.owner === 'ai:' + id); return L.find((p) => p.data.inner) || L[0]; }
  cabinetOf(cl) { return this.g.build.pieces.find((p) => p.type === 'cabinet' && p.data && p.data.owner === 'ai:' + cl.id); }
  serialize() { return { v: 2, clans: (this.clans || []).map((c) => ({ id: c.id, tag: c.tag, base: c.base, built: c.built, kuru: !!c.kuru, size: c.size, rot: c.rot || 0, res: c.res || { wood: 0, stone: 0 } })), agents: this.agents.map((a) => ({ id: a.id, clan: a.clan, name: a.name, pos: a.pos.map((v) => +v.toFixed(1)), act: a.act, goal: a.goal, bag: a.bag, dead: a.dead, raids: a.raids, code: a.code, kuru: !!a.kuru, rat: !!a.rat, food: Math.round(a.food ?? 100), water: Math.round(a.water ?? 100) })) }; }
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
      if (!a.dead) { this._vitals(a, sdt); this._wearRat(a); }
      if (a.c && (!CM.list.includes(a.c) || a.c.dead)) { if (a.c.dead) { a.rat = false; a.dead = now + RESPAWN_MS; this._deathLoot(a); g.ui.toast(`☠ Andarilho ${this.tagOf(a)}${a.name} foi eliminado`, 'info'); } else a.pos = [a.c.pos[0], a.c.pos[2]]; if (a.veh) this._leaveVeh(a); a.c = null; }
      if (a.dead) { if (now < a.dead) continue; this._respawn(a); }
      const d = Math.hypot(a.pos[0] - P[0], a.pos[1] - P[2]);
      if (!a.c && d < LOAD_R) this._spawn(a); else if (a.c && d > LOAD_R + 60 && !a.veh) { a.pos = [a.c.pos[0], a.c.pos[2]]; CM.remove(a.c); a.c = null; }
      if (!a.c) this._sim(a, sdt);
      // Andarilho com kuru (come carne humana): solta a risada de vez em quando — quem estiver perto ouve e fica alerta
      if (a.kuru && !a.dead) { a.lt = (a.lt ?? 30 + Math.random() * 90) - sdt; if (a.lt <= 0) { const r = Math.random(); a.lt = r < 0.3 ? 25 + Math.random() * 60 : r < 0.75 ? 200 + Math.random() * 300 : 700 + Math.random() * 1200; const at = a.c ? a.c.pos : [a.pos[0], g.world.height(a.pos[0], a.pos[1]), a.pos[1]]; if (Math.hypot(at[0] - P[0], at[2] - P[2]) < 90) g.kuruLaughAt(at, false); if (g.net && g.net.active) g.net.send({ to: 'all', t: 'sfx', n: 'risada', p: at.map((v) => +v.toFixed(1)) }); } } }
    for (const cl of this.clans || []) this._clanTick(cl);
    this._tags(); }
  // volta da morte num lugar diferente (longe do jogador) e vai para a base do clã
  _respawn(a) { a.dead = 0; a.bag = []; const P = this.g.player.pos; let spot = null; for (let k = 0; k < 400 && !spot; k++) { const ang = Math.random() * 6.283, r = 400 + Math.random() * 1600; const x = a.base[0] + Math.cos(ang) * r, z = a.base[1] + Math.sin(ang) * r; if (Math.abs(x) > 4400 || Math.abs(z) > 4400 || Math.hypot(x - P[0], z - P[2]) < 260) continue; if (this._okSpot(x, z)) spot = [x, z]; } a.pos = spot || [a.base[0] + 2, a.base[1] + 2]; a.act = 'stash'; a.goal = [a.base[0] + 1.2, a.base[1]]; a.tgt = null; }
  _spawn(a) { const g = this.g, CM = g.creatures; let c = null, w = g.world; for (let k = 0; k < 12 && !c; k++) { const ang = k * 2.4, r = k ? 1.5 + k * 0.8 : 0; const x = a.pos[0] + Math.cos(ang) * r, z = a.pos[1] + Math.sin(ang) * r; const h = w.height(x, z); if (h < WATER + 0.2) continue; if (g.physics.query(x, z, 1.5).some((q) => !q.ghost && g.physics.insideXZ(q, x, z, 0.6))) continue; c = CM.spawnAt('survivor', x, h, z); } if (!c) return; // (spawnAt: pode aparecer perto de bases — é assim que invadem)
    c.surv = a; a.c = c; c.home = a.base; c.homeR = 20; c.group = 'clan' + a.clan; g.npcs._setup(c, 'survivor'); c.variant = a.id % 4; const mv = CM.assets.meshes.survivorV; if (mv) c.mesh = mv[c.variant % mv.length];
    for (const s of a.bag) c.loadout.misc.push([s[0], s[1]]); if (a.rat) g.npcs.vestirRAT(c); }
  // roupa R.A.T: sem ela o Andarilho não entra na zona tóxica
  okTox(a, x, z) { return !!a.rat || !(this.g.world.toxicAt(x, z) > 0); }
  _wearRat(a) { if (a.rat) return; const i = a.bag.findIndex((q) => q[0] === 'ratsuit'); if (i < 0) return; this._take(a, i); a.rat = true; if (a.c && !a.c.dead) this.g.npcs.vestirRAT(a.c); }
  _deathLoot(a) { a.bag = []; } // o que estava na mochila já foi para o corpo (loadout)
  // longe do jogador: anda "no papel" (sem corpo) — é assim que uma invasão chega na sua base
  _sim(a, dt) { if (!a.goal || Math.random() < 0.01) this._pick(a); const [gx, gz] = a.goal; const dx = gx - a.pos[0], dz = gz - a.pos[1], L = Math.hypot(dx, dz); if (L < 3) { this._arrive(a); return; } const v = 1.6 * dt * 4; const nx = a.pos[0] + dx / L * Math.min(v, L), nz = a.pos[1] + dz / L * Math.min(v, L); if (!this.okTox(a, nx, nz) && this.okTox(a, a.pos[0], a.pos[1])) { a.goal = null; return; } a.pos[0] = nx; a.pos[1] = nz; }
  // escolhe a próxima atividade, como um jogador
  // o clã anda junto nas missões grandes: invasão e base militar (quem está livre e longe do jogador vai junto)
  _pick(a) { this._pick0(a); if (a.goal && !this.okTox(a, a.goal[0], a.goal[1])) { a.act = 'roam'; a.tgt = null; let k = 0; do { const ang = Math.random() * 6.28, r = 40 + Math.random() * 160; a.goal = [a.base[0] + Math.cos(ang) * r, a.base[1] + Math.sin(ang) * r]; } while (!this.okTox(a, a.goal[0], a.goal[1]) && ++k < 20); } if (!['raid', 'raidai', 'military'].includes(a.act) || !a.goal) return; for (const m of this.agents) if (m !== a && m.clan === a.clan && !m.dead && !m.c && !m.veh && !['raid', 'raidai', 'military'].includes(m.act)) { m.act = a.act; m.goal = [a.goal[0] + (Math.random() - 0.5) * 4, a.goal[1] + (Math.random() - 0.5) * 4]; m.tgt = a.tgt; m.site = a.site; m.rival = a.rival; m.wait = 0; } }
  _pick0(a) { const g = this.g; if (this._needsJob(a)) return; if (Math.random() < 0.5 && this._baseJob(a)) return; let act = ACTS[Math.floor(Math.random() * ACTS.length)]; const mine = this._playerPieces(); if (act === 'raid' && (!mine.length || g.env.day < 3)) act = 'loot'; if (a.bag.length >= 10) act = 'stash';
    a.act = act; a.wait = 0; a.goal = null; const w = g.world; const near = (list, maxD) => { let b = null, bd = maxD; for (const o of list) { const d = Math.hypot(o.x - a.pos[0], o.z - a.pos[1]); if (d < bd) { bd = d; b = o; } } return b; };
    if (act === 'loot') { const cr = near(w.crates.filter((c) => !c.looted), 400); if (cr) { a.goal = [cr.x, cr.z]; a.tgt = cr; } }
    else if (act === 'fish') { for (let k = 0; k < 60 && !a.goal; k++) { const ang = Math.random() * 6.28, r = 30 + Math.random() * 300; const x = a.pos[0] + Math.cos(ang) * r, z = a.pos[1] + Math.sin(ang) * r; const h = w.height(x, z); const shore = h > WATER + 0.3 && h < WATER + 1.8; const wet = [[6, 0], [-6, 0], [0, 6], [0, -6]].some(([u, q]) => w.height(x + u, z + q) < WATER); if (shore && wet) a.goal = [x, z]; } }
    else if (act === 'stash') a.goal = [a.base[0] + 1.2, a.base[1]];
    else if (act === 'raid') { const t = near(mine, 1e9); if (t) { a.goal = [t.x, t.z]; a.tgt = t; a.raids++; } }
    else if (act === 'raidai' && g.env.day >= 2) { const others = (this.clans || []).filter((q) => q.id !== a.clan).sort((p, q) => Math.hypot(p.base[0] - a.pos[0], p.base[1] - a.pos[1]) - Math.hypot(q.base[0] - a.pos[0], q.base[1] - a.pos[1])).slice(0, 3); const riv = others[Math.floor(Math.random() * others.length)]; const ps = riv ? this._aiPieces(riv.id) : []; const t = ps.find((p) => p.type === 'chest') || ps[0]; if (t) { a.goal = [t.x, t.z]; a.tgt = t; a.rival = riv.id; a.raids++; } }
    else if (act === 'military') { const sites = (w.sites || []).filter((s) => s.kind === 'military' && (!s.toxic || a.rat)); const st = near(sites, 2600); if (st) { const cr = near(w.crates.filter((c) => !c.looted && (c.kind === 'milcrate' || c.mil) && Math.hypot(c.x - st.x, c.z - st.z) < (st.r || 115) + 20), 1e9); a.site = st; if (cr) { a.goal = [cr.x, cr.z]; a.tgt = cr; } else a.goal = [st.x, st.z]; } }
    if (!a.goal) { a.act = act === 'hunt' ? 'hunt' : 'roam'; const ang = Math.random() * 6.28, r = 40 + Math.random() * 160; a.goal = [a.base[0] + Math.cos(ang) * r, a.base[1] + Math.sin(ang) * r]; } }
  // ---------- a base do clã, construída como um jogador: casa (fundações, paredes, porta, telhado) e muro com portão ----------
  _W(cl) { const R = cl.rot || 0, [bx, bz] = cl.base, c = Math.cos(R), s = Math.sin(R); return (lx, lz) => [bx + lx * c + lz * s, bz - lx * s + lz * c]; }
  // planta da base (igual um jogador faria): casa de fundações com paredes, porta trancada e telhado; dentro um baú e o
  // armário (com o estoque do clã), os dois trancados; em volta um muro de fundações + paredes com uma porta-portão.
  plan(cl) { if (cl._plan) return cl._plan; const w = this.g.world, R = cl.rot || 0, W = this._W(cl); const steps = [];
    const big = (cl.size || 3) >= 3; const cells = big ? [[-3, 4.5], [0, 4.5], [3, 4.5], [-3, 7.5], [0, 7.5], [3, 7.5]] : [[-1.5, 4.5], [1.5, 4.5], [-1.5, 7.5], [1.5, 7.5]];
    const yOf = (list) => { let h = -1e9; for (const [lx, lz] of list) for (const [u, v] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5], [0, 0]]) { const [x, z] = W(lx + u, lz + v); h = Math.max(h, w.height(x, z)); } return h + 0.25; };
    const fy = yOf(cells); const found = cells.map(([lx, lz]) => { const [x, z] = W(lx, lz); return { type: 's_found', x, z, y: fy, rot: R }; }); steps.push(...found);
    const outer = (fs, F) => { const o = []; for (const f of F) for (const e of edges(f)) if (!fs.some((q) => q !== f && Math.hypot(q.x - (e.mx + e.nx * 1.5), q.z - (e.mz + e.nz * 1.5)) < 0.5)) o.push([f, e]); return o; };
    const out = outer(found, found); const ref = W(0, 2); let di = 0, bs = -1e9; out.forEach(([, e], i) => { const sc = (e.nx * -Math.sin(R) + e.nz * -Math.cos(R)) * 10 - Math.hypot(e.mx - ref[0], e.mz - ref[1]); if (sc > bs) { bs = sc; di = i; } });
    out.forEach(([, e], i) => steps.push({ type: i === di ? 's_doorway' : 's_wall', x: e.mx, z: e.mz, y: fy, rot: e.ang, lock: i === di }));
    for (const f of found) steps.push({ type: 's_roof', x: f.x, z: f.z, y: fy + WALL_H, rot: R });
    { const hx = big ? 3.7 : 2.1; const [cx, cz] = W(-hx, 8.4), [kx, kz] = W(hx, 8.4); steps.push({ type: 'chest', x: cx, z: cz, y: fy, rot: R + Math.PI, inner: true, lock: true }); steps.push({ type: 'cabinet', x: kx, z: kz, y: fy, rot: R + Math.PI, lock: true }); }
    // muro: anel de fundações (cada uma no nível do chão dela) com parede do lado de fora; o portão é uma parede com porta
    const ring = []; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (Math.abs(i) === 4 || Math.abs(j) === 4) ring.push([i * 3, j * 3]);
    ring.sort((a, b) => Math.hypot(a[0], a[1] + 12) - Math.hypot(b[0], b[1] + 12)); // começa pelo lado do portão
    for (const [lx, lz] of ring) { const [x, z] = W(lx, lz); const y = yOf([[lx, lz]]); if (w.height(x, z) < WATER + 0.3 || y - w.height(x, z) > 2.6) continue; const f = { type: 's_found', x, z, y, rot: R, muro: true }; steps.push(f);
      for (const e of edges(f)) { const [ex, ez] = [e.mx - cl.base[0], e.mz - cl.base[1]]; const c = Math.cos(R), sn = Math.sin(R); const u = ex * c - ez * sn, v = ex * sn + ez * c; if (Math.max(Math.abs(u), Math.abs(v)) < 13) continue; const gate = Math.abs(u) < 0.5 && v < -13;
        steps.push({ type: gate ? 's_doorway' : 's_wall', x: e.mx, z: e.mz, y, rot: e.ang, muro: true, gate }); } }
    return (cl._plan = steps); }
  _has(st) { return this.g.build.pieces.find((p) => p.type === st.type && Math.abs(p.x - st.x) < 0.4 && Math.abs(p.z - st.z) < 0.4 && Math.abs(p.y - st.y) < 0.6) || null; }
  _cost(type, tier) { const c = STYPES[type] ? costOf(type, tier) : { ...(PIECES[type].cost || {}) }; const o = {}; for (const k of ['wood', 'stone', 'scrap']) if (c[k]) o[k] = c[k]; return o; } // a IA só gasta madeira e pedra
  nextStep(cl) { for (const st of this.plan(cl)) if (!this._has(st)) return st; return null; }
  nextUpgrade(cl) { let best = null; for (const p of this._aiPieces(cl.id)) { const d = STYPES[p.type]; if (!d || d.fixed || !p.data || p.data.tier >= 3) continue; if (!best || p.data.tier < best.data.tier) best = p; } return best; }
  // o que falta: construir (tem material) ou coletar (madeira ou pedra)
  need(cl) { cl.res = cl.res || { wood: 0, stone: 0 }; const st = this.nextStep(cl); if (st) { const c = this._cost(st.type, 0); return { build: (c.wood || 0) <= cl.res.wood, res: 'wood' }; }
    const up = this.nextUpgrade(cl); if (!up) return null; const c = this._cost(up.type, up.data.tier + 1); const r = c.scrap ? 'scrap' : c.stone ? 'stone' : 'wood'; return { build: (c[r] || 0) <= (cl.res[r] || 0), res: r }; }
  _baseJob(a) { const g = this.g, cl = this.clanOf(a); if (!cl || a.dead) return false; const n = this.need(cl); if (!n) return false; const W = this._W(cl);
    if (n.build) { a.act = 'build'; a.goal = W(0, 3.2); a.tgt = null; a.wait = 0; return true; }
    if (n.res === 'scrap') { const cr = g.world.crates.filter((c) => !c.looted).reduce((b, c) => { const d = Math.hypot(c.x - a.pos[0], c.z - a.pos[1]); return d < (b ? b.d : 900) ? { c, d } : b; }, null); if (!cr) { cl.res.scrap = (cl.res.scrap || 0) + 3; return false; } a.act = 'loot'; a.tgt = cr.c; a.goal = [cr.c.x, cr.c.z]; a.wait = 0; return true; } // sucata: saqueando
    const w = g.world, list = n.res === 'stone' ? w.rocks.filter((o) => !o.mined) : w.trees.filter((t) => !t.felled && t.collider); let best = null, bd = 320; for (const o of list) { if (Math.abs(o.x - cl.base[0]) > bd || Math.abs(o.z - cl.base[1]) > bd) continue; const d = Math.hypot(o.x - cl.base[0], o.z - cl.base[1]); if (d > 15 && d < bd) { bd = d; best = o; } }
    if (!best) { cl.res[n.res] += 4; return false; } const dx = a.pos[0] - best.x, dz = a.pos[1] - best.z, L = Math.hypot(dx, dz) || 1; const r = (best.s || 1) * 0.6 + 1.2; a.act = 'gather'; a.res = n.res; a.tgt = best; a.goal = [best.x + dx / L * r, best.z + dz / L * r]; a.wait = 0; return true; }
  // corte de verdade só perto do jogador (lá longe é tudo "no papel")
  _harvest(a, o) { const g = this.g, P = g.player.pos; if (Math.hypot(o.x - P[0], o.z - P[2]) > 140) return; try { if (o.collider && !o.felled && o.type && g.groups && g.groups[o.type] && a.res !== 'stone') g._fellTree(o, Math.atan2(o.x - a.c.pos[0], o.z - a.c.pos[2])); else if (a.res === 'stone' && !o.mined && o._grp) { o.mined = true; o.regrowAt = g.env.day + 3; if (o.collider) o.collider.ghost = true; o._grp.dirty(o); g.audio.play('rockbreak', { at: [o.x, o.y, o.z] }); } } catch (e) { /* peça fora da área carregada */ } }
  // ergue a próxima peça (ou upa uma) gastando o estoque do clã; devolve a peça (ou null se não deu)
  _work(cl, a) { const g = this.g, own = 'ai:' + cl.id; cl.res = cl.res || { wood: 0, stone: 0 }; const pay = (c) => { for (const k in c) if ((cl.res[k] || 0) < c[k]) return false; for (const k in c) cl.res[k] -= c[k]; return true; };
    const near = Math.hypot(cl.base[0] - g.player.pos[0], cl.base[1] - g.player.pos[2]) < 120; const st = this.nextStep(cl);
    if (st) { if (!pay(this._cost(st.type, 0))) return null; const S = !!STYPES[st.type]; const p = g.build.add({ type: st.type, x: st.x, y: st.y, z: st.z, rot: st.rot, data: S ? { tier: 0, hp: maxHp(st.type, 0), owner: own, spent: this._cost(st.type, 0) } : { owner: own, ai: cl.id, inner: !!st.inner } }); if (st.lock) { p.data.lock = { id: 'lock_wood', kind: 'wood', hp: 150, owner: own, code: null, auth: [] }; } if (st.type === 'cabinet') p.items = p.items || [];
      if (S && g.struct) { g.struct.onAdded(p); g.struct.grow.set(p, 0); } if (near) { g.audio.play('build', { at: [st.x, st.y + 1, st.z], max: 60 }); g.fx.burst([st.x, st.y + 0.3, st.z], 14, [0.55, 0.45, 0.32], 2.2, 0.7, 0.08); } g.net && g.net.onBuild && g.net.onBuild('add', p); return p; }
    const up = this.nextUpgrade(cl); if (!up) return null; const nt = up.data.tier + 1; const c = this._cost(up.type, nt); if (!pay(c)) return null; up.data.tier = nt; up.data.hp = maxHp(up.type, nt); up.data.spent = c; if (g.struct) g.struct.grow.set(up, 0.35);
    if (near) { g.audio.play('build', { at: [up.x, up.y + 1, up.z], max: 60 }); g.fx.burst([up.x, up.y + 1.2, up.z], 18, nt === 2 ? [0.6, 0.6, 0.6] : [0.55, 0.42, 0.28], 2.5, 0.8, 0.08); } g.net && g.net.onBuild && g.net.onBuild('data', up); return up; }
  // muro: para entrar ou sair o Andarilho passa pelo portão
  _via(a, pos, gx, gz) { const cl = this.clanOf(a); if (!cl || !cl._plan) return null; const R = cl.rot || 0, c = Math.cos(R), s = Math.sin(R); const loc = (x, z) => { const dx = x - cl.base[0], dz = z - cl.base[1]; return [dx * c - dz * s, dx * s + dz * c]; };
    const inside = (x, z) => { const [u, v] = loc(x, z); return Math.abs(u) < 10.4 && Math.abs(v) < 10.4; }; const A = inside(pos[0], pos[2]), B = inside(gx, gz); if (A === B) return null; if (!cl._plan.some((st) => st.muro && this._has(st))) return null;
    const W = this._W(cl), gIn = W(0, -8.6), gOut = W(0, -15.6); if (A) return Math.hypot(pos[0] - gIn[0], pos[2] - gIn[1]) < 2.2 ? gOut : gIn; return Math.hypot(pos[0] - gOut[0], pos[2] - gOut[1]) < 2.2 ? gIn : gOut; }
  _clanTick(cl) { this._gateTick(cl); const cab = this.cabinetOf(cl); cl.res = cl.res || { wood: 0, stone: 0, scrap: 0 };
    if (cab) { const cnt = (id) => (cab.items || []).reduce((n, q) => n + (q && q[0] === id ? q[1] : 0), 0); if (cab._snap) for (const k of ['wood', 'stone', 'scrap']) { const now = cnt(k); if (now < cab._snap[k]) cl.res[k] = Math.max(0, (cl.res[k] || 0) - (cab._snap[k] - now)); } // jogador roubou do armário
      cab.items = ['wood', 'stone', 'scrap'].map((k) => [k, Math.floor(cl.res[k] || 0)]).filter((q) => q[1] > 0); cab._snap = { wood: cnt('wood'), stone: cnt('stone'), scrap: cnt('scrap') }; }
    if (!cl._lkT || this.g.env.elapsed - cl._lkT > 20) { cl._lkT = this.g.env.elapsed; const mine = this._aiPieces(cl.id); const minT = Math.min(3, ...mine.filter((p) => STYPES[p.type] && p.data && p.data.tier !== undefined).map((p) => p.data.tier)); if (minT >= 2) for (const p of mine) { const L = p.data && p.data.lock; if (L && L.kind === 'wood') Object.assign(L, { id: 'lock_iron', kind: 'iron', hp: 450 }); } } }
  _gateTick(cl) { const st = cl._plan && cl._plan.find((q) => q.gate); if (!st) return; const p = this._has(st); if (!p || (p.data && p.data.blown)) return; const g = this.g;
    const near = (r) => this.agents.some((a) => a.clan === cl.id && a.c && !a.c.dead && Math.hypot(a.c.pos[0] - p.x, a.c.pos[2] - p.z) < r); const want = near(7) ? true : near(12) ? p.open : false;
    if (!!p.open !== want) { p.open = want; for (const c of p.colliders) if (c.leaf) c.ghost = want; if (Math.hypot(p.x - g.player.pos[0], p.z - g.player.pos[2]) < 50) g.audio.play('door', { at: [p.x, p.y + 1, p.z] }); } }
  // ---------- fome e sede: tem que caçar, assar, buscar água e ferver, como um jogador ----------
  _vitals(a, dt) { const g = this.g; a.food = Math.max(0, (a.food ?? 100) - dt * 100 / FOOD_S); a.water = Math.max(0, (a.water ?? 100) - dt * 100 / WATER_S);
    const near = a.c && Math.hypot(a.c.pos[0] - g.player.pos[0], a.c.pos[2] - g.player.pos[2]) < 30;
    if (a.water < 70) { const i = a.bag.findIndex((q) => q[0] === 'water'); if (i >= 0) { this._take(a, i); a.water = Math.min(100, a.water + 35); if (near) g.audio.play('drink', { at: a.c.pos }); } }
    if (a.food < 70) { const i = a.bag.findIndex((q) => ITEMS[q[0]] && ITEMS[q[0]].type === 'food' && !COOK[q[0]] && !(ITEMS[q[0]].risk > 0.3 && !(ITEMS[q[0]].human && a.kuru))); if (i >= 0) { const it = ITEMS[a.bag[i][0]]; this._take(a, i); a.food = Math.min(100, a.food + (it.food || 20)); if (near) g.audio.play('eat', { at: a.c.pos }); } }
    if (a.food <= 0 || a.water <= 0) { a.starve = (a.starve || 0) + dt; if (a.c && !a.c.dead && a.starve > 20) { a.starve = 0; g.creatures.damage(a.c, 12, 0, 'fome'); } else if (!a.c && a.starve > 240) { a.starve = 0; a.dead = Date.now() + RESPAWN_MS; a.bag = []; } } else a.starve = 0; }
  // arma achada: se for melhor que a dele, passa a usar (a antiga vai para a mochila)
  _arm(a) { const c = a.c; if (!c || c.dead) return; let best = null; for (const q of a.bag) { const w = npcW(q[0]); if (w && NPC_WEAPONS[w] && WRANK[w] > (WRANK[c.weapon] || 0) && (!best || WRANK[w] > WRANK[npcW(best)])) best = q[0]; }
    if (!best) return; const w = npcW(best); const i = a.bag.findIndex((q) => q[0] === best); this._take(a, i); if (c.wItem || ITEMS[c.weapon]) a.bag.push([c.wItem || c.weapon, 1]); c.weapon = w; c.wItem = best; c.W = NPC_WEAPONS[w]; c.burst = 0; c.fireCd = 0.5; c._rig = null; c._rigOn = false;
    if (c.loadout) { c.loadout.weapon = [[best, 1]]; const am = (ITEMS[best] && ITEMS[best].ammo) || NPC_WEAPONS[w].ammo; if (am && ITEMS[am]) c.loadout.weapon.push([am, 6 + Math.floor(Math.random() * 8)]); } this.g.audio.play('click', { at: c.pos }); }
  _take(a, i) { const q = a.bag[i]; q[1]--; if (q[1] <= 0) a.bag.splice(i, 1); }
  _bagHas(a, pred) { return a.bag.some((q) => pred(q[0])); }
  // escolhe o que fazer pela necessidade: água para ferver, carne para assar, ou ir buscar
  _needsJob(a) { const g = this.g, cl = this.clanOf(a); if (!cl) return false; const W = this._W(cl), fire = W(-2.4, 1.2), fireGoal = [fire[0] + 1.3, fire[1]];
    const raw = (id) => !!COOK[id] && (id !== 'meat_human' || a.kuru);
    if (a.water < 45) { if (this._bagHas(a, (id) => id === 'dirtywater')) { a.act = 'cook'; a.goal = fireGoal; a.wait = 0; return true; }
      for (let k = 0; k < 80; k++) { const ang = Math.random() * 6.28, r = 20 + Math.random() * 260; const x = a.pos[0] + Math.cos(ang) * r, z = a.pos[1] + Math.sin(ang) * r; const h = g.world.height(x, z); if (h > WATER + 0.3 && h < WATER + 1.8 && [[5, 0], [-5, 0], [0, 5], [0, -5]].some(([u, q]) => g.world.height(x + u, z + q) < WATER && !g.world.isSalt(x + u, z + q))) { a.act = 'water'; a.goal = [x, z]; a.wait = 0; return true; } } }
    if (a.food < 45) { if (this._bagHas(a, raw)) { a.act = 'cook'; a.goal = fireGoal; a.wait = 0; return true; } a.act = 'hunt'; a.prey = null; const ang = Math.random() * 6.28, r = 60 + Math.random() * 140; a.goal = [a.pos[0] + Math.cos(ang) * r, a.pos[1] + Math.sin(ang) * r]; return true; }
    return false; }
  // fogueira da base: acende, assa a carne e ferve a água
  _cookAt(a) { const g = this.g, cl = this.clanOf(a); let n = 0; for (const q of a.bag) { const to = COOK[q[0]]; if (to && (q[0] !== 'meat_human' || a.kuru)) { q[0] = to; n += q[1]; } }
    if (a.c && cl) { const fp = g.build.pieces.find((p) => p.type === 'campfire' && Math.hypot(p.x - cl.base[0], p.z - cl.base[1]) < 6); if (fp) { const d = fireData(fp); if (!fp.lit) { d.burn = Math.max(d.burn || 0, 40); d.burnId = d.burnId || 'wood'; fp.lit = true; } } } return n; }
  // corpo por perto (bicho, robô, NPC, jogador): vai lá e saqueia
  _scav(a, o) { a.act = 'scavenge'; a.tgt = o; const p = o.pos ? [o.pos[0], o.pos[2]] : [o.x, o.z]; a.goal = p; a.wait = 0; }
  _lootFind(a, c) { const g = this.g; for (const o of g.creatures.list) { if (!o.dead || o === c || o.looted || o.aiLooted || o.avatar) continue; if (Math.abs(o.pos[0] - c.pos[0]) > 30 || Math.abs(o.pos[2] - c.pos[2]) > 30) continue; return o; }
    for (const d of g.drops || []) { if (!d.items || !d.items.length || d.aiSkip) continue; if (Math.abs(d.x - c.pos[0]) < 25 && Math.abs(d.z - c.pos[2]) < 25 && g.physics.rayFree([c.pos[0], c.pos[1] + 1.6, c.pos[2]], [d.x, d.y + 0.3, d.z], 0.05) > 0.95) return d; } return null; } // só o que ele vê
  _lootIt(a, o) { const g = this.g, cl = this.clanOf(a); const add = (id, n) => { if (ITEMS[id] && n > 0) a.bag.push([id, n]); };
    if (o.items) { const i = (g.drops || []).indexOf(o); if (i < 0) return; for (const [id, n] of o.items) add(id, n); g.drops.splice(i, 1); g._dirtyAll && g._dirtyAll(); this._arm(a); return; } // mochila de jogador morto, itens no chão
    if (!o.dead || o.aiLooted) return; o.aiLooted = true; const d = o.def;
    if (d.human || o.npc) { const L = o.loadout || {}; for (const [id, n] of [...(L.weapon || []), ...(L.misc || []), ...(L.clothes || [])]) add(id, n); if (L.pack) add(L.pack, 1); o.loadout = { weapon: [], clothes: [], misc: [] }; o.searched = true; if (cl && cl.kuru) { add('meat_human', 3); g.creatures.remove(o); } return; }
    for (const [id, x, y] of d.loot || []) add(id, x + Math.floor(Math.random() * (y - x + 1))); for (const [id, pr] of d.lootChance || []) if (Math.random() < pr) add(id, 1); if (!d.robot && !d.small) add('bone', 1 + Math.floor(Math.random() * 2));
    o.looted = true; g.net && g.net.onLoot && g.net.onLoot(o, true); g.creatures.remove(o); if (a.c && Math.hypot(o.pos[0] - g.player.pos[0], o.pos[2] - g.player.pos[2]) < 50) { g.audio.play(d.robot ? 'metal' : 'butcher', { at: o.pos }); g.fx.burst([o.pos[0], o.pos[1] + 0.3, o.pos[2]], 14, d.robot ? [0.6, 0.6, 0.65] : [0.55, 0.04, 0.04], 2.2, 0.5, 0.05); } }
  _aiPieces(clanId) { return this.g.build.pieces.filter((p) => p.data && p.data.owner === 'ai:' + clanId); }
  inMilSite(a, x, z) { const st = a.site; return !!st && Math.hypot(x - st.x, z - st.z) < (st.r || 115) + 25; }
  _playerPieces() { const g = this.g, me = g.struct ? g.struct.myId() : 'me'; return g.build.pieces.filter((p) => { const o = p.data && p.data.owner; if ((this.clans || []).some((q) => Math.hypot(q.base[0] - p.x, q.base[1] - p.z) < 14)) return false; return !(o && String(o).startsWith('ai:')) && (!o || o === me || (g.net && g.net.peers && [...g.net.peers.values()].some((q) => q.pid === o))); }); }
  // chegou no objetivo (simulado ou com corpo)
  _arrive(a) { const g = this.g;
    if (a.act === 'scavenge') { if (a.tgt) this._lootIt(a, a.tgt); a.tgt = null; a.goal = null; this._pick(a); return; }
    if (a.act === 'cook') { this._cookAt(a); a.goal = null; this._pick(a); return; }
    if (a.act === 'water') { a.bag.push(['dirtywater', 2 + Math.floor(Math.random() * 2)]); if (a.c && Math.hypot(a.c.pos[0] - g.player.pos[0], a.c.pos[2] - g.player.pos[2]) < 40) g.audio.play('splash', { at: a.c.pos }); a.goal = null; this._pick(a); return; }
    if (a.act === 'hunt' && !a.c) { if (Math.random() < 0.7) a.bag.push([['meat_deer', 'meat_boar', 'meat_cow', 'meat_chicken'][Math.floor(Math.random() * 4)], 2]); a.goal = null; this._pick(a); return; }
    if (a.act === 'gather') { const cl = this.clanOf(a); if (cl) { cl.res = cl.res || { wood: 0, stone: 0 }; const n = a.res === 'stone' ? 5 + Math.floor(Math.random() * 4) : 8 + Math.floor(Math.random() * 5); cl.res[a.res || 'wood'] += n; } if (a.c && a.tgt) this._harvest(a, a.tgt); a.tgt = null; a.goal = null; this._pick(a); return; }
    if (a.act === 'build') { const cl = this.clanOf(a); if (cl) for (let k = 0; k < (a.c ? 1 : 3); k++) if (!this._work(cl, a)) break; a.goal = null; this._pick(a); return; }
    if (a.act === 'loot' && a.tgt && !a.tgt.looted) { const cl0 = this.clanOf(a); if (cl0) { cl0.res = cl0.res || {}; cl0.res.scrap = (cl0.res.scrap || 0) + 3 + Math.floor(Math.random() * 4); } a.tgt.looted = true; const pool = ['canned', 'water', 'bandage', 'scrap', 'cloth', 'ammo42', 'pistol', 'wood', 'iron']; for (let i = 0; i < 2; i++) { const id = pool[Math.floor(Math.random() * pool.length)]; if (ITEMS[id]) a.bag.push([id, ITEMS[id].stack > 1 ? 1 + Math.floor(Math.random() * 4) : 1]); } if (g._dirtyAll) g._dirtyAll(); }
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
    if (!c.target && !['raid', 'raidai', 'military', 'scavenge'].includes(a.act)) { c.lootScanT = (c.lootScanT || 0) - dt; if (c.lootScanT <= 0) { c.lootScanT = 1.2; const o = this._lootFind(a, c); if (o) this._scav(a, o); } }
    if (!a.rat && g.world.toxicAt(c.pos[0], c.pos[2]) > 0) { const dx = c.pos[0] - TOXIC.x, dz = c.pos[2] - TOXIC.z, L = Math.hypot(dx, dz) || 1; a.act = 'roam'; a.tgt = null; a.goal = [TOXIC.x + dx / L * (TOXIC.r + 40), TOXIC.z + dz / L * (TOXIC.r + 40)]; }
    if (!a.goal) this._pick(a); let [gx, gz] = a.goal; let speed = def.walk * 1.5, face = null;
    if (a.act === 'scavenge' && a.tgt && Math.hypot(gx - c.pos[0], gz - c.pos[2]) < 1.8) { a.wait = (a.wait || 0) + dt; c.holdTool = 'knife'; c.raidCd = (c.raidCd || 0) - dt; if (c.raidCd <= 0) { c.raidCd = 0.9; c.anim.playAction(C.thrust || C.chop || C.punch, { mask: C.masks.upper, fadeIn: 0.05, fadeOut: 0.15 }); } if (a.wait > 3) { a.wait = 0; this._arrive(a); } NP._move(c, dt, 0, Math.atan2(gx - c.pos[0], gz - c.pos[2]), dist); return true; }
    if (a.act === 'cook' && Math.hypot(gx - c.pos[0], gz - c.pos[2]) < 2) { a.wait = (a.wait || 0) + dt; if (a.wait > 0.3 && !a.lit) { a.lit = true; const cl = this.clanOf(a); const fp = cl && g.build.pieces.find((p) => p.type === 'campfire' && Math.hypot(p.x - cl.base[0], p.z - cl.base[1]) < 6); if (fp && !fp.lit) { const d = fireData(fp); d.burn = Math.max(d.burn || 0, 40); d.burnId = d.burnId || 'wood'; fp.lit = true; } } if (a.wait > 9) { a.wait = 0; a.lit = false; this._arrive(a); } NP._move(c, dt, 0, null, dist); return true; }
    // base militar: entra agachado devagar para não ser percebido (se for visto, a IA de combate assume e troca tiro)
    c.sneak = a.act === 'military' && this.inMilSite(a, c.pos[0], c.pos[2]); if (c.sneak) speed = def.walk * 0.75;
    // caça: procura um bicho perto e atira nele
    if (a.act === 'hunt') { let prey = a.prey && !a.prey.dead && g.creatures.list.includes(a.prey) ? a.prey : null; if (!prey) { let bd = 70; for (const o of g.creatures.list) { if (o.dead || o.def.robot || o.def.human || o.avatar || o.npc || o.def.fly) continue; const d = Math.hypot(o.pos[0] - c.pos[0], o.pos[2] - c.pos[2]); if (d < bd) { bd = d; prey = o; } } a.prey = prey; }
      if (prey) { const d = Math.hypot(prey.pos[0] - c.pos[0], prey.pos[2] - c.pos[2]); const ang = Math.atan2(prey.pos[0] - c.pos[0], prey.pos[2] - c.pos[2]); face = ang;
        if (c.W.gun && d < c.W.range * 0.9) { speed = 0; if (c.fireCd <= 0 && Math.abs(((c.yaw - ang + 9.42) % 6.283) - 3.14) < 0.3) { const T0 = c.target; c.target = prey; NP._fire(c, prey.pos, d); c.target = T0; } }
        else if (!c.W.gun && d < c.W.reach + 0.3) { speed = 0; if (c.attackCd <= 0) { c.attackCd = c.W.cd; c.anim.playAction(C.chop || C.punch, { mask: C.masks.upper, fadeIn: 0.05, fadeOut: 0.15 }); NP.hitRobot(prey, c.W.dmg, c); } }
        else speed = def.run;
        if (prey.dead) { a.prey = null; this._scav(a, prey); }
        NP._move(c, dt, speed, face, dist); return true; } }
    c.holdTool = a.act === 'gather' && Math.hypot(gx - c.pos[0], gz - c.pos[2]) < 6 ? (a.res === 'stone' ? 'pickaxe' : 'axe') : a.act === 'build' && Math.hypot(gx - c.pos[0], gz - c.pos[2]) < 6 ? 'hammer' : null;
    // coleta: golpes de machado na árvore / picareta na pedra por uns segundos
    if (a.act === 'gather' && Math.hypot(gx - c.pos[0], gz - c.pos[2]) < 2.2) { const t = a.tgt; if (t) face = Math.atan2(t.x - c.pos[0], t.z - c.pos[2]); a.wait = (a.wait || 0) + dt; c.raidCd = (c.raidCd || 0) - dt; if (c.raidCd <= 0) { c.raidCd = 1.1; c.anim.playAction(C.chop || C.punch, { mask: C.masks.upper, fadeIn: 0.05, fadeOut: 0.15 }); if (dist < 60) g.audio.play(a.res === 'stone' ? 'mine' : 'chop', { at: c.pos, max: 50 }); } if (a.wait > 6.5) { a.wait = 0; this._arrive(a); } NP._move(c, dt, 0, face, dist); return true; }
    // construção: vai erguendo as peças da base, uma de cada vez
    if (a.act === 'build' && Math.hypot(gx - c.pos[0], gz - c.pos[2]) < 3) { const cl = this.clanOf(a); a.wait = (a.wait || 0) + dt; if (a.wait > 2.2) { a.wait = 0; const st = cl && this._work(cl, a); if (!st) { this._arrive(a); return true; } c.anim.playAction(C.chop || C.punch, { mask: C.masks.upper, fadeIn: 0.05, fadeOut: 0.15 }); face = Math.atan2(st.x - c.pos[0], st.z - c.pos[2]); } NP._move(c, dt, 0, face, dist); return true; }
    // pesca: para na beira d'água um tempo
    if (a.act === 'fish' && Math.hypot(gx - c.pos[0], gz - c.pos[2]) < 3) { a.wait = (a.wait || 0) + dt; if (a.wait > 20) this._arrive(a); NP._move(c, dt, 0, c.yaw, dist); return true; }
    // invasão: bate na peça da sua base até cair
    if ((a.act === 'raid' || a.act === 'raidai') && a.tgt) { const p = a.tgt; if (!g.build.pieces.includes(p)) { const nx = (a.act === 'raidai' ? this._aiPieces(a.rival) : this._playerPieces()).filter((q) => Math.hypot(q.x - p.x, q.z - p.z) < 25)[0]; if (nx) { a.tgt = nx; a.goal = [nx.x, nx.z]; } else { a.tgt = null; this._pick(a); } NP._move(c, dt, 0, null, dist); return true; }
      const d = Math.hypot(p.x - c.pos[0], p.z - c.pos[2]); if (d < 2.4) { face = Math.atan2(p.x - c.pos[0], p.z - c.pos[2]); c.raidCd = (c.raidCd || 0) - dt; if (c.raidCd <= 0) { c.raidCd = 1.3; c.anim.playAction(C.chop || C.punch, { mask: C.masks.upper, fadeIn: 0.05, fadeOut: 0.15 }); g.audio.play('hit', { at: c.pos }); if (g.noise) g.noise(c.pos, 35, 'pancada', c); this._raidHit(a, p, 45); } NP._move(c, dt, 0, face, dist); return true; } }
    // longe do objetivo: se tiver um veículo pronto perto, vai de carro
    { const via = this._via(a, c.pos, gx, gz); if (via) { gx = via[0]; gz = via[1]; } }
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
    const blocked = !this.okTox(a, nx, nz) || w.height(nx, nz) < WATER + 0.3 || Math.abs(w.height(nx, nz) - w.height(v.x, v.z)) > 0.9 * Math.max(0.2, v.speed * dt * 2) || g.physics.query(nx, nz, 2.5).some((q) => q !== v.col && !q.ghost && !q.camOnly && !q.isPlayer && q.y1 > v.y + 0.4 && q.y0 < v.y + 1.2 && g.physics.insideXZ(q, nx, nz, 0.9));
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
