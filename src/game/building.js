// Sistema de construção: prévia transparente, encaixe em grade (pisos/paredes/portas), validação
// de espaço/terreno/recursos, colisores reais e interação com as peças construídas.
import { PIECES, ITEMS , SKILL_OF } from './items.js';
import { pieceMesh, gateLeafMesh } from './props.js';
import { mat4, quat } from '../engine/math.js';
import { WATER } from './world.js';
import * as MX from './machines.js';
import { structShapes, STYPES, FLAG_GAP, FLAG_SITE_GAP, FLAG_R } from './struct.js';
import * as BM from './basemeshes.js';
import { isContainer, CHESTS } from './territory.js';
import { benchMesh, decoMesh } from './decomesh.js';
import { fenceMesh, glbBenchMesh, GLB_BENCHES } from './glbprops.js';
import { DECO } from './benches.js';
import { farmGlbMesh, cropMesh, isWet, stageOf } from './farm.js';
const MACHINE_MESH = { printer: MX.printerMesh, panel: MX.panelMesh, solar: MX.solarMesh, wind: MX.windTowerMesh, waterwheel: MX.wheelFrameMesh, battery: MX.batteryMesh, rod: MX.rodMesh, charger: MX.chargerMesh, elamp: MX.elampMesh };

const G = 3;
let PID = 1;
export class BuildSystem {
  constructor(game) {
    this.game = game; this.pieces = []; this.meshes = {}; this.mode = null; this.rotStep = 0; this.ghost = null;
    for (const t of ['campfire', 'tent', 'shelter', 'wall', 'wallgate', 'floor', 'bench', 'door', 'planter', 'collector', 'composter', 'gtrap']) this.meshes[t] = game.renderer.createMesh(pieceMesh(t === 'door' ? 'doorframe' : t));
    this.meshes.planter = game.renderer.createMesh(farmGlbMesh('soil')); this.soilWet = game.renderer.createMesh(farmGlbMesh('soilw')); // canteiro seco / molhado (Prop_Soil_Tile)
    // baús, armário e Territoritek: o desenho fica no sistema de território (aqui só para a prévia)
    for (const [t, k] of Object.entries(CHESTS)) this.meshes[t] = game.renderer.createMesh(BM.chestMesh(k.kind)); this.meshes.cabinet = game.renderer.createMesh(BM.cabinetMesh()); this.meshes.flag = game.renderer.createMesh(BM.tkBaseMesh()); this.meshes.bed = game.renderer.createMesh(BM.bedMesh()); this.meshes.bench = game.renderer.createMesh(BM.benchCommonMesh()); this.meshes.bench_mech = game.renderer.createMesh(BM.benchMechMesh()); this.meshes.bench_guns = game.renderer.createMesh(BM.benchGunsMesh()); this.meshes.furnace = game.renderer.createMesh(BM.furnaceMesh());
    this.doorLeaf = game.renderer.createMesh(pieceMesh('door'));
    for (const [t, fn] of Object.entries(MACHINE_MESH)) this.meshes[t] = game.renderer.createMesh(fn());
    for (const t of ['bench_tech', 'bench_med', 'bench_carp', 'bench_metal', 'bench_textil', 'bench_pilao']) this.meshes[t] = game.renderer.createMesh(benchMesh(t));
    for (const t of Object.keys(DECO)) this.meshes[t] = game.renderer.createMesh(decoMesh(t));
    this.meshes.wall = game.renderer.createMesh(fenceMesh()); for (const t of GLB_BENCHES) this.meshes[t] = game.renderer.createMesh(glbBenchMesh(t)); // muro de tábuas e bancadas dos pacotes low poly
  }
  start(type, free = 0, cost = null) { if (!PIECES[type]) return; this.free = free; this.cost = cost; /* custo do projeto (muro/armadilhas) no lugar do kit */ if (!free && !cost && !(PIECES[type].kit) && !this.game.hasSkillFor(type)) { /* quem já tem o kit (armário, baú, cama…) coloca sem precisar da habilidade */ this.game.ui.toast(`🔒 Precisa da habilidade ${this.game.skillName(SKILL_OF[type])} — encontre e leia o livro`, 'warn'); return; } this.mode = type; this.rotStep = 0; this.baseRot = null; this.game.ui.setBuildMode(type); }
  // muro/portão encosta certinho na ponta de outro muro: em linha reta ou em ângulo de 90°
  _wallSnap(type, x, z, rot) { const ad = (a) => Math.atan2(Math.sin(a), Math.cos(a)); const my = PIECES[type].shape.hx; let best = null;
    for (const q of this.pieces) { if (q.type !== 'wall' && q.type !== 'wallgate') continue; if (Math.hypot(q.x - x, q.z - z) > 6) continue; const hl = PIECES[q.type].shape.hx, qc = Math.cos(q.rot), qs = Math.sin(q.rot);
      for (const sg of [-1, 1]) { const ex = q.x + sg * hl * qc, ez = q.z - sg * hl * qs;
        for (const dr of [0, Math.PI / 2, -Math.PI / 2]) { let r2 = q.rot + dr; if (Math.abs(ad(rot - r2)) > 0.6 && Math.abs(ad(rot - r2 - Math.PI)) > 0.6) continue; const c2 = Math.cos(r2), s2 = Math.sin(r2);
          for (const sg2 of [-1, 1]) { if (dr === 0 && sg2 !== sg) continue; const cx = ex + sg2 * my * c2, cz = ez - sg2 * my * s2; const d = Math.hypot(cx - x, cz - z);
            if (d < 1.6 && (!best || d < best.d)) best = { d, cx, cz, r: Math.abs(ad(rot - r2)) <= Math.PI / 2 ? r2 : r2 + Math.PI }; } } } }
    return best ? [best.cx, best.cz, best.r] : [x, z, rot]; }
  _aimWall() { const g = this.game, cam = g.cam, P = g.player; if (!g.guns || !cam.eye || !cam.target) return null; const e = cam.eye, t = cam.target; const d = [t[0] - e[0], t[1] - e[1], t[2] - e[2]]; const L = Math.hypot(d[0], d[1], d[2]) || 1; d[0] /= L; d[1] /= L; d[2] /= L;
    let h = null; try { h = g.guns._worldTrace(e, d, 16); } catch (x) { h = null; } if (!h || !h.col || !h.col.piece) return null; const fp = h.col.piece, k = STYPES[fp.type] ? STYPES[fp.type].kind : null;
    if (!(k === 'wall' || fp.type === 'wall' || fp.type === 'wallgate' || fp.type === 'door')) return null; if (Math.hypot(h.p[0] - P.pos[0], h.p[2] - P.pos[2]) > 5) return null;
    let nx = Math.sin(fp.rot), nz = Math.cos(fp.rot); if ((e[0] - h.p[0]) * nx + (e[2] - h.p[2]) * nz < 0) { nx = -nx; nz = -nz; }
    /* encosta na face da parede: o ponto atingido já está na face; recua 2 cm para não entrar */
    return { x: h.p[0] - nx * 0.02, z: h.p[2] - nz * 0.02, y: Math.max(h.col.y0 + 0.2, Math.min(h.col.y1 - 0.6, h.p[1] - 0.22)), rot: Math.atan2(nx, nz) }; }
  // ponto da mira (centro da tela) em cima de uma fundação, piso ou telhado de construção, até 5,5 m do jogador
  _aimTop(type) { const g = this.game, cam = g.cam, P = g.player; if (!g.guns || !cam.eye || !cam.target) return null; const e = cam.eye, t = cam.target; const d = [t[0] - e[0], t[1] - e[1], t[2] - e[2]]; const L = Math.hypot(d[0], d[1], d[2]) || 1; d[0] /= L; d[1] /= L; d[2] /= L;
    let h = null; try { h = g.guns._worldTrace(e, d, 16); } catch (x) { h = null; } if (!h || !h.col || !h.col.piece) return null; const fp = h.col.piece, k = STYPES[fp.type] ? STYPES[fp.type].kind : fp.type;
    if (!(k === 'floor' || k === 'ceil' || fp.type === 'floor')) return null; if (h.p[1] < h.col.y1 - 0.1 || Math.hypot(h.p[0] - P.pos[0], h.p[2] - P.pos[2]) > 5.5) return null; return h; }
  cancel() { this.baseRot = null; this.cost = null; this.free = 0; this.adminPlace = false; this.mode = null; this.ghost = null; this.game.ui.setBuildMode(null); }
  findAt(x, z, type, tol = 0.3) { return this.pieces.find((p) => (!type || p.type === type) && Math.abs(p.x - x) < tol && Math.abs(p.z - z) < tol); }
  _floorAtCell(cx, cz) { return this.pieces.find((p) => p.type === 'floor' && Math.abs(p.x - cx) < 0.2 && Math.abs(p.z - cz) < 0.2); }

  update(dt, act) {
    if (this.adminDone) { this.adminDone = false; this.cancel(); return; } // modo deus: acabaram as peças grátis
    if (!this.mode) return;
    const g = this.game, P = g.player, cam = g.cam; const type = this.mode, def = PIECES[type]; this._topHit = null; this._onTop = null;
    if (act.rotate) this.rotStep++;
    if (g.input.mouse.wheel && g.input.locked) { this.rotStep += g.input.mouse.wheel > 0 ? 1 : -1; g.input.mouse.wheel = 0; }
    const f = cam.forward(); const dist = def.snap === 'cell' ? 3.2 : def.snap === 'edge' ? 2.6 : 2.4;
    let tx = P.pos[0] + f[0] * dist, tz = P.pos[2] + f[1] * dist;
    if (this.baseRot === undefined || this.baseRot === null) this.baseRot = P.yaw; /* fica parado na direção em que você olhava ao começar; só gira com R/Espaço/roda */
    let x = tx, z = tz, rot = this.baseRot + this.rotStep * Math.PI / 8, y; let reason = null;
    const w = g.world;
    if (def.snap === 'cell') {
      x = Math.floor(tx / G) * G + G / 2; z = Math.floor(tz / G) * G + G / 2; rot = 0;
      let hmax = -1e9, hmin = 1e9; for (const [dx, dz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4], [0, 0]]) { const h = w.height(x + dx, z + dz); hmax = Math.max(hmax, h); hmin = Math.min(hmin, h); }
      y = hmax + 0.02;
      for (const [dx, dz] of [[G, 0], [-G, 0], [0, G], [0, -G]]) { const n = this._floorAtCell(x + dx, z + dz); if (n && n.y >= hmax - 0.05 && n.y - hmax < 1.5) { y = n.y; break; } }
      if (y - hmin > 2.9) reason = 'Desnível grande demais';
      if (hmin < WATER - 0.6) reason = 'Água profunda';
    } else if (def.snap === 'free') { // muro e portão de muro: ficam livres e giram junto com o mouse (R soma 45°)
      x = tx; z = tz; rot = cam.yaw + this.rotStep * Math.PI / 4; [x, z, rot] = this._wallSnap(type, x, z, rot); const c0 = Math.cos(rot), s0 = Math.sin(rot); let hmin = 1e9, hmax = -1e9; for (const k of [-1.4, 0, 1.4]) { const h = w.height(x + k * c0, z - k * s0); hmin = Math.min(hmin, h); hmax = Math.max(hmax, h); }
      y = hmin - 0.05; if (hmax - hmin > 1.4) reason = 'Terreno muito inclinado'; if (hmin < WATER) reason = 'Não pode construir na água';
    } else if (def.snap === 'edge') {
      const along = (Math.round(this.rotStep) % 2 === 0) === (Math.abs(f[0]) < Math.abs(f[1]));
      // parede ao longo de X (rot 0) quando olhando para Z, e vice-versa; R alterna
      if (along) { x = Math.floor(tx / G) * G + G / 2; z = Math.round(tz / G) * G; rot = 0; }
      else { x = Math.round(tx / G) * G; z = Math.floor(tz / G) * G + G / 2; rot = Math.PI / 2; }
      const ends = rot === 0 ? [[x - 1.4, z], [x + 1.4, z], [x, z]] : [[x, z - 1.4], [x, z + 1.4], [x, z]];
      let hmin = 1e9, hmax = -1e9; for (const [ex, ez] of ends) { const h = w.height(ex, ez); hmin = Math.min(hmin, h); hmax = Math.max(hmax, h); }
      y = hmin - 0.05;
      const cells = rot === 0 ? [[x, z + G / 2], [x, z - G / 2]] : [[x + G / 2, z], [x - G / 2, z]];
      let fl = null; for (const [cx, cz] of cells) { const n = this._floorAtCell(cx, cz); if (n && (!fl || n.y > fl.y)) fl = n; }
      if (fl) y = fl.y + 0.2; else if (hmax - hmin > 1.2) reason = 'Terreno muito inclinado';
      if (!fl && hmin < WATER) reason = 'Não pode construir na água';
    } else if (def.deco && def.deco.wallMount) { // luminária de parede: presa na face da parede para onde a mira aponta
      const h = this._aimWall(); if (h) { x = h.x; z = h.z; y = h.y; rot = h.rot; } else { x = tx; z = tz; y = P.pos[1] + 1.2; reason = 'Mire numa parede de construção (até 5 m)'; }
    } else if ((this._topHit = this._aimTop(type))) { // mirando em cima de uma fundação/piso/telhado: encaixa alinhado com ela (grade de 25 cm e ângulos de 90°)
      const h = this._topHit, fp = h.col.piece, c = Math.cos(fp.rot), s = Math.sin(fp.rot), dx = h.p[0] - fp.x, dz = h.p[2] - fp.z;
      const lx = Math.round((dx * c - dz * s) / 0.25) * 0.25, lz = Math.round((dx * s + dz * c) / 0.25) * 0.25; x = fp.x + lx * c + lz * s; z = fp.z - lx * s + lz * c;
      rot = fp.rot + Math.round((rot - fp.rot) / (Math.PI / 2)) * (Math.PI / 2); y = h.col.y1;
    } else {
      const [gy] = g.physics.ground(x, z, 0.2, P.pos[1] + 0.6, 0.6); y = gy;
      /* em cima de fundação/piso/telhado (mesmo sem mirar exatamente no topo): a peça (cama, baú, bancada…) fica apoiada nela */ if (!STYPES[type]) { let top = null; for (const c of g.physics.query(x, z, 0.1)) { const fp = c.piece; if (!fp || c.ghost || !g.physics.insideXZ(c, x, z, 0)) continue; const k = STYPES[fp.type] ? STYPES[fp.type].kind : fp.type; if (!(k === 'floor' || k === 'ceil' || fp.type === 'floor')) continue; if (c.y1 > y - 0.6 && c.y1 < Math.max(y, P.pos[1]) + 1.7 && (top === null || c.y1 > top.y1)) top = c; } if (top) { y = top.y1; this._onTop = top.piece; } else this._onTop = null; }
      const sh = def.shape; const ext = sh.type === 'cyl' ? [[sh.r, 0], [-sh.r, 0], [0, sh.r], [0, -sh.r]] : [[sh.hx, sh.hz], [-sh.hx, sh.hz], [sh.hx, -sh.hz], [-sh.hx, -sh.hz]];
      const c = Math.cos(rot), s = Math.sin(rot); let hmin = 1e9, hmax = -1e9;
      for (const [lx, lz] of ext) { const px = x + lx * c + lz * s, pz = z - lx * s + lz * c; const [h] = g.physics.ground(px, pz, 0.1, y + 0.6, 0.8); hmin = Math.min(hmin, h); hmax = Math.max(hmax, h); }
      if (hmax - hmin > 0.95 && !this._onTop) reason = 'Terreno muito inclinado';
      if (!this._onTop && w.height(x, z) < WATER + 0.15 && y < WATER + 0.2 && type !== 'waterwheel') reason = 'Não pode construir na água';
      if (w.caveAt(x, z) && type !== 'campfire' && !isContainer(type)) reason = 'Pouco espaço na caverna';
    }
    this._snapPl = null; if (type === 'planter' && !this._topHit) { /* canteiro gruda no vizinho: mesma rotação, lado a lado (1,3 m) */ let best = null, bd = 2.4; for (const q of this.pieces) if (q.type === 'planter') { const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; best = q; } }
      if (best) { const c = Math.cos(best.rot), s = Math.sin(best.rot), dx = x - best.x, dz = z - best.z, lx = dx * c - dz * s, lz = dx * s + dz * c; const S = 1.3, ax = Math.abs(lx) >= Math.abs(lz); const nx = ax ? Math.sign(lx || 1) * S : 0, nz = ax ? 0 : Math.sign(lz || 1) * S;
        x = best.x + nx * c + nz * s; z = best.z - nx * s + nz * c; rot = best.rot; y = g.physics.ground(x, z, 0.2, best.y + 0.6, 0.8)[0]; if (Math.abs(y - best.y) < 0.35) y = best.y; this._snapPl = best; if (reason === 'Terreno muito inclinado') reason = ''; if (this.pieces.some((q) => q.type === 'planter' && Math.hypot(q.x - x, q.z - z) < 0.6)) reason = 'Já tem canteiro aqui'; } }
    if (type === 'planter') { /* canteiro: só no chão de terra — nunca em fundação/piso/telhado, rua, dentro de casa, caverna, areia ou pedra */ const bio = w.biome(x, z);
      if (this._topHit || this._onTop || y > w.height(x, z) + 0.35) reason = 'Canteiro só no chão de terra (não pode em fundação ou piso)';
      else if (w.onRoad(x, z, 0.8) || w.bldAt(x, z) || w.caveAt(x, z)) reason = 'Canteiro só no chão de terra (fora de rua, casa e caverna)';
      else if (bio === 'desert' || bio === 'snow' || w.height(x, z) < WATER + 1.2) reason = 'Aqui não é terra boa para plantar (areia da praia/deserto ou neve)'; }
    if (def.deco && def.deco.onVein) { /* máquina de mineração: só em cima de um veio (encaixa no meio dele) */ const v = g.mining && g.mining.veinAt(x, z, 3.2);
      if (!v) reason = 'A máquina de mineração só pode ser colocada EM CIMA de um veio de minério'; else if (g.mining.rigOn(v)) reason = 'Esse veio já tem uma máquina de mineração'; else { x = v.x; z = v.z; y = w.height(x, z); if (reason === 'Terreno muito inclinado' || reason === 'Sem espaço (obstáculo)') reason = ''; } }
    let water = false; if (type === 'waterwheel') { reason = reason === 'Terreno muito inclinado' || reason === 'Água profunda' ? '' : reason; const hc = w.height(x, z); water = hc < WATER - 0.25 && hc > WATER - 4 && !w.isSalt(x, z); if (!water && !reason) reason = hc <= WATER - 4 ? 'Água funda demais para a roda d’água' : 'A roda d’água só pode ser colocada dentro da água (rio ou lago de água doce)'; if (water) y = WATER - 1.0; }
    const shapes = this._shapes(type, x, y, z, rot);
    if (!reason) for (const s of shapes) {
      const hit = g.physics.overlaps(s, (c) => (this._snapPl && c.piece && c.piece.type === 'planter') || (this._topHit && c.piece === this._topHit.col.piece) || (this._onTop && c.piece === this._onTop) || (def.deco && def.deco.wallMount && c.piece && (STYPES[c.piece.type] || ['wall', 'wallgate', 'door'].includes(c.piece.type))) || c.piece && ((def.snap === 'edge' && c.piece.type === 'floor') || (type === 'floor' && (c.piece.type === 'wall' || c.piece.type === 'door'))) || c.dyn || c.isPlayer);
      if (hit) { reason = hit.piece ? 'Sobreposição com construção' : 'Sem espaço (obstáculo)'; break; }
      if (g.physics.insideXZ(s.type === 'box' ? { ...s, cos: Math.cos(s.rot), sin: Math.sin(s.rot) } : s, P.pos[0], P.pos[2], 0.36) && s.y1 > P.pos[1] + 0.1 && s.y0 < P.pos[1] + 1.8) { reason = 'Você está no caminho'; break; }
    }
    if (!reason && Math.hypot(x - P.pos[0], z - P.pos[2]) > 6) reason = 'Longe demais';
    if (!reason && !this.adminPlace && g.safes && g.safes.inSafe([x, y, z])) reason = 'Área Safe: não é permitido construir aqui';
    if (!reason && type === 'flag' && g.struct && g.struct.foreignFlagNear(x, z, FLAG_GAP)) reason = `Perto demais do território de outro jogador (precisa de ${FLAG_GAP} m)`;
    if (!reason && type === 'flag') { const st = (w.sites || []).find((s) => (s.kind === 'city' || s.kind === 'village' || s.kind === 'military') && Math.hypot(s.x - x, s.z - z) < FLAG_SITE_GAP); if (st) reason = `Muito perto de ${st.kind === 'military' ? 'área militar' : 'cidade'} (${st.name}) — precisa de ${FLAG_SITE_GAP} m`; }
    if (!reason && !this.adminPlace && CHESTS[type] && g.struct && g.struct.foreignFlagNear(x, z, FLAG_R)) reason = 'Território de outro jogador — baú não pode ficar aqui'; // baú: qualquer lugar, menos no território dos outros
    if (!reason && !this.adminPlace && ((def.bench && !def.noFlag) || (isContainer(type) && !CHESTS[type])) && g.struct && !g.struct.ownFlagAt(x, z)) reason = g.struct.flags().length ? 'Fora do seu território (Territoritek)' : 'Coloque um Territoritek primeiro (marca o território)';
    if (!reason && type === 'cabinet' && g.territory) { const f = g.struct.ownFlagAt(x, z); if (f && g.territory.cabinetFor(f)) reason = 'Esse território já tem um armário'; }
    const afford = this.free > 0 || g.inv.has(this.cost || def.cost);
    this.ghost = { type, x, y, z, rot, water, cost: this.cost || def.cost, valid: !reason && afford, reason: reason || (afford ? null : 'Recursos insuficientes') };
    g.ui.buildStatus(this.ghost);
    if (act.use && this.ghost) this.place();
    if (act.demolish) this.demolishAim();
  }
  place() {
    const gh = this.ghost, g = this.game; if (!gh) return;
    if (!gh.valid) { g.ui.toast(gh.reason, 'warn'); g.audio.play('error'); return; }
    const def = PIECES[gh.type]; const free = this.free > 0; if (free) this.free--; else if (!g.inv.pay(this.cost || def.cost)) { g.ui.toast('Recursos insuficientes', 'warn'); return; } if (free && this.free <= 0 && this.adminPlace) this.adminDone = true;
    const np = this.add({ type: gh.type, x: gh.x, y: gh.y, z: gh.z, rot: gh.rot, data: gh.type === 'flag' ? { owner: g.struct ? g.struct.myId() : 'me' } : gh.type === 'planter' ? {} : gh.type === 'collector' ? { water: 0 } : gh.type === 'composter' ? { dirt: 0, food: 0 } : undefined }); if (g.territory) g.territory.onPlaced(np); { const R = 2.4; for (const t of g.world.trees) if (t.felled && Math.hypot(t.x - gh.x, t.z - gh.z) < R) g.blockedTrees.add(t.id); } /* árvore cortada aqui não renasce */ if (np.data && gh.type === 'waterwheel') np.data.water = gh.water;
    if (def.power) g.ui.toast(def.power === 'hub' ? 'Ligue aparelhos e fontes ao painel com fio de cobre (E no aparelho → Puxar fio)' : 'Ligue com fio de cobre a um painel elétrico (E no aparelho → Puxar fio)', 'info');
    g.audio.play('build'); g.fx.burst([gh.x, gh.y + 0.3, gh.z], 18, [0.55, 0.42, 0.28], 2.5, 0.7, 0.07);
    g.ui.toast(`${def.icon} ${def.name} construído`, 'ok'); g.stats.built++;
    if (!g.inv.has(this.cost || def.cost)) this.cancel();
  }
  _shapes(type, x, y, z, rot, data) {
    if (STYPES[type] || type === 'flag') return structShapes(type, x, y, z, rot, data);
    const c = Math.cos(rot), s = Math.sin(rot); const L = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    const box = (lx, lz, hx, hz, y0, y1, extra = {}) => { const [px, pz] = L(lx, lz); return { type: 'box', x: px, z: pz, hx, hz, rot, y0: y + y0, y1: y + y1, ...extra }; };
    switch (type) {
      case 'campfire': return [{ type: 'cyl', x, z, r: 0.72, y0: y - 0.1, y1: y + 0.32 }];
      case 'tent': return [box(0, 0, 0.95, 1.3, -0.1, 1.42, { noClimb: true })];
      case 'bed': return [box(0, 0.05, 0.86, 1.1, -0.1, 0.5), box(0, -1.08, 0.88, 0.07, 0.5, 1.28, { noClimb: true }), box(0, 1.08, 0.88, 0.07, 0.5, 0.76), box(1.24, -0.9, 0.25, 0.21, -0.1, 0.55)];
      case 'shelter': return [box(0, -1.45, 1.55, 0.18, -0.1, 2.6, { noClimb: true }), box(0, 0, 1.6, 1.65, 1.75, 2.9, { camOnly: true }), ...[[-1.4, 1.4], [1.4, 1.4]].map(([lx, lz]) => { const [px, pz] = L(lx, lz); return { type: 'cyl', x: px, z: pz, r: 0.13, y0: y, y1: y + 1.4 }; })];
      case 'wall': return [box(0, 0, 2, 0.18, -0.05, 5.0, { noClimb: true })]; // muro de tábuas: 4 m × 5 m
      case 'wallgate': return [box(-1.38, 0, 0.17, 0.27, -0.05, 4.3, { noClimb: true }), box(1.38, 0, 0.17, 0.27, -0.05, 4.3, { noClimb: true }), box(0, 0, 1.22, 0.12, 0, 3.4, { leaf: true, noClimb: true })];
      case 'floor': return [box(0, 0, 1.5, 1.5, -3, 0.2, { platform: true })];
      case 'door': return [box(-1.05, 0, 0.45, 0.22, -0.05, 2.7, { noClimb: true }), box(1.05, 0, 0.45, 0.22, -0.05, 2.7, { noClimb: true }), box(0, 0, 0.65, 0.22, 2.3, 2.7), box(0, 0, 0.6, 0.1, 0, 2.25, { leaf: true, noClimb: true })];
      case 'chest': case 'chest_wi': case 'chest_iron': return [box(0, 0, 0.45, 0.29, -0.05, 0.66)];
      case 'cabinet': return [box(0, 0, 0.55, 0.3, -0.05, 1.8)];
      case 'gtrap': return [box(0, 0, 1.2, 0.1, -0.05, 0.3, { ghost: true, noClimb: true })];
      case 'bench': case 'bench_mech': case 'bench_guns': return [box(0, 0, 0.95, 0.48, -0.05, 1.0)];
      case 'furnace': return [{ type: 'cyl', x, z, r: 0.85, y0: y - 0.1, y1: y + 1.9 }, box(0.95, 0.15, 0.24, 0.24, -0.1, 0.55)];
      case 'planter': return [box(0, 0, 0.64, 0.64, -0.05, 0.2)];
      case 'collector': return [box(-0.02, 0.06, 0.62, 0.42, -0.1, 1.24)];
      case 'composter': return [box(0, 0, 0.77, 0.57, -0.05, 1.0)];
      case 'printer': return [box(0, 0, 0.48, 0.38, -0.05, 1.05)];
      case 'panel': return [box(0, 0, 0.32, 0.18, -0.05, 1.7)];
      case 'solar': return [box(-0.85, -0.1, 0.14, 0.14, -0.05, 2.25), box(0.2, 0.05, 0.28, 0.2, -0.05, 0.55), box(1.05, 0.05, 0.4, 0.18, -0.05, 0.42)];
      case 'wind': return [{ type: 'cyl', x, z, r: 0.35, y0: y - 0.1, y1: y + 6.2 }];
      case 'waterwheel': return [box(0, 0, 0.85, 1.45, -0.05, 2.9)];
      case 'battery': return [box(0, 0, 0.3, 0.22, -0.05, 0.6)];
      case 'charger': return [box(0, 0, 0.45, 0.3, -0.05, 0.6)];
      case 'elamp': return [{ type: 'cyl', x, z, r: 0.2, y0: y - 0.05, y1: y + 2.6 }];
      case 'rod': return [box(0, 0, 0.35, 0.35, -0.05, 0.3), { type: 'cyl', x, z, r: 0.08, y0: y, y1: y + 6.8 }];
    }
    const PD = PIECES[type]; if (PD && PD.bench) return [box(0, 0, 0.95, 0.48, -0.05, 1.0)];
    const D = PD && PD.deco; if (D) { const sh = D.shape;
      if (D.walk) return [box(0, 0, sh.hx || sh.r || 0.3, sh.hz || sh.r || 0.3, -0.05, 0.2, { ghost: true, noClimb: true })]; // armadilhas e mina: não bloqueiam
      if (D.tower) { const h = D.tower, out = [box(0, 0, 1.5, 1.5, h - 0.2, h + 0.15, { platform: true })]; for (const [lx, lz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) out.push(box(lx, lz, 0.1, 0.1, -0.05, h)); if (type === 'd_watchtower') for (const [lx, lz, a, b] of [[0, -1.3, 1.4, 0.05], [-1.3, 0, 0.05, 1.4], [1.3, 0, 0.05, 1.4]]) out.push(box(lx, lz, a, b, h, h + 1.0, { noClimb: true })); return out; }
      if (D.bridge) return [box(0, 0, 1.1, 5.0, 0.1, 0.3, { platform: true }), box(-1.0, 0, 0.05, 5.0, 0.3, 1.15, { noClimb: true }), box(1.0, 0, 0.05, 5.0, 0.3, 1.15, { noClimb: true })];
      if (sh.type === 'cyl') return [{ type: 'cyl', x, z, r: sh.r, y0: y - 0.05, y1: y + sh.h }];
      return [box(0, 0, sh.hx, sh.hz, -0.05, sh.h, type === 'd_fence' || type === 'd_fence2' || type === 'd_barricade' ? { noClimb: true } : {})]; }
    return [];
  }
  add(p) {
    const g = this.game; const piece = { id: PID++, uid: p.uid, type: p.type, x: p.x, y: p.y, z: p.z, rot: p.rot, lit: p.lit ?? (p.type === 'campfire'), open: !!p.open, items: p.items || null, openAng: p.open ? 1.6 : 0, data: p.data ? JSON.parse(JSON.stringify(p.data)) : null };
    if (isContainer(piece.type) && !piece.items) piece.items = [];
    piece.model = mat4.fromTRS(mat4.create(), [p.x, p.y, p.z], quat.fromEuler(0, p.rot, 0), [1, 1, 1]);
    piece.colliders = this._shapes(piece.type, p.x, p.y, p.z, p.rot, piece.data).map((s) => { s.piece = piece; if (s.leaf && (piece.open || (piece.data && (piece.data.blown || piece.data.empty)))) s.ghost = true; return g.physics.add(s); });
    { const D = PIECES[piece.type] && PIECES[piece.type].deco; if (D && D.tower) { const nx = Math.sin(p.rot), nz = Math.cos(p.rot), off = piece.type === 'd_watchtower' ? 1.42 : 1.55; const L = { x: p.x + nx * (off + 0.3), z: p.z + nz * (off + 0.3), nx, nz, y0: p.y, y1: p.y + D.tower + 0.15, ex: p.x + nx * 0.4, ez: p.z + nz * 0.4, piece }; piece._ladder = L; g.world.ladders.push(L); } } // torre/plataforma: escada para subir
    this.pieces.push(piece); if (g.power) g.power.init(piece); if (g.struct) g.struct.onAdded(piece); return piece;
  }
  remove(piece, refund = true) {
    const g = this.game; if (!this.pieces.includes(piece)) return; if (g.struct) g.struct.onRemoved(piece); if (refund && g.power && piece.data && PIECES[piece.type].power) g.power.onRemove(piece); for (const c of piece.colliders) g.physics.remove(c); this.pieces.splice(this.pieces.indexOf(piece), 1); if (g.power) g.power.dirty = true;
    if (refund && piece.type === 'campfire' && piece.data && Array.isArray(piece.data.cook)) { const d = piece.data; for (const s of [...d.fuel, ...d.out]) if (s && s.qty > 0) g.dropItem(s.id, s.qty, [piece.x, piece.y, piece.z]); for (const c of d.cook) if (c) g.dropItem(c.id, 1, [piece.x, piece.y, piece.z]); piece.data = null; }
    if (refund) { for (const [id, n] of Object.entries(PIECES[piece.type].cost)) { const k = Math.ceil(n / 2); const added = g.inv.add(id, k); if (added < k) g.dropItem(id, k - added, [piece.x, piece.y, piece.z]); } }
    if (piece.items) for (const s of piece.items) if (s) g.dropItem(s[0], s[1], [piece.x, piece.y + 0.3, piece.z]);
    if (!this._supChk) { this._supChk = true; try { g.checkSupport && g.checkSupport(); } finally { this._supChk = false; } }
  }
  demolishAim() {
    const g = this.game, P = g.player; const f = g.cam.forward(); let best = null, bd = 4;
    for (const p of this.pieces) { const dx = p.x - P.pos[0], dz = p.z - P.pos[2]; const d = Math.hypot(dx, dz); if (d > 5) continue; const dot = (dx * f[0] + dz * f[1]) / (d || 1); const score = d - dot * 2; if (dot > 0.3 && score < bd) { bd = score; best = p; } }
    if (best) { this.remove(best); g.audio.play('build'); g.ui.toast(`${PIECES[best.type].name} desmontado (50% devolvido)`, 'ok'); } else g.ui.toast('Mire em uma construção para desmontar', 'warn');
  }
  toggleDoor(p) { if (p.data && (p.data.blown || p.data.empty)) { p.open = false; return; } p.open = !p.open; for (const c of p.colliders) if (c.leaf) c.ghost = p.open; this.game.audio.play('door');
    if (!p.open) { const P = this.game.player; for (const c of p.colliders) if (c.leaf && this.game.physics.insideXZ(c, P.pos[0], P.pos[2], 0.36)) { p.open = true; c.ghost = true; this.game.ui.toast('Saia da porta para fechá-la', 'warn'); } } }
  update2(dt) { for (const p of this.pieces) if (p.type === 'door' || p.type === 'wallgate' || p.type === 's_doorway' || p.type === 's_hatch' || p.type === 's_fhatch' || p.type === 's_window') { const t = p.open ? 1.6 : 0; p.openAng += (t - p.openAng) * Math.min(1, dt * 6); } }
  renderItems(items) {
    const g = this.game, r = g.renderer;
    for (const p of this.pieces) {
      if (!r.visible(p.x, p.y + 1, p.z, 4) && g.renderer.shadowsEnabled === false) continue;
      if (!this.meshes[p.type] || isContainer(p.type) || p.type === 'flag') continue;
      if (p.type === 'planter') { const now = g._clock(), d = p.data || {}; items.push({ mesh: isWet(d, now) ? this.soilWet : this.meshes.planter, model: p.model, sphere: [p.x, p.y + 0.3, p.z, 1.2] }); const st = stageOf(d, now); if (st >= 0) items.push({ mesh: cropMesh(r, d.crop, st), model: p.model, sphere: [p.x, p.y + 0.6, p.z, 1.3], wind: true }); continue; }
      items.push({ mesh: this.meshes[p.type], model: p.model, sphere: [p.x, p.y + 1, p.z, 4] });
      if (p.type === 'wallgate') { const m = mat4.mul(mat4.create(), p.model, mat4.fromTRS(mat4.create(), [-1.22, 0, 0], quat.fromEuler(0, -(p.openAng || 0), 0), [1, 1, 1])); mat4.mul(m, m, mat4.fromTRS(mat4.create(), [1.22, 0, 0], [0, 0, 0, 1], [1, 1, 1])); items.push({ mesh: this.gateLeaf || (this.gateLeaf = g.renderer.createMesh(gateLeafMesh())), model: m, sphere: [p.x, p.y + 1.7, p.z, 3] }); }
      if (p.type === 'door') { const m = mat4.mul(mat4.create(), p.model, mat4.fromTRS(mat4.create(), [-0.52, 0, 0], quat.fromEuler(0, -p.openAng, 0), [1, 1, 1])); mat4.mul(m, m, mat4.fromTRS(mat4.create(), [0.52, 0, 0], [0, 0, 0, 1], [1, 1, 1])); items.push({ mesh: this.doorLeaf, model: m, sphere: [p.x, p.y + 1, p.z, 3] }); }
    }
    if (this.mode && this.ghost) {
      const gh = this.ghost; const m = mat4.fromTRS(mat4.create(), [gh.x, gh.y, gh.z], quat.fromEuler(0, gh.rot, 0), [1, 1, 1]);
      const tint = gh.valid ? [0.5, 1.4, 0.6, 1] : [1.6, 0.4, 0.35, 1];
      items.push({ mesh: this.meshes[gh.type], model: m, alpha: 0.45, tint, shadow: false, cull: false, emissive: 0.08 });
      if (gh.type === 'door') items.push({ mesh: this.doorLeaf, model: m, alpha: 0.45, tint, shadow: false, cull: false });
    }
  }
  serialize() { return this.pieces.map((p) => ({ uid: p.uid, type: p.type, x: +p.x.toFixed(3), y: +p.y.toFixed(3), z: +p.z.toFixed(3), rot: +p.rot.toFixed(4), lit: p.lit, open: p.open, items: p.items, data: p.data || undefined })); }
  load(arr) { for (const p of [...this.pieces]) this.remove(p, false); for (const p of arr || []) if (PIECES[p.type]) { if (p.data && p.data.owner === 'me' && this.game.net) p.data.owner = this.game.net.pid(); if (p.items) p.items = p.items.filter((s) => !s || ITEMS[s[0]]); this.add(p); } }
}
