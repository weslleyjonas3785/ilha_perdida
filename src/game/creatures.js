// Criaturas: fauna (cervo, javali) e androides inimigos com IA (patrulha, detecção, perseguição,
// corpo a corpo, tiro, investida, voo com mergulho, sentinelas de alarme, dano e morte) + população dia/noite.
import * as FARM from './farm.js';
import { Skeleton, bakeClip, Animator } from '../engine/skeleton.js';
import { MeshBuilder, M, hex, shade } from '../engine/mesh.js';
import { mat4, quat, clamp, dampAngle, angleDiff, rng } from '../engine/math.js';
import { kf, makeHumanSkeleton, buildHumanClips } from './humanoid.js';
import { ROBOT_STYLES, withPal, palSt, buildTigerMesh, buildMechaMesh, buildRobotHumanMesh, buildRobotQuadMesh, makeBugSkeleton, buildBugMesh, buildBugClips, makeBirdSkeleton, buildBirdMesh, buildBirdClips } from './androids.js';
import { WATER } from './world.js';
import { makeChibiSkeleton, buildChibiMesh } from './chibi.js';
import { ANIMALS_GLB } from './animals_glb.js';
import { MECHA_GLB } from './mecha_glb.js';
import { ROBOT_GLB } from './robot_glb.js';
import { BRUTE_GLB } from './brute_glb.js';
import { gunMesh } from './weapons.js';
import { NPC_LOOKS, hasSuit as NPCSUIT } from './npcs.js';
import { makeDeerSkeleton, makeBoarSkeleton, buildDeerMesh, buildBoarMesh, facetize, makeCowSkeleton, buildCowMesh, COW_COATS, makeSheepSkeleton, buildSheepMesh, SHEEP_COATS, makeChickenSkeleton, buildChickenMesh, buildChickenClips } from './fauna.js';

const QB = (name, parent, pos) => ({ name, parent, pos });
export function makeQuadSkeleton() {
  return new Skeleton([
    QB('pelvis', -1, [0, 0.74, -0.38]), QB('spine', 0, [0, 0.02, 0.38]), QB('chest', 1, [0, 0.0, 0.34]), QB('neck', 2, [0, 0.1, 0.2]), QB('head', 3, [0, 0.14, 0.16]), QB('tail', 0, [0, 0.06, -0.12]),
    QB('upFL', 2, [0.13, -0.08, 0.02]), QB('loFL', 6, [0, -0.32, 0]), QB('pawFL', 7, [0, -0.3, 0]),
    QB('upFR', 2, [-0.13, -0.08, 0.02]), QB('loFR', 9, [0, -0.32, 0]), QB('pawFR', 10, [0, -0.3, 0]),
    QB('upBL', 0, [0.13, -0.06, 0]), QB('loBL', 12, [0, -0.33, 0]), QB('pawBL', 13, [0, -0.3, 0]),
    QB('upBR', 0, [-0.13, -0.06, 0]), QB('loBR', 15, [0, -0.33, 0]), QB('pawBR', 16, [0, -0.3, 0]),
  ]);
}
function rw(sk) { const w = []; sk.bones.forEach((b, i) => { const p = b.parent >= 0 ? w[b.parent] : [0, 0, 0]; w[i] = [p[0] + b.pos[0], p[1] + b.pos[1], p[2] + b.pos[2]]; }); return w; }
export function buildQuadMesh(sk, style) {
  const mb = new MeshBuilder({ skinned: true }); const W = rw(sk), I = sk.index; const c = style.body, d = style.dark, b = style.belly;
  const zP = W[0][2], zC = W[2][2];
  mb.weightFn = (p) => { const t = clamp((p[2] - zP + 0.1) / (zC - zP + 0.2), 0, 1); return t < 0.5 ? { j: [I.pelvis, I.spine], w: [1 - t * 2, t * 2] } : { j: [I.spine, I.chest], w: [2 - t * 2, t * 2 - 1] }; };
  mb.sphere(mat4.fromTRS(mat4.create(), [0, W[1][1] + 0.02, (zP + zC) / 2], [0, 0, 0, 1], [0.22 * style.bulk, 0.24 * style.bulk, 0.55]), 1, 12, 8, c);
  mb.sphere(mat4.fromTRS(mat4.create(), [0, W[1][1] - 0.08, (zP + zC) / 2 + 0.05], [0, 0, 0, 1], [0.17 * style.bulk, 0.15, 0.42]), 1, 10, 6, b);
  mb.setBone(I.chest); mb.sphere(mat4.fromTRS(mat4.create(), [0, W[2][1] + 0.02, zC], [0, 0, 0, 1], [0.21 * style.bulk, 0.25 * style.bulk, 0.22]), 1, 10, 7, style.mane || c);
  mb.setBone(I.neck); mb.cylinder(mat4.fromTRS(mat4.create(), [0, W[3][1] - 0.08, W[3][2] - 0.05], quat.fromEuler(0.9, 0, 0), [1, 1, 1]), 0.12 * style.bulk, 0.09, 0.32 * style.neck, 8, style.mane || c);
  mb.setBone(I.head); const hp = W[4];
  mb.sphere(mat4.fromTRS(mat4.create(), [0, hp[1] + 0.02, hp[2] + 0.04], [0, 0, 0, 1], [0.1, 0.1, 0.13]), 1, 9, 6, c);
  mb.cylinder(mat4.fromTRS(mat4.create(), [0, hp[1] - 0.01, hp[2] + 0.1], quat.fromEuler(Math.PI / 2, 0, 0), [1, 1, 0.8]), 0.065, style.snoutTip, style.snout, 7, d);
  mb.box(M(0, hp[1] - 0.03, hp[2] + 0.1 + style.snout), 0.04, 0.035, 0.03, hex(0x111111));
  for (const s of [-1, 1]) { mb.box(M(s * 0.05, hp[1] + 0.06, hp[2] + 0.12), 0.025, 0.02, 0.01, style.eye || hex(0x111111));
    mb.cylinder(M(s * 0.06, hp[1] + 0.08, hp[2] - 0.0, 0, 1, 0, -s * 0.3), style.ear, 0.0, style.earH, 4, d); }
  if (style.antlers) for (const s of [-1, 1]) { const m0 = M(s * 0.05, hp[1] + 0.1, hp[2] - 0.02, 0, 1, -0.3, -s * 0.5); mb.cylinder(m0, 0.018, 0.01, 0.38, 4, hex(0xd8c8a0)); mb.cylinder(mat4.mul(mat4.create(), m0, M(0, 0.2, 0, 0, 1, 0.9, s * 0.4)), 0.012, 0.006, 0.18, 4, hex(0xd8c8a0)); }
  if (style.tusks) for (const s of [-1, 1]) mb.cylinder(M(s * 0.05, hp[1] - 0.04, hp[2] + 0.18, 0, 1, -0.6, 0), 0.012, 0.0, 0.1, 4, hex(0xeeeedd));
  mb.setBone(I.tail); mb.cylinder(mat4.fromTRS(mat4.create(), [0, W[5][1], W[5][2]], quat.fromEuler(-2.2, 0, 0), [1, 1, 1]), style.tailR, 0.02, style.tail, 6, style.tailC || c);
  for (const L of ['FL', 'FR', 'BL', 'BR']) {
    const u = W[I['up' + L]], l = W[I['lo' + L]], p = W[I['paw' + L]]; const fr = L[0] === 'F';
    mb.setBone(I['up' + L]); mb.cylinder(mat4.fromTRS(mat4.create(), [u[0], u[1] + 0.06, u[2]], quat.fromEuler(Math.PI, 0, 0), [1, 1, 1]), (fr ? 0.07 : 0.085) * style.bulk, 0.045, u[1] - l[1] + 0.06, 7, c);
    mb.weightFn = (q) => { const t = clamp((l[1] - q[1]) / 0.08, 0, 1); return { j: [I['lo' + L], I['up' + L]], w: [0.5 + t * 0.5, 0.5 - t * 0.5] }; };
    mb.cylinder(mat4.fromTRS(mat4.create(), [l[0], l[1], l[2]], quat.fromEuler(Math.PI, 0, 0), [1, 1, 1]), 0.042, 0.03, l[1] - p[1], 6, d); mb.weightFn = null;
    mb.setBone(I['paw' + L]); mb.box(M(p[0], p[1] - 0.02, p[2] + 0.03), 0.065, 0.05, 0.1, style.hoof || d);
  }
  return mb.build();
}
function quadGait(ph, o) {
  const w = ph * Math.PI * 2; const s = Math.sin(w), c = Math.cos(w); const s2 = Math.sin(w + o.lag), c2 = Math.cos(w + o.lag);
  const leg = (sn, cs) => [-sn * o.stride, Math.max(0, cs) * o.knee];
  const [fl, flk] = leg(s, c), [br, brk] = leg(o.gallop ? s2 : s, o.gallop ? c2 : c), [fr, frk] = leg(o.gallop ? Math.sin(w + 0.3) : -s, o.gallop ? Math.cos(w + 0.3) : -c), [bl, blk] = leg(o.gallop ? Math.sin(w + o.lag + 0.3) : -s, o.gallop ? Math.cos(w + o.lag + 0.3) : -c);
  return { root: [0, o.bob * Math.cos(2 * w), 0], bones: {
    pelvis: [o.gallop ? 0.12 * s : 0, 0, 0.03 * s], spine: [o.gallop ? -0.08 * c : 0, 0.04 * s, 0], chest: [o.gallop ? -0.1 * s : 0, 0, 0], neck: [o.neck + 0.06 * c, 0, 0], head: [o.head - 0.05 * c, 0, 0], tail: [0.2 * s, 0.3 * c, 0],
    upFL: [fl, 0, 0], loFL: [-flk * 0.4, 0, 0], pawFL: [flk * 0.6, 0, 0], upFR: [fr, 0, 0], loFR: [-frk * 0.4, 0, 0], pawFR: [frk * 0.6, 0, 0],
    upBL: [bl, 0, 0], loBL: [blk, 0, 0], pawBL: [-blk * 0.5, 0, 0], upBR: [br, 0, 0], loBR: [brk, 0, 0], pawBR: [-brk * 0.5, 0, 0] } };
}
export function buildQuadClips(sk) {
  const C = {}; const mk = (n, d, fn, o) => (C[n] = bakeClip(sk, n, d, fn, o));
  mk('idle', 3, (ph) => { const s = Math.sin(ph * 6.283); return { root: [0, 0.006 * s, 0], bones: { neck: [0.05 * s, 0, 0], head: [-0.05 * s, 0.25 * Math.sin(ph * 6.283 * 0.5 + 1), 0], tail: [0.1, 0.25 * Math.sin(ph * 6.283 * 2), 0], chest: [0.02 * s, 0, 0] } }; });
  mk('graze', 3.5, (ph) => { const dn = kf(ph, [[0, 0], [0.2, 1], [0.8, 1], [1, 0]]); return { bones: { neck: [0.9 * dn, 0, 0], head: [0.5 * dn + 0.05 * Math.sin(ph * 30) * dn, 0, 0], upFL: [-0.1 * dn, 0, 0], upFR: [-0.1 * dn, 0, 0], tail: [0.1, 0.2 * Math.sin(ph * 20), 0] } }; });
  mk('walk', 1.1, (ph) => quadGait(ph, { stride: 0.38, knee: 0.6, bob: 0.015, neck: 0.05, head: -0.05, lag: 0, gallop: false }));
  mk('run', 0.5, (ph) => quadGait(ph, { stride: 0.75, knee: 1.0, bob: 0.05, neck: 0.25, head: -0.15, lag: 2.6, gallop: true }));
  mk('attack', 0.8, (ph) => { const p = kf(ph, [[0, 0], [0.35, -1], [0.55, 1], [0.75, 0.8], [1, 0]]);
    return { root: [0, 0.12 * Math.max(0, p), 0.35 * Math.max(0, p)], bones: { pelvis: [0.15 * Math.max(0, -p) - 0.15 * Math.max(0, p), 0, 0], neck: [0.3 * Math.max(0, -p) - 0.2 * Math.max(0, p), 0, 0], head: [0.4 * Math.max(0, -p) - 0.4 * Math.max(0, p), 0, 0],
      upFL: [-0.6 * Math.max(0, p) + 0.3 * Math.max(0, -p), 0, 0], upFR: [-0.6 * Math.max(0, p) + 0.3 * Math.max(0, -p), 0, 0], loFL: [-0.4 * Math.max(0, p), 0, 0], loFR: [-0.4 * Math.max(0, p), 0, 0],
      upBL: [0.4 * Math.max(0, p) - 0.3 * Math.max(0, -p), 0, 0], upBR: [0.4 * Math.max(0, p) - 0.3 * Math.max(0, -p), 0, 0], loBL: [0.5 * Math.max(0, -p), 0, 0], loBR: [0.5 * Math.max(0, -p), 0, 0], tail: [0.6, 0, 0] } }; }, { loop: false, events: [{ t: 0.55, name: 'hit' }] });
  mk('hit', 0.4, (ph) => { const d = kf(ph, [[0, 0], [0.2, 1], [1, 0]]); return { root: [0, 0, -0.1 * d], bones: { pelvis: [0, 0, 0.15 * d], neck: [-0.4 * d, 0.3 * d, 0], head: [-0.3 * d, 0, 0] } }; }, { loop: false });
  mk('die', 1.2, (ph) => { const d = kf(ph, [[0, 0], [0.6, 1], [0.8, 0.95], [1, 1]]);
    return { root: [0, -0.5 * d, 0], bones: { pelvis: [0, 0, 1.45 * d], neck: [0.2 * d, 0, -0.3 * d], head: [0.2 * d, 0, 0], upFL: [-0.3 * d, 0, 0], upBL: [0.3 * d, 0, 0], upFR: [-0.5 * d, 0, -0.2 * d], upBR: [0.4 * d, 0, 0.2 * d], tail: [0, 0, 0] } }; }, { loop: false });
  // rugido: ergue a cabeça e sacode; evento 'fire' (míssil do chifre)
  mk('roar', 1.3, (ph) => { const u = kf(ph, [[0, 0], [0.25, 1], [0.7, 1], [1, 0]]); const sh = Math.sin(ph * 40) * 0.06 * u;
    return { root: [0, 0.05 * u, -0.06 * u], bones: { pelvis: [-0.12 * u, 0, 0], chest: [-0.15 * u, 0, 0], neck: [-0.55 * u, sh, 0], head: [-0.35 * u + sh, 0, sh], upFL: [-0.25 * u, 0, 0], upFR: [-0.25 * u, 0, 0], tail: [0.8 * u, 0, 0] } }; }, { loop: false, events: [{ t: 0.72, name: 'fire' }] });
  return C;
}


const STYLES = {
  deer: { body: hex(0x9a6a40), dark: hex(0x5a3e26), belly: hex(0xe0d4c0), bulk: 0.85, neck: 1.5, snout: 0.13, snoutTip: 0.04, ear: 0.045, earH: 0.14, tail: 0.12, tailR: 0.05, tailC: hex(0xf0f0f0), antlers: true, hoof: hex(0x222222) },
  boar: { body: hex(0x4a3a2c), dark: hex(0x2a2018), belly: hex(0x5a4a3a), mane: hex(0x3a2c20), bulk: 1.3, neck: 0.6, snout: 0.15, snoutTip: 0.06, ear: 0.04, earH: 0.08, tail: 0.18, tailR: 0.025, tusks: true, hoof: hex(0x1a1a1a) },
};
const R_LOOT = (a) => a; // legibilidade
let SND_ID = 0;
export const DEFS = {
  // fauna (fonte de carne)
  deer: { name: 'Cervo', hp: 30, dmg: 0, walk: 1.3, run: 7.6, detect: 15, range: 0, flee: true, rig: 'quad', scale: 1.0, radius: 0.5, loot: [['meat_deer', 2, 3], ['leather', 1, 2]] },
  cow: { name: 'Vaca', hp: 70, dmg: 0, walk: 0.9, run: 4.6, detect: 9, range: 0, flee: true, rig: 'quad', scale: 1.0, radius: 0.7, noDesert: true, loot: [['meat_cow', 7, 10], ['leather', 2, 3], ['bone', 3, 5]] },
  duck: { name: 'Pato', hp: 6, dmg: 0, walk: 3, run: 11, detect: 0, range: 0, flee: true, ai: 'duck', rig: 'bird', scale: 1.0, radius: 0.25, small: true, alt: 12, loot: [['meat_duck', 1, 2], ['feather', 3, 6]] }, // pato do junco: só levanta voo quando alguém entra na mata seca
  sheep: { name: 'Ovelha', hp: 28, dmg: 0, walk: 0.8, run: 4.4, detect: 8, range: 0, flee: true, rig: 'quad', scale: 1.0, radius: 0.45, noDesert: true, loot: [['meat_boar', 3, 4], ['leather', 1, 2], ['bone', 1, 2]] }, // ovelha (no lugar do javali): carne de ovelha
  chicken: { name: 'Galinha', hp: 8, dmg: 0, walk: 0.8, run: 4.2, detect: 7, range: 0, flee: true, rig: 'bird', scale: 1.0, radius: 0.22, noDesert: true, small: true, loot: [['meat_chicken', 1, 1], ['fiber', 1, 2]] },
  boar: { name: 'Javali', hp: 55, dmg: 12, walk: 1.1, run: 5.3, detect: 10, range: 1.6, retaliate: true, rig: 'quad', scale: 1.0, radius: 0.55, loot: [['meat_boar', 2, 4], ['leather', 1, 1]] },
  // androides humanoides
  soldier: { name: 'Androide soldado', robot: true, hostile: true, ai: 'ranged', tactical: true, mag: 6, reloadT: 2.2, hp: 60, dmg: 8, walk: 1.4, run: 3.9, detect: 32, range: 1.6, rig: 'human', scale: 1.0, radius: 0.38, attack: 'punch', shoot: { min: 4, max: 24, cd: 1.8, dmg: 9, speed: 95, y: 1.35 }, loot: R_LOOT([['scrap', 1, 3], ['circuit', 0, 1], ['ammo555', 6, 18]]), lootChance: [['rifle', 0.12], ['rifle540', 0.06], ['medkit', 0.1]] },
  hunter: { name: 'Androide caçador', robot: true, hostile: true, ai: 'melee', hp: 85, dmg: 14, walk: 1.5, run: 5.1, detect: 26, range: 1.8, rig: 'human', scale: 1.05, radius: 0.38, attack: 'claw', shoot: { min: 6, max: 20, cd: 2.4, dmg: 8, speed: 96, y: 1.35 }, loot: [['scrap', 2, 3], ['circuit', 0, 1]] },
  mecha: { name: 'Mecha de combate', robot: true, hostile: true, ai: 'melee', gatling: true, heavyArmor: true, noRoar: true, blindBack: true, fov: 1.95, gunRange: 48, hp: 600, dmg: 40, walk: 1.5, run: 2.6, detect: 46, range: 2.2, rig: 'human', scale: 2.9, radius: 1.3, attack: 'punch', attackSpeed: 0.6, leash: 90, loot: [['scrap', 14, 22], ['core', 3, 5], ['circuit', 4, 7], ['gunparts', 4, 7], ['ammo555', 25, 50], ['ammo790', 6, 14], ['copperwire', 4, 8]], lootChance: [['rifle', 0.4], ['sniper', 0.18], ['scope4', 0.45], ['scope8', 0.3], ['sil_rifle', 0.25], ['mag_fa1', 0.4], ['nvg', 0.35], ['bat_l', 0.6], ['bat_m', 0.8], ['medkit', 0.6], ['ratsuit', 0.15], ['flashlight', 0.4]] }, // sentinela: loot melhor (sem foguete nem granada de lança-granadas)
  heavy: { name: 'Brutamontes de combate', robot: true, hostile: true, ai: 'melee', hp: 300, dmg: 30, walk: 1.3, run: 4.6, detect: 30, range: 2.5, rig: 'human', scale: 1.5, radius: 0.7, attack: 'punch', attackSpeed: 0.75, charge: 10, windup: 0.8, shoulder: true, hearMul: 1.3, loot: [['scrap', 4, 6], ['core', 1, 1], ['circuit', 1, 2]] },
  // quadrúpedes
  rhino: { name: 'Rinoceronte blindado', robot: true, hostile: true, ai: 'melee', missile: true, hp: 190, dmg: 18, walk: 1.2, run: 4.4, detect: 18, range: 2.3, rig: 'quad', scale: 1.95, radius: 0.9, charge: 9, /* menos apelão: menos vida, dano, alcance de visão e investida mais lenta */ loot: [['scrap', 4, 6], ['core', 1, 1]] },
  tiger: { name: 'Tigre-canhão', robot: true, hostile: true, ai: 'melee', gatling: true, gunRange: 30, leap: true, leapSpeed: 11, hearMul: 1.6, hp: 140, dmg: 18, walk: 1.6, run: 6.8, detect: 28, range: 2.0, rig: 'quad', scale: 1.45, radius: 0.6, loot: [['scrap', 3, 5], ['circuit', 1, 2]] },
  // insetos e aracnídeos
  spider: { ambush: true, name: 'Aranha mecânica', robot: true, hostile: true, ai: 'melee', hp: 40, dmg: 9, walk: 1.8, run: 6.0, detect: 20, range: 1.5, rig: 'bug', scale: 1.0, radius: 0.5, loot: [['scrap', 1, 2]] },
  tick: { name: 'Aranha-radar', robot: true, hostile: true, ai: 'sentinel', hp: 35, dmg: 6, walk: 1.4, run: 4.6, detect: 30, range: 1.4, rig: 'bug', scale: 1.0, radius: 0.45, loot: [['circuit', 1, 2], ['scrap', 0, 1]] },
  ant: { name: 'Formiga perfuradora', robot: true, hostile: true, ai: 'melee', drill: true, hp: 55, dmg: 11, walk: 1.6, run: 5.2, detect: 9, range: 1.7, rig: 'bug', scale: 1.15, radius: 0.5, loot: [['scrap', 1, 2]], lootChance: [['drillbit', 0.3]] },
  beetle: { name: 'Besouro-aríete', robot: true, hostile: true, ai: 'melee', hp: 130, dmg: 18, walk: 1.2, run: 4.0, detect: 20, range: 2.0, rig: 'bug', scale: 1.5, radius: 0.75, charge: 10, loot: [['scrap', 3, 4], ['core', 0, 1]] },
  scorpion: { name: 'Escorpião serra', robot: true, hostile: true, ai: 'melee', poison: 9, hp: 75, dmg: 14, walk: 1.5, run: 5.2, detect: 20, range: 1.9, rig: 'bug', scale: 1.3, radius: 0.55, loot: [['scrap', 2, 3], ['circuit', 0, 1]] },
  hauler: { name: 'Robô transportador industrial', robot: true, hostile: false, retaliate: true, ai: 'melee', hp: 420, dmg: 30, walk: 1.0, run: 3.4, detect: 12, range: 2.6, rig: 'bug', scale: 2.0, radius: 1.3, charge: 7, loot: [['scrap', 8, 12], ['core', 1, 2], ['circuit', 2, 3], ['cloth', 1, 3]] },
  drone: { name: 'Drone de vigilância', robot: true, hostile: true, ai: 'sentinel', flyerSentinel: true, hp: 30, dmg: 0, walk: 2.2, run: 5.5, detect: 34, range: 0, rig: 'bug', scale: 1.0, radius: 0.4, alt: 6.0, shoot: { min: 4, max: 26, cd: 2.6, dmg: 6, speed: 102, y: 0.1, burst: 2 }, loot: [['circuit', 1, 2], ['scrap', 1, 2]] },
  spidertank: { name: 'Aranha-tanque', robot: true, hostile: true, ai: 'ranged', hp: 220, dmg: 16, walk: 1.1, run: 3.2, detect: 30, range: 2.2, rig: 'bug', scale: 1.25, radius: 0.95, shoot: { min: 6, max: 28, cd: 2.2, dmg: 14, speed: 95, y: 1.25 }, loot: [['scrap', 4, 6], ['core', 1, 1], ['circuit', 1, 2]] },
  fly: { name: 'Libélula de ataque', robot: true, hostile: false, retaliate: true, ai: 'flyer', /* pacífica: só ataca se levar dano */ hp: 20, dmg: 6, walk: 3.0, run: 6.5, detect: 22, range: 1.2, rig: 'bug', scale: 0.8, radius: 0.35, alt: 2.4, loot: [['circuit', 0, 1], ['scrap', 0, 1]] },
  wasp: { name: 'Abelha cibernética', robot: true, hostile: false, retaliate: true, ai: 'flyer', bee: true, /* só ataca de muito perto da colmeia, pegando mel ou levando dano */ hp: 14, dmg: 5, walk: 3.0, run: 8.5, detect: 24, range: 1.0, rig: 'bug', scale: 0.55, radius: 0.25, alt: 3.0, loot: [['scrap', 1, 1], ['circuit', 0, 1]] },
  butterfly: { name: 'Borboleta solar', robot: true, hostile: false, ai: 'flee', flee: true, noAttack: true, hp: 40, dmg: 0, walk: 1.6, run: 3.6, detect: 30, range: 0, rig: 'bug', scale: 1.0, radius: 0.9, alt: 3.5, loot: [['solarpanel', 2, 4], ['circuit', 0, 1]] },
  // humanos (NPCs): saqueadores dos acampamentos e soldados das bases militares
  bandit: { name: 'Saqueador', human: true, hostile: true, ai: 'npc', hp: 100, dmg: 12, walk: 1.4, run: 5.0, detect: 38, range: 1.7, rig: 'human', scale: 1.0, radius: 0.36, loot: [] },
  avatar: { name: 'Jogador', human: true, hostile: false, ai: 'net', hp: 100, dmg: 0, walk: 1.4, run: 5, detect: 0, range: 0, rig: 'human', scale: 1.0, radius: 0.36, loot: [] },
  civarmed: { name: 'Civil armado', human: true, hostile: true, ai: 'npc', hp: 100, dmg: 11, walk: 1.4, run: 5.0, detect: 38, range: 1.7, rig: 'human', scale: 1.0, radius: 0.36, loot: [] },
  survivor: { name: 'Andarilho', human: true, hostile: true, ai: 'npc', hp: 110, dmg: 12, walk: 1.5, run: 5.2, detect: 42, range: 1.7, rig: 'human', scale: 1.0, radius: 0.36, loot: [] },
  porter: { name: 'Carregador', human: true, hostile: true, ai: 'npc', hp: 160, dmg: 0, walk: 1.3, run: 4.4, detect: 40, range: 1.7, rig: 'human', scale: 1.0, radius: 0.42, loot: [] },
  arthur: { name: 'Arthur', human: true, hostile: false, invuln: true, ai: 'quest', hp: 1e6, dmg: 0, walk: 1.2, run: 3, detect: 0, range: 1.5, rig: 'human', scale: 1.0, radius: 0.36, loot: [] }, /* NPC de missões */
  helena: { name: 'Helena', human: true, hostile: false, invuln: true, ai: 'quest', hp: 1e6, dmg: 0, walk: 1.2, run: 3, detect: 0, range: 1.5, rig: 'human', scale: 1.0, radius: 0.36, loot: [] }, /* NPC de missões da Safe Norte */
  merchant: { name: 'Mercador', human: true, hostile: false, invuln: true, ai: 'shop', hp: 1e6, dmg: 0, walk: 1.2, run: 3, detect: 0, range: 1.5, rig: 'human', scale: 1.0, radius: 0.36, loot: [] }, /* mercador (área segura) */
  milsoldier: { name: 'Soldado', human: true, hostile: true, ai: 'npc', hp: 140, dmg: 12, walk: 1.4, run: 4.8, detect: 55, range: 1.7, rig: 'human', scale: 1.0, radius: 0.36, loot: [] },
  // aves
  raven: { name: 'Corvo mecânico', robot: true, hostile: false, retaliate: true, ai: 'flyer', hp: 35, dmg: 9, walk: 3.5, run: 8.5, detect: 28, range: 1.3, rig: 'bird', scale: 1.0, radius: 0.45, alt: 5.0, loot: [['scrap', 1, 2]] },
  eagle: { name: 'Águia de aço', robot: true, hostile: false, retaliate: true, ai: 'flyer', hp: 70, dmg: 15, walk: 4.0, run: 10, detect: 34, range: 1.6, rig: 'bird', scale: 1.6, radius: 0.6, alt: 7.0, loot: [['scrap', 2, 3], ['circuit', 1, 1]] },
};
export const LAMP_R = 42, LAMP_A = 0.3, LAMP_PITCH = -0.22;
// sucata e circuitos dos robôs só saem cortando a carcaça com o maçarico (não caem mais no revistar)
for (const d of Object.values(DEFS)) if (d.robot && d.loot) { d.salvage = d.loot.filter((l) => l[0] === 'scrap' || l[0] === 'circuit'); d.loot = d.loot.filter((l) => l[0] !== 'scrap' && l[0] !== 'circuit'); if (d.lootChance) d.lootChance = d.lootChance.filter((l) => l[0] !== 'scrap'); }
const FLYERS = new Set(['duck', 'drone', 'fly', 'wasp', 'butterfly', 'raven', 'eagle']);

// androide armado low poly (robot_glb.js): placas claras pintadas na cor da variante e a arma (do jogo) presa na mão direita, apontando para baixo em repouso
const ROBOT_COLORS = { soldier: [0x5a6a3c, 0x3c4a5a, 0x6a6a6e], hunter: [0xb0742a, 0x8a3a2a, 0xc8b490] };
function buildRobotGlbMesh(sk, col, gid) { const D = ROBOT_GLB, b = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0)); const P = new Int16Array(b(D.pos).buffer), C = b(D.col), BN = b(D.bone), PT = b(D.paint); const I = sk.index, BI = D.bones.map((n) => I[n] ?? 0), pc = hex(col);
  const mb = new MeshBuilder({ skinned: true }); for (let t = 0; t < D.n; t++) { const o = t * 9, v = [0, 1, 2].map((q) => [P[o + q * 3] / 1000, P[o + q * 3 + 1] / 1000, P[o + q * 3 + 2] / 1000]); let c = [C[t * 3] / 255, C[t * 3 + 1] / 255, C[t * 3 + 2] / 255]; if (PT[t]) { const l = (c[0] + c[1] + c[2]) / 3; c = [pc[0] * l * 1.25, pc[1] * l * 1.25, pc[2] * l * 1.25].map((x) => Math.min(1, x)); }
    mb.setBone(BI[BN[t]]); mb.setColor(c, PT[t] ? 0.55 : 0.5); mb.flatTri(v[0], v[1], v[2], c); }
  { const G = gunMesh(gid), hp = [0.19 * -1, 0.92, 0]; const K = 0.95; mb.setBone(I.handR); // +z da arma → para baixo; topo da arma → para frente
    const tf = (i) => [hp[0] + G.pos[i * 3] * K, hp[1] - 0.06 - G.pos[i * 3 + 2] * K, hp[2] + 0.04 + G.pos[i * 3 + 1] * K];
    for (let q = 0; q < G.idx.length; q += 3) { const a = G.idx[q], bb = G.idx[q + 1], cc = G.idx[q + 2]; const c = [G.col[a * 4], G.col[a * 4 + 1], G.col[a * 4 + 2]]; mb.setColor(c, 0.5); mb.flatTri(tf(a), tf(bb), tf(cc), c); } }
  return mb.build(); }
// brutamontes (brute_glb.js): preto com vermelho; as luzes vermelhas brilham (flex baixo)
function buildBruteMesh(sk) { const D = BRUTE_GLB, b = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0)); const P = new Int16Array(b(D.pos).buffer), C = b(D.col), BN = b(D.bone), GL = b(D.glow); const I = sk.index, BI = D.bones.map((n) => I[n] ?? 0);
  const mb = new MeshBuilder({ skinned: true }); for (let t = 0; t < D.n; t++) { const o = t * 9, v = [0, 1, 2].map((q) => [P[o + q * 3] / 1000, P[o + q * 3 + 1] / 1000, P[o + q * 3 + 2] / 1000]); const c = [C[t * 3] / 255, C[t * 3 + 1] / 255, C[t * 3 + 2] / 255]; mb.setBone(BI[BN[t]]); mb.setColor(c, GL[t] ? 0.02 : 0.45); mb.flatTri(v[0], v[1], v[2], c); }
  return mb.build(); }
// mecha low poly (mecha_glb.js): cada triângulo preso a um osso do esqueleto humano (mesma animação do mecha antigo)
function buildMechaGlbMesh(sk) { const D = MECHA_GLB, b = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0)); const P = new Int16Array(b(D.pos).buffer), C = b(D.col), BN = b(D.bone); const I = sk.index, BI = D.bones.map((n) => I[n] ?? 0);
  const mb = new MeshBuilder({ skinned: true }); for (let t = 0; t < D.n; t++) { const o = t * 9, v = [0, 1, 2].map((q) => [P[o + q * 3] / 1000, P[o + q * 3 + 1] / 1000, P[o + q * 3 + 2] / 1000]); const c = [C[t * 3] / 255, C[t * 3 + 1] / 255, C[t * 3 + 2] / 255]; mb.setBone(BI[BN[t]]); mb.setColor(c, 0.5); mb.flatTri(v[0], v[1], v[2], c); }
  return mb.build(); }
// pato (do ganso low poly) no esqueleto de pássaro: corpo branco com as asas pretas (abertas no voo)
function buildDuckMesh(sk) { const D = ANIMALS_GLB.duck, b = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0)); const P = new Int16Array(b(D.pos).buffer), C = b(D.col), R = b(D.reg); const I = sk.index, BN = [I.body, I.neck, I.head, I.legL, I.legR, I.tail];
  const mb = new MeshBuilder({ skinned: true }); for (let t = 0; t < D.n; t++) { const o = t * 9, v = [0, 1, 2].map((q) => [P[o + q * 3] / 1000, P[o + q * 3 + 1] / 1000, P[o + q * 3 + 2] / 1000]); const c = [C[t * 3] / 255, C[t * 3 + 1] / 255, C[t * 3 + 2] / 255]; mb.setBone(BN[R[t]] ?? I.body); mb.setColor(c, 0.85); mb.flatTri(v[0], v[1], v[2], c); }
  const blk = hex(0x121315), gry = hex(0x3a3d42); const quad = (a, bb, cc, d, col) => { mb.setColor(col, 0.9); mb.flatTri(a, bb, cc, col); mb.flatTri(a, cc, d, col); mb.flatTri(a, cc, bb, col); mb.flatTri(a, d, cc, col); };
  for (const sd of [1, -1]) { const y = 0.5, X = (x) => x * sd; mb.setBone(sd > 0 ? I.wL1 : I.wR1); quad([X(0.06), y, 0.07], [X(0.3), y, 0.06], [X(0.3), y, -0.14], [X(0.06), y, -0.12], blk); quad([X(0.12), y + 0.004, -0.06], [X(0.3), y + 0.004, -0.06], [X(0.3), y + 0.004, -0.12], [X(0.12), y + 0.004, -0.11], gry);
    mb.setBone(sd > 0 ? I.wL2 : I.wR2); quad([X(0.3), y, 0.06], [X(0.6), y, -0.03], [X(0.57), y, -0.17], [X(0.3), y, -0.14], blk); }
  return mb.build(); }
export function buildCreatureAssets(renderer) {
  const qs = makeQuadSkeleton(); const qc = buildQuadClips(qs);
  const hs = makeHumanSkeleton(); const hc = buildHumanClips(hs, 'player');
  const bs = makeBirdSkeleton(); const bc = buildBirdClips(bs);
  const rigs = {}, meshes = {};
  { const ds = makeDeerSkeleton(), bs = makeBoarSkeleton(); rigs.deer = { skel: ds, clips: buildQuadClips(ds) }; rigs.boar = { skel: bs, clips: buildQuadClips(bs) }; }
  meshes.deer = renderer.createMesh(buildDeerMesh(rigs.deer.skel)); meshes.boar = renderer.createMesh(buildBoarMesh(rigs.boar.skel));
  { const cs = makeCowSkeleton(); rigs.cow = { skel: cs, clips: buildQuadClips(cs) }; { const ss = makeSheepSkeleton(); rigs.sheep = { skel: ss, clips: buildQuadClips(ss) }; meshes.sheepV = SHEEP_COATS.map((ct) => renderer.createMesh(buildSheepMesh(ss, ct))); meshes.sheep = meshes.sheepV[0]; } meshes.cowV = COW_COATS.map((ct) => renderer.createMesh(buildCowMesh(cs, ct))); meshes.cow = meshes.cowV[0];
    const ks = makeChickenSkeleton(); rigs.chicken = { skel: ks, clips: buildChickenClips(ks) }; meshes.chickenV = [renderer.createMesh(buildChickenMesh(ks, false)), renderer.createMesh(buildChickenMesh(ks, false)), renderer.createMesh(buildChickenMesh(ks, true))]; meshes.chicken = meshes.chickenV[0]; }
  for (const [k, R] of Object.entries(ROBOT_STYLES)) {
    if (R.rig === 'human') { rigs[k] = { skel: hs, clips: hc }; meshes[k] = renderer.createMesh(withPal(R.pal, () => buildRobotHumanMesh(hs, palSt(R)))); }
    else if (R.rig === 'quad') { rigs[k] = { skel: qs, clips: qc }; meshes[k] = renderer.createMesh(k === 'tiger' ? facetize(buildTigerMesh(qs), 41, 0.05) : withPal(R.pal, () => buildRobotQuadMesh(qs, R.st))); }
    else if (R.rig === 'bird') { rigs[k] = { skel: bs, clips: bc }; meshes[k] = renderer.createMesh(withPal(R.pal, () => buildBirdMesh(bs, R.st))); }
    else { const sk = makeBugSkeleton(R.p); rigs[k] = { skel: sk, clips: buildBugClips(sk, R.p, !!R.flyer) }; meshes[k] = renderer.createMesh(withPal(R.pal, () => buildBugMesh(sk, R.p, R.st))); }
  }
  rigs.duck = { skel: bs, clips: bc }; meshes.duck = renderer.createMesh(buildDuckMesh(bs));
  for (const [k, gid] of [['soldier', 'rifle540'], ['hunter', 'rifle577']]) { meshes[k + 'V'] = ROBOT_COLORS[k].map((cl) => renderer.createMesh(buildRobotGlbMesh(hs, cl, gid))); meshes[k] = meshes[k + 'V'][0]; } // androides armados: modelo novo em 3 cores
  rigs.mecha = { skel: hs, clips: hc }; meshes.mecha = renderer.createMesh(buildMechaGlbMesh(hs));
  meshes.heavy = renderer.createMesh(buildBruteMesh(hs)); // brutamontes: robô preto e vermelho de ombros e braços grandes
  { const cs = makeChibiSkeleton(), cc = buildHumanClips(cs, 'player'); for (const k of ['bandit', 'milsoldier', 'porter', 'survivor', 'civarmed', 'arthur', 'helena', 'merchant']) { rigs[k] = { skel: cs, clips: cc }; meshes[k + 'V'] = NPC_LOOKS[k].map((L) => renderer.createMesh(buildChibiMesh(cs, { name: '', allowFem: true, ...L }))); /* NPCs mulheres continuam (só o jogador ficou só homem) */ meshes[k] = meshes[k + 'V'][0]; } meshes.npcRat = renderer.createMesh(buildChibiMesh(cs, { name: '', suit: 'ratsuit' })); meshes.milsoldierNVG = NPC_LOOKS.milsoldier.map((L) => renderer.createMesh(buildChibiMesh(cs, { name: '', ...L, hatKind: 'nvg' }))); /* soldados do bunker: óculos de visão noturna */ meshes.milsoldierPilot = renderer.createMesh(buildChibiMesh(cs, { name: '', ...NPC_LOOKS.milsoldier[0], hatKind: 'pilot', vestCol: undefined })); /* piloto do helicóptero */ }
  return { rigs, meshes };
}

let UID = 1;
export class Creature {
  constructor(kind, x, y, z, assets) {
    this.uid = UID++; this.kind = kind; this.def = DEFS[kind]; this.hp = this.def.hp; this.pos = [x, y, z]; this.home = [x, z]; this.yaw = Math.random() * 6.28;
    const rig = assets.rigs[kind]; this.clips = rig.clips; this.skel = rig.skel; this.flyer = FLYERS.has(kind);
    this.anim = new Animator(rig.skel); this.anim.play(this.clips.idle, 0); this.anim.states[0].time = Math.random() * 2;
    this.mesh = assets.meshes[kind]; const mv = assets.meshes[kind + 'V']; if (mv) { this.variant = Math.floor(Math.random() * mv.length); this.mesh = mv[this.variant]; } this.model = mat4.create(); this.state = 'wander'; this.timer = Math.random() * 3; this.goal = null; this.speed = 0;
    this.dead = false; this.deadTime = 0; this.looted = false; this.attackCd = 0; this.shootCd = 1 + Math.random() * 2; this.chargeCd = 2; this.diveCd = 2 + Math.random() * 2;
    this.alertT = 0; this.alerted = 0; this.angry = 0; this.vy = 0; this.alarmCd = 0; this.strafe = Math.random() < 0.5 ? 1 : -1;
    const s = this.def.scale; this.collider = { type: 'cyl', x, z, r: this.def.radius, y0: y, y1: y + 1.5 * s, dyn: true, creature: this };
    this.soundT = 3 + Math.random() * 8; this.missileCd = 0; this.gunCd = 0; this.heat = 0; this.spinSpeed = 0; this.spinAng = 0; this.overheated = false; this.hive = null;
    if (kind === 'rhino') { this.anim.extra.set(rig.skel.index.neck, quat.fromEuler(0.75, 0, 0)); this.anim.extra.set(rig.skel.index.head, quat.fromEuler(0.25, 0, 0)); }
    if (kind === 'tiger') this.anim.extra.set(rig.skel.index.neck, quat.fromEuler(0.35, 0, 0));
    if (kind === 'heavy') { const I = rig.skel.index, X = this.anim.extra; // brutamontes: tronco curvado, braços longos e pesados, joelhos dobrados
      X.set(I.thighL, quat.fromEuler(-0.22, 0, 0.08)); X.set(I.thighR, quat.fromEuler(-0.22, 0, -0.08)); X.set(I.shinL, quat.fromEuler(0.3, 0, 0)); X.set(I.shinR, quat.fromEuler(0.3, 0, 0)); CreatureManager.prototype._brutePose.call(null, this, 'base'); }
  }
}

export class CreatureManager {
  constructor(game, assets) { this.game = game; this.assets = assets; this.list = []; this.spawnT = 0; this.r = rng(4242); this.alarmToastT = 0; }
  spawnNear(kind, cx, cz, rmin, rmax) { if (kind === 'rhino' || kind === 'spidertank') return null; /* rinoceronte e aranha gigante saíram do jogo */
    const g = this.game, w = g.world;
    for (let k = 0; k < 20; k++) {
      const a = this.r() * 6.283, d = rmin + this.r() * (rmax - rmin); const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; const h = w.height(x, z);
      if (h < 1.5 || Math.abs(x) > 7420 || Math.abs(z) > 7420 || (w.bunkerCell && w.bunkerCell(x, z))) continue;
      if (['deer', 'boar', 'cow', 'sheep', 'chicken'].includes(kind) && w.biome(x, z) === 'desert') continue;
      if (!DEFS[kind].robot && !this.force && w.toxicAt(x, z) > 0) continue; // zona tóxica: só robôs e sentinelas (nada de animais ou NPCs)
      if (!FLYERS.has(kind)) { if (w.normal(x, z)[1] < 0.75) continue; if (g.physics.query(x, z, 1.5).some((c) => g.physics.insideXZ(c, x, z, DEFS[kind].radius + 0.5))) continue; }
      if (g.nearBase(x, z, 25) && DEFS[kind].hostile) continue;
      if (g.safes && g.safes.at && g.safes.at([x, 0, z]) && !this.force) continue; // nada nasce dentro das Áreas Safe
      if (DEFS[kind].hostile && !this.force && this._nearAnyPlayer(x, z, 45)) continue; // inimigo nunca surge do nada colado em ninguém (dono ou amigos)
      const c = new Creature(kind, x, h, z, this.assets); if (c.flyer) c.pos[1] = h + (c.def.alt || 4);
      this.list.push(c); g.physics.dynamic.push(c.collider); return c;
    }
    return null;
  }
  _nearAnyPlayer(x, z, r) { const g = this.game, P = g.player; if (!P.dead && Math.hypot(P.pos[0] - x, P.pos[2] - z) < r) return true; if (g.net && g.net.peers) for (const pr of g.net.peers.values()) { const q = pr.av ? pr.av.pos : pr.st && pr.st.p; if (q && Math.hypot(q[0] - x, q[2] - z) < r) return true; } return false; }
  // criatura controlada pela rede (avatar de outro jogador ou cópia de criatura do dono)
  // criatura num ponto exato (tripulação do helicóptero)
  spawnAt(kind, x, y, z) { if (!this.assets.rigs[kind] || !DEFS[kind]) return null; const c = new Creature(kind, x, y, z, this.assets); this.list.push(c); this.game.physics.dynamic.push(c.collider); return c; }
  addNet(kind, x, y, z) { if (!this.assets.rigs[kind] || !DEFS[kind]) return null; const c = new Creature(kind, x, y, z, this.assets); c.net = true; this.list.push(c); this.game.physics.dynamic.push(c.collider); return c; }
  remove(c) { const i = this.list.indexOf(c); if (i >= 0) this.list.splice(i, 1); const j = this.game.physics.dynamic.indexOf(c.collider); if (j >= 0) this.game.physics.dynamic.splice(j, 1); }
  populate(dt) {
    const g = this.game, p = g.simCenter ? g.simCenter() : g.player.pos; this.spawnT -= dt; if (this.spawnT > 0) return; this.spawnT = 2.5;
    const night = g.env.isNight; const counts = {}; let hostile = 0;
    for (const c of [...this.list]) { if (c.net) continue; const d = g.net && g.net.host && g.net.peers.size ? g.net.minDist(c.pos) : Math.hypot(c.pos[0] - p[0], c.pos[2] - p[2]);
      if (c.mount) continue;
      if (d > (c.eventGuard || c.scav ? 2500 : c.npc ? 360 : c.garrison !== undefined ? 280 : 200) || (c.dead && c.deadTime > (c.npc ? 900 : 150))) { if (c.oreArea && !c.dead && this.oreSt) { const s0 = this.oreSt.get(c.oreArea); if (s0) s0.spawned = 0; } this.remove(c); continue; }
      if (!c.dead && !c.def.robot && !c.avatar && !c.adminSpawn && !c.convoy && !c.surv && !(c.npc && g.npcs && NPCSUIT(c)) && d > 35 && g.world.toxicAt(c.pos[0], c.pos[2]) > 0) { this.remove(c); continue; } // bicho/NPC que entrou na névoa some (longe da vista)
      if (!c.dead && d < 160 && !c.hive && !c.npc) { counts[c.kind] = (counts[c.kind] || 0) + 1; if (c.def.hostile && c.kind !== 'butterfly') hostile++; } }
    const city = g.world.cityAt(p[0], p[2], 60), ruinsNear = !!city; const caveNear = g.world.caves.find((c) => Math.hypot(c.x - p[0], c.z - p[2]) < 70);
    const mul = g.settings.enemyMul * ((g.wcfg && g.wcfg.robots) || 1); const target = Math.round((night ? 8 : 5) * mul + (ruinsNear ? 2 : 0) + (g.world.toxicAt(p[0], p[2]) > 0 ? 3 : 0));
    // fauna
    // poucos animais (força a pescar… ou a comer carne humana): limites baixos e reposição lenta (a cada 1,5–3 min)
    this.faunaT = (this.faunaT ?? 0) - 2.5; const faunaOK = this.faunaT <= 0; if (faunaOK) this.faunaT = 90 + this.r() * 90;
    if (faunaOK && (counts.deer || 0) < (night ? 0 : 2) && this.r() < 0.6) this.spawnNear('deer', p[0], p[2], 60, 140);
    if (faunaOK && (counts.sheep || 0) < (night ? 0 : 2) && this.r() < 0.5) { const sh = this.spawnNear('sheep', p[0], p[2], 60, 140); if (sh) for (let k = 0; k < 1 + Math.floor(this.r() * 2); k++) { const s2 = this.spawnNear('sheep', sh.pos[0], sh.pos[2], 2, 7); if (s2) s2.home = sh.home.slice(); } } // ovelhas em grupinho (o javali saiu do jogo)
    if (faunaOK && (counts.cow || 0) < (night ? 0 : 1) && this.r() < 0.5) this.spawnNear('cow', p[0], p[2], 60, 140);
    if (faunaOK && (counts.chicken || 0) < 2 && this.r() < 0.5) { const ch = this.spawnNear('chicken', p[0], p[2], 45, 120); if (ch) for (let k = 0; k < 2; k++) { const c2 = this.spawnNear('chicken', ch.pos[0], ch.pos[2], 1.5, 5); if (c2) c2.home = ch.home.slice(); } }
    // borboletas solares: raras, grupos de ~3 em qualquer região (menos água), depois demoram a reaparecer
    this.bflyT = (this.bflyT ?? 90 + this.r() * 120) - 2.5;
    if (this.bflyT <= 0 && !night && !(counts.butterfly > 0)) { this.bflyT = 300 + this.r() * 300;
      const lead = this.spawnNear('butterfly', p[0], p[2], 60, 130); if (lead) { lead.bfly = true; for (let k = 0; k < 2; k++) { const b = this.spawnNear('butterfly', lead.pos[0], lead.pos[2], 2, 8); if (b) b.home = lead.home.slice(); } } }
    // mechas: um por base militar, guardando o pátio (reaparece 3 dias depois de destruído)
    for (const st of g.world.sites) { if (st.kind !== 'military' || Math.hypot(st.x - p[0], st.z - p[2]) > st.r + 200 || (st.mechaRespawn || 0) > g.env.day) continue;
      const want = st.toxic ? 3 : 1; let have = this.list.filter((c) => c.kind === 'mecha' && c.siteId === st.id && !c.dead).length;
      for (; have < want; have++) { const c = this.spawnNear('mecha', st.x, st.z, 4, Math.max(8, st.r * (st.toxic ? 0.7 : 0.45))); if (c) { c.siteId = st.id; c.home = [c.pos[0], c.pos[2]]; c.origin = c.home.slice(); } else break; }
      // base militar da zona tóxica: guarnição de robôs
      if (st.toxic && Math.hypot(st.x - p[0], st.z - p[2]) < 170) { const pool = ['soldier', 'soldier', 'soldier', 'heavy', 'heavy', 'heavy', 'hunter', 'spidertank', 'drone']; if (st.garDay !== undefined && g.env.day >= st.garDay + 2) { st.garDead = 0; st.garDay = undefined; } let n = this.list.filter((c) => c.garrison === st.id && !c.dead).length;
        for (; n < 14 - (st.garDead || 0); n++) { const c = this.spawnNear(pool[Math.floor(this.r() * pool.length)], st.x, st.z, 6, st.r * 0.85); if (!c) break; c.garrison = st.id; c.home = [c.pos[0], c.pos[2]]; c.origin = c.home.slice(); } } }
    this._oreGuards(g, p);
    if (hostile >= target) return;
    const caps = { hauler: 1, drone: 2, soldier: 6, hunter: 4, heavy: 3, spidertank: 1, scorpion: 3, rhino: 1, tiger: 2, eagle: 2, beetle: 2, tick: 2, butterfly: 2 };
    let pool, area = 'player';
    const site = g.world.sites.find((q) => q.kind !== 'city' && Math.hypot(q.x - p[0], q.z - p[2]) < q.r + 90);
    const tox = g.world.toxicAt(p[0], p[2]) > 0;
    if (tox) { pool = ['soldier', 'soldier', 'heavy', 'heavy', 'spidertank', 'tick', 'tick', 'drone', 'spider', 'spider']; area = 'toxic'; } // Cidade Morta: androides armados e máquinas mutantes
    else if (site && site.kind === 'military') return; // base militar: só os soldados humanos (NPCs) e o mecha sentinela
    else if (site && site.kind === 'industry' && this.r() < 0.8) { pool = ['hauler', 'ant', 'ant', 'drone', 'spidertank', 'soldier', 'beetle']; area = 'site'; }
    else if (site && site.kind === 'village' && this.r() < 0.6) { pool = ['hunter', 'soldier', 'spider', 'drone', 'tiger']; area = 'site'; }
    else if (ruinsNear && (g.world.inRuins(p[0], p[2]) || this.r() < 0.7)) { pool = ['soldier', 'soldier', 'soldier', 'hunter', 'hunter', 'heavy']; area = 'ruins'; } // cidades: só humanoides armados
    else if (caveNear && this.r() < 0.85) { pool = ['spider', 'spider', 'spidertank', 'ant', 'ant', 'spider', 'tick', 'hunter', 'tiger']; area = 'cave'; } // caverna: bem mais perigosa
    else if (night && this.r() < 0.65) pool = ['hunter', 'tiger', 'rhino', 'eagle', 'spider', 'soldier', 'fly', 'spidertank', 'scorpion'];
    else pool = ['spider', 'ant', 'beetle', 'tiger', 'rhino', 'fly', 'raven', 'spider', 'ant', 'scorpion', 'spidertank', 'drone', 'hauler'];
    let kind = null; for (let t = 0; t < 6; t++) { const k = pool[Math.floor(this.r() * pool.length)]; if ((counts[k] || 0) < (caps[k] || 4)) { kind = k; break; } }
    if (!kind) return;
    if (area === 'toxic') this.spawnNear(kind, p[0], p[2], 45, 110);
    else if (area === 'ruins') this.spawnNear(kind, city.x, city.z, 10, city.r * 0.7);
    else if (area === 'site') this.spawnNear(kind, site.x, site.z, 4, site.r + 20);
    else if (area === 'cave') { this.spawnNear(kind, caveNear.x, caveNear.z, 2, 14); if (this.r() < 0.5) this.spawnNear(pool[Math.floor(this.r() * pool.length)], caveNear.x, caveNear.z, 2, 14); }
    else { const a = this.spawnNear(kind, p[0], p[2], 55, 120); if (a && (kind === 'spider' || kind === 'ant' || kind === 'fly') && this.r() < 0.5) this.spawnNear(kind, a.pos[0], a.pos[2], 2, 6); }
  }
  // áreas de minério (3+ rochas com minério perto): guardadas por bichos metálicos (aranhas, escorpiões, formigas, besouros…;
  // nada de rinoceronte nem tigre). Quem limpa a área tem 15 min de sossego até chegarem outros.
  _oreGuards(g, p) { const cells = new Map(), now = g.env.elapsed || 0; const st = this.oreSt || (this.oreSt = new Map());
    for (const o of g.world.rocks) { if (!o.ore || o.mined || Math.abs(o.x - p[0]) > 170 || Math.abs(o.z - p[2]) > 170) continue; const k = `or${Math.floor(o.x / 60)},${Math.floor(o.z / 60)}`; let c = cells.get(k); if (!c) cells.set(k, (c = { n: 0, x: 0, z: 0 })); c.n++; c.x += o.x; c.z += o.z; }
    const POOL = ['spider', 'spider', 'tick', 'spider', 'ant', 'ant', 'beetle', 'tick', 'spidertank'];
    for (const [k, c] of cells) { if (c.n < 3) continue; const cx = c.x / c.n, cz = c.z / c.n; if (Math.hypot(cx - p[0], cz - p[2]) > 150) continue;
      const want = c.n >= 7 ? 4 : c.n >= 5 ? 3 : 2; const alive = this.list.filter((q) => q.oreArea === k && !q.dead).length; let s = st.get(k); if (!s) st.set(k, (s = { spawned: 0, clearedAt: 0 }));
      if (s.spawned && alive === 0) { if (!s.clearedAt) s.clearedAt = now; if (now - s.clearedAt < 900) continue; s.spawned = 0; s.clearedAt = 0; }
      if (s.spawned) continue; let n = alive;
      for (let t = 0; t < want * 3 && n < want; t++) { const kind = POOL[Math.floor(this.r() * POOL.length)]; if (kind === 'spidertank' && this.list.some((q) => q.oreArea === k && q.kind === 'spidertank' && !q.dead)) continue; const q = this.spawnNear(kind, cx, cz, 3, 22); if (!q) continue; q.oreArea = k; q.home = [q.pos[0], q.pos[2]]; q.origin = q.home.slice(); n++; }
      if (n > 0) s.spawned = 1; } }
  update(dtG) { let dt = dtG;
    const g = this.game; const N = g.net && g.net.active ? g.net : null; if (!g.netClient) { this.populate(dt); this._reedTick(dt); } this.updateHives(dt); this.alarmToastT -= dt;
    const P0 = g.player, multi = N && N.host && N.peers.size;
    for (const c of this.list) { dt = c.kcSlow ? dtG * c.kcSlow : dtG; /* câmera lenta da bala no multiplayer: só o alvo fica lento */
      if (c.playerBody) continue; // corpo de jogador: quem cuida é o sistema de corpos
      if (c.net) { if (N) N.stepProxy(c, dt); continue; } if (g.netClient) continue;
      if (c.def.robot && !c.dead && (c.hp < (c.def.hp || 50) * 0.3 || c.grounded) && Math.random() < dt * 5 && Math.abs(c.pos[0] - P0.pos[0]) < 60 && Math.abs(c.pos[2] - P0.pos[2]) < 60) { g.fx.burst([c.pos[0] + (Math.random() - 0.5) * 0.6 * c.def.scale, c.pos[1] + (0.4 + Math.random() * 0.8) * c.def.scale, c.pos[2] + (Math.random() - 0.5) * 0.6 * c.def.scale], 5, [3, 2.4, 1.2], 3, 0.25, 0.02, 6); if (Math.random() < 0.3) g.audio.play('spark', { at: c.pos, vol: 0.4, max: 25 }); } // robô quase morrendo: soltando faísca
      if (c.scrapAI && !c.dead && g.events) { g.events.scrapStep(c, dt); c.anim.update(dt); this._matrices(c); if (g.npcs.robotRig) g.npcs.robotRig(c, dt); continue; } // robô sucateiro: só desmonta o satélite
      if (c.mount) { g.helis.crewStep(c, dt); c.anim.update(dt); this._matrices(c); g.helis.crewModel(c); if (c.npc) g.npcs.rigStep(c, dt); continue; } // tripulação do helicóptero
      const d = multi ? N.minDist(c.pos) : Math.hypot(c.pos[0] - g.player.pos[0], c.pos[2] - g.player.pos[2]);
      if (d > (c.convoy ? 260 : 130) && !c.dead) { this._matrices(c); continue; }
      if (c.nestSit && !c.dead && c.state !== 'flee' && c.state !== 'hurt') { const n = c.nestSit; c.pos[0] = n.x; c.pos[2] = n.z; c.pos[1] = n.y + 0.06; c.yaw = n.rot; c.anim.update(dt * 0.4); this._matrices(c); continue; } /* galinha chocando no ninho */ // LOD de IA: congela longe (o comboio continua andando)
      if (multi && !c.dead) { const T = N.nearestTarget(c); g.player = T; try { this._think(c, dt, Math.hypot(c.pos[0] - T.pos[0], c.pos[2] - T.pos[2])); c.anim.update(dt); } finally { g.player = P0; } this._matrices(c); if (c.kind === 'hunter' || c.kind === 'soldier') g.npcs.robotRig(c, dt); continue; } // eventos da animação (golpe) também acertam o alvo certo
      else { const nt = this._npcTarget(c, d, dt); if (nt) { const px = this._npcProxy(nt); g.player = px; try { this._think(c, dt, Math.hypot(c.pos[0] - px.pos[0], c.pos[2] - px.pos[2])); c.anim.update(dt); } finally { g.player = P0; } } else { this._think(c, dt, d); c.anim.update(dt); } } this._matrices(c); if (c.npc) g.npcs.rigStep(c, dt); else if (c.kind === 'hunter' || c.kind === 'soldier') g.npcs.robotRig(c, dt);
    } dt = dtG;
  }
  // robôs (animais metálicos, androides e sentinelas) também atacam NPCs que estão mais perto que o jogador;
  // a sentinela não ataca os soldados da base militar onde ela fica
  _npcTarget(c, dP, dt) { if (!c.def.robot || !c.def.hostile || c.npc || c.def.noAttack || c.dead) return null; c._ntT = (c._ntT || 0) - dt; if (c._ntT > 0) return c._nt && !c._nt.dead && this.list.includes(c._nt) ? c._nt : null; c._ntT = 1;
    let best = null, bd = Math.min(32, dP - 3); for (const n of this.list) { if (!n.npc || n.dead || n.playerBody || n.mount) continue; if (c.kind === 'mecha' && n.kind === 'milsoldier') continue; const dd = Math.hypot(n.pos[0] - c.pos[0], n.pos[2] - c.pos[2]); if (dd < bd) { bd = dd; best = n; } }
    c._nt = best; return best; }
  _npcProxy(n) { const px = n._prox || (n._prox = { npcProxy: true, npc: n, vel: [0, 0, 0], crouch: false, sleeping: false, sprinting: false, inCave: null, seat: null, fainted: 0, onGround: true, speed: 0, stats: { hp: 100 }, push() {} }); px.pos = n.pos; px.yaw = n.yaw; px.dead = n.dead; px.stats.hp = n.hp; return px; }
  // tiros fazem barulho: androides hostis no raio vão investigar/atacar; fauna foge
  // barulho de objeto jogado: robôs, mechas (e NPCs, via npcs.hear) que não estão caçando ninguém vão até lá ver o que foi
  investigate(pos, radius) { for (const c of this.list) { if (c.dead || c.net || !(c.def.robot || c.npc) || c.def.flee || c.hive || c.def.ai === 'sentinel' || c.mount) continue; if (Math.hypot(c.pos[0] - pos[0], c.pos[2] - pos[2]) > radius) continue;
      if (c.npc) continue; if (!['wander', 'guard', 'return', 'search', 'patrol'].includes(c.state)) continue; c.state = 'search'; c.lastSeen = [pos[0], pos[2]]; c.goal = [pos[0], pos[2]]; c.timer = 14 + Math.random() * 6; c.alerted = Math.max(c.alerted || 0, 6); } }
  hearShot(pos, radius) { { const P = this.game.player; if (P && P.invis && Math.hypot(pos[0] - P.pos[0], pos[2] - P.pos[2]) < 1.5) return; } /* invisível: o tiro não entrega onde você está */
    for (const c of this.list) { if (c.dead) continue; const d = Math.hypot(c.pos[0] - pos[0], c.pos[2] - pos[2]); if (d > radius) continue;
      if (c.def.flee) { c.state = 'flee'; c.timer = 8; continue; }
      if (c.def.robot && (c.def.hostile || c.angry > 0) && !c.hive) { c.alerted = Math.max(c.alerted || 0, 10); c.heard = pos.slice(); if (c.state === 'wander' || c.state === 'guard') c.state = c.def.ai === 'sentinel' ? 'alarm' : 'chase'; }
    }
  }
  alarm(src) {
    const g = this.game; let n = 0;
    for (const c of this.list) if (c !== src && !c.dead && c.def.robot && Math.hypot(c.pos[0] - src.pos[0], c.pos[2] - src.pos[2]) < 70) { c.alerted = 12; if (c.state === 'wander') c.state = c.def.ai === 'sentinel' ? 'alarm' : 'chase'; n++; }
    g.audio.play('alarm', { vol: 0.8, at: src.pos });
    if (this.alarmToastT <= 0 && !g.player.remote && !g.player.npcProxy) { this.alarmToastT = 20; g.ui.toast(`⚠ ${src.def.name} detectou você e alertou ${n} androide${n === 1 ? '' : 's'}!`, 'warn'); }
  }
  // pato espantado: sai do junco batendo as asas, sobe e foge para longe de quem chegou; cada um com o seu grasnado; some depois de ~25 s
  // patos só no junco seco da beira d'água: cada mancha guarda 0–3 patos escondidos (volta a encher em 4–6 min). Eles só levantam voo
  // com tiro/explosão por perto (ou atirando na direção da mancha) ou com alguém passando dentro d'água perto deles
  _ducksOf(pt) { const now = this.game.env.elapsed; if (pt.ducks === undefined || (pt.ducks === 0 && now > (pt.refill || 0))) pt.ducks = Math.random() < 0.3 ? 0 : 1 + Math.floor(Math.random() * 3); return pt.ducks; }
  _flush(pt, from) { const g = this.game, w = g.world; const n = this._ducksOf(pt); if (!n) return; pt.ducks = 0; pt.refill = g.env.elapsed + 240 + Math.random() * 120;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, d = Math.random() * pt.r * 0.8, x = pt.x + Math.cos(a) * d, z = pt.z + Math.sin(a) * d; const c = this.spawnAt('duck', x, Math.max(0.1, w.height(x, z)) + 0.4, z); if (c) { c.from = [from[0], from[2]]; c.t = -i * 0.25; } } }
  reedScare(pos, kind, dir) { const w = this.game.world; if (!w.reedPatches || this.game.netClient) return; const R = kind === 'boom' ? 70 : 45;
    for (const pt of w.reedPatches) { const vx = pt.x - pos[0], vz = pt.z - pos[2], d = Math.hypot(vx, vz); let hit = d < R; if (!hit && dir) { const t = vx * dir[0] + vz * dir[2]; hit = t > 0 && t < 160 && Math.hypot(vx - dir[0] * t, vz - dir[2] * t) < pt.r + 4; } if (hit) this._flush(pt, pos); } }
  _reedTick(dt) { const g = this.game, w = g.world; if (!w.reedPatches) return; this._rT = (this._rT || 0) - dt; if (this._rT > 0) return; this._rT = 0.3;
    const who = [g.player.dead ? null : g.player.pos]; if (g.net && g.net.peers) for (const pr of g.net.peers.values()) who.push(pr.av ? pr.av.pos : pr.st && pr.st.p);
    for (const p of who) { if (!p || w.height(p[0], p[2]) > -0.05) continue; for (const pt of w.reedPatches) if (Math.hypot(pt.x - p[0], pt.z - p[2]) < pt.r + 8) this._flush(pt, p); } } // andando na água perto do junco
  _duck(c, dt, gh) { const g = this.game; c.t = (c.t || 0) + dt;
    if (!c.vel) { const fx = c.from || [c.pos[0] - 1, c.pos[2]]; let dx = c.pos[0] - fx[0], dz = c.pos[2] - fx[1]; const l = Math.hypot(dx, dz) || 1; const a = Math.atan2(dx / l, dz / l) + (Math.random() - 0.5) * 1.2, sp = 8 + Math.random() * 4; c.vel = [Math.sin(a) * sp, 0, Math.cos(a) * sp];
      c.qs = 'pato' + (1 + Math.floor(Math.random() * 3)); c.qr = 0.85 + Math.random() * 0.35; c.qT = Math.random() * 0.4; c.fT = 0; c.anim.play(c.clips.run, 0.05); g.audio.play(c.qs, { at: c.pos, max: 80, vol: 0.9, rate: c.qr }); }
    const climb = c.t < 4 ? 5.5 - c.t : 1.2; c.pos[1] = Math.max(gh + 0.3, c.pos[1] + climb * dt); c.pos[0] += c.vel[0] * dt * Math.min(1, 0.35 + c.t); c.pos[2] += c.vel[2] * dt * Math.min(1, 0.35 + c.t); c.yaw = Math.atan2(c.vel[0], c.vel[2]);
    c.fT -= dt; if (c.fT <= 0) { c.fT = c.t < 3 ? 0.55 : 0.95; g.audio.play('asa_pato', { at: c.pos, max: 60, vol: 0.8, rate: 0.9 + Math.random() * 0.2 }); } // batidas de asa repetindo
    c.qT -= dt; if (c.qT <= 0) { c.qT = 2.2 + Math.random() * 2.6; g.audio.play(c.qs, { at: c.pos, max: 90, vol: 0.85, rate: c.qr }); } // grasnado próprio de cada pato
    c.collider.x = c.pos[0]; c.collider.z = c.pos[2]; c.collider.y0 = c.pos[1]; c.collider.y1 = c.pos[1] + 0.6;
    if (c.t > 25) this.remove(c); }
  _think(c, dt, dist) {
    const g = this.game, P = g.player, def = c.def, C = c.clips, w = g.world;
    const gh = w.height(c.pos[0], c.pos[2]);
    if (c.dead) {
      c.deadTime += dt; c.collider.ghost = true;
      if (c.flyer && c.pos[1] > gh + 0.01) { c.vy -= 20 * dt; c.pos[1] = Math.max(gh, c.pos[1] + c.vy * dt); if (c.pos[1] <= gh) { g.fx.burst([c.pos[0], gh + 0.3, c.pos[2]], 14, [0.6, 0.6, 0.6], 3, 0.5, 0.05); } }
      if (def.human && c.deadTime < 0.1 && !c.deathClip) c.anim.play(C.die, 0.1);
      if (c.def.robot && c.deadTime < 3 && Math.random() < dt * 6) g.fx.burst([c.pos[0], c.pos[1] + 0.6 * def.scale, c.pos[2]], 3, [1, 0.8, 0.3], 3, 0.25, 0.03);
      return;
    }
    if (def.ai === 'duck') { this._duck(c, dt, gh); return; }
    if (def.ai === 'npc') { if (g.npcs) g.npcs.think(c, dt, dist); return; }
    if (def.ai === 'quest') { if (g.missions) g.missions.quest(c); return; }
    if (def.ai === 'shop') { if (g.merchants) g.merchants.idle(c); return; }
    c.attackCd = Math.max(0, c.attackCd - dt); c.leapCd = (c.leapCd || 0) - dt; c.coverCd = (c.coverCd || 0) - dt; c.shootCd -= dt; c.missileCd -= dt; c.mortarCd = (c.mortarCd || 0) - dt; c.gunCd -= dt; c.chargeCd -= dt; c.diveCd -= dt; c.timer -= dt; c.soundT -= dt; c.alarmCd -= dt;
    c.alerted = Math.max(0, c.alerted - dt); c.angry = Math.max(0, c.angry - dt);
    const pp = P.pos; const toP = Math.atan2(pp[0] - c.pos[0], pp[2] - c.pos[2]);
    const night = g.env.isNight;
    let detect = def.detect * (P.crouch ? 0.45 : 1) * (P.cover ? 0.6 : 1) * (P.inShrub ? (P.crouch || P.prone ? 0.3 : 0.55) : 1) /* dentro do arbusto denso: escondido */ * (night && def.robot ? 1.15 : night ? 0.7 : 1) * (P.sprinting ? 1.3 : 1);
    if (P.inCave && !w.caveAt(c.pos[0], c.pos[2])) detect *= 0.5;
    if (!c.origin) c.origin = [c.pos[0], c.pos[2]];
    // visão: cone à frente + linha de visão livre (paredes, árvores e rochas escondem); de muito perto sente o jogador
    if (P.invis && !(c.focusNpc && c.npcFoe && !c.npcFoe.dead) && !c.npc && ['chase', 'attack', 'search', 'leap', 'charge', 'firing', 'spinup', 'roar', 'cover', 'dive', 'climb'].includes(c.state)) { c.state = c.home ? 'return' : 'wander'; c.alerted = 0; c.lastSeen = null; c.timer = 2 + Math.random() * 3; } /* invisível: os bichos e robôs não sabem onde você está */
    let canSee = !P.dead && !P.sleeping && !P.invis && dist < detect; if (c.focusNpc && c.npcFoe && !c.npcFoe.dead) canSee = false; /* focado em outro alvo: só troca depois de matar ou perder de vista */
    if (canSee && (dist > 0.9 || (def.blindBack && P.crouch)) && !c.hive) { /* de perto também precisa enxergar (parede no meio esconde) */ const fov = def.fov || (def.robot ? 1.15 : 1.35); const engaged = (c.state === 'chase' || c.state === 'attack' || c.state === 'firing') && (c.seenT || 0) < 1.2;
      if (!engaged && Math.abs(angleDiff(c.yaw, toP)) > fov) canSee = false;
      else { c.losT2 = (c.losT2 || 0) - dt; if (c.losT2 <= 0) { c.losT2 = 0.2 + Math.random() * 0.1; c.losOK = this._los(c); } if (c.losOK === false) canSee = false; } }
    if (c.kind === 'mecha' && !c.dead) { /* sentinela: holofote amarelo varre o terreno; vê o jogador (em pé ou agachado) quando a luz pega 80% do corpo; fora da luz ou escondido atrás de algo, não vê */
      const eng = ['chase', 'attack', 'firing', 'spinup'].includes(c.state) && (c.seenT || 0) < 3;
      c.lampYaw = eng ? dampAngle(c.lampYaw ?? c.yaw, toP, 4, dt) : dampAngle(c.lampYaw ?? c.yaw, c.yaw + Math.sin(g.env.elapsed * 0.7 + c.uid) * 0.75, 3, dt);
      if (!eng) { canSee = !P.dead && !P.invis && !P.sleeping && this._lampSees(c); /* só vê quem a luz pega (agachado também); atrás de algo que bloqueia a luz, não vê */ if (canSee) c.lampAlert = 1; } }
    if (canSee && g.inSmoke && g.inSmoke(P.pos)) canSee = false; /* jogador dentro da fumaça: oculto para bichos, robôs e sentinelas */
    if (canSee) { c.lastSeen = [pp[0], pp[2]]; c.seenT = 0; } else c.seenT = (c.seenT || 0) + dt;
    const aware = canSee || (c.alerted > 0 && !P.dead && c.state !== 'wander' && c.state !== 'search' && c.state !== 'return' && (c.seenT || 0) < 0.6);
    const hostileNow = def.hostile || c.angry > 0;
    let moveSpeed = 0, faceYaw = null, targetAlt = c.flyer ? gh + (def.alt || 4) + Math.sin(g.env.elapsed * 1.3 + c.uid) * 0.4 : null;
    // audição: correr faz barulho, agachado é silencioso
    const hearR = def.robot ? (P.sprinting ? 24 : Math.hypot(P.vel[0], P.vel[2]) > 2.5 ? 11 : P.crouch || Math.hypot(P.vel[0], P.vel[2]) < 0.3 ? 0 : 5) * (def.hearMul || 1) : 0;
    if (hostileNow && !c.hive && !P.dead && !P.invis && dist < hearR && (c.state === 'wander' || c.state === 'search' || c.state === 'return') && !(def.ambush && c.state === 'ambush')) { c.alerted = Math.max(c.alerted, 5); c.lastSeen = [pp[0], pp[2]]; if (c.state !== 'search') { c.state = 'chase'; c.alertT = 0; } else c.timer = Math.max(c.timer, 5); }
    // emboscada (aranhas): ficam imóveis e escondidas até o jogador chegar muito perto
    if (def.ambush && c.state === 'wander' && !aware && Math.random() < dt * 0.15) { c.state = 'ambush'; c.timer = 25 + Math.random() * 20; }
    // abelhas detectam movimento perto da colmeia
    if (c.hive && c.state === 'guard' && !P.dead && Math.hypot(pp[0] - c.hive.x, pp[2] - c.hive.z) < 6.5 && P.onGround && (P.sprinting || (P.speed > 4 && !P.crouch)) && !c.hive.calm) { c.hive.angry = 20; }
    // transições
    if (def.flee && canSee && c.state !== 'flee') { c.state = 'flee'; c.timer = 6; const CALL = { deer: 'cervo', cow: 'vaca', sheep: 'ovelha' }[c.kind]; if (CALL) g.audio.play(CALL, { at: c.pos, max: 90, vol: 0.9 }); else g.audio.play('animal', { vol: 0.5 }); }
    else if (def.ai === 'sentinel' && canSee && c.state === 'wander') { c.state = 'alarm'; c.alarmCd = 0; }
    else if (c.hive && c.state !== 'guard' && !(c.hive.angry > 0) && !c.dead) { c.state = 'guard'; }
    else if ((def.missile || def.gatling) && !def.noRoar && aware && c.state === 'wander') { this._roar(c); }
    else if (hostileNow && def.ai !== 'sentinel' && !c.hive && canSee && (c.state === 'wander' || c.state === 'search' || c.state === 'return')) { c.state = 'chase'; c.alertT = 0; if (def.robot) g.audio.play('servo', { at: c.pos, max: 120, vol: clamp(1 - dist / 40, 0.15, 1) }); }
    if (c.soundT <= 0 && dist < 60) { const CALL = { deer: 'cervo', cow: 'vaca', sheep: 'ovelha' }[c.kind]; if (CALL && Math.random() < (c.kind === 'deer' ? 0.35 : 0.5)) g.audio.play(CALL, { at: c.pos, max: 90, vol: 0.6, rate: 0.92 + Math.random() * 0.16 }); } // berro/mugido/balido de vez em quando
    if (c.soundT <= 0) { c.soundT = 5 + Math.random() * 9; if (dist < 40 && def.robot) g.audio.play(c.kind === 'hauler' ? 'engine' : c.flyer && c.kind !== 'raven' && c.kind !== 'eagle' ? 'buzz' : 'servo', { vol: clamp(1 - dist / 40, 0.08, 0.6) }); }
    if (c.hive && c.hive.angry > 0) { c.angry = Math.max(c.angry, 1); if (c.state === 'guard' || c.state === 'wander') { c.state = 'chase'; c.alerted = 30; } }
    // os que só revidam (pássaros, javali, transportador) se acalmam quando a raiva passa
    if (def.retaliate && !hostileNow && !c.hive && ['chase', 'attack', 'roar', 'dive'].includes(c.state)) { c.state = 'wander'; c.alerted = 0; }
    if (def.shoot && def.rig === 'human' && c.clips.rifleAim) { const want = c.dead ? null : (c.state === 'chase' || c.state === 'attack' || c.state === 'cover') && canSee ? c.clips.rifleAim : c.clips.rifleHold; if (c._ov !== want) { c._ov = want; c.anim.setOverlay(want, want ? c.clips.masks.upper : null, 0.2); } }
    // arma giratória: velocidade de giro e resfriamento
    if (c.kind === 'mecha') { const f = c.state === 'firing'; if (c._wasFiring && !f && !c.dead) g.audio.play('spindown', { at: c.pos, max: 80 }); c._wasFiring = f; c.engaged = !c.dead && (canSee || ((c.state === 'chase' || c.state === 'spinup' || c.state === 'firing' || c.state === 'attack') && (c.seenT || 0) < 3)); }
    if (def.gatling) { const spinning = c.state === 'spinup' || c.state === 'firing'; c.spinSpeed += ((spinning ? 34 : 0) - c.spinSpeed) * Math.min(1, dt * (spinning ? 1.6 : 0.8)); c.spinAng += c.spinSpeed * dt;
      if (c.state !== 'firing') { c.heat = Math.max(0, c.heat - dt * 0.12); if (c.overheated && c.heat < 0.15) c.overheated = false; } }
    // granada barulhenta: corre até a sirene (a não ser que esteja vendo o jogador de perto)
    if (c.hornT > 0 && c.hornGoal && !(canSee && dist < 18)) { c.hornT -= dt; const hx = c.hornGoal[0] - c.pos[0], hz = c.hornGoal[1] - c.pos[2], hd = Math.hypot(hx, hz); faceYaw = Math.atan2(hx, hz); moveSpeed = hd > 11 ? def.run : 0; if (c.hornT <= 0) { c.state = 'search'; c.lastSeen = c.hornGoal.slice(); c.timer = 8; c.hornGoal = null; } c.state = c.state === 'firing' ? 'chase' : c.state; }
    else if (c.kind === 'ant' && g.mining && g.mining.antThink(c, dt, dist, canSee, (m, f) => { moveSpeed = m; faceYaw = f; })) { /* formiga: parada, perfurando pedras/veios ou fugindo pela terra */ }
    else if (c.kind === 'scorpion' && g.sawsc && !c.boss && g.sawsc.think(c, dt, dist, canSee, (m, f) => { moveSpeed = m; faceYaw = f; })) { /* escorpião-serra: passeando ou derrubando uma árvore */ }
    else switch (c.state) {
      case 'roar': faceYaw = toP; if (c.timer <= 0) { if (def.gatling && !c.overheated) { c.state = 'spinup'; c.timer = 1.1; g.audio.play('spinup', { at: c.pos, max: 120, vol: clamp(1.3 - dist / 40, 0.3, 1) }); } else c.state = 'chase'; } break;
      case 'spinup': faceYaw = toP; if (c.timer <= 0) { c.state = 'firing'; c.fireT = 0; c.losT = 0; } break;
      case 'firing': {
        faceYaw = toP; c.fireT -= dt; c.heat = Math.min(1, c.heat + dt / 2.8);
        if (!this._los(c)) c.losT += dt; else c.losT = 0;
        if (c.fireT <= 0 && Math.abs(angleDiff(c.yaw, toP)) < 0.5) { c.fireT = 0.085; this._gunShot(c); }
        if (c.heat >= 1) { c.state = 'chase'; c.overheated = true; c.gunCd = 6; g.audio.play('steam', { at: c.pos, max: 120, vol: clamp(1.3 - dist / 40, 0.3, 1) }); g.fx.burst(this.gunMuzzle(c), 20, [0.75, 0.75, 0.78], 1.5, 1.2, 0.09, -1); }
        else if (c.losT > 1.2 || dist > (def.gunRange ? def.gunRange + 6 : 32) || P.dead) { c.state = 'chase'; c.gunCd = c.kind === 'mecha' ? 1.6 : 3; }
        break; }
      case 'mortar': { // sentinela: gira para quem atirou e dispara o morteiro para cima; cai onde o alvo ESTAVA
        if (!c.mortarAt) c.mortarAt = [P.pos[0], P.pos[1], P.pos[2]]; const ty = Math.atan2(c.mortarAt[0] - c.pos[0], c.mortarAt[2] - c.pos[2]); faceYaw = ty; moveSpeed = 0;
        if (c.timer <= 0 && Math.abs(angleDiff(c.yaw, ty)) < 0.35) { c.mortarPend = false; c.mortarCd = 8 + Math.random() * 4; const from = this._boneP(c, 'chest', [0, 1.1, -0.1]);
          g.spawnMortar(from, [c.mortarAt[0], g.world.height(c.mortarAt[0], c.mortarAt[2]), c.mortarAt[2]], c); g.fx.burst(from, 26, [1, 0.6, 0.2], 4, 0.5, 0.07); g.fx.burst(from, 14, [0.5, 0.5, 0.5], 2, 1.2, 0.1); g.audio.play('missileLaunch', { at: from, max: 140 });
          c.state = 'search'; c.lastSeen = [c.mortarAt[0], c.mortarAt[2]]; c.timer = 14; c.goal = null; c.mortarAt = null; }
        else if (c.timer < -4) { c.mortarPend = false; c.state = 'search'; c.timer = 10; }
        break; }
      case 'guard': { // abelhas: patrulham em volta da colmeia
        const hv = c.hive; const a = g.env.elapsed * 0.9 + c.uid * 1.7; const rr = 1.6 + (c.uid % 3) * 0.8;
        const gx = hv.x + Math.cos(a) * rr, gz = hv.z + Math.sin(a) * rr; faceYaw = Math.atan2(gx - c.pos[0], gz - c.pos[2]); moveSpeed = Math.min(def.walk, Math.hypot(gx - c.pos[0], gz - c.pos[2]) * 2 + 0.6);
        targetAlt = hv.y + 0.3 + Math.sin(a * 1.7) * 0.6; break; }
      case 'wander':
        if (FARM.cropRaid(g, c, dt, (m, f) => { moveSpeed = m; faceYaw = f; })) break; /* bicho indo comer a plantação sem cerca */
        if (!c.goal || c.timer <= 0) {
          if (Math.random() < 0.4 && !c.flyer) { c.goal = null; c.timer = 2 + Math.random() * 4; c.grazing = (c.kind === 'deer' || c.kind === 'cow' || c.kind === 'sheep' || c.kind === 'chicken') && Math.random() < 0.6; }
          else { const a = Math.random() * 6.283, r = 4 + Math.random() * (c.flyer ? 25 : 14); c.goal = [c.home[0] + Math.cos(a) * r, c.home[1] + Math.sin(a) * r]; c.timer = 8; c.grazing = false; }
        }
        if (c.goal) { const dx = c.goal[0] - c.pos[0], dz = c.goal[1] - c.pos[2]; if (Math.hypot(dx, dz) < 1) c.goal = null; else { faceYaw = Math.atan2(dx, dz); moveSpeed = def.walk; } }
        break;
      case 'flee': {
        faceYaw = toP + Math.PI; moveSpeed = def.run; if (c.timer <= 0 && (dist > detect * 1.4 || !canSee)) { c.state = 'wander'; c.home = [c.pos[0], c.pos[2]]; c.goal = null; }
        if (c.timer <= -12) { c.state = 'wander'; c.home = [c.pos[0], c.pos[2]]; }
        break; }
      case 'alarm': // sentinelas: mantêm distância e chamam reforços
        if (!canSee) { c.alertT += dt; if (c.alertT > 8) { c.state = 'wander'; c.alertT = 0; } } else c.alertT = 0;
        if (c.alarmCd <= 0 && canSee) { c.alarmCd = 6; this.alarm(c); }
        if (dist < 9) { faceYaw = toP + Math.PI; moveSpeed = def.run; } else if (dist > 16) { faceYaw = toP; moveSpeed = def.walk; } else { faceYaw = toP + Math.PI / 2 * c.strafe; moveSpeed = def.walk * 0.6; }
        if (c.flyer) targetAlt = gh + (def.alt || 4) + 2;
        if (def.dmg > 0 && dist < def.range && c.attackCd <= 0) { c.state = 'attack'; this._attack(c); }
        if (def.shoot && canSee && c.shootCd <= 0 && dist > def.shoot.min && dist < def.shoot.max && this._los(c)) this._shoot(c);
        break;
      case 'search': { // procura em volta da última posição onde viu/ouviu o jogador
        if (canSee && hostileNow) { c.state = 'chase'; break; }
        if (!c.goal || Math.hypot(c.goal[0] - c.pos[0], c.goal[1] - c.pos[2]) < 1.2) { const a = Math.random() * 6.283, rr = 2 + Math.random() * 7; const b0 = c.lastSeen || [c.pos[0], c.pos[2]]; c.goal = [b0[0] + Math.cos(a) * rr, b0[1] + Math.sin(a) * rr]; }
        faceYaw = Math.atan2(c.goal[0] - c.pos[0], c.goal[1] - c.pos[2]) + Math.sin(g.env.elapsed * 1.7 + c.uid) * 0.5; moveSpeed = def.walk * 1.1;
        if (c.timer <= 0) { c.state = 'return'; c.goal = null; c.lastSeen = null; } break; }
      case 'return': { // desistiu: volta para o ponto de origem
        if (canSee && hostileNow) { c.state = 'chase'; break; } const o = c.origin; const dd = Math.hypot(o[0] - c.pos[0], o[1] - c.pos[2]);
        if (dd < 3) { c.state = 'wander'; c.home = [o[0], o[1]]; c.goal = null; c.alerted = 0; break; } faceYaw = Math.atan2(o[0] - c.pos[0], o[1] - c.pos[2]); moveSpeed = def.walk * 1.2; break; }
      case 'chase': {
        if (P.dead) { c.state = 'return'; c.goal = null; break; }
        // longe demais da origem ou do jogador: perde de vista e volta
        if (!c.hive && (Math.hypot(c.pos[0] - c.origin[0], c.pos[2] - c.origin[1]) > (def.leash || 130) || dist > Math.max(60, detect * 3))) { c.state = 'return'; c.alerted = 0; c.goal = null; break; }
        if (!canSee && c.flyer && (c.seenT || 0) > 12) { c.state = 'return'; c.alerted = 0; c.goal = null; c.lastSeen = null; break; } // voador também esquece se perdeu você de vista
        if (!canSee && !c.flyer) { // vai até a última posição em que viu o jogador
          const L = c.lastSeen; if (!L) { c.state = 'search'; c.timer = 8; break; } const dl = Math.hypot(L[0] - c.pos[0], L[1] - c.pos[2]);
          if (c.progD === undefined || dl < c.progD - 0.5) { c.progD = dl; c.progT = 0; } else c.progT = (c.progT || 0) + dt; // sem progresso (bloqueado): passa a procurar
          if (dl < 1.8 || c.seenT > 25 || c.progT > 3) { c.state = 'search'; c.timer = 8 + Math.random() * 5; c.goal = null; c.progD = undefined; break; }
          faceYaw = Math.atan2(L[0] - c.pos[0], L[1] - c.pos[2]); moveSpeed = def.run * 0.85; break; }
        c.alertT = 0;
        faceYaw = toP;
        if (c.flyer) { // órbita e mergulho
          const orbit = 6 + (def.alt || 4) * 0.4; const tang = toP + Math.PI + 1.1 * c.strafe; const ox = pp[0] + Math.sin(tang) * orbit, oz = pp[2] + Math.cos(tang) * orbit;
          faceYaw = Math.atan2(ox - c.pos[0], oz - c.pos[2]); moveSpeed = Math.min(def.run, Math.hypot(ox - c.pos[0], oz - c.pos[2]) * 1.5 + def.walk);
          targetAlt = Math.max(gh, pp[1]) + (def.alt || 4) * 0.8;
          if (c.diveCd <= 0 && dist < 16) { c.state = 'dive'; c.timer = 2.6; c.hitDone = false; this._playAttackAnim(c); }
          break;
        }
        if (c.hive && !(c.hive.angry > 0)) { c.state = 'guard'; break; }
        if (def.missile && c.missileCd <= 0 && dist > 9 && dist < 40 && this._los(c)) { this._roar(c); break; }
        if (c.kind === 'mecha' && c.missileCd <= 0 && dist > 10 && dist < 70 && this._los(c)) this._mechaMissiles(c);
        if (def.gatling && c.kind !== 'tiger' && !c.overheated && c.gunCd <= 0 && dist > (c.kind === 'mecha' ? 4 : 7) && dist < (def.gunRange || 26) && this._los(c)) { c.state = 'spinup'; c.timer = 1.0; g.audio.play('spinup', { at: c.pos, max: 120, vol: clamp(1.3 - dist / 40, 0.3, 1) }); break; }
        if (c.kind === 'tiger') { /* tigre-canhão: mantém distância, ruge, gira as metralhadoras; se o jogador chega perto, recua */
          c.roarCd = (c.roarCd || 0) - dt;
          if (dist < 9) { faceYaw = toP; moveSpeed = 0; } /* perto: fica parado de frente atirando (não dá mais ré) */
          else if (dist > 20) { faceYaw = toP; moveSpeed = def.run * 0.8; }
          else { faceYaw = toP + Math.PI / 2 * c.strafe; moveSpeed = def.walk * 1.8; if (Math.random() < dt * 0.35) c.strafe *= -1;
}
          if (dist < 26 && c.roarCd <= 0 && !c.overheated && c.gunCd <= 0 && this._los(c)) { c.roarCd = 4 + Math.random() * 3; this._roar(c); }
          break; }
        const shoot = def.shoot;
        if (c.kind === 'spidertank') { if (canSee && shoot && dist > 4 && dist < shoot.max && c.shootCd <= 0 && !(c.webAim > 0)) c.webAim = 1.6; if (c.webAim > 0) { c.webAim -= dt; faceYaw = toP + Math.PI; moveSpeed = def.walk * 0.3; if (Math.abs(angleDiff(c.yaw, toP + Math.PI)) < 0.35) { this._web(c); c.webAim = 0; } else if (c.webAim <= 0) c.shootCd = 1; } } // vira a traseira e atira teia
        else if (shoot && dist > shoot.min && dist < shoot.max && c.shootCd <= 0 && this._los(c)) { this._shoot(c); }
        if (def.leap && (c.leapCd || 0) <= 0 && dist > 3.5 && dist < 9 && Math.abs(pp[1] - c.pos[1]) < 2 && this._los(c) && (!def.gatling || c.overheated || c.gunCd > 0)) { c.state = 'leap'; c.leapYaw = toP; c.vy = 5.2; c.hitDone = false; g.audio.play('tigerRoar', { at: c.pos, max: 120, vol: clamp(1.2 - dist / 30, 0.3, 1) }); break; }
        if (def.tactical && c.hp < def.hp * 0.45 && (c.coverCd || 0) <= 0 && !c.usedCover) { c.usedCover = true; this._takeCover(c, false); break; }
        if (def.charge && c.chargeCd <= 0 && dist > 5 && dist < (def.shoulder ? 26 : 18) && this._los(c) && this._chargeClear(c, toP, dist)) { c.charges = (c.charges || 0) + 1; if (def.windup) { c.state = 'windup'; c.timer = def.windup; this._brutePose(c, 'windup'); g.audio.play('servo', { at: c.pos, max: 90, vol: 1 }); g.audio.play('rhinoRoar', { at: c.pos, max: 90, vol: 0.7 }); break; } c.state = 'charge'; c.timer = 2.4; c.chargeYaw = toP; c.hitDone = false; g.audio.play('servo', { at: c.pos, max: 80, vol: 1 }); g.cam.shake = Math.max(g.cam.shake, 0.15); break; }
        if (def.ai === 'ranged' && !c.noGun && dist > def.range + 0.6) { // mantém distância de tiro e se move lateralmente
          if (dist > 15) moveSpeed = def.run; else if (dist < 6) { faceYaw = toP + Math.PI; moveSpeed = def.walk * 1.4; } else { faceYaw = toP + Math.PI / 2 * c.strafe; moveSpeed = def.walk; if (Math.random() < dt * 0.3) c.strafe *= -1; }
          if (C.aim && !c.anim.busy && dist < shoot.max) c.anim.playAction(C.aim, { mask: C.masks.upper, fadeIn: 0.2, fadeOut: 0.2 });
          c.aimYaw = toP;
        } else if (c.kind === 'mecha') moveSpeed = dist > 18 ? def.walk : dist < 4 ? def.walk : 0;
        else moveSpeed = dist > 6 ? def.run : Math.max(def.walk * 1.4, def.run * 0.7);
        if (dist < def.range * def.scale ** 0.3 && c.attackCd <= 0) { c.state = 'attack'; this._attack(c); }
        break; }
      case 'attack': faceYaw = toP; if (!c.anim.busy || (c.anim.action && c.anim.action.clip === C.aim)) c.state = 'chase'; break;
      case 'windup': faceYaw = toP; moveSpeed = 0; if (c.timer <= 0) { c.state = 'charge'; c.timer = 2.6; c.chargeYaw = toP; c.hitDone = false; this._brutePose(c, 'charge'); g.audio.play('servo', { at: c.pos, max: 90, vol: 1 }); g.cam.shake = Math.max(g.cam.shake, 0.2); } break; // arma os braços antes de sair correndo
      case 'charge': {
        faceYaw = c.chargeYaw; moveSpeed = def.charge;
        const before = [c.pos[0], c.pos[2]];
        if (!c.hitDone && dist < def.radius * def.scale + 0.9 && Math.abs(pp[1] - c.pos[1]) < 1.5) { c.hitDone = true; g.playerHit(def.dmg * (def.shoulder ? 1.1 : 1.3), c); if (def.shoulder) { g.knockback(c.chargeYaw, 17); const P2 = g.player; if (!P2.swimming) P2.vel[1] = 7.5; g.audio.play('metalHit', { at: c.pos, vol: 1 }); g.audio.play('thud', { vol: 1 }); g.cam.shake = Math.max(g.cam.shake, 0.6); } else g.knockback(c.chargeYaw, 9); } /* ombrada: arremessa o jogador longe */
        c._chargeCheck = before; this._smash(c);
        if (c.timer <= 0 || (dist > 6 && Math.abs(angleDiff(c.chargeYaw, toP)) > 2.2 && c.timer < 1.6)) { c.state = 'chase'; c.chargeCd = 6 + Math.random() * 3; if (def.windup) this._brutePose(c, 'base'); }
        break; }
      case 'stun': if (c.timer <= 0) c.state = 'chase'; break;
      case 'ambush': { // parada, rente ao chão; ataca de surpresa com um salto
        moveSpeed = 0; c.hidden = true;
        if (!P.dead && dist < 6.5 && !P.sleeping) { c.hidden = false; c.state = 'leap'; c.timer = 0.9; c.leapYaw = toP; c.vy = 5.5; c.hitDone = false; g.audio.play('servo', { at: c.pos, max: 80, vol: 1 }); }
        else if (c.timer <= 0) { c.hidden = false; c.state = 'wander'; }
        break; }
      case 'leap': { // salto de ataque (tigre/aranha)
        faceYaw = c.leapYaw; moveSpeed = (def.leapSpeed || def.run * 1.7); c.vy -= 16 * dt; c.pos[1] += c.vy * dt; c.airborne = true;
        if (!c.hitDone && dist < def.radius * def.scale + 1.1 && Math.abs(pp[1] + 0.8 - c.pos[1]) < 1.6) { c.hitDone = true; if (g.playerHit(def.dmg * 1.5, c)) { g.knockback(c.leapYaw, 6); g.addStatus && g.addStatus('bleed', 12); } }
        if (c.vy < 0 && c.pos[1] <= gh) { c.pos[1] = gh; c.airborne = false; c.state = 'chase'; c.leapCd = 4 + Math.random() * 3; }
        break; }
      case 'cover': { // soldado: corre para trás de um obstáculo, recarrega e volta ao combate
        c.reloadLeft -= dt; const cp = c.coverPt;
        if (cp) { const dx = cp[0] - c.pos[0], dz = cp[1] - c.pos[2]; const d = Math.hypot(dx, dz); if (d > 0.7) { faceYaw = Math.atan2(dx, dz); moveSpeed = def.run; } else { faceYaw = toP; c.inCover = true; } }
        if (c.reloadLeft <= 0 && !c.reloaded) { c.reloaded = true; c.ammo = def.mag; c.reloads = (c.reloads || 0) + 1; g.audio.play('magIn', { vol: clamp(1 - dist / 30, 0.1, 0.8) }); }
        if (c.reloaded && (c.inCover || !cp) && c.timer <= 0) { c.state = 'chase'; c.inCover = false; c.coverCd = 6; }
        break; }
      case 'dive': {
        const tx = pp[0], tz = pp[2], ty = pp[1] + 0.7; const dx = tx - c.pos[0], dz = tz - c.pos[2], dy = ty - c.pos[1]; const dd = Math.hypot(dx, dy, dz);
        faceYaw = Math.atan2(dx, dz); const sp = def.run * 1.25; moveSpeed = sp * Math.hypot(dx, dz) / Math.max(dd, 0.01); c.pos[1] += (dy / Math.max(dd, 0.01)) * sp * dt; targetAlt = null;
        if (!c.hitDone && dd < def.range + def.radius) { c.hitDone = true; g.playerHit(def.dmg, c); }
        if (c.hitDone || c.timer <= 0) { c.state = 'climb'; c.timer = 1.4; c.diveCd = 3 + Math.random() * 3; c.strafe *= -1; }
        break; }
      case 'climb': faceYaw = toP + Math.PI * 0.7 * c.strafe; moveSpeed = def.run * 0.8; if (c.timer <= 0) c.state = aware ? 'chase' : 'wander'; break;
      case 'hurt': if (!c.anim.busy) c.state = hostileNow ? 'chase' : def.flee ? 'flee' : 'wander'; break;
    }
    if (c.kind === 'ant' && g.mining) g.mining.pose(c); if (c.kind === 'scorpion' && g.sawsc) g.sawsc.pose(c);
    if (faceYaw !== null) c.yaw = dampAngle(c.yaw, faceYaw, c.state === 'attack' ? 8 : c.state === 'charge' ? 3 : 6, dt);
    if (['attack', 'hurt', 'stun', 'roar', 'spinup', 'firing', 'windup'].includes(c.state)) moveSpeed = c.flyer ? def.walk * 0.3 : 0;
    if (c.legLost && !c.flyer) { if (c.state === 'charge') { c.state = 'chase'; c.chargeCd = 99; } moveSpeed = Math.min(moveSpeed, def.walk * 1.1); } if (c.crawl && !c.flyer) moveSpeed = Math.min(moveSpeed, def.walk * (c.armLost ? 0.25 : 0.4)); /* sem uma perna: anda pulando na outra, devagar */
    // ----- locomoção -----
    if (c.flyer) {
      c.pos[0] += Math.sin(c.yaw) * moveSpeed * dt; c.pos[2] += Math.cos(c.yaw) * moveSpeed * dt;
      if (targetAlt !== null) c.pos[1] += (targetAlt - c.pos[1]) * Math.min(1, 2.2 * dt);
      const floor = w.height(c.pos[0], c.pos[2]) + 0.35; if (c.pos[1] < floor) c.pos[1] = floor;
      if (g.world.heightFast(c.pos[0] + Math.sin(c.yaw) * 6, c.pos[2] + Math.cos(c.yaw) * 6) < -12) c.yaw += Math.PI; // não voa para o mar aberto
    } else {
      if (moveSpeed > 0) {
        let yaw = c.state === 'charge' ? c.chargeYaw : c.yaw + (c.moveBack ? Math.PI : 0); const blocked = (yw) => { const x = c.pos[0] + Math.sin(yw) * 1.4 * def.scale, z = c.pos[2] + Math.cos(yw) * 1.4 * def.scale; if (w.height(x, z) < WATER + 0.4) return true;
          if (w.normal(x, z)[1] < 0.6) return true; for (const k of g.physics.query(x, z, 1)) if (!k.dyn && !k.ghost && !k.camOnly && k.y1 > c.pos[1] + 0.6 && k.y0 < c.pos[1] + 1.2 && g.physics.insideXZ(k, x, z, def.radius * 0.8)) return true; return false; };
        if (c.state === 'charge') { if (blocked(yaw)) { c.state = 'stun'; c.timer = 1.6; c.chargeCd = 7; if (def.windup) this._brutePose(c, 'base'); g.audio.play('rockbreak', { vol: 0.6 }); g.fx.burst([c.pos[0] + Math.sin(yaw) * def.radius * def.scale, c.pos[1] + 0.8, c.pos[2] + Math.cos(yaw) * def.radius * def.scale], 16, [1, 0.8, 0.4], 4, 0.4, 0.04); moveSpeed = 0; } }
        else if (blocked(yaw)) { let found = false; for (const off of [0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) if (!blocked(yaw + off)) { yaw += off; found = true; break; } if (!found) moveSpeed = 0; if (!c.moveBack) c.yaw = dampAngle(c.yaw, yaw, 10, dt); }
        c._mv = [Math.sin(yaw) * moveSpeed * dt, Math.cos(yaw) * moveSpeed * dt];
      }
      if (c.dodgeT > 0 && c.kind === 'tiger' && c.dodgeT0) { const u = 1 - Math.max(0, c.dodgeT - dt) / c.dodgeT0; c.hopY = Math.sin(Math.min(1, u) * Math.PI) * 1.1; } else if (c.crawl) { c.hopY = 0; if (moveSpeed > 0.05) { c.crPh = (c.crPh || 0) + dt * 4; if (c.def.robot && Math.sin(c.crPh) * Math.sin(c.crPh - dt * 4) < 0) g.audio.play('metalHit', { at: c.pos, max: 30, vol: 0.3 }); } } else if (c.legLost && moveSpeed > 0.05) { c.hopPh = (c.hopPh || 0) + dt * 7.5; c.hopY = Math.abs(Math.sin(c.hopPh)) * 0.2 * def.scale; if (Math.sin(c.hopPh) * Math.sin(c.hopPh - dt * 7.5) < 0 && c.def.robot) g.audio.play('metalHit', { at: c.pos, max: 30, vol: 0.35 }); } else c.hopY = 0; /* salto lateral / pulando numa perna só */
      if (c.dodgeT > 0) { c.dodgeT -= dt; const sy = c.yaw + Math.PI / 2 * (c.dodgeDir || 1), nx = c.pos[0] + Math.sin(sy) * 2, nz = c.pos[2] + Math.cos(sy) * 2; if (w.height(nx, nz) > WATER + 0.4) { const m = c._mv || [0, 0]; c._mv = [m[0] + Math.sin(sy) * 8 * dt, m[1] + Math.cos(sy) * 8 * dt]; } else c.dodgeT = 0; }
      c.dodgeCd = (c.dodgeCd || 0) - dt;
      c.moveBack = false;
      const r = Math.max(def.radius, (c.flyer ? 0.2 : 0.3) * def.scale); c.collider.ghost = true; { const mv = c._mv || [0, 0]; c._mv = null; const n = Math.min(8, Math.max(1, Math.ceil(Math.hypot(mv[0], mv[1]) / 0.12))); for (let k = 0; k < n; k++) { c.pos[0] += mv[0] / n; c.pos[2] += mv[1] / n; g.physics.resolve(c.pos, r, 1.3, 0.6); } } c.collider.ghost = false;
      if (c.bfFall) { c.vy = (c.vy || 0) - 20 * dt; c.pos[1] += c.vy * dt; const [gy] = g.physics.ground(c.pos[0], c.pos[2], r * 0.5, c.pos[1] + 4, 8); if (c.pos[1] <= gy) { c.pos[1] = gy; c.bfFall = false; c.vy = 0; g.fx.burst([c.pos[0], gy + 0.3, c.pos[2]], 14, [3, 2.2, 1], 4, 0.4, 0.03, 6); g.audio.play('metalHit', { at: c.pos }); } }
      else if (!c.airborne) { const [gy] = g.physics.ground(c.pos[0], c.pos[2], r * 0.5, c.pos[1] + 0.3, 0.6); c.pos[1] += (gy - c.pos[1]) * Math.min(1, 15 * dt); }
    }
    // não atravessa o jogador
    const dpx = c.pos[0] - pp[0], dpz = c.pos[2] - pp[2], dp = Math.hypot(dpx, dpz), minD = def.radius + 0.36;
    if (dp < minD && dp > 1e-3 && !P.dead && (!c.flyer || Math.abs(c.pos[1] - pp[1]) < 1.6)) { c.pos[0] += dpx / dp * (minD - dp); c.pos[2] += dpz / dp * (minD - dp); }
    c.speed = moveSpeed;
    c.collider.x = c.pos[0]; c.collider.z = c.pos[2]; c.collider.y0 = c.pos[1]; c.collider.y1 = c.pos[1] + 1.5 * def.scale;
    // animação base
    let clip = C.idle, sp = 1;
    const rigH = def.rig === 'human';
    // passos robóticos (som posicional/estéreo)
    // sons gravados dos bichos-robô: abelha e drone em laço enquanto voam; formiga, escorpião e aranha andando; a sentinela (mecha) com o som dos passos dela
    { const A = g.audio, at = [c.pos[0], c.pos[1] + 0.5, c.pos[2]], S = A.samples || {}; c._sid = c._sid || ++SND_ID;
      if (c.kind === 'wasp' && dist < 25) A.loopAt('c' + c._sid, 'abelha', at, { max: 22, rate: c.state === 'dive' || c.state === 'chase' ? 1.15 : 1 });
      else if (c.kind === 'drone' && dist < 50) A.loopAt('c' + c._sid, 'drone', at, { max: 48 });
      else { const nm = c.kind === 'ant' ? 'formiga' : c.kind === 'scorpion' ? 'escorpiao' : (c.kind === 'spider' || c.kind === 'tick' || c.kind === 'spidertank') ? 'aranha' : null;
        if (nm && S[nm] && dist < 32 && (moveSpeed > 0.3 || c.state === 'attack')) { c.voxT = (c.voxT || Math.random()) - dt; if (c.voxT <= 0) { c.voxT = (nm === 'formiga' ? 0.9 : nm === 'aranha' ? 1.1 : 1.6) + Math.random() * 0.8; A.play(nm, { at, max: 32, vol: 0.9, rate: c.kind === 'spidertank' ? 0.7 : 1 }); } } } }
    if (c.kind === 'mecha' && moveSpeed > 0.3 && dist < 90 && g.audio.samples && g.audio.samples.sentinela) { c.stepT = (c.stepT || 0) - dt * (moveSpeed / 1.5); if (c.stepT <= 0) { c.stepT = 2.55; g.audio.play('sentinela', { at: [c.pos[0], c.pos[1], c.pos[2]], max: 90, vol: 1 }); if (dist < 25) g.cam.shake = Math.max(g.cam.shake, 0.12 * (1 - dist / 25)); } }
    else if (def.robot && (def.shoot || def.gatling || def.missile) && def.ai !== 'flyer' && !c.flyer && c.kind !== 'mecha' && moveSpeed > 0.3 && dist < 60) { c.stepT = (c.stepT || 0) - dt * (moveSpeed / 1.6); if (c.stepT <= 0) { c.stepT = 0.5; g.audio.play('robo_andando', { at: c.pos.slice(), max: 60, vol: 0.8, rate: 0.95 + Math.random() * 0.1 }); } } /* passos do robô armado (som enviado) */
    else if (c.kind === 'mecha' && moveSpeed > 0.3 && dist < 90) { c.stepT = (c.stepT || 0) - dt * (moveSpeed / 1.5); if (c.stepT <= 0) { c.stepT = 0.85; g.audio.play('mechastep', { at: [c.pos[0], c.pos[1], c.pos[2]], max: 90, vol: 1 }); if (dist < 25) g.cam.shake = Math.max(g.cam.shake, 0.18 * (1 - dist / 25)); } }
    else if (def.robot && def.rig === 'human' && !c.flyer && moveSpeed > 0.3 && dist < 32) { /* passos metálicos só nos robôs de duas pernas */ c.stepT = (c.stepT || 0) - dt * (moveSpeed / 1.6); if (c.stepT <= 0) { c.stepT = 0.42; g.audio.play('robotStep', { at: [c.pos[0], c.pos[1], c.pos[2]], vol: Math.min(1, 0.35 + def.scale * 0.35), max: 32 }); } }
    if (c.flyer) { clip = moveSpeed > def.walk * 1.3 ? C.run : moveSpeed > 0.2 ? C.walk : C.idle; }
    else if (moveSpeed > def.walk * 1.5) { clip = C.run; sp = moveSpeed / (rigH ? 4.3 : def.rig === 'bug' ? 3.5 * def.scale : def.run * 0.85) / (rigH ? def.scale : 1); }
    else if (moveSpeed > 0.1) { clip = C.walk; sp = moveSpeed / (rigH ? 1.75 * def.scale : def.rig === 'bug' ? 1.2 * def.scale : def.walk); }
    else if (c.grazing && C.graze) clip = C.graze;
    if (c.state === 'charge') sp *= 1.4;
    c.anim.play(clip, 0.25, Math.max(0.3, Math.min(sp, 2.5)));
  }
  /* borboleta com a asa atingida: cai no chão e passa a andar soltando faísca */
  groundButterfly(c) { if (c.grounded || c.dead) return; c.grounded = true; c.flyer = false; c.bfFall = true; c.vy = 0; c.state = 'flee'; c.timer = 8; c.def = Object.assign({}, c.def, { run: 1.8, walk: 0.9, alt: 0 }); const g = this.game; g.fx.burst([c.pos[0], c.pos[1], c.pos[2]], 18, [3, 2.2, 1], 5, 0.3, 0.03, 6); g.audio.play('metalHit', { at: c.pos }); }
  _roar(c) {
    const g = this.game, P = g.player, C = c.clips, def = c.def; const d = Math.hypot(c.pos[0] - P.pos[0], c.pos[2] - P.pos[2]);
    c.state = 'roar'; c.timer = 1.35; c.alertT = 0; c.alerted = Math.max(c.alerted, 8);
    g.audio.play(c.kind === 'rhino' ? 'rhinoRoar' : 'tigerRoar', { vol: clamp(1.4 - d / 50, 0.35, 1) }); g.cam.shake = Math.max(g.cam.shake, clamp(0.5 - d / 60, 0, 0.4));
    c.anim.playAction(C.roar, { fadeIn: 0.1, fadeOut: 0.2, onEvent: (n) => { if (n === 'fire' && def.missile && !c.dead) { this._missile(c); c.missileCd = (c.kind === 'rhino' ? 18 : 11) + Math.random() * 4; } } });
  }
  _boneP(c, bone, local) { return mat4.transformPoint(mat4.mul(mat4.create(), c.model, c.anim.world[c.skel.index[bone]]), local); }
  hornTip(c) { return this._boneP(c, 'head', [0, 0.08, 0.42]); }
  gunMuzzle(c) { if (c.kind === 'mecha') { c._gs = -(c._gs || 1); return this._boneP(c, 'chest', [c._gs * 0.6, -0.1, 1.06]); } return this._boneP(c, 'chest', [0, 0.32, 0.5]); }
  lampDir(c) { const y = c.lampYaw ?? c.yaw, pt = LAMP_PITCH; return [Math.sin(y) * Math.cos(pt), Math.sin(pt), Math.cos(y) * Math.cos(pt)]; }
  _lampSees(c) { const g = this.game, P = g.player; const lp = mat4.transformPoint(this.mechaLamp(c), [0, 0, 0.3]); const dir = this.lampDir(c); const H = P.prone ? 0.5 : P.crouch ? 1.1 : 1.8; let hit = 0; if (g.roofBlocks && g.roofBlocks(lp)) { c.lampHit = 0; return false; } /* pontos espalhados no corpo inteiro, em pé ou agachado */ const gh0 = c.collider.ghost; c.collider.ghost = true;
    for (const f of [0.06, 0.28, 0.5, 0.72, 0.94]) { const y = H * f; const pt = [P.pos[0], P.pos[1] + y, P.pos[2]]; const v = [pt[0] - lp[0], pt[1] - lp[1], pt[2] - lp[2]]; const L = Math.hypot(v[0], v[1], v[2]); if (L > LAMP_R || L < 0.1) continue;
      if ((v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2]) / L < Math.cos(LAMP_A)) continue; if (g.physics.rayFree(lp, pt, 0.02, null, { seeGlass: true }) < 0.97) continue; hit++; }
    c.collider.ghost = gh0; c.lampHit = hit / 5; return hit >= 4; }
  mechaLamp(c) { return mat4.mul(mat4.create(), mat4.mul(mat4.create(), c.model, c.anim.world[c.skel.index.chest]), mat4.fromTRS(mat4.create(), [0, -0.2, 0.5], [0, 0, 0, 1], [0.8, 0.8, 0.8])); } // farol no peito do mecha novo
  // mecha: dois mísseis, um de cada casulo dos ombros
  _mechaMissiles(c) { const g = this.game, P = g.player; c.missileCd = 9 + Math.random() * 4; for (const s of [-1, 1]) setTimeout(() => { if (c.dead || P.dead) return; const from = this._boneP(c, 'chest', [s * 0.5, 0.44, 0.24]); g.spawnMissile(from, [P.pos[0], P.pos[1] + 1.0, P.pos[2]], c); g.fx.burst(from, 16, [1, 0.6, 0.2], 3, 0.4, 0.06); g.audio.play('missileLaunch', { at: from, max: 90 }); }, s < 0 ? 0 : 350); }
  gunMatrix(c, side = 0) { const m = mat4.mul(mat4.create(), c.model, c.anim.world[c.skel.index.chest]); const off = c.kind === 'tiger' ? [side * 0.26, 0.4, 0.24] : c.kind === 'mecha' ? [side * 0.64, -0.07, 0.42] : [0, 0.32, 0.03]; return mat4.mul(m, m, mat4.fromTRS(mat4.create(), off, quat.fromEuler(0, 0, c.spinAng * (side < 0 ? -1 : 1)), [1, 1, 1])); }
  _missile(c) {
    const g = this.game, P = g.player; const from = this.hornTip(c);
    g.spawnMissile(from, [P.pos[0], P.pos[1] + 1.0, P.pos[2]], c);
    g.fx.burst(from, 18, [1, 0.6, 0.2], 3, 0.4, 0.06); g.audio.play('missileLaunch', { vol: clamp(1.3 - Math.hypot(c.pos[0] - P.pos[0], c.pos[2] - P.pos[2]) / 50, 0.3, 1) });
  }
  _gunShot(c) {
    const g = this.game, P = g.player; const m = this.gunMuzzle(c); const d = Math.hypot(P.pos[0] - m[0], P.pos[2] - m[2]); const spread = 0.6 + d * 0.06;
    const tgt = [P.pos[0] + (Math.random() - 0.5) * spread, P.pos[1] + 1.0 + (Math.random() - 0.5) * spread * 0.6, P.pos[2] + (Math.random() - 0.5) * spread];
    g.spawnProjectile(m, tgt, 125, 3, c, true); g.fx.burst(m, 3, [6, 4, 1.6], 2, 0.06, 0.05); g.audio.play('minigun', { vol: clamp(1.2 - d / 45, 0.25, 1) });
  }
  // colmeias: abelhas nascem por colmeia e defendem quando o jogador chega perto ou pega o mel
  updateHives(dt) {
    const g = this.game, P = g.player.pos, day = g.env.day;
    for (const hv of g.world.hives) {
      if (g.safes && g.safes.at && g.safes.at([hv.x, 0, hv.z])) continue; // colmeia dentro da Safe: sem abelhas
      const d = Math.hypot(hv.x - P[0], hv.z - P[2]); if (d < 20 && hv.honey !== undefined && !hv.destroyed) g.audio.loopAt('hive' + hv.id, 'colmeia', [hv.x, hv.y, hv.z], { max: 18 }); // zumbido em volta da colmeia
      if (hv.killedDay !== day) { hv.killedDay = day; hv.killed = 0; }
      if (d < 80) { const alive = this.list.filter((c) => c.hive === hv && !c.dead).length; const want = 4 - alive - hv.killed;
        for (let k = 0; k < want; k++) { const c = this.spawnNear('wasp', hv.x, hv.z, 0.5, 2.5); if (c) { c.hive = hv; c.state = 'guard'; c.pos[1] = hv.y; c.home = [hv.x, hv.z]; } } }
      const smoke = g.equip.hand === 'torch' && !g.player.swimming; hv.calm = smoke && d < 14;
      if (hv.robbed > 0) hv.robbed -= dt; if (smoke && d < 14 && !(hv.robbed > 0) && hv.angry > 0) hv.angry = Math.max(0, hv.angry - dt * 8);
      if (smoke && d < 14 && !hv.torchTip) { hv.torchTip = true; g.ui.toast('🔥 A fumaça da tocha acalma as abelhas cibernéticas… até você pegar o mel.', 'info'); }
      if (!g.player.dead && d < 5.5 && Math.abs(P[1] - hv.y) < 7 && !smoke) { if (!(hv.angry > 0)) g.ui.toast('🐝 Você chegou perto demais da colmeia! As abelhas cibernéticas atacam!', 'warn'); hv.angry = Math.max(hv.angry || 0, 18); }
      else if (d < 14 && !(hv.angry > 0) && !hv.warned) { hv.warned = true; g.ui.toast('🐝 Colmeia de abelhas cibernéticas por perto. Elas atacam se você se aproximar ou pegar o mel — uma tocha na mão as acalma.', 'info'); }
      if (hv.angry > 0 && (d > 22 || g.player.dead)) hv.angry = Math.max(0, hv.angry - dt * 3);
      if (d > 40) { hv.warned = false; hv.torchTip = false; }
    }
  }
  _los(c) { const g = this.game, P = g.player; const from = [c.pos[0], c.pos[1] + 1.2 * c.def.scale, c.pos[2]], to = [P.pos[0], P.pos[1] + 1.2, P.pos[2]]; if (g.roofBlocks && g.roofBlocks(from)) return false; return g.physics.rayFree(from, to, 0.02, null, { seeGlass: true }) > 0.97 && !(g.smokeBlocks && g.smokeBlocks(from, to)); }
  // teia pela fiandeira (traseira): quem é atingido fica lento
  _web(c) { const g = this.game, P = g.player, def = c.def; c.shootCd = (def.shoot.cd || 2.5) + Math.random(); const back = [-Math.sin(c.yaw), -Math.cos(c.yaw)];
    const from = [c.pos[0] + back[0] * 1.2 * def.scale, c.pos[1] + 0.55 * def.scale, c.pos[2] + back[1] * 1.2 * def.scale]; const tgt = [P.pos[0] + (Math.random() - 0.5) * 0.8, P.pos[1] + 1.0, P.pos[2] + (Math.random() - 0.5) * 0.8];
    g.spawnProjectile(from, tgt, 38, 2, c); g.projectiles[g.projectiles.length - 1].web = true; g.audio.play('webShot', { at: from, max: 50 }); }
  _brutePose(c, mode) { const I = c.skel.index, X = c.anim.extra; const E = (b, x, y, z) => X.set(I[b], quat.fromEuler(x, y, z)); c.bruteMode = mode;
    if (mode === 'windup') { E('spine', -0.12, 0, 0); E('chest', -0.15, 0, 0); E('neck', 0.1, 0, 0); E('head', 0.05, 0, 0); E('upperArmL', -2.3, 0, 0.55); E('upperArmR', -2.3, 0, -0.55); E('foreArmL', -1.1, 0, 0); E('foreArmR', -1.1, 0, 0); }
    else if (mode === 'charge') { E('spine', 0.55, 0.5, 0); E('chest', 0.25, 0.35, 0); E('neck', -0.35, -0.6, 0); E('head', -0.4, -0.25, 0); E('upperArmL', 0.5, 0, 0.25); E('upperArmR', -0.4, 0, -0.5); E('foreArmL', -1.4, 0, 0); E('foreArmR', -1.6, 0, 0); }
    else { E('spine', 0.32, 0, 0); E('chest', 0.18, 0, 0); E('neck', -0.2, 0, 0); E('head', -0.35, 0, 0); E('upperArmL', 0.2, 0, 0.22); E('upperArmR', 0.2, 0, -0.22); E('foreArmL', -0.3, 0, 0); E('foreArmR', -0.3, 0, 0); } }
  _shoot(c) {
    const g = this.game, def = c.def, C = c.clips, P = g.player; const sh = def.shoot; c.shootCd = sh.cd + Math.random() * 0.8; if (c.noGun) { c.shootCd = 99; return; } /* perdeu o braço da arma */ if (c.armLost) c.shootCd += 0.6; /* atira segurando com um braço só: mais devagar */
    if (def.tactical) { if (c.ammo === undefined) c.ammo = def.mag; c.ammo--; if (c.ammo <= 0) setTimeout(() => { if (!c.dead) this._takeCover(c, true); }, 450); }
    const n = sh.burst || 1;
    const fire = (k) => {
      if (c.dead) return; const fwd = [Math.sin(c.yaw), Math.cos(c.yaw)];
      const muzzle = def.rig === 'human' ? [c.pos[0] + fwd[0] * 0.75 - fwd[1] * 0.1, c.pos[1] + sh.y * def.scale, c.pos[2] + fwd[1] * 0.75 + fwd[0] * 0.1] : [c.pos[0] + fwd[0] * 0.5 * def.scale + (k % 2 ? 0.07 : -0.07), c.pos[1] + sh.y * def.scale, c.pos[2] + fwd[1] * 0.5 * def.scale];
      const lead = Math.hypot(P.pos[0] - muzzle[0], P.pos[2] - muzzle[2]) / sh.speed * 0.6;
      const dd = Math.hypot(P.pos[0] - muzzle[0], P.pos[2] - muzzle[2]); const sp = 0.6 + dd * 0.045 + (P.crouch ? 0.2 : 0) + (Math.hypot(P.vel[0], P.vel[2]) > 4 ? 0.4 : 0); const aimOk = Math.random() < 0.6; /* 60%: mira certa; 40%: passa do lado */ const mo = aimOk ? 0.35 : 1.4 + Math.random() * 1.6, ma = Math.random() * 6.283; const tgt = [P.pos[0] + P.vel[0] * lead + Math.cos(ma) * mo * (aimOk ? Math.random() : 1), P.pos[1] + 1.15 + (aimOk ? (Math.random() - 0.5) * 0.3 : Math.sin(ma) * 0.6), P.pos[2] + P.vel[2] * lead + Math.sin(ma) * mo * (aimOk ? Math.random() : 1)]; void sp;
      g.spawnProjectile(muzzle, tgt, sh.speed, sh.dmg, c); const hum = c.def.rig === 'human'; g.fx.burst(muzzle, 6, hum ? [6, 4, 1.6] : [1, 0.4, 0.2], 2, 0.08, 0.05); g.audio.play(hum ? 'rifle' : 'laser', { at: muzzle, max: hum ? 160 : 60, vol: hum ? 0.85 : 1 });
    };
    if (def.rig === 'human') { c.anim.playAction(C.shoot, { mask: C.masks.upper, fadeIn: 0.05, fadeOut: 0.15, onEvent: (e) => { if (e === 'fire') fire(0); } }); }
    else for (let k = 0; k < n; k++) setTimeout(() => fire(k), k * 180);
  }
  _playAttackAnim(c, onHit) {
    const C = c.clips, def = c.def; const clip = def.rig === 'human' ? (C[def.attack] || C.claw) : C.attack;
    c.anim.playAction(clip, { mask: def.rig === 'human' ? C.masks.upper : null, speed: def.attackSpeed || 1, fadeIn: 0.08, fadeOut: 0.2, onEvent: (n) => { if (n === 'hit' && onHit) onHit(); } });
  }
  // procura cobertura: ponto atrás de árvore/rocha/parede em relação ao jogador
  _takeCover(c, reload) {
    const g = this.game, P = g.player, ph = g.physics; let best = null, bs = Infinity;
    for (const k of ph.query(c.pos[0], c.pos[2], 14)) {
      if (k.ghost || k.dyn || k.camOnly || k.y1 - k.y0 < 1.2) continue; const kr = k.type === 'cyl' ? k.r : Math.max(k.hx, k.hz);
      const ax = k.x - P.pos[0], az = k.z - P.pos[2], al = Math.hypot(ax, az) || 1; const pt = [k.x + ax / al * (kr + 0.9), k.z + az / al * (kr + 0.9)];
      const dme = Math.hypot(pt[0] - c.pos[0], pt[1] - c.pos[2]), dp = Math.hypot(pt[0] - P.pos[0], pt[1] - P.pos[2]); if (dp < 6 || dme > 16) continue;
      const sc = dme + (dp < 10 ? 6 : 0); if (sc < bs) { bs = sc; best = pt; }
    }
    if (!best) { const a = Math.atan2(c.pos[0] - P.pos[0], c.pos[2] - P.pos[2]); best = [c.pos[0] + Math.sin(a) * 8, c.pos[2] + Math.cos(a) * 8]; }
    c.state = 'cover'; c.coverPt = best; c.inCover = false; c.timer = 1.5 + Math.random();
    c.reloaded = !reload; c.reloadLeft = reload ? c.def.reloadT : 0;
    if (reload) { g.audio.play('magOut', { vol: clamp(1 - Math.hypot(c.pos[0] - P.pos[0], c.pos[2] - P.pos[2]) / 30, 0.1, 0.8) }); if (c.clips.reloadRifle) c.anim.playAction(c.clips.reloadRifle, { mask: c.clips.masks.upper, speed: c.clips.reloadRifle.duration / c.def.reloadT, fadeIn: 0.1, fadeOut: 0.2 }); }
  }
  // só investe com caminho livre de rochas e prédios (árvores e construções ele derruba)
  _chargeClear(c, yaw, dist) {
    const g = this.game, r = c.def.radius * c.def.scale * 0.8, sx = Math.sin(yaw), sz = Math.cos(yaw);
    for (let t = 1.5; t < dist; t += 1) { const x = c.pos[0] + sx * t, z = c.pos[2] + sz * t;
      if (g.world.height(x, z) < WATER + 0.4) return false;
      for (const k of g.physics.query(x, z, r + 0.5)) { if (k.ghost || k.dyn || k.camOnly || k.tree || k.piece) continue; if (k.y1 < c.pos[1] + 0.5 || k.y0 > c.pos[1] + 1.5) continue; if (g.physics.insideXZ(k, x, z, r)) return false; } }
    return true;
  }
  // investida: derruba árvores e destrói construções no caminho
  _smash(c) {
    const g = this.game; const r = c.def.radius * c.def.scale + 0.6; const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    const px = c.pos[0] + fx * r * 0.8, pz = c.pos[2] + fz * r * 0.8;
    for (const k of g.physics.query(px, pz, r)) {
      if (k.ghost || k.dyn || !g.physics.insideXZ(k, px, pz, r * 0.6)) continue;
      if (k.tree && !k.tree.felled) { g._fellTree(k.tree, c.yaw); g.cam.shake = Math.max(g.cam.shake, 0.3); g.audio.play('rockbreak', { vol: 0.8 }); }
      else if (k.piece && g.build.pieces.includes(k.piece)) { const pc = k.piece; g.build.remove(pc, false); g.fx.burst([pc.x, pc.y + 1, pc.z], 30, [0.5, 0.38, 0.25], 5, 0.9, 0.08); g.audio.play('rockbreak', { vol: 1 }); g.ui.toast(`💥 ${c.def.name} destruiu sua construção!`, 'warn'); }
    }
  }
  _attack(c) {
    const g = this.game; c.attackCd = 1.3 + Math.random() * 0.6 / (c.def.attackSpeed || 1);
    g.audio.play(c.def.robot ? 'servo' : 'growl', { vol: 0.7 });
    this._playAttackAnim(c, () => {
      if (c.dead) return; const P = g.player; const d = Math.hypot(c.pos[0] - P.pos[0], c.pos[2] - P.pos[2]);
      const ang = Math.abs(angleDiff(c.yaw, Math.atan2(P.pos[0] - c.pos[0], P.pos[2] - c.pos[2])));
      if (d < c.def.range * Math.max(1, c.def.scale * 0.8) + 0.6 && ang < 1.1 && Math.abs(P.pos[1] - c.pos[1]) < 1.8 && this._los(c)) { const landed = g.playerHit(c.def.dmg, c, c.def.drill ? { pierce: true } : null); if (c.def.scale > 1.4) g.knockback(c.yaw, 5); if (landed && g.addStatus) { if (c.def.poison && Math.random() < 0.6) g.addStatus('poison', c.def.poison); if (c.def.drill || c.kind === 'tiger' || c.kind === 'hunter') g.addStatus('bleed', c.def.drill ? 14 : 8); } }
      else g.audio.play('swing', { at: c.pos });
    });
  }
  damage(c, dmg, fromYaw, kind) {
    { const g0 = this.game, P0 = g0.player.pos; if (!['npc', 'robot', 'fome', 'gas', 'queda', 'raio', 'tree'].includes(kind) && ((kind !== 'explosion' && kind !== 'fire') || Math.hypot(P0[0] - c.pos[0], P0[2] - c.pos[2]) < 60)) c._plHitT = g0.env.elapsed; } /* XP só para morte causada pelo jogador */
    if (c.net) { if (this.game.net) this.game.net.onDamage(c, dmg, fromYaw, kind); return; }
    if (c.dead || c.def.invuln) return; const g = this.game;
    if (c.def.robot && !c.def.heavyArmor && !kind && dmg > 0) dmg *= c.def.bulletRes ?? (c.def.scale >= 1.6 || (c.def.hp || 0) >= 200 ? 0.4 : 0.6); /* robôs aguentam bala (os grandes mais) */
    if (c.kind === 'tiger' && (c.dodgeCd || 0) <= 0) { c.dodgeT = c.dodgeT0 = 0.55; c.dodgeDir = Math.random() < 0.5 ? 1 : -1; c.dodgeCd = 1.4; } /* levou tiro: pula para o lado */
    if (c.def.heavyArmor) { // mecha: só C4 (3), foguete (2) ou granada de fragmentação (14) o derrubam
      const per = { c4: c.def.hp + 1, rocket: c.def.hp / 2 + 0.5, grenade: c.def.hp / 14 + 0.05 }[kind] || Math.min(dmg * 0.2, 10); /* sentinela: a mais resistente a bala; cai com 1 C4 */
      if (!per) { g.fx.burst([c.pos[0], c.pos[1] + 2.5, c.pos[2]], 6, [3, 2.2, 1], 4, 0.2, 0.03, 6); g.audio.play('metalHit', { at: c.pos, vol: 0.6 }); if (!this._armorTip || g.env.elapsed - this._armorTip > 8) { this._armorTip = g.env.elapsed; g.ui.toast('🛡 Blindagem pesada! Bala quase não faz dano: 1 C4, 2 foguetes ou 14 granadas derrubam a sentinela.', 'warn'); }
        if (c.state === 'wander' || c.state === 'search' || c.state === 'return') { c.state = 'chase'; c.lastSeen = [g.player.pos[0], g.player.pos[2]]; } if (c.kind === 'mecha' && (c.mortarCd || 0) <= 0 && Math.hypot(g.player.pos[0] - c.pos[0], g.player.pos[2] - c.pos[2]) > 30) { c.mortarPend = true; c.state = 'mortar'; c.timer = 1.4; c.mortarAt = null; } return; }
      dmg = per; }
    // humano desmaiado levando mais dano: é finalizado (bruços, mexe os braços, poça de sangue)
    if (c.npc && c.fainted > 0) { c.hp = 0; c.fainted = 0; c.dead = true; c.anim.action = null; c.deathClip = c.clips.finish; c.anim.play(c.clips.finish, 0.05); c.deadTime = 0; c.vy = 0; g.audio.play('hit', { at: c.pos }); g.audio.play('enemyDie', { vol: 0.9 }); g.addBloodPool && g.addBloodPool(c.pos[0], c.pos[2], c.yaw); g.onCreatureKilled(c); return; }
    if (c.convoy && g.convoys) g.convoys.onHurt(c);
    c.hp -= dmg; const beast = !c.def.robot && !c.npc && !c.def.human; g.audio.play(c.def.robot ? 'metalHit' : beast ? 'acerto_animal' : 'hit', c.npc || beast ? { at: c.pos, vol: beast ? 1.0 : undefined } : undefined); // animal: som de bala acertando o bicho
    // tiro que tira 70% da vida total sem matar: desmaia de peito no chão
    if (c.npc && !c.mount && c.hp > 0 && dmg >= c.def.hp * 0.7) { c.fainted = 20 + Math.random() * 10; c.target = null; c.anim.action = null; c.anim.play(c.clips.faint, 0.1); g.audio.play('groan', { at: c.pos, f0: c.voice || 150 }); g.fx.burst([c.pos[0], c.pos[1] + 0.8, c.pos[2]], 14, [0.6, 0.05, 0.05], 3, 0.6); return; }
    if (c.npc && kind !== 'robot' && kind !== 'npc' && c.hp > 0) { c.target = 'player'; c.lostT = 0; if ((c.shoutCd || 0) <= 0) { c.shoutCd = 5; g.audio.play('groan', { at: c.pos, f0: c.voice || 150 }); } }
    const hp = [c.pos[0], c.pos[1] + 0.8 * c.def.scale, c.pos[2]];
    if (c.def.robot) { g.fx.burst(hp, 12, [1, 0.75, 0.3], 4, 0.35, 0.04); g.fx.burst(hp, 6, [0.35, 0.35, 0.38], 2, 0.6, 0.06); } else g.fx.burst(hp, 14, [0.6, 0.05, 0.05], 3, 0.6);
    const kb = 0.35 / Math.max(1, c.def.scale); c.pos[0] += Math.sin(fromYaw) * kb; c.pos[2] += Math.cos(fromYaw) * kb;
    // levou tiro/golpe do jogador: perto (≤ 30 m) vem direto em você; longe fica alerta procurando em volta de onde veio
    if (c.hp > 0 && kind !== 'npc' && kind !== 'robot' && !c.mount && !(c.fainted > 0) && (c.def.hostile || c.def.robot || c.npc || c.def.retaliate) && !g.player.dead) { const P = g.player.pos, dP = Math.hypot(P[0] - c.pos[0], P[2] - c.pos[2]);
      if (dP <= 30) { c.lastSeen = [P[0], P[2]]; c.seenT = 0; if (c.npc) { c.target = 'player'; c.lostT = 0; } else if (c.def.ai !== 'sentinel' && c.state !== 'attack') { c.state = 'chase'; c.alertT = 0; } }
      else { if (c.kind === 'mecha' && (c.mortarCd || 0) <= 0) c.mortarPend = true; /* sentinela atingida de longe: vira e manda o morteiro */ const e = Math.min(18, dP * 0.25), a = Math.random() * 6.283; c.lastSeen = [P[0] + Math.cos(a) * e, P[2] + Math.sin(a) * e]; if (c.npc) { c.target = null; c.lostT = 0; } c.state = 'search'; c.timer = 14 + Math.random() * 6; c.goal = null; } }
    c.alerted = 10; if (c.hive && c.hp > 0) c.hive.angry = Math.max(c.hive.angry || 0, 20); // abelha ferida: a colmeia toda revida
    if (c.hp <= 0) { c.dead = true; c.anim.action = null; c.anim.play(c.clips.die, 0.1); c.deadTime = 0; c.vy = 0; g.audio.play(c.def.robot ? 'robotDie' : 'enemyDie', { vol: 0.9 }); if (c.hive) { c.hive.killed = (c.hive.killed || 0) + 1; c.hive.angry = Math.max(c.hive.angry || 0, 15); } g.onCreatureKilled(c); return; }
    if (c.def.retaliate) { c.angry = 25; if (c.def.ai === 'flyer') for (const o of this.list) if (o !== c && o.kind === c.kind && !o.dead && Math.hypot(o.pos[0] - c.pos[0], o.pos[2] - c.pos[2]) < 45) o.angry = 20; } // o bando revida junto
    if (c.npc) { if (c.hp > 0 && (!c.anim.busy)) c.anim.playAction(c.clips.hit, { mask: c.clips.masks.upper, fadeIn: 0.04, fadeOut: 0.15 }); return; }
    if (c.mortarPend && c.hp > 0 && c.state !== 'mortar') { c.state = 'mortar'; c.timer = 1.4; c.mortarAt = null; return; }
    if (['charge', 'firing', 'spinup', 'roar', 'antBurrow', 'mortar'].includes(c.state)) return; // ações pesadas não são interrompidas (formiga fugindo pela terra também)
    if (!c.anim.busy || (c.anim.action && c.anim.action.clip === c.clips.aim)) c.anim.playAction(c.clips.hit, { mask: c.def.rig === 'human' ? c.clips.masks.upper : null, fadeIn: 0.04, fadeOut: 0.15 });
    if (c.state === 'dive') { c.state = 'climb'; c.timer = 1.2; c.diveCd = 3; }
    else if (c.def.ai === 'sentinel') c.state = 'alarm';
    else { c.state = c.def.flee ? 'flee' : 'chase'; c.timer = c.def.flee ? 8 : 6; }
  }
  _matrices(c) { if (c.crawl && !c.dead) { const sc = c.def.scale || 1, q = quat.mul(quat.fromEuler(0, c.yaw, 0), quat.fromEuler(1.32 + Math.sin(c.crPh || 0) * 0.05, 0, 0)); mat4.fromTRS(c.model, [c.pos[0], c.pos[1] + 0.16 * sc, c.pos[2]], q, [sc, sc, sc]); return; } /* sem pernas: deitado, se arrastando */ mat4.fromTRS(c.model, c.hidden ? [c.pos[0], c.pos[1] - 0.14 * c.def.scale, c.pos[2]] : c.hopY ? [c.pos[0], c.pos[1] + c.hopY, c.pos[2]] : c.pos, quat.fromEuler(0, c.yaw, 0), [c.def.scale, c.def.scale, c.def.scale]); }
}
