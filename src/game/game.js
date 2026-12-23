// Núcleo do jogo: inicialização, laço principal, renderização do mundo, interação, sobrevivência,
// combate, coleta, regeneração do mundo e salvamento.
import * as BK from './bunkers.js';
import { Renderer } from '../engine/renderer.js';
import { MeshBuilder } from '../engine/mesh.js';
import { mat4, quat, clamp, rng, angleDiff, lerp } from '../engine/math.js';
import { World, WATER, RUINS, TOXIC } from './world.js';
import { WorldStream, fenceKey } from './stream.js';
const STREAM = { fenceKey };
import { rollLoot, FURN_NAMES, LOOT_MUL } from './loot.js';
import { PowerSystem, PRINTS } from './power.js';
import { BK_COR } from './bunkers.js';
import { Grapple } from './grapple.js';
import { FishLife, flashlightMesh } from './fishlife.js';
import { itemGlbMesh } from './glbitems.js';
import { glbPlantMesh, glbCount, variantOf } from './treesglb.js';
import * as FARM from './farm.js';
import { HeroModels, HERO_COUNT, HERO_NAMES, HERO_HAIR } from './hero.js';
import { iconSrc as FARM_ICON } from './farm_icons.js';
import { Gore, partOf, PART_BIT, severChance, canSever } from './gore.js';
import { Survivors } from './survivors.js';
import { Trains } from './trains.js';
import { Torch, blowtorchMesh } from './torch.js';
import { PowerTools, chainsawMesh, minerDrillMesh } from './powertools.js';
import { SawScorpions } from './sawscorpion.js';
import { PipeSystem, PIPE_ITEMS, pipeHandMesh } from './pipes.js';
import { ADDONS } from './addons.js';
import { Cloud } from './cloud.js';
import { newCode, normCode, showCode, DB as RtcDB } from './rtc.js';
import { Storms } from './storms.js';
import { GroundLoot } from './groundloot.js';
import { Labs } from './labs.js';
import { Missions, SAFE_R } from './missions.js';
import { Markers } from './markers.js';
import { Rest } from './rest.js';
import { Furnaces } from './furnace.js';
import * as BM from './basemeshes.js';
import { Geiger } from './geiger.js';
import { geigerMesh } from './machines.js';
import * as MXS from './machines.js';
import * as HOUSES from './houses.js';
import * as VEH from './vehicles.js';
import * as TOWN from './town.js';
import * as FIRE from './campfire.js';
import { Convoys, porterLoadMesh } from './convoy.js';
import { segDist as segDistG } from './world.js';
import { NPCManager } from './npcs.js';
import * as NPCMOD from './npcs.js';
import { Grenades, grenadeMesh, GREN } from './grenades.js';
import { M as MM, hex as HX } from '../engine/mesh.js';
import { tigerGatlingMesh as TIGERGUN } from './androids.js';
import * as MECHA from './androids.js';
const NVG_CAP = 900; // ~15 min de uso por bateria
import { WorldMap } from './map.js';
import { Physics } from './physics.js';
import { Input } from './input.js';
import { ThirdPersonCamera } from './camera.js';
import { Player } from './player.js';
import { makeHumanSkeleton, buildHumanClips } from './humanoid.js';
import { Thrower } from './throwing.js';
import { buildChibiMesh as buildPlayerMesh, makeChibiSkeleton, LOOK_DEFAULT, HAIR_STYLES, FEM_LOOK, SKIN_TONES, FACE_COUNT } from './chibi.js';
import * as P from './props.js';
import { makeFoliageAtlas } from './textures.js';
import { Firearms } from './firearms.js';
import { gunMesh, GUNS, arrowMesh, scopeMesh, SCOPES, SCOPE_MOUNT, magMesh, attSlots, fits, silencerMesh, silMount, magFor } from './weapons.js';
import { SKILLS, SKILL_OF, quickClass, slotClass, skillBase, skillLvl } from './items.js';
import { BATT, FREE, RADV, rollPockets } from './items.js';
import { ITEMS, Inventory, RECIPES, GridInventory, PACKS, POCKETS, PIECES, itemKg, CARRY_KG, MAX_KG, CLOTH_SLOTS, SLOT_NAMES, LARGE } from './items.js';
import { BuildSystem } from './building.js';
import { CreatureManager, buildCreatureAssets } from './creatures.js';
import { Environment, FX } from './environment.js';
import { GameAudio } from './audio.js';
import { SmokeSignals } from './smoke.js';
import { Admin } from './admin.js';
import { Helis } from './heli.js';
import { Fishing, rodMesh } from './fishing.js';
import { Territory, LOCKS, isContainer, CHESTS } from './territory.js';
const CHESTS_HP = Object.fromEntries(Object.entries(CHESTS).map(([k, v]) => [k, v.hp]));
import { TouchControls } from './touch.js';
import { Voice } from './voice.js';
import { Blasts } from './blasts.js';
import * as STR from './struct.js';
export const BOX_HOLD = mat4.compose([0, 0.72, 0.5], 0, 0.9); // onde o baú fica nas mãos (local do boneco)
const CHEST_KG = { chest: 10, chest_wi: 22, chest_iron: 38 }, CHEST_LIFT_KG = 40; // peso do baú vazio; acima disso (com o que tem dentro) não levanta
import { Mining } from './mining.js';
import { Net } from './net.js';
import { UI } from './ui.js';
import { loadModelOverride } from '../engine/gltf.js';

const URLQ = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams(''); const OFFICIAL_ROOM = /^oficial[1-9]$/.test(URLQ.get('room') || '') && URLQ.get('oficial') === '1' ? URLQ.get('room') : null;
const WORLDS_KEY = 'ilhaperdida_worlds', PERSONAL = ['player', 'inv', 'quick', 'equip', 'skills', 'look', 'jerryFuel', 'ptools'];
let SAVE_KEY = OFFICIAL_ROOM ? 'ilhaperdida_save_' + OFFICIAL_ROOM : 'ilhaperdida_save_v1', SET_KEY = 'ilhaperdida_settings_v1';
// configuração do mundo (Criar mundo): dificuldade, robôs, NPCs, loot, duração do dia, fome/sede
export const WCFG_DEFAULT = { diff: 1, robots: 1, npcs: 1, loot: 1, day: 1, hunger: 1 };
const CELL = 64;
const PISTOLS = ['pistol35', 'pistol', 'pistol65'], RIFLES = ['rifle540', 'rifle', 'rifle577'], SNIPERS = ['sniper745', 'sniper', 'sniper790'];
const pick3 = (a) => a[Math.floor(Math.random() * a.length)];
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

class InstGroup {
  constructor(game, mesh, opts = {}) { this.game = game; this.mesh = mesh; this.opts = opts; this.cells = new Map(); }
  key(x, z) { return Math.floor(x / CELL) + ',' + Math.floor(z / CELL); }
  add(o) { const k = this.key(o.x, o.z); let c = this.cells.get(k); if (!c) this.cells.set(k, (c = { objs: [], dirty: true, batch: null, cx: (Math.floor(o.x / CELL) + 0.5) * CELL, cz: (Math.floor(o.z / CELL) + 0.5) * CELL })); c.objs.push(o); o._grp = this; (o._cells || (o._cells = new Map())).set(this, c); c.dirty = true; }
  remove(o) { const c = o._cells && o._cells.get(this); if (!c) return; const i = c.objs.indexOf(o); if (i >= 0) c.objs.splice(i, 1); o._cells.delete(this); c.dirty = true;
    if (!c.objs.length) { const r = this.game.renderer; r.disposeBatch(c.batch); r.disposeBatch(c.lod); for (const b of [...(c.vb || []), ...(c.vl || [])]) if (b) r.disposeBatch(b); this.cells.delete(this.key(o.x, o.z)); } }
  // cada objeto guarda a célula de CADA grupo (árvore e toco compartilham o mesmo objeto)
  dirty(o) { const c = o._cells && o._cells.get(this); if (c) c.dirty = true; }
  render(items, cam, maxDist) {
    for (const c of this.cells.values()) {
      if (Math.hypot(c.cx - cam[0], c.cz - cam[2]) > maxDist + CELL * 0.71) continue;
      if (c.dirty) {
        const vis = c.objs.filter((o) => this.opts.show(o)); const m = new Float32Array(vis.length * 16), col = new Float32Array(vis.length * 4); const tmp = mat4.create();
        vis.forEach((o, i) => { mat4.fromTRS(tmp, [o.x, o.y + (this.opts.yOff || 0), o.z], quat.fromEuler(o.rx || 0, o.rot || 0, 0), [o.s || 1, (o.s || 1) * (o.sy || 1), o.s || 1]); m.set(tmp, i * 16); const t = this.opts.tint ? this.opts.tint(o) : null; col.set(t || [1, 1, 1, 1], i * 4); });
        if (this.opts.variants) { /* várias malhas no mesmo grupo (árvores/plantas novas): um lote por variante */ const V = this.opts.variants, n = V.length; const by = V.map(() => []); vis.forEach((o, i) => by[this.opts.vOf(o, n)].push(i)); c.vb = c.vb || []; c.vl = c.vl || [];
          for (let v = 0; v < n; v++) { const ids = by[v]; const mm = new Float32Array(ids.length * 16), cc = new Float32Array(ids.length * 4); ids.forEach((i, j) => { mm.set(m.subarray(i * 16, i * 16 + 16), j * 16); cc.set(col.subarray(i * 4, i * 4 + 4), j * 4); });
            if (c.vb[v]) c.vb[v].update(mm, cc); else c.vb[v] = this.game.renderer.createInstanced(V[v], mm, cc); if (this.opts.lodVariants) { if (c.vl[v]) c.vl[v].update(mm, cc); else c.vl[v] = this.game.renderer.createInstanced(this.opts.lodVariants[v], mm, cc); } c.vb[v]._n = ids.length; }
          c.dirty = false; }
        else { if (c.batch) c.batch.update(m, col); else c.batch = this.game.renderer.createInstanced(this.mesh, m, col);
        if (this.opts.lod) { if (c.lod) c.lod.update(m, col); else c.lod = this.game.renderer.createInstanced(this.opts.lod, m, col); }
        c.dirty = false; }
      }
      if (this.opts.variants) { const far = this.opts.lodVariants && Math.hypot(c.cx - cam[0], c.cz - cam[2]) > (this.opts.lodDist || 80); for (let v = 0; v < c.vb.length; v++) { if (!c.vb[v] || !c.vb[v]._n) continue; items.push({ batch: far ? c.vl[v] : c.vb[v], wind: this.opts.wind, shadow: this.opts.shadow, emissive: this.opts.emissive, doubleSided: this.opts.doubleSided }); } continue; }
      const far = this.opts.lod && Math.hypot(c.cx - cam[0], c.cz - cam[2]) > (this.opts.lodDist || 80);
      items.push({ batch: far ? c.lod : c.batch, wind: this.opts.wind, shadow: this.opts.shadow, emissive: this.opts.emissive, doubleSided: this.opts.doubleSided, tex: this.opts.tex, alphaTest: !!this.opts.tex });
    }
  }
}

// raio (m) em que robôs, animais e NPCs ouvem cada som feito pelo jogador
// agachado, no cover ou escondido: os sons do próprio corpo não chamam ninguém (só barulho forte: corte, mineração, construção, motor, vidro…)
const LOUD = new Set(['chop', 'mine', 'treefall', 'rockbreak', 'build', 'engineStart', 'glass', 'death']);
// quanto cada pancada rende (madeira na árvore, pedra/minério na rocha)
export function gatherN(hand, kind) { if (!hand) return 1; return (kind === 'chop' ? hand.gather : hand.gatherM) || 1; }
export const HIT_CHANCE = 0.6; // chance de um inimigo acertar o jogador
const NOISE_R = { step: 9, jump: 6, land: 10, groan: 20, hurt: 14, cough: 16, swapWeapon: 9, ladder: 10, ladderSlide: 14, door: 12, drink: 6, gulp: 6, eat: 6, bite: 6, pickup: 4, swing: 5, chop: 26, mine: 26, treefall: 45, rockbreak: 30, build: 20, craft: 6, wash: 8, splash: 10, swim: 6, punch: 8, pour: 6, engineStart: 50, glass: 28, unscrew: 3, pillShake: 4, swallow: 3, cloth: 3, page: 2, magOut: 6, magIn: 6, bolt: 8, pump: 10, dryfire: 4, fireLight: 6, death: 20, climb: 6, butcher: 10 };
// o que dá para fabricar na mão (fora da bancada): mochila improvisada, corda e ferramentas de pedra; o resto só na bancada
export const HAND_CRAFT = new Set(); // não existe mais fabricação na mão: tudo sai das bancadas
export const HAND_PIECES = ['campfire', 'bench_pilao', 'bench', 'bench_carp', 'bench_textil', 'bench_med', 'bench_guns', 'bench_tech', 'bench_mech', 'bench_metal', 'furnace', 'flag'];
// habilidades: no modo Deus (Criar fácil) tudo fica liberado, sem precisar ler os livros
class SkillSet extends Set { has(k) { return !!(SkillSet.god && SkillSet.god()) || super.has(k); } }
export class Game {
  static HERO_COUNT = HERO_COUNT; static HERO_NAMES = HERO_NAMES; static HAIR_STYLES = HERO_HAIR; static FACE_COUNT = FACE_COUNT; static SKIN_TONES = SKIN_TONES; static FEM_LOOK = FEM_LOOK; static LOOK_DEFAULT = LOOK_DEFAULT; static HAND_CRAFT = HAND_CRAFT; static HAND_PIECES = HAND_PIECES;
  constructor(canvas) {
    this.canvas = canvas; this.state = 'loading'; this.storageOk = true;
    const mobile = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const defaults = { master: 0.8, sfx: 0.9, ambient: 0.7, music: 0.35, sens: 1, invertY: false, goreCam: true, shadows: !mobile, grass: mobile ? 0.25 : 1, viewDist: mobile ? 'curta' : 'normal', res: mobile ? 0.8 : 1, enemyMul: 1, autoRes: mobile, fpsCap: mobile ? 30 : 0, v: 5, quality: mobile ? 'baixa' : 'alta', ssao: !mobile, bloom: !mobile, fxaa: !mobile, detail: mobile ? 0.5 : 1 };
    const saved = this._loadJSON(SET_KEY) || {}; if (!(saved.v >= 2)) { delete saved.res; delete saved.autoRes; } // migração: resolução cheia, nítida
    if (mobile && saved.v === 4) { delete saved.res; delete saved.autoRes; } // celular: imagem mais nítida (antes ficava pixelada)
    if (mobile && !(saved.v >= 4)) { for (const k of ['res', 'autoRes', 'quality', 'shadows', 'ssao', 'bloom', 'fxaa', 'grass', 'viewDist', 'detail']) delete saved[k]; } // celular: nova escala de resolução (pixel da tela, sem multiplicar pela densidade)
    this.mobile = mobile;
    this.settings = Object.assign(defaults, saved); this.settings.v = 4;
    this.renderer = new Renderer(canvas); this.audio = new GameAudio(); { const A = this.audio, orig = A.play.bind(A); A.play = (name, o = {}) => { const res = orig(name, o); const R = NOISE_R[name]; const P0 = this.player; const quiet = P0 && (P0.crouch || P0.inCover || P0.hidden) && !LOUD.has(name); if (R && !quiet && !o.at && !o.noNoise && P0 && !P0.dead && this.state === 'playing') this.noise(this.player.pos, name === 'step' ? R * (o.vol ?? 1) : R, name === 'step' ? 'passo' : name); return res; }; } this.audio.listener = () => this.cam ? { eye: this.cam.eye, yaw: Math.atan2(this.cam.target[0] - this.cam.eye[0], this.cam.target[2] - this.cam.eye[2]) } : null; this.ui = new UI(this); this.input = new Input(canvas, this.ui); this.touchUI = new TouchControls(this); this.voice = new Voice(this);
    this.cam = new ThirdPersonCamera(); this.env = new Environment(this); this.fx = new FX(this);
    this.guns = new Firearms(this); this.gore = new Gore(this); this.npcs = new NPCManager(this); this.fires = new FIRE.Campfires(this); this.convoys = new Convoys(this); this.survivors = new Survivors(this); this.trains = new Trains(this); this.thrower = new Thrower(this); this.torch = new Torch(this); this.ptools = new PowerTools(this); this.sawsc = new SawScorpions(this); this.helis = new Helis(this); this.territory = new Territory(this); this.markers = new Markers(this); this.rest = new Rest(this); this.furnace = new Furnaces(this); this.fishing = new Fishing(this); this.grenades = new Grenades(this); this.smoke = new SmokeSignals(this); this.admin = new Admin(this); this.blasts = new Blasts(this); this.struct = new STR.StructSystem(this); this.net = new Net(this); this.inv = new GridInventory(); this._bigPockets = typeof window !== 'undefined' && !!window.__TEST_BIG_POCKETS; this.quick = Array(8).fill(null); this.inv.onChange = () => { this.syncHand && this.equip && this.syncHand(); if (this.ui.open) this.ui.refresh(); }; this.inv.onAdd = (id) => { this._autoQuick(id); this._toBack && this._toBack(id); };
    this.equip = this.freshEquip(); this._applyBack(); this.attach = {}; this.home = null; this.drops = []; this.logs = []; this.falling = []; this.projectiles = []; this.arrows = []; this.clouds = []; this.stats = { built: 0, kills: 0 };
    SkillSet.god = () => !!(this.admin && this.admin.on && this.admin.on.easy); this.lastFire = [0, 0]; this.saveT = 60; this.grassCells = new Map(); this.menuT = 0; this.playTime = 0;
    this.input.wantLock = true;
    this.input.canLock = () => this.state === 'playing' && !this.ui.anyOpen && !(this.struct && this.struct.radial) && !(this.labs && this.labs.task) && !(this.missions && this.missions.open); /* painel do laboratório / livro de missões: mouse livre */
    // Esc solta o mouse no navegador: pausa automaticamente para não deixar o jogo sem controle
    this.input.onUnlock = () => { if (this.state === 'playing' && performance.now() - (this._escResumeT || 0) > 600 && !this.ui.anyOpen && !(this.merchants && this.merchants.open) && !['shopPanel', 'questBook', 'maletaPanel', 'plList', 'tabWheel'].some((id) => { const e = document.getElementById(id); return e && !e.classList.contains('hidden'); }) && !document.querySelector('.askbox') /* caixa eletrônico e outras escolhas também */ /* janela do mercador, livro de missões ou maleta aberta: soltar o mouse não pausa */ && !this.build.mode && !this.player.sleeping && !(this.chat && (this.chat.open || performance.now() - (this.chat._closedAt || 0) < 400))) this.pause(); }; /* chat aberto: o mouse solta sem pausar */
    window.addEventListener('resize', () => this.renderer.resize());
    const persist = () => { if (this.state === 'playing' || this.state === 'paused') this.saveGame(false); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) { persist(); if (this.state === 'playing') this.pause(); } });
    window.addEventListener('pagehide', persist); window.addEventListener('beforeunload', persist);
  }
  _loadJSON(k) { try { const s = localStorage.getItem(k); return s ? JSON.parse(s) : null; } catch (e) { this.storageOk = false; return null; } }
  _saveJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { this.storageOk = false; return false; } }

  async init() {
    const r = this.renderer, ui = this.ui;
    const step = async (p, t) => { ui.loading(p, t); await nextFrame(); };
    await step(0.05, 'Gerando terreno da ilha…');
    this.world = new World(1337); const w = this.world; this.physics = new Physics(w); this.vehicles = new VEH.VehicleSystem(this); this.jerryFuel = 0;
    await step(0.25, 'Distribuindo florestas, rochas e cidades…');
    r.createWaterMesh(3000, 240, WATER);
    await step(0.4, 'Modelando personagem e animações…');
    const skel = makeChibiSkeleton(); const clips = buildHumanClips(skel, 'player');
    this.look = { ...LOOK_DEFAULT, ...(this._loadJSON(SAVE_KEY)?.look || {}) };
    this.hero = new HeroModels(this); /* personagem = GLB original */
    this.playerAssets = { skel, clips, mesh: r.createMesh(buildPlayerMesh(skel, this.look)) };
    await loadModelOverride(this, 'assets/models/models.json').catch(() => null);
    this.creatureAssets = buildCreatureAssets(r);
    this.tools = {}; for (const t of ['axe', 'scrapaxe', 'pickaxe', 'spear', 'scrapspear', 'shockspear', 'torch', 'knife', 'scrapknife', 'axe_iron', 'pickaxe_iron', 'knife_iron', 'machete']) this.tools[t] = r.createMesh(P.toolMesh(t)); this.tools.jerrycan = r.createMesh(VEH.jerrycanMesh()); this.tools.jack = r.createMesh(VEH.jackMesh(0.12)); this.tools.blueprint = r.createMesh(STR.blueprintRollMesh()); this.tools.hammer = r.createMesh(STR.hammerMesh()); this._sheetMesh = r.createMesh(STR.blueprintSheetMesh()); for (const id of Object.keys(GREN)) this.tools[id] = r.createMesh(grenadeMesh(id)); this.tools.bottle = r.createMesh(grenadeMesh('molotov'));
    for (const t of Object.keys(GUNS)) this.tools[t] = r.createMesh(gunMesh(t)); this.scopeMeshes = { scope4: r.createMesh(scopeMesh('scope4')), scope8: r.createMesh(scopeMesh('scope8')) }; this.tools.solarlamp = r.createMesh(P.solarLampMesh()); this.tools.flashlight = r.createMesh(itemGlbMesh('flashlight')); this.tools.bottle = r.createMesh(itemGlbMesh('bottle', (x, y, z) => [x, z, 0.09 - y])); /* lanterna e garrafa low poly (na mão +Z é para baixo) */ this.tools.fishing_rod = r.createMesh(rodMesh()); this.tools.geiger = r.createMesh(geigerMesh()); this.tools.c4 = r.createMesh(MXS.c4Mesh()); this.tools.blowtorch = r.createMesh(blowtorchMesh()); this.tools.axe_titan = this.tools.axe_iron; this.tools.pickaxe_titan = this.tools.pickaxe_iron; this.tools.chainsaw = r.createMesh(chainsawMesh()); this.tools.mdrill = r.createMesh(minerDrillMesh()); { const mb = new MeshBuilder(); mb.setColor(HX(0x2a2c30), 0.5); mb.box(MM(0, 0.06, 0), 0.07, 0.14, 0.035, HX(0x2a2c30)); mb.setColor(HX(0xd02020), 0.2); mb.box(MM(0, 0.1, 0.02), 0.035, 0.025, 0.012, HX(0xd02020)); mb.setColor(HX(0x9aa0a6), 0.5); mb.cylinder(MM(0.022, 0.13, 0), 0.004, 0.004, 0.1, 5, HX(0x9aa0a6)); this.tools.c4_remote = r.createMesh(mb.build()); } for (const [k, t] of Object.entries(PIPE_ITEMS)) this.tools[k] = r.createMesh(pipeHandMesh(t)); { const PCOL = { pack_impro: 0x6e6b48, pack_small: 0x3ba62a, pack_medium: 0x1f70d6, pack_large: 0xd12929, pack_climb: 0xf06b10 }; // mochila segurada pela alça (na mão)
      for (const id of Object.keys(PACKS)) { if (!ITEMS[id] || ITEMS[id].type !== 'backpack') continue; const c = HX(PCOL[id] || 0x6a5a40), dk = [c[0] * 0.6, c[1] * 0.6, c[2] * 0.6], k = Math.min(1.25, Math.max(0.75, Math.sqrt(PACKS[id][0] * PACKS[id][1]) / 6.5)); const mb = new MeshBuilder();
        /* na mão o eixo +Z aponta para baixo e +Y para a frente */ mb.setColor(dk, 0.83); mb.box(MM(0, 0, 0.05), 0.05, 0.03, 0.1, dk); mb.setColor(c, 0.83); mb.roundBox(MM(0, 0, 0.1 + 0.24 * k), 0.34 * k, 0.2 * k, 0.46 * k, c, 0.05, 1); mb.setColor(dk, 0.83); mb.roundBox(MM(0, 0.11 * k, 0.1 + 0.3 * k), 0.24 * k, 0.05, 0.2 * k, dk, 0.02, 1); mb.box(MM(0, 0, 0.1 + 0.02 * k), 0.3 * k, 0.18 * k, 0.03, dk);
        this.tools[id] = r.createMesh(mb.build()); } } this.arrowMesh = r.createMesh(arrowMesh());
    await step(0.55, 'Construindo cenário…');
    this._buildScenery();
    await step(0.8, 'Preparando sistemas…');
    this.map = new WorldMap(this);
    this.brokenGlass = new Set(); this.openDoors = new Set(); this.graves = []; this.blockedTrees = new Set(); this.c4s = []; this.webs = []; this.cocoons = []; this.player = new Player(this, this.playerAssets); this.cloud = new Cloud(this); this.power = new PowerSystem(this); this.mining = new Mining(this); this.pipes = new PipeSystem(this); this.addons = ADDONS.map((C) => new C(this)); this.regSave('fences', { save: () => [...(this.fenceHoles || new Map())], load: (d) => { this.fenceHoles = new Map(Array.isArray(d) ? d : []); } }); for (const a of this.addons) if (a.key) this[a.key] = a; this.grapple = new Grapple(this); this.geiger = new Geiger(this); this.toxicZone = TOXIC; this.build = new BuildSystem(this); this.creatures = new CreatureManager(this, this.creatureAssets);
    this.applySettings();
    this.stream.flush([w.spawn.x, w.spawn.y, w.spawn.z]);
    this.resetWorld(); this.player.setPosition(w.spawn.x, w.spawn.y, w.spawn.z);
    await step(1, 'Pronto');
    this.state = 'menu'; ui.showMain(); if (typeof location !== 'undefined' && location.hash.startsWith('#mp=')) setTimeout(() => ui.showMulti(), 50);
    if (OFFICIAL_ROOM && URLQ.get('host') === '1') this._bootDedicated(); // servidor oficial (máquina na nuvem)
    else if (URLQ.get('menu') === 'oficial') setTimeout(() => ui.showServers('oficial'), 50);
    this.last = performance.now(); requestAnimationFrame((t) => this.frame(t));
  }

  _buildScenery() {
    const r = this.renderer, w = this.world, ph = this.physics;
    this.groups = {};
    this.foliageTex = r.createTexture(makeFoliageAtlas()); const ft = this.foliageTex;
    for (const t of ['oak', 'pine', 'birch', 'dead', 'palm']) this.groups[t] = new InstGroup(this, r.createMesh(P.treeMesh(t, t.length * 7)), { wind: true, tex: ft, doubleSided: true, show: (o) => !o.felled, lod: t === 'palm' ? null : r.createMesh(P.treeLodMesh(t, t.length * 7)), lodDist: 70 });
    { // árvores novas (Trees.blend): carvalho = 7 modelos, bétula = 3; mesmas regras (cortar, cair, toco, rebrotar, colisão)
      const mk = (k) => Array.from({ length: glbCount(k) }, (_, i) => r.createMesh(glbPlantMesh(k, i)));
      for (const t of ['oak', 'birch']) { const V = mk(t), L = mk(t + 'L'); this.groups[t] = new InstGroup(this, V[0], { wind: true, doubleSided: true, show: (o) => !o.felled, variants: V, lodVariants: L, lodDist: 90, vOf: variantOf }); }
      const B = mk('bush'); this.groups.shrub = new InstGroup(this, B[0], { wind: true, doubleSided: true, show: () => true, variants: B, vOf: variantOf }); // arbustos de esconder (FilesPlants.blend)
      const PL = mk('plant'); this.groups.plant = new InstGroup(this, PL[0], { wind: true, doubleSided: true, shadow: false, show: () => true, variants: PL, vOf: variantOf }); } // samambaias, flores, trevos e taboas no chão da mata
    this.groups.cactus = new InstGroup(this, r.createMesh(P.cactusMesh(3)), { show: (o) => !o.felled });
    this.groups.stump = new InstGroup(this, r.createMesh(P.stumpMesh()), { show: (o) => o.felled && !o.safeClear }); /* dentro da Safe (cidade) não fica toco */
    const footR = (d) => { const p = d.pos; let ymin = 1e9, ymax = -1e9; for (let k = 1; k < p.length; k += 3) { ymin = Math.min(ymin, p[k]); ymax = Math.max(ymax, p[k]); } const lim = ymin + (ymax - ymin) * 0.55, rr = []; for (let k = 0; k < p.length; k += 3) if (p[k + 1] <= lim) rr.push(Math.hypot(p[k], p[k + 2])); rr.sort((a, b) => a - b); return rr.length ? rr[Math.floor(rr.length * 0.9)] : 1.05; }; /* raio real da base da rocha (colisão encosta na pedra, não entra nela) */
    const rockData = Array.from({ length: FARM.ROCK_VARIANTS }, (_, i) => FARM.farmGlbMesh('rocks', i, 0.93)); this.rockR = rockData.map(footR); const rockMeshes = rockData.map((d) => r.createMesh(d)); /* rochas grandes novas (rocks.glb) */ const richMesh = r.createMesh(P.rockMesh(91, true));
    this.groups.rock = rockMeshes.map((m) => new InstGroup(this, m, { show: (o) => !o.mined }));
    this.groups.rich = new InstGroup(this, richMesh, { show: (o) => !o.mined });
    this.groups.ore = []; for (const k of BM.ORE_KINDS) { const od = FARM.oreRockMesh(k); (this.oreR = this.oreR || {})[k] = footR(od); this.groups.ore.push(this.groups.ore[k] = new InstGroup(this, r.createMesh(od), { show: (o) => !o.mined, emissive: k === 'gold' ? 0.05 : 0 })); } /* rocha grande nova com veios do minério */
    this.groups.bushB = new InstGroup(this, r.createMesh(P.bushMesh(true, 5)), { wind: true, tex: ft, doubleSided: true, show: (o) => o.berries });
    this.groups.bushE = new InstGroup(this, r.createMesh(P.bushMesh(false, 5)), { wind: true, tex: ft, doubleSided: true, show: (o) => !o.berries });
    // (arbustos de esconder: agora são os do FilesPlants.blend, acima)
    this.groups.reed = new InstGroup(this, r.createMesh(P.reedMesh(13)), { wind: true, doubleSided: true, show: () => true }); // junco seco da beira d'água
    for (const k of ['stick', 'stone', 'fiber', 'mushroom', 'crystal', 'seeds']) this.groups[k] = new InstGroup(this, r.createMesh(P.pickupMesh(k)), { show: (o) => !o.taken, wind: k === 'fiber' || k === 'seeds', shadow: k === 'fiber' ? false : undefined, emissive: k === 'crystal' ? 0.35 : 0, doubleSided: k === 'fiber' });
    this.groups.crate = new InstGroup(this, r.createMesh(P.crateMesh()), { show: () => true, tint: (o) => (o.looted ? [0.55, 0.5, 0.45, 1] : null) });
    this.groups.milcrate = new InstGroup(this, r.createMesh(P.milCrateMesh()), { show: () => true, tint: (o) => (o.looted ? [0.6, 0.6, 0.55, 1] : null) });
    this.groups.ratfold = new InstGroup(this, r.createMesh(P.ratFoldedMesh()), { show: (o) => !o.taken });
    for (const c of w.crates) {
      if (c.furn) { c.collider = ph.add({ type: 'cyl', x: c.x, z: c.z, r: 0.45, y0: c.y - 0.2, y1: c.y + 1.2, crate: c, ghost: true }); continue; } // móvel: o colisor real é o do próprio móvel
      if (c.kind === 'milcrate') { this.groups.milcrate.add(c); c.collider = ph.add({ type: 'box', x: c.x, z: c.z, hx: 0.82, hz: 0.47, rot: c.rot, y0: c.y - 0.5, y1: c.y + 1.05, crate: c }); continue; }
      this.groups.crate.add(c); c.collider = ph.add({ type: 'box', x: c.x, z: c.z, hx: 0.5, hz: 0.35, rot: c.rot, y0: c.y - 0.5, y1: c.y + 0.8, crate: c }); }
    for (const o of w.specials) { o.s = 1; this.groups.ratfold.add(o); }
    this.stream = new WorldStream(this);
    if (this._caveCols) for (const k of this._caveCols) this.physics.remove(k); this._caveCols = [];
    if (this.labs) this.labs.built = false; // corredores de descontaminação refeitos para o mundo atual
    this.caveMeshes = w.caves.map((c) => { const d = P.caveMesh(c, 77 + c.id); for (const k of d.cols || []) this._caveCols.push(this.physics.add(k)); return { mesh: r.createMesh(d), c }; });
    this.logMesh = r.createMesh(P.logMesh()); this.hiveMesh = r.createMesh(P.hiveMesh()); this.missileMesh = r.createMesh(P.missileMesh()); this.gatlingMesh = r.createMesh(P.gatlingMesh()); this.bagMesh = r.createMesh(P.pickupMesh('bag')); this.meatMesh = r.createMesh(P.pickupMesh('meat'));
    this.treeMeshes = {}; for (const t of ['oak', 'pine', 'birch', 'dead', 'palm', 'cactus']) this.treeMeshes[t] = this.groups[t].mesh;
    this.treeMeshFor = (t) => { const G = this.groups[t.type]; return G && G.opts.variants ? G.opts.variants[variantOf(t, G.opts.variants.length)] : this.treeMeshes[t.type]; };
    this.grassMesh = r.createMesh(P.grassMesh(3)); this.flowerMesh = r.createMesh(P.flowerMesh(4));
  }

  // predefinições de qualidade gráfica
  applyQuality(q) {
    const P = { baixa: { shadows: false, ssao: false, bloom: false, fxaa: !this.mobile, detail: 0, grass: this.mobile ? 0 : 0.5, res: this.mobile ? 0.75 : 0.75, viewDist: 'curta' }, media: { shadows: true, ssao: false, bloom: true, fxaa: true, detail: 0.6, grass: 1, res: 1, viewDist: 'normal' },
      alta: { shadows: true, ssao: true, bloom: true, fxaa: true, detail: 1, grass: 1, res: 1, viewDist: 'normal' }, ultra: { shadows: true, ssao: true, bloom: true, fxaa: true, detail: 1, grass: 1.6, res: 1.5, viewDist: 'normal' } }[q];
    if (!P) return; Object.assign(this.settings, P, { quality: q }); this.applySettings();
  }
  applySettings() {
    const s = this.settings; this._saveJSON(SET_KEY, s);
    Object.assign(this.audio.vol, { master: s.master, sfx: s.sfx, ambient: s.ambient, music: s.music }); this.audio.musicOn = s.music > 0.01; this.audio.applyVolumes();
    this.input.sens = s.sens; this.input.invertY = s.invertY; this.renderer.shadowsEnabled = s.shadows;
    this.renderer.post = { ssao: !!s.ssao, bloom: !!s.bloom, fxaa: !!s.fxaa }; this.renderer.maxLights = this.mobile ? 3 : 0; this.renderer.detail = s.detail ?? 1; this.cam.fp = !!s.camFP; if (s.camSide === -1 || s.camSide === 1) this.cam.side = this.cam.sideCur = s.camSide;
    this.renderer.pixelRatio = (this.mobile ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, 2)) * s.res; this.renderer.resize(); // no celular a escala é sobre o pixel da tela (densidade 3× travava)
    if (this._grassDensity !== s.grass) { for (const c of this.grassCells.values()) c.dead = true; this.grassCells.clear(); this._grassDensity = s.grass; }
  }

  // ---------- Estado do mundo ----------
  resetWorld() { this._loadExt({});
    const w = this.world; if (this.vehicles) { if (this.vehicles.driving) this.vehicles.exit(); this.vehicles.reset(); } if (this.survivors) this.survivors.reset(); if (this.trains) { this.trains.reset(); this.trains.T = 0; } if (this.torch) this.torch.reset(); this.jerryFuel = 0; this._xfer = null;
    for (const t of w.trees) { t.felled = false; t.hp = t.type === 'pine' ? 5 : 6; t.regrowAt = 0; t.collider.ghost = false; }
    for (const o of w.rocks) { o.mined = false; o.hp = o.rich || o.ore ? 10 : 6; o.regrowAt = 0; o.collider.ghost = false; }
    for (const b of w.bushes) { b.berries = true; b.regrowAt = 0; b.leafT = 0; }
    for (const p of w.pickups) { p.taken = false; p.regrowAt = 0; }
    for (const c of w.crates) { c.looted = false; c.regrowAt = 0; } for (const o of w.specials) { o.taken = false; o.regrowAt = 0; this.groups.ratfold && this.groups.ratfold.dirty(o); }
    for (const q of w.props) if (q.kind === 'car') { q.looted = false; q.regrowAt = 0; }
    for (const hv of w.hives) { hv.honey = true; hv.regrowAt = 0; hv.angry = 0; hv.killed = 0; }
    for (const m of Object.values(w.mods)) m.clear(); w.loadDigs([]);
    if (this.power) { this.power.wiring = null; this.power.dirty = true; } if (this.grapple) this.grapple.hook = null;
    this._dirtyAll(); this.drops = []; this.logs = []; this.falling = []; this.projectiles = []; this.arrows = []; this.clouds = []; if (this.guns) this.guns.load({});
    if (this.build) this.build.load([]);
    if (this.creatures) for (const c of [...this.creatures.list]) this.creatures.remove(c);
    if (this.helis) this.helis.clear();
  }
  _dirtyAll() { for (const g of Object.values(this.groups)) for (const gg of (Array.isArray(g) ? g : [g])) for (const c of gg.cells.values()) c.dirty = true; }
  newGame() {
    if (!OFFICIAL_ROOM && !this.dedicated && !this.netClient && !(this.sharedHost && this._prevSaveKey)) { const wc = this.ui.worldCfg(); this.newWorldSlot(wc.name, !!wc.cloud); } this._guest = null;
    this.applyWorldCfg(this.dedicated || (this.sharedHost && this._prevSaveKey) ? WCFG_DEFAULT : this.ui.worldCfg().wcfg); this.audio.init(); this.resetWorld(); this.equip = this.freshEquip(); this._applyBack(); this.inv.load([]); this.quick = Array(8).fill(null); this.map.load([]); this.markers.reset(); this.attach = {}; this.home = null; if (this.missions) this.missions.reset(); this.homeBed = null; this.stats = { built: 0, kills: 0 };
    const sp = typeof window !== 'undefined' && window.__TEST_FIXED_SPAWN ? { ...this.world.spawn, biome: 'forest' } : this.world.randomSpawn(); this.spawnAt = sp; this._clearSpawnArea(sp); this.player.setPosition(sp.x, this.world.height(sp.x, sp.z), sp.z); this.freshBody(); Object.assign(this.player.stats, { hunger: 85, thirst: 80, energy: 90 });
    this.player.revive(); this.player.yaw = Math.PI * 0.9; this.cam.yaw = this.player.yaw; this.cam.pivot = null; this.cam.pitch = 0.22;
    this.env.time = 0.3; this.env.day = 1; this.env.setWeather('limpo'); this.env.cur.rain = 0; this.env.cur.fog = 0; this.env.cur.cloud = 0.05; this.env.weatherT = 300; this.playTime = 0;
    this.skills = new SkillSet(); this._initBooks(null); this.give('book_carpintaria', 1);
    this.start(); this.saveGame(false);
    setTimeout(() => this.ui.toast('📖 Você tem um <b>Livro de Carpintaria</b>: abra o inventário (Tab), clique com o botão direito nele e escolha <b>Ler</b>.', 'info'), 6000);
    this.ui.toast({ forest: 'Você acordou no meio da floresta…', desert: 'Você acordou no deserto, sob o sol forte…', snow: 'Você acordou na neve. Procure abrigo e fogo!', swamp: 'Você acordou num pântano úmido…' }[this.spawnAt.biome] || 'Você acordou num lugar desconhecido…', 'info');
    setTimeout(() => this.ui.toast('Colete <b>galhos, pedras e fibras</b> (E) e fabrique um <b>machado</b> (Tab → Fabricação).', 'info'), 2500);
  }
  continueGame() { this.audio.init(); const s = this._loadJSON(SAVE_KEY); if (!s) { this.ui.toast('Nenhum salvamento encontrado', 'warn'); return; } const away = (Date.now() - (s.at || Date.now())) / 1000; const W = this.curWorld(); this._guest = null; if (W && W.guest) { const me = this.look.name; this._myLook = { ...this.look }; this._guest = { me, host: Object.fromEntries(PERSONAL.filter((k) => k in s).map((k) => [k, s[k]])), others: { ...(s.guests || {}) } }; const mine = this._guest.others[me]; delete this._guest.others[me]; if (mine) Object.assign(s, mine); this._guestNew = !mine; } try { this.applySave(s); if (this._guest && this._myLook) { this.look = { ...this._myLook }; this.applyLook && this.applyLook(); } if (this._guestNew) { this._guestNew = false; this.inv.load([]); this.equip = this.freshEquip(); this._applyBack(); this.quick = Array(8).fill(null); this.freshBody && this.freshBody(); this.skills = new SkillSet(['carpintaria']); this.player.stats.hp = 100; this.ui.toast(`☁️ Você entrou no mundo de ${(W && W.name) || 'um amigo'} (o dono está offline)`, 'info'); } if (away > 120 && !this.netClient) this.offlineCatchup(away); } catch (e) { console.error(e); this.ui.toast('Salvamento corrompido — iniciando novo jogo', 'warn'); this.newGame(); return; } this.start(); this.ui.toast('Jogo carregado', 'ok'); }
  start() { this._personalClock(); this._safeT = 120; { const S = this.player.stats; if (S) { S.temp = Math.max(S.temp ?? 37, 36.8); S.wet = 0; } } this.input.wantLock = true; this.state = 'playing'; this.ui.showHUD(); this.autoHost(); this.ui.closePanels(true); this.build.cancel(); this.input.enabled = true; this.saveT = 60; }
  pause() { if (this.state !== 'playing' || this.dedicated) return; this.state = 'paused'; this.input.exitLock(); this.ui.showPause(); }
  // dono rodando pelo Hospedar mundo.bat: com o mundo aberto (Configurações do mundo), já abre para os amigos ao entrar no jogo
  async autoHost(force) { const N = this.net, ui = this.ui; if (this.dedicated || OFFICIAL_ROOM || this.sharedHost) return; if (!N || N.active || typeof location === 'undefined') return; const c = ui.worldCfg(); if (c.locked) return;
    let viaBat = location.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(location.hostname); if (viaBat) { try { const r = await fetch('/mp/info', { cache: 'no-store' }); const j = await r.json(); viaBat = j.game === 'ilha_perdida'; } catch (e) { viaBat = false; } }
    if (!viaBat) { /* sem o .bat: o próprio navegador hospeda (WebRTC) e o mundo aparece na aba LAN dos amigos com um código */ if (typeof RTCPeerConnection === 'undefined') return; try { const code = this.worldCode(); await this.enterShared(code, c.name || 'Mundo', { owner: true, pass: c.pass || '' }); } catch (e) { console.warn('hospedar:', e); if (force) throw e; } return; } /* o mundo fica salvo na nuvem pelo código: amigos abrem mesmo com você offline */
    try { const r = await fetch('/mp/info', { cache: 'no-store' }); const j = await r.json(); if (j.game !== 'ilha_perdida') return; await N.startHost(c.name, c.pass || ''); } catch (e) { if (force) throw e; } }
  resume() { this.state = 'playing'; this.ui.showHUD(); }
  toMenu() { if (this.sharedHost) { this.saveGame(false); this._sharedCloud(true); } if (this.net && this.net.active) this.net.leave(); this._sharedOff(); this.state = 'menu'; this.input.exitLock(); this.ui.showMain(); }
  quit() { this.saveGameIfAny(); this.state = 'menu'; this.ui.showQuit(); }
  saveGameIfAny() { if (this.playTime > 0) this.saveGame(false); }
  worldCode() { const L = this.worlds(); const w = L.find((q) => q.key === SAVE_KEY); if (w) { if (!w.code) { w.code = newCode(); this._setWorlds(L); } return w.code; } if (!this._tmpCode) this._tmpCode = newCode(); return this._tmpCode; }
  // ---------- vários mundos salvos ----------
  worlds() { let L = this._loadJSON(WORLDS_KEY); if (!Array.isArray(L)) { L = []; if (!OFFICIAL_ROOM) { const old = this._loadJSON('ilhaperdida_save_v1'); if (old) L.push({ id: 'v1', name: (this.settings.world && this.settings.world.name) || 'Meu mundo', key: 'ilhaperdida_save_v1', day: old.env ? old.env.day : 1, at: old.at || Date.now() }); } this._saveJSON(WORLDS_KEY, L); }
    /* mesmo código = mesmo mundo: tira as cópias repetidas (fica o seu mundo, se for seu; senão uma entrada só do mundo do amigo) */
    { const seen = new Map(), out = []; let ch = false; for (const w of L) { const c = w.code ? normCode(w.code) : null; if (!c) { out.push(w); continue; } const o = seen.get(c); if (!o) { seen.set(c, w); out.push(w); continue; } ch = true; if (o.remote && !w.remote) { out[out.indexOf(o)] = w; seen.set(c, w); } } if (ch) { L = out; this._saveJSON(WORLDS_KEY, L); } }
    return L; }
  _setWorlds(L) { this._saveJSON(WORLDS_KEY, L); }
  curWorld() { return this.worlds().find((w) => w.key === SAVE_KEY) || null; }
  useWorld(id) { const w = this.worlds().find((q) => q.id === id); if (w) { SAVE_KEY = w.key; this.worldId = id; } return w; }
  newWorldSlot(name, cloud) { const id = Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36); const L = this.worlds(); const w = { id, name: name || 'Novo mundo', key: 'ilhaperdida_world_' + id, day: 1, at: Date.now(), cloud: !!cloud }; L.unshift(w); this._setWorlds(L); SAVE_KEY = w.key; this.worldId = id; return w; }
  deleteWorld(id) { const L = this.worlds(); const w = L.find((q) => q.id === id); if (!w) return; try { localStorage.removeItem(w.key); } catch (e) { /* bloqueado */ } this._setWorlds(L.filter((q) => q !== w)); }
  async continueWorld(id) { const w = this.useWorld(id); if (!w) return; if (w.cloud && this.cloud && (await this.cloud.config())) { const r = await this.cloud.fetchWorld(w.cloudId || w.id); const loc = this._loadJSON(w.key);
      if (r && r.data && (!loc || (r.at || 0) > (loc.at || 0) + 5000)) { try { const s = JSON.parse(r.data); s.at = r.at; this._saveJSON(w.key, s); setTimeout(() => this.ui.toast('☁️ Carregada a versão mais nova do mundo (alguém jogou nele pela nuvem)', 'info'), 1500); } catch (e) { /* cópia ruim */ } } }
    this.continueGame(); }
  joinCloudWorld(cw) { const id = 'c_' + cw.id; const L = this.worlds(); let w = L.find((q) => q.id === id); if (!w) { w = { id, name: cw.name + ' ☁', key: 'ilhaperdida_world_' + id, day: cw.day, at: cw.at, cloud: true, cloudId: cw.id, guest: true }; L.unshift(w); this._setWorlds(L); }
    let s = null; try { s = JSON.parse(cw.data); s.at = cw.at; } catch (e) { return this.ui.toast('Mundo da nuvem corrompido', 'warn'); } this._saveJSON(w.key, s); SAVE_KEY = w.key; this.worldId = id; this.continueGame(); }
  // o tempo passou com o jogo fechado: o mundo avança, o armário gasta material, a comida estraga e o canteiro apodrece
  // tempo fora do jogo: o MUNDO continua (dias passam, armário gasta, comida largada estraga, plantas crescem), mas o
  // PERSONAGEM sai junto com você — não fica lá: não passa fome/sede, a gripe não avança para pneumonia e o que está
  // na mochila dele não estraga. Os relógios dele andam junto com o mundo para não contar o tempo em que esteve fora.
  offlineCatchup(sec) { const L = 3300 * ((this.wcfg && this.wcfg.day) || 1); /* 1 dia do jogo ≈ 40 min de dia + 15 min de noite */ sec = Math.min(sec, L * 30); const days = sec / L; const t = this.env.time + days; this.env.day += Math.floor(t); this.env.time = t % 1;
    let upk = 0; try { let left = sec; while (left > 0 && upk < 800) { const st = Math.min(left, L / 24); this.territory._upkeepTick(st); left -= st; upk++; } } catch (e) { /* sem território */ }
    const perish = (id) => { const it = ITEMS[id]; return it && it.type === 'food' && /meat|fish|fillet|berry|fruit|egg|cooked|mushroom|apple|bread/.test(id) && !/canned|dried|jerky|salt|spoiled/.test(id); };
    const pRot = Math.min(1, days / 2.5); let rot = 0; const spoil = (arr, get, set) => { if (!arr) return; for (let i = 0; i < arr.length; i++) { const q = arr[i]; if (!q) continue; const id = get(q); if (perish(id) && Math.random() < pRot) { set(arr, i, q); rot++; } } };
    for (const p of this.build.pieces) if (Array.isArray(p.items)) spoil(p.items, (q) => q[0], (a, i, q) => { a[i] = ['spoiledfood', q[1]]; });
    for (const d of this.drops) spoil(d.items, (q) => q[0], (a, i, q) => { a[i] = ['spoiledfood', q[1]]; });
    const h = Math.round(sec / 3600 * 10) / 10; setTimeout(() => this.ui.toast(`⏳ Você ficou fora ${h >= 1 ? h + ' h' : Math.round(sec / 60) + ' min'} (≈${days.toFixed(1)} dia(s) no jogo). O mundo continuou sem você: o armário gastou material${rot ? `, ${rot} comida(s) largada(s) estragaram` : ''} e o canteiro sem colher pode ter apodrecido. Seu personagem não estava lá (não passou fome nem piorou de doença).`, 'info'), 2500); }
  // o tempo em que o personagem esteve fora do mundo (deslogado) não conta para ele: a gripe não anda para pneumonia etc.
  _personalClock() { const st = this.player && this.player.stats; if (!st) return; const now = this._clock(), gap = typeof st.clk === 'number' ? now - st.clk : 0;
    if (gap > 0.003) for (const k of ['fluDay', 'burntSick', 'sickNext']) if (typeof st[k] === 'number' && st[k] > 0) st[k] += gap; st.clk = now; }
  saveInfo() { const s = this._loadJSON(SAVE_KEY); return s ? { day: s.env.day, at: s.at } : null; }
  unstuck() {
    const p = this.player.pos; const w = this.world;
    for (let r = 1; r < 30; r += 1) for (let a = 0; a < 12; a++) { const x = p[0] + Math.cos(a * 0.52) * r, z = p[2] + Math.sin(a * 0.52) * r; const h = w.height(x, z);
      if (h < 0.5 || w.normal(x, z)[1] < 0.8) continue; if (this.physics.query(x, z, 1).some((c) => !c.ghost && !c.camOnly && this.physics.insideXZ(c, x, z, 0.6))) continue;
      this.player.setPosition(x, h + 0.05, z); this.player.swimming = false; this.ui.toast('Personagem reposicionado', 'ok'); return; }
  }

  saveGame(manual) {
    if (this.netClient) { this._mpSavePlayer(); if (manual) this.ui.toast('💾 Seu personagem foi salvo (o mundo é salvo pelo dono)', 'ok'); return true; }
    if (!this.player || this.state === 'loading' || this.state === 'menu' && !manual) return;
    if (this.player.dead) return;
    const w = this.world, P = this.player;
    const s = { v: 2, at: Date.now(), seed: w.seed, size: 14976, wcfg: this.wcfg, cutCars: this.cutCars ? [...this.cutCars] : [],
      player: { pos: P.pos.map((v) => +v.toFixed(3)), yaw: +P.yaw.toFixed(3), stats: { ...P.stats }, crouch: P.crouch },
      veh: this.vehicles.serialize(), miss: this.missions ? this.missions.serialize() : null, surv: this.survivors ? this.survivors.serialize() : null, trains: this.trains ? this.trains.serialize() : 0, torch: this.torch ? this.torch.serialize() : null, ptools: this.ptools ? this.ptools.serialize() : null, jerryFuel: this.jerryFuel, skills: [...this.skills], books: (this.books || []).map((b) => [b.skill, b.spot, b.taken ? 1 : 0, b.regrowAt]),
      carryBox: this.carryBox || null,
      inv: (() => { const S = this.inv.serialize(); const hc = this.inv.conts.findIndex((c) => c.key === 'hand'); if (hc >= 0) S.items = S.items.filter((q) => q[2] !== hc); return S; })(), quick: this.quick, equip: { ...this.equip, debugHand: undefined, handPack: this.equip.handPack ? { id: this.equip.handPack.id, bag: this.handPackItems().map((e) => (e.rad ? [e.id, e.qty, RADV(e.rad)] : [e.id, e.qty])) } : undefined }, attach: this.attach, look: this.look, home: this.home, homeBed: this.homeBed ?? null, marks: this.map.save(), veinsSeen: this.mining ? this.mining.serialize() : [], pings: this.markers.save(), env: this.env.serialize(), stats: this.stats, mags: this.guns.save(), cam: [this.cam.yaw, this.cam.pitch, this.cam.targetDist],
      world: this._worldState(), ext: this._saveExt(),
      cards: this.cards, pieces: this.build.serialize(), drops: (this.thrower && this.thrower.flush(), this.drops).map((d) => ({ items: d.items, x: d.x, y: d.y, z: d.z, bag: d.bag })), logs: this.logs.map((l) => [l.x, l.y, l.z, l.rot]), playTime: this.playTime };
    if (this._guest) { const me = {}; for (const k of PERSONAL) if (k in s) me[k] = s[k]; s.guests = { ...this._guest.others, [this._guest.me]: me }; Object.assign(s, this._guest.host); } /* mundo de amigo: o personagem do dono fica guardado */
    const ok = this._saveJSON(SAVE_KEY, s);
    if (this.sharedHost && ok) { this._sharedSave = s; if (this._prevSaveKey) this._mpSavePlayer(); this._sharedCloud(manual); if (this._prevSaveKey) return ok; } /* mundo oficial: o mundo vai para a nuvem (quem entrar depois continua dele) e o seu personagem fica no seu PC */
    if (!OFFICIAL_ROOM && !this.netClient && ok) { const L = this.worlds(); const w = L.find((q) => q.key === SAVE_KEY); if (w) { w.day = s.env ? s.env.day : w.day; w.at = s.at; this._setWorlds(L);
      if (w.cloud && this.cloud && (manual || Date.now() - this.cloud.last > 90000)) this.cloud.publish(s, { id: w.cloudId || w.id, name: String(w.name).replace(/ ☁$/, ''), day: w.day, owner: this._guest ? (this._guest.host.look && this._guest.host.look.name) || '' : this.look.name, host: !!(this.net && this.net.host) || !this._guest, pass: (this.settings.world || {}).pass, code: w.cloudId || w.id }).then((r) => { if (manual && r) this.ui.toast('☁️ Mundo salvo na nuvem', 'ok'); }); } }
    if (manual) this.ui.toast(ok ? '💾 Jogo salvo' : 'Não foi possível salvar (armazenamento bloqueado)', ok ? 'ok' : 'warn');
    return ok;
  }
  _worldState() {
    const w = this.world, M = w.mods;
    const st = { trees: [...M.trees], treeHp: [...M.treeHp], rocks: [...M.rocks], bushes: [...M.bushes], pickups: [...M.pickups], hives: [...M.hives] };
    for (const t of w.trees) { if (t.felled) st.trees.push([t.id, t.regrowAt]); else if (t.hp < (t.type === 'pine' ? 5 : 6)) st.treeHp.push([t.id, t.hp]); }
    for (const o of w.rocks) if (o.mined) st.rocks.push([o.id, o.regrowAt]);
    for (const o of w.bushes) if (!o.berries) st.bushes.push([o.id, o.regrowAt]);
    for (const o of w.pickups) if (o.taken) st.pickups.push([o.id, o.regrowAt]);
    for (const o of w.hives) if (!o.honey) st.hives.push([o.id, o.regrowAt]);
    st.digs = [...w.digs]; st.crates = w.crates.filter((c) => c.looted).map((c) => [c.id, c.regrowAt]); st.blockedTrees = [...this.blockedTrees]; st.graves = this.graves.map((q) => [q.x, q.y, q.z, q.rot, q.name]); st.brokenGlass = [...this.brokenGlass]; st.openDoors = [...this.openDoors]; st.specials = w.specials.filter((o) => o.taken).map((o) => [o.id, o.regrowAt]); st.cars = w.props.filter((q) => q.kind === 'car' && q.looted).map((q) => [q.id, q.regrowAt]);
    return st;
  }
  applySave(s) {
    this.resetWorld(); const w = this.world; this.cutCars = new Set(Array.isArray(s.cutCars) ? s.cutCars : []); this.applyWorldCfg(s.wcfg || (this.ui && this.ui.worldCfg && this.ui.worldCfg().wcfg));
    const old = !(s.v >= 2); // salvamentos do mapa antigo (960 m): o mundo mudou, mantém só o personagem
    if (!old) { const M = w.mods; for (const k of ['trees', 'treeHp', 'rocks', 'bushes', 'pickups', 'hives']) for (const [id, v] of s.world[k] || []) M[k].set(id, v); w.loadDigs(s.world.digs); for (const k of [...this.grassCells.keys()]) { const [a, b] = k.split(',').map(Number); this._dropGrass(a * 16 + 8, b * 16 + 8, 1); } this.stream.reapply();
      this.blockedTrees = new Set(s.world.blockedTrees || []); this.graves = (s.world.graves || []).map(([x, y, z, rot, name]) => ({ x, y, z, rot, name })); this.openDoors = new Set(s.world.openDoors || []); this.brokenGlass = new Set(s.world.brokenGlass || []);
      const C = new Map(w.crates.map((o) => [o.id, o])); for (const [id, at] of s.world.crates || []) { const o = C.get(id); if (o) { o.looted = true; o.regrowAt = at; } }
      for (const [id, at] of s.world.specials || []) { const o = w.specials[id]; if (o) { o.taken = true; o.regrowAt = at; this.groups.ratfold.dirty(o); } }
      const CA = new Map(w.props.filter((q) => q.kind === 'car').map((q) => [q.id, q])); for (const [id, at] of s.world.cars || []) { const o = CA.get(id); if (o) { o.looted = true; o.regrowAt = at; } } }
    else { s.player.pos = [w.spawn.x, w.spawn.y, w.spawn.z]; s.drops = []; s.logs = []; s.pieces = []; s.home = null; }
    this._dirtyAll();
    this.build.load(s.pieces || []);
    this.drops = (s.drops || []).map((d) => ({ ...d, items: d.items.filter((it) => ITEMS[it[0]]) }));
    this.logs = (s.logs || []).map(([x, y, z, rot]) => ({ x, y, z, rot }));
    const AL = { backpack: 'pack_small', milpack: 'pack_large' }; const back0 = AL[s.equip?.back] || s.equip?.back;
    { const E = this.freshEquip(), se = s.equip || {}; E.back = ITEMS[back0] ? back0 : null; E.suit = se.suit === 'ratsuit' ? 'ratsuit' : null; for (const k of [...CLOTH_SLOTS, 'backA', 'backB']) if (se[k] !== undefined) E[k] = ITEMS[se[k]] ? se[k] : null; if (se.body && ITEMS[se.body] && ITEMS[se.body].slot) E[ITEMS[se.body].slot] = se.body; E.dur = se.dur || {}; E.pk = se.pk || {}; if (!E.shoes && !se._shoesGiven) E.shoes = 'tenis'; if (E.shoes === 'rags_shoes' && !se._tenis) { E.shoes = 'tenis'; delete E.dur.shoes; } E._shoesGiven = true; E._tenis = true; this.equip = E; } this._noBack = true; this._applyBack(); this.inv.load(s.inv); this._noBack = false;
    this.carryBox = null; this.player.carryBox = null; if (s.carryBox && CHESTS[s.carryBox.type]) { this.carryBox = s.carryBox; this.player.carryBox = s.carryBox.type; }
    if (s.equip?.handPack && this.isPack(s.equip.handPack.id)) { this.carryPack(s.equip.handPack.id, s.equip.handPack.bag || []); }
    else if (s.equip?.hand && ITEMS[s.equip.hand]) { if (this.countAll(s.equip.hand) <= 0) this.inv.add(s.equip.hand, 1); this.equip.hand = s.equip.hand; }
    this.quick = Array(8).fill(null); if (Array.isArray(s.quick)) { if (s.quick.length === 8) s.quick.forEach((q, k) => { if (ITEMS[q] && quickClass(q) === slotClass(k)) this.quick[k] = q; }); else for (const q of s.quick) if (ITEMS[q]) this.bindQuick(q); } else for (const e of this.inv.slots) this._autoQuick(e.id);
    this.syncHand(); if (this.vehicles.driving) this.vehicles.exit(); this.vehicles.load(s.veh); if (this.survivors) { this.survivors.reset(); this.survivors.load(s.surv); } if (!this.missions) this.missions = new Missions(this); this.missions.load(s.miss); if (this.trains) this.trains.load(s.trains); if (this.torch) this.torch.load(s.torch); if (this.ptools) this.ptools.load(s.ptools); this.jerryFuel = s.jerryFuel || 0; this.cards = s.cards && typeof s.cards.cyc === 'number' ? s.cards : null; this._cardState();
    if (s.look) { this.look = { ...LOOK_DEFAULT, ...s.look }; this.applyLook(); }
    this.attach = {}; for (const [k, v] of Object.entries(s.attach || {})) { if (!GUNS[k]) continue; if (typeof v === 'string') { if (ITEMS[v]) this.attach[k] = { scope: v }; } else if (v && typeof v === 'object') { const o = {}; for (const sl of ['scope', 'mag', 'sil']) if (v[sl] === null) o[sl] = null; else if (v[sl] && ITEMS[v[sl]]) o[sl] = v[sl]; this.attach[k] = o; } }
    this.skills = new SkillSet(s.skills || (s.v >= 2 ? [] : [])); if (!s.skills) this.skills.add('carpintaria'); this._initBooks(s.books);
    this.map.load(s.marks); this.mining.load(s.veinsSeen); this.markers.load(s.pings); this.home = s.home || null; this.homeBed = s.homeBed ?? null; this.stats = s.stats || { built: 0, kills: 0 }; this.guns.load(s.mags); this.env.load(s.env); this.playTime = s.playTime || 0;
    const P = this.player; P.revive(); this.stream.flush(s.player.pos); P.setPosition(...s.player.pos); P.yaw = s.player.yaw; this.freshBody(); Object.assign(P.stats, s.player.stats); P.crouch = !!s.player.crouch; P.stats.hp = Math.max(P.stats.hp, 1);
    if (s.cam) { this.cam.yaw = s.cam[0]; this.cam.pitch = s.cam[1]; this.cam.targetDist = 2.7; } this.cam.pivot = null;
    // segurança: se o salvamento colocou o jogador dentro de algo, reposiciona
    const g = this.world.height(P.pos[0], P.pos[2]); if (P.pos[1] < g - 0.5) P.pos[1] = g;
    this._loadExt(s.ext || {});
  }
  // sistemas novos guardam o próprio estado aqui (armadilhas de fio, panelas, sintetizadores, eventos…): { chave: { save(), load(d) } }
  _handAddon() { const h = this.equip.hand; if (!h || !this.addons) return null; return this.addons.find((a) => a.wantsHand && a.wantsHand(h)) || null; }
  // tirou o que estava embaixo (fundação, chão…): o que estava em cima sem apoio se desfaz e vira o kit no chão (o que tinha dentro se perde)
  checkSupport() { if (this._inSup) return; this._inSup = true; try { if (this.struct) this.struct.collapse(); const w = this.world, ph = this.physics; let n = 0;
      for (const p of [...this.build.pieces]) { const D = PIECES[p.type]; if (!D || STR.STYPES[p.type] || p.type === 'flag' || D.legacy && p.type !== 'campfire' && !D.kit) continue; const t = w.height(p.x, p.z); if (p.y < t + 0.35) continue;
        const own = new Set(p.colliders || []); let sup = false; for (const c of ph.query(p.x, p.z, 1.2)) { if (own.has(c) || c.ghost || c.camOnly || c.y1 < p.y - 0.35 || c.y1 > p.y + 0.3) continue; if (ph.insideXZ(c, p.x, p.z, 0.3)) { sup = true; break; } } if (sup) continue;
        const kit = (typeof D.kit === 'string' && D.kit) || Object.keys(ITEMS).find((k) => ITEMS[k].place === p.type) || (D.cost && Object.keys(D.cost).find((k) => ITEMS[k] && ITEMS[k].place)); const gy = Math.max(t, ph.ground(p.x, p.z, 0.2, p.y - 0.4, 0)[0]); p.items = null; this.build.remove(p, false); n++; if (kit && ITEMS[kit]) this.dropItem(kit, 1, [p.x, gy + 0.1, p.z]); this.fx.burst([p.x, p.y + 0.4, p.z], 14, [0.45, 0.4, 0.32], 3, 0.8, 0.08); }
      if (n) this.ui.toast(`🧱 ${n} coisa(s) sem apoio caíram e se desmontaram — pegue o kit no chão e coloque de novo (o que tinha dentro se perdeu)`, 'warn'); } finally { this._inSup = false; } }
  playerCode() { const id = this.net ? this.net.pid() : 'pme'; return id.replace(/^p/, '').toUpperCase(); }
  regInteract(fn) { (this._interact || (this._interact = [])).push(fn); }
  regSave(key, o) { (this._ext || (this._ext = new Map())).set(key, o); }
  _saveExt() { const out = {}; for (const [k, o] of this._ext || []) { try { out[k] = o.save(); } catch (e) { console.warn('save', k, e); } } return out; }
  _loadExt(d) { for (const [k, o] of this._ext || []) { try { o.load(d[k] ?? null); } catch (e) { console.warn('load', k, e); } } }

  // ---------- Laço principal ----------
  // Avança a simulação sem renderizar (usado pelos testes automatizados)
  debugStep(n = 1, dt = 1 / 30) { for (let i = 0; i < n; i++) { if (this.state === 'playing') this.update(dt); else if (this.state === 'dead') { this.player.update(dt, {}, this.cam.yaw); this.creatures.update(dt); } if (this.net.active) this.net.update(dt); this.input.endFrame(); } }
  frame(t) {
    requestAnimationFrame((tt) => this.frame(tt));
    // limite de quadros (celular: 30 por padrão) — menos calor e o celular não engasga
    const cap = this.settings.fpsCap || 0; if (cap && this.last && t - this.last < 1000 / cap - 2) return;
    if (this.touchUI) this.touchUI.tick();
    let dt = (t - this.last) / 1000; this.last = t; if (!(dt > 0)) dt = 0.016; dt = Math.min(dt, 0.05);
    const tf0 = performance.now();
    try {
      this.frameCount = (this.frameCount || 0) + 1; this.simTime = (this.simTime || 0) + dt;
      if (this.state === "playing") { const ts = this.gore ? this.gore.timeScale() : 1; if (this.gore) this.gore.kcStep(dt); this.update(dt * ts); }
      else if (this.state === 'paused') { this._idleUpd = true; /* ESC não pausa o mundo: tudo continua rodando, só abre o menu para quem apertou */ try { this.update(dt); } finally { this._idleUpd = false; } }
      if (this.net.active) this.net.update(dt);
      else if (this.state === 'menu') this._menuCamera(dt);
      else if (this.state === 'create') this._createCamera(dt);
      else if (this.state === 'dead') { this.player.update(dt, {}, this.cam.yaw); this.cam.update(dt, this.player, this.physics); this.creatures.update(dt); this.env.update(dt); }
      this.render(dt); this._lootMarks(dt); this.frameMs = performance.now() - tf0; this.maxFrameMs = Math.max(this.maxFrameMs || 0, this.frameMs);
    } catch (e) { console.error(e); if (!this._errShown) { this._errShown = true; this.ui.toast('Erro: ' + e.message, 'warn'); } }
    this.input.endFrame();
  }
  // criação de personagem: o personagem aparece de frente na praia; arrastar gira
  // carrega o lugar e tira criaturas por perto, para não nascer no meio de um ataque
  _clearSpawnArea(sp) { this.stream.flush([sp.x, sp.y, sp.z]); if (this.creatures) for (const c of [...this.creatures.list]) if (Math.hypot(c.pos[0] - sp.x, c.pos[2] - sp.z) < 60) this.creatures.remove(c);
    for (let k = 0; k < 30; k++) { const blocked = this.physics.query(sp.x, sp.z, 1.5).some((c) => !c.ghost && !c.platform && this.physics.insideXZ(c, sp.x, sp.z, 0.6)); if (!blocked) break; sp.x += (Math.random() - 0.5) * 6; sp.z += (Math.random() - 0.5) * 6; }
    sp.y = this.world.height(sp.x, sp.z); }
  openCreator() { this.audio.init(); const w = this.world, sp = w.spawn; this.stream.flush([sp.x, sp.y, sp.z]); this.resetWorld(); const P = this.player; P.revive(); P.setPosition(sp.x, sp.y, sp.z); P.yaw = 0; this.creatorYaw = 0.35;
    this.look = { ...LOOK_DEFAULT, ...this.look }; this.applyLook(); this._creatT = 0; this.state = 'create'; this.input.exitLock(); this.input.wantLock = false; this.ui.showCreator(); }
  // aparência das roupas vestidas (cores, chapéu/capacete, colete, descalço)
  clothLook() { const e = this.equip || {}, o = {}; /* começo do jogo: homem de short (sem camisa), mulher de top e short — o resto tem que achar ou fazer */ if (!e.shirt || e.shirt === 'top_f') o.bareTop = true; if (!e.pants || e.pants === 'sunga' || e.pants === 'short_f') { o.shorts = true; o.brief = true; o.pants = 0x1c2c6e; } /* sem calça/bermuda: fica de sunga (nunca nu) */ const C = { shirt: [0xb89a6a, 0x6e5a3a], parka: [0x3a5a3a, 0x5a6a4a], milshirt: [0x4e5a36, 0x5e6a42], fur_coat: [0x8a6a48, 0x6a4a30], desert_robe: [0xe2d2a6, 0xcbb888], heat_coat: [0xb4b8bc, 0x8a8e94] }; const C2 = { camiseta: 0xe8e8e8, camisa_botao: 0x6a8ab0, camisa_social: 0xdfe4ea, camisa_xadrez: 0xa03a32, camisa_estampada: 0x3a8a8a, jaqueta: 0x4a4038, blazer: 0x2e3440, shirt: 0xb89a6a, rags_shirt: 0x8a7a62, impro_clothes: 0x9a8a6a, hoodie: 0x3a3c44, coat: 0x4a3a30, camo: 0x55603c };
    if (C[e.shirt]) { o.shirt = C[e.shirt][0]; o.jacket = C[e.shirt][1]; } else if (C2[e.shirt]) { o.shirt = e.shirt === 'camiseta' && this.look && this.look.shirtCol != null ? this.look.shirtCol : C2[e.shirt]; o.jacket = ['jaqueta', 'blazer', 'hoodie', 'coat'].includes(e.shirt) ? C2[e.shirt] : o.shirt; } o.topKind = ['parka', 'fur_coat', 'heat_coat', 'jaqueta', 'blazer', 'hoodie', 'coat'].includes(e.shirt) ? 'jacket' : ['milshirt', 'desert_robe', 'camisa_social', 'camisa_xadrez', 'camo'].includes(e.shirt) ? 'longshirt' : 'tshirt'; /* modelo do homem: qual peça de roupa vestir */
    const PC = { pants: 0x5a4632, milpants: 0x4a5634, fur_pants: 0x6a4a30, desert_pants: 0xd8c8a0, heat_pants: 0xa4a8ac }; const PC2 = { calca_jeans: 0x3a5a8a, calca_social: 0x2a2e36, calca_cargo: 0x5a5a40, calca_sarja: 0x8a7a5a, rags_pants: 0x7a6a52, bermuda_clara: 0xcbb898, shorts: 0xb03030 }; if (PC[e.pants]) o.pants = PC[e.pants]; else if (PC2[e.pants]) o.pants = PC2[e.pants]; if (['shorts', 'bermuda_clara'].includes(e.pants)) { o.shorts = true; const sc = e.pants === 'shorts' && this.look && this.look.shortCol != null ? this.look.shortCol : PC2[e.pants]; o.pants = sc; o.shortCol = sc; } const SC = { rags_shoes: 0x4a3a2e, fibershoes: 0xa89060, leatherboots: 0x5a3a22, milboots: 0x24221e }; if (!e.shoes) o.barefoot = true; else if (SC[e.shoes]) o.shoes = SC[e.shoes]; else { const SC2 = { tenis: 0xf0f0f0, tenis_esportivo: 0x2a6ac8, sapato: 0xa02a24, sapato_marrom: 0x5a3a22, bota: 0x343438 }; if (SC2[e.shoes]) o.shoes = e.shoes === 'tenis' && this.look && this.look.shoeCol != null ? this.look.shoeCol : SC2[e.shoes]; } o.shoeKind = ['leatherboots', 'milboots'].includes(e.shoes) ? 'boots' : 'sneakers';
    const VC = { barkarmor: [0x6a4a2c, 0], scraparmor: [0x7a7e84, 1], vest: [0x3e4a2e, 0], clothvest: [0x9a8460, 0] }; if (VC[e.vest]) { o.vestCol = VC[e.vest][0]; o.vestMetal = !!VC[e.vest][1]; } if (e.hat) o.hatKind = e.hat === 'milhelmet' ? 'helmet' : e.hat === 'nvg' ? 'nvg' : 'straw'; if (e.hat === 'nvg') { o.nvgLit = !!this.nvgOn; o.nvgCell = (e.nvgCell || 0) > 0; } o.humanArms = true; /* braços normais (de pele), sem os braços robóticos */ o.heq = { shirt: e.shirt || null, pants: e.pants || null, shoes: e.shoes || null }; /* roupa do personagem modular (todos veem igual) */ return o; }
  // aparência completa (corpo + roupa + traje + mochila nas costas): a mesma para o próprio boneco e para o que os outros jogadores veem
  fullLook() { return { ...this.look, ...this.clothLook(), suit: (this.equip && this.equip.suit) || null, pack: this.equip && !this.equip.suit && !this.packOnGround ? this.equip.back || null : null }; }
  applyLook(now) { if (this.look) { this.look.hero = null; this.look.tom = true; /* personagem Tom (TomHollow.glb), como antes */ if (!['social', 'moicano', 'rabo', 'careca'].includes(this.look.hairStyle)) this.look.hairStyle = ['longo', 'coque', 'trancas'].includes(this.look.hairStyle) ? 'rabo' : this.look.hairStyle === 'raspado' ? 'careca' : 'social'; } /* personagem modular do GLB original */ if (this.look && this.look.sex === 'f') { this.look.sex = 'm'; this.look.voice = null; if (this.look.hairStyle === 'rabo') this.look.hairStyle = 'curto'; } /* personagem feminina removida: só o homem */ const r = this.renderer, old = this.playerAssets.mesh; const L = this.fullLook(); const key = JSON.stringify(L); if (key === this._lookKey && old) return;
    // trocou de roupa jogando: anima "vestindo" (bate nos braços) e a peça aparece no meio da animação
    const P = this.player, ck = JSON.stringify([this.clothLook(), L.suit]); if (!now && old && this._clothKey && ck !== this._clothKey && this.state === 'playing' && P && !P.dead && !P.sleeping && !P.seat) { if (this._dressing) return; this._dressing = true;
      const fin = () => { if (!this._dressing) return; this._dressing = false; this.applyLook(true); }; if (P.doAction('dress', (n) => { if (n === 'wear') fin(); }, { onEnd: fin })) { this.audio.play('cloth'); return; } this._dressing = false; }
    this._clothKey = ck; this._lookKey = key; const useHero = this.heroOn(L); const parts = useHero ? this.hero.outfit(L) : null; this.playerAssets.hero = parts; /* personagem modular: corpo + roupas equipadas + cabelo */
    { const d = buildPlayerMesh(this.playerAssets.skel, parts ? { ...L, noBody: true } : L); this.playerAssets.mesh = r.createMesh(d); const oldFp = this.playerAssets.fpMesh; this.playerAssets.fpMesh = r.createMesh(this._headless(d)); if (oldFp) r.disposeMesh(oldFp); } if (this.state === 'create' && this.fx && P && this._creatT >= 1) { this.fx.burst([P.pos[0], P.pos[1] + 1.0, P.pos[2]], 26, [0.55, 0.9, 1], 1.1, 0.55, 0.03); } if (useHero && !parts) this.hero.loadLib().then((lib) => { if (lib) { this._lookKey = null; this.applyLook(true); } }); if (old && old !== this.playerAssets.mesh) r.disposeMesh(old); }
  // primeira pessoa: o mesmo boneco sem cabeça, cabelo e chapéu (a câmera fica onde estão os olhos e não vê nada por dentro)
  _headless(d) { const sk = this.playerAssets.skel, hi = sk.bones.findIndex((b) => b.name === 'head'); if (hi < 0 || !d.joints) return d; const J = d.joints, W = d.weights, I = d.idx, keep = [];
    const onHead = (v) => { let w = 0; for (let k = 0; k < 4; k++) if (J[v * 4 + k] === hi) w += W[v * 4 + k]; return w >= 0.5; };
    for (let t = 0; t < I.length; t += 3) if (!(onHead(I[t]) && onHead(I[t + 1]) && onHead(I[t + 2]))) keep.push(I[t], I[t + 1], I[t + 2]); return { ...d, idx: keep }; }
  isGun(id) { return !!GUNS[id]; }
  _createCamera(dt) {
    const P = this.player, inp = this.input; if (inp.mouse.left || inp.touchActive) this.creatorYaw += inp.mouse.dx * 0.01; /* parado: só gira clicando e arrastando */
    P.yaw = this.creatorYaw; P.vel = [0, 0, 0]; P.anim.play(P.clips.idle, 0.2); P.anim.update(dt); P._matrices();
    const fx = Math.sin(0), fz = Math.cos(0); const c = [P.pos[0], P.pos[1] + 1.1, P.pos[2]]; this.cam.eye = [c[0] - 0.7 + fx * 3.2, c[1] + 0.2, c[2] + fz * 3.2]; this.cam.target = [c[0] - 0.7, c[1] - 0.05, c[2]];
    this.env.update(dt * 0.2); this.menuMode = false; this.creating = true;
  }
  _menuCamera(dt) {
    this.menuT += dt * 0.03; const w = this.world, sp = w.spawn; const c = [sp.x + (RUINS.x - sp.x) * 0.3, 0, sp.z + (RUINS.z - sp.z) * 0.3];
    const ex = c[0] + Math.cos(this.menuT) * 140, ez = c[2] + Math.sin(this.menuT) * 140; const ey = Math.max(w.height(ex, ez) + 18, 30);
    this.cam.eye = [ex, ey, ez]; this.cam.target = [c[0], w.height(c[0], c[2]) + 8, c[2]];
    this.env.update(dt * 0.2); this.menuMode = true;
  }
  update(dt) {
    if (this._safeT > 0) this._safeT -= dt;
    // proteção: morto mas o jogo ficou em "jogando" (ex.: morreu enquanto entrava no mundo de um amigo) → abre a escolha de renascer
    if (this.state === 'playing' && this.player.dead) { this._deadStuck = (this._deadStuck || 0) + dt; if (this._deadStuck > 2.5) { this._deadStuck = 0; this.state = 'dead'; const f = document.getElementById('fade'); if (f) f.classList.remove('ko'); const t = document.getElementById('finText'); if (t) t.className = ''; this.input.exitLock(); this.rest.openSpawnMap(false, this._deathCause || ''); } } else this._deadStuck = 0;
    if (this.vehicles && this.vehicles.idle) this.vehicles.idle(dt);
    if (this.windGust > 0) this.windGust = Math.max(0, this.windGust - dt * 1.2); // deslocamento de ar da C4: árvores e folhas sacodem e acalmam
    if (!this.fishLife) this.fishLife = new FishLife(this); this.fishLife.update(dt);
    if (!this.storms) this.storms = new Storms(this); this.storms.update(dt); if (this.trains) this.trains.update(dt); if (this.thrower) this.thrower.update(dt); { const E0 = this.player.pos; for (const f of this.smoke.sources()) if (Math.abs(f.x - E0[0]) < 25 && Math.abs(f.z - E0[2]) < 25) this.audio.loopAt('fire' + Math.round(f.x) + ',' + Math.round(f.z), 'fogueira', [f.x, (f.y || 0) + 0.5, f.z], { max: 20, vol: f.camp ? 1 : 0.85 }); } // fogueira acesa: estalos e chiado
    if (!this.labs) this.labs = new Labs(this); this.labs.update(dt); if (!this.missions) this.missions = new Missions(this); this.missions.update(dt);
    if (this.bloodPools) for (const b of this.bloodPools) b.t += dt;
    const inp = this.input, ui = this.ui, P = this.player; this.menuMode = false; this.playTime += dt; this.stream.update(P.pos, 2);
    let act = this._idleUpd ? { mx: 0, mz: 0, analog: 0, slot: 0 } : inp.actions();
    if (act.jump && (this.build.mode || (this.struct && this.struct.mode && this.equip.hand === 'blueprint'))) { act.jump = false; act.rotate = true; } // Espaço gira a peça enquanto posiciona (construções, bancadas, baús, armário, cama…)
    if (act.pause && this.installMode) { this._installEnd(); act.pause = false; }
    if (act.pause) { if (this.build.mode) this.build.cancel(); else if (ui.anyOpen) ui.closePanels(); else { this.pause(); return; } }
    if (act.mic && !(this.voice._dT && performance.now() - this.voice._dT < 900)) this.voice.toggle(); this.voice.update(dt); this.rest.decay(dt);
    if (this.player.sleeping && this.player.bed && this.input.enabled && (act.jump || act.interact)) this.rest.getUp();
    if (act.map) { if (ui.open === 'map') ui.closePanels(); else ui.openPanel('map'); }
    if (act.nvg) this.toggleNvg();
    if (act.lights && this.equip.hand === 'flashlight' && !(this.vehicles && (this.vehicles.driving || this.vehicles.riding))) { if (!(this.equip.lampCell > 0)) this.ui.toast('🔋 Lanterna sem bateria — arraste uma bateria até ela ou clique nela no inventário', 'warn'); else { this.equip.lampSw = !this.equip.lampSw; this.audio.play('click'); this.ui.toast(this.equip.lampSw ? '🔦 Lanterna ligada (L)' : 'Lanterna desligada (L)', 'info'); } } /* L liga/desliga a lanterna na mão */
    if (act.inventory && this.bodycare && this.bodycare.wheel) { this.bodycare.closeWheel(); act.inventory = false; }
    if (act.inventory) { if (ui.open || ui.anyOpen) ui.closePanels(); /* TAB fecha qualquer janela aberta (baú, armário, caixa, fogueira, inventário…) */ else if (!P.dead) this._tabDown = performance.now(); }
    if (this._tabDown) { const held = this.input.keys.has('Tab'), dtab = performance.now() - this._tabDown; if (!held || P.dead) { this._tabDown = 0; if (!P.dead && dtab < 320 && !ui.open) { ui.openPanel('inv', { tab: 'inv', trap: this.tripwires && this.tripwires.nearEnd(P.pos) }); /* em pé, de frente: o personagem aparece no meio do inventário */ } } else if (dtab >= 320) { this._tabDown = 0; if (this.bodycare) this.bodycare.openWheel(); } } /* toque no TAB = inventário; segurar = roda (vaso / corpo) */
    this._invAnimTick();
    if (act.equipment) { if (ui.open === 'inv' && ui.curTab === 'equip') ui.closePanels(); else ui.openPanel('inv', { tab: 'equip' }); }
    if (act.build && this.guns.canToggle(this.guns.gunId) && !ui.anyOpen && !this.build.mode) { this.guns.toggleMode(); act = { ...act, build: false }; } // B com fuzil na mão: modo de disparo
    if (act.build) { if (this.build.mode) this.build.cancel(); else if (ui.open === 'build') ui.closePanels(); else ui.openPanel('build'); }
    const driving = !!this.vehicles.driving; const blocked = ui.anyOpen || driving || this.player.fainted > 0;
    if (!ui.anyOpen && !this.struct.radial && !this._idleUpd) this.cam.input(inp.mouse.dx, inp.mouse.dy, 0, inp.sens, inp.invertY); /* câmera fixa em terceira pessoa: a rodinha não aproxima mais */
    if (inp.mouse.wheel && !ui.anyOpen && this.trench && this.trench.wantsHand(this.equip.hand) && inp.keys.has('KeyE')) { this.trench.toggleMode(); inp.mouse.wheel = 0; } /* pá: E + scroll = valeta/areia */
    if (inp.mouse.wheel && !ui.anyOpen && !this.build.mode && !this.struct.mode && !this.struct.radial && !this._choice && !(this.guns.scope && this.guns.aimT > 0.3) && !this.carryBox && !this.equip.handPack && !this.vehicles.driving && !this._idleUpd) { this._wheelSlot(inp.mouse.wheel > 0 ? 1 : -1); inp.mouse.wheel = 0; }
    if (this.vehicles.riding && act.interact && !ui.anyOpen && !(this.player.fainted > 0)) { this.vehicles.unride(); act = { ...act, interact: false }; } // passageiro: E sai do carro
    if (this.carryBox) { this.equip.hand = null; if (this.player.dead) this._chestPut(true); else if (act.interact && !ui.anyOpen && !this.player.anim.busy) { const v = this._boxCar(); if (v) { if (this._chestToCar(v, this.carryBox)) { this._boxEnd(); this.player.anim.playAction(this.player.clips.boxDrop, { fadeIn: 0.08, fadeOut: 0.2 }); this.saveGame && this.saveGame(false); } } else this._chestPut(false); } if (act.interact) act = { ...act, interact: false }; }
    if (this._push && (act.push || act.interact || act.jump || ui.anyOpen)) { this._pushEnd(); act = { ...act, interact: false, jump: false, push: false }; } else if (act.push && !blocked && !driving && !this.vehicles.riding) { if (this.vehicles.near(this.player.pos, 3.4)) this._pushStart(); else if (this.players) this.players.toggle(); } // P: perto de veículo empurra; longe abre a lista de jogadores
    const riding = !!this.vehicles.riding; const pa = blocked || riding || this._push || this._drag ? { mx: 0, mz: 0, analog: 0 } : act; if (driving && !ui.anyOpen) this.vehicles.update(dt, act); if ((!driving || this.player.dead || (this.vehicles.driving && this.vehicles.driving.wrecked)) && this.audio._eng) this.audio.engineStop(); /* som do motor não fica tocando depois de explodir/morrer/renascer */ if (this.vehicles.ambient) this.vehicles.ambient(dt);
    if (this._xfer) this._updateXfer(dt);
    if (act.shoulder && !blocked) { this.cam.side *= -1; this.settings.camSide = this.cam.side; this._saveJSON(SET_KEY, this.settings); }
    if (act.fpv && !blocked) { this.cam.fp = !this.cam.fp; this.settings.camFP = this.cam.fp; this._saveJSON(SET_KEY, this.settings); this.ui.toast(this.cam.fp ? '👁 Primeira pessoa (V volta para terceira)' : '🎥 Terceira pessoa', 'info'); } /* V alterna 1ª/3ª pessoa (só a sua tela) */
    P.fp = !!this.cam.fp && !P.dead;
    if (this.equip.handPack && this.equip.hand !== this.equip.handPack.id) this.dropHandPack(true); // pegou outra coisa na mão: a mochila fica no chão
    const placing = this.build.mode || this.installMode; /* posicionando algo: nada de arremessar/atirar */
    const throwing = this.thrower.input(act, dt, blocked || placing); // G: arremesso do item da mão
    const gunUsed = this.guns.update(dt, act, blocked || placing || throwing); if (this.torch) this.torch.update(dt, blocked || placing ? {} : act); if (this.ptools) this.ptools.update(dt, blocked || placing ? {} : act);
    if (!blocked) {
      if (act.slot && !(this.guns._rHold && this.guns._rT > 0.3)) { this.hotbar(act.slot - 1); this._wheelSel = act.slot - 1; } if (act.unequip) { this.unequip('hand'); this._wheelSel = -1; }
      if (this.installMode) { if (act.cancel && !act.pause) this._installEnd(); else this._installUpdate(act); }
      else if (this.build.mode) { if (act.cancel && !act.pause) this.build.cancel(); else this.build.update(dt, act); }
      else {
        if (throwing) P.setBlocking(false);
        else if (gunUsed) P.setBlocking(false);
        else if (this.equip.hand === 'blowtorch') { P.setBlocking(false); }
        else if (this.equip.hand === 'c4') { P.setBlocking(false); if (act.use) this.placeC4(); }
        else if (this.equip.hand === 'c4_remote') { P.setBlocking(false); if (act.pin || act.use) this.detonateC4(); }
        else if (LOCKS[this.equip.hand] || this.equip.hand === 'fishing_rod') { P.setBlocking(false); } // tranca na mão: o sistema de território cuida do clique
        else if (this.equip.hand && ITEMS[this.equip.hand] && ITEMS[this.equip.hand].tool === 'grenade') { P.setBlocking(false); this.grenades.input(act, dt); }
        else if (this._handAddon()) { P.setBlocking(false); this._handAddon().input(act, dt); }
        else if (PIPE_ITEMS[this.equip.hand]) { P.setBlocking(false); this.pipes.input(act, dt); }
        else if (this.equip.hand === 'blueprint' || this.equip.hand === 'hammer') { P.setBlocking(false); this.struct.input(act, dt); }
        else if (this.equip.hand && ITEMS[this.equip.hand] && ITEMS[this.equip.hand].tool === 'pickaxe' && ITEMS[this.equip.hand].canal && this.input.mouse.rightPressed && P.onGround && !P.anim.busy && (() => { const v = this.digTarget(); return v.d > 0 && (this.inv.count('dirt') >= 2 || this.inv.count('sand') >= 2); })()) { P.setBlocking(false); const v = this.digTarget(); P.doAction('mine', (n) => { if (n === 'hit') this.fillDig(v); }, { faceYaw: Math.atan2(v.x - P.pos[0], v.z - P.pos[2]), faceCam: false, cost: 3 }); }
        else { const cb = this.canBlock(); if (act.block && !cb && !this._blockHint && this.equip.hand !== 'geiger') { this._blockHint = true; this.ui.toast('Para defender com o botão direito, segure uma arma branca (faca, machado, picareta ou lança)', 'info'); } P.setBlocking(!!act.block && !P.dead && cb); if (act.use) this.useAction(); }
        if (act.interact && !this.player.hang && !this.player.grapple) this.interact();
        // E nos itens do chão: rápido = pega normal (mochila vai para as costas); segurado = fica na mão
        if (this._ePend) { const E = this._ePend; const held = this.input.down('KeyE') || (this.input.btn && this.input.btn('interact')); E.t += dt;
          const alvo = this.drops.includes(E.o) && Math.hypot(E.o.x - this.player.pos[0], E.o.z - this.player.pos[2]) < 3.5; if (!alvo) this._ePend = null;
          else if (!held || E.t >= 0.45) { this._ePend = null; const keep = this._cur; this._cur = { o: E.o, kind: 'drop', eDone: true, eHold: held && E.t >= 0.45 }; this.interact(); this._cur = keep; } }
        // E segurado num item do chão com sabonete na mão: abre o menu PEGAR / LAVAR; rola o mouse para escolher e solta o E
        if (this._eChoice) { const E = this._eChoice, C = this._choice; const held = this.input.down('KeyE') || (this.input.btn && this.input.btn('interact')); E.t += dt;
          if (!C || C.o !== E.o || !this.drops.includes(E.o)) { this._eChoice = null; this._choiceMenu(null); }
          else if (held) { if (E.t >= 0.2) { E.open = true; this._choiceMenu(C); } }
          else { this._eChoice = null; this._choiceMenu(null); const pickIt = !E.open || C.idx === 0; if (pickIt) { const keep = this._cur; this._cur = { o: E.o, kind: 'drop', eDone: true, eHold: false }; this.interact(); this._cur = keep; } else C.opts[1].use(); } }
        // E rápido / E segurado (interruptor, botão, baú, água…): toque faz a ação principal, segurar 0,45 s abre as opções
        if (this._eAlt) { const E = this._eAlt; const held = this.input.down('KeyE') || (this.input.btn && this.input.btn('interact')); E.t += dt; if (!held) { this._eAlt = null; E.tap(); } else if (E.t >= 0.45) { this._eAlt = null; E.hold(); } }
        if (act.demolish && this.power.wiring) this.power.cancelWire('Ligação de fio cancelada');
      }
    } else P.setBlocking(false);
    this.syncHand(); P.torchLit = this.equip.hand === 'torch' || this.equip.hand === 'solarlamp' || !!this.lampOn;
    // ao defender, vira para o inimigo mais próximo (trava suave)
    P.blockFace = null; if (P.blocking) { let bd = 5; for (const c of this.creatures.list) { if (c.dead || !(c.def.hostile || c.angry > 0)) continue; const d = Math.hypot(c.pos[0] - P.pos[0], c.pos[2] - P.pos[2]); if (d < bd) { bd = d; P.blockFace = Math.atan2(c.pos[0] - P.pos[0], c.pos[2] - P.pos[2]); } } }
    P.update(dt, pa, this.cam.yaw); this._pushTick(dt, act);
    this.cam.aimT = this.guns.aimT; this.cam.skipVeh = this.vehicles && (this.vehicles.driving || (this.vehicles.riding && this.vehicles.riding.v) || (this.vehicles.entering && this.vehicles.entering.v)) || null; this.cam.update(dt, P, this.physics);
    { const st = this.world.siteAt(P.pos[0], P.pos[2]); const k = st ? st.kind : null; if (k !== this._siteK) { this._siteK = k; if (st) this.ui.toast(`📍 ${st.name}`, 'info'); } }
    this.env.update(dt); this.furnace.update(dt);
    { const h = this.env.hours; if (this._prevH != null && ((this._prevH < 6 && h >= 6) || (this._prevH > 20 && h >= 6 && h < 7))) { this.audio._ambSample && this.audio._ambSample('galo', 1, Math.random() * 1.2 - 0.6); this.ui.toast('🐓 06:00 — o dia está amanhecendo', 'info'); } this._prevH = h; } /* galo canta às 06:00 */ this.helis.update(dt); this.creatures.update(dt); this.npcs.update(dt); if (this.survivors) this.survivors.update(dt); this.grenades.update(dt); this.blasts.update(dt); this.smoke.update(dt); this.admin.tick(dt); this.struct.update(dt); this.territory.update(dt, act); this.fishing.update(dt, act); this.fires.update(dt); this.convoys.update(dt); this._trapTick(dt); this._mineTick(dt); this._decoTick(dt); this._mineTick(dt); if (this.ui.open === 'fire' && this.ui.fire) { this._fireUiT = (this._fireUiT || 0) - dt; if (this._fireUiT <= 0) { this._fireUiT = 0.25; this.ui.renderFire(); } } this._updateButcher(dt); this._updateSalvage(dt); this._signT = (this._signT || 0) - dt; if (this._signT <= 0) { this._signT = 0.25; this._bkSignHud(); } this._cardT = (this._cardT || 0) - dt; if (this._cardT <= 0) { this._cardT = 5; this._cardState(); } if (this._bkPendSet && this._bkPendSet.size) for (const d of [...this._bkPendSet]) { this._bkDoorTick(d); if (!d.bkPend) this._bkPendSet.delete(d); }; if (this._bkOpenSet && this._bkOpenSet.size) for (const d of [...this._bkOpenSet]) { this._bkCloseTick(d); if (!d.open) this._bkOpenSet.delete(d); } this.ui.flash && this.ui.flash(this.grenades.flashT); this._smokeOv(); this.build.update2(dt); this.power.update(dt); this.mining.update(dt); this.pipes.update(dt); for (const a of this.addons) if (a.update) a.update(dt); this.grapple.update(dt); this.geiger.update(dt);
    if (this._reading) { this._reading.t += dt; this.ui.readProgress(Math.min(1, this._reading.t / this._reading.T)); if (this.player.dead) this._reading = null; }
    this._updateClouds(dt); this._survival(dt); this._updateFalling(dt); this._dropPhysics(dt); this._unflipTick(dt); this._dragTick(dt); this._updateProjectiles(dt); this._updateArrows(dt); if (this.gore) this.gore.update(dt); this._updateC4(dt); this._updateWebs(dt); this._interactPrompt();
    this.saveT -= dt; if (this.saveT <= 0) { this.saveT = 60; this.saveGame(false); }
    ui.update(dt); this.map.updateHUD(); this.markers.update(act); this._coverStep(act, dt); if (ui.open === 'map' && (this._mapT = (this._mapT || 0) - dt) < 0) { this._mapT = 0.25; this.map.draw(); }
  }
  // ---------- Sobrevivência ----------
  // doenças e condições: febre (orange), fadiga (yellow), hipotermia / falta de ar (blue), radiação (frasco branco), névoa tóxica
  _conditions(dt, s, P) {
    const w = this.world, tox = w.toxicAt(P.pos[0], P.pos[2]);
    // R.A.T: a máscara só filtra com oxigênio (comprimidos de carvão). Vai secando enquanto está vestida (mais rápido na zona tóxica)
    if (this.equip.suit === 'ratsuit') { if (this.equip.suitO2 === undefined) this.equip.suitO2 = 40; const was = this.equip.suitO2; this.equip.suitO2 = Math.max(0, was - dt * (tox > 0 ? 100 / 600 : 100 / 1800));
      if (was > 20 && this.equip.suitO2 <= 20) this.ui.toast('🫁 Oxigênio da R.A.T acabando! Arraste comprimidos de carvão para a roupa', 'warn'); if (was > 0 && this.equip.suitO2 <= 0) this.ui.toast('☠ Oxigênio da R.A.T ACABOU — a máscara não filtra mais!', 'danger'); }
    const suit = this.equip.suit === 'ratsuit' && this.equip.suitO2 > 0;
    // ---- radiação ----
    // Dentro da zona sem a R.A.T a dose sobe até 50% em 5 minutos (no miolo). Ao chegar em 50% você fica
    // CONTAMINADO: a dose continua subindo mesmo fora da área e, sem o remédio antirradiação, mata em 100%.
    this._sickTick(dt, s);
    const RAD_LIMIT = 50, ZONE_T = 300; const nc = this.inv.contaminated();
    let rate = 0; if (tox > 0 && !suit) rate += tox * RAD_LIMIT / ZONE_T; if (nc && !suit) rate += Math.min(0.12, nc * 0.01);
    this.radRate = rate; this.radExposed = rate > 0;
    if (tox > 0 && !suit) { if (tox > 0.3) this.addStatus('breath', tox * 1.5 * dt);
      this._coughT = (this._coughT ?? 2) - dt; if (this._coughT <= 0) { this._coughT = 2.5 + Math.random() * 4 - tox * 1.5; this.audio.play('cough', { vol: 0.8 }); this.cam.shake = Math.max(this.cam.shake, 0.12); }
      if (!this._toxWarn) { this._toxWarn = true; this.ui.danger && this.ui.danger('⚠ PERIGO: ÁREA TÓXICA'); this.ui.toast('☢️ Você está sendo exposto à radiação! Você começa a tossir — saia em até 5 minutos ou vai ficar INFECTADO. Vista a roupa R.A.T.', 'warn'); } } else if (tox <= 0) this._toxWarn = false;
    const r0 = s.rad || 0; let r = r0 + rate * dt;
    if (r >= RAD_LIMIT) r += 0.11 * dt; // contaminado: progride sozinho (≈7,5 min de 50% a 100%)
    else if (rate <= 0) r = Math.max(0, r - 0.05 * dt); // abaixo do limite e longe da fonte: o corpo elimina devagar
    s.rad = Math.min(100, r);
    if (r0 < RAD_LIMIT && s.rad >= RAD_LIMIT) { this.ui.toast('☢️ INFECTADO pela névoa tóxica (5 min sem a roupa)! Tome o remédio antirradiação (frasco branco) ou você vai morrer.', 'warn'); this.audio.play('alarm', { vol: 0.5 }); }
    if (s.rad >= 75) this.damage(0.06 * dt, 'radiação', true);
    if (s.rad >= 100) { this.damage(9999, 'radiação'); }
    this.audio.setGeiger && this.audio.setGeiger(this.radExposed ? Math.min(1, 0.35 + rate * 2.2) : 0);
    // febre e inflamação: sangramento sem tratar ou muito tempo molhado no frio
    if (s.bleed > 0) s.infect = (s.infect || 0) + dt * 0.5; else s.infect = Math.max(0, (s.infect || 0) - dt * 0.05);
    if ((s.wet || 0) > 60 && (s.temp ?? 37) < 36.2) s.infect = (s.infect || 0) + dt * 0.15;
    if ((s.infect || 0) > 30 && !(s.fever > 0)) this.addStatus('fever', 40);
    if (s.fever > 0) { s.fever = Math.min(100, s.fever + dt * 0.08); s.energy = Math.max(0, s.energy - dt * 0.12); s.thirst = Math.max(0, s.thirst - dt * 0.06); if (s.fever > 60) this.damage(0.05 * dt, 'febre', true); }
    // fadiga e fraqueza: energia ou fome muito baixas
    if ((s.energy < 12 || s.hunger < 8) && !(s.fatigue > 0)) this.addStatus('fatigue', 30);
    if (s.fatigue > 0) { if (s.energy > 50 && s.hunger > 40) s.fatigue = Math.max(0, s.fatigue - dt * 0.15); else s.fatigue = Math.min(100, s.fatigue + dt * 0.05); s.stamina = Math.min(s.stamina, 100 - s.fatigue * 0.5); }
    // hipotermia: corpo abaixo de 35,2 °C
    if ((s.temp ?? 37) < 35.2) this.addStatus('hypo', dt * 3); else if (s.hypo > 0 && (s.temp ?? 37) > 36.3) s.hypo = Math.max(0, s.hypo - dt * 0.5);
    if (s.hypo > 0) { s.stamina = Math.max(0, s.stamina - dt * 1.2); }
    // falta de ar: some aos poucos fora da névoa
    if (s.breath > 0) { if (tox <= 0 || suit) s.breath = Math.max(0, s.breath - dt * 0.25); s.stamina = Math.min(s.stamina, 100 - s.breath * 0.6); }
  }
  addStatus(kind, amt) {
    const s = this.player.stats; const had = (s[kind] || 0) > 0.5; s[kind] = Math.min(kind === 'rad' ? 100 : 90, (s[kind] || 0) + amt); if (!had && s[kind] <= 0.5) return;
    if (!had) this.ui.toast({ bleed: '🩸 Você está sangrando! Use uma bandagem ou um kit médico.', pain: '😣 Você está com dor: vai gemer até tomar um analgésico.', poison: '🤢 Intoxicado! Tome um comprimido verde.', dirtinf: '🦠 Infecção por sujeira! Tome banho e um antibiótico.', fever: '🌡️ Febre e inflamação! Tome um comprimido laranja.', fatigue: '⚡ Fadiga e fraqueza! Tome um comprimido amarelo.', hypo: '❄️ Hipotermia! Aqueça-se ou tome um comprimido azul.', breath: '🫁 Falta de ar! Tome um comprimido azul.', rad: '☢️ Você absorveu radiação.' }[kind] || '', 'warn');
  }
  // temperatura ambiente (°C) no local do jogador
  // clima da região: neve (frio), deserto e vulcão (calor). Cada um pede a sua roupa (2 peças = proteção total)
  climateZone() { const P = this.player, V = this.storms && this.storms.volc; if (V && Math.hypot(P.pos[0] - V.x, P.pos[2] - V.z) < Math.max(450, ((this.storms.feat && this.storms.feat.Rb) || 0) + 40)) return 'volcano'; /* o morro inteiro do vulcão é quente (mesmo com neve) */ const b = this.world.biome(P.pos[0], P.pos[2]); return b === 'snow' ? 'cold' : b === 'desert' ? 'desert' : null; }
  climateProt(zone) { if (!zone) return 1; let v = 0; for (const k of CLOTH_SLOTS) { const it = this.equip[k] && ITEMS[this.equip[k]]; if (it && it[zone]) v += it[zone]; } if (zone === 'desert' && this.equip.hat === 'hat') v += 0.25; return Math.min(1, v); }
  ambientTemp() {
    const P = this.player, e = this.env; const h = e.hours; const dayCurve = Math.cos(((h - 14) / 24) * Math.PI * 2); // máx às 14h
    let t = 15 + dayCurve * 8 - ((e.cur && e.cur.rain) || 0) * 5 - Math.max(0, P.pos[1] - 25) * 0.08;
    t += e.seasonTemp ? e.seasonTemp() : 0; /* estação do ano */
    if (P.inCave) t = 13; if (P.swimming) t -= 6;
    { const z = P.inCave ? null : this.climateZone(), pr = this.climateProt(z); const day = Math.max(0.35, (dayCurve + 1) / 2);
      if (z === 'cold') t -= 10 + 26 * (1 - pr); else if (z === 'desert') t += (8 + 22 * (1 - pr)) * day; else if (z === 'volcano') { const V = this.storms.volc, d = Math.hypot(P.pos[0] - V.x, P.pos[2] - V.z); const lava = this.storms.feat && this.storms.feat.nearLava(P.pos[0], P.pos[2], 12); t += (10 + 26 * (1 - pr)) * (d < 120 || lava ? 1.3 : 1); } }
    if (this.nearFire(P.pos[0], P.pos[2], 4.5)) t += 18 * (1 - Math.hypot(this.lastFire[0] - P.pos[0], this.lastFire[1] - P.pos[2]) / 5);
    if (this.nearPiece && (this.nearPiece('shelter', 2.2) || this.nearPiece('tent', 1.6))) t += 5;
    return t;
  }
  _survival(dt) {
    const P = this.player, s = P.stats, L = this.env.dayLength; if (P.dead) return;
    // roupas se desgastam com o tempo (a roupa inicial dura ~1h30 de jogo; feitas ~3h; militares ~6h)
    if (!P.dead) for (const sl of ['shirt', 'pants', 'vest', 'hat']) { const id = this.equip[sl]; if (!id || id === 'nvg') continue; const it = ITEMS[id]; const life = it.life || (it.mil ? 21600 : sl === 'vest' && it.armor ? 0 : 10800); if (life) this.wear(sl, dt * (it.dur || 1000) / life * (P.sleeping ? 0.5 : 1) * (P.swimming ? 2 : 1)); }
    { const hs = P.onGround && !P.swimming ? Math.hypot(P.vel[0], P.vel[2]) * dt : 0; if (hs > 0) { if (this.equip.shoes) this.wear('shoes', hs * (P.sprinting ? 1.5 : 1)); else { this._bareM = (this._bareM || 0) + hs; if (this._bareM > 45) { this._bareM = 0; } /* descalço não sangra mais sozinho */ } } }
    const sprint = P.sprinting ? 1.7 : 1; const sleepMul = P.sleeping ? 0.3 : 1; const zone = P.inCave ? null : this.climateZone(), zp = this.climateProt(zone); const desert = zone === 'desert' ? 1 + 1.0 * (1 - zp) : zone === 'volcano' ? 1 + 1.2 * (1 - zp) : 1; /* deserto seca mais rápido, mas sem exagero */ const seasonT = this.env.seasonThirst ? this.env.seasonThirst() : 1; // calor: a água seca mais rápido (desidrata)
    let kg = this.inv.kg() + (this.equip.back ? itemKg(this.equip.back) : 0); for (const k of [...CLOTH_SLOTS, 'backA', 'backB']) if (this.equip[k]) kg += itemKg(this.equip[k]); this.carryKg = kg; const CAP = this.carryCap(); P.weightMul = kg <= CAP ? 1 : Math.max(0.45, 1 - (kg - CAP) / Math.max(10, MAX_KG - CAP) * 0.55); if (s.pneu > 0) P.weightMul = Math.min(P.weightMul, 0.62); /* pneumonia: lento mesmo sem peso */
    const hk = (this.wcfg && this.wcfg.hunger) || 1; const PR = this.prog; s.hunger = Math.max(0, s.hunger - (100 / 3900) * dt * sprint * sleepMul * hk * (PR ? PR.mul('fome') : 1));
    s.thirst = Math.max(0, s.thirst - (100 / 2900) * dt * (P.sprinting ? 1.8 : 1) * desert * seasonT * sleepMul * hk * (PR ? PR.mul('sede') : 1));
    if (P.resting) s.energy = Math.min(100, s.energy + dt * 0.5); /* descansando na cama: o cansaço diminui devagar */ else s.energy = Math.max(0, s.energy - (100 / (L * 1.4)) * dt * (P.sprinting ? 1.4 : 1) * (PR ? PR.mul('sono') : 1));
    this._sleepCollapse(dt);
    if (s.hunger <= 0) this.damage(0.45 * dt, 'fome', true); if (s.thirst <= 0) this.damage(0.7 * dt, 'sede', true);
    // ferimentos: sangramento e veneno
    if (s.bleed > 0) { this.damage(0.55 * dt * Math.min(2, 0.5 + s.bleed / 20) * (PR ? PR.bleedMul() : 1), 'sangramento', true); if (s.bleed < 5) s.bleed = Math.max(0, s.bleed - dt * 0.05); /* só arranhão estanca sozinho; o resto precisa de bandagem/kit médico */ if (Math.random() < dt * 3) this.fx.burst([P.pos[0], P.pos[1] + 0.9, P.pos[2]], 2, [0.45, 0.02, 0.02], 0.6, 0.6, 0.03); }
    // dor: geme de tempos em tempos (todos perto ouvem) até tomar um analgésico
    if (s.pain > 0 && s.hp > 0 && !P.dead) { this._painT = (this._painT ?? 5) - dt; if (this._painT <= 0) { this._painT = (s.hp < 35 ? 3.5 : 5.5) + Math.random() * 4; if (!P.sleeping) this._moan(s.bleed > 0 ? 'golpe' : 'golpe', s.hp < 35); } }
    if (s.dirtinf > 0) { this.damage(0.22 * dt, 'infecção por sujeira', true); s.dirtinf = Math.max(0, s.dirtinf - dt * 0.02); s.stamina = Math.max(0, s.stamina - 1 * dt); } /* infecção por sujeira: banho + antibiótico curam */
    if (s.poison > 0) { this.damage(0.8 * dt, 'veneno', true); s.poison = Math.max(0, s.poison - dt * 0.35); s.stamina = Math.max(0, s.stamina - 3 * dt); }
    this._conditions(dt, s, P); if (this.nvgOn && this.equip.hat !== 'nvg') this.toggleNvg(false);
    if (this.nvgOn) { this.equip.nvgCell = Math.max(0, (this.equip.nvgCell || 0) - dt); if (this.equip.nvgCell <= 0) { this.toggleNvg(false); this.ui.toast('🪫 A bateria do óculos acabou — a luz verde apagou', 'warn'); } }
    if (this.equip.nvgCell != null && this.equip.hat !== 'nvg' && this.countAll('nvg') < 1) this.equip.nvgCell = null;
    // lanterna a pilha: acesa enquanto está na mão e tem bateria
    this.lampOn = this.equip.hand === 'flashlight' && this.equip.lampCell > 0 && !!this.equip.lampSw && !P.swimming && !P.dead;
    if (this.lampOn && !P.anim.busy && !P.blocking) { const yaw = P.yaw, pt = this._lampPitch(); P.torchPose = true; P.torchAim = [P.pos[0] + Math.sin(yaw) * 4 * Math.cos(pt), P.pos[1] + 1.3 + Math.sin(pt) * 4, P.pos[2] + Math.cos(yaw) * 4 * Math.cos(pt)]; P._lampPose = true; } else if (P._lampPose) { P._lampPose = false; P.torchPose = false; P.torchAim = null; } /* braço esticado apontando a lanterna para frente */ if (this.lampOn) { this.equip.lampCell = Math.max(0, this.equip.lampCell - dt); if (this.equip.lampCell <= 0) { this.audio.play('click'); this.ui.toast('🪫 A bateria da lanterna acabou — clique numa bateria para trocar', 'warn'); } }
    if (this.equip.lampCell != null && this.countAll('flashlight') < 1) this.equip.lampCell = null;
    // molhado (chuva/natação) e temperatura corporal
    this._updateFarm(dt);
    const rainV = (this.env.cur && this.env.cur.rain) || 0; if ((this._shT = (this._shT || 0) - dt) <= 0) { this._shT = 0.3; this._shP = this.sheltered(P.pos); this._shE = this.cam && this.cam.eye ? this.sheltered(this.cam.eye) || this._shP : this._shP; } const rainHere = rainV * (1 - 0.95 * (this._desK || 0)) > 0.2 && !P.inCave && !this._shP && !(this.nearPiece && this.nearPiece('shelter', 2.2));
    s.wet = this.health ? this.health.wetTick(dt, P, rainHere, this.nearFire(P.pos[0], P.pos[2], 3)) : Math.max(0, Math.min(100, (s.wet || 0) + (P.swimming ? 40 : rainHere ? 4 * rainV : -(this.nearFire(P.pos[0], P.pos[2], 4.5) ? 6 : 1.2)) * dt));
    const amb = this.ambientTemp() - (s.wet || 0) * 0.12; const warm = this.warmVal(); const fireB = this.health ? this.health.tempBoost(dt, P, zone) : 0;
    const hotZ = zone === 'desert' || zone === 'volcano'; const target = 37 + Math.max(-6, Math.min(hotZ ? 4 : 3, (amb + (hotZ ? 0 : warm) - 16) * 0.12)) + (P.sprinting ? 0.6 : 0) + fireB;
    s.temp = (s.temp ?? 37) + (target - (s.temp ?? 37)) * Math.min(1, dt / 40);
    if (s.temp < 35) { this.damage(0.25 * dt * (35 - s.temp + 0.5), 'hipotermia', true); s.energy = Math.max(0, s.energy - dt * 0.05); }
    if (s.temp > 39.2) s.thirst = Math.max(0, s.thirst - dt * 0.06);
    // dano de frio e de calor (o corpo passou do limite) + avisos ao entrar na região sem a roupa certa
    if (zone === 'cold' && zp < 1 && s.temp < 35.6) this.damage(0.35 * dt * (1 - zp) * (36 - s.temp), 'frio', true);
    if ((zone === 'desert' || zone === 'volcano') && zp < 1 && s.temp > 38.8) this.damage(0.3 * dt * (1 - zp) * (s.temp - 38.4) * (zone === 'volcano' ? 1.6 : 0.6), 'calor', true);
    if (zone !== this._zoneWas) { this._zoneWas = zone; if (zone && zp < 1) this.ui.toast({ cold: '❄️ Região de NEVE: muito frio! Sem o casaco e a calça de pele (bancada têxtil) você congela e toma dano.', desert: '☀️ DESERTO: calor forte, sua água seca bem mais rápido. Vista a túnica e a calça do deserto (bancada têxtil).', volcano: '🌋 VULCÃO: calor extremo! Você desidrata e toma dano de calor. Vista a roupa refratária (bancada têxtil).' }[zone], 'warn'); }
    if (s.temp < 35.6 && !this._coldWarn) { this._coldWarn = true; this.ui.toast('🥶 Você está com frio. Aqueça-se numa fogueira ou vista roupas quentes.', 'warn'); } if (s.temp > 36.3) this._coldWarn = false;
    if (s.hunger > 45 && s.thirst > 45 && s.hp < 100) s.hp = Math.min(100, s.hp + (s.hunger > 75 && s.thirst > 75 ? 0.5 : 0.22) * dt * (this.prog ? this.prog.regenMul() : 1));
    if (s.energy <= 0 && Math.random() < dt * 0.05) this.ui.toast('Você está exausto. Durma numa barraca ou abrigo.', 'warn');
    // queimadura na fogueira
    for (const p of this.build.pieces) if (p.type === 'campfire' && p.lit && Math.hypot(p.x - P.pos[0], p.z - P.pos[2]) < 0.65 && Math.abs(p.y - P.pos[1]) < 0.6) this.damage(8 * dt, 'queimaduras', true);
    // avisos
    this._warnT = (this._warnT || 0) - dt;
    if (this._warnT <= 0) { if (s.thirst < 20) { this.ui.toast('Você está com muita sede! Beba água (E perto de rio/lago).', 'warn'); this._warnT = 25; } else if (s.hunger < 20) { this.ui.toast('Você está faminto! Coma algo.', 'warn'); this._warnT = 25; } }
  }
  // gemido de dor: toca aqui e para os jogadores perto (multiplayer)
  _moan(kind, big) { const P = this.player, f0 = this.look && this.look.voice ? this.look.voice : 150; this.audio.play('pain', { kind, big, f0 }); if (this.net && this.net.active && !P.dead) this.net.send({ to: 'all', t: 'pain', p: P.pos.map((v) => +v.toFixed(2)), k: kind, b: big ? 1 : 0, f0 }); }
  // qual dor tocar para cada causa de dano
  painKind(cause, o) { const c = String(cause || '').toLowerCase(); if (o && o.shot) return 'tiro';
    if (/tiro|bala|baleado|flecha|arpão/.test(c)) return 'tiro'; if (/queda|pulou|caiu/.test(c)) return 'queda'; if (/explos|c4|granada|onda de choque|raio|míssil|missil/.test(c)) return 'explosao';
    if (/fogo|queimad|lava|fogueira|calor|vulc|chama/.test(c)) return 'fogo'; if (/fome/.test(c)) return 'fome'; if (/sede|desidrat/.test(c)) return 'sede'; if (/frio|hipotermia|congel/.test(c)) return 'frio';
    if (/veneno|radia|gás|gas|tóxic|toxic|doen|infec|febre|pneumonia|kuru|sangramento|choque/.test(c)) return 'doenca'; return 'golpe'; }
  damage(n, cause, silent, o) {
    if (this.admin && this.admin.on.immortal && cause !== 'admin') return; // modo deus
    const P = this.player; if (P.dead || n <= 0) return;
    // proteção ao começar/renascer: nada do ambiente (frio, fome, sede, queda, afogamento…) tira vida nos primeiros 2 minutos
    if (this._safeT > 0 && !(o && (o.shot || o.attack)) && /^(hipotermia|fome|sede|afogamento|sangramento|veneno|radiação|febre|queimaduras|doença|choque|frio|calor)/.test(String(cause || ''))) return;
    // desmaiado e atingido de novo: é finalizado (mexe os braços no chão e fica uma poça de sangue)
    if (P.fainted > 0 && !silent) { P.stats.hp = 0; this._lastCause = cause; this.playerDie(cause, true); return; }
    // um tiro que tira 70% da vida total (sem matar) derruba: desmaia de peito no chão
    if (o && o.shot && (n >= 70 || (n >= 40 && Math.random() < (n - 30) / 60)) && P.stats.hp - n > 0 && !(P.fainted > 0)) { P.stats.hp -= n; this._lastCause = cause; this.audio.play('pain', { kind: this.painKind(cause, o), big: true, f0: this.look && this.look.voice ? this.look.voice : 150 }); this.rest.knockOut(); return; }
    if (P.stats.kuruSym) n *= 0.75; // kuru: o corpo aguenta mais dano
    if (this.rest.shockHit(n, o)) return; // choque acumulado (barra escondida): tiro forte ou no peito apaga
    P.stats.hp -= n; this._lastCause = cause;
    if (!silent) { P.hitReact(); this.audio.play('hurt'); this.cam.shake = Math.min(1, n / 15); }
    // gemido de dor a cada dano (pequenos danos contínuos — sangramento, fome, frio — gemem com menos frequência)
    { const now = this.env.elapsed, kind = this.painKind(cause, o), cont = !(n >= 4 && !silent), gap = cont ? 6 : 0.45; /* danos contínuos (fome, sede, frio, doença, sangramento) gemem a cada ~6 s */ if (!(now - (this._groanT ?? -99) < gap) && P.stats.hp > 0 && (!cont || (P.stats.pain || 0) > 0 || P.stats.hp < 30)) { this._groanT = now; this._moan(kind, n >= 15); } /* dano contínuo (fome, frio, doença) só geme se ainda estiver com dor ou quase morrendo */
      // ferimento de verdade (golpe, tiro, explosão, queda, fogo): sangra e fica com DOR (gemidos até tomar analgésico)
      if (!cont && ['golpe', 'tiro', 'explosao', 'queda', 'fogo'].includes(kind) && P.stats.hp > 0) { if (kind !== 'fogo') this.addStatus('bleed', Math.min(40, 3 + n * 0.5)); this.addStatus('pain', 1); this._painT = 4 + Math.random() * 3; } }
    if (P.stats.hp <= 0) this.playerDie(cause);
  }
  // defesa (botão direito) só com armas brancas; tiros e explosões não podem ser defendidos
  canBlock() { const h = this.equip.hand && ITEMS[this.equip.hand]; return !!(h && ['knife', 'axe', 'pickaxe', 'spear'].includes(h.tool)); }
  // inimigos (NPCs, robôs, drones, bichos) acertam no máximo 60% dos ataques; quem já sorteou o acerto antes manda sure: true
  playerHit(dmg, src, opt) {
    if (src && src !== this.player && !src.isPlayer && !(opt && opt.sure) && Math.random() >= HIT_CHANCE) { if (src.pos && !(opt && opt.ranged)) this.audio.play('swing', { at: src.pos }); return false; }
    opt = { ...(opt || {}), sure: true };
    if (opt.ranged && this.equip.hand === 'molotov' && this.flames && Math.random() < 0.3) this.flames.handBreak(); // tiro na garrafa: estoura na mão
    const P = this.player; if (P.npcProxy) { const n = P.npc; if (n && !n.dead) this.creatures.damage(n, dmg * 0.8, src && src.pos ? Math.atan2(n.pos[0] - src.pos[0], n.pos[2] - src.pos[2]) : 0); return; } /* robô atacando um NPC */ if (src && src !== P && this.merchants && this.merchants.inSafe(P.pos)) return; /* área segura do mercador (vale para todos) */ if (this.safes && this.safes.inSafe(P.pos)) return; /* Área Safe */ if (P.remote) { this.net.sendHitTo(P.id, dmg, opt || {}, src); return; } if (P.dead || P.sleeping) return; if (this.missions && this.missions.inSafe(P.pos) && src && src !== P) return; /* área segura do Arthur */
    if (src && src.pos) this.ui.damageFrom && this.ui.damageFrom(Math.atan2(src.pos[0] - P.pos[0], src.pos[2] - P.pos[2]) - this.cam.yaw);
    if (P.sleeping) this.wake();
    let d = dmg * (this.settings.enemyMul >= 1.5 ? 1.3 : this.settings.enemyMul < 1 ? 0.7 : 1);
    { const av = this.armorVal(); if (av) d *= 1 - av * (opt && opt.pierce ? 0.3 : 1); if (opt.ranged && opt.shot !== false) this.shotGear(dmg, opt); else if (this.equip.vest || this.equip.shirt) this.wear(this.equip.vest ? 'vest' : 'shirt', d * 0.5); }
    if (P.blocking && this.canBlock() && !(opt && opt.ranged) && src && src.pos) { const toSrc = Math.atan2(src.pos[0] - P.pos[0], src.pos[2] - P.pos[2]); if (Math.abs(angleDiff(P.yaw, toSrc)) < 1.6 && P.stats.stamina > 8) { const kn = ITEMS[this.equip.hand].tool === 'knife'; d *= kn ? 0.3 : 0.15; P.stats.stamina -= kn ? 14 : 10; if (!src.dead && src.def && !src.def.boss) { src.attackCd = Math.max(src.attackCd || 0, 1.0); src.knock = 0.25; } /* atacante perde o ritmo */ this.audio.play('block'); this.fx.burst(P.handWorldPos(), 8, [1, 0.85, 0.5], 3, 0.25, 0.04); this.damage(d, src.def.name, true); P.hurtFlash = 0.1; return; } }
    // golpe que passou pela defesa: ferimentos fortes podem sangrar
    if (d >= 12 && Math.random() < 0.3 + d / 80) this.addStatus('bleed', 6 + d * 0.4);
    this.fx.burst([P.pos[0], P.pos[1] + 1.2, P.pos[2]], 10, [0.6, 0.05, 0.05], 2.5, 0.5);
    this.damage(d, src.def ? `atacado por ${src.def.name.toLowerCase()}` : 'ataque', false, { shot: !!(opt && opt.ranged), chest: !!(opt && opt.chest), cal: opt && opt.cal });
    return true;
  }
  // óculos de visão noturna (N): imagem verde e clara no escuro
  // óculos de visão noturna: vestido no lugar do chapéu, com bateria de célula (segundos de uso restantes em equip.nvgCell)
  // baterias pequenas (comum/média/grande) servem em qualquer aparelho: óculos de visão noturna (equip.nvgCell) e lanterna (equip.lampCell)
  attachCell(i, dev = 'nvg') { const s = this.inv.slots[i]; if (!s || !BATT[s.id]) return false; const K = dev === 'flashlight' ? 'lampCell' : 'nvgCell';
    if (dev === 'nvg' && this.countAll('nvg') < 1 && this.equip.hat !== 'nvg') return false; if (dev === 'flashlight' && this.countAll('flashlight') < 1) return false;
    if (this.equip[K] != null) this.removeCell(dev); const id = s.id; this.inv.takeSlot(i, 1); this.equip[K] = BATT[id]; this.equip[K + 'T'] = id; this.audio.play('click'); if (dev === 'nvg') this.audio.play('nvgOn', { vol: 0.5 });
    this.ui.toast(`🔋 ${ITEMS[id].name} colocada ${dev === 'nvg' ? 'no óculos de visão noturna' : 'na lanterna'}`, 'ok'); this.applyLook(); return true; }
  removeCell(dev = 'nvg') { const K = dev === 'flashlight' ? 'lampCell' : 'nvgCell'; const c = this.equip[K]; if (c == null) return false; if (dev === 'nvg' && this.nvgOn) this.toggleNvg(false);
    const tp = this.equip[K + 'T'] || 'nvcell'; this.equip[K] = null; this.equip[K + 'T'] = null; const id = c >= (BATT[tp] || 900) * 0.98 ? tp : 'nvcell_dead';
    if (this.inv.add(id, 1) < 1) this.dropNear([[id, 1]]); this.audio.play('click'); this.ui.toast(id !== 'nvcell_dead' ? '🔋 Bateria retirada' : '🪫 Bateria descarregada retirada', 'info'); this.applyLook(); return true; }
  toggleNvg(force) { const on = force ?? !this.nvgOn; if (on && this.equip.hat !== 'nvg') { this.ui.toast(this.countAll('nvg') > 0 ? 'Vista o óculos de visão noturna (espaço do chapéu) para usar' : 'Você não tem óculos de visão noturna', 'warn'); return; }
    if (on && !(this.equip.nvgCell > 0)) { this.ui.toast(this.equip.nvgCell == null ? 'O óculos está sem bateria — arraste uma bateria de célula sobre ele' : '🪫 A bateria do óculos acabou — clique direito nele para tirá-la', 'warn'); this.audio.play('click'); return; } this.nvgOn = on; if (on) { this._bloomWas = this.renderer.post.bloom; this.renderer.post.bloom = false; } else if (this._bloomWas !== undefined) this.renderer.post.bloom = this._bloomWas; const c = this.renderer.canvas; c.style.filter = on ? 'grayscale(1) sepia(1) hue-rotate(60deg) saturate(2.2) contrast(1.1) brightness(0.95)' : ''; this.audio.play(on ? 'nvgOn' : 'click'); this.ui.toast(on ? '🥽 Visão noturna ligada (N)' : 'Visão noturna desligada', 'info'); this.applyLook(); }
  // vidro de janela: quebra com tiro (som + cacos) e libera a passagem
  breakGlass(gp, p) { if (!gp || gp.broken) return; gp.broken = true; this.brokenGlass.add(gp.id); if (gp.col) { this.physics.remove(gp.col); gp.col = null; } const d = Math.hypot(gp.x - this.player.pos[0], gp.z - this.player.pos[2]);
    this.audio.play('glass', { vol: Math.max(0.15, 1 - d / 60) }); const c = p || [gp.x, gp.y, gp.z]; for (let i = 0; i < 18; i++) this.fx.parts.push({ p: [c[0] + (Math.random() - 0.5) * gp.w * 0.8, c[1] + (Math.random() - 0.5) * gp.h * 0.8, c[2] + (Math.random() - 0.5) * gp.w * 0.8], v: [(Math.random() - 0.5) * 3, Math.random() * 1.5, (Math.random() - 0.5) * 3], life: 0.9, max: 0.9, col: [0.75, 0.9, 1.0], size: 0.035, grav: 9 }); }
  // ---------- teias da aranha: espalhadas nas árvores perto dela; quem encosta fica preso e ela vem atacar ----------
  _makeWebs(c) { c.websMade = true; const w = this.world; const o = c.origin || [c.pos[0], c.pos[2]]; const trees = w.trees.filter((t) => !t.felled && Math.hypot(t.x - o[0], t.z - o[1]) < 28).slice(0, 9); let n = 0;
    for (const t of trees) { const a = Math.random() * 6.283; this.webs.push({ x: t.x + Math.cos(a) * 0.75, y: t.y + 1.0 + Math.random() * 0.8, z: t.z + Math.sin(a) * 0.75, rot: a + Math.PI / 2, s: 1.1 + Math.random() * 0.6, owner: c }); n++; }
    for (; n < 6; n++) { const a = Math.random() * 6.283, r = 5 + Math.random() * 14; const x = o[0] + Math.cos(a) * r, z = o[1] + Math.sin(a) * r; this.webs.push({ x, y: w.height(x, z) + 0.9, z, rot: Math.random() * 6.283, s: 1 + Math.random() * 0.5, owner: c }); } }
  _updateWebs(dt) { const P = this.player; if (P.webbed > 0) P.webbed -= dt;
    for (const c of this.creatures.list) if (c.kind === 'spidertank' && !c.dead && !c.websMade && c.origin) this._makeWebs(c);
    this.webs = this.webs.filter((wb) => !(wb.owner && !this.creatures.list.includes(wb.owner) && Math.hypot(wb.x - P.pos[0], wb.z - P.pos[2]) > 200));
    for (const wb of this.webs) { const r = 0.9 * wb.s;
      if (!P.dead && Math.abs(wb.x - P.pos[0]) < r && Math.abs(wb.z - P.pos[2]) < r && P.pos[1] < wb.y + r && P.pos[1] + 1.7 > wb.y - r) { P.webbed = Math.max(P.webbed || 0, 2.5); if (!wb.touched || this.env.elapsed - wb.touched > 4) { wb.touched = this.env.elapsed; this.audio.play('webHit'); this.ui.toast('🕸 Você encostou numa teia — a aranha sentiu!', 'warn'); const o = wb.owner; if (o && !o.dead) { o.lastSeen = [wb.x, wb.z]; o.state = 'chase'; o.alerted = 10; o.seenT = 0; } } }
      for (const c of this.creatures.list) { if (c.dead || c.def.robot || c.def.hostile === undefined && false) continue; if (c.def.robot) continue; if (Math.abs(wb.x - c.pos[0]) < r && Math.abs(wb.z - c.pos[2]) < r) { // animal preso vira casulo
          this.cocoons.push({ x: c.pos[0], y: c.pos[1], z: c.pos[2], rot: c.yaw }); this.creatures.remove(c); const o = wb.owner; if (o && !o.dead) { o.lastSeen = [wb.x, wb.z]; o.state = 'chase'; o.alerted = 6; } break; } } } }
  // ---------- C4 ----------
  c4Aim() { const P = this.player, e = this.cam.eye, t = this.cam.target; let d = [t[0] - e[0], t[1] - e[1], t[2] - e[2]]; const l = Math.hypot(...d); d = d.map((x) => x / l);
    const piv = [P.pos[0], P.pos[1] + 1.2, P.pos[2]]; const t0 = Math.max(0, (piv[0] - e[0]) * d[0] + (piv[1] - e[1]) * d[1] + (piv[2] - e[2]) * d[2]) - 0.6; const o = [e[0] + d[0] * t0, e[1] + d[1] * t0, e[2] + d[2] * t0];
    this.guns._dryTrace = true; const h = this.guns.trace(o, d, 6); this.guns._dryTrace = false;
    if (h && Math.hypot(h.p[0] - piv[0], h.p[1] - piv[1], h.p[2] - piv[2]) <= 3.5) return { ok: true, p: h.p, c: h.c || null, piece: h.col && h.col.piece, yaw: Math.atan2(d[0], d[2]) };
    const p = h ? h.p : [o[0] + d[0] * 3, o[1] + d[1] * 3, o[2] + d[2] * 3]; return { ok: false, p, yaw: Math.atan2(d[0], d[2]) }; }
  placeC4() { if (this.player.anim.busy || this.inv.count('c4') < 1) return; const a = this.c4Aim(); if (!a.ok) { this.ui.toast('Longe demais para colocar o C4 (máx 3,5 m)', 'warn'); this.audio.play('error'); return; }
    this.player.doAction('pickup', null); this.inv.remove('c4', 1); const b = { p: a.p.slice(), yaw: a.yaw, t: 1e9, beep: 0, remote: true, id: 'c4' + Date.now().toString(36) + Math.floor(Math.random() * 1e5) }; if (a.c) { b.c = a.c; b.off = [a.p[0] - a.c.pos[0], a.p[1] - a.c.pos[1], a.p[2] - a.c.pos[2]]; } if (a.piece) b.piece = a.piece; /* parede/porta/Territoritek onde o C4 grudou */
    this.c4s.push(b); this.audio.play('c4arm'); (this.c4Links = this.c4Links || []).push(b.id); this.give('c4_remote', 1, true); /* cada C4 implantado vem com o seu controle */ this.equip.hand = 'c4_remote'; this.equip.debugHand = false; this.syncQuick && this.syncQuick();
    this.ui.toast(a.c ? `🧨 C4 grudado em ${a.c.def.name}! Afaste-se e aperte F no controle` : '🧨 C4 colocado — afaste-se e aperte F com o controle na mão para explodir', 'warn'); }
  // cada controle detona o SEU C4 (o mais antigo que ainda tem controle); usar gasta o controle
  detonateC4() { const P = this.player; this.audio.play('click', { vol: 0.8 }); if (P.doAction && !P.anim.busy) P.doAction('pickup', null); const L = this.c4Links = (this.c4Links || []).filter((id) => this.c4s.some((b) => b.id === id && !b.done));
    if (!L.length) { if (this.countAll('c4_remote') > 0) { this.inv.remove('c4_remote', 1); if (this.countAll('c4_remote') < 1 && this.equip.hand === 'c4_remote') this.equip.hand = null; } return this.ui.toast('📟 Este controle não tem mais C4 (foi desarmado ou já explodiu)', 'info'); }
    const b = this.c4s.find((q) => q.id === L[0]); if (Math.hypot(b.p[0] - P.pos[0], b.p[2] - P.pos[2]) > 400) return this.ui.toast('📟 O C4 deste controle está longe demais (máx 400 m)', 'warn');
    b.t = 0.25; b.remote = false; L.shift(); this.inv.remove('c4_remote', 1); if (this.countAll('c4_remote') < 1 && this.equip.hand === 'c4_remote') this.equip.hand = null; this.ui.toast(`📟 Detonando o C4!${L.length ? ` (restam ${L.length} controle(s))` : ''}`, 'warn'); }
  _updateC4(dt) { for (const b of this.c4s) { if (b.c) { if (b.c.dead && b.c.deadTime > 0.1) { b.c = null; } else if (b.c) { b.p = [b.c.pos[0] + b.off[0], b.c.pos[1] + b.off[1], b.c.pos[2] + b.off[2]]; } }
      b.t -= dt; b.beep -= dt; if (b.beep <= 0) { b.beep = b.remote ? 2.2 : Math.max(0.1, b.t / 8); this.audio.play('beep', { at: b.p, max: b.remote ? 12 : 40, vol: b.remote ? 0.35 : 1 }); } if (b.t <= 0) { b.done = true; this.bigExplosion(b.p, b.piece && this.build.pieces.includes(b.piece) ? b.piece : null); } } this.c4s = this.c4s.filter((b) => !b.done); }
  // C4: a mais forte — 20 m: mata bichos e robôs (menos os muito resistentes), derruba árvores, quebra rochas, cava cratera e destrói construções de madeira
  // C4: perto (até ~9 m) mata, derruba árvores, quebra rochas e minérios e explode veículos; na área toda (~24 m) o impacto joga a pessoa
  // no chão como um vento forte; mais longe ainda as árvores e as folhas sacodem com o deslocamento de ar
  bigExplosion(p, target) { const P = this.player; const dP = Math.hypot(P.pos[0] - p[0], P.pos[1] - p[1], P.pos[2] - p[2]);
    this.explode(p, null, { r: 26, dmg: 1500, playerDmg: 0, pr: 0.01, kind: 'c4', cause: 'explosão de C4', vis: 'c4', crater: [7.5, 2.4], wreck: 14, target: target || null });
    const behind = (() => { const e = [p[0], p[1] + 0.3, p[2]], q = [P.pos[0], P.pos[1] + 1.0, P.pos[2]], L = Math.hypot(q[0] - e[0], q[1] - e[1], q[2] - e[2]); return this.physics.rayFree(q, e, 0.02, null) * L < L - 0.8; })(); /* parede no meio: não atravessa, só a onda de choque derruba */
    if (!P.dead && behind && dP < 12) { this.damage(dP < 6 ? 25 : 8, 'onda de choque da C4'); if (!P.dead) this.faintPlayer(dP < 6 ? 6 : 3, '💥 A onda de choque da C4 te derrubou!', true); }
    else if (!P.dead && dP < 24) { const yaw = Math.atan2(P.pos[0] - p[0], P.pos[2] - p[2]); if (dP < 9) this.damage(9999, 'explosão de C4'); else { const k = 1 - (dP - 9) / 15; this.damage(20 + 70 * k, 'explosão de C4'); this.knockback(yaw, 10 + 14 * k); if (!P.dead && k > 0.25) this.faintPlayer(1.2 + 2.2 * k, '💥 O impacto da explosão te jogou no chão'); } }
    if (this.vehicles && this.vehicles.blast) this.vehicles.blast(p, 10, 1500);
    this.windGust = Math.max(this.windGust || 0, 3.5); this.gustAt = p.slice();
    for (const b of this.stream.buckets.values()) if (b.glass) for (const gp of b.glass) if (!gp.broken && Math.hypot(gp.x - p[0], gp.y - p[1], gp.z - p[2]) < 30) this.breakGlass(gp);
    this.cam.shake = Math.max(this.cam.shake, Math.max(0.3, 1.4 - Math.hypot(P.pos[0] - p[0], P.pos[2] - p[2]) / 30)); }
  playerDie(cause, finished) {
    if (!['playing', 'paused', 'dead'].includes(this.state)) { const S = this.player.stats; if (S) S.hp = Math.max(S.hp || 0, 25); return; } /* ainda carregando/entrando no mundo: não morre */
    const P = this.player; let carSeat = null; { const VS = this.vehicles; if (VS.driving) { carSeat = { v: VS.driving, key: 'doorR' }; VS.exit(); } else if (VS.riding) { carSeat = { ...VS.riding }; VS.unride(); } if (carSeat) P.setPosition(...VS.seatPosKey(carSeat.v, carSeat.key)); }
    P.stats.hp = 0; if (this.carryBox) this._chestPut(true); /* morreu carregando: o baú cai ali */ if (this._drag) { this._drag = null; P.pushing = false; } P.die(finished); document.getElementById('fade').classList.remove('on'); this.addBloodPool(P.pos[0], P.pos[2], P.yaw); /* morreu: poça de sangue em volta do corpo */ this.state = 'dead'; this.build.cancel(); this.ui.closePanels(true); this.input.exitLock(); this.audio.play('death');
    // itens ficam numa mochila no local da morte
    const deadPack = this.equip.back; const items = this.inv.items.map((e) => (e.rad ? [e.id, e.qty, RADV(e.rad)] : [e.id, e.qty])); for (const k of ['back', 'suit', 'backA', 'backB', ...CLOTH_SLOTS]) if (this.equip[k] && !String(this.equip[k]).startsWith('rags_')) items.push([this.equip[k], 1]); if (this.equip.handPack) items.push([this.equip.handPack.id, 1]); this.equip = this.freshEquip(); this._applyBack(); this.applyLook(); this.quick = Array(8).fill(null);
    { const gy = this.world.height(P.pos[0], P.pos[2]); const rot = P.yaw; if (this.bodies) this.bodies.add({ pos: carSeat ? P.pos.slice() : [P.pos[0], gy, P.pos[2]], yaw: rot, look: { ...(this.look || {}) }, car: carSeat }); /* corpo fica 10 min no lugar (sem tumba); depois sobra a mochila */
      if (items.length) { this.drops.push({ items, x: P.pos[0], y: gy, z: P.pos[2], death: true, pack: deadPack || 'pack_impro', rot: rot + 0.6 }); this.inv.load([]); } }
    if (/aranha|teia/i.test(String(cause)) || P.webbed > 0) this.cocoons.push({ x: P.pos[0], y: P.pos[1], z: P.pos[2], rot: P.yaw, player: true });
    this.deathPos = P.pos.slice(); { const nm = (this.look && this.look.name) || 'Sobrevivente'; const c = String(cause || 'causa desconhecida').replace(/^atacado por /, ''); this.ui.feed && this.ui.feed(`<b>${nm}</b> foi morto por <b>${c}</b>`); }
    this._deathCause = `Causa: ${cause}. ${items.length ? 'Sua mochila ficou no local da morte.' : ''}`; this.rest.deathChoice(!!finished, this._deathCause, !!this._instantDeath);
  }
  // corpo zerado: vida e necessidades cheias, sem sangramento, veneno, frio, molhado ou qualquer efeito
  freshBody() { const P = this.player; P.stats = { hp: 100, hunger: 100, thirst: 100, energy: 100, stamina: 100, temp: 37, wet: 0 }; P.staminaLock = false; P.staminaDelay = 0; P.hurtFlash = 0;
    P.slide = null; P.crouch = false; P.climb = null; P.dust = []; P.vel = [0, 0, 0]; P.grapple = null; if (this.grapple) this.grapple.hook = null; this._coldWarn = false; }
  _inToxic(x, z) { const T = TOXIC; return !!T && Math.hypot(x - T.x, z - T.z) < T.r + 30; }
  respawn(where) { this._safeT = 120;
    const P = this.player; let sp = where === 'rand' ? null : (this.rest.bedAlive() ? this.home : null); if (sp && this._inToxic(sp[0], sp[2])) { sp = null; this.ui.toast('☣ Sua cama está dentro da área tóxica — renascendo fora dela', 'warn'); } if (!sp) { const q = this.world.randomSpawn(); this._clearSpawnArea(q); sp = [q.x, this.world.height(q.x, q.z), q.z]; }
    const atBed = !!sp && where !== 'rand'; P.revive(); P.setPosition(sp[0], atBed ? Math.max(this.world.height(sp[0], sp[2]), sp[1]) + 0.05 : this.world.height(sp[0], sp[2]) + 0.05, sp[2] + (atBed ? 1.8 : 0)); this.unstuckIfNeeded(); this.rest.closeSpawnMap && document.getElementById('spawnBar') && this.rest.closeSpawnMap();
    this.freshBody(); this.cam.pivot = null;
    this.start(); this.ui.toast(atBed ? '🛏 Você renasceu na sua cama, novo em folha' : 'Você renasceu em outro lugar, novo em folha', 'info');
    if (this.deathPos) this.ui.toast('Recupere sua mochila no local da morte (marcada no chão)', 'info');
    this.saveGame(false);
  }
  unstuckIfNeeded() { const p = this.player.pos; if (this.physics.query(p[0], p[2], 1).some((c) => !c.ghost && !c.camOnly && !c.platform && c.y1 > p[1] + 0.5 && this.physics.insideXZ(c, p[0], p[2], 0.35))) this.unstuck(); }

  // ---------- Itens ----------
  // A mão usa o item que está no espaço selecionado da barra rápida (1–6); o item continua no espaço.
  syncHand() { this._handXTick(); const e = this.equip; if (e.hand && !e.debugHand && this.countAll(e.hand) <= 0) e.hand = null; }
  // ---------- mochila carregada na mão: aparece no TAB como mais um espaço; cheia, só vai para o chão, para as costas ou para um carro ----------
  wearPackFrom(id, bag = []) { this.equip.back = id; this._applyBack(); const left = []; for (const q of bag) { const k = this.inv.addIn('pack', q[0], q[1], { rad: q[2] || 0 }); if (k < q[1]) left.push(q[2] ? [q[0], q[1] - k, 1] : [q[0], q[1] - k]); } if (left.length) this.dropNear(left, 'Não coube tudo: o resto ficou no chão'); this.audio.play('cloth'); this.ui.toast(`🎒 ${ITEMS[id].name} nas costas`, 'ok'); }
  isPack(id) { return !!(ITEMS[id] && ITEMS[id].type === 'backpack' && PACKS[id]); }
  handPackItems() { return this.equip.handPack ? this.inv.itemsIn('hand') : []; }
  carryPack(id, bag = []) { if (!this.isPack(id)) return false; if (this.equip.handPack) { this.ui.toast('Você já está carregando uma mochila na mão', 'warn'); return false; }
    this.equip.handPack = { id }; this.equip.hand = id; this._applyBack(); const left = []; for (const q of bag || []) { const k = this.inv.addIn('hand', q[0], q[1], { rad: q[2] || 0 }); if (k < q[1]) left.push([q[0], q[1] - k]); }
    if (left.length) this.dropNear(left, 'Parte do que estava na mochila caiu no chão'); this.audio.play('cloth'); this.ui.toast(`✋ ${ITEMS[id].name} na mão — abra o TAB para guardar coisas nela`, 'info'); return true; }
  carryFromSlot(i) { const e = this.inv.items[i]; if (!e || !this.isPack(e.id)) return; if (this.equip.handPack) return this.ui.toast('Você já está carregando uma mochila na mão', 'warn'); const t = this.inv.takeSlot(i, 1); if (t && !this.carryPack(t.id, [])) this.inv.add(t.id, 1); }
  _takeHandPack(keepHand) { const hp = this.equip.handPack; if (!hp) return null; const bag = this.inv.clearContainer('hand').map((o) => (o.rad ? [o.id, o.qty, RADV(o.rad)] : [o.id, o.qty])); this.equip.handPack = null; if (!keepHand && this.equip.hand === hp.id) this.equip.hand = null; this._applyBack(); return { id: hp.id, bag }; }
  dropHandPack(keepHand) { const r = this._takeHandPack(keepHand); if (!r) return; const P = this.player, f = [Math.sin(P.yaw), Math.cos(P.yaw)]; const x = P.pos[0] + f[0] * 0.7, z = P.pos[2] + f[1] * 0.7; const [gy] = this.physics.ground(x, z, 0.2, P.pos[1] + 0.5, 0.6);
    this.drops.push({ items: [[r.id, 1]], bag: r.bag.length ? r.bag : undefined, x, y: gy, z, rot: P.yaw + 1.2, seed: Math.random() * 100 }); this.audio.play('cloth'); this.ui.toast(`⬇ ${ITEMS[r.id].name} largada no chão${r.bag.length ? ' com as coisas dentro (E pega de volta na mão)' : ''}`, 'info'); }
  handPackToInv() { if (!this.equip.handPack) return; if (this.handPackItems().length) return this.ui.toast('Com coisas dentro, a mochila não entra em outro inventário: esvazie, vista nas costas, largue no chão ou guarde num carro', 'warn'); const r = this._takeHandPack(); if (this.inv.add(r.id, 1) < 1) this.dropNear([[r.id, 1]], 'Sem espaço: a mochila ficou no chão'); this.audio.play('cloth'); }
  handPackToBack() { if (!this.equip.handPack) return; if (this.equip.suit) return this.ui.toast('Tire a roupa de proteção primeiro', 'warn'); if (this.equip.back) return this.ui.toast('Já tem uma mochila nas costas — tire ela antes', 'warn');
    const r = this._takeHandPack(); this.equip.back = r.id; this._applyBack(); const left = []; for (const q of r.bag) { const k = this.inv.addIn('pack', q[0], q[1], { rad: q[2] || 0 }); if (k < q[1]) left.push([q[0], q[1] - k]); } if (left.length) this.dropNear(left, 'O que não coube caiu no chão'); this.audio.play('cloth'); this.ui.toast(`🎒 ${ITEMS[r.id].name} nas costas`, 'ok'); }
  handPackToTrunk(v) { if (!this.equip.handPack || !v) return; const r = this._takeHandPack(); if (!r.bag.length) { if (!(v.trunk || (v.trunk = [])).some((q, k) => { if (!q) { v.trunk[k] = [r.id, 1]; return true; } return false; })) v.trunk.push([r.id, 1]); } else (v.bags || (v.bags = [])).push({ id: r.id, bag: r.bag }); this.audio.play('cloth'); this.ui.toast(`🧳 ${ITEMS[r.id].name} guardada no ${v.type === 'moto' ? 'bagageiro' : 'porta-malas'}`, 'ok'); }
  trunkBagToHand(v, i) { const b = v && v.bags && v.bags[i]; if (!b) return; if (this.equip.handPack) return this.ui.toast('Suas mãos já estão com uma mochila', 'warn'); v.bags.splice(i, 1); this.carryPack(b.id, b.bag); }
  // ---------- animação do TAB: tira a mochila, agacha e abre; ao fechar levanta e põe nas costas ----------
  _invAnimStart() { const P = this.player; if (!this.equip.back || this.equip.suit) return; /* sem mochila nas costas: fica normal */ if (P.dead || P.swimming || P.ladder || P.climb || P.seat || this.vehicles.driving || !P.onGround || P.hang || P.grapple) return;
    if (!P.doAction('packOff', (n) => { if (n === 'packDown' && this._invAnim) { this.packOnGround = !!(this.equip.back && !this.equip.suit); if (this.packOnGround) { this.applyLook(); this.audio.play('cloth', { vol: 0.6 }); } } }, { faceCam: false })) return;
    this._invAnim = 'off'; this.audio.play('cloth', { vol: 0.5 }); }
  _invAnimTick() { const P = this.player, A = this._invAnim; if (!A) return; const open = this.ui.open === 'inv' && !this.ui.craftAt; /* agachar só no inventário aberto com TAB (bancada e baú: em pé) */
    if (P.dead || this.vehicles.driving || P.swimming) { this._invAnim = null; if (P.seat && P.seat.inv) P.seat = null; if (this.packOnGround) { this.packOnGround = false; this.applyLook(); } return; }
    if (open && A === 'off' && !P.anim.busy) { this._invAnim = 'idle'; P.seat = { clip: 'packIdle', inv: true, hidden: false }; }
    if (!open) { this._invAnim = null; if (P.seat && P.seat.inv) P.seat = null; const back = () => { if (this.packOnGround) { this.packOnGround = false; this.applyLook(); this.audio.play('cloth', { vol: 0.6 }); } };
      if (P.anim && P.anim.action && /pack/.test((P.anim.action.clip && P.anim.action.clip.name) || '') && P.anim.stopAction) P.anim.stopAction(0.1);
      if (this.packOnGround && P.clips.packOn) { P.attackCd = 0; if (P.doAction('packOn', (n) => { if (n === 'packUp') back(); }, { faceCam: false, onEnd: back })) return; } back(); } } /* fechou o inventário: pega a mochila do chão e coloca de volta nas costas */
  // ---------- mundos oficiais SEM servidor: sempre online. O primeiro jogador que entra abre o mundo (o navegador dele hospeda, como na LAN);
  // o mundo fica salvo na nuvem (Firebase) e, quando quem hospeda sai, outro jogador assume sozinho e o mundo continua de onde parou. Ninguém tem ADM.
  /* ---------- mundos compartilhados: o mundo fica salvo na nuvem (Firebase) pelo código; quem tiver o código abre e hospeda
     mesmo com o dono offline; quando quem hospeda sai, outro jogador que está nele assume a sala e o mundo continua ---------- */
  rememberShared(code, name) { code = normCode(code); if (!code) return; const L = this.worlds(); if (L.some((q) => q.code && normCode(q.code) === code && !q.remote)) return; /* é um mundo seu: não cria outra entrada */ let w = L.find((q) => q.code && normCode(q.code) === code);
    if (w && !w.remote) { if (!w.shared) { w.shared = true; this._setWorlds(L); } return; }
    if (!w) { w = { id: 'r' + code, name: name || 'Mundo ' + showCode(code), key: 'ilhaperdida_save_w_' + code, code, remote: true, at: Date.now(), day: 1 }; L.unshift(w); } else { if (name) w.name = name; w.at = Date.now(); } this._setWorlds(L); }
  async enterShared(code, name, o = {}) { const N = this.net; code = normCode(code); await this.cloud.config(); const db = new RtcDB(this); name = name || 'Mundo ' + showCode(code);
    if (typeof RTCPeerConnection === 'undefined') throw new Error('Este navegador não deixa jogar online (WebRTC desligado).');
    if (N.active) N.leave(); if (!o.owner) this._sharedOff();
    for (let k = 0; k < 9; k++) { let lob = null; try { lob = await db.get('_lobby/' + code); } catch (e) { lob = null; }
      if (lob && Date.now() - (lob.seen || 0) < 45000 && (lob.players || 0) > 0) { try { N.status(`Entrando em "${lob.name || name}"…`); if (o.owner && this.state === 'playing') { this.saveGame(false); this.state = 'menu'; } await N.joinCode(code, o.pass || ''); this.sharedCode = code; this.sharedName = lob.name || name; this.rememberShared(code, this.sharedName); return 'join'; } catch (e) { if (/cheio|senha/i.test(e.message)) throw e; await db.del('_lobby/' + code); } }
      else if (lob && lob.claim && lob.claim !== this._claim && Date.now() - (lob.seen || 0) < 20000) { N.status(`Abrindo "${name}"…`); await new Promise((r) => setTimeout(r, 3000)); continue; }
      const me = this._claim = 'h' + Math.random().toString(36).slice(2, 10);
      try { await db.put('_lobby/' + code, { code, name, owner: '', pass: !!o.pass, players: 0, max: 41, claim: me, seen: Date.now(), ips: [] }); } catch (e) { throw new Error('Sem conexão com a nuvem do jogo agora.'); }
      await new Promise((r) => setTimeout(r, 1300 + Math.random() * 700)); let l2 = null; try { l2 = await db.get('_lobby/' + code); } catch (e) { l2 = null; }
      if (l2 && l2.claim && l2.claim !== me) { await new Promise((r) => setTimeout(r, 2500)); continue; }
      await this._hostShared(code, name, me, o); return 'host'; }
    throw new Error(`Não deu para abrir "${name}" agora — tente de novo.`); }
  async _hostShared(code, name, claim, o = {}) { const myLook = { ...this.look }; let s = null, cw = null;
    try { cw = await this.cloud.fetchWorld('w_' + code); if (cw && cw.data) s = JSON.parse(cw.data); } catch (e) { s = null; }
    if (!o.owner && !s && !this._loadJSON('ilhaperdida_save_w_' + code)) { try { const db = new RtcDB(this); await db.del('_lobby/' + code); } catch (e) { /* ok */ } throw new Error('Não deu para baixar esse mundo da nuvem agora (ninguém está nele e a cópia salva não chegou). Tente de novo em instantes ou peça para o dono abrir.'); } /* nunca cria um mundo novo no lugar do mundo do amigo */
    this.sharedCode = code; this.sharedName = name; this.sharedHost = code; this.net.worldName = name; this._guest = null; let pass = o.pass || (cw && cw.pass) || '';
    if (o.owner) { /* o dono abrindo o próprio mundo: se os amigos jogaram nele depois (nuvem mais nova), continua da nuvem mantendo o seu personagem */
      const local = this._loadJSON(SAVE_KEY); if (s && local && (s.at || 0) > (local.at || 0) + 30000) { for (const k of PERSONAL) if (local[k] !== undefined) s[k] = local[k]; this.audio.init(); try { this.applySave(s); const away = (Date.now() - (s.at || Date.now())) / 1000; if (away > 120) this.offlineCatchup(away); this.look = myLook; this.applyLook && this.applyLook(); this.cam.pivot = null; this.start(); } catch (e) { console.error(e); } this.ui.toast('🌐 Seus amigos jogaram no seu mundo enquanto você estava fora — continuando de onde eles pararam', 'info'); } }
    else { this.ui.hideMenus && this.ui.hideMenus(); this._prevSaveKey = SAVE_KEY; SAVE_KEY = 'ilhaperdida_save_w_' + code; if (!s) s = this._loadJSON(SAVE_KEY);
      if (!s) { this.newGame(); }
      else { this.audio.init(); try { this.applySave(s); const away = (Date.now() - (s.at || Date.now())) / 1000; if (away > 120) this.offlineCatchup(away); } catch (e) { console.error(e); this.newGame(); s = null; }
        if (s) { this.look = myLook; this.applyLook && this.applyLook(); const mine = this._loadJSON(this._mpKey()), P = this.player; this.skills = new SkillSet(mine && mine.skills ? mine.skills : ['carpintaria']);
          if (mine && mine.inv) { this.inv.load(mine.inv); this.equip = { ...this.freshEquip(), ...mine.equip }; this.quick = mine.quick || Array(8).fill(null); this.stream.flush(mine.pos); P.revive(); P.setPosition(...mine.pos); Object.assign(P.stats, mine.stats || {}); P.stats.hp = Math.max(1, P.stats.hp); }
          else { this.inv.load([]); this.equip = this.freshEquip(); this.quick = Array(8).fill(null); const sp = this.world.randomSpawn(); this.stream.flush([sp.x, 0, sp.z]); P.revive(); P.setPosition(sp.x, this.world.height(sp.x, sp.z), sp.z); this.freshBody(); Object.assign(P.stats, { hp: 100, hunger: 85, thirst: 80, energy: 90 }); this.give('book_carpintaria', 1); }
          this._applyBack(); this.syncHand && this.syncHand(); this.cam.pivot = null; this.start(); } }
      this.look = myLook; this.applyLook && this.applyLook(); this.rememberShared(code, name); }
    this._sharedPass = pass; this._sharedOwner = (cw && cw.ownerPid) || (o.owner ? this.net.pid() : '');
    await this.net.startHostRtc(name, pass, code, { claim, max: 40 }); this.saveGame(false); this._sharedCloud(true);
    if (!o.owner) this.ui.toast(`🌐 Você abriu "${name}" — agora você segura a sala; se sair, ela passa para outro jogador`, 'info'); }
  _sharedCloud(force) { if (!this.sharedHost || !this._sharedSave) return; const now = Date.now(); if (!force && now - (this._ofcT || 0) < 60000) return; this._ofcT = now; const s = { ...this._sharedSave }; for (const k of PERSONAL) if (k !== 'look' && k !== 'equip') delete s[k];
    s.player = { pos: [this.world.spawn.x, this.world.spawn.y, this.world.spawn.z], yaw: 0, stats: { hp: 100, hunger: 85, thirst: 80, energy: 90 } }; s.inv = []; s.equip = this.freshEquip(); s.quick = Array(8).fill(null); s.skills = ['carpintaria'];
    this.cloud._put('worlds/w_' + this.sharedHost, { name: this.sharedName || 'Mundo', day: s.env ? s.env.day : 1, at: now, owner: '', ownerPid: this._sharedOwner || '', pass: this._sharedPass || '', seen: now, data: JSON.stringify(s) }).catch((e) => console.warn('nuvem do mundo:', e)); }
  _sharedOff() { if (this.sharedHost && this._prevSaveKey) { SAVE_KEY = this._prevSaveKey; this._prevSaveKey = null; } this.sharedHost = null; this.sharedCode = null; this._sharedSave = null; }
  // ---------- servidor oficial dedicado: abre o mundo sozinho, sem jogador (o "dono" é invisível, voando alto e imortal) ----------
  async _bootDedicated() { this.dedicated = true; this.official = true; this.officialRoom = OFFICIAL_ROOM; this.look = { ...LOOK_DEFAULT, name: 'Servidor' };
    try { const s = this._loadJSON(SAVE_KEY); if (s) { this.applySave(s); this.start(); } else this.newGame(); } catch (e) { this.newGame(); }
    this.admin.on.immortal = true; const P = this.player; P.fly = true; P.setPosition(0, 600, 0); this.audio.vol.master = 0; this.audio.applyVolumes && this.audio.applyVolumes();
    for (let k = 0; k < 40 && !this.net.active; k++) { await new Promise((r) => setTimeout(r, 1500)); if (this.net.active) break; try { await this.net.startHost('Oficial', ''); } catch (e) { /* servidor ainda subindo: tenta de novo */ } }
    setInterval(() => { if (this.player.pos[1] < 500) { this.player.fly = true; this.player.setPosition(0, 600, 0); } this.saveGame(false); }, 60000); }
  // carro velho desmontado com o maçarico: some do cenário e larga sucata, ferro e às vezes uma peça de veículo
  dismantleCar(car) { if (car.cut) return; car.cut = true; (this.cutCars || (this.cutCars = new Set())).add(`${Math.round(car.x)},${Math.round(car.z)}`); const R = Math.random;
    const out = [['scrap', 2 + Math.floor(R() * 3)], ['iron', 1 + Math.floor(R() * 2)]]; /* sucata mais rara */ if (R() < 0.35) out.push(['copperwire', 1 + Math.floor(R() * 2)]); if (R() < 0.3) out.push(['circuit', 1]);
    const parts = ['tire', 'tire', 'engine', 'gearbox', 'carbat', 'carbat', 'mototire', 'motoengine']; let part = null; if (R() < 0.55) { part = parts[Math.floor(R() * parts.length)]; out.push([part, 1]); }
    this.dropNear(out, null); this.audio.play('rockbreak', { at: [car.x, car.y + 0.5, car.z] }); this.fx && this.fx.burst([car.x, car.y + 0.8, car.z], 24, [3, 2.2, 1.2], 4, 0.3, 0.04);
    this.ui.toast(`🔧 Carro desmontado: sucata e ferro${part ? ` + ${ITEMS[part].name}` : ''} no chão`, 'ok'); this.stream.reloadPropBucket(car); }
  // ---------- configuração do mundo e servidor oficial ----------
  applyWorldCfg(c) { this.wcfg = { ...WCFG_DEFAULT, ...(c || {}) }; this.settings.enemyMul = this.wcfg.diff; LOOT_MUL.v = this.wcfg.loot; }
  // centro da simulação (onde nascem robôs e NPCs): o jogador; no servidor oficial (dedicado) vai alternando entre os jogadores conectados
  simCenter() { const N = this.net; if (this.dedicated && N && N.host && N.peers.size) { const t = Math.floor((this.simTime || 0) / 5); const list = [...N.peers.values()].filter((p) => p.st && !p.st.d); if (list.length) return list[t % list.length].st.p; } return this.player.pos; }
  freshEquip() { this.carryBox = null; if (this.player) this.player.carryBox = null; const fem = this.look && this.look.sex === 'f'; return { hand: null, back: null, suit: null, backA: null, backB: null, hat: null, shirt: 'camiseta', vest: null, gloves: null, pants: 'shorts', shoes: 'tenis', dur: {}, pk: {}, _shoesGiven: true, _tenis: true }; } /* começa só de short e sapato (a mulher com top) */
  // quantidade de um item contando as armas nas costas
  countAll(id) { return this.inv.count(id) + (this.equip.handX && this.equip.handX.id === id ? this.equip.handX.n : 0) + (this.equip.handPack && this.equip.handPack.id === id ? 1 : 0) + (this.equip.backA === id ? 1 : 0) + (this.equip.backB === id ? 1 : 0); }
  // armas grandes (arco, fuzis, escopeta, sniper, machado, picareta, lança) vão direto para os 2 espaços das costas
  // armas grandes vão direto para as costas (se houver lado livre); devolve quantas foram
  _backFirst(id, n) { let k = 0; while (k < n && LARGE.has(id) && this.equip && !this._noBack && (!this.equip.backA || !this.equip.backB)) { const s = !this.equip.backA ? 'backA' : 'backB'; this.equip[s] = id; k++; this._autoQuick(id); this.ui.toast(`🎽 ${ITEMS[id].name} foi direto para as costas (${s === 'backA' ? 'lado direito' : 'lado esquerdo'})`, 'info'); } return k; }
  _toBack(id) { if (this._noBack || !LARGE.has(id) || !this.equip) return; const k = !this.equip.backA ? 'backA' : !this.equip.backB ? 'backB' : null; if (!k) return; if (this.inv.remove(id, 1)) { this.equip[k] = id; this.ui.toast(`🎽 ${ITEMS[id].name} foi para as costas (${k === 'backA' ? 'lado direito' : 'lado esquerdo'})`, 'info'); } }
  // a própria arma no chão, parada, do lado do jogador (não vira saco e não sai rolando)
  dropBeside(id, qty = 1) { const P = this.player, a = P.yaw + Math.PI / 2 + (Math.random() - 0.5) * 0.6; const x = P.pos[0] + Math.sin(a) * 0.85, z = P.pos[2] + Math.cos(a) * 0.85; const [gy] = this.physics.ground(x, z, 0.2, P.pos[1] + 0.5, 0.6); this.drops.push({ items: [[id, qty]], x, y: gy, z, rot: Math.random() * 6.283, seed: Math.random() * 100 }); }
  dropBackGun(k) { const id = this.equip[k]; if (!id) return; this.equip[k] = null; if (this.equip.hand === id && this.countAll(id) <= 0) this.equip.hand = null; this.dropBeside(id, 1); this._applyBack && this._applyBack(); this.applyLook(); this.audio.play('thud', { vol: 0.5 }); this.ui.toast(`⬇ ${ITEMS[id].name} no chão, do seu lado`, 'info'); }
  backToInv(k) { const id = this.equip[k]; if (!id) return; this._noBack = true; const n = this.inv.add(id, 1); this._noBack = false; if (n < 1) { this.equip[k] = null; if (this.equip.hand === id && this.countAll(id) <= 0) this.equip.hand = null; this.dropBeside(id, 1); this.ui.toast('Inventário cheio: a arma ficou no chão do seu lado', 'warn'); this._applyBack && this._applyBack(); this.applyLook(); return; } if (this.equip.hand === id && this.countAll(id) <= 0) this.equip.hand = null; this.equip[k] = null; this.audio.play('cloth'); }
  invToBack(i, k) { const s = this.inv.slots[i]; if (!s || !LARGE.has(s.id)) return this.ui.toast('Só armas grandes vão nas costas (arco, fuzil, escopeta, sniper, machado, picareta, lança)', 'warn'); if (this.equip[k]) { this.backToInv(k); if (this.equip[k]) return; } this.inv.takeSlot(i, 1); this.equip[k] = s.id; this.audio.play('cloth'); }
  armorVal() { let a = 0; for (const k of CLOTH_SLOTS) if (this.equip[k]) a += ITEMS[this.equip[k]].armor || 0; if (this.equip.suit) a += ITEMS.ratsuit.armor || 0; return Math.min(0.75, a); }
  warmVal() { let w = 0; for (const k of CLOTH_SLOTS) if (this.equip[k]) w += ITEMS[this.equip[k]].warm || 0; if (this.equip.suit) w += ITEMS.ratsuit.warm || 0; return w; }
  // desgaste das roupas (luvas por golpe, sapatos por metro andado); quando acaba, a peça se destrói
  // kit de conserto: devolve a durabilidade das roupas/coletes/armaduras vestidas
  // costura: devolve as roupas/colete/mochila vestidos a 'boa' (o que foi destruído já saiu do corpo e não volta)
  sewRepair(how) { const E = this.equip; let n = 0; for (const k of ['shirt', 'pants', 'vest', 'hat', 'gloves', 'shoes']) { const id = E[k]; if (!id || !ITEMS[id]) continue; const max = ITEMS[id].dur || 1000; if ((E.dur[k] ?? max) < max) { E.dur[k] = max; delete E.dur['_w' + k]; n++; } } if (E.back && (E.packDur ?? 1) < 1) { E.packDur = 1; n++; }
    if (!n) return this.ui.toast('🪡 Nada vestido precisa de costura', 'info'); if (how === 'kit') this.inv.remove('kit_costura', 1); else if (!this.inv.pay({ thread: 2 })) return this.ui.toast('🪡 Precisa de 2 linhas para costurar na bancada', 'warn'); this.audio.play('cloth'); this.ui.toast(`🪡 Costurou ${n} peça(s): voltaram ao estado bom`, 'ok'); this.ui.refresh && this.ui.refresh(); }
  useRepairKit() { let n = 0; for (const k of [...CLOTH_SLOTS, 'vest', 'armor', 'suit']) { const id = this.equip[k]; if (!id || !ITEMS[id]) continue; const max = ITEMS[id].dur || 1000; if ((this.equip.dur[k] ?? max) < max) { this.equip.dur[k] = max; n++; } }
    if (!n) return this.ui.toast('🧰 Nada vestido está gasto — não precisa consertar', 'info'); this.inv.remove('repairkit', 1); this.audio.play('craft'); this.ui.toast(`🧰 Consertou ${n} peça(s) que você está vestindo`, 'ok'); }
  // tiro estraga a roupa/mochila vestida conforme o calibre: boa → mediana → danificada → destruída (a Barrett destrói na hora).
  // Peça destruída sai do corpo (mochila cai no chão) e o tiro pode estragar itens guardados nela. Conserto: kit de costura ou bancada têxtil.
  gearState(id, d) { const max = (ITEMS[id] && ITEMS[id].dur) || 1000, f = (d ?? max) / max; return f <= 0 ? 3 : f < 0.34 ? 2 : f < 0.67 ? 1 : 0; }
  static GEAR_STATES = ['boa', 'mediana', 'danificada', 'destruída'];
  shotGear(dmg, opt = {}) { if (this.admin && this.admin.on && this.admin.on.dur) return; /* durabilidade infinita */ const gun = opt.gun || '', W = GUNS[gun]; const big = gun === 'barrett' || dmg >= 120; const tier = big ? 4 : W ? (W.dmg >= 70 ? 3 : W.dmg >= 30 ? 2 : 1) : (dmg >= 45 ? 3 : dmg >= 18 ? 2 : 1); /* 1 pistola · 2 fuzil · 3 sniper · 4 Barrett */
    const E = this.equip; const parts = [['vest', 0.45], ['shirt', 0.35], ['pants', 0.3], ['back', 0.25], ['hat', 0.08]].filter(([k]) => E[k] && E[k] !== 'nvg'); if (!parts.length) return; let r = Math.random() * parts.reduce((a, q) => a + q[1], 0), sl = parts[0][0]; for (const [k, w] of parts) { r -= w; if (r <= 0) { sl = k; break; } }
    const id = E[sl]; if (sl === 'back') { this._packShot(id, tier); return; } const max = ITEMS[id].dur || 1000; const st0 = this.gearState(id, E.dur[sl]);
    const step = tier >= 4 ? 3 : tier === 3 ? (Math.random() < 0.5 ? 2 : 1) : tier === 2 ? (Math.random() < 0.55 ? 1 : 0) : (Math.random() < 0.3 ? 1 : 0); if (!step) { this.wear(sl, max * 0.04); return; }
    const st = Math.min(3, st0 + step), target = [1, 0.6, 0.3, 0][st] * max; E.dur[sl] = Math.min(E.dur[sl] ?? max, target); if (st >= 3) E.dur[sl] = 0;
    this._shotPockets(sl, tier); if (E.dur[sl] <= 0) { this.wear(sl, 1); this.ui.toast(`💥 O tiro destruiu: ${ITEMS[id].name}`, 'warn'); } else if (st > st0) this.ui.toast(`🧵 ${ITEMS[id].name} ficou ${Game.GEAR_STATES[st]}`, 'warn'); this.ui.refresh && this.ui.refresh(); }
  // o tiro pode estragar coisas guardadas na peça atingida
  _shotPockets(key, tier) { const ci = this.inv.conts.findIndex((c) => c.key === key); if (ci < 0 || Math.random() > 0.15 + tier * 0.12) return; const L = this.inv.items.filter((e) => e.c === ci); if (!L.length) return; const e = L[Math.floor(Math.random() * L.length)]; const i = this.inv.items.indexOf(e); const nm = ITEMS[e.id].name; this.inv.takeSlot(i, Math.max(1, Math.ceil(e.qty * (tier >= 3 ? 1 : 0.5)))); this.ui.toast(`💥 O tiro estragou ${nm} guardado(a)`, 'warn'); }
  // mochila nas costas: barra de estado própria; destruída cai no chão com o que tinha dentro
  _packShot(id, tier) { const E = this.equip; const pd = E.packDur ?? 1; const step = tier >= 4 ? 1 : tier === 3 ? 0.4 : tier === 2 ? 0.2 : 0.08; E.packDur = Math.max(0, pd - step); this._shotPockets('pack', tier);
    if (E.packDur <= 0) { const P = this.player; const items = this.inv.clearContainer('pack'); E.back = null; E.packDur = 1; this._applyBack(); this.applyLook(); const drop = items.map((q) => [q.id, q.qty]); void P; this.dropNear(drop); this.ui.toast(`💥 ${ITEMS[id].name} foi destruída pelo tiro e caiu no chão`, 'warn'); }
    else this.ui.toast(`🎒 ${ITEMS[id].name}: ${['boa', 'mediana', 'danificada'][E.packDur > 0.66 ? 0 : E.packDur > 0.33 ? 1 : 2]}`, 'warn'); }
  wear(slot, amt) { const id = this.equip[slot]; if (!id) return; const max = ITEMS[id].dur || 1000; const d = (this.equip.dur[slot] ?? max) - amt; this.equip.dur[slot] = d;
    if (d <= 0) { this.equip[slot] = null; delete this.equip.dur[slot]; if (this.equip.pk) delete this.equip.pk[slot]; this._applyBack(); this.applyLook(); this.audio.play('cloth'); this.ui.toast(`🧵 ${ITEMS[id].name} se desgastou e rasgou`, 'warn'); } else if (d < max * 0.15 && !this.equip.dur['_w' + slot]) { this.equip.dur['_w' + slot] = 1; this.ui.toast(`⚠ ${ITEMS[id].name} quase rasgando`, 'warn'); } }
  // mãos: sem luvas, cortar/minerar/socar pode machucar e sangrar
  _handWear() { if (this.equip.gloves) return this.wear('gloves', 1); } /* sem sangramento “do nada”: trabalhar sem luvas não machuca mais */
  wearCloth(i) { const s = this.inv.slots[i]; if (!s) return; const it = ITEMS[s.id]; const k = it.slot; if (!k) return; if (this.equip.suit) return this.ui.toast('Tire a roupa R.A.T antes de vestir outra roupa', 'warn');
    const prev = this.equip[k], pdur = this.equip.dur[k], E0 = this.equip.pk || (this.equip.pk = {}), ppk = E0[k]; const tk = this.inv.takeSlot(i, 1), m = (tk && tk.m) || {}; this.equip[k] = null; delete E0[k]; this._applyBack(); this.equip[k] = s.id; this.equip.dur[k] = m.cd ?? it.dur; E0[k] = m.pk || rollPockets(s.id); delete this.equip.dur['_w' + k]; if (this.health) this.health.onEquip(k, s.id); this._applyBack(); this.applyLook();
    if (prev) { this._noBack = true; if (this.inv.add(prev, 1, { m: { pk: ppk, cd: pdur } }) < 1) this.dropNear([[prev, 1]]); this._noBack = false; } this.audio.play('cloth'); this.ui.toast(`${it.icon} ${it.name} vestido${E0[k] ? ` (+${E0[k][0] * E0[k][1]} bolsos)` : ''}`, 'ok'); }
  // barra rápida: 6 atalhos que apontam para tipos de item (arraste do inventário para associar)
  // barra rápida (8): 1 e 2 armas grandes (fuzis, escopetas, machados, picaretas, lanças, arco); 3 pistola ou faca; 4–8 o resto
  /* cartões dos bunkers: 1 de cada a cada 4 h da vida real; o leitor fica com o cartão; virando o período, os que sobraram ficam inativos */
  cardCycle() { return Math.floor(Date.now() / (4 * 3600e3)); }
  _cardState() { const c = this.cardCycle(); if (!this.cards || this.cards.cyc !== c) { const had = !!this.cards; this.cards = { cyc: c, issued: {} }; if (had) this._expireCards(); } return this.cards; }
  issueCard() { const S = this._cardState(), n = (this.world.bunk2 || []).length; const free = []; for (let i = 0; i < n; i++) if (!S.issued[i]) free.push(i); if (!free.length) return -1; const i = free[Math.floor(Math.random() * free.length)]; S.issued[i] = true; return i; }
  // todo cartão some depois de usado (inventário, costas ou mão)
  consumeCard(id) { if (this.inv.count(id) > 0) this.inv.remove(id, 1); else if (this.equip.backA === id) this.equip.backA = null; else if (this.equip.backB === id) this.equip.backB = null; else if (this.equip.handPack && this.equip.handPack.id === id) this.equip.handPack = null; if (this.equip.hand === id && this.countAll(id) <= 0) this.equip.hand = null; this.syncHand && this.syncHand(); this.syncQuick && this.syncQuick(); }
  useCard(idx) { this.consumeCard('bkcard' + idx); }
  _expireCards() { const OFF = 'bkcard_off', isC = (id) => typeof id === 'string' && /^bkcard[0-3]$/.test(id); let mine = 0;
    for (const e of this.inv.items) if (isC(e.id)) { e.id = OFF; mine++; } if (mine) this.inv._changed(); if (isC(this.equip.hand)) this.equip.hand = OFF;
    const fixList = (L) => { if (Array.isArray(L)) for (const it of L) { if (Array.isArray(it) && isC(it[0])) it[0] = OFF; else if (it && isC(it.id)) it.id = OFF; } };
    for (const d of this.drops || []) fixList(d.items); for (const p of this.build.pieces || []) fixList(p.items); for (const c of this.creatures.list) if (c.loadout) for (const k of ['misc', 'weapon', 'clothes']) fixList(c.loadout[k]);
    for (const o of this.world.crateSpots || []) if (o.lootItems) fixList(o.lootItems);
    if (mine) this.ui.toast('💳 Seu cartão do bunker ficou inativo — você demorou demais para usar', 'warn'); }
  /* placa do bunker: chegando perto, o texto aparece na tela (dá para ler mesmo no escuro) */
  _bkSignHud() { let el = document.getElementById('bkSign'); const P = this.player, B = P.inCave && P.inCave.cells ? P.inCave : null; let html = '';
    if (B && !P.dead) { let best = null, bd = 2.6; for (const sg of BK.bunkerSigns(B)) { const off = 1.5 - 0.29; const [x, z] = BK.toWorld(B, sg.i * 3 + sg.wall[0] * off, sg.j * 3 + sg.wall[1] * off); const d = Math.hypot(x - P.pos[0], z - P.pos[2]); if (d < bd) { bd = d; best = sg; } }
      if (best) html = '<b style="color:#d8c040">PLACA</b>' + best.rows.map((r) => `<div><i style="display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px;background:#${r.col.toString(16).padStart(6, '0')}"></i><span style="display:inline-block;width:22px;font-size:18px">${r.arrow}</span>${r.name}</div>`).join(''); }
    if (!html) { if (el) el.style.display = 'none'; return; } if (!el) { el = document.createElement('div'); el.id = 'bkSign'; el.style.cssText = 'position:fixed;left:50%;top:22%;transform:translateX(-50%);background:rgba(15,17,20,.82);border:2px solid #d8c040;border-radius:10px;padding:8px 14px;color:#f2f2f2;font:600 15px Barlow,sans-serif;z-index:60;pointer-events:none;min-width:170px'; document.body.appendChild(el); }
    if (el._h !== html) { el._h = html; el.innerHTML = html; } el.style.display = ''; }
  /* coloca a porta/janela feita na bancada de carpinteiro no vão da parede */
  /* porta/janela flutuando na mira: encaixa no vão vazio da parede certa (verde) e clique coloca; Esc/clique direito cancela */
  startInstall(kind, id) { if (this.build.mode) this.build.cancel(); if (this.struct) this.struct.mode = null; this.installMode = { kind, id, piece: null, at: null }; this.ui.closePanels(true); this.ui.toast(kind === 'door' ? '🚪 Mire no vão de uma Parede com porta e clique para colocar (Esc cancela)' : '🪟 Mire no buraco de uma Parede com janela e clique para colocar (Esc cancela)', 'info'); }
  _installEnd() { this.installMode = null; if (this.struct && this.struct._hint) this.struct._hint(null); }
  _installUpdate(act) { const M = this.installMode, S = this.struct; if (!M) return; if (this.inv.count(M.id) < 1) return this._installEnd(); const ray = S._ray(), t = Math.min(S._hitT(ray), 6), o = ray.o, d = ray.d; const at = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]; M.at = at;
    const type = M.kind === 'door' ? 's_doorway' : 's_window', hy = M.kind === 'door' ? 1.1 : 1.55; let best = null, bd = 2.2; for (const p of this.build.pieces) { if (p.type !== type || !p.data || !p.data.empty) continue; const dd = Math.hypot(p.x - at[0], p.y + hy - at[1], p.z - at[2]); if (dd < bd) { bd = dd; best = p; } }
    const P = this.player.pos; if (best && Math.hypot(best.x - P[0], best.z - P[2]) > 5) best = null; M.piece = best; const nm = ITEMS[M.id].name;
    S._hint(`<div>${ITEMS[M.id].icon} <b>${nm}</b></div><div class="st ${best ? 'ok' : 'no'}">${best ? 'Encaixado no vão — clique para colocar' : M.kind === 'door' ? 'Mire no vão de uma Parede com porta (sem porta)' : 'Mire no buraco de uma Parede com janela (sem janela)'}</div><div class="muted">Clique: colocar · Esc/clique direito: cancelar</div>`);
    if (act.use && best) { this.installInHole(best, M.id); if (this.inv.count(M.id) < 1) this._installEnd(); } }
  _installRender(items) { const M = this.installMode, S = this.struct; if (!M || !M.at || !S.leafM) return; const door = M.kind === 'door';
    if (M.piece) { const m = S.modelOf(M.piece); if (door) items.push({ mesh: S.leafM, model: m, alpha: 0.55, tint: [0.45, 1.6, 0.6, 1], shadow: false, sphere: [M.piece.x, M.piece.y + 1, M.piece.z, 2] }); else for (const sd of [-1, 1]) items.push({ mesh: S.winM, model: mat4.mul(mat4.create(), m, mat4.compose([sd * 0.3, 0, 0], 0)), alpha: 0.55, tint: [0.45, 1.6, 0.6, 1], shadow: false, sphere: [M.piece.x, M.piece.y + 1.5, M.piece.z, 2] }); return; }
    const a = M.at, m = mat4.compose([a[0], a[1] - (door ? 1.1 : 1.55), a[2]], this.cam.yaw); if (door) items.push({ mesh: S.leafM, model: mat4.mul(mat4.create(), m, mat4.compose([-0.6, 0, 0], 0)), alpha: 0.5, tint: [1.7, 0.45, 0.4, 1], shadow: false, sphere: [a[0], a[1], a[2], 2] }); else for (const sd of [-1, 1]) items.push({ mesh: S.winM, model: mat4.mul(mat4.create(), m, mat4.compose([sd * 0.3, 0, 0], 0)), alpha: 0.5, tint: [1.7, 0.45, 0.4, 1], shadow: false, sphere: [a[0], a[1], a[2], 2] }); }
  installNearest(kind, id) { const P = this.player.pos, t = kind === 'door' ? 's_doorway' : 's_window'; let best = null, bd = 4.5; for (const p of this.build.pieces) if (p.type === t && p.data && p.data.empty) { const d = Math.hypot(p.x - P[0], p.z - P[2]); if (d < bd && Math.abs(p.y - P[1]) < 3) { bd = d; best = p; } }
    if (!best) return this.ui.toast(kind === 'door' ? '🚪 Chegue perto do vão de uma Parede com porta (sem porta) para colocar' : '🪟 Chegue perto do buraco de uma Parede com janela (sem janela) para colocar', 'warn'); this.installInHole(best, id); }
  installInHole(p, want) { const d = p.data, door = p.type === 's_doorway'; const id = want && this.inv.count(want) > 0 ? want : door ? 'kit_s_door' : this.inv.count('kit_s_window2') > 0 ? 'kit_s_window2' : 'kit_s_window';
    if (this.inv.count(id) < 1) return this.ui.toast(door ? '🚪 Vão sem porta — faça uma <b>Porta de madeira</b> na bancada de carpinteiro e coloque aqui (E)' : '🪟 Buraco sem janela — faça uma <b>Janela de madeira</b> na bancada de carpinteiro e coloque aqui (E)', 'info');
    if (this.struct && this.struct.ownerOk && !this.struct.ownerOk(p)) return; /* só o dono (ou quem tem acesso) */
    this.inv.remove(id, 1); d.empty = false; if (!door) d.win = id === 'kit_s_window2' ? 2 : 1; p.open = false; for (const c of p.colliders || []) if (c.leaf) c.ghost = false; this.player.doAction && this.player.doAction('pickup', null);
    this.audio.play('craft'); this.ui.toast(door ? '🚪 Porta colocada' : '🪟 Janela colocada', 'ok'); if (this.net && this.net.active && this.net.sendPiece) this.net.sendPiece(p); }
  _beltCi() { return this.inv.conts.findIndex((c) => c.belt); }
  /* põe o item num espaço da barra: 1–2 = costas (sai do inventário), 3–8 = a pilha sai da grade e fica no espaço */
  bindQuick(id, k, idx) { if (!ITEMS[id]) return false; const q = this.quick, c = quickClass(id), inv = this.inv; if (k !== undefined && slotClass(k) !== c) { this.ui.toast(c === 'big' ? 'Armas grandes vão nos espaços 1 e 2' : c === 'side' ? 'Pistola ou faca vai no espaço 3' : 'Esse item vai nos espaços 4 a 8', 'warn'); return false; }
    this.syncQuick(); if (k === undefined) { if (q.includes(id)) return true; k = q.findIndex((x, i) => !x && slotClass(i) === c); if (k < 0) return false; }
    if (k < 2) { const side = k === 0 ? 'backA' : 'backB', other = k === 0 ? 'backB' : 'backA'; if (this.equip[side] === id && idx === undefined) return true;
      if (idx === undefined && this.equip[other] === id) { this.equip[other] = this.equip[side]; this.equip[side] = id; this.syncQuick(); return true; }
      const i = idx !== undefined ? idx : inv.items.findIndex((e) => e.id === id); if (i < 0 || !inv.items[i] || inv.items[i].id !== id) return false; this.invToBack(i, side); this.syncQuick(); return this.equip[side] === id; }
    const B = this._beltCi(); if (B < 0) return false; const x = k - 2;
    let i = idx !== undefined ? idx : inv.items.findIndex((e) => e.id === id && e.c !== B); if (i < 0) i = inv.items.findIndex((e) => e.id === id && e.c === B); const e = inv.items[i]; if (!e || e.id !== id) return false; if (e.c === B && e.x === x) return true;
    const oc = inv.items.find((o) => o !== e && o.c === B && o.x === x);
    if (oc && !(oc.id === e.id && !!oc.rad === !!e.rad)) { if (e.c === B) oc.x = e.x; else { const sp = inv._spot(oc.id, inv._occ(oc)); if (!sp) { this.ui.toast('Sem espaço no inventário para tirar o item que estava nesse espaço', 'warn'); return false; } Object.assign(oc, sp); } }
    const ok = inv.moveTo(inv.items.indexOf(e), B, x, 0, 0); this.syncQuick(); return ok; }
  /* tira do espaço da barra e devolve ao inventário */
  unquick(k) { if (k < 2) { this.backToInv(k === 0 ? 'backA' : 'backB'); this.syncQuick(); return; } const B = this._beltCi(), inv = this.inv, e = inv.items.find((o) => o.c === B && o.x === k - 2); if (!e) { this.quick[k] = null; return; }
    const sp = inv._spot(e.id, inv._occ(e)); if (!sp) { const id = e.id, q = e.qty || 1; inv.items.splice(inv.items.indexOf(e), 1); this.quick[k] = null; inv._changed(); this.syncQuick(); this.dropNear([[id, q]], 'Inventário cheio: caiu nos seus pés'); return; } Object.assign(e, sp); this.quick[k] = null; inv._changed(); this.syncQuick(); }
  /* a barra mostra o que está de verdade nos espaços: 1–2 as costas, 3–8 a barra; ligação antiga vira item no espaço */
  syncQuick() { const q = this.quick, inv = this.inv, B = this._beltCi(); if (!q || !this.equip) return;
    for (const k of [0, 1]) { const sd = k ? 'backB' : 'backA'; if (q[k] && q[k] !== this.equip[sd] && !this.equip[sd] && LARGE.has(q[k]) && this.equip[k ? 'backA' : 'backB'] !== q[k]) { const i = inv.items.findIndex((e) => e.id === q[k] && e.c !== B); if (i >= 0) { inv.takeSlot(i, 1); this.equip[sd] = q[k]; } } q[k] = this.equip[sd] || null; }
    if (B < 0) return; for (let k = 2; k < 8; k++) { const e = inv.items.find((o) => o.c === B && o.x === k - 2); if (e) { q[k] = e.id; continue; }
      if (q[k] && ITEMS[q[k]] && quickClass(q[k]) === slotClass(k)) { const i = inv.items.findIndex((o) => o.id === q[k] && o.c !== B && inv.conts[o.c].key !== 'hand'); if (i >= 0 && inv.moveTo(i, B, k - 2, 0, 0)) continue; } q[k] = null; } }
  /* arrastar para a Mão: pega na mão (mochila vai carregada, ferramenta/arma é usada, o resto fica segurado) */
  takeToHand(i) { const e = this.inv.items[i]; if (!e) return; if (this.isPack(e.id)) return this.carryFromSlot(i); if (ITEMS[e.id].type === 'tool') { this.equipFromSlot(i); if (this.equip.hand !== e.id) { this.equip.hand = e.id; this.equip.debugHand = false; } return; }
    this.equip.hand = e.id; this.equip.debugHand = false; this.audio.play('pickup'); this.ui.toast(`${ITEMS[e.id].icon} ${ITEMS[e.id].name} na mão`, 'ok'); }
  _autoQuick(id) { if (id === 'harpoon') { if (this.quick[2] !== 'harpoon') this.bindQuick('harpoon', 2); return; } const t = ITEMS[id].type; if (!['tool', 'food', 'drink', 'medical'].includes(t) || this.quick.includes(id)) return; const c = quickClass(id); if (!this.quick.some((x, i) => !x && slotClass(i) === c)) return; if (c === 'misc' && t !== 'tool' && this.quick.slice(3).filter(Boolean).length >= 3) return; this.bindQuick(id); }
  // rodinha do mouse: passa para a próxima ferramenta/arma da barra (pula comida e remédio para não consumir sem querer); passa também pela mão vazia
  _wheelSlot(dir) { this.syncQuick(); const q = this.quick || [], n = q.length || 8; const ok = (k) => { const id = q[k]; return id && ITEMS[id] && ITEMS[id].type === 'tool' && this.countAll(id) > 0; };
    const now = performance.now(); if (now - (this._wheelT || 0) < 70) return; this._wheelT = now; /* rodinha: passa por TODOS os espaços, um de cada vez (vazio = mão livre) */
    let cur = this._wheelSel !== undefined && this._wheelSel >= 0 && (q[this._wheelSel] === this.equip.hand || (!ok(this._wheelSel) && !this.equip.hand)) ? this._wheelSel : this.equip.hand ? q.indexOf(this.equip.hand) : -1; cur += dir; if (cur >= n) cur = 0; else if (cur < 0) cur = n - 1;
    if (!ok(cur)) { if (this.equip.hand) { this.equip.hand = null; this.audio.play('pickup'); } this._wheelSel = cur; return; }
    if (cur === -1) { if (this.equip.hand) { this.equip.hand = null; this.audio.play('pickup'); } } else if (this.equip.hand !== q[cur]) { this.equip.hand = q[cur]; this.equip.debugHand = false; this.audio.play('pickup'); }
    this._wheelSel = cur; }
  hotbar(k) {
    this.syncQuick(); const id = this.quick[k];
    if (!id || this.countAll(id) <= 0) { if (this.equip.hand) { this.equip.hand = null; this.audio.play('pickup'); } return; }
    if (this.inv.count(id) <= 0) { if (this.equip.hand === id) { this.equip.hand = null; this.audio.play('pickup'); return; } this.equip.hand = id; this.equip.debugHand = false; this.audio.play('pickup'); this.ui.toast(`${ITEMS[id].icon} ${ITEMS[id].name} na mão (das costas)`, 'ok'); return; }
    const B = this._beltCi(); let i = k >= 2 ? this.inv.slots.findIndex((e) => e.c === B && e.x === k - 2) : -1; if (i < 0) i = this.inv.slots.findIndex((e) => e.id === id); const it = ITEMS[id];
    if (it.type === 'tool') { this.equip.debugHand = false; this.equip.hand = this.equip.hand === id ? null : id; this.audio.play('pickup'); if (this.equip.hand) this.ui.toast(`${it.icon} ${it.name} na mão`, 'ok'); }
    else this.useSlot(i);
  }
  useSlot(i) { const s = this.inv.slots[i]; if (!s) return; const it = ITEMS[s.id];
    if (s.id === 'charcoal_pills') return this.chargeSuit(i);
    if (it.type === 'tool') { this.equip.debugHand = false; this.equip.hand = this.equip.hand === s.id ? null : s.id; this.audio.play('pickup'); }
    else if (['armor', 'backpack', 'suit'].includes(it.type)) this.equipFromSlot(i);
    else if (it.type === 'attachment') this.attachItem(i);
    else if (['food', 'drink', 'medical'].includes(it.type)) this.consume(i);
    else if (it.install) { if (this.installMode && this.installMode.id === s.id) this._installEnd(); else this.startInstall(it.install, s.id); } /* porta/janela: fica flutuando e encaixa no vão certo */
    else if (it.place && PIECES[it.place]) { if (this.build.mode === it.place) { this.build.cancel(); return; } this.ui.closePanels(true); this.build.start(it.place); if (this.build.mode) this.ui.toast(`${it.icon} ${PIECES[it.place].name}: mire e clique para colocar (aperte ${this.quick.indexOf(s.id) + 1 || ''} de novo para cancelar)`, 'info'); } /* armário, baú, cama… direto da barra */ }
  // acessórios por arma: { scope, mag, sil }. Pente ausente da chave = o pente original da arma (vem encaixado); null = retirado
  att(gun) { return (this.attach[gun] = this.attach[gun] || {}); }
  // arma sem pente encaixado: modelo sem o carregador
  _gunMeshFor(id) { if (!GUNS[id] || this.hasMag(id) || !['rifle', 'sniper'].includes(GUNS[id].model)) return this.tools[id]; this._noMagM = this._noMagM || {}; return this._noMagM[id] || (this._noMagM[id] = this.renderer.createMesh(gunMesh(id, { noMag: true }))); }
  attOf(gun, slot) { const a = this.attach[gun] || {}; if (slot === 'scope' && GUNS[gun] && GUNS[gun].fixedScope) return GUNS[gun].fixedScope; /* luneta própria (Barrett) */ if (slot === 'mag') { if (!attSlots(gun).includes('mag')) return null; return a.mag === undefined ? magFor(gun) : a.mag; } return a[slot] || null; }
  hasMag(gun) { return !attSlots(gun).includes('mag') || !!this.attOf(gun, 'mag'); }
  // encaixa o acessório do espaço i do inventário na arma (padrão: a da mão)
  attachItem(i, gun = this.equip.hand) {
    const s = this.inv.slots[i]; if (!s || ITEMS[s.id].type !== 'attachment') return false; const G = gun && GUNS[gun];
    if (!G) { this.ui.toast('Empunhe a arma (ou use Verificar com o botão direito nela) para encaixar', 'warn'); return false; }
    const slot = fits(gun, s.id); if (!slot) { this.ui.toast(`${ITEMS[gun].name} não aceita ${ITEMS[s.id].name}`, 'warn'); return false; }
    const prev = this.attOf(gun, slot); if (slot === 'mag' && prev) this._unloadMag(gun);
    this.inv.takeSlot(i, 1); this.att(gun)[slot] = s.id; if (prev && this.inv.add(prev, 1) < 1) this.dropNear([[prev, 1]]); this.audio.play('magIn');
    this.ui.toast(`${ITEMS[s.id].name} encaixado no ${ITEMS[gun].name}${slot === 'scope' ? '. Segure o botão direito para mirar; roda ajusta o zoom.' : slot === 'mag' ? ' (vazio: recarregue com R)' : ''}`, 'ok'); return true;
  }
  attachScope(i) { return this.attachItem(i); }
  // tira o acessório: volta para o inventário (o pente devolve as balas que estavam nele)
  detachAtt(gun, slot) { const id = this.attOf(gun, slot); if (!id) return false; const full = this.inv.room(id) <= 0;
    if (slot === 'mag') this._unloadMag(gun); if (full || this.inv.add(id, 1) < 1) this.dropNear([[id, 1]], 'Inventário cheio: caiu nos seus pés'); this.att(gun)[slot] = null; if (slot !== 'mag') delete this.att(gun)[slot]; this.audio.play(slot === 'mag' ? 'magOut' : 'pickup'); this.ui.toast(`${ITEMS[id].name} retirado`, 'ok'); return true; }
  detachScope(gun) { return this.detachAtt(gun, 'scope'); }
  _unloadMag(gun) { const n = this.guns.mags[gun] || 0; if (n > 0) { const G = GUNS[gun]; const k = this.inv.add(G.ammo, n); if (k < n) this.dropNear([[G.ammo, n - k]]); } this.guns.mags[gun] = 0; if (this.guns.reloading && this.guns.reloading.id === gun) this.guns.reloading = null; }
  // deixa itens no chão ao lado do jogador (um saco de itens)
  dropNear(list, label) { if (!list.length) return; const P = this.player, a = P.yaw + Math.PI / 2; const x = P.pos[0] + Math.sin(a) * 0.9, z = P.pos[2] + Math.cos(a) * 0.9; const [gy] = this.physics.ground(x, z, 0.2, P.pos[1] + 0.5, 0.6);
    this.drops.push({ items: list.map((o) => (Array.isArray(o) ? o : o.rad ? [o.id, o.qty, RADV(o.rad)] : [o.id, o.qty])), x, y: gy, z, bag: true }); if (label) this.ui.toast(label, 'warn'); }
  equipFromSlot(i) {
    const s = this.inv.slots[i]; if (!s) return; const it = ITEMS[s.id];
    if (it.slot) return this.wearCloth(i);
    if (it.type === 'backpack') { if (this.equip.suit) return this.ui.toast('A roupa R.A.T já tem mochila própria', 'warn'); const prev = this.equip.back; this.inv.takeSlot(i, 1); this.equip.back = s.id; this._applyBack(); if (prev && this.inv.add(prev, 1) < 1) this.dropNear([[prev, 1]]); this.audio.play('cloth'); this.ui.toast(`${it.name}: ${ITEMS[s.id].slots} espaços`, 'ok'); return; }
    if (it.type === 'suit') return this.wearSuit(i);
    if (it.type === 'tool') { this.equip.debugHand = false; this.equip.hand = s.id; this.audio.play('pickup'); this.ui.toast(`${it.icon} ${it.name} na mão`, 'ok'); }
  }
  // roupa R.A.T: as outras roupas e a mochila (com o que tinha dentro) caem no chão perto do jogador
  wearSuit(i) {
    const s = this.inv.slots[i]; if (!s || this.equip.suit) return; this.inv.takeSlot(i, 1); const fall = [];
    for (const k of CLOTH_SLOTS) if (this.equip[k]) { for (const o of this.inv.clearContainer(k)) fall.push(o.rad ? [o.id, o.qty, RADV(o.rad)] : [o.id, o.qty]); fall.push([this.equip[k], 1]); this.equip[k] = null; }
    if (this.equip.back) { for (const o of this.inv.clearContainer('pack')) fall.push(o.rad ? [o.id, o.qty, RADV(o.rad)] : [o.id, o.qty]); fall.push([this.equip.back, 1]); this.equip.back = null; }
    this.equip.suit = 'ratsuit'; this._applyBack(); this.applyLook(); this.audio.play('cloth');
    if (fall.length) this.dropNear(fall); this.ui.toast(`☣️ Roupa R.A.T vestida${fall.length ? ' — a roupa e a mochila ficaram no chão ao seu lado' : ''}. Protegido da névoa tóxica e da radiação.`, 'ok');
  }
  chargeSuit(i) { const s = this.inv.slots[i]; if (!this.equip.suit) return this.ui.toast('Vista a roupa R.A.T para carregar o oxigênio', 'warn'); if (!s || s.id !== 'charcoal_pills') return; if ((this.equip.suitO2 || 0) >= 99.5) return this.ui.toast('O oxigênio da R.A.T já está cheio', 'info');
    this.inv.takeSlot(i, 1); this.equip.suitO2 = Math.min(100, (this.equip.suitO2 || 0) + 50); this.audio.play('cloth'); this.ui.toast(`🫁 Oxigênio da R.A.T: ${Math.round(this.equip.suitO2)}% (2 cartelas enchem)`, 'ok'); this.ui.refresh && this.ui.refresh(); }
  removeSuit() { if (!this.equip.suit) return; this.equip.suit = null; this._applyBack(); this.applyLook(); if (this.inv.add('ratsuit', 1) < 1) this.dropNear([['ratsuit', 1]]); this.audio.play('cloth'); this.ui.toast('Roupa R.A.T removida', 'info'); }
  // grade do inventário: bolsos + mochila (ou a mochila da R.A.T); o que não couber cai no chão
  _applyBack() {
    const list = [{ key: 'pockets', name: 'Inventário', w: POCKETS[0] * (this._bigPockets ? 2 : 1), h: POCKETS[1] * (this._bigPockets ? 2 : 1) }];
    for (const k of CLOTH_SLOTS) { const id = this.equip[k]; let pk = id && ITEMS[id].pockets; if (pk && this.equip.pk) { if (!this.equip.pk[k]) this.equip.pk[k] = rollPockets(id); pk = this.equip.pk[k] || pk; } if (pk) list.push({ key: k, name: `${ITEMS[id].name}`, w: pk[0], h: pk[1] }); }
    const pk = this.equip.suit || this.equip.back; if (pk && PACKS[pk]) list.push({ key: 'pack', name: ITEMS[pk].name, w: PACKS[pk][0], h: PACKS[pk][1] });
    list.push({ key: 'belt', name: 'Barra rápida', w: 6, h: 1, belt: true }); /* espaços 3–8: o item sai da grade e fica na barra */
    { const hp = this.equip.handPack; if (hp && PACKS[hp.id]) list.push({ key: 'hand', name: `✋ ${ITEMS[hp.id].name} (na mão)`, w: PACKS[hp.id][0], h: PACKS[hp.id][1] }); } // mochila carregada na mão
    if (this.playerAssets && this.playerAssets.skel) this.applyLook();
    const same = this.inv.conts.length === list.length && this.inv.conts.every((c, k) => c.key === list[k].key && c.w === list[k].w && c.h === list[k].h); if (same) return;
    const over = this.inv.setContainers(list); this.syncHand();
    if (over.length) this.dropNear(over, 'Itens que não couberam foram deixados no chão');
  }
  unequip(slot) {
    if (slot === 'hand') { this.equip.hand = null; this.equip.debugHand = false; this.audio.play('pickup'); return; }
    if (slot === 'suit') return this.removeSuit();
    if (slot === 'backA' || slot === 'backB') return this.backToInv(slot);
    const id = this.equip[slot]; if (!id) return;
    if (CLOTH_SLOTS.includes(slot)) { if (this.health) this.health.onUnequip(slot, id); const m = { pk: (this.equip.pk || {})[slot], cd: this.equip.dur[slot] }; this.equip[slot] = null; delete this.equip.dur[slot]; if (this.equip.pk) delete this.equip.pk[slot]; this._applyBack(); this.applyLook(); this._noBack = true; if (this.inv.add(id, 1, { m }) < 1) this.dropNear([[id, 1]], 'Sem espaço: a roupa ficou no chão'); this._noBack = false; this.audio.play('cloth'); return; }
    if (slot === 'back') { this.equip.back = null; this._applyBack(); if (this.inv.add(id, 1) < 1) this.dropNear([[id, 1]], 'Sem espaço: a mochila ficou no chão'); this.audio.play('cloth'); return; }
    if (this.inv.add(id, 1) < 1) { this.ui.toast('Inventário cheio', 'warn'); return; } this.equip[slot] = null; this.audio.play('cloth');
  }
  // usado pelos testes: põe a ferramenta na mão (mesmo sem espaço no inventário)
  debugEquip(id) { if (!id) { this.equip.hand = null; this.equip.debugHand = false; return; } if (this.inv.count(id) <= 0) this.inv.add(id, 1); this.equip.hand = id; this.equip.debugHand = this.inv.count(id) <= 0; }
  // comer, beber e tomar remédio com animação e som (frasco: desrosqueia, despeja, engole, rosqueia; cartela: destaca e engole)
  consume(i) {
    const s = this.inv.slots[i]; if (!s) return; const it = ITEMS[s.id]; const P = this.player, st = P.stats;
    if (it.cure && it.cure.includes('bleed') && (st.bleed || 0) > 0 && this.bodycare) { this.ui.closePanels(true); this.bodycare.openBody(); this.ui.toast('🩹 Arraste a bandagem até a parte do corpo que está sangrando', 'info'); return; } /* sangramento só para pondo a bandagem no corte */
    const overfull = it.type === 'food' && st.hunger >= 99; let after = null; // comer de barriga cheia: vomita e desmaia
    if (it.type === 'drink' && st.thirst > 97 && !(it.cure || []).some((k) => (st[k] || 0) > 0.5)) return this.ui.toast('Você não está com sede', 'info');
    const cures = (it.cure || []).some((k) => (st[k] || 0) > 0.5); if (it.type === 'medical' && !cures && !(it.cure && it.cure.includes('rad')) /* remédio de radiação sem radiação: deixa doente */ && !(it.heal && st.hp < 100) && !(it.energy && st.energy < 95)) return this.ui.toast(it.pill || it.bottle ? 'Você não precisa desse remédio agora' : 'Vida já está cheia', 'info');
    if (P.anim.action && P.anim.action.clip === P.clips.cough) P.anim.action = null; // tossir não impede de tomar o remédio
    if (P.anim.busy || this._consuming) return;
    const id = s.id, rad = !!s.rad; this.inv.takeSlot(i, 1);
    const clip = it.type === 'drink' ? 'drink' : it.type === 'food' ? 'eat' : it.bottle ? 'pillBottle' : it.pill ? 'blister' : 'use';
    P.prop = clip === 'drink' ? 'bottle' : clip === 'eat' ? (id === 'canned' ? 'can' : 'food') : clip === 'pillBottle' ? 'pillbottle' : clip === 'blister' ? 'blister:' + id : null; this._consuming = true;
    const ok = P.doAction(clip, (n) => {
      if (n === 'bite') this.audio.play('bite'); else if (n === 'gulp') this.audio.play('gulp'); else if (n === 'unscrew' || n === 'screw') this.audio.play('unscrew'); else if (n === 'shake') this.audio.play('pillShake'); else if (n === 'pop') this.audio.play('blister'); else if (n === 'swallow') this.audio.play('swallow');
      if (n !== 'apply') return;
      if (it.type === 'food') {
        if (it.human && !st.kuru) { st.kuru = 1; st.kuruT = 0; st.kuruSym = 0; st.kuruN = 0; st.kuruDay0 = this._clock(); } // kuru: conta em dias do jogo a partir da primeira carne humana
        else if (this.kuruDays() >= 5 && !it.human) { after = () => this.vomit('🤢 O kuru não deixa outra comida parar no estômago — você vomitou (−10% de fome e sede).', null, 10); return; }
        if (overfull) after = () => this.vomit('🤢 Você comeu demais e vomitou…', () => this.faintPlayer(10, '💫 Você desmaiou de tanto comer'));
        if (it.burnt && !it.human && !st.burntSick) st.burntSick = this._clock() + 10 / 1440;
      }
      if ((it.type === 'food' || it.type === 'drink') && (st.blood || 0) > 10 && Math.random() < 0.7 && !(st.gut > 0)) { st.gut = 1; after = after || (() => this.ui.toast('🤮 Você comeu com a mão suja de sangue — infecção no estômago! Lave-se na água. Cura: chá de ervas, comprimido verde ou antibiótico.', 'warn')); }
      if (it.food) st.hunger = Math.min(100, st.hunger + it.food); if (it.water) st.thirst = Math.min(100, st.thirst + it.water); if (it.heal) st.hp = Math.min(100, st.hp + it.heal); if (it.energy) st.energy = Math.min(100, st.energy + it.energy);
      if (it.cure && it.cure.includes('rad') && (st.rad || 0) <= 0.5) { st.rad = 30; st.radSick = 1; this.ui.toast('☢️ Você tomou remédio de radiação sem estar contaminado — ficou doente por radiação!', 'warn'); }
      else if (it.cure) for (const k of it.cure) if ((st[k] || 0) > 0) { if (k === 'rad') { const before = st.rad; st.rad = before <= 15 ? before : Math.max(15, before - 60); this.ui.toast(st.rad > 15 ? `☢️ Radiação reduzida para ${Math.round(st.rad)}% — tome mais um` : `☢️ O remédio baixou a radiação até ${Math.round(st.rad)}% — o resto só sai tomando banho com sabonete`, st.rad > 15 ? 'warn' : 'ok'); continue; } else st[k] = 0; if (k === 'fever') st.infect = 0; if (k === 'hypo') st.temp = Math.max(st.temp ?? 37, 36.6);
        this.ui.toast({ pain: '😮‍💨 A dor passou', bleed: '🩸 Sangramento estancado', poison: '🤢 Intoxicação curada', dirtinf: '🦠 Infecção por sujeira curada', tox: '🤢 Toxinas eliminadas', fever: '🌡️ Febre curada', fatigue: '⚡ Fadiga curada', hypo: '❄️ Hipotermia curada', breath: '🫁 Respiração normal', rad: '☢️ Radiação eliminada', flu: '🤧 Gripe curada', pneu: '🫁 Pneumonia curada', gut: '🤮 Infecção do estômago curada' }[k] || 'Curado', 'ok'); }
      if (it.cure && it.cure.includes('hypo')) { st.breath = 0; st.temp = Math.max(st.temp ?? 37, 36.6); }
      if (rad) { this.addStatus('rad', 15); this.ui.toast('☢️ Você consumiu algo contaminado!', 'warn'); }
      if (it.risk && Math.random() < it.risk) { this.addStatus('poison', 25); st.thirst = Math.max(0, st.thirst - 10); this.ui.toast(it.riskMsg || '🤢 Intoxicação! Asse a carne na fogueira.', 'warn'); }
    }, { onEnd: () => { this._consuming = false; if (after) { const f = after; after = null; setTimeout(() => f(), 0); } } });
    if (!ok) { this._consuming = false; P.prop = null; this.inv.add(id, 1, { rad }); return; }
    this.ui.toast(`${it.icon} ${it.type === 'drink' ? 'Bebendo' : it.type === 'food' ? 'Comendo' : 'Tomando'} ${it.name}…`, 'info');
  }
  dropFromSlot(i, qty) {
    const t = this.inv.takeSlot(i, qty); if (!t) return; const P = this.player; const f = [Math.sin(P.yaw), Math.cos(P.yaw)];
    this.dropItem(t.id, t.qty, [P.pos[0] + f[0] * 0.8, P.pos[1], P.pos[2] + f[1] * 0.8]); this.ui.toast(`Descartou ${t.qty}× ${ITEMS[t.id].name}`, 'info');
  }
  dropItem(id, qty, p) {
    const near = this.drops.find((d) => Math.hypot(d.x - p[0], d.z - p[2]) < 1.2 && !d.death && !d.box && d.items.length === 1 && d.items[0][0] === id); // só empilha com o mesmo item (cada item aparece como ele mesmo no chão)
    if (!near) { const a = Math.random() * 6.283, r0 = this.drops.some((d) => Math.hypot(d.x - p[0], d.z - p[2]) < 0.6) ? 0.55 : 0; p = [p[0] + Math.cos(a) * r0, p[1], p[2] + Math.sin(a) * r0]; }
    const [gy] = this.physics.ground(p[0], p[2], 0.2, p[1] + 0.5, 0.6);
    if (near) { const e = near.items.find((it) => it[0] === id); if (e) e[1] += qty; else near.items.push([id, qty]); }
    else { const P = this.player, dx = p[0] - P.pos[0], dz = p[2] - P.pos[2], dd = Math.hypot(dx, dz); const d = { items: [[id, qty]], x: p[0], y: gy, z: p[2], rot: Math.random() * 6.283, seed: Math.random() * 100 };
      if (dd < 2.5 && !P.dead) { d.x = P.pos[0] + dx * 0.5; d.z = P.pos[2] + dz * 0.5; d.y = P.pos[1] + 1.1; d.v = [dx / (dd || 1) * 2.2, 1.6, dz / (dd || 1) * 2.2]; d.spin = (Math.random() - 0.5) * 8; } /* sai da mão e cai com física */
      this.drops.push(d); }
  }
  // física dos itens no chão: caem (gravidade), quicam, escorregam um pouco e param; batem em parede e não atravessam
  _dropPhysics(dt) { const ph = this.physics; for (const d of this.drops) { if (!d.v) continue; const v = d.v; v[1] -= 16 * dt; const nx = d.x + v[0] * dt, nz = d.z + v[2] * dt, ny = d.y + v[1] * dt;
      if (ph.pointBlocked(nx, ny + 0.12, nz, 0.02)) { v[0] *= -0.3; v[2] *= -0.3; } else { d.x = nx; d.z = nz; } d.y = ny; if (d.spin) d.rot += d.spin * dt;
      const [gy] = ph.ground(d.x, d.z, 0.12, d.y + 0.35, 0.6); if (d.y <= gy) { d.y = gy; if (v[1] < -2.2) { v[1] = -v[1] * 0.28; v[0] *= 0.55; v[2] *= 0.55; d.spin = (d.spin || 0) * 0.5; } else { v[1] = 0; v[0] *= Math.max(0, 1 - dt * 9); v[2] *= Math.max(0, 1 - dt * 9); if (Math.hypot(v[0], v[2]) < 0.15) { delete d.v; delete d.spin; } } }
      if (d.y < -50) { d.y = gy; delete d.v; } } }
  nearBench(type) { return this.build.pieces.find((p) => PIECES[p.type] && PIECES[p.type].bench && (!type || p.type === type) && Math.hypot(p.x - this.player.pos[0], p.z - this.player.pos[2]) < 3.5 && Math.abs(p.y - this.player.pos[1]) < 3) || null; }
  craft(r) {
    if (!this.hasSkillFor(r.id)) return this.ui.toast(`🔒 Precisa da habilidade ${this.skillName(SKILL_OF[r.id])} — encontre o livro`, 'warn');
    if (!this.inv.has(r.cost)) return this.ui.toast('Materiais insuficientes', 'warn');
    if (r.station && r.station !== 'fire' && !this.nearPiece(r.station, 3.5)) return this.ui.toast(`Precisa estar perto de uma ${PIECES[r.station] ? PIECES[r.station].name.toLowerCase() : 'bancada'}`, 'warn');
    if (r.station === 'fire' && !this.nearPiece('campfire', 3, (p) => p.lit)) return this.ui.toast('Precisa estar perto de uma fogueira acesa', 'warn');
    if (this.inv.room(r.out) < r.n && !(LARGE.has(r.out) && (!this.equip.backA || !this.equip.backB))) { // tenta liberar espaço com os ingredientes
      const tmp = new GridInventory(); tmp.conts = this.inv.conts; tmp.load(this.inv.serialize()); tmp.pay(r.cost); if (tmp.room(r.out) < r.n) this.ui.toast('Inventário cheio: o que você fabricar cai nos seus pés', 'info'); }
    this.inv.pay(r.cost); if (LARGE.has(r.out)) this.give(r.out, r.n); else this.inv.add(r.out, r.n); this.audio.play(r.station === 'fire' ? 'fireLight' : 'craft'); this.ui.toast(`${ITEMS[r.out].icon} ${ITEMS[r.out].name} ${r.station === 'fire' ? 'pronto' : 'fabricado'}`, 'ok');
    if (['tool', 'armor', 'food', 'drink', 'medical'].includes(ITEMS[r.out].type) && !this._hintCraft) { this._hintCraft = true; this.ui.toast('O item foi para o inventário. Arraste-o para a barra rápida (1–6) e aperte a tecla para usar.', 'info'); }
  }
  // tudo que é pego dentro da zona tóxica fica contaminado por radiação
  // conteúdo do móvel/caixa sorteado uma vez (aparece antes de abrir); o painel mostra o móvel e o seu inventário lado a lado
  _crateItems(o) { if (o.lootItems) return o.lootItems; if (this.netClient && this.net && this.net.active && this.world.crates[o.id] === o) { this.net.crateAsk(o); return []; } /* amigo: o conteúdo vem do dono (todos veem o mesmo) */ const kind = o.furn || (o.kind === 'milcrate' ? 'milcrate' : o.kind === 'tentbox' ? 'tentbox' : o.site === 'lab' ? 'lab_crate' : o.site || 'ruins');
    const box = new Inventory(16); for (const [id, q] of rollLoot(kind, Math.random, { toxic: o.toxic || this.world.toxicAt(o.x, o.z) > 0, bunker: !!(o.mil && o.yFix) })) if (q > 0 && ITEMS[id]) box.add(id, q); o.lootItems = box.serialize(); return o.lootItems; }
  _openCrate(o) { if (o.looted || !o.lootItems) return; this.audio.play(o.furn === 'fridge' || o.furn === 'wardrobe' ? 'door' : 'pickup');
    if (!o.lootItems.some((q) => q)) { this._crateEmptied(o); this.ui.toast(o.furn ? 'Vazio' : 'Caixa vazia', 'info'); return; } this.ui.openPanel('chest', { piece: this._crateBox(o) }); }
  _crateEmptied(o) { if (o.looted) return; o.looted = true; o.lootItems = null; o.regrowAt = this.env.day + (o.furn ? 4 : 3); if (!o.furn) (o.kind === 'milcrate' ? this.groups.milcrate : this.groups.crate).dirty(o); this.net && this.net.onLoot && this.net.onLoot(o); }
  _crateBox(o) { const g = this; return { type: 'loot', title: '🔎 ' + (o.furn ? (FURN_NAMES[o.furn] || 'Móvel') : o.kind === 'milcrate' ? 'Caixa militar' : 'Caixa') + ' — arraste para o seu inventário (ou jogue fora)', get items() { return o.lootItems || []; }, set items(x) { o.lootItems = x; if (!(x || []).some((q) => q)) g._crateEmptied(o); if (g.net && g.net.active) g.net.crateSet(o); }, x: o.x, y: o.y, z: o.z, data: {}, crate: o }; }
  _renderFurnLoot(items, eye) { if (!this.gloot) this.gloot = new GroundLoot(this); const P = this.player; const inB = this._bldAt(P.pos[0], P.pos[2]);
    for (const o of this.world.crates) { if (o.looted || Math.abs(o.x - eye[0]) > 22 || Math.abs(o.z - eye[2]) > 22) continue; if (o.furn && o.furn !== 'milcontainer' && this._bldAt(o.x, o.z) !== inB) continue; // dentro da casa só quem está dentro vê
      const L = this._crateItems(o); const ids = this.gloot.pick(L.filter(Boolean)); if (!ids.length) continue; const h = (o.yFix ? o.y : this.world.height(o.x, o.z)) + this.gloot.furnH(o); const f = [Math.sin(o.rot || 0), Math.cos(o.rot || 0)], sd = [f[1], -f[0]];
      ids.forEach((id, k) => { const off = (k - (ids.length - 1) / 2) * 0.32; this.gloot.push(items, id, o.x + f[0] * 0.18 + sd[0] * off, h, o.z + f[1] * 0.18 + sd[1] * off, (o.rot || 0) + 1.2 + k, (o.id || 0) + k, eye); }); } }
  giveLoot(list, at) { let got = 0; for (const [id, q] of list) if (q > 0) { this.give(id, q, undefined, at); got++; } return got; }
  // mochila (e qualquer item) pega do chão ou de caixa vai para o inventário; o jogador veste quando quiser
  _autoWear(id) { return false; /* nada é vestido sozinho ao pegar: vai para o inventário e o jogador coloca */ }
  betterPack(id) { const it = ITEMS[id]; if (!it || it.type !== 'backpack' || this.equip.suit) return false; const cur = this.equip.back; return !cur || (ITEMS[cur].slots || 0) < (it.slots || 0); }
  // objeto cortante (faca, machado, lança): na mão, nas costas ou no inventário
  // colhendo fibras do chão às vezes aparece uma minhoca (isca de pesca)
  _worm() { if (Math.random() < 0.3 && this.inv.room('bait_worm') > 0) { this.give('bait_worm', 1, true); this.ui.toast('🪱 Achou uma minhoca na terra (isca de pesca)', 'info'); } }
  // corta o peixe do espaço i em filés com algo afiado
  fillet(i) { const s = this.inv.slots[i]; if (!s || !ITEMS[s.id].fish) return false; const b = this.blade(); if (!b) { this.ui.toast('Precisa de uma faca (ou machado) para tirar os filés', 'warn'); return false; }
    const it = ITEMS[s.id], n = it.fish; this.inv.takeSlot(i, 1); const k = this.inv.add('fish_fillet', n); if (k < n) this.dropNear([['fish_fillet', n - k]]); this.audio.play('swing', { vol: 0.5 }); this.audio.play('eat', { vol: 0.3 }); this.ui.toast(`🔪 ${it.name} cortado: +${n} ${ITEMS.fish_fillet.name}${n > 1 ? 's' : ''}`, 'ok'); return true; }
  blade() { for (const id of ['knife', 'scrapknife', 'axe', 'scrapaxe', 'shockspear', 'spear', 'scrapspear']) if (this.countAll(id) > 0) return id; return null; }
  // retalhos que uma roupa rende (menos se estiver gasta)
  ragsOf(id) { const it = ITEMS[id]; if (!it || it.type !== 'clothing' || /armor|helmet|boots|nvg|rat/.test(id) || it.slot === 'shoes' && id !== 'fibershoes') return 0; const base = { shirt: 3, pants: 3, vest: 2, hat: 1, gloves: 1, shoes: 1 }[it.slot] || 2; return base + (/^mil|parka/.test(id) ? 1 : 0); }
  // corta a roupa do espaço i da mochila em retalhos (pano)
  cutCloth(i) { const s = this.inv.slots[i]; if (!s) return false; const n = this.ragsOf(s.id), b = this.blade(); if (!n) { this.ui.toast('Isso não dá para cortar em retalhos', 'warn'); return false; } if (!b) { this.ui.toast('Precisa de um objeto cortante (faca ou machado)', 'warn'); return false; }
    const name = ITEMS[s.id].name; this.inv.takeSlot(i, 1); const k = this.inv.add('cloth', n); if (k < n) this.dropNear([['cloth', n - k]]); this.audio.play('cloth'); this.audio.play('swing', { vol: 0.5 }); this.ui.toast(`✂ ${name} cortada com ${ITEMS[b].name}: +${n} 🧵 Pano (retalhos)`, 'ok'); return true; }
  // aparelhos que aceitam a bateria (célula): hoje o óculos de visão noturna (na cabeça ou na mochila)
  cellTargets() { const out = []; if (this.countAll('flashlight') > 0) out.push({ label: '🔦 Lanterna', id: 'flashlight', has: this.equip.lampCell != null }); if (this.equip.hat === 'nvg') out.push({ label: '🥽 Óculos de visão noturna (na cabeça)', id: 'nvg', on: true, has: this.equip.nvgCell != null }); else if (this.countAll('nvg') > 0) out.push({ label: '🥽 Óculos de visão noturna (na mochila)', id: 'nvg', on: false, has: this.equip.nvgCell != null }); return out; }
  give(id, qty, label, at) {
    const p = at ? [at.x ?? at[0], 0, at.z ?? at[2]] : this.player.pos; const rad = this.world.toxicAt(p[0], p[2]) > 0.15 || (at && at.toxic);
    if (this._autoWear(id)) { qty--; if (!qty) return 1; }
    // armas grandes vão direto para as costas, mesmo sem espaço no inventário
    while (qty > 0 && LARGE.has(id) && this.equip && !this._noBack && (!this.equip.backA || !this.equip.backB)) { const k = !this.equip.backA ? 'backA' : 'backB'; this.equip[k] = id; qty--; this._autoQuick(id); this.ui.toast(`🎽 ${ITEMS[id].name} foi para as costas (${k === 'backA' ? 'lado direito' : 'lado esquerdo'})`, 'info'); }
    if (!qty) return 1;
    const n = this.inv.add(id, qty, { rad }); if (n < qty) { this.dropItem(id, qty - n, this.player.pos); this.ui.toast(`Inventário cheio — ${qty - n}× ${ITEMS[id].name} caiu no chão`, 'warn'); }
    if (n > 0 && label !== false) this.ui.toast(`+${n} ${ITEMS[id].icon} ${ITEMS[id].name}${rad ? ' ☢ contaminado' : ''}`, rad ? 'warn' : 'ok'); return n;
  }
  nearPiece(type, d, filt) { const p = this.player.pos; return this.build.pieces.find((q) => q.type === type && Math.hypot(q.x - p[0], q.z - p[2]) < d && (!filt || filt(q))); }
  nearFire(x, z, d) { for (const q of this.build.pieces) if (q.type === 'campfire' && q.lit && Math.hypot(q.x - x, q.z - z) < d) { this.lastFire = [q.x, q.z]; return true; } return false; }
  nearBase(x, z, d) { return this.build.pieces.some((q) => (q.type === 'tent' || q.type === 'shelter') && Math.hypot(q.x - x, q.z - z) < d); }
  surfaceAt(p) {
    if (this.player.platform && this.player.platform.piece) return 'wood';
    const h = this.world.height(p[0], p[2]); if (h < WATER + 0.1) return 'water'; if (this.world.inRuins(p[0], p[2]) || this.player.inCave) return 'stone';
    if (h < 2.8) return 'sand'; if (h > 74) return 'snow'; if (this.world.normal(p[0], p[2])[1] < 0.75) return 'stone'; return 'grass';
  }

  // ---------- Interação ----------
  // móvel/caixa: só revista de frente para ele e sem parede no meio (nada de lootear de fora da casa)
  // prédio/casa que contém o ponto (grade preguiçosa sobre world.buildings); null = do lado de fora
  _bldAt(x, z) { let G = this._bGrid; if (!G) { G = this._bGrid = new Map(); for (const b of this.world.buildings || []) { const R = Math.hypot(b.w, b.d) / 2; for (let gx = Math.floor((b.x - R) / 32); gx <= Math.floor((b.x + R) / 32); gx++) for (let gz = Math.floor((b.z - R) / 32); gz <= Math.floor((b.z + R) / 32); gz++) { const k = gx + ',' + gz; if (!G.has(k)) G.set(k, []); G.get(k).push(b); } } }
    const L = G.get(Math.floor(x / 32) + ',' + Math.floor(z / 32)); if (!L) return null; for (const b of L) { const cr = Math.cos(b.rot || 0), sr = Math.sin(b.rot || 0), dx = x - b.x, dz = z - b.z; const lx = dx * cr - dz * sr, lz = dx * sr + dz * cr; if (Math.abs(lx) < b.w / 2 - 0.12 && Math.abs(lz) < b.d / 2 - 0.12) return b; } return null; }
  // móvel de dentro de casa só pode ser vasculhado (e mostra a lupa) por quem está dentro do mesmo prédio
  _sameRoomOk(o) { if (!o.furn || o.furn === 'milcontainer') return true; if (o._bld === undefined) o._bld = this._bldAt(o.x, o.z); if (!o._bld) return true; const P = this.player; return this._bldAt(P.pos[0], P.pos[2]) === o._bld; }
  _facingLoot(c, f, fy) { if (!this._sameRoomOk(c.crate)) return false; const P = this.player, p = P.pos; const dx = c.x - p[0], dz = c.z - p[2], d = Math.hypot(dx, dz); if (d > 0.5) { const dot = Math.max((dx * f[0] + dz * f[1]) / d, (dx * fy[0] + dz * fy[1]) / d); if (dot < 0.65) return false; }
    const ty = (c.crate.y ?? c.y0) + 0.5, e = [p[0], p[1] + 1.25, p[2]]; const n = Math.max(2, Math.ceil(d / 0.12));
    for (let i = 1; i < n; i++) { const k = i / n, x = e[0] + dx * k, z = e[2] + dz * k, y = e[1] + (ty - e[1]) * k; if (Math.hypot(c.x - x, c.z - z) < 0.45) break;
      for (const q of this.physics.query(x, z, 0.1)) { if (q === c || q.ghost || q.crate || q.player || q.creature || q.dyn || q.glass || q.camOnly) continue; if (y < q.y0 || y > q.y1) continue; if (this.physics.insideXZ(q, x, z, 0)) return false; } }
    return true; }
  _targets() {
    const P = this.player, p = P.pos, w = this.world; const f = [Math.sin(this.cam.yaw), Math.cos(this.cam.yaw)]; const fy = [Math.sin(P.yaw), Math.cos(P.yaw)];
    let best = null, bestS = 1e9, tool = null, toolS = 1e9;
    const ce = this.cam.eye, ct = this.cam.target; let cv = [ct[0] - ce[0], ct[1] - ce[1], ct[2] - ce[2]]; { const l = Math.hypot(...cv) || 1; cv = cv.map((q) => q / l); }
    const score = (x, z, maxD, y) => { const dx = x - p[0], dz = z - p[2]; const d = Math.hypot(dx, dz); if (d > maxD) return null; if (y !== undefined && Math.abs(y - p[1]) > 2.2) return null;
      const dot = d < 0.6 ? 1 : (dx * f[0] + dz * f[1]) / d; const dot2 = d < 0.6 ? 1 : (dx * fy[0] + dz * fy[1]) / d; const fd = Math.max(dot, dot2); if (fd < 0.2) return null;
      // o que está bem embaixo da mira (ponto branco) ganha prioridade: é nele que o E vai agir
      let aim = 0; if (y !== undefined) { const q = [x - ce[0], y + 0.6 - ce[1], z - ce[2]]; const k = q[0] * cv[0] + q[1] * cv[1] + q[2] * cv[2]; if (k > 0) { const pr = Math.hypot(q[0] - cv[0] * k, q[1] - cv[1] * k, q[2] - cv[2] * k); if (pr < 0.9) aim = 2.5 - pr * 2; } }
      return d - fd * 1.2 - aim; };
    const consider = (o, kind, x, z, maxD, y) => { const s = score(x, z, maxD, y); if (s !== null && s < bestS) { bestS = s; best = { o, kind }; } };
    for (const c of this.physics.query(p[0], p[2], 3.5)) {
      if (c.tree && !c.tree.felled) { const s = score(c.x, c.z, 1.6 + c.r); if (s !== null && s < toolS) { toolS = s; tool = { o: c.tree, kind: 'tree' }; } }
      if (c.rock && !c.rock.mined) { const s = score(c.x, c.z, 1.5 + c.r, c.rock.y); if (s !== null && s < toolS) { toolS = s; tool = { o: c.rock, kind: 'rock' }; } }
      if (c.cargo && !(this.torch && this.torch.isOpen(c.cargo))) consider(c.cargo, 'cargo', c.x, c.z, 2.4, c.cargo.y + 1);
      if (c.crate && c.crate.cargo !== undefined && !(this.torch && this.world.cargos && this.torch.isOpen(this.world.cargos[c.crate.cargo]))) continue;
      if (c.crate && !c.crate.looted && this._facingLoot(c, f, fy)) consider(c.crate, 'crate', c.x, c.z, 2.0, c.crate.y);
      if (c.car && c.car.loot && !c.car.looted && this.equip.hand !== 'blowtorch') consider(c.car, 'car', /* com o maçarico na mão o E é para desmontar */ c.x, c.z, Math.max(c.hx, c.hz) + 1.4, c.car.y);
      if (c.car && this.equip.hand === 'blowtorch' && !c.car.cut) consider(c.car, 'carcut', c.x, c.z, Math.max(c.hx, c.hz) + 1.6, c.car.y + 0.8);
      if (c.car && this.equip.hand === 'jerrycan' && !c.car.fuelTaken) consider(c.car, 'carfuel', c.x, c.z, Math.max(c.hx, c.hz) + 1.4, c.car.y);
      if (c.hdoor && !c.ghost) consider(c.hdoor, 'hdoor', c.x, c.z, 1.9, c.hdoor.y);
    }
    if (this.missions && this.missions.c && !this.missions.c.dead) { const c = this.missions.c; consider(this.missions, 'arthur', c.pos[0], c.pos[2], 2.8, c.pos[1]); } if (this.missions && this.missions.c2 && !this.missions.c2.dead) { const c = this.missions.c2; consider(this.missions, 'helena', c.pos[0], c.pos[2], 2.8, c.pos[1]); }
    for (const b of this.world.bunk2 || []) if (b.reader && Math.abs(b.reader[0] - p[0]) < 3 && Math.abs(b.reader[2] - p[2]) < 3) consider(b, 'bkreader', b.reader[0], b.reader[2], 1.7, b.reader[1] - 1.3);
    for (const k of ['stick', 'stone', 'fiber', 'mushroom', 'crystal']) for (const c of near(this.groups[k], p, 3)) if (!c.taken) consider(c, 'pickup', c.x, c.z, 2.0, c.y);
    for (const c of near(this.groups.bushB, p, 3)) consider(c, 'bush', c.x, c.z, 2.1, c.y);
    for (const d of this.drops) consider(d, 'drop', d.x, d.z, 2.0, d.y);
    for (const o of this.world.specials) if (!o.taken && Math.abs(o.x - p[0]) < 3 && Math.abs(o.z - p[2]) < 3) consider(o, 'special', o.x, o.z, 2.0, o.y);
    { const v = this.vehicles.near(p, 2.6); if (v) { const s = this.vehicles.near(p, 2.6) ? 0.5 : 9; if (s < bestS) { bestS = s; best = { o: v, kind: 'vehicle' }; } } const tv = this.vehicles.nearTrunk(p, P.yaw); if (tv && !this.vehicles.driving) { const q = this.vehicles.trunkPoint(tv); const d = Math.hypot(q[0] - p[0], q[2] - p[2]); if (d - 0.4 < bestS) { bestS = d - 0.4; best = { o: tv, kind: 'trunk' }; } } const q = this.vehicles.nearPump(p); if (q) consider(q, 'pump', q.x, q.z, 2.2, q.y); }
    for (const b of this.books || []) if (!b.taken && Math.abs(b.x - p[0]) < 3 && Math.abs(b.z - p[2]) < 3) { const sc = score(b.x, b.z, 2.0, b.y); if (sc !== null && sc - 1.5 < bestS) { bestS = sc - 1.5; best = { o: b, kind: 'book' }; } }
    for (const q of this.rest.houseBeds(p, 3)) consider(q, 'housebed', q.x, q.z, 2.2, q.y);
    for (const prov of this._interact || []) for (const t of prov(p) || []) { if (t.aimOnly) { const q = [t.x - ce[0], t.y - ce[1], t.z - ce[2]]; const k = q[0] * cv[0] + q[1] * cv[1] + q[2] * cv[2]; const pr = k > 0 ? Math.hypot(q[0] - cv[0] * k, q[1] - cv[1] * k, q[2] - cv[2] * k) : 9; if (pr > 0.2 || Math.hypot(t.x - p[0], t.z - p[2]) > 2.6) continue; const sc = -4 - (t.prio || 0) + pr; if (sc < bestS) { bestS = sc; best = { o: t, kind: 'ext' }; } continue; } /* só quando o ponto branco está em cima (comida na grelha) */ const sc = score(t.x, t.z, t.r || 2.0, t.y); if (sc !== null && sc - (t.prio || 0) < bestS) { bestS = sc - (t.prio || 0); best = { o: t, kind: 'ext' }; } } // sistemas novos (armadilha de fio, panela, sintetizador…)
    for (const hv of this.world.hives) if (hv.honey && Math.abs(hv.x - p[0]) < 4 && Math.abs(hv.z - p[2]) < 4 && hv.y - p[1] < 5) consider(hv, 'hive', hv.x, hv.z, 2.6);
    for (const l of this.logs) { consider(l, 'log', l.x, l.z, 2.4, l.y); const s = score(l.x, l.z, 2.4, l.y); if (s !== null && s < toolS) { toolS = s; tool = { o: l, kind: 'log' }; } }
    for (const a of this.arrows) if (a.stuck && a.arrow) consider(a, 'arrow', a.p[0], a.p[2], 2.2, a.p[1]);
    for (const c of this.creatures.list) if (c.dead && !c.looted) consider(c, 'corpse', c.pos[0], c.pos[2], 2.4, c.pos[1]);
    for (const q of this.build.pieces) if ((['campfire', 'tent', 'shelter', 'bed', 'door', 'wallgate', 'chest', 'chest_wi', 'chest_iron', 'cabinet', 'bench', 'bench_mech', 'bench_guns', 'furnace', 'collector', 'composter', 'planter', 's_doorway', 's_hatch', 's_fhatch', 'flag'].includes(q.type) && !(q.type === 's_doorway' && q.data && q.data.blown) || q.data || (PIECES[q.type] && (PIECES[q.type].bench || (PIECES[q.type].deco && !PIECES[q.type].deco.walk)))) && !(STR.STYPES[q.type] && q.type !== 's_doorway' && q.type !== 's_window' && q.type !== 's_hatch' && q.type !== 's_fhatch')) consider(q, 'piece', q.x, q.z, q.type === 'shelter' || q.type === 'waterwheel' ? 3 : q.data && q.data.empty ? 3.5 : 2.4, q.y);
    if (!P.ladder) { const L = w.ladderNear(p[0], p[2], p[1], 1.5); if (L && Math.abs(p[1] - L.y0) < 1.2) { if (0.2 < bestS) { bestS = 0.2; best = { o: L, kind: 'ladder' }; } }
      else for (const L2 of w.ladders) if (Math.hypot(L2.ex - p[0], L2.ez - p[2]) < 1.6 && Math.abs(p[1] - L2.y1) < 0.8) { if (0.2 < bestS) { bestS = 0.2; best = { o: L2, kind: 'ladder', top: true }; } break; } }
    // água à frente
    if (p[1] < WATER + 2.4) for (const d of [0.4, 1.0, 1.6, 2.2]) { const x = p[0] + fy[0] * d, z = p[2] + fy[1] * d; if (w.height(x, z) < WATER - 0.15) { const s = d * 0.5 - 0.9; if (s < bestS) { bestS = s; best = { kind: 'water', salt: w.isSalt(x, z) }; } break; } }
    if (!best && P.swimming) best = { kind: 'water', salt: w.isSalt(p[0], p[2]) };
    if (!best) for (const d of [0.6, 1.3, 2.0]) { const x = p[0] + fy[0] * d, z = p[2] + fy[1] * d; const wy = w.pondWater(x, z); if (wy !== null && Math.abs(wy - p[1]) < 2.2) { best = { kind: 'water', salt: false, pond: true }; break; } }
    // comida na grelha da fogueira: pega mirando nela (a mira tem prioridade sobre a fogueira)
    { const e = this.cam.eye, tg = this.cam.target; const fw = [tg[0] - e[0], tg[1] - e[1], tg[2] - e[2]]; const fl = Math.hypot(...fw) || 1; let bestA = 0.13;
      for (const q of this.build.pieces) { if (q.type !== 'campfire' || !q.data || !Array.isArray(q.data.cook) || Math.hypot(q.x - p[0], q.z - p[2]) > 2.6) continue;
        q.data.cook.forEach((c, k) => { if (!c) return; const fp = FIRE.foodPos(q, k); const v = [fp[0] - e[0], fp[1] - e[1], fp[2] - e[2]]; const vl = Math.hypot(...v) || 1; const a = Math.acos(clamp((v[0] * fw[0] + v[1] * fw[1] + v[2] * fw[2]) / (vl * fl), -1, 1)); if (a < bestA) { bestA = a; best = { o: q, k, kind: 'firefood' }; } }); } }
    return { best, tool };
  }
  _interactPrompt() {
    if (this.build.mode || this.ui.anyOpen || this.player.dead || this.player.fainted > 0) { this.ui.prompt(null); return; }
    if (this.carryBox) { const v = this._boxCar(); this._cur = null; this.ui.prompt(`<kbd>${this.input.touchActive ? '✋' : 'E'}</kbd>${v ? `Guardar o baú no ${VEH.vName(v)}` : 'Pôr o baú no chão'}<span class="sub">📦 ${Math.round(this.chestKg(this.carryBox))} kg · só dá para andar</span>`); return; }
    if (this._drag) { this.ui.prompt(null); return; }
    const { best, tool } = this._targets(); this._cur = best; this._curTool = tool;
    // escolha com a rodinha do mouse (ex.: item contaminado no chão com sabonete na mão: Pegar ou Lavar)
    { const prev = this._choice; this._choice = null; const wo = best && best.kind === 'drop' && this.radwash ? this.radwash.optFor(best.o) : null;
      if (wo) { const same = prev && prev.o === best.o; this._choice = { o: best.o, idx: same ? prev.idx : 0, opts: [{ label: '✋ Pegar' }, wo] }; const wh = this.input.mouse.wheel; if (wh) { this._choice.idx = (this._choice.idx + (wh > 0 ? 1 : -1) + 2) % 2; this.input.mouse.wheel = 0; } } }
    const k = (key, txt, sub = '') => `<kbd>${this.input.touchActive ? (key === 'E' ? '✋' : '⚔') : key}</kbd>${txt}${sub ? `<span class="sub">${sub}</span>` : ''}`;
    const parts = [];
    if (best) {
      const o = best.o; let t = '';
      switch (best.kind) {
        case 'pickup': t = o.kind === 'seeds' ? `Colher sementes de ${FARM.CROPS[o.seed].name.toLowerCase()}` : { stick: 'Coletar galho', stone: 'Pegar pedra', fiber: 'Colher fibra vegetal', mushroom: 'Colher cogumelo', crystal: 'Pegar cristal' }[o.kind]; break;
        case 'bush': t = o.berries ? 'Colher frutas e folhas' : (o.leafT > this.env.elapsed ? '' : 'Colher folhas'); break;
        case 'hive': t = 'Coletar mel'; parts.push(this.equip.hand === 'torch' ? '<span class="sub">🔥 abelhas calmas — mas vão atacar quando você pegar</span>' : '<span class="sub">⚠ as abelhas vão atacar · segure uma tocha para acalmá-las</span>'); break;
        case 'crate': t = o.furn ? FURN_NAMES[o.furn] || 'Revistar' : o.kind === 'milcrate' ? 'Abrir caixa militar' : o.kind === 'tentbox' ? FURN_NAMES.tentbox : 'Vasculhar caixa'; break; case 'special': t = 'Pegar Roupa R.A.T (dobrada)'; break; case 'ext': t = typeof o.label === 'function' ? o.label() : o.label; break; case 'book': t = `Pegar Livro de ${this.skillName(o.skill)}`; parts.push('<span class="sub">📖 livro raro</span>'); break; case 'car': t = 'Revistar carro'; break; case 'drop': { const pk = o.items.length === 1 && this.isPack(o.items[0][0]); t = o.death ? 'Recuperar mochila (túmulo)' : o.box ? 'Lootear caixa da aranha' : pk && !this.equip.back && !this.equip.suit ? `Vestir ${ITEMS[o.items[0][0]].name} nas costas` : o.items.length === 1 ? `Pegar ${ITEMS[o.items[0][0]].name}` : 'Pegar itens'; parts.push(`<span class="sub">segure E: pegar e ficar com ${pk ? 'ela' : 'ele'} na mão</span>`); if (this._ePend && this._ePend.o === o) parts.push(`<span class="sub">✋ ${Math.min(100, Math.round(this._ePend.t / 0.45 * 100))}%</span>`); break; } case 'log': t = 'Coletar tronco'; break; case 'arrow': t = 'Recolher flecha'; break;
        case 'corpse': if (!o.npc && o.def && o.def.robot && this.equip.hand === 'blowtorch' && !o.salvaged) { t = 'Cortar a carcaça (maçarico)'; parts.push('<span class="sub">🔥 sucata e circuitos</span>'); break; }
        if (o.npc) { const blade = this.equip.hand && ['knife', 'axe'].includes(ITEMS[this.equip.hand].tool); t = blade ? 'Picotar o corpo' : 'Revistar o corpo'; parts.push(`<span class="sub">${blade ? 'segure E: sobra a mochila, roupas, armas, carne e ossos' : 'pega a arma e a munição · com faca ou machado na mão dá para picotar'}</span>`); } else if (o.def.robot) t = 'Desmontar androide'; else { const blade = this.sharpInHand(); t = blade ? 'Esfolar' : `${o.def.name} morto`; parts.push(`<span class="sub">${blade ? (o.kind === 'duck' ? 'tira as penas: coxas de pato e penas no chão' : 'sobra carne, ossos e couro no chão para você pegar') : '🔪 segure uma faca, machado ou algo cortante na mão para esfolar'}</span>`); } break;
        case 'water': t = best.salt ? 'Segure E: beber água do mar (salgada!)' : 'Segure E: beber / coletar água'; if (!best.salt && this.equip.hand === 'soap') parts.push('<span class="sub">🧼 segure E: Beber · Coletar água suja · Tomar banho</span>'); if (!best.salt) parts.push(`<span class="sub">⚠ toda água natural é contaminada: pode dar infecção — ferva na fogueira</span>`, k('🖱', 'Encher garrafa', '(água suja)')); if (!best.salt && this.inv.contaminated()) t = this.inv.count('soap') > 0 ? `Lavar ${this.inv.contaminated()} item(ns) contaminado(s) (gasta 1 sabonete)` : t + ' · ☢ precisa de sabonete líquido para lavar a radiação'; break;
        case 'hdoor': t = o.open ? 'Fechar porta' : o.bkIdx !== undefined && !this._bkInside(o) ? `Porta ${BK_COR[o.bkIdx]} trancada` : 'Abrir porta'; if (!o.open && o.bkIdx !== undefined && !this._bkInside(o)) parts.push(`<span class="sub">💳 passe o cartão ${BK_COR[o.bkIdx]} no leitor na parede, do lado direito da porta</span>`); break;
        case 'arthur': t = 'Falar com o Arthur'; parts.push('<span class="sub">📖 livro de missões</span>'); break;
        case 'helena': t = 'Falar com a Helena'; parts.push('<span class="sub">📖 livro de missões</span>'); break;
        case 'bkreader': { const d = this._bkDoor(o), card = this.countAll('bkcard' + o.idx) > 0, cor = BK_COR[o.idx]; t = d && (d.open || d.bkPend) ? 'Porta do bunker aberta' : card ? `Passar o cartão ${cor}` : `Leitor de cartão (${cor})`; parts.push(`<span class="sub">${card ? '💳 abre a porta do ' + o.name : '🔒 precisa do Cartão ' + cor + ' — ' + o.name}</span>`); break; }
        case 'cargo': t = this.torch.promptFor(o) || 'Contêiner'; break;
        case 'carcut': t = this.torch.carJob ? 'Desmontando…' : 'Desmontar o carro com o maçarico (sucata e peças)'; break;
        case 'housebed': t = this.rest.canSleepNow() ? 'Dormir / Descansar' : 'Descansar'; parts.push(`<span class="sub">${this.rest.canSleepNow() ? '😴 Dormir ou 🛋 Descansar' : '🛋 Descansar (dormir só depois das 20:00)'}</span>`); break;
        case 'ladder': t = best.top ? 'Descer a escada' : 'Subir a escada'; parts.push('<span class="sub">W/S sobe e desce · Shift rápido (escorrega na descida) · Espaço solta</span>'); break;
        case 'vehicle': { const VS = this.vehicles, T = VEH.VTYPES[o.type], nm = VEH.vName(o), pct = Math.round(o.fuel / T.tank * 100);
          if (this._push) { t = `Parar de empurrar o ${nm}`; parts.push(k('P', 'Soltar', 'segure W para empurrar')); break; }
          if (this.equip.hand === 'jerrycan') { const cap = VS.jerryCap(); if (this.jerryFuel > 0.2 && o.fuel < T.tank - 0.3) t = `Abastecer ${nm}`; else if (o.fuel > 0.2 && this.jerryFuel < cap - 0.2) t = `Retirar combustível de ${nm}`; else t = o.fuel >= T.tank - 0.3 ? 'Tanque cheio' : 'Galão vazio';
            parts.push(`<span class="sub">⛽ galão ${this.jerryFuel.toFixed(1)}/${cap} L · tanque ${pct}%</span>`); if (o.fuel > 0.2 && this.jerryFuel < cap - 0.2 && t.startsWith('Abastecer')) parts.push(k('🖱', 'Retirar combustível')); }
          else if (o.flipped) { t = this.equip.hand === 'jack' ? `Desvirar o ${nm} com o macaco` : `${nm} capotado`; parts.push(`<span class="sub">${this.equip.hand === 'jack' ? '🔧 coloca o macaco, levanta e recolhe' : '🙃 segure o macaco na mão para desvirar'}</span>`); }
          else if (!o.jack && VS.atHood(o, this.player.pos) && this.equip.hand !== 'jack') { t = o.hoodOpen ? `Capô aberto: mexer no motor / fechar o capô` : VS.drivable(o) && !VS.damaged(o).length ? `Abrir o capô / entrar no ${nm}` : `Abrir o capô do ${nm}`; parts.push('<span class="sub">🔧 motor, câmbio e bateria · pneus só com o macaco</span>'); }
          else if (o.jack) { t = `Trabalhar no ${nm}`; const pend = [...VS.missing(o), ...VS.damaged(o)]; parts.push(`<span class="sub">🔧 no macaco${pend.length ? ' · ' + pend.join(', ') : ' · pronto'} — TAB → botão direito no macaco → Finalizar serviço</span>`); }
          else if (VS.drivable(o) && !VS.damaged(o).length) { const dr = VS.nearDoor(o, this.player.pos); t = dr && dr.key === 'garupa' ? 'Subir na garupa' : dr && !dr.driver ? `Entrar como passageiro (${dr.key === 'doorL' ? 'carona' : 'banco de trás'})` : `Entrar e dirigir ${nm}`; parts.push(`<span class="sub">⛽ ${pct}%${o.wheels < T.wheels ? ' · ⚠ faltando pneu (anda mal)' : ''} · cada porta é um banco</span>`); }
          else if (this.equip.hand === 'jack') { t = `Colocar macaco no ${nm}`; parts.push(`<span class="sub">${[...VS.missing(o), ...VS.damaged(o)].join(', ')}</span>`); }
          else { t = `${nm} (precisa de conserto)`; parts.push(`<span class="sub">💨 ${[...VS.missing(o), ...VS.damaged(o)].join(', ')} — segure o macaco na mão para levantar o carro</span>`); }
          if (VS.pushable(o) && !this.equip.handPack) parts.push(k('P', 'Empurrar', 'encoste e segure W')); break; }
        case 'trunk': { const moto = o.type === 'moto'; if (moto && !o.bag) { t = ''; parts.push('<span class="sub">👜 Moto sem bolsa: não leva nada (instale a bolsa no menu da moto)</span>'); break; } const L = this.territory.lockOf(o); t = `${L && !this.territory.canOpen(o) ? '🔒 ' : ''}${o.trunkOpen ? (moto ? 'Ver a bolsa' : 'Ver o porta-malas') : (moto ? 'Abrir a bolsa' : 'Abrir o porta-malas')}`; parts.push(`<span class="sub">${VEH.TRUNK[o.type]} de espaço${o.trunkOpen ? ' · aberto' : ''}${L ? ' · trancado' : ''}</span>`); if (this._push) { t = `Parar de empurrar o ${VEH.vName(o)}`; parts.length = 0; parts.push(k('P', 'Soltar', 'segure W para empurrar')); } else if (this.vehicles.pushable(o)) parts.push(k('P', 'Empurrar', 'encoste e segure W')); break; }
        case 'pump': t = this.equip.hand === 'jerrycan' ? `Encher o galão na bomba` : this.equip.hand === 'bottle' ? 'Encher a garrafa de combustível' : 'Bomba de combustível'; parts.push(`<span class="sub">${this.equip.hand === 'jerrycan' ? `⛽ bomba ${Math.round(o.fuel)} L · galão ${this.jerryFuel.toFixed(1)}/${this.vehicles.jerryCap()} L` : 'segure um galão na mão para encher'}</span>`); break;
        case 'carfuel': t = 'Retirar combustível do carro abandonado'; break;
        case 'piece': t = this.power.wiring && o.data && PIECES[o.type] && PIECES[o.type].power ? (this.power.wiring.from === o ? 'Cancelar fio' : `Conectar fio aqui (${this.power.wiresFor(this.power.wiring.from, o)} fio(s) de cobre)`) : o.type === 'eswitch' ? (o.data && o.data.on === false ? 'Ligar o interruptor' : 'Desligar o interruptor') + ' (segure E: fios)' : o.type === 'ebutton' ? 'Apertar o botão (segure E: fios)' : o.type === 'planter' ? this._planterText(o, parts, k) : o.type === 'collector' ? this._collectorText(o, parts) : o.type === 'composter' ? this._composterText(o, parts) : { campfire: o.lit ? 'Apagar fogueira' : 'Acender fogueira', tent: 'Deitar / definir base', shelter: 'Deitar / definir base', bed: 'Deitar na cama', door: o.open ? 'Fechar porta' : 'Abrir porta', s_doorway: o.data && o.data.empty ? (this.inv.count('kit_s_door') > 0 ? 'Colocar porta de madeira' : 'Vão da porta (sem porta)') : o.open ? 'Fechar porta' : 'Abrir porta', s_window: o.data && o.data.empty ? (this.inv.count('kit_s_window2') > 0 ? 'Colocar janela reforçada' : this.inv.count('kit_s_window') > 0 ? 'Colocar janela de madeira' : 'Buraco da janela (sem janela)') : o.open ? 'Fechar janela' : 'Abrir janela', s_hatch: o.open ? 'Fechar alçapão' : 'Abrir alçapão', s_fhatch: o.open ? 'Fechar alçapão' : 'Abrir alçapão', flag: (o.data && o.data.owner === this.struct.myId()) ? 'Seu Territoritek (raio 32 m)' : 'Territoritek de outro jogador', chest: 'Abrir baú', chest_wi: 'Abrir baú', chest_iron: 'Abrir baú', cabinet: 'Abrir armário de território', bench_mech: 'Usar bancada mecânica', bench_guns: 'Usar bancada de armas', furnace: o.lit ? 'Forno aceso — abrir' : 'Abrir forno' }[o.type] || (this.power.wiring && o.data ? (this.power.wiring.from === o ? 'Cancelar fio' : `Conectar fio aqui (${this.power.wiresFor(this.power.wiring.from, o)} fio(s) de cobre)`) : o.type === 'printer' ? 'Usar impressora 3D' : PIECES[o.type].bench ? `Usar ${PIECES[o.type].name.toLowerCase()}` : CHESTS[o.type] && CHESTS[o.type].deco ? `Abrir ${PIECES[o.type].name.toLowerCase()}` : PIECES[o.type].deco ? PIECES[o.type].name : `Ver ${PIECES[o.type].name.toLowerCase()}`);
          if (CHESTS[o.type] && !this.power.wiring) { t = o.data && o.data.name ? `Abrir “${o.data.name}”` : t; parts.push('<span class="sub">segure E: abrir / mudar o nome</span>'); }
          if (o.type === 'bed' || o.type === 'tent' || o.type === 'shelter') parts.push(`<span class="sub">${this.home && this.rest.isHome(o) ? '✔ seu ponto de surgimento · ' : 'define seu ponto de surgimento · '}${this.rest.canSleepNow() ? '😴 dormir até amanhecer' : 'dormir só depois das 20:00'}</span>`);
          { const L = this.territory.lockOf(o); if (L) { t = `🔒 ${t}`; parts.push(`<span class="sub">${LOCKS[L.id].name}${this.territory.canOpen(o) ? '' : ' — trancado'}</span>`); } if (isContainer(o.type) && o.data && o.data.hp !== undefined && CHESTS_HP[o.type] && o.data.hp < CHESTS_HP[o.type]) parts.push(`<span class="sub">Vida ${Math.round(o.data.hp)}/${CHESTS_HP[o.type]}</span>`); }
          if (o.type === 'campfire') { const d = FIRE.fireData(o); const nf = d.fuel.reduce((a, q) => a + (q ? q.qty : 0), 0), nc = d.cook.filter(Boolean).length; t = 'Abrir fogueira'; parts.push(`<span class="sub">${o.lit ? '🔥 acesa' : 'apagada'} · combustível: ${nf} · na grelha: ${nc}</span>`); } break;
        case 'firefood': { const c = o.data.cook[best.k]; if (!c) break; const it = ITEMS[c.id]; const raw = !!FIRE.COOK[c.id], cooked = !!FIRE.BURN[c.id]; t = `Pegar ${it.name}`;
          parts.push(`<span class="sub">${raw ? (o.lit ? `assando ${Math.floor(c.t / FIRE.COOK_T * 100)}%` : 'crua (fogueira apagada)') : cooked ? (o.lit ? '✔ pronta — tire antes que queime!' : '✔ pronta') : it.burnt ? '⚠ queimada' : 'pronto'}</span>`); break; }
      }
      if (t) parts.unshift(k('E', t));
    }
    if (tool) {
      const h = this.equip.hand ? ITEMS[this.equip.hand] : null;
      if (tool.kind === 'log') parts.push(h && h.tool === 'axe' ? k('🖱', 'Cortar tronco', '(galhos e fibra)') : k('🖱', 'Cortar tronco', '(precisa de machado)'));
      if (tool.kind === 'tree') parts.push(h && h.tool === 'axe' ? k('🖱', 'Cortar árvore') : k('🖱', 'Cortar árvore', '(precisa de machado)'));
      if (tool.kind === 'rock') { const on = tool.o.ore ? { iron: 'Minerar ferro', copper: 'Minerar cobre', lead: 'Minerar chumbo', silver: 'Minerar prata', gold: 'Minerar ouro', crystal: 'Minerar cristal', sulfur: 'Minerar enxofre' }[tool.o.ore] : 'Minerar rocha'; parts.push(h && (h.tool === 'pickaxe' || h.mine) ? k('🖱', on) : k('🖱', on, '(precisa de picareta)')); }
    }
    else if (this.player.hang) parts.push(k('E', this.player.hang.face ? 'Escalar' : 'Subir'), '<kbd>Espaço</kbd>Soltar');
    if (!this.player.hang && this.player.onGround && this.player.windowNear()) parts.unshift(`<kbd>${this.input.touchActive ? '⤒' : 'Espaço'}</kbd>Pular a janela`);
    else if (this.equip.hand && ITEMS[this.equip.hand].tool === 'knife' && this.wormSpot()) { const ws = this.wormSpot(); parts.push(ws.ok ? k('🖱', 'Tirar minhocas', '(cavar a terra com a faca)') : `<span class="sub">🪱 ${ws.why}</span>`); }
    else if (this.equip.hand && ITEMS[this.equip.hand].canal && !this._handAddon() && this.player.onGround && !this.player.swimming) { const v = this.digTarget(); const hp = this.digHp && this.digHp.get(v.gi + ',' + v.gj); parts.push(k('🖱', 'Cavar o chão (clique)', `${hp ? `bloco ${hp.n}/${hp.need} · ` : ''}${v.d > 0 ? `buraco ${v.d.toFixed(1)} m · máx. 12 m` : 'mire onde quer cavar'}${this.inv.count('dirt') >= 2 && v.d > 0 ? ' · botão direito: tapar com terra' : ''}`)); }
    if (this.pipes && this.pipes.holding()) parts.unshift(this.pipes.promptHtml()); { const ad = this._handAddon(); if (ad && ad.promptHtml) { const h = ad.promptHtml(); if (h) parts.unshift(h); } }
    if (this._choice) { const C = this._choice, kb = this.input.touchActive ? '✋' : 'E'; const html = `<kbd>${kb}</kbd>` + C.opts.map((q, i) => i === C.idx ? `<b style="color:#ffe08a">▶ ${q.label}</b>` : `<span class="sub" style="opacity:.6">${q.label}</span>`).join('&nbsp;&nbsp;/&nbsp;&nbsp;') + `<span class="sub">(segure E e role o mouse para escolher)</span>`;
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i].includes(`<kbd>${kb}</kbd>`) || (C.idx === 1 && /segure E/i.test(parts[i]))) parts.splice(i, 1); parts.unshift(html); }
    this.ui.prompt(parts.join('&nbsp;&nbsp;&nbsp;'));
  }
  _choiceMenu(C) { let el = document.getElementById('choiceMenu'); if (!C) { if (el) el.style.display = 'none'; return; }
    if (!el) { el = document.createElement('div'); el.id = 'choiceMenu'; el.style.cssText = 'position:fixed;left:50%;top:58%;transform:translateX(-50%);z-index:40;display:flex;gap:10px;pointer-events:none;font:700 17px Barlow,system-ui,sans-serif'; document.body.appendChild(el); }
    el.style.display = 'flex'; const h = C.opts.map((q, i) => `<div style="padding:10px 16px;border-radius:10px;background:${i === C.idx ? 'rgba(255,200,60,.92)' : 'rgba(20,24,28,.78)'};color:${i === C.idx ? '#1a1406' : '#e8ecef'};border:2px solid ${i === C.idx ? '#fff3c0' : 'rgba(255,255,255,.2)'};box-shadow:0 4px 16px rgba(0,0,0,.5)">${q.label}</div>`).join('') + '<div style="position:absolute;top:100%;left:50%;transform:translateX(-50%);margin-top:6px;white-space:nowrap;font-size:13px;color:#fff;text-shadow:0 1px 3px #000">🖱 role para escolher · solte o E</div>';
    if (el._h !== h) { el._h = h; el.innerHTML = h; } }
  interact() {
    const t = this._cur; const P = this.player; if (!t || P.dead) return;
    if (this._choice && !t.eDone && t.o === this._choice.o) { this._eChoice = { o: t.o, t: 0, open: false }; return; } /* segurar E abre o menu Pegar / Lavar */
    const o = t.o; const w = this.world;
    const face = (x, z) => { P.yaw = Math.atan2(x - P.pos[0], z - P.pos[2]); };
    const pick = (fn, x, z) => { if (P.anim.busy || P.swimming) { if (P.swimming) fn(); return; } if (x !== undefined) face(x, z); P.doAction('pickup', (n) => { if (n === 'grab') fn(); }, { faceCam: false }); };
    const day = this.env.day;
    switch (t.kind) {
      case 'pickup': pick(() => { if (o.taken) return; const map = { stick: ['stick', 1 + (Math.random() < 0.4)], stone: ['stone', 1], fiber: ['fiber', 3], mushroom: ['mushroom', 1], crystal: ['crystal', 1], seeds: ['seed_' + o.seed, 2 + Math.floor(Math.random() * 3)] }; const [id, n] = map[o.kind];
        if (this.inv.room(id) < 1) return this.ui.toast('Inventário cheio', 'warn'); this.give(id, n); if (o.kind === 'fiber' && Math.random() < 0.4) this.give('leaf', 1); if (o.kind === 'fiber') this._worm();
        o.taken = true; o.regrowAt = day + (o.kind === 'crystal' ? 4 : o.kind === 'seeds' ? 2 : 1); o._grp.dirty(o); this.audio.play('pickup'); }, o.x, o.z); break;
      case 'bush': if (!o.berries && o.leafT > this.env.elapsed) return; pick(() => {
        if (o.berries) { this.give('berry', 2 + Math.floor(Math.random() * 3)); this.give('leaf', 2); o.berries = false; o.regrowAt = day + 1; o.leafT = this.env.elapsed + 90; this.groups.bushB.dirty(o); this.groups.bushE.dirty(o); }
        else { this.give('leaf', 2); this.give('fiber', 2); o.leafT = this.env.elapsed + 90; }
        this.audio.play('pickup'); }, o.x, o.z); break;
      case 'hive': pick(() => { if (!o.honey) return; o.honey = false; o.regrowAt = day + 2; o.angry = 30; o.robbed = 40; this.give('honey', 2 + Math.floor(Math.random() * 2)); this.audio.play('alarm', { vol: 0.6 }); this.ui.toast('🐝 As abelhas robóticas estão furiosas! Corra!', 'warn'); }, o.x, o.z); break;
      case 'car': pick(() => { if (o.looted) return; o.looted = true; o.regrowAt = day + 4; const got = this.giveLoot(rollLoot('car', Math.random, { toxic: this.world.toxicAt(o.x, o.z) > 0 }), o); if (!got) this.give('scrap', 1); this.audio.play('metalHit', { vol: 0.5 }); this.ui.toast('🚗 Carro revistado', 'ok'); }, o.x, o.z); break;
      case 'crate': ((fn, x, z) => { if (P.anim.busy) return; face(x, z); fn(); })(() => { if (o.looted) return; /* abrir armário/caixa/baú: sem agachar, abre na hora */ if (this.netClient && this.net && this.net.active && this.world.crates[o.id] === o) { this.net.crateAsk(o, true); return; } /* amigo: pede ao dono e abre quando chegar */ this._crateItems(o); this._openCrate(o); }, o.x, o.z); break;
      case 'book': pick(() => { if (o.taken) return; const id = 'book_' + skillBase(o.skill) + (skillLvl(o.skill) > 1 ? '_' + skillLvl(o.skill) : ''); if (this.inv.add(id, 1) < 1) return this.ui.toast('Inventário cheio', 'warn'); o.taken = true; o.regrowAt = day + 15; this.audio.play('pickup'); this.ui.toast(`📕 Você achou o <b>Livro de ${this.skillName(o.skill)}</b>! Leia no inventário (botão direito → Ler).`, 'ok'); }, o.x, o.z); break;
      case 'ext': o.use(); break;
      case 'special': pick(() => { if (o.taken) return; if (this.inv.room('ratsuit') < 1) return this.ui.toast('Inventário cheio', 'warn'); o.taken = true; o.regrowAt = day + 7; this.groups.ratfold.dirty(o); this.give('ratsuit', 1); this.audio.play('cloth'); this.ui.toast('☣️ Roupa R.A.T encontrada! Vista-a para entrar na zona tóxica.', 'ok'); }, o.x, o.z); break;
      case 'drop': if (!t.eDone) { this._ePend = { o, t: 0, kind: 'drop' }; break; } pick(() => { const i = this.drops.indexOf(o); if (i < 0) return; const left = []; const mao = t.eHold;
        const pack1 = o.items.length === 1 && this.isPack(o.items[0][0]);
        if (pack1 || o.bag) { const pid = o.items[0][0], bag = o.bag || [];
          if (mao) { if (this.equip.handPack) return this.ui.toast('Suas mãos já estão com uma mochila — largue ou guarde ela antes', 'warn'); this.drops.splice(i, 1); this.carryPack(pid, bag); return; } // segurou E: carrega na mão
          if (!this.equip.back && !this.equip.suit) { this.drops.splice(i, 1); this.wearPackFrom(pid, bag); return; } // E rápido: veste nas costas
          if (!bag.length && this.inv.room(pid) >= 1) { this.drops.splice(i, 1); this.inv.add(pid, 1); this.ui.toast(`+1 ${ITEMS[pid].icon} ${ITEMS[pid].name} (no inventário: você já tem mochila nas costas)`, 'ok'); this.audio.play('cloth'); return; }
          return this.ui.toast('Você já tem mochila nas costas — segure E para carregar esta na mão', 'info'); }
        for (let [id, n, rad] of o.items) { if (this._autoWear(id) && !--n) continue; const kb = this._backFirst(id, n); n -= kb; if (!n) continue; const k = this.inv.add(id, n, { rad: rad ? RADV(rad) : this.world.toxicAt(o.x, o.z) > 0.2 ? 30 : 0 }); if (k) this.ui.toast(`+${k} ${ITEMS[id].icon} ${ITEMS[id].name}${rad ? ' ☢' : ''}`, 'ok'); if (k < n) left.push(rad ? [id, n - k, RADV(rad)] : [id, n - k]); }
        if (o.fuel && !left.some((q) => q[0] === 'jerrycan')) { const cap = this.vehicles.jerryCap(); this.jerryFuel = Math.min(cap, this.jerryFuel + o.fuel); o.fuel = 0; this.ui.toast(`⛽ Galão cheio: ${this.jerryFuel.toFixed(0)}/${cap} L`, 'ok'); }
        if (left.length) { o.items = left; this.ui.toast('Inventário cheio — alguns itens ficaram', 'warn'); } else { this.drops.splice(i, 1); if (o.death) this.deathPos = null; } this.audio.play('pickup');
        if (mao) { const id0 = o.items[0] && o.items[0][0]; if (id0 && this.inv.count(id0) > 0 && !this.equip.handPack) { this.equip.hand = id0; this.equip.debugHand = false; this.syncHand && 0; this.ui.toast(`✋ ${ITEMS[id0].name} na mão`, 'ok'); } } }, o.x, o.z); break;
      case 'arrow': pick(() => { const i = this.arrows.indexOf(o); if (i < 0) return; this.arrows.splice(i, 1); this.give('arrow', 1); this.audio.play('pickup'); }, o.p[0], o.p[2]); break;
      case 'log': pick(() => { const i = this.logs.indexOf(o); if (i < 0) return; if (this.inv.room('wood') < 1) return this.ui.toast('Inventário cheio', 'warn'); this.logs.splice(i, 1); this.give('wood', Math.round(4 * (1 + ((o.yield || 1) - 1) * 0.5))); if (Math.random() < 0.5) this.give('stick', 1); this.audio.play('pickup'); }, o.x, o.z); break;
      case 'corpse': if (o.npc) { this._useHumanCorpse(o); break; } if (o.def.robot && this.equip.hand === 'blowtorch' && !o.salvaged) { this._startSalvage(o); break; } if (!o.def.robot) { if (!this.sharpInHand()) { this.ui.toast('🔪 Para esfolar o animal segure uma faca, machado ou algo cortante na mão', 'warn'); break; } if (!this._butcher) { this._butcher = { c: o, t: 0, T: o.def.small ? 1.6 : 3.5, hit: 0, animal: true }; this.ui.toast('🔪 Esfolando… (fique perto)', 'info'); } break; } pick(() => { if (o.looted) return; o.looted = true; this.net.onLoot(o); for (const [id, a, b] of o.def.loot) { const n = a + Math.floor(Math.random() * (b - a + 1)); if (n > 0) this.give(id, n); } for (const [id, p] of o.def.lootChance || []) if (Math.random() < p) this.give(id, 1); if (o.extraLoot) for (const [id, n] of o.extraLoot) this.give(id, n); this.audio.play('pickup'); }, o.pos[0], o.pos[2]); break;
      case 'firefood': { if (P.anim.busy) return; const fo = o, k = t.k; P.doAction('pickup', (n) => { if (n !== 'grab') return; const c = fo.data && fo.data.cook[k]; if (!c) return; const nm = ITEMS[c.id].name; if (this.fires.take(fo, 'cook', k)) this.ui.toast(`🍖 Pegou ${nm}`, 'ok'); }); break; }
      case 'water': { if (!t.eDone) { const tt = t; if (!this._eAlt) this._eAlt = { o: null, t: 0, tap: () => { this.ui.toast(tt.salt ? '🌊 Água do mar: segure E para beber (salgada, pode intoxicar)' : '💧 Segure E para escolher: beber, coletar ou se lavar', 'info'); }, /* toque não bebe mais sem querer (intoxicava "do nada" ao apertar E perto/dentro da água) */ hold: () => { if (tt.salt) { this.ui.choose('🌊 Água do mar (salgada)', [['🥤 Beber assim mesmo', () => { const keep = this._cur; this._cur = { ...tt, eDone: true }; this.interact(); this._cur = keep; }]]); return; } const drink = () => { const keep = this._cur; this._cur = { ...tt, eDone: true }; this.interact(); this._cur = keep; }, fill = () => (this.fillBottleHere ? this.fillBottleHere() : this.useAction()); if (this.equip.hand === 'soap') this.ui.choose('💧 Água (sabonete na mão)', [['🥤 Beber', drink], ['🫙 Coletar água suja', fill], ['🛁 Tomar banho', () => this.health && this.health.startBath()]]); else this.ui.choose('💧 Água', [['🥤 Beber', drink], ['🫙 Coletar água (garrafa)', fill], ['🧼 Se lavar', () => this.washSelf()]]); } }; break; }
        const st = P.stats;
        if (t.salt) { st.thirst = Math.max(0, st.thirst - 4); if (Math.random() < 0.3) this.addStatus('poison', 10); this.ui.toast('Água salgada não mata a sede! Procure rios e lagos (e ferva a água).', 'warn'); this.audio.play('drink'); return; }
        pick(() => { st.thirst = Math.min(100, st.thirst + 25); this.audio.play('drink'); if ((st.blood || 0) > 10 && !(st.gut > 0) && Math.random() < 0.6) { st.gut = 1; this.ui.toast('🤮 Bebeu com a mão suja de sangue — infecção no estômago!', 'warn'); } if (Math.random() < 0.45) { this.addStatus('poison', 18); this.ui.toast('🤢 A água estava contaminada — infecção intestinal! Ferva a água na fogueira ou junte água da chuva.', 'warn'); } else this.ui.toast('💧 Você bebeu água contaminada (+25 sede) — dessa vez não fez mal', 'info'); }); break; }
      case 'piece': this._usePiece(o); break;
      case 'hdoor': if (o.bkIdx !== undefined && !o.open) { if (o.bkPend) break; if (this._bkInside(o)) { this.bunkerOpen(o); break; } this.ui.toast(`🔒 Porta trancada — passe o cartão ${BK_COR[o.bkIdx]} no leitor ao lado da porta`, 'warn'); this.audio.play('click', { at: [o.x, o.y + 1, o.z] }); break; } this.toggleHouseDoor(o); break;
      case 'arthur': case 'helena': this.missions.openBook(); break;
      case 'bkreader': { const d = this._bkDoor(o); if (!d || d.open || d.bkPend) break; if (this.countAll('bkcard' + o.idx) < 1) { this.ui.toast(`🔒 Acesso negado — precisa do Cartão ${BK_COR[o.idx]} do ${o.name}`, 'warn'); this.audio.play('click', { at: o.reader }); this.audio.play('error', { at: o.reader }); break; } this.player.doAction && this.player.doAction('pickup', () => {}, { faceCam: false, cost: 0 }); this.useCard(o.idx); this.ui.toast(`💳 Cartão ${BK_COR[o.idx]} aceito (o leitor ficou com ele) — a porta do ${o.name} vai abrir`, 'ok'); this.bunkerOpen(d); break; }
      case 'cargo': this.torch.interact(o); break;
      case 'carcut': this.torch.carCut(o); break;
      case 'housebed': this.rest.bedAct(o); break;
      case 'trunk': this.openTrunk(o); break;
      case 'ladder': if (P.anim.busy) return; if (t.top) P.setPosition(o.x, o.y1 - 1.3, o.z); P.grabLadder(o); break;
      case 'vehicle': { const VS = this.vehicles, T = VEH.VTYPES[o.type]; if (this.equip.hand === 'jerrycan' && !this.territory.canOpen(o)) { this.territory.access(o, () => {}); break; } /* trancado: nem o tanque */ if (this.equip.hand === 'jerrycan') { if (this.jerryFuel > 0.2 && o.fuel < T.tank - 0.3) this._startXfer('fill', o); else if (o.fuel > 0.2 && this.jerryFuel < VS.jerryCap() - 0.2) this._startXfer('siphon', o); else this.ui.toast(o.fuel >= T.tank - 0.3 ? 'O tanque já está cheio' : 'O galão está vazio', 'info'); break; }
        if (o.flipped) { if (this.equip.hand === 'jack') this.territory.access(o, () => this._startUnflip(o)); else this.ui.toast('🙃 Capotado: segure o macaco na mão e aperte E para desvirar', 'info'); break; }
        if (!o.jack && VS.atHood(o, this.player.pos) && this.equip.hand !== 'jack') { this.territory.access(o, () => { const open = () => { if (!o.hoodOpen) { o.hoodOpen = true; o._hoodMine = true; this.audio.play('door', { at: VS.hoodPoint(o), vol: 0.9 }); } this.ui.openPanel('vehicle', { v: o }); };
            const close = () => { o.hoodOpen = false; o._hoodMine = false; this.audio.play('door', { at: VS.hoodPoint(o), vol: 0.9 }); this.ui.toast('Capô fechado', 'info'); }; const canGo = VS.drivable(o) && !VS.damaged(o).length;
            const opts = []; if (o.hoodOpen) opts.push(['🔧 Mexer no motor', open], ['⬇ Fechar o capô', close]); else opts.push(['🔧 Abrir o capô', open]); if (canGo) opts.push(['🚗 Entrar no veículo', () => { if (o.hoodOpen) close(); const dr = VS.nearDoor(o, this.player.pos); if (dr && !dr.driver) VS.ride(o, dr.key); else VS.enter(o); }]);
            if (opts.length === 1) opts[0][1](); else this.ui.choose(`🚗 ${VEH.vName(o)}`, opts); }); break; } /* capô: abrir, mexer, FECHAR e também entrar (depois de tirar o macaco a gente costuma estar na frente do carro) */
        if (o.jack) this.territory.access(o, () => this.ui.openPanel('vehicle', { v: o })); else if (VS.drivable(o) && !VS.damaged(o).length) { const dr = VS.nearDoor(o, this.player.pos); if (dr && !dr.driver) this.territory.access(o, () => VS.ride(o, dr.key)); else this.territory.access(o, () => VS.enter(o)); } else if (this.equip.hand === 'jack') this.placeJack(o); else this.territory.access(o, () => VS.enter(o)); /* não dá para dirigir: enter diz exatamente o que falta/está danificado */ break; }
      case 'pump': if (this.equip.hand === 'bottle') { if (!(o.fuel >= 1)) { this.ui.toast('⛽ Bomba vazia', 'warn'); break; } P.doAction('pickup', (n) => { if (n !== 'grab') return; this.inv.remove('bottle', 1); if (this.inv.count('bottle') <= 0) this.equip.hand = null; o.fuel -= 1; this.give('bottle_fuel', 1); this.audio.play('pour', { vol: 0.6 }); }); break; }
        if (this.equip.hand !== 'jerrycan') { this.ui.toast(this.countAll('jerrycan') ? 'Pegue o galão na mão (barra rápida) para encher' : 'Você precisa de um galão de combustível', 'warn'); break; } this._startXfer('pump', o); break;
      case 'carfuel': this._startXfer('car', o); break;
    }
  }
  // ---------- macaco: levanta o carro para trocar/consertar peças; "Finalizar serviço" (TAB → Próximo) baixa e deixa o macaco ao lado ----------
  trunkSlots(v) { return VEH.trunkSlots(v); }
  openTrunk(v) { if (v.type === 'moto' && !v.bag) return this.ui.toast('👜 A moto não tem bolsa — sem ela não leva nada', 'info'); this.territory.access(v, () => { if (!v.trunkOpen) this.vehicles.tripAlarm(v); /* carro com alarme (luz vermelha no painel): abrir o porta-malas dispara */ if (!v.trunkOpen) { v.trunkOpen = true; this.audio.play('door', { at: this.vehicles.trunkPoint(v) }); } this.ui.openPanel('chest', { piece: this.vehicles.trunkBox(v) }); }); }
  closeTrunk(v) { if (!v || !v.trunkOpen) return; v.trunkOpen = false; this.audio.play('door', { at: this.vehicles.trunkPoint(v) }); }
  // desvirar carro capotado: põe o macaco, levanta (barra de progresso) e o macaco volta para a mão
  _startUnflip(v) { if (this.countAll('jack') < 1) return; if (this._unflip) return; this._unflip = { v, t: 0 }; this.audio.play('craft'); this.ui.toast('🔧 Macaco colocado — desvirando…', 'info'); }
  // empurrar veículo (P): encosta, põe as duas mãos e empurra para longe de si; W empurra, P/E/Espaço solta
  _pushStart() { const VS = this.vehicles, P = this.player; if (P.dead || P.fainted > 0 || P.swimming) return; const v = VS.near(P.pos, 3.4); if (!v) return;
    if (!VS.pushable(v)) { this.ui.toast(v.jack ? '🔧 Está no macaco — finalize o serviço antes de empurrar' : v.flipped ? '🙃 Capotado: desvire com o macaco primeiro' : v._netDrv ? 'Outro jogador está usando este veículo' : 'Não dá para empurrar este veículo', 'warn'); return; }
    const c = VS.pushContact(v, P.pos); if (c.gap > 1.3) { this.ui.toast('Encoste no veículo para empurrar', 'info'); return; }
    this._push = { v, c, hand: this.equip.hand }; this.equip.hand = null; v.pdir = c.d; v.pushing = false; P.pushing = true; P.crouch = false;
    this.audio.play('metalHit', { at: VS.toW(v, c.px * 0.8, 0.8, c.pz * 0.8), vol: 0.25 }); this.ui.toast(`🤲 Empurrando ${VEH.vName(v)} pela ${c.side} — W empurra · P solta`, 'info'); }
  _pushEnd() { const J = this._push; if (!J) return; this._push = null; const P = this.player; P.pushing = false; P.pushSpd = 0; J.v.pushing = false; if (J.hand && !this.equip.hand && this.inv.count(J.hand) > 0) this.equip.hand = J.hand; }
  _pushTick(dt, act) { const J = this._push; if (!J) return; const VS = this.vehicles, P = this.player, v = J.v, T = VEH.VTYPES[v.type];
    if (P.dead || P.fainted > 0 || !VS.list.includes(v) || !VS.pushable(v)) return this._pushEnd();
    v.pushing = (act.mz || 0) > 0.3 && (P.stats.stamina ?? 100) > 1; if ((act.mz || 0) > 0.3 && !v.pushing && !J.tired) { J.tired = true; this.ui.toast('😮‍💨 Sem fôlego para empurrar — descanse um pouco', 'warn'); } else if (v.pushing) J.tired = false; const c = J.c; const q = VS.toW(v, c.px, 0, c.pz);
    if (Math.hypot(q[0] - P.pos[0], q[2] - P.pos[2]) > 2.2) return this._pushEnd(); // ficou para trás (carro desceu sozinho, bateu…)
    P.pos[0] = q[0]; P.pos[2] = q[2]; const fw = [Math.sin(v.yaw), Math.cos(v.yaw)], rt = [Math.cos(v.yaw), -Math.sin(v.yaw)]; P.yaw = Math.atan2(rt[0] * c.d[0] + fw[0] * c.d[1], rt[1] * c.d[0] + fw[1] * c.d[1]);
    P.pushSpd = v.pv || 0; if (v.pushing && P.pushSpd > 0.3) { J.st = (J.st || 0) - dt; if (J.st <= 0) { J.st = 0.55; this.audio.play('step', { vol: 0.5 }); } }
    if (v.pushing && P.pushSpd < 0.05) { J.stuck = (J.stuck || 0) + dt; if (J.stuck > 0.8 && !J.tip) { J.tip = true; const miss = T.wheels - v.wheels; this.ui.toast(miss >= 2 ? '🛞 Sem pneus suficientes o carro não roda — só arrasta, pesado demais' : (v.pslope || 0) > 0.15 ? '⛰ Subida íngreme demais para empurrar' : '🧱 Travou em alguma coisa — empurre por outro lado', 'warn'); } } else { J.stuck = 0; J.tip = false; }
    if (v.pushing) { P.stats.stamina = Math.max(0, (P.stats.stamina ?? 100) - dt * (T.moto ? 2 : 4)); } }
  _unflipTick(dt) { const J = this._unflip; if (!J) return; const P = this.player, v = J.v; if (P.dead || !v.flipped || Math.hypot(v.x - P.pos[0], v.z - P.pos[2]) > 5 || this.equip.hand !== 'jack') { this._unflip = null; this.ui.readProgress(null); if (v.flipped) this.ui.toast('Desvirar interrompido', 'warn'); return; }
    J.t += dt; P.vel[0] = P.vel[2] = 0; this.ui.readProgress(Math.min(1, J.t / 4), 'Desvirando com o macaco'); v.roll = Math.PI * (1 - Math.min(1, J.t / 4) * 0.5); if (Math.random() < dt * 3) this.audio.play('unscrew', { at: [v.x, v.y, v.z], vol: 0.6 });
    if (J.t >= 4) { this._unflip = null; this.ui.readProgress(null); this.vehicles.unflip(v); this.audio.play('metalHit', { at: [v.x, v.y, v.z] }); this.ui.toast('✔ Veículo desvirado — o macaco voltou para a sua mão', 'ok'); } }
  placeJack(v) { if (this.countAll('jack') < 1) return; if (this.inv.count('jack') > 0) this.inv.remove('jack', 1); else if (this.equip.hand === 'jack') this.equip.hand = null; if (this.equip.hand === 'jack' && this.countAll('jack') < 1) this.equip.hand = null;
    v.jack = true; this.audio.play('craft'); this.ui.toast(`🔧 Macaco colocado: ${VEH.vName(v)} levantado — aperte E para trocar as peças`, 'ok'); }
  repairPart(v, sl) { if (!v || !sl || !sl.bad) return; if (!v.jack) return this.ui.toast('🔧 Coloque o macaco no carro antes de consertar', 'warn');
    if (sl.key === 'wheels') { const tire = VEH.VTYPES[v.type].tire; if (this.inv.count(tire) > 0) { this.inv.remove(tire, 1); v.bad.flat = Math.max(0, (v.bad.flat || 0) - 1); if (v.flats && v.flats.length) v.flats.shift(); this.audio.play('unscrew'); this.audio.play('craft'); this.ui.toast(`🛞 Pneu trocado (${sl.label})`, 'ok'); return; } } /* trocar o pneu furado por um novo não precisa de habilidade */ if (!this.skills.has('mecanica')) return this.ui.toast('🔒 Consertar peça danificada precisa da habilidade Mecânica (leia o livro de mecânica)', 'warn');
    const cost = sl.key === 'wheels' ? { cloth: 2, scrap: 1 } : { scrap: 3, iron: 1 }; if (!this.inv.has(cost)) return this.ui.toast(`Para consertar precisa de: ${Object.entries(cost).map(([k, n]) => n + '× ' + ITEMS[k].name).join(', ')}`, 'warn');
    this.inv.take ? this.inv.take(cost) : Object.entries(cost).forEach(([k, n]) => this.inv.remove(k, n)); const b = v.bad; if (sl.key === 'engine') b.engine = false; else if (sl.key === 'gear') b.gear = false; else { b.flat = Math.max(0, b.flat - 1); if (v.flats && v.flats.length) v.flats.shift(); }
    this.audio.play('craft'); this.ui.toast(`🔧 ${sl.label} consertado`, 'ok'); }
  finishJack(v) { if (!v || !v.jack) return; v.jack = false; const T = VEH.VTYPES[v.type]; const sd = (T.moto ? 0.9 : T.W / 2 + 0.6); const x = v.x + Math.cos(v.yaw) * sd, z = v.z - Math.sin(v.yaw) * sd; const [gy] = this.physics.ground(x, z, 0.2, v.y + 1, 2);
    this.drops.push({ items: [['jack', 1]], x, y: gy, z, bag: false }); this.audio.play('cloth'); this.ui.toast(`✔ Serviço finalizado — ${VEH.vName(v)} voltou ao chão. O macaco ficou ao lado do carro.`, 'ok'); this.ui.refresh(); }
  // ---------- habilidades e livros ----------
  hasSkillFor(key) { const s = SKILL_OF[key]; return !s || (this.skills && this.skills.has(s)); } /* cada bancada só libera o nível do livro dela (nem o modo fácil do admin pula os livros) */
  skillName(id) { const b = skillBase(id), lv = skillLvl(id); const s = SKILLS.find((q) => q.id === b); return (s ? s.name : b) + (lv > 1 ? ` Nv. ${lv}` : ''); }
  // onde cada livro pode aparecer (pontos de móveis/caixas do local de origem)
  _bookSpots(skill) { skill = skillBase(skill); const w = this.world; const site = (c) => (c.siteId !== undefined ? w.sites[c.siteId] : null); const K = (c) => site(c)?.kind;
    const f = { carpintaria: (c) => K(c) === 'village' || c.furn === 'shelf', medicina: (c) => c.furn === 'hospital', engenharia: (c) => K(c) === 'industry' || K(c) === 'military', mecanica: (c) => K(c) === 'industry',
      eletrica: (c) => K(c) === 'industry' || c.furn === 'shelf', agricultura: (c) => K(c) === 'village' || c.furn === 'kcab', metalurgia: (c) => K(c) === 'industry' || K(c) === 'military', costura: (c) => c.furn === 'wardrobe', eletronica: (c) => K(c) === 'lab' || c.furn === 'milcontainer' }[skill];
    const out = []; w.crateSpots.forEach((c, i) => { if (f && f(c) && !c.toxic) out.push(i); }); return out; }
  _placeBook(b, avoidSite) { const cand = this._bookSpots(b.skill); const sp = this.world.crateSpots; let pool = cand.filter((i) => sp[i].siteId !== avoidSite && !(this.books || []).some((o) => o !== b && !o.taken && sp[o.spot] && sp[o.spot].siteId === sp[i].siteId)); if (!pool.length) pool = cand;
    b.spot = pool.length ? pool[Math.floor(Math.random() * pool.length)] : -1; this._bookPos(b); }
  _bookPos(b) { const c = this.world.crateSpots[b.spot]; if (!c) { b.x = 1e9; return; } const fw = [Math.sin(c.rot), Math.cos(c.rot)]; b.x = c.x + fw[0] * 0.55; b.z = c.z + fw[1] * 0.55; b.y = (c.yFix ? c.y : this.world.height(c.x, c.z)) - 0.08; b.rot = c.rot + 0.4; }
  _initBooks(saved) { this.books = []; for (const s of SKILLS) for (const k of [s.id, s.id + '2', s.id + '3']) this.books.push({ skill: k, spot: -1, taken: false, regrowAt: 0 });
    if (saved) for (const [sk, spot, taken, at] of saved) { const b = this.books.find((q) => q.skill === sk); if (b) { b.spot = spot; b.taken = !!taken; b.regrowAt = at; this._bookPos(b); } }
    for (const b of this.books) if (b.spot < 0) this._placeBook(b); }
  _updateBooks() { const day = this.env.day; for (const b of this.books || []) if (b.taken && day >= b.regrowAt) { const old = this.world.crateSpots[b.spot]; b.taken = false; this._placeBook(b, old && old.siteId); } }
  // baús e armazenamentos: E rápido abre; segurando E aparecem as opções (abrir, mudar o nome)
  _chestE(p) { if (this._eAlt) return; const open = () => this.territory.access(p, () => { this.ui.openPanel('chest', { piece: p }); this.audio.play('door'); });
    this._eAlt = { o: p, t: 0, tap: open, hold: () => { const nm = (p.data && p.data.name) || PIECES[p.type].name; const opts = [['📂 Abrir', open]]; if (CHESTS[p.type]) { opts.push(['🫴 Pegar e carregar', () => this._chestPick(p)]); const v = this._chestCar(p); if (v) opts.push([`🚗 Arrastar para o ${v.type === 'pickup' ? 'caçamba' : 'porta-malas'} do ${VEH.vName(v)}`, () => this._chestDrag(p, v)]); }
      this.ui.choose(`📦 ${nm}`, [...opts, ['✏️ Mudar o nome', () => this.territory.access(p, () => this.ui.askText('Nome do armazenamento', p.data && p.data.name, (v) => { p.data = p.data || {}; p.data.name = v || undefined; if (!v) delete p.data.name; this.audio.play('click'); this.ui.toast(v ? `✏️ Agora se chama “${v}”` : 'Nome removido', 'ok'); this.net && this.net.onBuild && this.net.onBuild('data', p); this.saveGame && this.saveGame(false); }))]]); } }; }
  // ===== carregar baú (com o que tem dentro) =====
  chestKg(c) { let kg = CHEST_KG[c.type] || 12; for (const s of c.items || []) if (s) kg += itemKg(s[0] || s.id) * (s[1] || s.qty || 1); return kg; }
  _chestCar(p) { const VS = this.vehicles; let best = null, bd = 9; for (const v of VS.list) { if (v.type === 'moto' || v.wrecked || v.sunk || v.sinkT !== undefined) continue; const d = Math.hypot(v.x - p.x, v.z - p.z); if (d < bd) { bd = d; best = v; } } return best; }
  _chestsIn(v) { return (v.bags || []).filter((b) => b.chest).length; }
  _chestPick(p) { const P = this.player; if (this.carryBox) return this.ui.toast('Você já está carregando um baú', 'warn'); if (this.equip.handPack) return this.ui.toast('Suas mãos estão com uma mochila', 'warn'); if (P.anim.busy || P.swimming) return;
    this.territory.access(p, () => { if (!this.build.pieces.includes(p)) return; P.yaw = Math.atan2(p.x - P.pos[0], p.z - P.pos[2]); const kg = this.chestKg(p);
      if (kg > CHEST_LIFT_KG) { P.anim.playAction(P.clips.boxLiftFail, { fadeIn: 0.12, fadeOut: 0.25 }); P.fullBodyAction = true; P.locked = 2.0; this.audio.play('groan', { vol: 0.7 }); setTimeout(() => this.ui.toast('este baú está muito pesado, impossivel carregar!', 'warn'), 1500); return; }
      P.anim.playAction(P.clips.boxLift, { fadeIn: 0.1, fadeOut: 0.2 }); P.fullBodyAction = true; P.locked = 1.1; const items = p.items, data = p.data; p.items = null; this.build.remove(p, false);
      this.carryBox = { type: p.type, items: items || [], data: data || null }; this._boxHand = this.equip.hand; this.equip.hand = null; P.carryBox = p.type; this.audio.play('cloth');
      this.ui.toast(`📦 Carregando o baú (${Math.round(kg)} kg) — só dá para andar · E põe no chão${this._chestCar({ x: P.pos[0], z: P.pos[2] }) ? ' · perto do carro: E no porta-malas guarda' : ''}`, 'info'); this.saveGame && this.saveGame(false); }); }
  // pôr no chão na frente (não pode no território dos outros nem em cima de algo)
  _chestPut(force) { const c = this.carryBox; if (!c) return false; const P = this.player, f = [Math.sin(P.yaw), Math.cos(P.yaw)]; let x = P.pos[0] + f[0] * 0.95, z = P.pos[2] + f[1] * 0.95; const y = this.physics.ground(x, z, 0.3, P.pos[1] + 0.8, 1.5)[0];
    if (!force) { if (this.struct && this.struct.foreignFlagNear(x, z, STR.FLAG_R)) { this.ui.toast('Território de outro jogador — o baú não pode ficar aqui', 'warn'); return false; } if (this.world.height(x, z) < WATER - 0.3) { this.ui.toast('Não dá para pôr o baú na água', 'warn'); return false; }
      if (this.build._shapes(c.type, x, y, z, P.yaw).some((s) => this.physics.overlaps(s, () => false))) { this.ui.toast('Sem espaço aqui para pôr o baú', 'warn'); return false; } }
    else { x = P.pos[0]; z = P.pos[2]; }
    this.build.add({ type: c.type, x, y: force ? this.physics.ground(x, z, 0.3, P.pos[1] + 0.8, 1.5)[0] : y, z, rot: P.yaw, items: c.items, data: c.data }); this._boxEnd(); if (!force) { P.anim.playAction(P.clips.boxDrop, { fadeIn: 0.08, fadeOut: 0.2 }); P.fullBodyAction = true; P.locked = 0.8; } this.audio.play('land', { vol: 0.6 }); this.saveGame && this.saveGame(false); return true; }
  get BOX_HOLD() { return BOX_HOLD; }
  _boxCar() { const VS = this.vehicles, P = this.player; const v = VS.nearTrunk(P.pos, P.yaw) || VS.near(P.pos, 3.2); return v && v.type !== 'moto' && !v.wrecked && !v.sunk ? v : null; }
  _boxEnd() { this.carryBox = null; this.player.carryBox = null; if (this._boxHand && !this.equip.hand && this.countAll(this._boxHand) > 0) this.equip.hand = this._boxHand; this._boxHand = null; }
  // guardar no porta-malas do carro (cabe mesmo cheio de loot; até 2 baús por carro)
  _chestToCar(v, c) { if (this._chestsIn(v) >= 2) { this.ui.toast('Já tem 2 baús neste carro', 'warn'); return false; } (v.bags || (v.bags = [])).push({ id: c.type, chest: 1, bag: c.items || [], data: c.data || null }); this.audio.play('metalHit', { at: [v.x, v.y + 0.6, v.z], vol: 0.35 }); this.ui.toast(`📦 Baú guardado no ${VEH.vName(v)}`, 'ok'); return true; }
  // baú pesado demais mas com carro perto: arrasta até o carro (vale mesmo cheio de loot)
  _chestDrag(p, v) { if (this.carryBox || this._drag) return; if (this._chestsIn(v) >= 2) return this.ui.toast('Já tem 2 baús neste carro', 'warn'); this.territory.access(p, () => { this._drag = { p, v, t: 0 }; this.player.pushing = true; this.player.pushSpd = 0.5; this.audio.play('land', { at: [p.x, p.y, p.z], vol: 0.6 }); }); }
  _dragTick(dt) { const J = this._drag; if (!J) return; const P = this.player, { p, v } = J; J.t += dt; this.ui.readProgress(Math.min(1, J.t / 3), 'Arrastando o baú até o carro');
    if (P.dead || !this.build.pieces.includes(p) || Math.hypot(p.x - P.pos[0], p.z - P.pos[2]) > 3.5 || !this.vehicles.list.includes(v)) { this._drag = null; P.pushing = false; this.ui.readProgress(null); return; }
    if (J.t < 3) return; this._drag = null; P.pushing = false; this.ui.readProgress(null); if (this._chestToCar(v, { type: p.type, items: p.items, data: p.data })) { p.items = null; this.build.remove(p, false); this.saveGame && this.saveGame(false); } }
  // tirar do porta-malas: na mão (se aguentar o peso) ou no chão ao lado do carro
  chestFromCar(v, k, hand) { const b = v && v.bags && v.bags[k]; if (!b || !b.chest) return; const P = this.player, c = { type: b.id, items: b.bag, data: b.data };
    if (hand) { if (this.carryBox || this.equip.handPack) return this.ui.toast('Suas mãos já estão ocupadas', 'warn'); const kg = this.chestKg(c); if (kg > CHEST_LIFT_KG) { P.anim.playAction(P.clips.boxLiftFail, { fadeIn: 0.12, fadeOut: 0.25 }); P.fullBodyAction = true; P.locked = 2.0; this.ui.closePanels(); setTimeout(() => this.ui.toast('este baú está muito pesado, impossivel carregar!', 'warn'), 1500); return; }
      v.bags.splice(k, 1); this.carryBox = c; this._boxHand = this.equip.hand; this.equip.hand = null; P.carryBox = c.type; P.anim.playAction(P.clips.boxLift, { fadeIn: 0.1, fadeOut: 0.2 }); P.fullBodyAction = true; P.locked = 1.1; this.ui.closePanels(); this.ui.toast(`📦 Carregando o baú (${Math.round(kg)} kg) — E põe no chão`, 'info'); return; }
    const T = VEH.VTYPES[v.type]; for (const sx of [-1, 1, 0]) { const q = this.vehicles.toW(v, sx * (T.W / 2 + 0.9), 0, sx ? -T.L * 0.3 : -(T.L / 2 + 1.0)); const y = this.physics.ground(q[0], q[2], 0.3, v.y + 1.5, 3)[0]; if (sx && this.build._shapes(c.type, q[0], y, q[2], v.yaw).some((s) => this.physics.overlaps(s, () => false))) continue;
      v.bags.splice(k, 1); this.build.add({ type: c.type, x: q[0], y, z: q[2], rot: v.yaw, items: c.items, data: c.data }); this.audio.play('land', { at: q, vol: 0.6 }); this.ui.closePanels(); this.ui.toast('📦 Baú tirado do carro e posto no chão', 'ok'); this.saveGame && this.saveGame(false); return; } }
  readBook(i) { const s = this.inv.slots[i]; if (!s) return; const it = ITEMS[s.id]; if (it.type !== 'book') return; const P = this.player;
    if (this.skills.has(it.skill)) return this.ui.toast(`Você já sabe ${this.skillName(it.skill)}.`, 'info');
    { const lv = skillLvl(it.skill), base = skillBase(it.skill); if (lv > 1 && !this.skills.has(lv === 2 ? base : base + '2')) return this.ui.toast(`📕 Leia primeiro o livro de ${this.skillName(lv === 2 ? base : base + '2')} — não dá para pular de nível`, 'warn'); }
    if (P.dead || P.swimming || P.anim.busy || this._reading) return; this.ui.closePanels(true); this.onPanelClosed && this.onPanelClosed();
    const id = s.id; const T = 5.2; this._reading = { id, skill: it.skill, t: 0, T }; P.prop = 'book:' + skillBase(it.skill);
    const ok = P.doAction('read', (n) => { if (n === 'page') this.audio.play('page'); }, { onEnd: () => { const R = this._reading; this._reading = null; P.prop = null; this.ui.readProgress(null); if (!R) return;
        if (R.t < R.T * 0.9) { this.ui.toast('Leitura interrompida', 'warn'); return; }
        if (this.inv.count(R.id) < 1) return; this.inv.remove(R.id, 1); this.skills.add(R.skill); this.audio.play('skill', { vol: 0.9 }); this.ui.toast(`📖 Habilidade desbloqueada: <b>${this.skillName(R.skill)}</b>`, 'ok'); this.saveGame(false); } });
    if (!ok) { this._reading = null; P.prop = null; } }
  // canteiro elevado: frutas crescem em ~1/4 de dia (dia+noite = 55 min reais)
  _clock() { return this.env.day + this.env.time; }
  // ---------- combustível: abastecer, retirar (veículos e carros abandonados) e encher nas bombas ----------
  _jerryF() { const P = this.player, v = this.vehicles.near(P.pos, 2.6), cap = this.vehicles.jerryCap();
    if (v && this.vehicles.complete(v) && !this._xfer && this.equip.hand !== 'jerrycan') return this.ui.openPanel('vehicle', { v });
    if (v && v.fuel > 0.2 && this.jerryFuel < cap - 0.2) return this._startXfer('siphon', v);
    const q = this.vehicles.nearPump(P.pos); if (q) return this._startXfer('pump', q);
    for (const c of this.physics.query(P.pos[0], P.pos[2], 3)) if (c.car && !c.car.fuelTaken && this.physics.insideXZ(c, P.pos[0], P.pos[2], 1.5)) return this._startXfer('car', c.car);
    this.ui.toast(v ? (v.fuel <= 0.2 ? 'Esse veículo está sem combustível' : 'O galão já está cheio') : 'Chegue perto de um veículo ou de uma bomba de combustível', 'info'); }
  _startXfer(kind, o) { const P = this.player, VS = this.vehicles, cap = VS.jerryCap(); if (this._xfer || P.anim.busy) return; if (!this.countAll('jerrycan')) return this.ui.toast('Você precisa de um galão de combustível', 'warn');
    let amt = 0, tank = 0, tankMax = 0, label = '';
    if (kind === 'fill') { const T = VEH.VTYPES[o.type]; amt = Math.min(this.jerryFuel, T.tank - o.fuel); tank = o.fuel; tankMax = T.tank; label = `Abastecendo ${VEH.vName(o)}`; }
    else if (kind === 'siphon') { const T = VEH.VTYPES[o.type]; amt = Math.min(cap - this.jerryFuel, o.fuel * (0.35 + Math.random() * 0.65)); tank = o.fuel; tankMax = T.tank; label = `Retirando combustível de ${VEH.vName(o)}`; }
    else if (kind === 'pump') { amt = Math.min(o.fuel, cap - this.jerryFuel); tank = o.fuel; tankMax = Math.max(o.fuel, 300); label = 'Enchendo o galão na bomba'; if (o.fuel < 0.5) return this.ui.toast('⛽ A bomba está seca', 'warn'); }
    else if (kind === 'car') { o.fuelTaken = true; const got = Math.random() < 0.3 ? 0 : 1 + Math.random() * 9; amt = Math.min(cap - this.jerryFuel, got); tank = got; tankMax = 50; label = 'Retirando combustível do carro abandonado'; if (amt <= 0.05) { this.audio.play('click'); return this.ui.toast('O tanque desse carro está seco', 'info'); } }
    if (amt <= 0.05) return this.ui.toast(kind === 'fill' ? 'Nada para abastecer' : 'O galão já está cheio', 'info');
    const T = Math.min(6, 2.2 + amt * 0.18); this._xfer = { kind, o, amt, done: 0, T, t: 0, tank, tankMax, label };
    P.doAction('pour', null, { speed: 3.0 / T, onEnd: () => { const X = this._xfer; if (X) this._finishXfer(X); } });
    this.audio.play('pour', { at: P.pos }); }
  _updateXfer(dt) { const X = this._xfer; X.t += dt; const k = Math.min(1, X.t / X.T); const want = X.amt * k, d = want - X.done; X.done = want; this._applyXfer(X, d);
    const cap = this.vehicles.jerryCap(); const tk = X.kind === 'fill' ? X.o.fuel : X.kind === 'siphon' ? X.o.fuel : X.kind === 'pump' ? X.o.fuel : Math.max(0, X.tank - X.done);
    this.ui.fuelBars({ label: X.label, can: this.jerryFuel, canMax: cap, tank: tk, tankMax: X.tankMax, tankLabel: X.kind === 'pump' ? 'Bomba' : 'Tanque' }); if (Math.random() < dt * 3) this.audio.play('pour', { at: this.player.pos, vol: 0.5 });
    if (k >= 1 || this.player.dead) this._finishXfer(X); }
  _applyXfer(X, d) { if (d <= 0) return; if (X.kind === 'fill') { this.jerryFuel -= d; X.o.fuel += d; } else if (X.kind === 'siphon' || X.kind === 'pump') { this.jerryFuel += d; X.o.fuel -= d; } else this.jerryFuel += d; }
  _finishXfer(X) { if (this._xfer !== X) return; this._applyXfer(X, X.amt - X.done); X.done = X.amt; this._xfer = null; this.ui.fuelBars(null); this.jerryFuel = Math.max(0, Math.min(this.jerryFuel, this.vehicles.jerryCap()));
    const L = X.amt.toFixed(1); this.ui.toast(X.kind === 'fill' ? `⛽ +${L} L no ${VEH.vName(X.o)}` : `⛽ +${L} L no galão (${this.jerryFuel.toFixed(1)} L)`, 'ok'); }
  // portas das casas: abre/fecha com E (não fecha em cima do jogador)
  // porta do bunker: leitor de cartão → alarme → porta de aço abre devagar (com o aviso tocando)
  _bkDoor(b) { let f = null; this.stream.forEachDoor((d) => { if (d.bkIdx === b.idx) f = d; }); return f; }
  _bkInside(d) { const b = (this.world.bunk2 || [])[d.bkIdx]; if (!b) return false; const P = this.player.pos; const sh = b.shafts && b.shafts[0]; if (!sh) return false; return Math.hypot(P[0] - sh[0], P[2] - sh[1]) < Math.hypot(d.x - sh[0], d.z - sh[1]) - 0.6 || P[1] < d.y - 1.5; }
  bunkerOpen(d) { if (d.open || d.bkPend) return; const b = (this.world.bunk2 || [])[d.bkIdx]; d.bkPend = this.env.elapsed + 3.9; (this._bkPendSet || (this._bkPendSet = new Set())).add(d); this.audio.play('bunker_alarme', { at: (b && b.reader) || [d.x, d.y + 1.5, d.z], max: 90 }); this.noise([d.x, d.y, d.z], 40, 'alarme'); }
  _bkDoorTick(d) { if (!d.bkPend || this.env.elapsed < d.bkPend) return; d.bkPend = 0; const P = this.player; if (this.physics.insideXZ(d.colO, P.pos[0], P.pos[2], 0.36)) { const nx = Math.sin(d.yawO), nz = Math.cos(d.yawO), sd = (P.pos[0] - d.colO.x) * nx + (P.pos[2] - d.colO.z) * nz >= 0 ? 1 : -1; P.pos[0] += nx * sd * 0.8; P.pos[2] += nz * sd * 0.8; }
    d.open = true; d.colC.ghost = true; d.colO.ghost = false; this.openDoors.add(d.id); const at = [d.x, d.y + 1.5, d.z]; this.audio.play('bunker_porta', { at, max: 90 }); this.audio.play('bunker_aviso', { at, max: 110, vol: 0.8 }); this.noise(at, 60, 'porta do bunker'); d.bkCloseAt = this.env.elapsed + 5.2 + 8; (this._bkOpenSet || (this._bkOpenSet = new Set())).add(d); }
  /* a porta do bunker fecha sozinha 8 s depois de terminar de abrir (espera se tiver alguém no caminho) */
  _bkCloseTick(d) { if (!d.open) { d.bkCloseAt = 0; return; } if (!d.bkCloseAt || this.env.elapsed < d.bkCloseAt) return; const P = this.player, ph = this.physics;
    const blk = ph.insideXZ(d.colC, P.pos[0], P.pos[2], 0.4) || this.creatures.list.some((c) => !c.dead && Math.abs(c.pos[0] - d.x) < 4 && Math.abs(c.pos[2] - d.z) < 4 && ph.insideXZ(d.colC, c.pos[0], c.pos[2], 0.4)); if (blk) { d.bkCloseAt = this.env.elapsed + 1; return; }
    d.bkCloseAt = 0; d.open = false; d.colC.ghost = false; d.colO.ghost = true; this.openDoors.delete(d.id); const at = [d.x, d.y + 1.5, d.z]; this.audio.play('bunker_porta', { at, max: 90 }); this.noise(at, 40, 'porta do bunker'); if (this.net && this.net.active && this.net.sendDoor) this.net.sendDoor(d); }
  toggleHouseDoor(d) { const P = this.player; const want = !d.open;
    if (!want && this.physics.insideXZ(d.colC, P.pos[0], P.pos[2], 0.36)) { this.ui.toast('Saia da frente da porta para fechar', 'info'); return; }
    if (want && this.physics.insideXZ(d.colO, P.pos[0], P.pos[2], 0.36)) { this.ui.toast('Saia da frente da porta para abrir', 'info'); return; }
    d.open = want; d.colC.ghost = want; d.colO.ghost = !want; if (want) this.openDoors.add(d.id); else this.openDoors.delete(d.id); this.audio.play(d.bunker ? 'bunker_porta' : 'door', { at: [d.x, d.y + 1, d.z], max: 90 }); }
  _usePiece(p) {
    if (PIECES[p.type] && PIECES[p.type].bench) { this.ui.openPanel('inv', { tab: 'craft', at: p.type, bench: p }); this.audio.play('cloth', { vol: 0.5 }); return; }
    if (CHESTS[p.type] && CHESTS[p.type].deco) { this._chestE(p); return; }
    if (p.data && PIECES[p.type] && PIECES[p.type].power && (PIECES[p.type].power !== 'door' || this.power.wiring)) { const W = this.power.wiring;
      if (!W && (p.type === 'eswitch' || p.type === 'ebutton')) { if (!this._eAlt) this._eAlt = { o: p, t: 0, tap: () => this.territory.access(p, () => this.power.press(p)), hold: () => { this.ui.openPanel('power', { piece: p }); this.audio.play('door', { vol: 0.4 }); } }; return; }
      if (W) { if (W.from === p) this.power.cancelWire('Ligação de fio cancelada'); else if (this.power.connect(W.from, p)) this.power.wiring = null; return; } this.ui.openPanel('power', { piece: p }); this.audio.play('door', { vol: 0.4 }); return; }
    switch (p.type) {
      case 'campfire': FIRE.fireData(p); this.ui.openPanel('fire', { piece: p }); this.audio.play('cloth', { vol: 0.5 }); break;
      case 's_window': case 's_doorway': if (p.data && p.data.empty) { this.installInHole(p); break; } if (p.type === 's_window') { this.territory.access(p, () => this.build.toggleDoor(p)); break; } // fallthrough
      case 'wallgate': case 'door': case 's_hatch': case 's_fhatch': if (p.data && p.data.blown) { this.ui.toast('💥 A porta foi arrancada pela explosão — o vão ficou aberto', 'info'); break; } if (p.open) this.build.toggleDoor(p); else this.territory.access(p, () => this.build.toggleDoor(p)); break;
      case 'flag': { const r = this.territory.daysLeft(p); this.ui.toast(`📡 Territoritek: área de construção de 32 m. ${r.cab ? (Object.keys(r.need).length ? `Manutenção: ${isFinite(r.days) ? r.days.toFixed(1) + ' dia(s)' : 'ok'}` : 'Sem construções para manter') : 'Sem Armário de território: as construções vão perder vida'}`, 'info'); break; }
      case 'planter': this._usePlanter(p); break;
      case 'collector': this._useCollector(p); break;
      case 'composter': this._useComposter(p); break;
      case 'chest': case 'chest_wi': case 'chest_iron': case 'cabinet': this._chestE(p); break;
      case 'bench': case 'bench_mech': case 'bench_guns': this.ui.openPanel('inv', { tab: 'craft', at: p.type, bench: p }); this.audio.play('cloth', { vol: 0.5 }); break;
      case 'furnace': this.furnace.open(p); break;
      case 'tent': case 'shelter': case 'bed': this.sleep(p); break;
    }
  }
  // ---------- barulho: robôs e NPCs no raio ouvem e vão ver (src = quem fez o barulho, se não foi o jogador) ----------
  // ---------- cover: F perto de parede, carro, pedra, árvore… o personagem se encosta abaixado; F de novo (ou afastar) sai ----------
  // abrigado da chuva: dentro de prédio/casa, caverna ou com telhado/teto em cima (construção, toldo, ponte)
  // jogador debaixo de teto (casa, construção, bunker): quem está fora olhando de cima não enxerga através do telhado
  roofBlocks(from) { const P = this.player; if (!this._shP) return false; if (from[1] < P.pos[1] + 2.3) return false; return !this.sheltered(from); }
  sheltered(p) { if (this.world.caveAt(p[0], p[2])) return true; if (this.world.bunkerAt && this.world.bunkerAt(p[0], p[1] + 0.5, p[2])) return true; if (this._bldAt(p[0], p[2])) return true;
    for (const c of this.physics.query(p[0], p[2], 0.3)) { if (c.ghost || c.tree || c.creature || c.player) continue; if (c.y0 > p[1] + 1.7 && c.y0 < p[1] + 14 && this.physics.insideXZ(c, p[0], p[2], 0)) return true; } return false; }
  _coverProbe() { const P = this.player, ph = this.physics; const y = P.pos[1]; let best = null;
    for (let k = -4; k <= 4; k++) { const a = P.yaw + k * 0.35, dx = Math.sin(a), dz = Math.cos(a); const e = [P.pos[0], y + 0.6, P.pos[2]], f = [P.pos[0] + dx * 1.3, y + 0.6, P.pos[2] + dz * 1.3];
      const t = ph.rayFree(e, f, 0.02, null); if (t < 1) { const d = t * 1.3; if (!best || d < best.d) best = { d, dx, dz }; } }
    return best && best.d < 1.15 ? best : null; }
  _coverStep(act, dt) { const P = this.player; if (P.dead || P.swimming || P.climb || P.ladder || this.vehicles?.driving || this.ui.anyOpen) { if (P.inCover) P.inCover = null; return; }
    const grenadeInHand = this.equip.hand && GREN[this.equip.hand];
    if (false && act.pin && !grenadeInHand && this.equip.hand !== 'c4_remote') { /* F não agacha/esconde mais: F fica só para o controle do C4, pino da granada e rádio */ if (P.inCover) { P.inCover = null; P.crouch = false; this.ui.toast('Saiu do cover', 'info'); } else { const c = this._coverProbe(); if (!c) this.ui.toast('Nada para se esconder aqui — chegue perto de uma parede, carro, pedra ou árvore e aperte F', 'info'); else { P.inCover = { nx: -c.dx, nz: -c.dz }; P.crouch = true; this.audio.play('cloth', { vol: 0.6 }); this.ui.toast('🛡️ No cover — F ou se afaste para sair', 'ok'); } } }
    if (P.inCover) { const C = P.inCover; this._covT = (this._covT || 0) - dt; if (this._covT <= 0) { this._covT = 0.25; const c = this._coverProbe(); if (!c) { P.inCover = null; return; } C.nx = -c.dx; C.nz = -c.dz; }
      if (!P.crouch) P.crouch = true; const away = P.vel[0] * C.nx + P.vel[2] * C.nz; if (away > 1.6) { P.inCover = null; } } }
  noise(pos, radius, kind, src) { if (kind === 'impacto') { if (this.netClient) { if (this.net.active) this.net.send({ t: 'noise', p: pos.map((v) => +v.toFixed(1)), r: radius, k: kind }); return; } this.creatures.investigate(pos, radius); this.npcs.hear(pos, radius * 0.8); return; } /* objeto jogado: chama atenção para o lugar do impacto (não para você) */ if (!src && this.player && this.player.invis) return; /* invisível: ninguém escuta você */ if (this.netClient) { if (radius >= 8 && this.net.active) { const t = this.env.elapsed; if (radius >= 30 || !this._nzT || t - this._nzT > 0.5) { this._nzT = t; this.net.send({ t: 'noise', p: pos.map((v) => +v.toFixed(1)), r: radius, k: kind }); } } return; } if (kind === 'tiro' || radius >= 60) this.creatures.reedScare && this.creatures.reedScare(pos, radius >= 100 ? 'boom' : 'tiro', kind === 'tiro' && !src && this.cam ? (() => { const f = this.cam.forward(); return [f[0], 0, f[1]]; })() : null); /* patos do junco */ if (!src || src === 'horn') this.creatures.hearShot(pos, radius * (kind === 'passo' ? 1 : 0.9)); this.npcs.hear(pos, radius); if (radius >= 40 && this.convoys && (!src || !src.convoy)) this.convoys.hear(pos, radius); }
  // ---------- corpo de NPC: revistar (arma e munição) ou picotar com faca/machado (sobram mochila, roupas, armas, carne e ossos) ----------
  _useHumanCorpse(c) { const P = this.player, blade = this.equip.hand && ['knife', 'axe'].includes(ITEMS[this.equip.hand].tool);
    if (!blade) { if (c.searched) { this.ui.toast('Você já revistou esse corpo — com faca ou machado dá para picotar', 'info'); return; } P.doAction('pickup', (n) => { if (n !== 'grab') return; c.searched = true; this.net.onLoot(c, false, true); const L = c.loadout || {}; let got = 0; for (const [id, q] of [...(L.weapon || []), ...(L.misc || [])]) { if (!ITEMS[id]) continue; const kb = this._backFirst(id, q); const k = kb < q ? this.inv.add(id, q - kb) : 0; if (kb + k < q) this.dropNear([[id, q - kb - k]]); got += kb + k > 0 ? 1 : 0; } if (L.weapon) L.weapon = []; if (L.misc) L.misc = []; this.audio.play('pickup'); this.ui.toast(got ? '🔎 Corpo revistado' : 'Nada de útil', 'ok'); }); return; }
    if (this._butcher) return; this._butcher = { c, t: 0, T: 6, hit: 0 }; this.ui.toast('🔪 Picotando o corpo… (fique perto)', 'info'); }
  // animal estripado: carne, ossos e couro caem no chão em montinhos (o jogador pega um por um)
  _gutDrop(c) { if (c.looted) return; c.looted = true; this.net.onLoot(c, true); const d = c.def, gy = this.world.height(c.pos[0], c.pos[2]); const out = {};
    for (const [id, a, b] of d.loot || []) { const n = a + Math.floor(Math.random() * (b - a + 1)); if (n > 0 && ITEMS[id]) out[id] = (out[id] || 0) + n; }
    for (const [id, p] of d.lootChance || []) if (Math.random() < p && ITEMS[id]) out[id] = (out[id] || 0) + 1; if (c.extraLoot) for (const [id, n] of c.extraLoot) out[id] = (out[id] || 0) + n;
    if (!d.small && !out.bone && ITEMS.bone) out.bone = 1 + Math.floor(Math.random() * (d.scale > 1.2 || d.hp > 60 ? 4 : 2));
    const groups = [[], [], []]; for (const [id, n] of Object.entries(out)) groups[/meat|fat|egg/.test(id) ? 0 : id === 'bone' ? 1 : 2].push([id, n]);
    groups.forEach((items, k) => { if (!items.length) return; const a = (c.yaw || 0) + k * 2.1; this.drops.push({ items, x: c.pos[0] + Math.sin(a) * 0.6, y: gy, z: c.pos[2] + Math.cos(a) * 0.6, look: k === 0 ? 'meat' : k === 1 ? 'bone' : 'cloth', rot: Math.random() * 6 }); });
    this.creatures.remove(c); this.audio.play('butcher', { at: c.pos }); this.fx.burst([c.pos[0], gy + 0.3, c.pos[2]], 20, [0.55, 0.04, 0.04], 2.5, 0.6, 0.05); this.ui.toast(`🥩 ${d.name} estripado: carne, ossos e couro ficaram no chão — pegue com E`, 'ok'); }
  sharpInHand() { const it = this.equip.hand && ITEMS[this.equip.hand]; return !!(it && (it.tool === 'knife' || it.tool === 'axe' || it.sharp)); }
  // carcaça de robô + maçarico: corta por uns segundos e solta sucata e circuitos (única fonte de sucata dos robôs)
  carryCap() { return this.prog ? this.prog.carryCap() : CARRY_KG; }
  // sono no zero fora da cama: cai e dorme no chão sozinho; acorda com menos vida, fome e sede, e o sono só um pouco melhor
  _sleepCollapse(dt) { const P = this.player, s = P.stats; if (this._ko && !(P.fainted > 0) && !P.dead) { this._ko = false; s.hp = Math.max(5, s.hp - 15); s.hunger = Math.max(0, s.hunger - 15); s.thirst = Math.max(0, s.thirst - 18); s.energy = Math.max(s.energy, 30); this.env.time = (this.env.time + 2 / 24) % 1; this.ui.toast('😵 Você acordou no chão: dormiu de exaustão. Vida, fome e sede caíram — procure uma cama.', 'warn'); }
    if (s.energy > 0 || P.sleeping || P.fainted > 0 || P.dead || P.swimming || (this.vehicles && (this.vehicles.driving || this.vehicles.riding)) || this.admin && this.admin.on && this.admin.on.vital) return;
    this._ko = true; this.faintPlayer(25, '😴 O sono bateu e você apagou ali mesmo…', true); }
  _lampPitch() { const c = this.cam; return Math.max(-0.6, Math.min(0.5, -(c.pitch || 0) * 0.9 + 0.1)); }
  // feixe da lanterna: sai da mão na direção do personagem (inclinação da câmera) e para no que bater (máx. 28 m)
  _lampBeam() { const P = this.player, hp = P.handWorldPos(), pt = this._lampPitch(); const d = [Math.sin(P.yaw) * Math.cos(pt), Math.sin(pt), Math.cos(P.yaw) * Math.cos(pt)]; const MAX = 28; const end = [hp[0] + d[0] * MAX, hp[1] + d[1] * MAX, hp[2] + d[2] * MAX];
    let len = MAX * this.physics.rayFree(hp, end, 0.05, null); for (let t = 1; t < len; t += 1) { if (hp[1] + d[1] * t < this.world.height(hp[0] + d[0] * t, hp[2] + d[2] * t)) { len = t; break; } } return { o: hp, d, len: Math.max(0.6, len) }; }
  _startSalvage(c) { if (this._salv) { this._salv = null; if (this.torch) { this.torch.extJob = false; this.player.torchPose = false; this.player.torchAim = null; } this.ui.readProgress(null); return; } if (this.torch && this.torch.fuel <= 0) return this.ui.toast('Sem gás no maçarico — aperte R para trocar o cilindro', 'warn'); const big = (c.def.hp || 0) >= 150 || (c.def.scale || 1) >= 1.4; this._salv = { c, t: 0, T: big ? 9 : 5, big }; this.ui.toast('🔥 Cortando a carcaça do robô… (fique perto)', 'info'); }
  _updateSalvage(dt) { const S = this._salv; if (!S) return; const P = this.player, c = S.c, T = this.torch; const stop = (m) => { this._salv = null; if (T) T.extJob = false; P.torchPose = false; P.torchAim = null; this.ui.readProgress(null); if (m) this.ui.toast(m, 'warn'); };
    if (P.dead || !this.creatures.list.includes(c) || Math.hypot(c.pos[0] - P.pos[0], c.pos[2] - P.pos[2]) > 3.5 || this.equip.hand !== 'blowtorch') return stop('Corte interrompido');
    if (T && T.fuel <= 0) return stop('Acabou o gás do maçarico'); if (T) T.extJob = true; P.vel[0] = P.vel[2] = 0; P.yaw = Math.atan2(c.pos[0] - P.pos[0], c.pos[2] - P.pos[2]);
    if (T && !T.lit()) return; S.t += dt; if (T) T.fuel = Math.max(0, T.fuel - 1.2 * dt); const at = [c.pos[0] + Math.sin(S.t * 1.7) * 0.4, c.pos[1] + 0.4 + Math.sin(S.t * 2.3) * 0.2, c.pos[2] + Math.cos(S.t * 1.3) * 0.4]; P.torchPose = true; P.torchAim = at; if (T) T._flame(dt, at, true);
    if ((S.mt = (S.mt || 0) - dt) <= 0) { S.mt = 1.1 + Math.random(); this.audio.play('metalHit', { at, vol: 0.55, rate: 0.6 + Math.random() * 0.2 }); }
    this.ui.readProgress(Math.min(1, S.t / S.T), 'Cortando a carcaça'); if (S.t < S.T) return;
    c.salvaged = true; const R = Math.random; const out = [['scrap', (S.big ? 2 : 1) + Math.floor(R() * (S.big ? 3 : 2))], ['circuit', (S.big ? 1 : 0) + Math.floor(R() * 2)]].filter((q) => q[1] > 0); for (const [id, n] of out) this.give(id, n);
    stop(); this.audio.play('rockbreak', { at: c.pos }); this.ui.toast(`🔩 Carcaça cortada: ${out.map(([id, n]) => `${n}× ${ITEMS[id].name}`).join(', ')}`, 'ok'); }
  _updateButcher(dt) { const B = this._butcher; if (!B) return; const P = this.player, c = B.c;
    if (P.dead || !this.creatures.list.includes(c) || Math.hypot(c.pos[0] - P.pos[0], c.pos[2] - P.pos[2]) > 3 || !(this.equip.hand && ['knife', 'axe'].includes(ITEMS[this.equip.hand].tool))) { this._butcher = null; this.ui.readProgress(null); return; }
    B.t += dt; P.yaw = Math.atan2(c.pos[0] - P.pos[0], c.pos[2] - P.pos[2]); if (B.crouch0 === undefined) B.crouch0 = !!P.crouch; P.crouch = true; P.vel[0] = P.vel[2] = 0; /* agachado cortando */ P.stats.blood = Math.min(100, (P.stats.blood || 0) + dt * 20); if (!P.anim.busy) P.doAction(ITEMS[this.equip.hand].tool === 'axe' ? 'chop' : 'thrust', (n) => { if (n === 'hit') { this.audio.play('butcher', { at: c.pos }); this.fx.burst([c.pos[0], c.pos[1] + 0.3, c.pos[2]], 16, [0.55, 0.04, 0.04], 2.5, 0.6, 0.05); this.noise(P.pos, 8, 'picotar'); } }, { faceCam: false, cost: 0 });
    this.ui.readProgress(Math.min(1, B.t / B.T), B.animal ? 'Esfolando' : 'Picotando'); if (B.t < B.T) return;
    P.crouch = !!B.crouch0; P.stats.blood = 100; if (!this._bloodTip) { this._bloodTip = true; setTimeout(() => this.ui.toast('🩸 Você ficou sujo de sangue: lave-se num rio ou lago (segure E na beira da água → Se lavar). Não coma nem beba com a mão suja!', 'warn'), 1500); }
    if (B.animal) { this._butcher = null; this.ui.readProgress(null); this._gutDrop(c); return; }
    this._butcher = null; this.ui.readProgress(null); const L = c.loadout || { weapon: [], clothes: [], misc: [] }; const gy = this.world.height(c.pos[0], c.pos[2]); const at = (k) => { const a = c.yaw + k * 1.25; return [c.pos[0] + Math.sin(a) * 0.7, gy, c.pos[2] + Math.cos(a) * 0.7]; };
    const drop = (items, k, look) => { items = items.filter(([id]) => ITEMS[id]); if (!items.length) return; const [x, y, z] = at(k); this.drops.push({ items, x, y, z, look, rot: Math.random() * 6 }); };
    if (L.pack) drop([[L.pack, 1], ...(L.misc || [])], 0, 'pack'); else drop(L.misc || [], 0, 'bag'); drop(L.clothes || [], 1, 'cloth'); drop(L.weapon || [], 2, 'weapon'); drop([['meat_human', 3 + Math.floor(Math.random() * 3)]], 3, 'meat'); drop([['bone', 2 + Math.floor(Math.random() * 3)]], 4, 'bone');
    this.net.onLoot(c, true); this.creatures.remove(c); this.audio.play('butcher'); this.ui.toast('🥩 Corpo picotado: mochila, roupas, armas, carne e ossos ficaram no chão', 'ok'); }
  // armadilha de granada: quem passar pelo fio (jogador, NPC ou bicho do chão) detona 1 s depois
  // peças das bancadas: armadilhas, mina, estacas defensivas e alarme
  _decoTick(dt) { this._decoT = (this._decoT || 0) - dt; if (this._decoT > 0) return; this._decoT = 0.25; const P = this.player, CM = this.creatures;
    for (const p of [...this.build.pieces]) { const D = PIECES[p.type] && PIECES[p.type].deco; if (!D || (!D.trap && !D.mine && !D.hurt && p.type !== 'd_alarm')) continue; if (Math.abs(p.x - P.pos[0]) > 160 || Math.abs(p.z - P.pos[2]) > 160) continue;
      p.age = (p.age || 0) + 0.25; const near = (r) => CM.list.filter((c) => !c.dead && !c.avatar && Math.hypot(c.pos[0] - p.x, c.pos[2] - p.z) < r && Math.abs(c.pos[1] - p.y) < 2.5);
      if (D.trap) { const c = near(0.9).find((q) => !q.def.robot && !q.def.human && !q.npc && (D.trap.small ? q.def.small : !q.def.small)); if (c) { CM.damage(c, D.trap.dmg, 0, 'trap'); this.audio.play('metalHit', { at: [p.x, p.y, p.z] }); this.build.remove(p, false); if (Math.hypot(p.x - P.pos[0], p.z - P.pos[2]) < 60) this.ui.toast(`🪤 A armadilha pegou: ${c.def.name}`, 'ok'); } continue; }
      if (D.mine) continue; /* mina: checada a cada quadro em _mineTick */
      if (D.hurt) { const sh = D.shape, ca = Math.cos(p.rot), sa = Math.sin(p.rot); for (const c of CM.list) { if (c.dead || c.avatar) continue; const dx = c.pos[0] - p.x, dz = c.pos[2] - p.z; const lx = dx * ca - dz * sa, lz = dx * sa + dz * ca; if (Math.abs(lx) < sh.hx + 0.5 && Math.abs(lz) < sh.hz + 0.6 && Math.abs(c.pos[1] - p.y) < 2) CM.damage(c, D.hurt * 0.25, Math.atan2(dx, dz), 'npc'); } continue; }
      if (p.type === 'd_alarm' && p.powered) { p.alT = (p.alT || 0) - 0.25; if (p.alT > 0) continue; const foe = CM.list.find((c) => !c.dead && (c.def.hostile || c.npc) && !c.avatar && Math.hypot(c.pos[0] - p.x, c.pos[2] - p.z) < 20) || (this.net && [...this.net.peers.values()].find((q) => q.av && !q.av.dead && Math.hypot(q.av.pos[0] - p.x, q.av.pos[2] - p.z) < 20));
        if (foe) { p.alT = 8; this.audio.play('bunker_alarme', { at: [p.x, p.y + 2, p.z], max: 160 }); if (Math.hypot(p.x - P.pos[0], p.z - P.pos[2]) < 250) this.ui.toast('🚨 O alarme da sua base disparou!', 'warn'); } } } }
  // mina terrestre: QUALQUER coisa que passar por cima aciona (você, outros jogadores, NPCs, bichos, robôs, veículos e
  // até o trem). Checa a cada quadro pelo caminho percorrido desde o último quadro, então nem correndo nem de carro passa batido
  _mineTick(dt) { const mines = []; for (const p of this.build.pieces) { const D = PIECES[p.type] && PIECES[p.type].deco; if (D && D.mine) { p.age = (p.age || 0) + dt; if (p.age >= 2) mines.push(p); } }
    const movers = []; const P = this.player; if (!P.dead) movers.push({ o: P, p: P.pos, r: 0.45, h: 1.8 });
    for (const c of this.creatures.list) if (!c.dead && !c.flyer && !(c.airborne)) movers.push({ o: c, p: c.pos, r: Math.max(0.35, (c.def.radius || 0.4) * (c.def.scale || 1) * 0.8), h: 2 });
    for (const v of this.vehicles.list) if (!v.wrecked || v.vel) movers.push({ o: v, p: [v.x, v.y ?? this.world.height(v.x, v.z), v.z], r: 1.3, h: 2 });
    if (this.net && this.net.peers) for (const pr of this.net.peers.values()) if (pr.st && pr.st.p && !pr.st.d) movers.push({ o: pr, p: pr.st.p, r: 0.45, h: 1.8 });
    if (this.trains && this.trains.list) for (const t of this.trains.list) for (const q of t.cars || [t]) if (q && q.pos) movers.push({ o: q, p: q.pos, r: 1.6, h: 3 });
    const prev = this._mineLast || (this._mineLast = new WeakMap());
    for (const m of mines) { if (!this.build.pieces.includes(m)) continue; if (Math.abs(m.x - P.pos[0]) > 220 || Math.abs(m.z - P.pos[2]) > 220) continue;
      for (const q of movers) { const p = q.p; if (Math.abs(p[1] - m.y) > q.h) continue; const a = prev.get(q.o) || p; const bx = p[0] - a[0], bz = p[2] - a[2], L2 = bx * bx + bz * bz; let t = L2 > 1e-6 ? ((m.x - a[0]) * bx + (m.z - a[2]) * bz) / L2 : 0; t = Math.max(0, Math.min(1, t));
        const d = Math.hypot(a[0] + bx * t - m.x, a[2] + bz * t - m.z); if (d < 0.25 + q.r) { this.build.remove(m, false); this.audio.play('click', { at: [m.x, m.y, m.z] }); if (PIECES[m.type].deco.shock) { if (this.shock) this.shock.zap([m.x, m.y + 0.3, m.z], { kind: 'mine', mul: 1.3 }); } else this.explode([m.x, m.y + 0.2, m.z], null, { r: 5, dmg: 260, playerDmg: 90, kind: 'grenade', cause: 'mina terrestre', crater: [2.2, 0.8] }); break; } } }
    for (const q of movers) prev.set(q.o, q.p.slice ? q.p.slice() : [q.p[0], q.p[1], q.p[2]]); }
  _trapTick(dt) { const P = this.player; for (const p of [...this.build.pieces]) { if (p.type !== 'gtrap') continue; p.age = (p.age || 0) + dt;
      if (p.fuse !== undefined) { p.fuse -= dt; if (p.fuse <= 0) { this.build.remove(p, false); this.explode([p.x, p.y + 0.2, p.z], null, { r: 9, dmg: 150, playerDmg: 100, pr: 8, kind: 'grenade', cause: 'armadilha de granada', vis: 'frag', crater: [4.5, 0.9], flash: 1 }); this.noise([p.x, p.y, p.z], 120, 'explosão'); } continue; }
      if (p.age < 3) continue; const c = Math.cos(p.rot), sn = Math.sin(p.rot); const ax = p.x - 1.2 * c, az = p.z + 1.2 * sn, bx = p.x + 1.2 * c, bz = p.z - 1.2 * sn;
      const hit = (q, r) => { const [d] = segDistG(q[0], q[2], ax, az, bx, bz); return d < r && Math.abs(q[1] - p.y) < 1.2; };
      let trig = !P.dead && hit(P.pos, 0.45); if (!trig) for (const cr of this.creatures.list) if (!cr.dead && !cr.flyer && !cr.def.flyer && hit(cr.pos, (cr.def.radius || 0.4) + 0.1)) { trig = true; break; }
      if (trig) { p.fuse = 1.0; this.audio.play('pin', { at: [p.x, p.y, p.z], max: 30 }); } } }
  // ---------- desmaio, vômito, kuru e comida queimada ----------
  // desmaio: dura 10 a 15 s (choque forte pode durar mais) e o que estava na mão cai no chão
  dropHeld() { const id = this.equip.hand, P = this.player; if (this.equip.handPack) { this.dropHandPack(); return; } if (!id || this.equip.debugHand) return; const at = [P.pos[0] + Math.sin(P.yaw) * 0.6, P.pos[1] + 0.3, P.pos[2] + Math.cos(P.yaw) * 0.6];
    if (this.equip.backA === id) this.equip.backA = null; else if (this.equip.backB === id) this.equip.backB = null; else if (this.inv.count(id) > 0) this.inv.remove(id, 1); else return; this.equip.hand = null; this.dropItem(id, 1, at); this.syncQuick && this.syncQuick(); }
  faintPlayer(t, msg, exact) { const P = this.player; if (P.dead) return; t = exact ? t : t >= 15 ? t : 10 + Math.random() * 5 + Math.max(0, t - 10); if (!(P.fainted > 0) && !this.vehicles.driving) this.dropHeld(); /* desmaiou dirigindo: fica no banco e o carro segue sozinho até bater ou parar */ this.build.cancel(); this.ui.closePanels(true); this._butcher = null; this._reading = null; this.grenades && (this.grenades.held = null, this.grenades.charge = null);
    P.faint(t); document.getElementById('fade').classList.add('on'); this.ui.toast(msg || '💫 Você desmaiou', 'warn'); this.noise(P.pos, 8, 'queda'); }
  addBloodPool(x, z, yaw) { if (!this.bloodPools) this.bloodPools = []; this.bloodPools.push({ x, z, y: this.world.height(x, z), yaw: yaw || 0, t: 0 }); if (this.bloodPools.length > 40) this.bloodPools.shift(); }
  _renderBlood(items) { const L = this.bloodPools; if (!L || !L.length) return; const r = this.renderer;
    if (!this._bloodMesh) { const mb = new MeshBuilder(); const c = HX(0x420505); mb.setColor(c, 0.2); const n = [0, 1, 0]; const ctr = mb.vert([0, 0, 0], n, c); const K = 24, ring = []; for (let k = 0; k < K; k++) { const a = k / K * 6.2832, rr = 0.85 + 0.12 * Math.sin(a * 3 + 0.7) + 0.07 * Math.cos(a * 5 + 1.9); ring.push(mb.vert([Math.cos(a) * rr, 0, Math.sin(a) * rr * 1.3], n, c)); } for (let k = 0; k < K; k++) mb.tri(ctr, ring[(k + 1) % K], ring[k]); this._bloodMesh = r.createMesh(mb.build()); }
    for (const b of L) { const g = Math.min(1, Math.max(0, b.t - 0.8) / 16); const sc = 0.05 + 0.5 * Math.sqrt(g) * (b.s || 1); /* poça pequena (~0,5 m) */ items.push({ mesh: this._bloodMesh, model: mat4.compose([b.x, b.y + 0.035, b.z], b.yaw, [sc, 1, sc]), shadow: false, sphere: [b.x, b.y, b.z, 2] }); } }
  onWake() { document.getElementById('fade').classList.remove('on'); this.rest.wakeEyes(); this.ui.toast('😵 Você acordou e virou de bruços — Z (ou Espaço) para levantar', 'info'); }
  // vomita: perde metade da fome e da sede
  // risada de quem tem kuru: todos por perto ouvem (no multiplayer também)
  kuruLaughAt(pos, mine, name, vol = 1, R = 90) { const g = this; if (!name || !/^riso_/.test(name)) name = 'riso_h' + (1 + Math.floor(Math.random() * 5));
    this.audio.play(name, { at: mine ? null : pos, max: Math.max(70, R * 0.9), vol }); if (mine) { this.noise(pos, R, 'risada'); this.cam.shake = Math.max(this.cam.shake || 0, 0.15 + vol * 0.2); if (this.net && this.net.active) this.net.send({ to: 'all', t: 'sfx', n: name, v: +vol.toFixed(2), r: Math.round(R), p: pos.map((v) => +v.toFixed(1)) }); } void g; }
  // kuru por dias do jogo desde a primeira carne humana: 0–3 só a mira treme; dia 2 enxerga no escuro; depois do dia 5 risadas (cada vez mais frequentes e altas) e tremor maior
  kuruDays() { const st = this.player && this.player.stats; if (!st || !st.kuru) return -1; if (st.kuruDay0 == null) st.kuruDay0 = this._clock() - (st.kuruSym ? 5 : 0); return this._clock() - st.kuruDay0; }
  kuruShake() { const d = this.kuruDays(); if (d < 0) return 0; return d < 5 ? 0.45 : 0.8 + Math.min(0.8, (d - 5) * 0.08); }
  kuruNight() { const d = this.kuruDays(); return d < 2 ? 0 : Math.min(1, 0.6 + (d - 2) * 0.2); } // visão no escuro (anda sem lanterna)
  fillBottleHere() { const P = this.player; if (this.inv.room('dirtywater') < 1) return this.ui.toast('Inventário cheio', 'warn'); P.doAction('pickup', (n) => { if (n === 'grab') { if (this.inv.count('bottle') > 0) this.inv.remove('bottle', 1); /* usa uma garrafa vazia se tiver */ this.give('dirtywater', 1); this.audio.play('splash', { vol: 0.5 }); } }); }
  // se lavar na beira da água: tira o sangue (e molha a roupa)
  washSelf() { if (this.health) this.health.startWash(); }
  vomit(reason, then, lose) { const P = this.player, st = P.stats; if (P.dead) return; if (lose) { st.hunger = Math.max(0, st.hunger - lose); st.thirst = Math.max(0, st.thirst - lose); } else { st.hunger = Math.floor(st.hunger * 0.5); st.thirst = Math.floor(st.thirst * 0.5); } this.audio.play('vomit'); this.noise(P.pos, 14, 'vomito');
    if (reason) this.ui.toast(reason, 'warn'); P.anim.action = null; P.prop = null;
    const spew = () => { const hp = P.handWorldPos ? P.pos : P.pos; const f = [Math.sin(P.yaw), Math.cos(P.yaw)]; this.fx.burst([P.pos[0] + f[0] * 0.45, P.pos[1] + 1.25, P.pos[2] + f[1] * 0.45], 22, [0.45, 0.42, 0.12], 2.2, 0.9, 0.06, -2); void hp; };
    const ok = P.doAction('vomit', (n) => { if (n === 'spew') spew(); }, { onEnd: () => { if (then) then(); } }); if (!ok) { spew(); if (then) then(); } }
  _sickTick(dt, st) {
    // comida queimada: uns 10 minutos (do jogo) depois começa a vomitar
    if (st.burntSick && this._clock() >= st.burntSick) { st.burntSick = 0; this.addStatus('poison', 30); this.vomit('🤢 A carne queimada te fez mal — você está vomitando!'); st.sickVomits = 2; st.sickNext = this._clock() + 3 / 1440; }
    if (st.sickVomits > 0 && this._clock() >= (st.sickNext || 0) && !this.player.anim.busy) { st.sickVomits--; st.sickNext = this._clock() + 3 / 1440; this.vomit('🤢 Vomitando de novo…'); }
    // kuru (sem cura): conta em dias do jogo. Dia 2: visão no escuro e o símbolo 🧠; dia 5: começam as risadas involuntárias (cada vez mais frequentes e altas, sempre trocando) — a risada chama atenção de longe
    if (st.kuru && !this.player.dead) { const P = this.player, d = this.kuruDays();
      if (!st.kuruSym && d >= 2) { st.kuruSym = 1; this.ui.toast('🧠 <b>KURU</b> — você percebe que enxerga melhor no escuro (dá para andar sem lanterna). As mãos tremem e a mira não fica firme. Não tem cura.', 'warn'); }
      if (d >= 5 && !st.kuruL5) { st.kuruL5 = 1; this.ui.toast('😆 O kuru piorou: você vai rir sem querer — e qualquer barulho chama atenção. Só carne humana para no estômago agora.', 'danger'); }
      if (d >= 5 && !P.sleeping && !P.fainted) { const x = d - 5; st.kuruLaugh = (st.kuruLaugh ?? 60 + Math.random() * 120) - dt;
        if (st.kuruLaugh <= 0) { if (!this.audio.canLaugh()) st.kuruLaugh = 2.5; /* espera o gemido acabar */ else { const base = Math.max(35, 420 - x * 45); st.kuruLaugh = base * (0.55 + Math.random() * 0.9);
            const fem = this.look && this.look.sex === 'f', n = fem ? 12 : 5; let k; do { k = 1 + Math.floor(Math.random() * n); } while (k === st.kuruLastK && n > 1); st.kuruLastK = k;
            const vol = Math.min(1, 0.4 + x * 0.07), R = Math.min(180, 70 + x * 14); this.kuruLaughAt(P.pos, true, (fem ? 'riso_m' : 'riso_h') + k, vol, R); } } } }
    // kuru: tremores e a mira dá trancos para cima e para os lados (só depois que o símbolo aparece)
    if (st.kuru && !this.player.dead) { const t = this.env.elapsed; const gun = this.equip.hand && GUNS[this.equip.hand]; const k = (gun ? (this.guns.aiming ? 1 : 0.6) : 0.25) * this.kuruShake();
      this.cam.yaw += (Math.sin(t * 13.1) * 0.0016 + Math.sin(t * 7.3) * 0.001) * k; this.cam.pitch += Math.sin(t * 11.7 + 1) * 0.0012 * k;
      this._kuruT = (this._kuruT ?? 2) - dt; if (this._kuruT <= 0) { this._kuruT = 1.5 + Math.random() * 3; if (gun) { this.cam.pitch = clamp(this.cam.pitch - (0.05 + Math.random() * 0.08), -1.15, 1.2); this.cam.yaw += (Math.random() - 0.5) * 0.12; this.guns.recoilV = Math.min(1.5, (this.guns.recoilV || 0) + 0.5); } } } }
  // ---------- canteiro, coletor de chuva e composteira ----------
  _hrs(dc) { const h = Math.max(0, dc) * 24; return h >= 1 ? `${Math.ceil(h)} h` : `${Math.max(1, Math.ceil(h * 60))} min`; }
  // canteiro de plantio (farm.js): semente → regar (ou chuva) → cresce só com a terra molhada → colher (frutos + sementes)
  _planterText(o, parts) { const d = o.data || (o.data = {}), now = this._clock(), c = FARM.CROPS[d.crop], wet = FARM.isWet(d, now);
    if (!c) { const n = FARM.CROP_IDS.filter((k) => this.inv.count('seed_' + k) > 0).length; parts.push(`<span class="sub">${wet ? '💧 terra molhada' : '🟫 terra seca'} · vazio</span>`); return n ? 'Plantar sementes' : 'Canteiro vazio (precisa de sementes)'; }
    const f = FARM.growFrac(d, now); if (f >= 1) return `Colher ${c.name.toLowerCase()}`;
    parts.push(`<span class="sub">${c.icon} ${c.name} · ${Math.floor(f * 100)}% · ${wet ? `💧 molhada (~${this._hrs(d.wet - now)})` : '🟫 seca: parou de crescer'}${d.fert ? ' · 🌿 adubado' : ''}</span>`);
    if (!wet && (this.inv.count('water') || this.inv.count('dirtywater'))) return 'Regar (1 garrafa de água)';
    if (!d.fert && this.inv.count('adubo') > 0) return 'Adubar (1 adubo)';
    return wet ? `${c.name} crescendo` : 'Precisa regar (garrafa de água ou chuva)'; }
  _usePlanter(p) { const d = p.data || (p.data = {}), now = this._clock(), c = FARM.CROPS[d.crop];
    if (d.grow !== undefined && !d.crop) { delete d.grow; delete d.fert; } // canteiro antigo (frutas): vira canteiro vazio
    if (!c) { const have = FARM.CROP_IDS.filter((k) => this.inv.count('seed_' + k) > 0); if (!have.length) return this.ui.toast('🌱 Precisa de sementes: procure em volta das vilas (zona rural) ou nas casas delas', 'info');
      const plant = (k) => { if (!this.inv.count('seed_' + k)) return; this.inv.remove('seed_' + k, 1); Object.assign(d, { crop: k, prog: 0, lu: now, fert: 0 }); delete d.grow; this.audio.play('cloth'); this.fx.burst([p.x, p.y + 0.3, p.z], 10, [0.35, 0.25, 0.15], 1.2, 0.5, 0.05); this.ui.toast(`🌱 Plantou ${FARM.CROPS[k].name.toLowerCase()}. ${FARM.isWet(d, now) ? 'A terra já está molhada.' : 'Agora regue (garrafa de água) ou espere a chuva.'}`, 'ok'); };
      if (have.length === 1) return plant(have[0]);
      return this.ui.choose('🌱 Plantar o quê?', have.map((k) => [`<img class="iimg" src="${FARM_ICON('seed_' + k)}" style="width:28px;height:28px;vertical-align:middle"> ${FARM.CROPS[k].name} (${this.inv.count('seed_' + k)})`, () => plant(k)])); }
    if (FARM.growFrac(d, now) >= 1) { const [a, b] = c.yield; let n = a + Math.floor(Math.random() * (b - a + 1)); if (d.fert) n = Math.ceil(n * 1.5);
      this.give('crop_' + d.crop, n); const sd = Math.random() < 0.75 ? 1 + Math.floor(Math.random() * 2) : 0; if (sd) this.give('seed_' + d.crop, sd);
      this.audio.play('pickup'); this.fx.burst([p.x, p.y + 0.4, p.z], 12, [0.3, 0.55, 0.2], 1.2, 0.6, 0.05); this.ui.toast(`${c.icon} Colheu ${n} ${c.name.toLowerCase()}${sd ? ` e ${sd} semente${sd > 1 ? 's' : ''}` : ''}`, 'ok');
      delete d.crop; delete d.prog; delete d.lu; d.fert = 0; return; }
    if (!FARM.isWet(d, now)) { const w = this.inv.count('water') ? 'water' : this.inv.count('dirtywater') ? 'dirtywater' : null;
      if (!w) return this.ui.toast('🟫 Terra seca: a planta só cresce molhada. Traga uma garrafa de água (ou água suja) ou espere a chuva', 'info');
      FARM.rebase(d, now); d.wet = now + FARM.WET_DAYS; this.inv.remove(w, 1); this.give('bottle', 1); this.audio.play('drink', { vol: 0.4 }); this.fx.burst([p.x, p.y + 0.4, p.z], 16, [0.4, 0.6, 0.9], 1.4, 0.5, 0.04); this.ui.toast(`💧 Regou o canteiro: fica molhado ~${this._hrs(FARM.WET_DAYS)} do jogo`, 'ok'); return; }
    if (!d.fert && this.inv.count('adubo') > 0) { FARM.rebase(d, now); d.fert = 1; this.inv.remove('adubo', 1); this.audio.play('pickup'); this.fx.burst([p.x, p.y + 0.5, p.z], 14, [0.35, 0.28, 0.16], 1.5, 0.6, 0.06); this.ui.toast('🌿 Canteiro adubado: cresce 50% mais rápido e a colheita rende mais', 'ok'); return; }
    const left = (c.days - FARM.grown(d, now)) / (d.fert ? 1.5 : 1); this.ui.toast(`${c.icon} ${c.name} crescendo: faltam ~${this._hrs(left)} de terra molhada${d.fert ? '' : ' · adubo da composteira acelera'}`, 'info'); }
  _collectorText(o, parts) { const wv = (o.data && o.data.water) || 0; parts.push(`<span class="sub">💧 ${wv.toFixed(1)}/10 garrafas · ${this.env.cur.rain > 0.2 ? 'chovendo: enchendo' : 'enche quando chove'}</span>`); return wv >= 1 ? 'Pegar água da chuva (potável)' : 'Coletor de chuva'; }
  _useCollector(p) { const d = p.data || (p.data = { water: 0 }); const n = Math.min(Math.floor(d.water), this.inv.room('water')); if (n < 1) { this.ui.toast(d.water >= 1 ? 'Inventário cheio' : '🛢️ O coletor ainda está vazio — espere a chuva', 'info'); return; }
    d.water -= n; this.give('water', n); this.audio.play('drink', { vol: 0.5 }); this.ui.toast(`💧 Encheu ${n} garrafa${n > 1 ? 's' : ''} com água da chuva`, 'ok'); }
  static COMPOST = 0.35; // duração da compostagem (dias do jogo)
  _composterText(o, parts) { const d = o.data || (o.data = { dirt: 0, food: 0 });
    if (d.start === undefined) { parts.push(`<span class="sub">🟤 terra ${d.dirt}/10 · 🍎 comida ${d.food}/10</span>`); return 'Colocar terra e comida'; }
    const f = (this._clock() - d.start) / Game.COMPOST; if (f >= 1) return 'Pegar adubo ✔'; parts.push(`<span class="sub">compostando ${Math.floor(f * 100)}% · falta ~${this._hrs(d.start + Game.COMPOST - this._clock())} do jogo</span>`); return 'Composteira trabalhando'; }
  _useComposter(p) { const d = p.data || (p.data = { dirt: 0, food: 0 }); const inv = this.inv;
    if (d.start !== undefined) { if (this._clock() < d.start + Game.COMPOST) { this.ui.toast('♻️ A compostagem ainda não terminou', 'info'); return; } if (inv.room('adubo') < 1) { this.ui.toast('Inventário cheio', 'warn'); return; } this.give('adubo', 5); p.data = { dirt: 0, food: 0 }; this.audio.play('pickup'); this.ui.toast('🌿 5 adubos prontos! Use nos canteiros (E no canteiro).', 'ok'); return; }
    let put = 0; const nd = Math.min(10 - d.dirt, inv.count('dirt')); if (nd > 0) { inv.remove('dirt', nd); d.dirt += nd; put += nd; }
    const foods = Object.keys(ITEMS).filter((id) => ITEMS[id].type === 'food' && id !== 'canned'); for (const id of foods) { const n = Math.min(10 - d.food, inv.count(id)); if (n > 0) { inv.remove(id, n); d.food += n; put += n; } }
    if (!put) { this.ui.toast(`Precisa de terra (cave com a picareta) e comida: terra ${d.dirt}/10 · comida ${d.food}/10`, 'warn'); return; }
    this.audio.play('pickup'); if (d.dirt >= 10 && d.food >= 10) { d.start = this._clock(); this.ui.toast('♻️ Composteira cheia — a compostagem começou!', 'ok'); } else this.ui.toast(`♻️ Terra ${d.dirt}/10 · comida ${d.food}/10`, 'info'); }
  _updateFarm(dt) { const rain = this.env.cur.rain || 0; if (rain < 0.2) return; const now = this._clock(), auth = !(this.net && this.net.active && !this.net.host);
    for (const p of this.build.pieces) if (p.type === 'planter' && auth) { const d = p.data || (p.data = {}); if ((d.wet || 0) < now + 0.05 && !this.world.bldAt(p.x, p.z) && !this.world.caveAt(p.x, p.z)) { FARM.rebase(d, now); d.wet = now + FARM.WET_DAYS; } } /* chuva molha os canteiros (só o host decide; a peça sincroniza) */
    for (const p of this.build.pieces) if (p.type === 'collector') { const d = p.data || (p.data = { water: 0 }); if (this.world.bldAt(p.x, p.z) || this.world.caveAt(p.x, p.z)) continue; d.water = Math.min(10, d.water + rain * 0.055 * dt); } }
  sleep(p) { this.rest.bedAct({ x: p.x, y: p.y, z: p.z, rot: p.rot || 0, piece: p }); }
  wake() { const P = this.player; P.resting = false; if (P.bed) { P.bed = null; if (this.net && this.net.active) { this.net.send({ to: 'all', t: 'sleep', on: 0 }); if (this.net.host) { this.rest.sleepers.delete('host'); this.rest._check(); } } this.rest._hideHud(); } P.sleeping = false; P.anim.play(P.clips.idle, 0.4); this.input.enabled = true; document.getElementById('fade').classList.remove('on'); }
  onNewDay() {
    const d = this.env.day, w = this.world, P = this.player.pos;
    const away = (o) => Math.hypot(o.x - P[0], o.z - P[2]) > 25;
    for (const t of w.trees) if (t.felled && t.regrowAt && d >= t.regrowAt && away(t) && !this.blockedTrees.has(t.id) && !this.physics.overlaps({ type: 'cyl', x: t.x, z: t.z, r: 0.6, y0: t.y, y1: t.y + 2 }, (c) => c === t.collider || !c.piece)) { t.felled = false; t.hp = 6; t.collider.ghost = false; this.groups[t.type].dirty(t); this.groups.stump.dirty(t); }
    for (const o of w.rocks) if (o.mined && d >= o.regrowAt && away(o) && !this.physics.overlaps({ type: 'cyl', x: o.x, z: o.z, r: o.s, y0: o.y, y1: o.y + 1 }, (c) => c === o.collider || !c.piece)) { o.mined = false; o.hp = o.rich || o.ore ? 10 : 6; o.collider.ghost = false; o._grp.dirty(o); }
    for (const b of w.bushes) if (!b.berries && d >= b.regrowAt) { b.berries = true; this.groups.bushB.dirty(b); this.groups.bushE.dirty(b); }
    for (const p of w.pickups) if (p.taken && d >= p.regrowAt && away(p)) { p.taken = false; p._grp.dirty(p); }
    for (const c of w.crates) if (c.looted && d >= c.regrowAt) { c.looted = false; if (!c.furn) (c.kind === 'milcrate' ? this.groups.milcrate : this.groups.crate).dirty(c); }
    for (const o of w.specials) if (o.taken && d >= o.regrowAt) { o.taken = false; this.groups.ratfold.dirty(o); }
    this._updateBooks();
    for (const q of w.props) if (q.kind === 'car' && q.looted && d >= q.regrowAt) q.looted = false;
    for (const hv of w.hives) if (!hv.honey && d >= hv.regrowAt) hv.honey = true;
  }

  // ---------- Ferramentas e combate ----------
  useAction() {
    const P = this.player; if (P.dead || P.swimming || P.anim.busy || P.climb || P.attackCd > 0) return;
    { const h0 = this.equip.hand ? ITEMS[this.equip.hand] : null; if (!h0 || ['axe', 'pickaxe', 'knife', 'spear'].includes(h0.tool)) this._handWear(); }
    const hand = this.equip.hand ? ITEMS[this.equip.hand] : null; const tool = this._curTool;
    if (hand && hand.tool === 'jerry') { this._jerryF(); return; }
    if (hand && hand.tool === 'bottle') { if ((this.jerryFuel || 0) >= 1 && this.countAll('jerrycan')) { P.doAction('pickup', (n) => { if (n !== 'grab') return; this.inv.remove('bottle', 1); if (this.inv.count('bottle') <= 0) this.equip.hand = null; this.jerryFuel -= 1; this.give('bottle_fuel', 1); this.audio.play('pour', { vol: 0.6 }); this.ui.toast('🧪 Garrafa cheia de combustível (do galão)', 'ok'); }); } else this.ui.toast('🍾 Encha a garrafa: água na beira do rio (segure E) ou combustível numa bomba de posto / no galão', 'info'); return; }
    if (hand && hand.power) return; /* motosserra/broca: funcionam segurando o botão (ptools) */
    if (hand && hand.tool === 'grenade') return;
    if (this._cur && this._cur.kind === 'water' && !(hand && ['axe', 'pickaxe'].includes(hand.tool) && tool)) { if (this._cur.salt) { this.ui.toast('Água do mar não serve — procure rio, lago ou riacho', 'warn'); return; } if (this.inv.room('dirtywater') < 1) { this.ui.toast('Inventário cheio', 'warn'); return; } P.doAction('pickup', (n) => { if (n === 'grab') { this.give('dirtywater', 1); this.audio.play('splash', { vol: 0.5 }); } }); return; }
    if (hand && hand.tool === 'axe' && tool && tool.kind === 'tree') {
      const tr = tool.o; const face = Math.atan2(tr.x - P.pos[0], tr.z - P.pos[2]);
      P.doAction('chop', (n) => { if (n === 'hit') this._chop(tr, hand); }, { faceYaw: face, faceCam: false, cost: 6 }); this.audio.play('swing'); return;
    }
    if (hand && hand.tool === 'axe' && tool && tool.kind === 'log') {
      const lg = tool.o; const face = Math.atan2(lg.x - P.pos[0], lg.z - P.pos[2]);
      P.doAction('chop', (n) => { if (n === 'hit') this._chopLog(lg, hand); }, { faceYaw: face, faceCam: false, cost: 5 }); this.audio.play('swing'); return;
    }
    if (hand && (hand.tool === 'pickaxe' || hand.mine) && tool && tool.kind === 'rock') {
      const rk = tool.o; const face = Math.atan2(rk.x - P.pos[0], rk.z - P.pos[2]);
      P.doAction('mine', (n) => { if (n === 'hit') this._mine(rk, hand); }, { faceYaw: face, faceCam: false, cost: 7 }); return;
    }
    if (hand && hand.tool === 'knife' && !tool) { const ws = this.wormSpot(); if (ws && ws.ok) { P.doAction('chop', (n) => { if (n === 'hit') this.digWorms(ws); }, { faceYaw: Math.atan2(ws.x - P.pos[0], ws.z - P.pos[2]), faceCam: false, cost: 4, speed: 1.1 }); this.audio.play('swing'); return; } }
    const type = !hand ? 'punch' : hand.tool === 'spear' ? 'thrust' : hand.tool === 'axe' || hand.tool === 'knife' ? 'chop' : hand.tool === 'pickaxe' ? 'mine' : 'punch';
    const dmg = hand ? hand.dmg : 6, reach = hand ? hand.reach : 1.5;
    const digHere = hand && hand.canal && !tool && P.onGround ? this.digTarget() : null; // só a PÁ cava o chão (picareta minera pedra; explosões não abrem buraco)
    const ok = P.doAction(type, (n) => { if (n !== 'hit') return; const hitC = this._meleeHit(dmg, reach, type); if (!hitC && digHere) this.dig(digHere, hand);
      if (tool && tool.kind === 'tree' && !hand) { this.audio.play('punch'); if (Math.random() < 0.3) this.give('stick', 1); this.ui.toast('Fabrique um machado para cortar árvores', 'info'); }
      if (tool && tool.kind === 'rock' && !(hand && (hand.tool === 'pickaxe' || hand.mine))) { this.audio.play('mine'); this.ui.toast('Fabrique uma picareta para minerar', 'info'); }
    }, { cost: hand ? (hand.tool === 'knife' ? 5 : 8) : 5, speed: type === 'punch' ? 1.15 : hand && hand.tool === 'knife' ? 1.45 : 1 });
    if (ok) this.audio.play('swing');
  }
  // ---------- Projéteis (tiros de energia dos androides) ----------
  spawnProjectile(from, to, speed, dmg, src, small = false) {
    if (src && src.pos) { const base = [src.pos[0], from[1], src.pos[2]]; const f = this.physics.rayFree(base, from, 0.02, null, { seeGlass: true }); if (f < 0.98) from = [base[0] + (from[0] - base[0]) * f * 0.8, from[1], base[2] + (from[2] - base[2]) * f * 0.8]; } /* cano do outro lado da parede: o tiro sai do lado de quem atirou */
    let d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], l = Math.hypot(...d) || 1;
    /* inimigos (NPCs, robôs, drones, torres...) acertam só HIT_CHANCE (60%) dos tiros: os outros passam do lado */
    const miss = src && src !== this.player && !src.isPlayer && Math.random() >= HIT_CHANCE;
    if (miss) { const sx = -d[2] / l, sz = d[0] / l, side = (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 0.9); to = [to[0] + sx * side, to[1] + (Math.random() - 0.35) * 0.9, to[2] + sz * side]; d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]; l = Math.hypot(...d) || 1; }
    this.projectiles.push({ p: from.slice(), v: d.map((x) => (x / l) * speed), dmg, src, life: 2.2, small, miss });
  }
  // morteiro da sentinela (mecha): sobe e cai no lugar onde o alvo estava quando ela foi atingida de longe (balístico, não persegue)
  spawnMortar(from, to, src, vis) { const dx = to[0] - from[0], dz = to[2] - from[2], dh = Math.hypot(dx, dz), tf = Math.min(7, 2.6 + dh / 45), G = 9.8;
    const v = [dx / tf, (to[1] - from[1] + 0.5 * G * tf * tf) / tf, dz / tf]; this.projectiles.push({ p: from.slice(), v, dmg: 34, src, life: tf + 3, missile: true, mortar: true, vis: !!vis, age: 0 });
    if (!vis && this.net && this.net.active && this.net.host) this.net.send({ to: 'all', t: 'mortar', f: from.map((q) => +q.toFixed(2)), p: to.map((q) => +q.toFixed(2)) });
    // marca no chão onde vai cair (aviso de 1 s antes)
    this._mortarMarks = (this._mortarMarks || []).filter((m) => m.t < m.T); this._mortarMarks.push({ p: to.slice(), t: 0, t0: this.env.elapsed, T: tf }); }
  // míssil teleguiado (rinoceronte): curva suave em direção ao jogador e explode com dano em área
  spawnMissile(from, to, src) {
    const d = [to[0] - from[0], to[1] - from[1] + 2, to[2] - from[2]]; const l = Math.hypot(...d) || 1;
    this.projectiles.push({ p: from.slice(), v: d.map((x) => (x / l) * 13), dmg: 34, src, life: 5, missile: true, age: 0 });
  }
  explode(p, src, o = {}) {
    if (!this.netClient && this.creatures.reedScare) this.creatures.reedScare(p, 'boom');
    const P = this.player; if (!o.fxOnly && this.net && this.net.active && !(src && src.netProxy)) this.net.onBoom(p, o); this.audio.play('explosion', { at: p, max: 700, vol: 1.2 }); /* estampido vem de onde explodiu */
    const big = o.vis === 'c4'; if (o.vis && this.blasts) { this.blasts.boom(o.vis, p); this.fx.burst(p, big ? 40 : 18, [1, 0.7, 0.3], big ? 14 : 9, 0.5, 0.06, 6); } else { this.fx.burst(p, 40, [1, 0.55, 0.15], 7, 0.6, 0.14, 4); this.fx.burst(p, 25, [0.3, 0.3, 0.3], 3, 1.6, 0.25, -1.5); this.fx.burst(p, 16, [0.35, 0.3, 0.25], 5, 1.0, 0.06); }
    if (big) this.audio.play('explosion', { at: p, max: 900, vol: 1 }); const d = Math.hypot(p[0] - P.pos[0], p[1] - (P.pos[1] + 0.9), p[2] - P.pos[2]);
    this.cam.shake = Math.max(this.cam.shake, Math.max(0, (big ? 1.6 : o.vis ? 1.2 : 1) - d / (big ? 70 : o.vis ? 35 : 25)));
    this.blastLight = o.vis ? { pos: [p[0], p[1] + 1.5, p[2]], t: big ? 0.9 : 0.5, max: big ? 0.9 : 0.5, range: big ? 70 : 34, col: big ? [14, 7, 2.2] : [9, 4.8, 1.5] } : { pos: p.slice(), t: 0.35 };
    if (o.flash || big) this.boomFlash(p, big ? 1 : 0.75);
    if (o.crater && o.forceCrater) this.crater(p, o.crater[0], o.crater[1]); // explosões não cavam mais o chão (só a pá cava)
    if (this.events && this.events.blastSat && o.wreck === undefined) this.events.blastSat(p, Math.max(4, (o.r || 3.5) * 1.6)); /* peças do satélite voam com a explosão (todos veem) */
    if (o.fxOnly && (o.kind === 'c4' || o.vis === 'c4') && !P.dead && !(P.fainted > 0) && d < 9) this.faintPlayer(d < 5 ? 6 : 3, '💥 A onda de choque da C4 te derrubou!', true); /* multiplayer: a C4 dos outros também derruba */
    if (o.fxOnly) return;
    const pr = o.pr || 4, R = o.r || 3.5; const cover = (q) => { const e = [p[0], p[1] + 0.3, p[2]]; const L = Math.hypot(q[0] - e[0], q[1] - e[1], q[2] - e[2]); return this.physics.rayFree(q, e, 0.02, null) * L < L - 0.8; }; if (!P.dead && d < pr && !cover([P.pos[0], P.pos[1] + 1.0, P.pos[2]])) { if (src) this.playerHit((o.playerDmg || 34) * (1 - d / pr) + 6, src, { ranged: true, sure: true }); else this.damage((o.playerDmg || 34) * (1 - d / pr) + 6, o.cause || 'explosão de C4'); this.knockback(Math.atan2(P.pos[0] - p[0], P.pos[2] - p[2]), 12 * (1 - d / pr)); if (!P.dead && !(P.fainted > 0) && d < pr * 0.75) this.faintPlayer(10 + (1 - d / pr) * 8, '💥 O choque da explosão te apagou!'); } else if (!P.dead && !(P.fainted > 0) && (o.kind === 'c4' || o.vis === 'c4') && d < pr * 0.45) this.faintPlayer(10, '💥 A onda de choque te apagou!'); // atrás da parede: só a C4 (onda de choque) derruba
    for (const c of this.creatures.list) { if (c === src || c.dead) continue; if (src && src !== 'player' && NPCMOD.milAlly(src, c)) continue; const dc = Math.hypot(c.pos[0] - p[0], c.pos[2] - p[2]); if (dc < R && !cover([c.pos[0], c.pos[1] + 0.6, c.pos[2]])) { this.creatures.damage(c, (o.dmg || 40) * (1 - dc / R * 0.7), Math.atan2(c.pos[0] - p[0], c.pos[2] - p[2]), o.kind); if (this.gore && !o.noGore) this.gore.blast(c, p, R, o.dmg || 40); } } /* perto do estouro: arranca partes e espalha pedaços */
    if (this.struct) this.struct.blast(p, R, o.dmg || 40, o.kind, o.target);
    for (const c of this.physics.query(p[0], p[2], Math.min(12, R + 1))) if (c.fence) { const f = c.fence, cc = Math.cos(f.rot), ss = Math.sin(f.rot), lx = Math.max(-f.len / 2, Math.min(f.len / 2, (p[0] - f.x) * cc - (p[2] - f.z) * ss)); const q = [f.x + lx * cc, 0, f.z - lx * ss]; const d = Math.hypot(q[0] - p[0], q[2] - p[2]); if (d < R) this.breakFence(f, q, Math.min(3, Math.max(0.6, (R - d) * 0.6))); } /* explosão abre buraco na cerca */
    if (this.vehicles && o.kind !== 'c4' && !o.vehBoom) this.vehicles.blast(p, R * 0.35, (o.dmg || 40) * 1.5);
    if (this.territory) this.territory.blast(p, R, o.kind, o.target);
    if (this.helis) this.helis.blast(p, R);
    if (o.wreck) this.wreck(p, o.wreck);
  }
  // lupa em cima dos móveis/caixas/carros que ainda têm loot (some depois de vasculhar)
  _lootMarks(dt) {
    let box = this._lmBox; if (!box) { box = document.createElement('div'); box.id = 'lootMarks'; document.body.appendChild(box); this._lmBox = box; this._lmEls = []; this._lmList = []; this._lmT = 0; }
    const P = this.player, off = this.state !== 'playing' || this.ui.anyOpen || P.dead || this.menuMode;
    if (off) { for (const el of this._lmEls) el.style.display = 'none'; return; }
    this._lmT -= dt; if (this._lmT <= 0) { this._lmT = 0.3; const w = this.world, R = 18, e = this.cam.eye || [P.pos[0], P.pos[1] + 1.6, P.pos[2]], cand = [];
      if (!this._lmCars) this._lmCars = w.props.filter((q) => q.kind === 'car');
      const test = (o, y, kind) => { const d = Math.hypot(o.x - P.pos[0], o.z - P.pos[2]); if (d > R) return; const t = [o.x, y, o.z], L = Math.hypot(t[0] - e[0], t[1] - e[1], t[2] - e[2]); if (this.physics.rayFree(e, t, 0.05) * L < L - 1.6) return; cand.push({ o, y, d, kind }); };
      for (const o of w.crates) { if (o.looted || Math.abs(o.x - P.pos[0]) > R || Math.abs(o.z - P.pos[2]) > R || !this._sameRoomOk(o)) continue; test(o, (o.y ?? w.height(o.x, o.z)) + (o.furn ? 1.35 : 1.0), 'crate'); }
      for (const o of this._lmCars) { if (o.looted || Math.abs(o.x - P.pos[0]) > R || Math.abs(o.z - P.pos[2]) > R) continue; test(o, (o.y ?? w.height(o.x, o.z)) + 1.9, 'car'); }
      cand.sort((a, b) => a.d - b.d); this._lmList = cand.slice(0, 24); }
    const VP = this.renderer.viewProj, W = window.innerWidth, H = window.innerHeight; let n = 0;
    const svg = '<svg viewBox="0 0 24 24" fill="none" stroke="#ffd66e" stroke-width="2.6" stroke-linecap="round"><circle cx="10" cy="10" r="6.2"/><path d="M14.6 14.6 L20.5 20.5"/></svg>';
    for (const c of this._lmList) { if (c.o.looted) continue; const x = c.o.x, y = c.y, z = c.o.z; const cw = VP[3] * x + VP[7] * y + VP[11] * z + VP[15]; if (cw <= 0.2) continue;
      const sx = ((VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / cw * 0.5 + 0.5) * W, sy = (1 - ((VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / cw * 0.5 + 0.5)) * H; if (sx < -40 || sy < -40 || sx > W + 40 || sy > H + 40) continue;
      let el = this._lmEls[n]; if (!el) { el = document.createElement('div'); el.className = 'lm'; el.innerHTML = svg; box.appendChild(el); this._lmEls.push(el); }
      const sz = Math.max(18, Math.min(34, 420 / (c.d + 6))); el.style.display = ''; el.style.left = sx.toFixed(0) + 'px'; el.style.top = sy.toFixed(0) + 'px'; el.style.width = el.style.height = sz.toFixed(0) + 'px'; el.style.opacity = c.d > 14 ? (1 - (c.d - 14) / 4).toFixed(2) : '1'; n++; }
    for (let i = n; i < this._lmEls.length; i++) this._lmEls[i].style.display = 'none';
  }
  // loot no chão perto do jogador (para a área "Próximo" do inventário)
  nearLoot(R = 3.2) { const P = this.player.pos, out = []; const PICK = { stick: 'stick', stone: 'stone', mushroom: 'mushroom', crystal: 'crystal' }, PN = {}; /* capim de fibra do chão não entra na lista "Próximo": só se colhe com E (antes um clique sem querer colhia e, com a mochila cheia, caía um pacote de fibra no chão) */
    for (const d of this.drops) { if (Math.hypot(d.x - P[0], d.z - P[2]) > R || Math.abs((d.y ?? P[1]) - P[1]) > 2.5) continue; d.items.forEach((it, i) => { if (ITEMS[it[0]]) out.push({ src: 'drop', d, id: it[0], n: it[1], rad: !!it[2], ref: it }); }); }
    for (const o of this.world.pickups) { if (o.taken || Math.abs(o.x - P[0]) > R || Math.abs(o.z - P[2]) > R || Math.hypot(o.x - P[0], o.z - P[2]) > R) continue; const id = PICK[o.kind]; if (id) out.push({ src: 'pick', o, id, n: PN[o.kind] || 1, rad: false }); }
    for (const a of this.arrows) if (a.stuck && Math.hypot(a.p[0] - P[0], a.p[2] - P[2]) < R) out.push({ src: 'arrow', a, id: 'arrow', n: 1, rad: false });
    for (const v of this.vehicles.list) if (v.jack && Math.hypot(v.x - P[0], v.z - P[2]) < R + 2.4) out.push({ src: 'jack', v, id: 'jack', n: 1, rad: false });
    for (const v of this.vehicles.list) if (v.trunkOpen && this.territory.canOpen(v) && (v.trunk || []).some(Boolean)) { const q = this.vehicles.trunkPoint(v); if (Math.hypot(q[0] - P[0], q[2] - P[2]) > R) continue; v.trunk.forEach((it, i) => { if (it && ITEMS[it[0]]) out.push({ src: 'trunk', v, id: it[0], n: it[1], rad: !!it[2], ref: it }); }); }
    return out; }
  // opções ao clicar num item do chão (lista "Perto")
  groundActions(e) { const it = ITEMS[e.id]; if (!it) return []; const wear = it.slot || it.type === 'backpack' || it.type === 'suit' || this.isPack(e.id); const out = [];
    out.push([wear ? `🧥 Pegar / Equipar ${it.name}` : `🎒 Pegar ${it.name}`, () => this.takeWear(e)]);
    out.push([`✋ Segurar na mão`, () => this.takeHold(e)]); return out; }
  takeWear(e) { const it = ITEMS[e.id], d = e.d;
    if (e.src === 'drop' && (d.bag || this.isPack(e.id)) && d.items.length === 1) { if (!this.equip.back && !this.equip.suit) { const i = this.drops.indexOf(d); if (i < 0) return; this.drops.splice(i, 1); this.wearPackFrom(e.id, d.bag || []); return; } }
    const k = this.takeNear(e); if (!k) return; if ((it.slot || it.type === 'suit' || it.type === 'backpack') && this.equipFromSlot) { let j = -1; this.inv.slots.forEach((q, n) => { if (q && q.id === e.id) j = n; }); if (j >= 0) this.equipFromSlot(j); } }
  // clique num item do chão: vai para o inventário; se não couber, fica na mão (equip.handX, fora do inventário) — nunca some
  clickNear(e) { if (!e || e.src === 'jack') return; const it = ITEMS[e.id]; if (!it) return; if (e.src === 'drop' && (e.d.bag || this.isPack(e.id))) return this.takeWear(e);
    const room = this.inv.room(e.id) > 0 || (it.slot && this._autoWear); if (room || e.src === 'pick' || e.src === 'arrow') { const k = this.takeNear(e); if (k) return; }
    this.holdNear(e); }
  holdNear(e) { const it = ITEMS[e.id]; if (this.equip.handPack) return this.ui.toast('Suas mãos estão com uma mochila', 'warn'); if (this.equip.handX) this._dropHandX(); this._stashHand();
    let n = 1; if (e.src === 'drop') { const d = e.d, i = d.items.indexOf(e.ref); if (i < 0 || !this.drops.includes(d)) return; n = 1; if (e.n > 1) e.ref[1] = e.n - 1; else { d.items.splice(i, 1); if (!d.items.length) { this.drops.splice(this.drops.indexOf(d), 1); if (d.death) this.deathPos = null; } } }
    else if (e.src === 'trunk') { const T = e.v.trunk, i = T.indexOf(e.ref); if (i < 0) return; if (e.n > 1) e.ref[1] = e.n - 1; else T[i] = null; } else return this.ui.toast('Inventário cheio', 'warn');
    this.equip.handX = { id: e.id, n, rad: e.rad || 0 }; this.equip.hand = e.id; this.equip.debugHand = false; this.audio.play('pickup'); this.ui.toast(`✋ ${it.name} na mão (inventário cheio — abra espaço para guardar)`, 'info'); }
  _stashHand() { } // a mão aponta para um item do inventário; trocar não tira nada de lugar
  _dropHandX() { const X = this.equip.handX; if (!X) return; this.equip.handX = null; const P = this.player, f = [Math.sin(P.yaw), Math.cos(P.yaw)]; this.dropItem(X.id, X.n, [P.pos[0] + f[0] * 0.8, P.pos[1], P.pos[2] + f[1] * 0.8]); this.ui.toast(`${ITEMS[X.id].name} foi para o chão (não cabia no inventário)`, 'info'); }
  // item segurado fora do inventário: guarda sozinho quando abrir espaço; se trocar a mão sem espaço, vai para o chão
  _handXTick() { const X = this.equip.handX; if (!X) return; if ((this._hxT = (this._hxT || 0) - 1) > 0) return; this._hxT = 20;
    if (this.inv.room(X.id) >= X.n) { const keep = this.equip.hand === X.id; this.equip.handX = null; this.inv.add(X.id, X.n, { rad: X.rad }); if (keep) this.equip.hand = X.id; return; }
    if (this.equip.hand !== X.id) this._dropHandX(); }
  takeHold(e) { const d = e.d; if (e.src === 'drop' && (d.bag || this.isPack(e.id)) && d.items.length === 1) { if (this.equip.handPack) return this.ui.toast('Suas mãos já estão com uma mochila', 'warn'); const i = this.drops.indexOf(d); if (i < 0) return; this.drops.splice(i, 1); this.carryPack(e.id, d.bag || []); return; }
    const k = this.takeNear(e, true); if (!k) return this.ui.toast('Inventário cheio', 'warn'); if (this.equip.handPack) return this.ui.toast('Suas mãos estão com uma mochila — o item foi para o inventário', 'info'); this.equip.hand = e.id; this.equip.debugHand = false; this.audio.play('pickup'); this.ui.toast(`✋ ${ITEMS[e.id].name} na mão`, 'ok'); }
  takeNear(e, quiet) { const it = ITEMS[e.id]; if (!it) return 0; if (e.src === 'jack') return 0;
    if (e.src === 'trunk') { const T = e.v.trunk, i = T.indexOf(e.ref); if (i < 0) return 0; const k = this.inv.add(e.id, e.n, { rad: e.rad }); if (!k) { if (!quiet) this.ui.toast('Inventário cheio', 'warn'); return 0; } if (k < e.n) e.ref[1] = e.n - k; else T[i] = null; if (!quiet) { this.ui.toast(`+${k} ${it.icon} ${it.name} (porta-malas)`, 'ok'); this.audio.play('pickup'); } return k; }
    if (e.src === 'drop') { const d = e.d, i = d.items.indexOf(e.ref); if (i < 0 || !this.drops.includes(d)) return 0; if (d.bag) { if (this.equip.handPack) { if (!quiet) this.ui.toast('Suas mãos já estão com uma mochila', 'warn'); return 0; } this.drops.splice(this.drops.indexOf(d), 1); this.carryPack(d.items[0][0], d.bag); return 1; } if (this._autoWear(e.id)) { if (e.n <= 1) { d.items.splice(i, 1); if (!d.items.length) { this.drops.splice(this.drops.indexOf(d), 1); if (d.death) this.deathPos = null; } return 1; } e.ref[1] = e.n -= 1; } const kb = this._backFirst(e.id, e.n); if (kb) { if (kb >= e.n) { d.items.splice(i, 1); if (!d.items.length) { this.drops.splice(this.drops.indexOf(d), 1); if (d.death) this.deathPos = null; } return kb; } e.ref[1] = e.n -= kb; } const k = this.inv.add(e.id, e.n, { rad: e.rad ? RADV(e.rad) : this.world.toxicAt(d.x, d.z) > 0.2 ? 30 : 0 }); if (!k) { if (!quiet) this.ui.toast('Inventário cheio', 'warn'); return 0; }
      if (k < e.n) e.ref[1] = e.n - k; else d.items.splice(i, 1); if (!d.items.length) { this.drops.splice(this.drops.indexOf(d), 1); if (d.death) this.deathPos = null; } if (!quiet) { this.ui.toast(`+${k} ${it.icon} ${it.name}${e.rad ? ' ☢' : ''}`, 'ok'); this.audio.play('pickup'); } this._autoQuick && this._autoQuick(e.id); return k; }
    if (e.src === 'pick') { const o = e.o; if (o.taken) return 0; if (this.inv.room(e.id) < 1) { if (!quiet) this.ui.toast('Inventário cheio', 'warn'); return 0; } const n = e.id === 'stick' ? 1 + (Math.random() < 0.4) : e.n; this.give(e.id, n, quiet); if (o.kind === 'fiber' && Math.random() < 0.4) this.give('leaf', 1, true); if (o.kind === 'fiber') this._worm();
      o.taken = true; o.regrowAt = this.env.day + (o.kind === 'crystal' ? 4 : 1); if (o._grp) o._grp.dirty(o); if (!quiet) this.audio.play('pickup'); return n; }
    if (e.src === 'arrow') { const i = this.arrows.indexOf(e.a); if (i < 0 || this.inv.room('arrow') < 1) return 0; this.arrows.splice(i, 1); this.give('arrow', 1, quiet); return 1; }
    return 0; }
  // dentro da fumaça densa a tela fica cinza (não dá para ver nada)
  inSmoke(p) { if (!this.blasts || !this.blasts.clouds.length || !p) return false; return Math.max(this.blasts.densityAt(p[0], p[1] + 0.5, p[2]), this.blasts.densityAt(p[0], p[1] + 1.4, p[2])) > 0.35; }
  _smokeOv() { const e = this.cam.eye; if (!e || !this.blasts) return; const d = this.blasts.clouds.length ? this.blasts.densityAt(e[0], e[1], e[2]) : 0; let el = this._sov; if (!el) { el = document.createElement('div'); el.id = 'smokeOv'; document.body.appendChild(el); this._sov = el; } const o = (d * 0.94).toFixed(2); if (el._o !== o) { el._o = o; el.style.opacity = o; } }
  // clarão da explosão na tela (quem está olhando, sem nada na frente)
  boomFlash(p, s) { const P = this.player, e = this.cam.eye || [P.pos[0], P.pos[1] + 1.6, P.pos[2]]; const d = Math.hypot(p[0] - e[0], p[2] - e[2]); if (d > 90 * s) return;
    const q = [p[0], p[1] + 1, p[2]]; if (this.physics.rayFree(e, q, 0.05) < 0.9) return; const ang = Math.abs(((Math.atan2(p[0] - e[0], p[2] - e[2]) - this.cam.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI); const look = ang < 0.7 ? 1 : ang < 1.4 ? 0.55 : 0.2;
    const k = Math.min(1, s * look * Math.max(0.15, 1 - d / (90 * s))); let el = document.getElementById('boomOv'); if (!el) { el = document.createElement('div'); el.id = 'boomOv'; document.body.appendChild(el); }
    el.style.transition = 'none'; el.style.opacity = k.toFixed(2); void el.offsetWidth; el.style.transition = `opacity ${(0.35 + s * 0.6).toFixed(2)}s ease-out`; el.style.opacity = '0'; }
  // cratera: o chão afunda em volta da explosão (não mexe em estradas, prédios, construções, água e cavernas)
  crater(p, R, depth) { const w = this.world, C = 3, seen = new Set(), list = []; const n = Math.ceil(R / C) + 1;
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const v = w.digVertex(p[0] + i * C, p[2] + j * C); const key = v.gi + ',' + v.gj; if (seen.has(key)) continue; seen.add(key); const dd = Math.hypot(v.x - p[0], v.z - p[2]); if (dd > R) continue;
      const h = w.height(v.x, v.z); if (h < 0.4 || w.caveAt(v.x, v.z) || (w.onRoad && w.onRoad(v.x, v.z, 2.5)) || (w.bldAt && w.bldAt(v.x, v.z)) || this.build.pieces.some((q) => Math.hypot(q.x - v.x, q.z - v.z) < 3.4)) continue;
      const add = depth * (1 - Math.pow(dd / R, 2)); if (add < 0.08) continue; list.push([v.gi, v.gj, Math.min(6, v.d + add)]); }
    if (!list.length) return; w.setDigs(list); this._dropGrass(p[0], p[2], R + 1); const P = this.player; if (Math.hypot(P.pos[0] - p[0], P.pos[2] - p[2]) < R + 2) P.onGround = false; }
  // C4: derruba árvores e quebra rochas no raio
  wreck(p, R) { const w = this.world; let t = 0, r = 0;
    for (const tr of w.trees) { if (tr.felled || Math.abs(tr.x - p[0]) > R || Math.abs(tr.z - p[2]) > R) continue; const d = Math.hypot(tr.x - p[0], tr.z - p[2]); if (d > R) continue; if (!tr.collider) { tr.felled = true; tr.regrowAt = this.env.day + 3; continue; } this._fellTree(tr, Math.atan2(tr.x - p[0], tr.z - p[2])); t++; }
    for (const o of w.rocks) { if (o.mined || Math.abs(o.x - p[0]) > R || Math.abs(o.z - p[2]) > R || Math.hypot(o.x - p[0], o.z - p[2]) > R * 0.8) continue; o.mined = true; o.regrowAt = this.env.day + 3; if (o.collider) o.collider.ghost = true; if (o._grp) o._grp.dirty(o); this.fx.burst([o.x, o.y + 0.5, o.z], 20, [0.55, 0.53, 0.5], 6, 1.0, 0.1); r++; }
    if (t + r) this.audio.play('rockbreak', { at: p, vol: 0.9 }); }
  structCost(type) { return STR.costOf(type, STR.placeTier(type)); }
  heroOn(L) { return !!L && L.hero != null && !L.suit && !L.sex2; } heroParts(L) { return this.heroOn(L) ? this.hero.outfit(L) : null; } // personagem do GLB original (sem traje especial)
  buildAvatarMesh(look) { const L = { ...LOOK_DEFAULT, ...look }; return buildPlayerMesh(this.playerAssets.skel, this.heroOn(L) && this.hero.lib ? { ...L, noBody: true } : L); }
  // multiplayer: entrar no mundo do dono (fotografia do mundo) — o personagem de cada um fica salvo no próprio navegador
  _mpKey() { return this.sharedCode ? 'ilhaperdida_mp_c_' + this.sharedCode : 'ilhaperdida_mp_' + (this.net.worldName || 'mundo').replace(/[^a-z0-9]/gi, '_').slice(0, 30); }
  _mpEnterClient(s) {
    this.audio.init(); this.resetWorld(); const w = this.world; this.netClient = true;
    const M = w.mods; for (const k of ['trees', 'treeHp', 'rocks', 'bushes', 'pickups', 'hives']) for (const [id, v] of (s.world && s.world[k]) || []) M[k].set(id, v); this.stream.reapply();
    this.openDoors = new Set(s.world.openDoors || []); this.brokenGlass = new Set(s.world.brokenGlass || []); this.graves = (s.world.graves || []).map(([x, y, z, rot, name]) => ({ x, y, z, rot, name }));
    const C = new Map(w.crates.map((o) => [o.id, o])); for (const [id, at] of s.world.crates || []) { const o = C.get(id); if (o) { o.looted = true; o.regrowAt = at; } }
    for (const [id, at] of s.world.specials || []) { const o = w.specials[id]; if (o) { o.taken = true; o.regrowAt = at; this.groups.ratfold.dirty(o); } }
    const CA = new Map(w.props.filter((q) => q.kind === 'car').map((q) => [q.id, q])); for (const [id, at] of s.world.cars || []) { const o = CA.get(id); if (o) { o.looted = true; o.regrowAt = at; } }
    this._dirtyAll(); this.build.load(s.pieces || []); (s.pieces || []).forEach((r) => { const p = this.build.pieces.find((q) => Math.abs(q.x - r.x) < 1e-3 && Math.abs(q.z - r.z) < 1e-3 && Math.abs(q.y - r.y) < 1e-3 && q.type === r.type && !q.uid); if (p) p.uid = r.uid; });
    this.drops = (s.drops || []).map((d) => ({ ...d, items: (d.items || []).filter((it) => ITEMS[it[0]]) })); this.logs = (s.logs || []).map(([x, y, z, rot]) => ({ x, y, z, rot })); this.env.load(s.env);
    const mine = this._loadJSON(this._mpKey()); const P = this.player;
    if (mine && mine.skills) this.skills = new SkillSet(mine.skills);
    if (mine && mine.inv) { this.inv.load(mine.inv); this.equip = { ...this.freshEquip(), ...mine.equip }; this.quick = mine.quick || Array(8).fill(null); this.stream.flush(mine.pos); P.revive(); P.setPosition(...mine.pos); Object.assign(P.stats, mine.stats || {}); P.stats.hp = Math.max(1, P.stats.hp); }
    else { this.equip = this.freshEquip(); this.inv.load([]); this.quick = Array(8).fill(null); const hp = (s.host && s.host.pos) || [w.spawn.x, w.spawn.y, w.spawn.z]; const x = hp[0] + 3, z = hp[2] + 3; this.stream.flush([x, 0, z]); P.revive(); P.setPosition(x, Math.max(this.world.height(x, z), 0), z); this.freshBody(); Object.assign(P.stats, { hunger: 85, thirst: 80, energy: 90 }); }
    this._applyBack(); this.syncHand(); this.applyLook && this.applyLook(); this.cam.pivot = null; this.playTime = 1; this.start();
  }
  _mpSavePlayer() { const P = this.player; if ((!this.netClient && !(this.sharedHost && this._prevSaveKey)) || P.dead) return; this._saveJSON(this._mpKey(), { pos: P.pos.map((v) => +v.toFixed(2)), stats: { ...P.stats }, inv: this.inv.serialize(), equip: { ...this.equip, debugHand: undefined }, quick: this.quick, skills: [...(this.skills || [])] }); }
  _mpRestore() { this._mpSavePlayer(); this.netClient = false; this.resetWorld(); }
  // projeto aberto nas mãos durante a animação de construir
  _renderSheet(items) { const P = this.player, A = P.anim.action; if (!A || A.clip !== P.clips.blueprint || A.ending) return; const I = P.assets.skel.index; const W = mat4.mul(mat4.create(), P.model, P.anim.world[I.chest]); const m = mat4.mul(mat4.create(), W, mat4.fromTRS(mat4.create(), [0, 0.02, 0.5], quat.fromEuler(-0.25, 0, 0), [1, 1, 1])); items.push({ mesh: this._sheetMesh, model: m, sphere: [P.pos[0], P.pos[1] + 1.3, P.pos[2], 1.5], doubleSided: true }); }
  _updateProjectiles(dt) {
    const P = this.player; const keep = [];
    for (const b of this.projectiles) {
      b.life -= dt; const steps = Math.max(3, Math.ceil(Math.hypot(...b.v) * dt / 0.1)); /* passos de 10 cm: a bala não atravessa parede fina */ let dead = b.life <= 0;
      if (b.mortar) { b.age += dt; b.v[1] -= 9.8 * dt; this.fx.parts.push({ p: b.p.slice(), v: [(Math.random() - 0.5) * 0.3, 0.4, (Math.random() - 0.5) * 0.3], life: 1.4, max: 1.4, col: [0.55, 0.55, 0.55], size: 0.26, grav: -0.3, smoke: true }); if (dead) { if (!b.vis) this.explode(b.p, b.src); continue; } }
      else if (b.missile) {
        b.age += dt; const tgt = [P.pos[0], P.pos[1] + 1.0, P.pos[2]]; const sp = Math.hypot(...b.v); const want = [tgt[0] - b.p[0], tgt[1] - b.p[1], tgt[2] - b.p[2]]; const wl = Math.hypot(...want) || 1;
        const turn = Math.min(1, dt * (b.age > 0.35 ? 1.5 : 0.2)); for (let k = 0; k < 3; k++) b.v[k] += ((want[k] / wl) * sp - b.v[k]) * turn;
        const nl = Math.hypot(...b.v) || 1; for (let k = 0; k < 3; k++) b.v[k] = (b.v[k] / nl) * Math.min(22, sp + dt * 4);
        this.fx.parts.push({ p: b.p.slice(), v: [(Math.random() - 0.5) * 0.3, 0.4, (Math.random() - 0.5) * 0.3], life: 1.1, max: 1.1, col: [0.55, 0.55, 0.55], size: 0.22, grav: -0.3, smoke: true });
        if (dead) { this.explode(b.p, b.src); continue; }
      }
      for (let k = 0; k < steps && !dead; k++) {
        b.p[0] += b.v[0] * dt / steps; b.p[1] += b.v[1] * dt / steps; b.p[2] += b.v[2] * dt / steps;
        if (b.p[1] < this.world.height(b.p[0], b.p[2])) { dead = true; if (b.missile && !b.vis) this.explode(b.p, b.src); break; }
        { let wall = null; for (const c of this.physics.query(b.p[0], b.p[2], 0.2)) { if (c.ghost || c.creature || c.player || c.camOnly || c.shotThru) continue; if (c.dyn && !(c.vehicle && c.vehicle !== this.vehicles.driving && !b.missile)) continue; if (b.p[1] < c.y0 || b.p[1] > c.y1 || !this.physics.insideXZ(c, b.p[0], b.p[2], 0)) continue; if (c.glass) { this.breakGlass(c.glass, b.p.slice()); continue; } wall = c; break; }
          if (wall) { dead = true; if (b.missile) { if (!b.vis) this.explode(b.p, b.src); } else { this.fx.burst(b.p.slice(), 6, [1, 0.8, 0.4], 2.5, 0.25, 0.03); this._envHit(wall, b.p.slice(), b.dmg); } break; } }
        if (this.physics.pointBlocked(b.p[0], b.p[1], b.p[2], 0.02, null)) { if (b.missile) { if (!b.vis) this.explode(b.p, b.src); } else this.fx.burst(b.p, 8, [1, 0.6, 0.25], 2.5, 0.25, 0.04); dead = true; } if (dead) break; /* parede/construção primeiro: quem está atrás dela não leva o tiro */
        if (this.net.host && this.net.peers.size) { let hitAv = null; for (const pr of this.net.peers.values()) { const c = pr.av; if (!c || c.dead) continue; const ay = Math.max(c.pos[1] + 0.2, Math.min(c.pos[1] + 1.7, b.p[1])); if (Math.hypot(b.p[0] - c.pos[0], b.p[1] - ay, b.p[2] - c.pos[2]) < (b.missile ? 0.8 : 0.45)) { hitAv = pr; break; } } if (hitAv) { if (b.missile) this.explode(b.p, b.src); else if (!b.web) this.net.sendHitTo(hitAv.id, b.dmg, { ranged: true, shot: true }, b.src); dead = true; break; } }
        const dy = Math.max(P.pos[1] + 0.2, Math.min(P.pos[1] + 1.7, b.p[1])); const dd = Math.hypot(b.p[0] - P.pos[0], b.p[1] - dy, b.p[2] - P.pos[2]);
        if (!P.dead && !(b.miss && !b.missile) && dd < (b.missile ? 0.8 : 0.45)) { if (b.missile) { if (!b.vis) this.explode(b.p, b.src); } else if (b.web) { P.webbed = Math.max(P.webbed || 0, 4); this.damage(b.dmg, 'teia da aranha', true); this.audio.play('webHit'); if (!this._webT || this.env.elapsed - this._webT > 3) { this._webT = this.env.elapsed; this.ui.toast('🕸 Você foi atingido por teia! Está mais lento.', 'warn'); } } else { const head = b.p[1] - P.pos[1] > (P.crouch ? 1.05 : 1.5); const chest = !head && b.p[1] - P.pos[1] > (P.crouch ? 0.7 : 1.0); const hm = head ? (this.equip.hat === 'milhelmet' ? 2 : 5) : 1; if (head && this.equip.hat === 'milhelmet') this.wear('hat', 200); this.playerHit(b.dmg * hm, b.src, { ranged: true, chest, cal: b.dmg, sure: true }); if (head) this.ui.toast(this.equip.hat === 'milhelmet' ? '⛑️ O capacete segurou o tiro na cabeça!' : '💥 Tiro na cabeça!', 'warn'); } dead = true; break; }
      }
      if (!dead) keep.push(b);
    }
    this.projectiles = keep;
  }
  // tiro de NPC/robô que acerta construção ou veículo: causa dano (barra de vida aparece em cima) e deixa o furo
  // cerca de casa: quebra só o pedaço atingido (tiro, explosão, carro); fica salvo e vai para todos
  breakFence(f, p, hw, net) { if (!f || f.kind !== 'wfence') return; const k = STREAM.fenceKey(f), c = Math.cos(f.rot), s = Math.sin(f.rot); const lx = (p[0] - f.x) * c - (p[2] - f.z) * s; const L2 = f.len / 2; const a = Math.max(-L2, lx - hw), b = Math.min(L2, lx + hw); if (b <= a) return;
    const H = (this.fenceHoles || (this.fenceHoles = new Map())); const list = (H.get(k) || []).concat([[a, b]]).sort((u, v) => u[0] - v[0]); const out = []; for (const q of list) { const o = out[out.length - 1]; if (o && q[0] <= o[1] + 0.2) o[1] = Math.max(o[1], q[1]); else out.push(q.slice()); } H.set(k, out);
    this.fx.burst([p[0], f.y + 0.6, p[2]], 12, [0.55, 0.42, 0.28], 3, 0.8, 0.06); this.audio.play('chop', { at: [p[0], f.y + 0.6, p[2]], vol: 0.6 }); if (this.stream && this.stream.reloadPropBucket) this.stream.reloadPropBucket(f); if (!net && this.net && this.net.active) this.net.send({ to: 'all', t: 'fence', k, h: out }); }
  _envHit(col, p, dmg) { if (col.fence) this.breakFence(col.fence, p, 0.22); if (col.vehicle) { this.vehicles.shot(col.vehicle, p, dmg); return; } if (col.piece && this.struct) { if (!(this.territory && this.territory.shot(col.piece, dmg * 0.5, p))) this.struct.shot(col.piece, dmg * 0.8, p); } if (!col.tree) { const L = this.bulletHoles || (this.bulletHoles = []); L.push([p[0], p[1], p[2], col.vehicle ? 1 : 0, this.env.elapsed || 0]); if (L.length > 220) L.shift(); } }
  envBulletHit(from, to, dmg) { const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]; const L = Math.hypot(...d) || 1; for (let k = 0; k < 3; k++) d[k] /= L; const h = this.guns._worldTrace(from, d, L + 4); if (!h) return null; if (h.col) this._envHit(h.col, h.p, dmg); this.guns._impact({ ...h, t: undefined }); return h; }
  knockback(yaw, force) { const P = this.player; if (P.dead) return; P.vel[0] += Math.sin(yaw) * force; P.vel[2] += Math.cos(yaw) * force; if (!P.swimming) { P.vel[1] = 4; P.onGround = false; P.airTime = 0.3; } }
  // ---------- cavar com a picareta: abre um buraco (até 6 m), dá areia; as paredes ficam com no máximo ~45° (alargue para ir mais fundo) ----------
  // faca na mão + olhando para o chão: cavar a terra para tirar minhocas (não tem na areia da praia, no deserto nem na neve)
  wormSpot() { const P = this.player, w = this.world; if (!P.onGround || P.swimming || P.climb || this.vehicles.driving || (this.cam.pitch || 0) < 0.5) return null;
    const x = P.pos[0] + Math.sin(P.yaw) * 1.1, z = P.pos[2] + Math.cos(P.yaw) * 1.1, h = w.height(x, z); if (h < WATER + 0.05) return null;
    const bio = w.biome(x, z); if (h < 2.8 || bio === 'desert' || bio === 'snow') return null; if (this.inCaveAt && this.inCaveAt(P.pos)) return null;
    const key = Math.floor(x / 4) + ',' + Math.floor(z / 4); this._wormDug = this._wormDug || {}; const day = this.env.elapsed / this.env.dayLength;
    if (this._wormDug[key] && day - this._wormDug[key] < 1) return { ok: false, x, z, key, why: 'já cavou aqui — tente outro lugar' };
    if (this.inv.room('bait_worm') < 1) return { ok: false, x, z, key, why: 'sem espaço para minhocas' };
    return { ok: true, x, z, y: h, key, bio }; }
  digWorms(ws) { const day = this.env.elapsed / this.env.dayLength; this._wormDug = this._wormDug || {}; this._wormDug[ws.key] = day;
    this.fx && this.fx.burst && this.fx.burst([ws.x, ws.y + 0.05, ws.z], 10, [0.32, 0.24, 0.16], 2.2, 0.5, 0.05, 6);
    const rain = this.env.cur.rain > 0.3, n = Math.random() < (ws.bio === 'swamp' || rain ? 0.95 : 0.75) ? 1 + (Math.random() < (rain ? 0.6 : 0.3) ? 1 : 0) + (Math.random() < 0.12 ? 1 : 0) : 0;
    if (!n) { this.ui.toast('Cavou, mas não achou minhoca aqui', 'info'); return 0; }
    const got = this.give('bait_worm', n, true); this.ui.toast(`🪱 Tirou ${n} minhoca${n > 1 ? 's' : ''} da terra (isca de pesca)`, 'info'); return n; }
  digTarget() { const P = this.player, w = this.world, c = this.cam; let fx = P.pos[0] + Math.sin(P.yaw) * 1.4, fz = P.pos[2] + Math.cos(P.yaw) * 1.4;
    if (c && c.eye && c.target) { const e = c.eye, d0 = [c.target[0] - e[0], c.target[1] - e[1], c.target[2] - e[2]], L = Math.hypot(...d0) || 1, d = d0.map((q) => q / L); for (let t = 0.5; t < 14; t += 0.25) { const x = e[0] + d[0] * t, y = e[1] + d[1] * t, z = e[2] + d[2] * t; if (y <= w.height(x, z)) { if (Math.hypot(x - P.pos[0], z - P.pos[2]) < 5.5) { fx = x; fz = z; } break; } } }
    const v = w.digVertex(fx, fz); v.h = w.height(v.x, v.z); return v; }
  digBlocked(v, canal = false) { const w = this.world, R = 3.4; if (this.struct && this.struct.foreignFlagNear(v.x, v.z, STR.FLAG_R + 4)) return 'Território de outro jogador — não dá para cavar aqui (para entrar, só derrubando)'; const near = (o) => Math.abs(o.x - v.x) < R && Math.abs(o.z - v.z) < R; if (w.bunkerCell && (w.bunkerCell(v.x, v.z) || w.bunkerCell(v.x + 3, v.z) || w.bunkerCell(v.x - 3, v.z) || w.bunkerCell(v.x, v.z + 3) || w.bunkerCell(v.x, v.z - 3))) return 'Chão de concreto do bunker — não dá para cavar aqui';
    if (w.trees.some((t) => near(t))) return 'Raízes de árvore aqui — cave mais longe das árvores';
    if (w.rocks.some((o) => near(o) && !o.mined)) return 'Há uma rocha aqui — minere-a primeiro';
    if (this.build.pieces.some((p) => near(p))) return 'Tem uma construção em cima';
    if (w.bushes.some((o) => Math.abs(o.x - v.x) < 2.6 && Math.abs(o.z - v.z) < 2.6)) return 'Tem um arbusto aqui — cave um pouco mais longe';
    if (w.pickups.some((o) => !o.taken && Math.abs(o.x - v.x) < 2.4 && Math.abs(o.z - v.z) < 2.4)) return 'Pegue primeiro o que está no chão aqui';
    if (this.world.cityAt && this.world.cityAt(v.x, v.z, 8)) return 'Chão de cidade é duro demais para cavar';
    { const st = (this.world.sites || []).find((s) => ['city', 'village', 'industry', 'military', 'port'].includes(s.kind) && Math.hypot(s.x - v.x, s.z - v.z) < s.r + 6); if (st) return `Chão de ${st.kind === 'military' ? 'área militar' : st.kind === 'port' ? 'porto' : st.kind === 'industry' ? 'zona industrial' : 'cidade'} (asfalto/concreto) — só dá para cavar em terra`; }
    if (this.world.onRoad(v.x, v.z, 1.5)) return 'Não dá para cavar a estrada';
    if (this.physics.query(v.x, v.z, 2.5).some((c) => !c.dyn && !c.piece && this.physics.insideXZ(c, v.x, v.z, 2.2))) return 'Tem algo construído aqui';
    if (!canal && v.h - 0.5 < WATER + 0.8) return ITEMS[this.equip.hand] && ITEMS[this.equip.hand].canal ? 'Para trazer água, comece o canal na beira do rio/lago e vá cavando a partir dele' : 'Mais fundo a água invadiria o buraco (com a pá de ferro dá para abrir um canal a partir do rio)';
    return null; }
  // tapar o buraco com terra (botão direito com a picareta): devolve 1 m de terra no ponto mirado
  fillDig(v) { const w = this.world; if (!v || v.d <= 0) return false; if (this.inv.count('dirt') < 2 && this.inv.count('sand') < 2) { this.ui.toast('Precisa de 2 terra (ou areia) para tapar', 'warn'); return false; } if (this.inv.count('dirt') >= 2) this.inv.remove('dirt', 2); else this.inv.remove('sand', 2);
    w.setDig(v.gi, v.gj, Math.max(0, v.d - 1)); this.audio.play('build', { vol: 0.5 }); this.fx.burst([v.x, w.height(v.x, v.z) + 0.2, v.z], 10, [0.5, 0.4, 0.28], 2, 0.5, 0.06, -3); return true; }
  /* pá de ferro abrindo canal: se do lado já tem água (rio, lago ou canal), cava até abaixo do nível da água e ela entra */
  _canalOk(v, hand) { if (!hand || !hand.canal) return false; const w = this.world; if (v.h <= WATER - 0.6) return false; for (const [a, b] of [[3, 0], [-3, 0], [0, 3], [0, -3], [2.2, 2.2], [-2.2, 2.2], [2.2, -2.2], [-2.2, -2.2]]) if (w.height(v.x + a, v.z + b) < WATER - 0.25) return true; return false; }
  dig(v, hand) { const w = this.world; const canal = this._canalOk(v, hand); const why = this.digBlocked(v, canal);
    if (!why && canal) { const nd = v.d + (v.h - (WATER - 1.1)); if (nd > 12) { this.ui.toast('⛏ Terreno alto demais aqui para a água subir — o canal só segue por terra baixa', 'warn'); return false; }
      if (!this.digHp) this.digHp = new Map(); const key = 'c' + v.gi + ',' + v.gj; const hp = (this.digHp.get(key) || 0) + 1; this.fx.burst([v.x, v.h + 0.2, v.z], 12, [0.5, 0.4, 0.28], 2.5, 0.6, 0.06, -3); this.audio.play('mine');
      if (hp < 2) { this.digHp.set(key, hp); return true; } this.digHp.delete(key); w.setDig(v.gi, v.gj, nd); this.audio.play('splash', { at: [v.x, WATER, v.z], vol: 0.7 }); this._dropGrass(v.x, v.z, 4); const de = w.biome(v.x, v.z) === 'desert'; this.give(de ? 'sand' : 'dirt', 2);
      if (!this._canalTip) { this._canalTip = 1; this.ui.toast('💧 A água entrou no canal! Continue cavando a partir dele para levar a água até onde quiser', 'ok'); } return true; } if (why) { this.audio.play('mine'); this.ui.toast('⛏ ' + why, 'warn'); return false; }
    const MAX = 12, STEP = 1.0; if (v.d >= MAX) { this.ui.toast('⛏ Fundo máximo do buraco (12 m)', 'info'); return false; }
    if (!this.digHp) this.digHp = new Map(); const key = v.gi + ',' + v.gj; let hp = this.digHp.get(key); const need = hand && hand.tool === 'pickaxe' ? (ITEMS[this.equip.hand] && /scrap|iron/.test(this.equip.hand) ? 2 : 3) : 5; if (!hp || hp.d0 !== v.d) hp = { n: 0, need, d0: v.d }; hp.n++; hp.t = performance.now();
    let nmin = 1e9; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) nmin = Math.min(nmin, (w.digs.get((v.gj + b) * (64 * 54 + 1) + v.gi + a) || 0));
    if (v.d + STEP > nmin + 4) { this.audio.play('mine'); this.ui.toast('⛏ Alargue o buraco (cave ao redor) para ir mais fundo', 'warn'); this.digHp.delete(key); return false; }
    if (hp.n < hp.need) { this.digHp.set(key, hp); w.setDig(v.gi, v.gj, v.d + 0.12); hp.d0 = v.d + 0.12; this.audio.play('mine'); this.fx.burst([v.x, v.h + 0.2, v.z], 10, [0.55, 0.45, 0.3], 2.5, 0.6, 0.06, -3); this.cam.shake = 0.06; return true; } // cava, cava…
    this.digHp.delete(key); w.setDig(v.gi, v.gj, Math.min(MAX, v.d - 0.12 * (hp.need - 1) + STEP)); this.audio.play('rockbreak', { vol: 0.5 }); // …e o bloco afunda this._dropGrass(v.x, v.z, 4); this.audio.play('mine'); this.fx.burst([v.x, v.h + 0.2, v.z], 18, [0.55, 0.45, 0.3], 3, 0.7, 0.08, -3); this.cam.shake = 0.12;
    const de = w.biome(v.x, v.z) === 'desert'; this.give(de ? 'sand' : 'dirt', de ? 3 : 2); if (Math.random() < (v.d > 2 ? 0.35 : 0.12)) this.give('stone', 1); if (w.toxicAt && w.toxicAt(v.x, v.z) > 0 && Math.random() < 0.2) this.give('scrap', 1);
    this.digCount = (this.digCount || 0) + 1; return true; }
  _meleeHit(dmg, reach, type) {
    const P = this.player; let best = null, bd = 1e9;
    for (const c of this.creatures.list) { if (c.dead) continue; const dx = c.pos[0] - P.pos[0], dz = c.pos[2] - P.pos[2]; const d = Math.hypot(dx, dz) - c.def.radius * c.def.scale;
      if (d > reach || Math.abs(c.pos[1] - P.pos[1]) > 1.8) continue; if (this.physics.rayFree([P.pos[0], P.pos[1] + 1.1, P.pos[2]], [c.pos[0], c.pos[1] + 0.6 * c.def.scale, c.pos[2]], 0.02, null) < 0.97) continue; const ang = Math.abs(angleDiff(P.yaw, Math.atan2(dx, dz))); if (ang > 1.0) continue; if (d < bd) { bd = d; best = c; } }
    if (best && type === 'punch' && best.def.robot) { dmg = Math.min(dmg * 0.04, 0.6); /* soco em robô: quase nada (até o inseto robô aguenta dezenas de socos) */ this.audio.play('metalHit', { at: best.pos, vol: 0.6 }); if (!this._punchBotTip || this.env.elapsed - this._punchBotTip > 60) { this._punchBotTip = this.env.elapsed; this.ui.toast('🤖 Soco em robô quase não faz efeito (é metal) — use uma arma ou ferramenta', 'warn'); } } /* robô é de metal: na mão limpa demora muito para matar */
    if (best) { const crit = P.crouch && best.state === 'wander' ? 2 : 1; this.creatures.damage(best, dmg * crit * (this.admin ? this.admin.dmgMul(best) : 1), P.yaw); if (crit > 1) this.ui.toast('Ataque furtivo! Dano dobrado', 'ok'); this.cam.shake = 0.25; if (type === 'punch') this.audio.play('punch'); }
    return !!best;
  }
  // tronco caído: cada golpe de machado solta lascas; ao final vira galhos e fibra e o tronco some
  _chopLog(l, hand) {
    if (!this.logs.includes(l)) return; l.hp = (l.hp ?? 3) - (hand.chop || 1); this.audio.play('chop');
    this.fx.burst([l.x, l.y + 0.35, l.z], 14, [0.75, 0.6, 0.38], 3, 0.6, 0.05);
    if (l.hp > 0) return;
    this.logs.splice(this.logs.indexOf(l), 1);
    this.fx.burst([l.x, l.y + 0.3, l.z], 30, [0.55, 0.42, 0.28], 4, 0.9, 0.07); this.audio.play('rockbreak', { vol: 0.5 });
    { const Y = Math.max(hand.yield || 1, l.yield || 1); this.give('stick', (3 + Math.floor(Math.random() * 3)) * Y); this.give('fiber', (2 + Math.floor(Math.random() * 2)) * Y); }
  }
  // flechas: projéteis com gravidade; cravam no cenário e podem ser recolhidas
  // projéteis do jogador (balas e flechas) com gravidade e arrasto; flechas cravam e podem ser recolhidas
  // feixe de tiro: o rastro some rapidinho quando a bala acerta algo
  _streakEnd(a) { const sp = Math.hypot(...a.v) || 1; (this.streaks = this.streaks || []).push({ p: a.p.slice(), d: a.v.map((x) => x / sp), L: this._streakLen(a), t: 0.07, max: 0.07 }); }
  _streakLen(a) { const sp = Math.hypot(...a.v); return Math.min(a.dist + 0.3, Math.max(2.2, Math.min(9, sp * 0.032))); }
  // buraco de bala de titânio no robô: preso ao osso mais perto do impacto, acompanha o movimento (até 30 por robô)
  _robotHole(c, p, dir) { if (!c.anim || !c.anim.world || !c.skel || !c.model) return; let bi = -1, bd = 1e9; const n = c.anim.world.length;
    for (let i = 0; i < n; i++) { const m = mat4.mul(mat4.create(), c.model, c.anim.world[i]); const d = Math.hypot(m[12] - p[0], m[13] - p[1], m[14] - p[2]); if (d < bd) { bd = d; bi = i; } } if (bi < 0) return;
    const inv = mat4.invert(mat4.create(), mat4.mul(mat4.create(), c.model, c.anim.world[bi])); if (!inv) return; const q = [p[0] - dir[0] * 0.02, p[1] - dir[1] * 0.02, p[2] - dir[2] * 0.02];
    const l = [inv[0] * q[0] + inv[4] * q[1] + inv[8] * q[2] + inv[12], inv[1] * q[0] + inv[5] * q[1] + inv[9] * q[2] + inv[13], inv[2] * q[0] + inv[6] * q[1] + inv[10] * q[2] + inv[14]];
    const H = c.holes || (c.holes = []); H.push({ bi, l, t: this.env.elapsed || 0 }); if (H.length > 30) H.shift(); this.fx.burst(p.slice(), 10, [3, 2.2, 1], 4, 0.3, 0.025, 6); }
  spawnShot(p, v, o) { if (o.from) o.off = [o.from[0] - p[0], o.from[1] - p[1], o.from[2] - p[2]]; const A = { p: p.slice(), v: v.slice(), v0: Math.hypot(...v), dist: 0, life: Math.max(2, (o.range || 200) / Math.hypot(...v) * 2.5), stuck: false, ...o }; this.arrows.push(A); if (A.mine && this.gore) { const sp = A.v0 || 1; this.gore.tryKillcam(A, p, A.aimDir || [v[0] / sp, v[1] / sp, v[2] / sp]); } /* previsão pela linha da mira */
    if (this.arrows.length > 160) { const i = this.arrows.findIndex((a) => a.stuck); this.arrows.splice(i >= 0 ? i : 0, 1); } }
  // impacto do foguete / granada
  _boom(a, p) { const q = [p[0], p[1] + 0.1, p[2]];
    if (a.boom === 'arrow_exp') { this.explode(q, null, { r: 4.5, dmg: 210, playerDmg: 75, pr: 3.8, kind: 'grenade', cause: 'flecha explosiva', vis: 'frag', crater: [1.6, 0.3], flash: 1 }); this.noise && this.noise(q, 80, 'explosão'); return; } // menor que a granada, forte no impacto
    if (a.boom === 'arrow_shock') { if (this.shock) this.shock.zap(q, { kind: 'arrow' }); return; }
    if (a.boom === 'rocket') this.explode(q, null, { r: 5.5, dmg: 170, playerDmg: 85, pr: 5, kind: 'rocket', cause: 'foguete', vis: 'frag', crater: [3.5, 0.7], flash: 1 });
    else if (a.btype === 'gren_gas') { this.audio.play('steam', { at: q }); this.fx.burst(q, 18, [0.4, 0.7, 0.2], 3, 0.8, 0.2, -0.5); this.clouds.push({ p: q, r: 5, t: 12, max: 12, kind: 'gas', emit: 0 }); }
    else if (a.btype === 'gren_smoke') { this.audio.play('steam', { at: q }); this.fx.burst(q, 18, [0.7, 0.7, 0.72], 3, 0.8, 0.2, -0.5); this.clouds.push({ p: q, r: 9, t: 25, max: 25, kind: 'smoke', emit: 0, noFx: true }); if (this.blasts) this.blasts.smokeCloud([q[0], this.world.height(q[0], q[2]), q[2]], { dur: 25, R: 11 }); }
    else this.explode(q, null, { r: 6, dmg: 230, playerDmg: 60, pr: 5.5, kind: 'grenade', cause: 'granada', vis: 'frag', crater: [3, 0.5], flash: 1, glNade: true }); } // granada do lança-granadas: forte o bastante para derrubar um robô comum com 1–2 tiros
  _updateClouds(dt) { const P = this.player; this.clouds = (this.clouds || []).filter((c) => (c.t -= dt) > 0);
    for (const c of this.clouds) { const f = Math.min(1, c.t / 3); c.emit -= dt; if (c.emit <= 0 && !c.noFx) { c.emit = 0.06; for (let k = 0; k < 3; k++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * c.r * 0.9; const col = c.kind === 'gas' ? [0.42 + Math.random() * 0.1, 0.68, 0.22] : [0.66, 0.66, 0.68];
          this.fx.parts.push({ p: [c.p[0] + Math.cos(a) * d, c.p[1] + Math.random() * 1.6, c.p[2] + Math.sin(a) * d], v: [(Math.random() - 0.5) * 0.4, 0.15, (Math.random() - 0.5) * 0.4], life: 3.2 * f + 0.5, max: 3.2 * f + 0.5, col, size: 1.1 + Math.random() * 0.6, grav: -0.03, smoke: true }); } }
      if (c.kind === 'gas') { if (!P.dead && Math.hypot(P.pos[0] - c.p[0], P.pos[2] - c.p[2]) < c.r && Math.abs(P.pos[1] - c.p[1]) < 3 && !this.equip.suit) { this._gasT = (this._gasT || 0) - dt; if (this._gasT <= 0) { this._gasT = 1; this.damage(5, 'gás tóxico', true); this.audio.play('cough'); this.cam.shake = Math.max(this.cam.shake, 0.15); } }
        for (const k of this.creatures.list) if (!k.dead && !k.def.heavyArmor && Math.hypot(k.pos[0] - c.p[0], k.pos[2] - c.p[2]) < c.r) { k._gasT = (k._gasT || 0) - dt; if (k._gasT <= 0) { k._gasT = 1; this.creatures.damage(k, k.def.robot ? 6 : 12, 0, 'gas'); } } } } }
  // a fumaça bloqueia a visão
  smokeBlocks(a, b) { for (const c of this.clouds || []) { if (c.kind !== 'smoke' || c.t < 1.5) continue; const dx = b[0] - a[0], dz = b[2] - a[2]; const L2 = dx * dx + dz * dz || 1; let t = ((c.p[0] - a[0]) * dx + (c.p[2] - a[2]) * dz) / L2; t = Math.max(0, Math.min(1, t));
      if (Math.hypot(a[0] + dx * t - c.p[0], a[2] + dz * t - c.p[2]) < c.r * 0.8) return true; } return false; }
  spawnArrow(p, v, dmg) { this.spawnShot(p, v, { dmg, arrow: true, range: 140 }); }
  _updateArrows(dt) {
    const keep = [];
    const dtG = dt;
    for (const a of this.arrows) { dt = a.kcSlow ? dtG * a.kcSlow : dtG;
      if (a.stuck) { a.life -= dt; if (a.life > 0) keep.push(a); continue; }
      a.life -= dt; if (a.life <= 0) { if (a.boom) this._boom(a, a.p); continue; }
      if (a.boom) { const sp = Math.hypot(...a.v) || 1; const back = [a.p[0] - a.v[0] / sp * 0.4, a.p[1] - a.v[1] / sp * 0.4, a.p[2] - a.v[2] / sp * 0.4]; if (a.boom === 'rocket') { this.fx.parts.push({ p: back, v: [(Math.random() - 0.5) * 0.4, 0.3, (Math.random() - 0.5) * 0.4], life: 1.6, max: 1.6, col: [0.62, 0.62, 0.62], size: 0.3, grav: -0.2, smoke: true }); this.fx.burst(back, 2, [6, 3, 0.8], 1, 0.08, 0.06, 0); } else if (Math.random() < 0.5) this.fx.parts.push({ p: back, v: [0, 0.2, 0], life: 0.7, max: 0.7, col: [0.5, 0.5, 0.5], size: 0.1, grav: -0.1, smoke: true }); }
      // integração em subpassos (balas rápidas percorrem vários metros por quadro)
      const steps = Math.max(1, Math.ceil(Math.hypot(...a.v) * dt / 12)); const h = dt / steps; let done = false;
      for (let s = 0; s < steps && !done; s++) {
        a.v[1] -= 9.8 * h * (a.grav ?? 1); if (a.drag) { const k = 1 - a.drag * h * 10; a.v[0] *= k; a.v[1] *= k; a.v[2] *= k; }
        const sp = Math.hypot(...a.v); const L = sp * h; const d = a.v.map((x) => x / sp); const prev = a.p.slice();
        const hit = this.guns.trace(a.p, d, L);
        if (!hit) { a.p = [a.p[0] + a.v[0] * h, a.p[1] + a.v[1] * h, a.p[2] + a.v[2] * h]; a.dist += L; continue; }
        done = true; a.p = hit.p.slice(); a.dist += hit.t; if (a.tracer) this._streakEnd(a);
        if (a.boom) { this._boom(a, hit.p); break; }
        if (hit.heli) { const pil = this.helis.shot(hit.heli, hit.part, a.dmg * (a.arrow ? 0.6 : 1), hit.p); if (pil) { this.guns.hitMark = 0.18; this.guns.hitKill = hit.heli.state === 'fall'; this.guns.lastHitRegion = 'head'; this.audio.play('hitmark'); } break; }
        if (hit.c) {
          let mult = { head: 2.4, neck: 1.8, torso: 1, limb: 0.6 }[hit.region] || 1; const c = hit.c;
          if (hit.region === 'head') mult = c.def.robot ? 1.5 : (a.dmg >= 20 && c.def.hp <= 300 ? 999 : 4); // tiro na cabeça: morte na hora só em seres vivos (robô leva só um pouco mais de dano)
          const fall = a.arrow ? Math.min(1.2, sp / 45) : Math.max(0.35, Math.min(1, sp / a.v0) * (a.dist > a.falloff ? Math.max(0.35, 1 - (a.dist - a.falloff) / (a.range * 1.2)) : 1));
          let dmgC = a.dmg * mult * fall * (this.admin ? this.admin.dmgMul(c) : 1);
          if (c.def.robot && !(this.admin && this.admin.on && this.admin.on.oneShot)) { const cal = Math.min(1.4, 0.55 + a.dmg / 90); dmgC = Math.min(dmgC * 0.7 * cal, (c.def.hp || 50) * (0.22 + cal * 0.16)); } // robôs blindados: nenhum morre com 1 tiro (nem na cabeça); calibre maior faz mais estrago
          this.creatures.damage(c, dmgC, Math.atan2(d[0], d[2])); if (a.ti && c.def.robot) this._robotHole(c, hit.p, d); /* bala de titânio fura a blindagem: fica o buraco */
          if (this.gore && !c.def.robot && !a.arrow) this.gore.stain(c, hit.p, 2, 0.055); // o corpo fica manchado de sangue onde a bala pega
          if (this.gore && a.mine && !a.noSever) { const F = a.sevForce, pt = partOf(hit.bone); let sp = null; if (F && F.c === c) sp = ((c.lost || 0) & PART_BIT[F.part]) ? pt : F.part; else if (pt && Math.random() < severChance(a)) sp = pt; if (sp && canSever(c)) this.gore.sever(c, sp, d); if (F) this.gore.onImpact(a, hit.p); } // tiro forte arranca braço/perna/cabeça
          if (hit.region === 'wing' && c.kind === 'butterfly' && !c.dead) this.creatures.groundButterfly(c);
          if (a.arrow) this.audio.play('arrowHit'); else if (c.def.robot) this.fx.burst(hit.p, 8, [3, 2.2, 1], 5, 0.25, 0.025, 6); else this.fx.burst(hit.p, 10, [0.55, 0.04, 0.04], 2.5, 0.5, 0.04);
          this.guns.hitMark = 0.18; this.guns.hitKill = c.dead; this.guns.lastHitRegion = hit.region; this.audio.play('hitmark');
          if (a.arrow && Math.random() < 0.5) { const gy = this.world.height(a.p[0], a.p[2]); keep.push({ p: [a.p[0], gy + 0.05, a.p[2]], v: [d[0], -0.3, d[2]], stuck: true, arrow: true, life: 120 }); }
          break;
        }
        if (hit.col && hit.col.piece && this.territory && this.territory.shot(hit.col.piece, a.dmg * (a.arrow ? 0.3 : 1), hit.p)) { /* tiro na tranca */ } else if (hit.col && hit.col.piece && this.struct) this.struct.shot(hit.col.piece, a.dmg * (a.arrow ? 0.4 : 1), hit.p);
        if (hit.veh && this.vehicles) this.vehicles.shot(hit.veh, hit.p, a.dmg * (a.arrow ? 0.2 : 1)); // tiro no veículo: marca, amassa, fura pneu
        this.guns._impact(hit);
        if (a.arrow) { this.audio.play('arrowHit', { vol: 0.7 }); if (Math.random() < 0.85) { a.stuck = true; a.life = 120; a.v = d; keep.push(a); } }
      }
      if (!done) keep.push(a);
    } dt = dtG;
    this.arrows = keep;
  }
  // cada pancada (ou cada "mordida" da motosserra) já põe a madeira no inventário (cheio: cai no chão):
  // machado de pedra 1, de sucata/ferro 2, motosserra 4. A árvore cortada cai e some no chão (não larga toras).
  _chop(t, hand, quiet) {
    if (t.felled) return; t.hp -= 1; t._yield = hand.yield || 1; if (!quiet) this.audio.play('chop');
    const P = this.player; const hp = [t.x - Math.sin(P.yaw) * 0.3, t.y + 1.1, t.z - Math.cos(P.yaw) * 0.3];
    this.fx.burst(hp, 12, [0.75, 0.6, 0.38], 3, 0.6, 0.05);
    if (t.type !== 'cactus') this.give('wood', gatherN(hand, 'chop')); else this.give('fiber', 1);
    if (Math.random() < 0.25) this.give('stick', 1, false); if (Math.random() < 0.2) this.give('leaf', 1, false);
    if (t.hp <= 0) this._fellTree(t, undefined, { sink: true });
  }
  _fellTree(t, dirOverride, opt) { if (this.safes && this.safes.inSafe([t.x, 0, t.z]) && !(opt && opt.force)) { if (!(opt && opt.quiet)) this.ui.toast('🛡 Área Safe: as árvores daqui são protegidas', 'info'); return; }
    const P = this.player; opt = opt || {}; t.felled = true; t.regrowAt = this.env.day + 3; t.collider.ghost = true; this.groups[t.type].dirty(t); this.groups.stump.dirty(t);
    for (const hv of this.world.hives) if (hv.tree === t) { hv.angry = 30; hv.robbed = 40; this.ui.toast('🐝 Você derrubou uma colmeia! As abelhas atacam!', 'warn'); }
    const dir = dirOverride ?? Math.atan2(t.x - P.pos[0], t.z - P.pos[2]); this.falling.push({ t, dir, a: 0, v: 0, time: 0, sink: !!opt.sink });
    // som gravado de árvore caindo só para árvore de verdade (cacto e arbusto seco não), e um por vez numa explosão
    if (t.type !== 'cactus' && t.type !== 'dead') { const now = performance.now(); if (!this._tfT || now - this._tfT > 900) { this._tfT = now; this.audio.play('treefall', { at: [t.x, (t.y ?? this.world.height(t.x, t.z)) + 2, t.z], max: 160 }); } } else this.audio.play('chop', { at: [t.x, t.y ?? 0, t.z], vol: 0.6 });
    if (!opt.quiet) this.ui.toast(opt.sink ? '🌲 Árvore cortada! Ela cai e some — a madeira já está com você' : '🌲 Madeira! A árvore está caindo', 'info');
  }
  // árvore que cai acerta o que estiver embaixo: tronco machuca muito (pode matar), galhos/copa menos; construção ou bancada embaixo quebra na hora; veículo explode
  _treeCrush(t, dir, L) { if (t.type === 'cactus') return; const fx = Math.sin(dir), fz = Math.cos(dir); const seg = (x, z) => { const dx = x - t.x, dz = z - t.z; const u = Math.max(0, Math.min(L, dx * fx + dz * fz)); return [Math.hypot(dx - fx * u, dz - fz * u), u / L]; };
    const P = this.player; if (!P.dead && !this.vehicles.driving) { const [d, u] = seg(P.pos[0], P.pos[2]); if (d < (u > 0.6 ? 1.6 : 0.85) && u > 0.08) { const dmg = u > 0.6 ? 30 + Math.random() * 15 : 70 + Math.random() * 45; this.damage(dmg, 'árvore caindo'); if (!P.dead && dmg > 60) this.faintPlayer(3, '🌳 Uma árvore caiu em cima de você'); this.cam.shake = 1; } }
    for (const c of this.creatures.list) { if (c.dead) continue; const [d, u] = seg(c.pos[0], c.pos[2]); if (d < (u > 0.6 ? 1.6 : 0.9) && u > 0.08) this.creatures.damage(c, u > 0.6 ? 40 : 160, dir, 'tree'); }
    for (const p of [...this.build.pieces]) { const [d, u] = seg(p.x, p.z); if (d < 1.4 && u > 0.05 && u < 1.02 && p.type !== 'flag') { if (this.struct && STR.STYPES[p.type]) this.struct._break(p); else { this.build.remove(p, false); this.fx.burst([p.x, p.y + 0.5, p.z], 18, [0.5, 0.42, 0.32], 4, 0.9, 0.1); } } }
    for (const v of this.vehicles.list) { const [d, u] = seg(v.x, v.z); if (d < 1.6 && u > 0.08 && u < 1.02) { if (this.vehicles.driving === v) this.vehicles.exit(); this.vehicles.explode(v); } } }
  _updateFalling(dt) {
    for (const f of [...this.falling]) {
      f.time += dt; f.v += dt * 2.2 * (0.3 + Math.sin(f.a)); f.a = Math.min(Math.PI / 2 - 0.05, f.a + f.v * dt);
      if (f.a >= Math.PI / 2 - 0.06 && !f.done) {
        f.done = true; this.cam.shake = Math.max(this.cam.shake, 0.4);
        const t = f.t; const n = t.type === 'dead' ? 1 : t.type === 'palm' ? 2 : 3; const len = (P.TREE_INFO[t.type].h * t.s) * 0.75;
        if (!f.sink) for (let i = 0; i < n; i++) { const d = 1.8 + (i + 0.5) * (len / n) * 0.9; const x = t.x + Math.sin(f.dir) * d, z = t.z + Math.cos(f.dir) * d; this.logs.push({ x, y: this.world.height(x, z), z, rot: f.dir + Math.PI / 2, yield: f.t._yield || 1 }); }
        const bx = t.x + Math.sin(f.dir) * len * 0.8, bz = t.z + Math.cos(f.dir) * len * 0.8; if (!f.sink) { this.dropItem('leaf', 2 + Math.floor(Math.random() * 3), [bx, t.y, bz]); this.dropItem('stick', 2, [bx, t.y, bz]); }
        this.fx.burst([bx, this.world.height(bx, bz) + 0.5, bz], 30, [0.35, 0.5, 0.25], 4, 1.0, 0.08);
        this._treeCrush(t, f.dir, len / 0.75);
      }
      if (f.sink && f.done) { f.sinkY = (f.sinkY || 0) + dt * 0.9; if (f.sinkY > 0.4 && Math.random() < dt * 8) { const L = (P.TREE_INFO[f.t.type].h * f.t.s) * 0.5, bx = f.t.x + Math.sin(f.dir) * L, bz = f.t.z + Math.cos(f.dir) * L; this.fx.burst([bx, this.world.height(bx, bz) + 0.2, bz], 4, [0.4, 0.32, 0.22], 2, 0.6, 0.06); } } /* cortada pelo jogador: afunda e some no chão */
      if (f.time > (f.sink ? 5.2 : 3.2)) this.falling.splice(this.falling.indexOf(f), 1);
    }
  }
  // pedra/minério por pancada: picareta de pedra 1, de ferro 2, broca de mineração 4 (pedra comum: pedra; rocha com minério: o minério)
  _mine(o, hand, quiet) {
    if (o.mined) return; o.hp -= 1; if (!quiet) this.audio.play('mine'); const Y = hand.yield || 1; const N = gatherN(hand, 'mine');
    this.fx.burst([o.x, o.y + 0.8 * o.s, o.z], 10, [0.6, 0.58, 0.55], 3.5, 0.5, 0.05); this.fx.burst([o.x, o.y + 0.9 * o.s, o.z], 4, [1, 0.9, 0.5], 4, 0.2, 0.03);
    if (o.ore === 'crystal') { this.give('crystal', Math.max(1, N >> 1)); if (Math.random() < 0.5) this.give('stone', 1); } else if (o.ore) this.give('ore_' + o.ore, N); else this.give('stone', N);
    if (o.rich && Math.random() < 0.45) this.give('scrap', 1); if (o.rich && Math.random() < 0.15) this.give('crystal', 1);
    if (o.hp <= 0) { o.mined = true; o.regrowAt = this.env.day + 3; o.collider.ghost = true; o._grp.dirty(o); this.audio.play('rockbreak'); this.fx.burst([o.x, o.y + 0.5, o.z], 30, [0.55, 0.53, 0.5], 4, 0.9, 0.09); this.ui.toast('🪨 Rocha quebrada', 'info'); } void Y;
  }
  /* casa do grupo de NPCs pela chave: c3 acampamento, m3/p3 base/cidade, po3 porto, bk3 bunker */
  npcHome(key) { if (!key) return null; const w = this.world; const m = /^(bk|po|c|m|p)(\d+)$/.exec(key); if (!m) return null; const id = +m[2];
    if (m[1] === 'c') return w.camps[id]; if (m[1] === 'bk') return (w.bunk2 || []).find((b) => b.id === id) || null; return w.sites[id]; }
  onCreatureKilled(c) { if (this.missions) this.missions.onKilled(c); if (c.convoy && this.convoys) this.convoys.onKilled(c); if (c.garrison !== undefined) { const st = this.world.sites[c.garrison]; if (st) { st.garDead = (st.garDead || 0) + 1; if (st.garDay === undefined) st.garDay = this.env.day; } } if (c.npc) { const H = this.npcHome ? this.npcHome(c.group) : null; if (H) { H.npcDead = (H.npcDead || 0) + 1; if (!H.npcRespawn || H.npcRespawn <= this.env.day) H.npcRespawn = this.env.day + 3; } this.stats.kills++; this.ui.toast(`☠ ${c.def.name} abatido. E para revistar — com faca ou machado na mão, E para picotar.`, 'ok'); return; } if (c.kind === 'mecha') { const st = this.world.sites[c.siteId]; if (st) st.mechaRespawn = this.env.day + 3; this.explode([c.pos[0], c.pos[1] + 2, c.pos[2]], c, { r: 6, dmg: 0.01, playerDmg: 30, pr: 5 }); this.ui.toast('💥 Mecha destruído!', 'ok'); this.ui.feed && this.ui.feed(`Mecha de combate foi destruído por ${this.playerName ? this.playerName() : 'você'}`); }
    if (c.def.robot && c.kind !== 'mecha' && this.world.toxicAt(c.pos[0], c.pos[2]) > 0 && Math.random() < 0.12) c.extraLoot = [['rocket', 1]];
 if (c.kind === 'spidertank') { const gy = this.world.height(c.pos[0], c.pos[2]); this.drops.push({ items: rollLoot('milcrate', Math.random, {}).filter(([, q]) => q > 0), x: c.pos[0] + 0.8, y: gy, z: c.pos[2], box: true, rot: c.yaw }); this.ui.toast('📦 A caixa das costas da aranha caiu — dá para lootear!', 'info'); } this.stats.kills++; this.ui.toast(c.def.robot ? `🤖 ${c.def.name} destruído. Pressione E para desmontar (sucata e peças).` : `${c.def.name} abatido. Com faca ou machado na mão, aperte E para esfolar.`, 'ok'); }
  onPanelClosed() { if (this.state === 'playing' && !this.input.touchActive) this.input.requestLock(); }

  // ---------- Renderização ----------
  _dropGrass(x, z, R) { const GS = 16, gl = this.renderer.gl; for (let i = Math.floor((x - R) / GS); i <= Math.floor((x + R) / GS); i++) for (let j = Math.floor((z - R) / GS); j <= Math.floor((z + R) / GS); j++) { const k = i + ',' + j, c = this.grassCells.get(k); if (!c) continue; for (const b of [c.g, c.f]) if (b) { gl.deleteBuffer(b.mb); gl.deleteBuffer(b.cb); gl.deleteVertexArray(b.vao); } this.grassCells.delete(k); } }
  _grass(items, cam) {
    if (this.settings.grass <= 0) return; const GS = 16, R = this.settings.viewDist === 'minima' ? 1 : this.settings.viewDist === 'curta' ? 2 : 3; const ci = Math.floor(cam[0] / GS), cj = Math.floor(cam[2] / GS);
    const keep = new Set(); const w = this.world;
    for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) {
      const key = i + ',' + j; keep.add(key); let c = this.grassCells.get(key);
      if (!c) {
        const r = rng((i * 73856093) ^ (j * 19349663)); const n = Math.floor(170 * this.settings.grass); const gm = [], fm = []; const tmp = mat4.create(); const gc = [], fc = [];
        const fnd = (this.build.pieces || []).filter((p) => (p.type === 's_found' || p.type === 's_tfound' || p.type === 's_fhatch') && p.x > i * GS - 3 && p.x < (i + 1) * GS + 3 && p.z > j * GS - 3 && p.z < (j + 1) * GS + 3); /* sem grama atravessando a fundação */
        const underF = (x, z) => fnd.some((p) => { const dx = x - p.x, dz = z - p.z, c = Math.cos(p.rot || 0), s = Math.sin(p.rot || 0); return Math.abs(dx * c - dz * s) < 1.6 && Math.abs(dx * s + dz * c) < 1.6; });
        for (let k = 0; k < n; k++) { const x = (i + r()) * GS, z = (j + r()) * GS; const h = w._terrainH ? w._terrainH(x, z) : w.height(x, z); if (h < 2.6 || h > 68) continue; if (w.normal(x, z)[1] < 0.8) continue;
          if (w.inRuins(x, z) && (r() < 0.75 || w.onRoad(x, z) || this.physics.query(x, z, 0.2).some((k) => k.platform && this.physics.insideXZ(k, x, z, 0)))) continue; if (underF(x, z) || (w.inGalpao && w.inGalpao(x, z, 0.6)) || (this.galpoes && this.galpoes.at(x, z)) || w.caveAt(x, z) || w.isDug(x, z) || (w.bunkerNearShaft && w.bunkerNearShaft(x, z, 7.5))) continue; if (w.onRoad(x, z, 0.3) && r() < 0.9) continue; const s = 0.6 + r() * 0.5;
          mat4.fromTRS(tmp, [x, h - 0.03, z], quat.fromEuler(0, r() * 6.28, 0), [s, s * (0.8 + r() * 0.5), s]);
          if (r() < 0.06) { fm.push(...tmp); fc.push(1, 1, 1, 1); } else { gm.push(...tmp); const v = 0.85 + r() * 0.3; gc.push(v, v * (0.95 + r() * 0.1), v * 0.9, 1); } }
        c = { g: gm.length ? this.renderer.createInstanced(this.grassMesh, new Float32Array(gm), new Float32Array(gc)) : null, f: fm.length ? this.renderer.createInstanced(this.flowerMesh, new Float32Array(fm), new Float32Array(fc)) : null };
        this.grassCells.set(key, c);
      }
      const gt = this.foliageTex; if (c.g) items.push({ batch: c.g, wind: true, shadow: false, doubleSided: true, tex: gt, alphaTest: true }); if (c.f) items.push({ batch: c.f, wind: true, shadow: false, doubleSided: true, tex: gt, alphaTest: true });
    }
    if (this.grassCells.size > 120) for (const [k, c] of this.grassCells) if (!keep.has(k)) { const gl = this.renderer.gl; for (const b of [c.g, c.f]) if (b) { gl.deleteBuffer(b.mb); gl.deleteBuffer(b.cb); gl.deleteVertexArray(b.vao); } this.grassCells.delete(k); }
  }
  render(dt) {
    if (this.dedicated) { const c = this.simCenter(); this.stream.update(c); return; } // servidor oficial: sem desenho
    const r = this.renderer, P = this.player, cam = this.cam, items = [];
    r.beginFrame();
    if (this.gore && this.gore.kc) this.gore.camera(cam); // câmera lenta seguindo a bala
    else if (this.ui.open === 'inv' && this.ui.curTab === 'inv' && !this.menuMode && !P.dead && !(P.seat && P.seat.hidden)) { /* inventário: câmera de frente para o personagem (aparece no meio da tela, vestido e com a arma) */ const fw = [Math.sin(P.yaw), Math.cos(P.yaw)], asp = Math.max(1, innerWidth / Math.max(1, innerHeight)), D = 5.6 + (asp - 1.6) * 0.8, cy = P.pos[1] + (P.crouch ? 0.6 : 0.92); cam.eye = [P.pos[0] + fw[0] * D, cy + 0.2, P.pos[2] + fw[1] * D]; cam.target = [P.pos[0], cy - 0.38, P.pos[2]]; cam.fov = 0.6; /* corpo inteiro visível, um pouco mais baixo (cabeça não sai da tela) */ cam.fpOn = false; P.alpha = 1; this._invPortrait = true; } else this._invPortrait = false;
    const eye = cam.eye, inCave = !this.menuMode && P.inCave;
    this.env.apply(r, P.pos, inCave);
    r.setCamera(eye, cam.target, cam.fov, cam.fpOn ? 0.03 : 0.1, 1800); /* primeira pessoa: plano perto menor (mãos e corpo não cortam) */
    r.setShadowCenter(this.menuMode ? cam.target : [P.pos[0], P.pos[1], P.pos[2]]);
    const VD = this.settings.viewDist; const maxD = VD === 'minima' ? 180 : VD === 'curta' ? 260 : 520;
    this.stream.update(this.menuMode ? cam.target : P.pos); r.waterOff = [Math.round(eye[0] / 12.5) * 12.5, Math.round(eye[2] / 12.5) * 12.5];
    this.stream.terrainItems(items, eye, maxD);
    const objD = VD === 'minima' ? 110 : VD === 'curta' ? 170 : 300;
    for (const [k, g] of Object.entries(this.groups)) { const d = ['stick', 'stone', 'fiber', 'mushroom', 'crystal', 'stump'].includes(k) ? 80 : k.startsWith('bush') ? 140 : k === 'shrub' ? 110 : k === 'reed' ? 100 : k === 'plant' ? 55 : objD; for (const gg of (Array.isArray(g) ? g : [g])) gg.render(items, eye, d); }
    this._grass(items, eye);
    this.stream.siteItems(items);
    if (!this.menuMode) { this._renderExtras(items, eye); this._renderBlood(items); }
    for (const c of this.caveMeshes) items.push({ mesh: c.mesh, sphere: [c.c.x, c.c.y + 3, c.c.z, c.c.R + 8], doubleSided: true });
    this.build.renderItems(items); this.power.render(items); this.mining.render(items); this.pipes.render(items); if (this.bulletHoles && this.bulletHoles.length) { if (!this._holeM) { const mb = new MeshBuilder(); mb.setColor(HX(0x121212), 0.95); mb.box(MM(0, 0, 0), 1, 1, 1, HX(0x121212)); this._holeM = this.renderer.createMesh(mb.build()); } for (const q of this.bulletHoles) { if (Math.abs(q[0] - eye[0]) > 60 || Math.abs(q[2] - eye[2]) > 60) continue; items.push({ mesh: this._holeM, model: mat4.compose([q[0], q[1], q[2]], q[0] * 7 % 6, 0.055), sphere: [q[0], q[1], q[2], 0.2], shadow: false, tint: q[3] ? [0.35, 0.33, 0.3, 1] : null }); } } for (const a of this.addons) if (a.render) a.render(items, eye); this.grapple.render(items); if (this.fishLife) this.fishLife.render(items); if (this.storms) this.storms.render(items); if (this.thrower) this.thrower.render(items, eye); if (this.trains) this._trainLights = this.trains.render(items, eye); if (this.torch) this.torch.render(items, eye); if (this.labs) this.labs.render(items); if (this.missions) this.missions.render(items); if (this.installMode) this._installRender(items); this.geiger.render(items); this.grenades.render(items); this.fires.render(items); this.smoke.render(items, eye); this.blasts.render(items); this.helis.render(items, eye); this.territory.render(items, eye); this.fishing.render(items); this.struct.render(items, eye); this._renderSheet(items); if (!this._porterMesh) this._porterMesh = this.renderer.createMesh(porterLoadMesh()); this.convoys.render(items, this._porterMesh); this.npcs.render(items, eye, (wid) => { const id = { club: 'scrapaxe', knife: 'scrapknife' }[wid] || wid; return this.tools[id]; }); if (this.gore) this.gore.render(items, eye); /* pedaços arrancados e a bala da câmera lenta */
    if (P.rig) { if (!this.rigMeshes) this.rigMeshes = { mag: r.createMesh(magMesh()), shell: r.createMesh(MXS.shellMesh()), bolt: this.grapple.boltMesh, rbolt: this.grapple.spearMesh }; P.rig.render(items, this.rigMeshes); }
    const I = mat4.create();
    for (const f of this.falling) { const t = f.t; const ax = [Math.cos(f.dir), 0, -Math.sin(f.dir)]; const s = Math.sin(f.a / 2); const q = [ax[0] * s, 0, ax[2] * s, Math.cos(f.a / 2)];
      const m = mat4.fromTRS(mat4.create(), [t.x, t.y + 0.5 - (f.sinkY || 0), t.z], q, [1, 1, 1]); mat4.mul(m, m, mat4.compose([0, -0.5, 0], t.rot, t.s)); items.push({ mesh: this.treeMeshFor(t), model: m, sphere: [t.x, t.y + 4, t.z, 12], wind: true, tex: this.foliageTex, alphaTest: true, doubleSided: true }); }
    // feixes de tiro (rastro dourado com brilho, como uma bala traçante) + a bala na ponta
    if (!this.streakMesh) { this.streakMesh = r.createMesh(MXS.streakMesh()); this.bulletMesh = r.createMesh(MXS.bulletMesh()); }
    const ex = (r.exposure || 1) < 1.25 ? 1.7 : 1 / (r.exposure || 1); const drawStreak = (head, d, L, k) => { const hd = Math.hypot(d[0], d[2]); const yaw = Math.atan2(d[0], d[2]), pit = -Math.atan2(d[1], hd); const tail = [head[0] - d[0] * L, head[1] - d[1] * L, head[2] - d[2] * L]; const sph = [head[0] - d[0] * L / 2, head[1] - d[1] * L / 2, head[2] - d[2] * L / 2, L / 2 + 0.5];
      items.push({ mesh: this.streakMesh, model: mat4.compose(tail, yaw, [0.045, 0.045, L * 1.05], pit), sphere: sph, alpha: 0.22 * k, tint: [1.6 * ex, 0.62 * ex, 0.15 * ex, 1], emissive: 0.45, shadow: false, cull: false });
      items.push({ mesh: this.streakMesh, model: mat4.compose(tail, yaw, [0.014, 0.014, L], pit), sphere: sph, alpha: 0.95 * k, tint: [2.2 * ex, 1.6 * ex, 0.75 * ex, 1], emissive: 0.5, shadow: false, cull: false });
      if (k > 0.99) items.push({ mesh: this.bulletMesh, model: mat4.compose(head, yaw, 1.6, pit), sphere: [head[0], head[1], head[2], 0.5], emissive: 0.35, shadow: false }); };
    for (const a of this.arrows) { if (a.arrow || a.stuck || !a.tracer) continue; const sp = Math.hypot(...a.v) || 1, d = a.v.map((x) => x / sp); const f = a.off ? Math.max(0, 1 - a.dist / 14) : 0; const head = f ? [a.p[0] + a.off[0] * f, a.p[1] + a.off[1] * f, a.p[2] + a.off[2] * f] : a.p;
      const L = this._streakLen(a); drawStreak(head, d, L, 1); if (Math.random() < 0.6) { const t = Math.random() * L * 0.8; this.fx.parts.push({ p: [head[0] - d[0] * t, head[1] - d[1] * t, head[2] - d[2] * t], v: [(Math.random() - 0.5) * 0.8, (Math.random() - 0.3) * 0.8, (Math.random() - 0.5) * 0.8], life: 0.18, max: 0.18, col: [2.2, 1.2, 0.35], size: 0.01, grav: 2 }); } }
    // tiros dos inimigos: mesmo feixe dourado das balas (sem as luzes vermelhas)
    for (const b of this.projectiles) { if (b.missile) continue; const l = Math.hypot(...b.v) || 1; const d = b.v.map((x) => x / l); const L = Math.min((2.2 - b.life) * l, b.small ? 1.6 : b.web ? 4 : 2.6); if (L > 0.05) { if (b.web) items.push({ mesh: this.streakMesh, model: mat4.compose([b.p[0] - d[0] * L, b.p[1] - d[1] * L, b.p[2] - d[2] * L], Math.atan2(d[0], d[2]), [0.03, 0.03, L], -Math.atan2(d[1], Math.hypot(d[0], d[2]))), sphere: [b.p[0], b.p[1], b.p[2], L], alpha: 0.85, tint: [1.6, 1.6, 1.6, 1], emissive: 0.2, shadow: false }); else drawStreak(b.p, d, L, 1); } }
    if (this.streaks) { this.streaks = this.streaks.filter((s) => (s.t -= dt) > 0); for (const s of this.streaks) drawStreak(s.p, s.d, s.L * (0.4 + 0.6 * s.t / s.max), s.t / s.max * 0.99); }
    { if (!this.boomMeshes) this.boomMeshes = { rocket: r.createMesh(MXS.rocketMesh()), gren_he: r.createMesh(MXS.grenadeMesh('gren_he')), gren_gas: r.createMesh(MXS.grenadeMesh('gren_gas')), gren_smoke: r.createMesh(MXS.grenadeMesh('gren_smoke')) };
      for (const a of this.arrows) { if (!a.boom || a.stuck) continue; const d = a.v, h = Math.hypot(d[0], d[2]); const m = mat4.compose(a.p, Math.atan2(d[0], d[2]), 1, -Math.atan2(d[1], h)); items.push({ mesh: this.boomMeshes[a.boom === 'rocket' ? 'rocket' : a.btype] || this.boomMeshes.gren_he, model: m, sphere: [a.p[0], a.p[1], a.p[2], 0.6], emissive: a.boom === 'rocket' ? 0.4 : 0 }); } }
    for (const a of this.arrows) { if (!a.arrow) continue; const d = a.v, h = Math.hypot(d[0], d[2]); const m = mat4.compose(a.stuck ? [a.p[0] - d[0] * 0.18, a.p[1] - d[1] * 0.18, a.p[2] - d[2] * 0.18] : a.p, Math.atan2(d[0], d[2]), 1, -Math.atan2(d[1], h)); items.push({ mesh: this.arrowMesh, model: m, sphere: [a.p[0], a.p[1], a.p[2], 1] }); }
    for (const l of this.logs) items.push({ mesh: this.logMesh, model: mat4.compose([l.x, l.y, l.z], l.rot), sphere: [l.x, l.y, l.z, 2] });
    if (!this.tombMesh) { this.tombMesh = r.createMesh(MXS.tombMesh()); this.paneMesh = r.createMesh(MXS.paneMesh()); this.gpMesh = {}; const PC = { pack_impro: [0.43, 0.42, 0.28], pack_small: [0.23, 0.65, 0.16], pack_medium: [0.12, 0.44, 0.84], pack_large: [0.82, 0.16, 0.16], pack_climb: [0.94, 0.42, 0.06] }; for (const [k, c] of Object.entries(PC)) this.gpMesh[k] = r.createMesh(MXS.groundPackMesh(c)); }
    if (this.packOnGround && this.equip.back && this.gpMesh[this.equip.back]) { const P0 = this.player, f = [Math.sin(P0.yaw), Math.cos(P0.yaw)]; const x = P0.pos[0] + f[0] * 0.55, z = P0.pos[2] + f[1] * 0.55; items.push({ mesh: this.gpMesh[this.equip.back], model: mat4.compose([x, P0.pos[1] + 0.02, z], P0.yaw + Math.PI / 2, 1), sphere: [x, P0.pos[1], z, 1] }); }
    for (const d of this.drops) { if (d.box) continue; if (d.death && d.pack && this.gpMesh[d.pack]) { items.push({ mesh: this.gpMesh[d.pack], model: mat4.compose([d.x, d.y, d.z], d.rot || 0, 1), sphere: [d.x, d.y, d.z, 1], emissive: 0.12 + 0.1 * Math.sin(this.env.elapsed * 4) }); continue; }
      if (!this.gloot) this.gloot = new GroundLoot(this); const ids = d.death ? [] : [...new Set(d.items.filter((q) => q[1] > 0).map((q) => q[0]))];
      if (ids.length === 1 && Math.abs(d.x - eye[0]) < 60 && Math.abs(d.z - eye[2]) < 60) { this.gloot.push(items, ids[0], d.x, d.y, d.z, d.rot || 0, d.seed || (d.x * 7.3), eye); continue; } // um item só: aparece ele mesmo
      items.push({ mesh: this.bagMesh, model: mat4.compose([d.x, d.y, d.z], 0, d.death ? 1.6 : 1), sphere: [d.x, d.y, d.z, 1], emissive: d.death ? 0.25 + 0.15 * Math.sin(this.env.elapsed * 4) : this.gloot.glint(d.x * 3.1) * 0.5 }); }
    // os itens dos baús/armários só aparecem ao abrir (nada desenhado em cima deles)
    // picareta na mão: marca no chão o bloco que vai ser cavado (como no 7 Days to Die); fica mais vermelha a cada golpe
    if (this.equip.hand && ITEMS[this.equip.hand] && ITEMS[this.equip.hand].tool === 'pickaxe' && ITEMS[this.equip.hand].canal && !this.player.swimming && !this.ui.anyOpen) { /* quadrado de cavar só com a pá (a picareta não cava o chão) */ const v = this.digTarget(); const w = this.world; if (!this.digMarkMesh) { const mb = new MeshBuilder(); mb.setColor([1, 1, 1], 0.3); for (const [x, z, sx, sz] of [[0, -1.3, 2.7, 0.08], [0, 1.3, 2.7, 0.08], [-1.3, 0, 0.08, 2.7], [1.3, 0, 0.08, 2.7]]) mb.box(MM(x, 0, z), sx, 0.06, sz, [1, 1, 1]); this.digMarkMesh = r.createMesh(mb.build()); }
      const hp = this.digHp && this.digHp.get(v.gi + ',' + v.gj); const k = hp ? hp.n / hp.need : 0; items.push({ mesh: this.digMarkMesh, model: mat4.compose([v.x, w.height(v.x, v.z) + 0.06, v.z], 0, 1), sphere: [v.x, v.h, v.z, 2], tint: [2.4, 2.0 - k * 1.6, 0.4, 1], emissive: 1.2, shadow: false, alpha: 0.85 }); }
    if (!this.webMesh) { this.webMesh = r.createMesh(MXS.webMesh()); this.cocoonMesh = r.createMesh(MXS.cocoonMesh()); this.spiderBoxMesh = r.createMesh(MXS.spiderBoxMesh()); }
    for (const wb of this.webs) if (Math.abs(wb.x - eye[0]) < 90 && Math.abs(wb.z - eye[2]) < 90) items.push({ mesh: this.webMesh, model: mat4.compose([wb.x, wb.y, wb.z], wb.rot, wb.s), sphere: [wb.x, wb.y, wb.z, wb.s], alpha: 0.7, shadow: false, cull: false });
    if (this.player.webbed > 0 && !this.player.dead) { if (!this.webWrapMesh) this.webWrapMesh = r.createMesh(MXS.webWrapMesh()); const P = this.player; const s = P.crouch ? 0.8 : 1; items.push({ mesh: this.webWrapMesh, model: mat4.compose([P.pos[0], P.pos[1], P.pos[2]], P.yaw + this.env.elapsed * 0.0, [1, s, 1]), sphere: [P.pos[0], P.pos[1] + 1, P.pos[2], 1.3], alpha: Math.min(0.9, P.webbed * 0.6), shadow: false, cull: false }); }
    // livros de habilidade no mundo e na mão durante a leitura
    { if (!this.bookMeshes) this.bookMeshes = {}; const bm = (k, open) => { const key = k + (open ? ':o' : ''); if (!this.bookMeshes[key]) this.bookMeshes[key] = r.createMesh(MXS.bookMesh(k, open)); return this.bookMeshes[key]; };
      for (const b of this.books || []) { if (b.taken || Math.abs(b.x - eye[0]) > 60 || Math.abs(b.z - eye[2]) > 60) continue; const bob = Math.sin(this.env.elapsed * 2 + b.spot) * 0.03;
        items.push({ mesh: bm(skillBase(b.skill)), model: mat4.compose([b.x, b.y + 0.14 + bob, b.z], b.rot + this.env.elapsed * 0.6, 1.6), sphere: [b.x, b.y + 0.2, b.z, 0.5], emissive: 0.15 + 0.1 * Math.sin(this.env.elapsed * 3) }); }
      if (P.prop && P.prop.startsWith('book:') && !P.dead) { const I = this.playerAssets.skel.index; const hp = (k) => mat4.transformPoint(mat4.mul(mat4.create(), P.model, P.anim.world[I[k]]), [0, 0, 0]); const a = hp('handL'), c = hp('handR');
        const mid = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2 + 0.06, (a[2] + c[2]) / 2]; items.push({ mesh: bm(P.prop.slice(5), true), model: mat4.compose(mid, P.yaw, 1, -0.75), sphere: [mid[0], mid[1], mid[2], 0.4] }); } }
    this.vehicles.render(items, eye);
    // portas das casas (animadas)
    { if (!this.doorMeshes) this.doorMeshes = new Map(); for (const bk of this.stream.buckets.values()) for (const d of bk.doors || []) { if (Math.abs(d.x - eye[0]) > 70 || Math.abs(d.z - eye[2]) > 70) continue;
        if (d.bunker) { const tg = d.open ? 1 : 0; d.ang += Math.sign(tg - d.ang) * Math.min(Math.abs(tg - d.ang), dt / 5.2); } else d.ang += ((d.open ? 1 : 0) - d.ang) * Math.min(1, dt * 7); let dy = d.yawO - d.yawC; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const key = (d.color[0] * 255 | 0) * 65536 + (d.color[1] * 255 | 0) * 256 + (d.color[2] * 255 | 0);
        let m = this.doorMeshes.get(key); if (!m) { m = r.createMesh(HOUSES.doorLeafMesh(d.color)); this.doorMeshes.set(key, m); }
        items.push({ mesh: m, model: mat4.compose([d.x, d.y, d.z], d.yawC + dy * d.ang, [d.w, 1, 1]), sphere: [d.x, d.y + 1, d.z, 1.5] }); } }
    for (const q of this.cocoons) if (Math.abs(q.x - eye[0]) < 120 && Math.abs(q.z - eye[2]) < 120) items.push({ mesh: this.cocoonMesh, model: mat4.compose([q.x, q.y, q.z], q.rot, q.player ? 1.1 : 0.9), sphere: [q.x, q.y + 0.4, q.z, 1.2] });
    // carregador do comboio: o mochilão enorme preso ao peito/costas (segue a animação)
    { if (!this.porterMesh) this.porterMesh = r.createMesh(porterLoadMesh()); for (const c of this.creatures.list) { if (c.kind !== 'porter' || Math.abs(c.pos[0] - eye[0]) > 130 || Math.abs(c.pos[2] - eye[2]) > 130 || (c.dead && c.looted)) continue; const ci = c.skel && c.skel.index && c.skel.index.chest; if (ci === undefined) continue;
      items.push({ mesh: this.porterMesh, model: mat4.mul(mat4.create(), c.model, c.anim.world[ci]), sphere: [c.pos[0], c.pos[1] + 1.2, c.pos[2], 1.6] }); } }
    for (const c of this.creatures.list) if (c.kind === 'spidertank' && !c.dead && Math.abs(c.pos[0] - eye[0]) < 130) items.push({ mesh: this.spiderBoxMesh, model: mat4.mul(mat4.create(), c.model, mat4.compose([0, 0.98, 0.1], 0)), sphere: [c.pos[0], c.pos[1] + 1.2, c.pos[2], 1] });
    for (const d of this.drops) if (d.box) items.push({ mesh: this.spiderBoxMesh, model: mat4.compose([d.x, d.y, d.z], d.rot || 0, 1.25), sphere: [d.x, d.y, d.z, 1] });
    if (!this.c4Mesh) this.c4Mesh = r.createMesh(MXS.c4Mesh());
    for (const b of this.c4s) items.push({ mesh: this.c4Mesh, model: mat4.compose(b.p, b.yaw || 0, 1.3), sphere: [b.p[0], b.p[1], b.p[2], 0.5], emissive: Math.sin(this.env.elapsed * (12 - b.t)) > 0.6 ? 0.6 : 0.05 });
    if (this.equip.hand === 'c4' && !P.dead && this.state === 'playing') { const a = this.c4Aim(); items.push({ mesh: this.c4Mesh, model: mat4.compose(a.p, a.yaw, 1.3), sphere: [a.p[0], a.p[1], a.p[2], 0.5], alpha: 0.55, tint: a.ok ? [0.3, 2.2, 0.4, 1] : [2.4, 0.25, 0.2, 1], emissive: 0.5, shadow: false }); }
    for (const q of this.graves) if (Math.hypot(q.x - eye[0], q.z - eye[2]) < 150) items.push({ mesh: this.tombMesh, model: mat4.compose([q.x, q.y, q.z], q.rot, 1), sphere: [q.x, q.y + 0.4, q.z, 1.5] });
    for (const b of this.stream.buckets.values()) if (b.glass) for (const gp of b.glass) if (!gp.broken && Math.abs(gp.x - eye[0]) < 90 && Math.abs(gp.z - eye[2]) < 90) items.push({ mesh: this.paneMesh, model: mat4.compose([gp.x, gp.y, gp.z], gp.rot, [gp.w, gp.h, 0.02]), sphere: [gp.x, gp.y, gp.z, gp.w], alpha: 0.3, shadow: false });
    void I;
    // criaturas
    // buracos das balas de titânio nos robôs (furo escuro com a borda quente que esfria em uns segundos)
    { if (!this._holeRM) { const mb = new MeshBuilder(); mb.setColor(HX(0x070707), 0.9); mb.sphere(MM(0, 0, 0), 1, 8, 6, HX(0x070707)); this._holeRM = r.createMesh(mb.build()); const m2 = new MeshBuilder(); m2.setColor(HX(0xff7a20), 0.3); m2.sphere(MM(0, 0, 0), 1, 8, 6, HX(0xff7a20)); this._holeGM = r.createMesh(m2.build()); }
      const now = this.env.elapsed || 0; for (const c of this.creatures.list) { if (!c.holes || !c.holes.length || !c.anim || !c.anim.world || c.gone) continue; if (Math.abs(c.pos[0] - eye[0]) > 60 || Math.abs(c.pos[2] - eye[2]) > 60) continue;
        for (const h of c.holes) { const W = c.anim.world[h.bi]; if (!W) continue; const m = mat4.mul(mat4.create(), mat4.mul(mat4.create(), c.model, W), mat4.compose(h.l, 0, 0.046)); items.push({ mesh: this._holeRM, model: m, sphere: [c.pos[0], c.pos[1] + 1, c.pos[2], 3], shadow: false });
          const age = now - h.t; if (age < 6) items.push({ mesh: this._holeGM, model: mat4.mul(mat4.create(), m, mat4.compose([0, 0, 0], 0, 1.35)), emissive: 3 * (1 - age / 6), alpha: 0.6 * (1 - age / 6), sphere: [c.pos[0], c.pos[1] + 1, c.pos[2], 3], shadow: false }); } } }
    for (const c of this.creatures.list) { const d = Math.hypot(c.pos[0] - eye[0], c.pos[2] - eye[2]); if (d > 130 || (c.avatar && c.invis) || c.inVeh) continue; if (c.lostBones && this.gore) this.gore.fix(c); items.push({ mesh: c.mesh, model: c.model, bones: c.anim.boneMats, sphere: [c.pos[0], c.pos[1] + 1, c.pos[2], 2 * c.def.scale], rim: 0.3 }); if (c.heroParts) this.hero.push(items, c.heroParts, c.model, c.anim.boneMats, [c.pos[0], c.pos[1] + 1, c.pos[2], 2]); /* outro jogador com o personagem GLB */
      if (c.kind === 'mecha') { if (!this.mechaGun) { this.mechaGun = r.createMesh(MECHA.mechaGunMesh()); this.mechaLampM = r.createMesh(MECHA.mechaLampMesh()); } const h = c.heat;
        /* as metralhadoras já fazem parte do modelo novo */
        if (!c.dead) { const lm = this.creatures.mechaLamp(c); const red = c.engaged; items.push({ mesh: this.mechaLampM, model: lm, sphere: [c.pos[0], c.pos[1] + 3, c.pos[2], 1], tint: red ? [1, 0.12, 0.08, 1] : [1, 0.85, 0.55, 1], emissive: 1 });
          /* farol de verdade (sem cone): luz saindo do peito e iluminando o chão à frente */
          if (Math.hypot(c.pos[0] - eye[0], c.pos[2] - eye[2]) < 120) { const lp = mat4.transformPoint(lm, [0, 0, 0.3]), dr = this.creatures.lampDir(c); this._mechaLights = this._mechaLights || []; const k = red ? [1.5, 0.1, 0.06] : [1, 0.8, 0.45];
            let hitT = 40; for (let t = 2; t < 40; t += 1) { const x = lp[0] + dr[0] * t, y = lp[1] + dr[1] * t, z = lp[2] + dr[2] * t; if (y <= this.world.height(x, z) + 0.3) { hitT = t; break; } } // onde o facho encontra o chão
            for (const [f, rg, it] of [[0.35, 8, 2.6], [0.7, 11, 3.4], [1, 15, 5.2]]) { const t = hitT * f; this._mechaLights.push({ pos: [lp[0] + dr[0] * t, lp[1] + dr[1] * t + (f === 1 ? 1.2 : 0), lp[2] + dr[2] * t], range: rg, col: k.map((v) => v * it) }); }
            this._mechaLights.push({ pos: lp, range: 4, col: k.map((v) => v * 2) }); } } }
      else if (c.def.gatling && c.kind === 'tiger') { if (!this.tigerGunMesh) this.tigerGunMesh = r.createMesh(TIGERGUN()); const h = c.heat; for (const sd of [-1, 1]) items.push({ mesh: this.tigerGunMesh, model: this.creatures.gunMatrix(c, sd), sphere: [c.pos[0], c.pos[1] + 1.5, c.pos[2], 2], smooth: true, tint: [1 + h * 2.2, 1 - h * 0.85, 1 - h * 0.9, 1], emissive: h * h * 0.9 }); }
      else if (c.def.gatling) { const h = c.heat; items.push({ mesh: this.gatlingMesh, model: this.creatures.gunMatrix(c), sphere: [c.pos[0], c.pos[1] + 1.5, c.pos[2], 2], smooth: true, tint: [1 + h * 2.2, 1 - h * 0.85, 1 - h * 0.9, 1], emissive: h * h * 0.9 }); } }
    // colmeias
    for (const hv of this.world.hives) { const t = hv.tree; hv.y = t.felled ? this.world.height(hv.x, hv.z) + 0.75 : t.y + 3.6 * t.s; if (Math.hypot(hv.x - eye[0], hv.z - eye[2]) > 160) continue; items.push({ mesh: this.hiveMesh, model: mat4.compose([hv.x, hv.y, hv.z], hv.id), sphere: [hv.x, hv.y, hv.z, 1.2], tint: hv.honey ? null : [0.55, 0.5, 0.45, 1] }); }
    // jogador
    const _pS = items.length;
    if (!this.menuMode) {
      const a = this.admin && this.admin.on.invis ? Math.min(P.alpha, 0.28) : P.alpha; /* invisível: para você fica um vulto transparente */
      P.drawDust(r, dt); this.furnace.particles(r, this.env.elapsed);
      let PMod = P.model; if (this.state === 'create' && this._creatT != null && this._creatT < 1) { /* criação: o personagem vai sendo montado do chão para cima, com faíscas */ this._creatT = Math.min(1, this._creatT + dt / 1.6); const e = 1 - Math.pow(1 - this._creatT, 3), S = mat4.create(); S[5] = Math.max(0.02, e); S[0] = S[10] = 0.85 + 0.15 * e; PMod = mat4.mul(mat4.create(), P.model, S);
        if (this.fx) { const h = P.pos[1] + 1.8 * e; for (let k = 0; k < 2; k++) { const a = Math.random() * 6.283; this.fx.burst([P.pos[0] + Math.cos(a) * 0.32, h, P.pos[2] + Math.sin(a) * 0.32], 1, [0.5, 0.85, 1], 0.6, 0.5, 0.025); } } }
      if (!(P.seat && P.seat.hidden)) { items.push({ mesh: this.cam.fpOn && this.playerAssets.fpMesh ? this.playerAssets.fpMesh : this.playerAssets.mesh, model: PMod, bones: P.anim.boneMats, alpha: a < 0.99 ? a : undefined, sphere: [P.pos[0], P.pos[1] + 1, P.pos[2], 2], tex: this.playerAssets.tex, rim: 0.35 }); if (this.playerAssets.hero && this.heroOn(this.fullLook())) this.hero.push(items, this.playerAssets.hero, P.model, P.anim.boneMats, [P.pos[0], P.pos[1] + 1, P.pos[2], 2], a < 0.99 ? a : undefined); }
      if (this.carryBox && this.build.meshes[this.carryBox.type]) items.push({ mesh: this.build.meshes[this.carryBox.type], model: mat4.mul(mat4.create(), P.model, BOX_HOLD), alpha: a < 0.99 ? a : undefined, sphere: [P.pos[0], P.pos[1] + 1, P.pos[2], 2] }); // baú nas mãos
      // armas nas costas (2 espaços, uma de cada lado, na diagonal)
      if (!P.sleeping && P.anim.world && this.playerAssets.skel.index.chest !== undefined) { const I = this.playerAssets.skel.index; const CW = mat4.mul(mat4.create(), P.model, P.anim.world[I.chest]); let skip = this.equip.hand;
        for (const [k, sx] of [['backA', -1], ['backB', 1]]) { const id = this.equip[k]; if (!id || !this.tools[id]) continue; if (skip === id && this.inv.count(id) <= 0) { skip = null; continue; }
          const gun = !!GUNS[id]; const bz = -0.29 - (this.equip.back && !this.equip.suit ? 0.1 : 0); /* afastada das costas (e da mochila): não entra no corpo */ const off = gun ? mat4.compose([sx * 0.09, 0.02, bz], Math.PI, 1, -Math.PI / 2 + 0.25, sx * 0.55) : mat4.compose([sx * 0.08, -0.1, bz - 0.01], 0, 1, 0.15, sx * 0.6);
          items.push({ smooth: true, mesh: this.tools[id], model: mat4.mul(mat4.create(), CW, off), alpha: a < 0.99 ? a : undefined, sphere: [P.pos[0], P.pos[1] + 1, P.pos[2], 2.5] }); } }
      if (this.equip.hand && this.tools[this.equip.hand] && !P.sleeping && !P.swimming && !(P.anim.action && P.anim.action.clip === P.clips.blueprint && !P.anim.action.ending)) items.push({ smooth: true, mesh: this._gunMeshFor(this.equip.hand), model: P.toolModel, alpha: a < 0.99 ? a : undefined, sphere: [P.pos[0], P.pos[1] + 1, P.pos[2], 2.5], emissive: this.equip.hand === 'torch' ? 0.0 : 0 });
      if (this.equip.hand && GUNS[this.equip.hand] && !P.sleeping && !P.swimming) { const gid = this.equip.hand, G = GUNS[gid], sc = this.attOf(gid, 'scope'), sl = this.attOf(gid, 'sil'), al = a < 0.99 ? a : undefined, sph = [P.pos[0], P.pos[1] + 1, P.pos[2], 2.5];
        if (sc && this.scopeMeshes[sc] && !G.fixedScope) { const mt = SCOPE_MOUNT[G.model] || [0, 0.13, 0.06]; items.push({ smooth: true, mesh: this.scopeMeshes[sc], model: mat4.mul(mat4.create(), P.toolModel, mat4.compose(mt, 0, (G.look && G.look.scale) || 1)), alpha: al, sphere: sph }); }
        const sm = sl && silMount(gid); if (sm) { this.silMeshes = this.silMeshes || {}; const m = this.silMeshes[sl] || (this.silMeshes[sl] = this.renderer.createMesh(silencerMesh(sl))); items.push({ smooth: true, mesh: m, model: mat4.mul(mat4.create(), P.toolModel, mat4.compose(sm, 0, (G.look && G.look.scale) || 1)), alpha: al, sphere: sph }); } }
    }
    this._pE = items.length;
    // luzes pontuais: fogueiras, tocha, cristais
    const lights = []; const t = this.env.elapsed; if (!this.menuMode && this.vehicles && this.vehicles.lights) this.vehicles.lights(lights); if (!this.menuMode && this.storms) this.storms.lights(lights); if (!this.menuMode) { this.smoke.lights(lights, eye, t); this.helis.lights(lights, eye); this.territory.lights(lights, eye); this.furnace.lights(lights, eye); if (this.torch && this.torch.lights) this.torch.lights(lights); this.power.lights(lights); for (const a of this.addons || []) if (a.lights) a.lights(lights, eye); }
    for (const p of this.build.pieces) if (p.type === 'campfire' && p.lit) { const d = Math.hypot(p.x - eye[0], p.z - eye[2]); if (d < 120) { lights.push({ pos: [p.x, p.y + 0.8, p.z], range: 14, col: [3.2 * (0.85 + 0.15 * Math.sin(t * 13 + p.x)), 1.5, 0.45], d }); if (d < 70) this.fx.fire([p.x, p.y, p.z], 1); } }
    if (!this.menuMode && this.lampOn && !P.sleeping) { const B = this._lampBeam(); for (let i = 1; i <= 4; i++) { const t = Math.min(B.len - 0.4, B.len * i / 4); const q = [B.o[0] + B.d[0] * t, B.o[1] + B.d[1] * t, B.o[2] + B.d[2] * t]; lights.push({ pos: q, range: 5 + t * 0.55, col: [2.6 - i * 0.25, 2.5 - i * 0.25, 2.2 - i * 0.22], d: 0 }); } } /* feixe: luzes ao longo da direção até bater em algo */
    if (!this.menuMode && this.lampOn && !P.sleeping) { const B = this._lampBeam(); lights.push({ pos: [B.o[0] + B.d[0] * 0.25, B.o[1] + B.d[1] * 0.25, B.o[2] + B.d[2] * 0.25], range: 2.2, col: [2.5, 2.4, 2.1], d: 0 }); if (Math.random() < 0.35) { const t = 1 + Math.random() * Math.min(10, B.len - 1); this.fx.burst([B.o[0] + B.d[0] * t, B.o[1] + B.d[1] * t, B.o[2] + B.d[2] * t], 1, [1.6, 1.55, 1.4], 0.05, 1.2, 0.015, 0); } } /* brilho na ponta e poeira iluminada no feixe */
    // lanterna acesa na mão de outros jogadores (ps.lp = inclinação): luz e cone também
    if (!this.menuMode && this.net && this.net.active) for (const p of this.net.peers.values()) { const c = p.av, st = p.st; if (!c || c.dead || !st || st.lp === undefined || st.lp === null || st.h !== 'flashlight') continue; if (Math.hypot(c.pos[0] - eye[0], c.pos[2] - eye[2]) > 150) continue;
      const yaw = c.yaw || 0, pt = st.lp, d = [Math.sin(yaw) * Math.cos(pt), Math.sin(pt), Math.cos(yaw) * Math.cos(pt)], o = [c.pos[0] + Math.sin(yaw) * 0.45 - Math.cos(yaw) * 0.18, c.pos[1] + 1.3, c.pos[2] + Math.cos(yaw) * 0.45 + Math.sin(yaw) * 0.18]; const end = [o[0] + d[0] * 28, o[1] + d[1] * 28, o[2] + d[2] * 28]; const L = Math.max(0.6, 28 * this.physics.rayFree(o, end, 0.05, null));
      for (let i = 1; i <= 3; i++) { const t = Math.min(L - 0.4, L * i / 3); lights.push({ pos: [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t], range: 5 + t * 0.5, col: [2.3, 2.2, 2], d: 0 }); } }
    if (!this.menuMode && this.equip.hand === 'solarlamp' && !P.sleeping) { const hp = P.handWorldPos(); lights.push({ pos: hp, range: 14, col: [2.2, 2.5, 2.9], d: 0 }); }
    if (this.torch && this.torch.light()) lights.push(this.torch.light());
    { const cuts = []; for (const b of this.world.bunk2 || []) { if (Math.hypot(b.cx - eye[0], b.cz - eye[2]) > b.R + 200) continue; for (const [k, sh] of b.shafts.entries()) cuts.push({ x: sh[0], z: sh[1], cos: b.cos, sin: b.sin, hx: 6.6, hz: 6.6, y0: b.y0 - 3, y1: (k ? b.yX : b.yE) - 0.08 }); } this.renderer.terrainCuts = cuts; } // o terreno some dentro do poço da escada
    for (const b of this.world.bunk2 || []) if (b.redLight && Math.abs(b.redLight[0] - eye[0]) < 90 && Math.abs(b.redLight[1] - eye[2]) < 90) lights.push({ pos: [b.redLight[0], b.redLight[2], b.redLight[1]], range: 8, col: [2.6, 0.18, 0.12] }); // luz vermelha da porta do bunker
    if (this._trainLights) { for (const l of this._trainLights) lights.push(l); this._trainLights = null; }
    if (this._mechaLights) { for (const l of this._mechaLights) lights.push(l); this._mechaLights = null; }
    if (!this.menuMode && this.equip.hand === 'torch' && !P.swimming) { const hp = P.handWorldPos(); lights.push({ pos: hp, range: 12, col: [2.6 * (0.9 + 0.1 * Math.sin(t * 17)), 1.3, 0.4], d: 0 }); if (!P.sleeping) this.fx.fire([hp[0], hp[1] - 0.05, hp[2]], 0.45); }
    if (!this.menuMode) for (const c of this.caveMeshes) { const d = Math.hypot(c.c.x - eye[0], c.c.z - eye[2]); if (d < 40) lights.push({ pos: [c.c.x, c.c.y + 2, c.c.z], range: 13, col: [0.25, 0.6, 0.9], d: d + 5 }); }
    for (const b of this.projectiles) { if (!b.missile) continue; const l = Math.hypot(...b.v) || 1; const n = b.v.map((x) => x / l); const q = n[1] < -0.9999 ? [1, 0, 0, 0] : quat.normalize([n[2], 0, -n[0], 1 + n[1]]);
      items.push({ mesh: this.missileMesh, model: mat4.fromTRS(mat4.create(), b.p, q, [1, 1, 1]), sphere: [b.p[0], b.p[1], b.p[2], 1], smooth: true, shadow: false });
      for (let k = 0; k < 4; k++) r.particle(b.p[0] - n[0] * (0.4 + k * 0.12), b.p[1] - n[1] * (0.4 + k * 0.12), b.p[2] - n[2] * (0.4 + k * 0.12), 0.16 - k * 0.03, 1.4, 0.7 - k * 0.1, 0.2, 1 - k * 0.2);
      lights.push({ pos: b.p.slice(), range: 7, col: [3, 1.4, 0.4], d: Math.hypot(b.p[0] - eye[0], b.p[2] - eye[2]) }); }
    if (this.gunLight && this.gunLight.t > 0) { this.gunLight.t -= dt; lights.push({ pos: this.gunLight.pos, range: 9, col: [7, 4.5, 1.8], d: 0 }); }
    if (this.blastLight && this.blastLight.t > 0) { this.blastLight.t -= dt; const BL = this.blastLight, k = BL.max ? Math.min(1, BL.t / BL.max * 1.6) : 1; lights.push({ pos: BL.pos, range: BL.range || 18, col: (BL.col || [6, 3, 1]).map((v) => v * k), d: 0 }); }
    lights.sort((a, b) => a.d - b.d); r.pointLights = lights.slice(0, 8);
    const night = this.env.isNight ? 1 : 0;
    if (!inCave) this.fx.toxicHaze(dt, eye, TOXIC, (x, z) => this.world.height(x, z));
    { const de = this.world.ch ? this.world.ch('desert', eye[0], eye[2]) : 0, dk = Math.max(0, Math.min(1, (de - 0.3) / 0.4)); this._desK = lerp(this._desK || 0, dk, Math.min(1, dt * 1.5)); // deserto: chuva raríssima; tempestade de areia lá fora (dentro de construção ou caverna não entra)
      const sv = (this.env.sand || 0) * this._desK; this._sandHere = sv; this._sandVis = lerp(this._sandVis || 0, inCave || this._shE ? 0 : sv, Math.min(1, dt * 3)); const el = document.getElementById('sandFx'); if (el) { const o = this._sandVis > 0.02 ? (this._sandVis * 0.8).toFixed(2) : '0'; if (el._o !== o) { el._o = o; el.style.opacity = o; el.classList.toggle('on', o !== '0'); } } }
    this.fx.update(dt, r, eye, inCave || this._shE ? 0 : this.env.cur.rain * (1 - 0.95 * (this._desK || 0)), night); this.fx.sandStorm(r, eye, this._sandVis || 0, night);
    const under = eye[1] < WATER - 0.05 && this.world.height(eye[0], eye[2]) < WATER;
    if (this._invPortrait && this._pE != null) { items.splice(this._pE); items.splice(0, _pS); } /* TAB: só o personagem, sem cenário na frente nem atrás */
    r.renderFrame(items, { overlay: under && !this._invPortrait ? [0.05, 0.25, 0.32, 0.55] : null, portrait: this._invPortrait ? [0.06, 0.07, 0.08] : null });
    // áudio ambiente
    let fire = 0; for (const l of lights) if (l.col[2] < 0.5) fire = Math.max(fire, clamp(1 - Math.hypot(l.pos[0] - P.pos[0], l.pos[2] - P.pos[2]) / 12, 0, 1));
    const wd = this._waterNear(P.pos);
    this.audio.update(dt, { wind: this.env.cur.wind, rain: this.env.cur.rain * (this._shE ? 0.45 : 1), inCave, fire, water: Math.max(wd, this._fallNear || 0), day: 1 - this.renderer.env.night });
    this.fps = this.fps ? this.fps * 0.95 + (1 / Math.max(dt, 0.001)) * 0.05 : 60;
    // resolução dinâmica: reduz a escala de renderização se o desempenho cair muito
    if (this.state === 'playing' && this.settings.autoRes && !navigator.webdriver) { this._perfT = (this._perfT || 0) + dt; this._perfN = (this._perfN || 0) + 1;
      if (this._perfT > 4) { const avg = this._perfN / this._perfT; this._perfT = 0; this._perfN = 0;
        if (avg < 24 && this.settings.res > 0.6) { this.settings.res = Math.round((this.settings.res - 0.15) * 100) / 100; this.applySettings(); this.ui.toast(`Desempenho baixo: resolução ajustada para ${Math.round(this.settings.res * 100)}%`, 'info'); }
        else if (avg < 22) { const S = this.settings; const k = S.shadows ? 'shadows' : S.ssao ? 'ssao' : S.grass > 0 ? 'grass' : S.bloom ? 'bloom' : S.viewDist === 'normal' ? 'viewDist' : S.viewDist === 'curta' ? 'viewMin' : null; if (k) { if (k === 'grass') S.grass = 0; else if (k === 'viewDist') S.viewDist = 'curta'; else if (k === 'viewMin') S.viewDist = 'minima'; else S[k] = false; S.quality = 'custom'; this.applySettings(); this.ui.toast(`Desempenho baixo: ${{ shadows: 'sombras', ssao: 'oclusão', grass: 'grama', bloom: 'brilho', viewDist: 'distância de visão', viewMin: 'distância de visão (mínima)' }[k]} desligado(a)`, 'info'); } } } }
  }
  // cachoeiras (lâmina, laguinho, riacho, gotas e névoa), barra/✔ da composteira e visor do coletor de chuva
  _renderExtras(items, eye) {
    if (this.net && this.net.active) this.net.renderHands(items, eye);
    const r = this.renderer, w = this.world, night = r.env.night || 0, k = 1 - night * 0.75, t = this.env.elapsed;
    if (!this._xm) { const ub = new MeshBuilder(); ub.setColor([1, 1, 1], 0.86); ub.box(MM(), 1, 1, 1, [1, 1, 1]); const ck = new MeshBuilder(); const g = HX(0x2ee06a); ck.setColor(g, 0.02); ck.box(MM(-0.19, -0.06, 0, 0, 1, 0, 0.76), 0.14, 0.36, 0.08, g); ck.box(MM(0.12, 0.07, 0, 0, 1, 0, -0.67), 0.14, 0.68, 0.08, g);
      this._xm = { box: r.createMesh(ub.build()), check: r.createMesh(ck.build()), falls: [] }; }
    const X = this._xm; this._fallNear = 0;
    for (const f of w.falls) { const d = Math.hypot(f.x - eye[0], f.z - eye[2]); if (d > 750) continue; this._fallNear = Math.max(this._fallNear, 1 - d / 70);
      let m = X.falls[f.id]; if (!m) { const fm = TOWN.fallMeshes(f); m = X.falls[f.id] = { sheet: r.createMesh(fm.sheet), pond: r.createMesh(fm.pond) }; }
      items.push({ mesh: m.pond, sphere: [f.px, f.ws, f.pz, 240], alpha: 0.8, shadow: false });
      items.push({ mesh: m.sheet, sphere: [f.x, f.y / 2, f.z, f.y + 8], alpha: 0.62, shadow: false, cull: false });
      if (d < 170) { for (let i = 0; i < 170; i++) { const h1 = Math.sin(i * 12.9898 + f.id * 3.1) * 43758.5453, fr = h1 - Math.floor(h1), h2 = Math.sin(i * 78.233 + f.id) * 12345.678, fp = h2 - Math.floor(h2);
          const u = (t * (0.5 + fr * 0.35) + fp) % 1, sx = (fr - 0.5) * f.width * 1.05, y = f.ws + (0.15 - f.ws) * u, out = 0.75 + 2.2 * u * u;
          r.particle(f.x + f.ux * out - f.uz * sx, y, f.z + f.uz * out + f.ux * sx, 0.05 + u * 0.05, 0.8 * k, 0.88 * k, 0.95 * k, 0.4, 10); }
        for (let i = 0; i < 26; i++) { const h1 = Math.sin(i * 31.7 + f.id) * 9871.3, fr = h1 - Math.floor(h1); const ph = (t * 0.18 + fr) % 1; const a = fr * 6.283, rr = 1 + ph * 3.5;
          r.particle(f.x + f.ux * 3.4 + Math.cos(a) * rr, 0.4 + ph * 3.2, f.z + f.uz * 3.4 + Math.sin(a) * rr, 1.2 + ph * 2.2, 0.85 * k, 0.9 * k, 0.95 * k, 0.16 * (1 - ph)); } } }
    const bb = (x, y, z, sx, sy, sz, tint, em = 0) => { const yaw = Math.atan2(eye[0] - x, eye[2] - z); items.push({ mesh: X.box, model: mat4.compose([x, y, z], yaw, [sx, sy, sz]), tint, emissive: em, shadow: false, sphere: [x, y, z, 1] }); return yaw; };
    if (this._mortarMarks) for (const m of this._mortarMarks) { m.t = this.env.elapsed - m.t0; if (m.t > m.T || m.T - m.t > 3.5) continue; const k = 0.5 + 0.5 * Math.sin(m.t * 14), R = 2.2; const y = this.world.height(m.p[0], m.p[2]) + 0.06; /* círculo vermelho piscando onde o morteiro vai cair */ for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; items.push({ mesh: X.box, model: mat4.compose([m.p[0] + Math.cos(a) * R, y, m.p[2] + Math.sin(a) * R], -a, [0.18, 0.03, 0.85]), tint: [2.5, 0.2, 0.1, 1], emissive: 0.6 + k, shadow: false, sphere: [m.p[0], y, m.p[2], 3] }); } }
    for (const p of this.build.pieces) {
      const dd = Math.hypot(p.x - eye[0], p.z - eye[2]); if (dd > 60) continue; const d = p.data || {};
      if (p.type === 'composter') { const y = p.y + 1.55; let f = -1, col;
        if (d.start !== undefined) { f = (this._clock() - d.start) / Game.COMPOST; col = [0.35, 1.3, 0.35, 1]; }
        else if (d.dirt || d.food) { f = (d.dirt + d.food) / 20; col = [1.1, 0.7, 0.3, 1]; }
        if (f >= 1) { const yaw = Math.atan2(eye[0] - p.x, eye[2] - p.z); items.push({ mesh: X.check, model: mat4.compose([p.x, y + 0.2 + Math.sin(t * 2.2) * 0.07, p.z], yaw, 1.7), emissive: 0.9, shadow: false, sphere: [p.x, y, p.z, 1.5] }); }
        else if (f >= 0 && dd < 25) { const yaw = bb(p.x, y, p.z, 1.3, 0.22, 0.03, [0.1, 0.1, 0.1, 1]); const cx = (-0.5 + f / 2) * 1.22; bb(p.x + Math.cos(yaw) * cx + Math.sin(yaw) * 0.025, y, p.z - Math.sin(yaw) * cx + Math.cos(yaw) * 0.025, Math.max(0.01, f * 1.22), 0.15, 0.03, col, 0.6); } }
      if (p.type === 'collector' && (d.water || 0) > 0.02) { const f = Math.min(1, d.water / 10); items.push({ mesh: X.box, model: mat4.mul(mat4.create(), p.model, mat4.compose([0.25, 0.16 + 0.47 * f, 0.468], 0, [0.05, 0.92 * f, 0.012])), tint: [0.3, 0.7, 1.4, 1], emissive: 0.3, shadow: false, sphere: [p.x, p.y + 0.5, p.z, 1] }); }
    }
  }
  _waterNear(p) { this._wnT = (this._wnT || 0) - 1; if (this._wnT > 0) return this._wn || 0; this._wnT = 20; let m = 0; for (let a = 0; a < 8; a++) for (const d of [4, 10, 20, 32, 45]) { const x = p[0] + Math.cos(a * 0.785) * d, z = p[2] + Math.sin(a * 0.785) * d; if (this.world.height(x, z) < WATER - 0.5) { m = Math.max(m, 1 - d / 55); break; } } /* som do rio ouvido de mais longe */ this._wn = m; return m; }
}
function near(group, p, r) { const out = []; for (let i = Math.floor((p[0] - r) / CELL); i <= Math.floor((p[0] + r) / CELL); i++) for (let j = Math.floor((p[2] - r) / CELL); j <= Math.floor((p[2] + r) / CELL); j++) { const c = group.cells.get(i + ',' + j); if (c) for (const o of c.objs) if (Math.abs(o.x - p[0]) < r && Math.abs(o.z - p[2]) < r) out.push(o); } return out; }
