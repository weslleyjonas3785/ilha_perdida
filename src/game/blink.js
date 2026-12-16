// Olhos dos personagens (jogador, NPCs e corpos): piscam de tempos em tempos e ficam fechados quando morrem.
// Pálpebras (cor da pele) desenhadas por cima dos olhos do personagem chibi, presas ao osso da cabeça.
import { mat4 } from '../engine/math.js';
import { MeshBuilder, M, hex } from '../engine/mesh.js';
const CHIBI = new Set(['bandit', 'milsoldier', 'porter', 'survivor', 'civarmed', 'arthur', 'helena', 'merchant', 'avatar']);
// olho no espaço do modelo (cabeça escalada 1,1× em volta de (0; 1,56; 0) no chibi)
const LID = [0.0473, 1.7115, 0.1368], LID_S = [0.06, 0.054, 0.008];
export class Blink {
  constructor(g) { this.g = g; this.key = 'blink'; const mb = new MeshBuilder(); const c = hex(0xe2ae88); mb.setColor(c, 0.85); mb.box(M(0, 0, 0), 1, 1, 1, c); this.mesh = g.renderer.createMesh(mb.build()); this._m = mat4.create(); this._lidM = new Map(); }
  // pálpebra arredondada na cor da pele de cada personagem (uma malha por tom)
  lidMesh(sk, k) { const key = sk.map((v) => Math.round(v * 255)).join(',') + (k || ''); let m = this._lidM.get(key); if (!m) { const c = sk.map((v) => v * (k || 0.84)), mw = new MeshBuilder(); mw.setColor(c, 0.85); mw.sphere(M(0, 0, 0), 0.5, 10, 7, c, 1); m = this.g.renderer.createMesh(mw.build()); this._lidM.set(key, m); } return m; }
  closed(o, dead) { if (dead) return true; const t = this.g.env.elapsed; if (o._blinkAt === undefined) o._blinkAt = t + 1 + Math.random() * 4; if (t > o._blinkAt + 0.14) o._blinkAt = t + 2.2 + Math.random() * 4.5; return t >= o._blinkAt; }
  lids(items, model, world, skel, tint, mesh) { const I = skel && skel.index; if (!I || I.head === undefined || !world || !world[I.head]) return; const Mh = mat4.mul(this._m, model, world[I.head]); mat4.mul(Mh, Mh, skel.invBind.subarray(I.head * 16, I.head * 16 + 16));
    const E = mesh && mesh.data && mesh.data.eyes; if (E) { const p = mat4.transformPoint(Mh, E.p), sk = E.skin; for (const sd of [-1, 1]) items.push({ mesh: this.lidMesh(sk, E.k), model: mat4.mul(mat4.create(), Mh, mat4.compose([sd * E.p[0], E.p[1], E.p[2] - E.s[2] * 0.3], 0, E.s)), shadow: false, sphere: [p[0], p[1], p[2], 0.3] }); return; } /* modelos novos (mulher/Tom): pálpebra no lugar do olho de cada um */
    const p = mat4.transformPoint(Mh, [0, LID[1], 0]); for (const sd of [-1, 1]) items.push({ mesh: this.mesh, model: mat4.mul(mat4.create(), Mh, mat4.compose([sd * LID[0], LID[1], LID[2]], 0, LID_S)), tint, shadow: false, sphere: [p[0], p[1], p[2], 0.3] }); }
  render(items, eye) { const g = this.g, P = g.player;
    if (P && P.anim && P.anim.world && P.alpha > 0.3 && !(g.cam && g.cam.scopeT > 0.5) && g.playerAssets && g.playerAssets.skel && this.closed(P, P.dead || P.sleeping || P.fainted > 0)) this.lids(items, P.model, P.anim.world, g.playerAssets.skel, undefined, g.playerAssets.mesh);
    for (const c of g.creatures.list) { if (!(c.npc || c.playerBody || CHIBI.has(c.kind)) || !c.anim || !c.skel) continue; if (Math.hypot(c.pos[0] - eye[0], c.pos[2] - eye[2]) > 28) continue;
      if (this.closed(c, c.dead || c.playerBody)) this.lids(items, c.model, c.anim.world, c.skel, undefined, c.mesh); } }
}
