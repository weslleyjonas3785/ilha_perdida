// Desmembramento ("gore"): tiro forte no braço, na perna ou na cabeça de um NPC ou androide (esqueleto humano) pode arrancar a parte.
//  • chance: sniper 25% (titânio 45%), Barrett 60%; fuzis/pistolas de calibre alto 6% (titânio 15%). Só os tiros do jogador.
//  • robô: o toco solta faísca; sem perna pula na outra; sem o braço direito perde a arma (passa a bater); sem cabeça cai morto.
//  • NPC: sangra, cai gritando, amarra o toco (torniquete) e volta a atirar (sem perna atira agachado, parado).
//  • a parte arrancada voa com física (pedaço do próprio modelo) e fica no chão.
//  • sniper/Barrett que vai arrancar: câmera lenta seguindo a bala até o alvo, mostra a parte voando e volta (só para quem atirou).
//  • multiplayer: 'gore' vai para o dono das criaturas, que repassa a todos; os bits das partes perdidas vão na linha de cada criatura.
import { mat4, quat } from '../engine/math.js';
import { MeshBuilder } from '../engine/mesh.js';
import { GUNS } from './weapons.js';

export const PARTS = { legL: ['thighL', 'shinL', 'footL'], legR: ['thighR', 'shinR', 'footR'], armL: ['upperArmL', 'foreArmL', 'handL'], armR: ['upperArmR', 'foreArmR', 'handR'], head: ['head'] };
export const PART_BIT = { legL: 32, legR: 64, armL: 128, armR: 256, head: 512 };
export const GORE_MASK = 32 | 64 | 128 | 256 | 512;
const NAME = { legL: 'a perna', legR: 'a perna', armL: 'o braço', armR: 'o braço', head: 'a cabeça' };
export function partOf(bone) { if (!bone) return null; if (bone === 'head') return 'head'; let m = /^(thigh|shin|foot)([LR])$/.exec(bone); if (m) return 'leg' + m[2]; m = /^(upperArm|foreArm|hand)([LR])$/.exec(bone); if (m) return 'arm' + m[2]; return null; }
export function canSever(c) { return !!(c && c.skel && c.skel.index && c.skel.index.thighL !== undefined && c.skel.index.upperArmL !== undefined && c.kind !== 'mecha' && !c.def.heavyArmor && !c.avatar && !c.def.invuln && (c.def.robot || c.def.human || c.npc)); }
export function severChance(a) {
  if (!a || !a.mine || a.arrow || a.boom || !a.gid) return 0; const G = GUNS[a.gid]; if (!G) return 0;
  if (a.gid === 'barrett') return 0.92; /* Barrett: quase sempre arranca */ if (G.model === 'sniper') return a.ti ? 0.45 : 0.25; return (G.dmg || 0) >= 40 || a.ti ? (a.ti ? 0.15 : 0.06) : 0;
}
export const isSniperShot = (a) => !!(a && a.gid && (a.gid === 'barrett' || (GUNS[a.gid] && GUNS[a.gid].model === 'sniper')));

function bulletMesh() { const mb = new MeshBuilder(); const L = 0.06, R = 0.009, n = 8, br = [0.78, 0.6, 0.25], tip = [0.55, 0.42, 0.3];
  const ring = (z, r) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.283) * r, Math.sin(i / n * 6.283) * r, z]);
  const a = ring(-L, R), b = ring(L * 0.3, R), t = [0, 0, L], e = [0, 0, -L];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; mb.setColor(br, 0.25); mb.flatTri(a[i], b[i], b[j], br); mb.flatTri(a[i], b[j], a[j], br); mb.flatTri(e, a[j], a[i], br); mb.setColor(tip, 0.25); mb.flatTri(b[i], t, b[j], tip); }
  return mb.build(); }
function blobMesh(col, flex) { const mb = new MeshBuilder(); const n = 7, rings = 3, P = [];
  for (let i = 0; i <= rings; i++) { const ph = i / rings * Math.PI, row = []; for (let j = 0; j < n; j++) { const th = j / n * 6.283, w = 0.75 + Math.random() * 0.5; row.push([Math.sin(ph) * Math.cos(th) * w, Math.cos(ph) * w, Math.sin(ph) * Math.sin(th) * w]); } P.push(row); }
  mb.setColor(col, flex); for (let i = 0; i < rings; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; mb.flatTri(P[i][j], P[i + 1][j], P[i + 1][k], col); mb.flatTri(P[i][j], P[i + 1][k], P[i][k], col); } return mb.build(); }
const qAxis = (ax, ang) => { const s = Math.sin(ang / 2), l = Math.hypot(...ax) || 1; return [ax[0] / l * s, ax[1] / l * s, ax[2] / l * s, Math.cos(ang / 2)]; };
const wpos = (c, bi) => { const W = c.anim.world[bi]; return mat4.transformPoint(c.model, [W[12], W[13], W[14]]); };

export class Gore {
  constructor(g) { this.g = g; this.gibs = []; this.kc = null; }
  _meshes() { if (this._M) return this._M; const R = this.g.renderer; return (this._M = { blood: R.createMesh(blobMesh([0.42, 0.015, 0.015], 0.15)), meat: R.createMesh(blobMesh([0.55, 0.08, 0.07], 0.5)), metal: R.createMesh(blobMesh([0.13, 0.13, 0.14], 0.45)), oil: R.createMesh(blobMesh([0.05, 0.04, 0.04], 0.1)) }); }
  // mancha de sangue presa ao osso (o corpo fica melado de vermelho onde pegou)
  stain(c, worldP, n = 3, size = 0.07) { if (!c || c.def.robot || !c.skel || !c.anim) return; const sk = c.skel; let bi = 0, bd = 1e9;
    for (let i = 0; i < sk.bones.length; i++) { if (c.lostSet && c.lostSet.has(i)) continue; const q = wpos(c, i), d = Math.hypot(q[0] - worldP[0], q[1] - worldP[1], q[2] - worldP[2]); if (d < bd) { bd = d; bi = i; } }
    const inv = mat4.invert(mat4.create(), mat4.mul(mat4.create(), c.model, c.anim.world[bi])); const l = mat4.transformPoint(inv, worldP); const sc = c.def.scale || 1;
    c.stains = c.stains || []; for (let k = 0; k < n; k++) c.stains.push({ bi, l: [l[0] + (Math.random() - 0.5) * 0.12 / sc, l[1] + (Math.random() - 0.5) * 0.12 / sc, l[2] + (Math.random() - 0.5) * 0.12 / sc], s: size * (0.6 + Math.random() * 0.7) / sc, r: Math.random() * 6 });
    if (c.stains.length > 40) c.stains.splice(0, c.stains.length - 40); }
  // sangue no chão espalhado
  splash(p, n = 4, R = 1.6) { const g = this.g; if (!g.addBloodPool) return; for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, d = Math.random() * R; g.addBloodPool(p[0] + Math.sin(a) * d, p[2] + Math.cos(a) * d, Math.random() * 6.28); } }
  // pedaços soltos (carne ou lata) voando
  chunks(p, n, robot, force = 7) { const M = this._meshes(); for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, sp = force * (0.5 + Math.random());
      this.gibs.push({ plain: robot ? (Math.random() < 0.3 ? M.oil : M.metal) : M.meat, sz: (robot ? 0.07 : 0.06) + Math.random() * 0.07, p0: p.slice(), p: [p[0], p[1] + 0.3, p[2]], v: [Math.sin(a) * sp, 3 + Math.random() * 5, Math.cos(a) * sp], q: [0, 0, 0, 1], ax: [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5], w: 10 + Math.random() * 14, life: 60, rest: false, robot, emit: 0, scale: 0.3 }); }
    while (this.gibs.length > 48) this.gibs.shift(); }
  // explosão (granada, C4, foguete): arranca as partes perto do estouro; perto demais espalha o corpo
  blast(c, p, R, dmg) { if (!canSever(c) || !(dmg > 0)) return; const parts = Object.keys(PARTS); const out = [];
    for (const k of parts) { if ((c.lost || 0) & PART_BIT[k]) continue; const bi = c.skel.index[PARTS[k][PARTS[k].length > 1 ? 1 : 0]]; if (bi === undefined) continue; const q = wpos(c, bi); const d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      const pd = dmg * Math.max(0, 1 - d / R) * (c.def.robot ? 0.8 : 1); const ch = Math.min(0.9, Math.max(0, (pd - 35) / 120)) * (k === 'head' ? 0.6 : 1); if (Math.random() < ch) out.push([k, q]); }
    const close = Math.hypot(c.pos[0] - p[0], c.pos[2] - p[2]) < R * 0.45 && dmg > 80;
    for (const [k, q] of out.slice(0, close ? 4 : 2)) { const d = [q[0] - p[0], 0, q[2] - p[2]]; this.sever(c, k, d); }
    if (out.length || close) { const body = [c.pos[0], c.pos[1] + 0.9 * (c.def.scale || 1), c.pos[2]]; this.chunks(body, (close ? 6 : 2) + Math.floor(Math.random() * 3), !!c.def.robot, close ? 9 : 6);
      if (!c.def.robot) { this.splash(c.pos, close ? 9 : 4, close ? 4.5 : 2.2); this.stain(c, body, 6, 0.09); this.g.fx.burst(body, 40, [0.5, 0.03, 0.03], 6, 1, 0.06); } else this.g.fx.burst(body, 30, [3, 2.2, 1], 7, 0.5, 0.03, 6); } }
  // ---------- desmembrar ----------
  // local=true: fui eu (ou o dono) que causei → avisa a rede. quiet: só aplica (entrou no jogo depois), sem efeitos nem pedaço voando
  sever(c, part, dir, local = true, quiet = false) {
    const g = this.g; if (!c || !PARTS[part] || !canSever(c)) return false; c.lost = c.lost || 0; if (c.lost & PART_BIT[part]) return false;
    const I = c.skel.index; const root = I[PARTS[part][0]]; if (root === undefined) return false;
    const robot = !!c.def.robot, p = wpos(c, root);
    if (!quiet) this._gib(c, part, dir || [Math.sin(c.yaw + Math.PI), 0, Math.cos(c.yaw + Math.PI)]);
    c.lost |= PART_BIT[part]; c.lostBones = this._lostBones(c); c.lostSet = new Set(c.lostBones.map((x) => x[0])); if (!robot && !quiet) this.stain(c, p, 7, 0.085); /* o toco e o corpo em volta ficam melados de sangue */
    if (!quiet) { g.cam && Math.hypot(p[0] - g.cam.eye[0], p[2] - g.cam.eye[2]) < 20 && (g.cam.shake = Math.max(g.cam.shake, 0.12));
      if (robot) { g.fx.burst(p, 26, [3, 2.2, 1], 6, 0.5, 0.03, 6); g.audio.play('metalHit', { at: p, max: 90 }); g.audio.play('zap', { at: p, max: 60, vol: 0.8 }); }
      else { g.fx.burst(p, 50, [0.55, 0.03, 0.03], 5, 1.0, 0.055); g.audio.play('splat', { at: p, max: 60 }); this.splash(c.pos, 3, 1.4); const D = dir || [0, 0, 1], L = Math.hypot(D[0], D[2]) || 1; for (let k = 1; k <= 3; k++) g.addBloodPool && g.addBloodPool(c.pos[0] + D[0] / L * k * 0.9, c.pos[2] + D[2] / L * k * 0.9, Math.random() * 6.28); } }
    if (part === 'legL' || part === 'legR') c.legLost = true; if ((c.lost & PART_BIT.legL) && (c.lost & PART_BIT.legR)) c.crawl = true; /* sem as duas pernas: se arrasta com os braços */
    if (part === 'armR' && robot && c.def.shoot) c.noGun = true;
    if (part.startsWith('arm')) c.armLost = true;
    const owner = !c.net && !c.netProxy;
    if (owner && !c.dead) {
      if (part === 'head') this.g.creatures.damage(c, (c.hp || 1) + 9999, c.yaw, 'gore'); // sem cabeça: cai
      else if (!robot && c.npc) { c.gore = { ph: 'down', t: 1.9 + Math.random() * 0.6, part }; c.target = c.target || 'player'; c.anim.action = null; c.anim.play(c.clips.faint || c.clips.fall, 0.08); g.audio.play('groan', { at: c.pos, f0: (c.voice || 150) * 1.35, vol: 1, max: 70 }); g.audio.play('shout', { at: c.pos, f0: (c.voice || 150) * 1.5, vol: 1, max: 80 }); }
    }
    if (local && g.net && g.net.active) g.net.send({ ...(g.net.host ? { to: 'all' } : {}), t: 'gore', nid: c.netProxy ? c.nid : c.uid, part, d: dir ? [+dir[0].toFixed(2), +dir[1].toFixed(2), +dir[2].toFixed(2)] : null });
    if (!quiet && local && !c.dead) g.ui && g.ui.toast && Math.random() < 0.5 && 0;
    return true;
  }
  _lostBones(c) { const sk = c.skel, set = new Set(), roots = []; for (const [k, b] of Object.entries(PART_BIT)) if (c.lost & b) { const i = sk.index[PARTS[k][0]]; if (i !== undefined) roots.push(i); }
    const isUnder = (i, r) => { for (let q = i; q >= 0; q = sk.bones[q].parent) if (q === r) return true; return false; };
    const out = []; for (let i = 0; i < sk.bones.length; i++) for (const r of roots) if (isUnder(i, r)) { set.add(i); out.push([i, r]); break; } return out; }
  // mensagem da rede: o dono aplica e repassa; os outros só aplicam
  onNet(o) { const g = this.g; const c = g.net.host ? g.creatures.list.find((q) => q.uid === o.nid && !q.netProxy) : g.net.proxies && g.net.proxies.get(o.nid); if (!c) return;
    const done = this.sever(c, o.part, o.d, false); if (g.net.host && done) g.net.send({ to: 'all', t: 'gore', nid: c.uid, part: o.part, d: o.d }); }
  // linha de criaturas da rede: bits das partes perdidas (quem entrou depois vê o corpo já sem a parte)
  syncBits(c, flags) { const want = flags & GORE_MASK; if (!want || ((c.lost || 0) & want) === want) return; for (const [k, b] of Object.entries(PART_BIT)) if ((want & b) && !((c.lost || 0) & b)) this.sever(c, k, null, false, true); }
  // ---------- antes de desenhar: some com os ossos perdidos (encolhe no toco) ----------
  fix(c) { if (!c.lostBones || !c.lostBones.length) return; const M = c.anim.boneMats, W = c.anim.world;
    for (const [i, r] of c.lostBones) { const R = W[r], o = i * 16; for (let k = 0; k < 12; k++) M[o + k] = 0; M[o + 12] = R[12]; M[o + 13] = R[13]; M[o + 14] = R[14]; M[o + 15] = 1; } }
  // ---------- pedaço arrancado voando ----------
  _gib(c, part, dir) { const g = this.g, sk = c.skel, I = sk.index, root = I[PARTS[part][0]]; const keep = new Set(); for (let i = 0; i < sk.bones.length; i++) { for (let q = i; q >= 0; q = sk.bones[q].parent) if (q === root) { keep.add(i); break; } }
    const bones = new Float32Array(c.anim.boneMats); const R = c.anim.world[root]; for (let i = 0; i < sk.bones.length; i++) if (!keep.has(i)) { const o = i * 16; for (let k = 0; k < 12; k++) bones[o + k] = 0; bones[o + 12] = R[12]; bones[o + 13] = R[13]; bones[o + 14] = R[14]; bones[o + 15] = 1; }
    if (c.lostBones) for (const [i, r] of c.lostBones) { const RR = c.anim.world[r], o = i * 16; for (let k = 0; k < 12; k++) bones[o + k] = 0; bones[o + 12] = RR[12]; bones[o + 13] = RR[13]; bones[o + 14] = RR[14]; bones[o + 15] = 1; }
    const p0 = wpos(c, root); const L = Math.hypot(dir[0], dir[2]) || 1; const sp = 4 + Math.random() * 3;
    this.gibs.push({ mesh: c.mesh, bones, base: new Float32Array(c.model), p0, p: p0.slice(), v: [dir[0] / L * sp + (Math.random() - 0.5) * 1.5, 3 + Math.random() * 2.5, dir[2] / L * sp + (Math.random() - 0.5) * 1.5], q: [0, 0, 0, 1], ax: [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5], w: 8 + Math.random() * 10, life: c.def.robot ? 900 : 180, rest: false, robot: !!c.def.robot, emit: 0, scale: c.def.scale || 1, tex: c.tex, head: part === 'head' });
    if (this.gibs.length > 40) this.gibs.shift(); } /* pedaço de robô fica no chão por 15 min */
  // ---------- por quadro ----------
  update(dt) { const g = this.g, w = g.world;
    for (const G of this.gibs) { G.life -= dt; if (!G.rest) { G.v[1] -= 9.8 * dt; for (let k = 0; k < 3; k++) G.p[k] += G.v[k] * dt; G.q = quat.normalize(quat.mul(qAxis(G.ax, G.w * dt), G.q));
        const gy = (g.physics ? g.physics.ground(G.p[0], G.p[2], 0.1, G.p[1] + 0.5, 3)[0] : w.height(G.p[0], G.p[2])) + 0.06; if (G.p[1] < gy) { G.p[1] = gy; if (Math.abs(G.v[1]) > 2) { G.v[1] *= -0.3; G.v[0] *= 0.55; G.v[2] *= 0.55; G.w *= 0.5; g.audio.play(G.robot ? 'metalHit' : 'thud', { at: G.p, max: 40, vol: 0.5 }); if (!G.robot) g.addBloodPool && g.addBloodPool(G.p[0], G.p[2], Math.random() * 6.28); } else { G.rest = true; } } }
      G.emit -= dt; if (G.emit <= 0 && G.life > 100) { G.emit = G.rest ? 0.4 : 0.05; if (G.robot) g.fx.burst(G.p, 2, [3, 2.2, 1], 2, 0.3, 0.02, 6); else g.fx.parts.push({ p: G.p.slice(), v: [0, -0.3, 0], life: 0.6, max: 0.6, col: [0.5, 0.03, 0.03], size: 0.05, grav: 9 }); } }
    this.gibs = this.gibs.filter((G) => G.life > 0);
    // tocos: faísca (robô) ou sangue (humano)
    for (const c of g.creatures.list) { if (!c.lostBones || !c.lostBones.length) continue; c._stumpT = (c._stumpT || 0) - dt; if (c._stumpT > 0) continue; const E = g.cam && g.cam.eye; if (E && Math.hypot(c.pos[0] - E[0], c.pos[2] - E[2]) > 60) continue;
      const tq = c.gore && c.gore.ph === 'fight'; c._stumpT = c.def.robot ? 0.12 + Math.random() * 0.5 : c.dead ? 0.6 : tq ? 0.5 : 0.07;
      const roots = new Set(c.lostBones.map(([, r]) => r)); for (const r of roots) { const p = wpos(c, r); if (c.def.robot) { if (Math.random() < 0.7) g.fx.burst(p, 4 + Math.floor(Math.random() * 6), [3, 2.2, 1], 3.5, 0.35, 0.025, 6); if (Math.random() < 0.08) g.audio.play('zap', { at: p, max: 30, vol: 0.4 }); }
        else if (!c.dead || (c.deadTime || 0) < 20) g.fx.parts.push({ p, v: [(Math.random() - 0.5) * 0.6, 0.4, (Math.random() - 0.5) * 0.6], life: 0.7, max: 0.7, col: [0.5, 0.03, 0.03], size: 0.045, grav: 9 }); } }
  }
  render(items, eye) { const M = this._meshes();
    for (const c of this.g.creatures.list) { if (!c.stains || !c.stains.length || Math.hypot(c.pos[0] - eye[0], c.pos[2] - eye[2]) > 60) continue; const W = c.anim.world;
      for (const st of c.stains) { if (c.lostSet && c.lostSet.has(st.bi) || !W[st.bi]) continue; const m = mat4.mul(mat4.create(), mat4.mul(mat4.create(), c.model, W[st.bi]), mat4.fromTRS(mat4.create(), st.l, quat.fromEuler(st.r, st.r * 0.7, 0), [st.s, st.s * 0.55, st.s])); items.push({ mesh: M.blood, model: m, sphere: [c.pos[0], c.pos[1] + 1, c.pos[2], 2], shadow: false }); } }
    for (const G of this.gibs) { if (Math.hypot(G.p[0] - eye[0], G.p[2] - eye[2]) > 120) continue;
      if (G.plain) { items.push({ mesh: G.plain, model: mat4.fromTRS(mat4.create(), G.p, G.q, [G.sz, G.sz * 0.8, G.sz]), sphere: [G.p[0], G.p[1], G.p[2], 0.5], shadow: false }); continue; }
      if (!G.robot) items.push({ mesh: M.blood, model: mat4.fromTRS(mat4.create(), G.p, G.q, [0.075 * G.scale, 0.05 * G.scale, 0.075 * G.scale]), sphere: [G.p[0], G.p[1], G.p[2], 0.5], shadow: false }); /* ponta cortada vermelha */
      const m = mat4.mul(mat4.create(), mat4.fromTRS(mat4.create(), G.p, G.q, [1, 1, 1]), mat4.mul(mat4.create(), mat4.fromTRS(mat4.create(), [-G.p0[0], -G.p0[1], -G.p0[2]], [0, 0, 0, 1], [1, 1, 1]), G.base));
      items.push({ mesh: G.mesh, model: m, bones: G.bones, sphere: [G.p[0], G.p[1], G.p[2], 1.5 * G.scale], tex: G.tex, rim: 0.3 }); }
    const K = this.kc; if (K && K.a && K.phase === 'fly') { if (!this._bm) this._bm = this.g.renderer.createMesh(bulletMesh()); const a = K.a, sp = Math.hypot(...a.v) || 1, d = a.v.map((x) => x / sp); const yaw = Math.atan2(d[0], d[2]), pit = -Math.asin(Math.max(-1, Math.min(1, d[1])));
      items.push({ mesh: this._bm, model: mat4.fromTRS(mat4.create(), a.p, quat.fromEuler(pit, yaw, 0), [2.2, 2.2, 2.2]), sphere: [a.p[0], a.p[1], a.p[2], 1] }); } }

  // ---------- NPC sem a parte: cai gritando, amarra o toco e volta a lutar ----------
  // devolve true enquanto está no chão ou amarrando (a IA normal fica parada)
  npcThink(c, dt) { const G = c.gore, g = this.g, C = c.clips; if (!G || c.dead) return false; G.t -= dt;
    if (G.ph === 'down') { c.speed = 0; if (Math.random() < dt * 1.2) g.audio.play('groan', { at: c.pos, f0: (c.voice || 150) * 1.3, vol: 0.9, max: 60 }); if (G.t <= 0) { G.ph = 'tie'; G.t = 2.6 + Math.random() * 0.8; c.anim.play(C.crouchIdle || C.idle, 0.4); c.anim.playAction(C.use || C.pickup, { mask: C.masks && C.masks.upper, fadeIn: 0.2, fadeOut: 0.3, loop: true }); } return true; }
    if (G.ph === 'tie') { c.speed = 0; if (c.anim.action == null && (C.use || C.pickup)) c.anim.playAction(C.use || C.pickup, { mask: C.masks && C.masks.upper, fadeIn: 0.2, fadeOut: 0.3 }); if (G.t <= 0) { G.ph = 'fight'; c.anim.action = null; if (c.legLost) c.anim.play(C.crouchIdle || C.idle, 0.3); g.audio.play('groan', { at: c.pos, f0: (c.voice || 150), vol: 0.7, max: 50 }); } return true; }
    return false; }

  // ---------- câmera lenta seguindo a bala ----------
  // chamada quando o jogador dispara de sniper: prevê o acerto e, se vai arrancar, liga a câmera
  tryKillcam(a, origin, dir) { const g = this.g; if (this.kc || !isSniperShot(a) || g.state !== 'playing') return;
    const hit = g.guns.trace(origin, dir, a.range || 700); if (!hit || !hit.c || !canSever(hit.c) || hit.c.dead) return; let part = partOf(hit.bone); if (!part || ((hit.c.lost || 0) & PART_BIT[part])) return;
    if (Math.random() >= severChance(a)) { a.noSever = true; return; }
    const tgt = hit.c, bi = tgt.skel.index[hit.bone]; a.sevForce = { c: tgt, part, bi };
    if (g.settings.goreCam === false || Math.random() >= (a.gid === 'barrett' ? 0.92 : 0.35)) return; /* câmera lenta: Barrett quase sempre, sniper às vezes (dá para desligar em Configurações) */
    a.grav = 0; a.drag = 0; a.tracer = false; /* sem o rastro luminoso: a câmera está colada na bala */
    const T = hit.t / (Math.hypot(...a.v) || 1); const mp = g.net && g.net.active;
    this.kc = { a, c: tgt, part, bi, phase: 'fly', t: 0, simT: T, ts: Math.max(0.006, Math.min(0.35, T / 1.35)), mp, side: Math.random() < 0.5 ? 1 : -1, hitP: null };
    if (mp) { a.kcSlow = this.kc.ts; tgt.kcSlow = this.kc.ts; }
    document.body.classList.add('killcam'); g.audio.play('whoosh', { vol: 0.8 }); }
  onImpact(a, p) { const K = this.kc; if (!K || K.a !== a) return; K.phase = 'impact'; K.t = 0; K.t0 = performance.now(); K.hitP = p.slice(); K.dir = a.v.map((x) => x / (Math.hypot(...a.v) || 1)); a.kcSlow = 0;
    // escolhe um lado livre para a câmera girar (sem parede/árvore entre ela e o alvo)
    const G = this.g.guns, d = K.dir; K.base = 0.9 * K.side; for (const off of [0.9, -0.9, 0.4, -0.4, 1.6, -1.6, 2.4, -2.4, 0]) { const ang = off * K.side, ca = Math.cos(ang), sa = Math.sin(ang); const bx = -d[0] * ca - d[2] * sa, bz = -d[2] * ca + d[0] * sa; const v = [bx * 3.2, 0.7, bz * 3.2], L = Math.hypot(...v);
      const w = G._worldTrace ? G._worldTrace(K.hitP, v.map((x) => x / L), L + 0.4) : null; if (!w) { K.base = ang; break; } } }
  // escala de tempo do mundo (só no jogo solo; no multiplayer só a bala e o alvo ficam lentos)
  timeScale() { const K = this.kc; if (!K || K.mp) return 1; return K.phase === 'fly' ? K.ts : K.phase === 'impact' ? 0.3 + 0.7 * Math.min(1, Math.max(0, ((performance.now() - K.t0) / 1000 - 1.1) / 0.9)) ** 2 : 1; }
  kcStep(rdt) { const K = this.kc, g = this.g; if (!K) return; K.t += rdt;
    const end = () => { this.kc = null; if (K.c) K.c.kcSlow = 0; if (K.a) K.a.kcSlow = 0; document.body.classList.remove('killcam'); };
    if (g.state !== 'playing' || g.player.dead) return end();
    if (K.phase === 'fly') { const a = K.a; if (!g.arrows.includes(a) || K.t > 4) { if (!K.hitP) return end(); }
      // segue o osso do alvo (a bala é guiada no trecho lento para não errar)
      if (K.c && !K.c.dead && K.c.anim && K.c.anim.world[K.bi]) { const tp = wpos(K.c, K.bi), sp = Math.hypot(...a.v) || 1, dd = [tp[0] - a.p[0], tp[1] - a.p[1], tp[2] - a.p[2]], L = Math.hypot(...dd); if (L > 0.05) a.v = dd.map((x) => x / L * sp); }
      return; }
    if (K.phase === 'impact' && (performance.now() - K.t0) / 1000 > 2.8) end(); }
  // câmera: atrás e ao lado da bala; no impacto, gira devagar em volta do alvo
  camera(cam) { const K = this.kc; if (!K) return false; const up = [0, 1, 0];
    if (K.phase === 'fly') { const a = K.a, sp = Math.hypot(...a.v) || 1, d = a.v.map((x) => x / sp); const s = [d[2] * K.side, 0, -d[0] * K.side]; const sl = Math.hypot(s[0], s[2]) || 1;
      cam.eye = [a.p[0] - d[0] * 0.9 + s[0] / sl * 0.32, a.p[1] - d[1] * 0.9 + 0.12, a.p[2] - d[2] * 0.9 + s[2] / sl * 0.32]; cam.target = [a.p[0] + d[0] * 3, a.p[1] + d[1] * 3, a.p[2] + d[2] * 3]; cam.fov = 48 * Math.PI / 180; return true; }
    if (K.phase === 'impact' && K.hitP) { const d = K.dir, ang = K.base + K.side * Math.min(2.8, (performance.now() - K.t0) / 1000) * 0.14; const ca = Math.cos(ang), sa = Math.sin(ang); const bx = -d[0] * ca - d[2] * sa, bz = -d[2] * ca + d[0] * sa; const R = 3.2;
      cam.eye = [K.hitP[0] + bx * R, K.hitP[1] + 0.7, K.hitP[2] + bz * R]; cam.target = [K.hitP[0], K.hitP[1] - 0.2, K.hitP[2]]; cam.fov = 55 * Math.PI / 180; void up; return true; }
    return false; }
}
export { NAME as PART_NAME };
