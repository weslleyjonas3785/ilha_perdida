// Ninhos de galinha espalhados pelo mapa (perto de vilarejos, cidades e fazendas, e alguns soltos no mato):
// cada ninho tem ovos e penas para pegar (E). A galinha fica chocando em cima; quando um jogador ou NPC chega perto
// ela sai correndo cacarejando. Ela volta para o ninho depois de um tempo e os ovos e penas nascem de novo a cada dia.
import { MeshBuilder, M, hex } from '../engine/mesh.js';
import { mat4, rng } from '../engine/math.js';

const SCARE_P = 4.5, SCARE_NPC = 6, NEAR = 95, FAR = 120;
export class ChickenNests {
  constructor(g) { this.g = g; this.key = 'nests'; this.list = null; this._t = 0; this._saved = null;
    const r = g.renderer; const straw = hex(0xb08c4e), strawD = hex(0x7a5a30), egg = hex(0xf2e9d6), fea = hex(0xf6f2ea);
    let mb = new MeshBuilder(); mb.setColor(straw, 0.95); mb.cylinder(M(0, 0, 0), 0.34, 0.4, 0.13, 10, straw); mb.setColor(strawD, 0.95); mb.cylinder(M(0, 0.03, 0), 0.28, 0.3, 0.115, 10, strawD);
    for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; mb.setColor(k % 2 ? straw : hex(0xc8a464), 0.95); mb.box(M(Math.sin(a) * 0.36, 0.1, Math.cos(a) * 0.36, a + 1.2, 1, 0.2, 0.25), 0.03, 0.02, 0.26, k % 2 ? straw : hex(0xc8a464)); }
    this.mNest = r.createMesh(mb.build());
    mb = new MeshBuilder(); mb.setColor(egg, 0.5); mb.sphere(M(0, 0, 0), 0.045, 8, 6, egg, 1.3); this.mEgg = r.createMesh(mb.build());
    mb = new MeshBuilder(); mb.setColor(fea, 0.9); mb.box(M(0, 0, 0), 0.035, 0.006, 0.13, fea); mb.setColor(hex(0xd8d0c0), 0.9); mb.box(M(0, 0.004, 0), 0.004, 0.004, 0.13, hex(0xd8d0c0)); this.mFea = r.createMesh(mb.build());
    g.regInteract((p) => { if (!this.list) return []; const out = [];
      for (const n of this.list) { if (Math.abs(n.x - p[0]) > 3 || Math.abs(n.z - p[2]) > 3) continue; this._refill(n); if (!n.eggs && !n.fea) continue;
        out.push({ x: n.x, y: n.y + 0.15, z: n.z, r: 2.2, prio: 2, label: `🪺 Pegar do ninho (🥚 ${n.eggs} · 🪶 ${n.fea})`, use: () => this.collect(n) }); } return out; });
    g.regSave('nests', { save: () => this.list ? this.list.map((n) => [n.eggs, n.fea, +(n.refill || 0).toFixed(2), +(n.henBack || 0).toFixed(2)]) : this._saved, load: (o) => { this._saved = Array.isArray(o) ? o : null; if (this.list) this._apply(); } }); }
  clock() { const g = this.g; return g._clock ? g._clock() : (g.env.day || 1) + (g.env.hours || 0) / 24; }
  _gen() { const g = this.g, w = g.world; if (!w || !w.sites) return; const r = rng((w.seed || 1) + 919); const out = [];
    const ok = (x, z) => { if (Math.abs(x) > 5000 || Math.abs(z) > 5000) return false; const h = w.height(x, z); if (h < 2) return false; if (w.toxicAt && w.toxicAt(x, z) > 0) return false; if (w.biome && w.biome(x, z) === 'desert') return false; if (w.normal(x, z)[1] < 0.88) return false; if (w.onRoad && w.onRoad(x, z, 3)) return false; if (w.siteAt && w.siteAt(x, z, 2) && w.sites.some((s) => s.half && Math.abs(x - s.x) < s.half + 12 && Math.abs(z - s.z) < s.half + 12)) return false; return !out.some((n) => Math.hypot(n.x - x, n.z - z) < 30); };
    for (const st of w.sites) { if (st.toxic) continue; const base = st.half ? st.half * 1.2 + 22 : (st.r || 20) + 8, span = st.half ? 45 : 32; const want = st.half ? 3 : 2;
      for (let k = 0, got = 0; k < 30 && got < want; k++) { const a = r() * Math.PI * 2, d = base + r() * span; const x = st.x + Math.cos(a) * d, z = st.z + Math.sin(a) * d; if (!ok(x, z)) continue; out.push({ x, z }); got++; } }
    for (let k = 0; k < 2500 && out.length < 190; k++) { const x = (r() * 2 - 1) * 4800, z = (r() * 2 - 1) * 4800; if (ok(x, z)) out.push({ x, z }); }
    this.list = out.map((q, i) => ({ id: i, x: q.x, z: q.z, y: w.height(q.x, q.z), rot: r() * 6.28, eggs: 1 + Math.floor(r() * 3), fea: 1 + Math.floor(r() * 2), refill: 0, henBack: 0, c: null }));
    this._apply(); }
  _apply() { const S = this._saved; if (!S || !this.list) return; for (let i = 0; i < Math.min(S.length, this.list.length); i++) { const n = this.list[i], q = S[i]; if (!q) continue; [n.eggs, n.fea, n.refill, n.henBack] = q; } }
  _refill(n) { if (n.refill && this.clock() >= n.refill) { n.eggs = Math.max(n.eggs, 1 + Math.floor(Math.random() * 3)); n.fea = Math.max(n.fea, 1 + Math.floor(Math.random() * 2)); n.refill = 0; } }
  collect(n) { const g = this.g; this._refill(n); if (!n.eggs && !n.fea) return; if (n.eggs) g.give('egg', n.eggs); if (n.fea) g.give('feather', n.fea); g.ui.toast(`🪺 Você pegou ${n.eggs ? n.eggs + ' ovo(s)' : ''}${n.eggs && n.fea ? ' e ' : ''}${n.fea ? n.fea + ' pena(s)' : ''}`, 'ok');
    n.eggs = 0; n.fea = 0; n.refill = this.clock() + 1; if (g.player.doAction) g.player.doAction('pickup', null, { faceCam: false, cost: 0 }); if (g.audio) g.audio.play('pickup'); }
  _scare(n) { const g = this.g, c = n.c; n.c = null; n.henBack = this.clock() + 0.5; if (!c || c.dead) return; c.nestSit = null; c.state = 'flee'; c.timer = 8; c.home = [n.x, n.z];
    if (g.audio) g.audio.play('galinha_fugindo', { at: [n.x, n.y + 0.4, n.z], max: 70, vol: 1 }) || g.audio.play('animal', { at: [n.x, n.y, n.z], vol: 0.6 }); g.fx && g.fx.burst([n.x, n.y + 0.3, n.z], 6, [0.95, 0.93, 0.88], 1.4, 0.8, 0.03, -0.6); }
  _drop(n) { const g = this.g, c = n.c; n.c = null; if (!c) return; const L = g.creatures.list, i = L.indexOf(c); if (i >= 0) L.splice(i, 1); g.physics.dynamic = g.physics.dynamic.filter((q) => q !== c.collider); }
  update(dt) { const g = this.g; if (g.state !== 'playing' || !g.world) return; if (this._w !== g.world || this._seed !== g.world.seed) { if (this.list) for (const n of this.list) if (n.c) this._drop(n); this._w = g.world; this._seed = g.world.seed; this.list = null; } if (!this.list) this._gen(); if (!this.list) return;
    this._t -= dt; if (this._t > 0) return; this._t = 0.2; const P = g.player.pos, now = this.clock(), client = !!g.netClient;
    const players = [P]; if (g.net && g.net.peers) for (const pr of g.net.peers.values()) { const pp = pr && pr.st && pr.st.p; if (pp && !pr.st.d) players.push(pp); }
    for (const n of this.list) { let dmin = 1e9; for (const p of players) dmin = Math.min(dmin, Math.abs(n.x - p[0]) + Math.abs(n.z - p[2])); if (dmin > FAR * 1.5 && !n.c) continue;
      const near = Math.min(...players.map((p) => Math.hypot(n.x - p[0], n.z - p[2])));
      if (n.c && (n.c.dead || !g.creatures.list.includes(n.c))) { if (n.c.dead) n.henBack = now + 1.5; n.c = null; }
      if (n.c && n.c.nestSit && (n.c.state === 'flee' || n.c.state === 'hurt' || n.c.hp < (n.c._hp0 ?? n.c.hp))) { this._scare(n); continue; }
      if (client) continue; // a galinha é do dono do mundo (vai para os outros pela rede)
      if (!n.c && near < NEAR && near > SCARE_P + 3 && now >= (n.henBack || 0)) { const c = g.creatures.spawnAt('chicken', n.x, n.y + 0.06, n.z); if (c) { c.nestSit = n; c.yaw = n.rot; c.state = 'wander'; c._hp0 = c.hp; n.c = c; } }
      if (!n.c) continue;
      if (near > FAR) { this._drop(n); continue; }
      let scare = near < SCARE_P; if (!scare) for (const q of g.creatures.list) if ((q.npc || q.def.human) && !q.dead && Math.abs(q.pos[0] - n.x) < SCARE_NPC && Math.abs(q.pos[2] - n.z) < SCARE_NPC) { scare = true; break; }
      if (scare) this._scare(n); } }
  render(items, eye) { if (!this.list) return; for (const n of this.list) { if (Math.abs(n.x - eye[0]) > 110 || Math.abs(n.z - eye[2]) > 110) continue; this._refill(n);
      items.push({ mesh: this.mNest, model: mat4.compose([n.x, n.y - 0.02, n.z], n.rot), sphere: [n.x, n.y, n.z, 0.6] });
      for (let k = 0; k < n.eggs; k++) { const a = n.rot + k * 2.1; items.push({ mesh: this.mEgg, model: mat4.compose([n.x + Math.sin(a) * 0.09, n.y + 0.14, n.z + Math.cos(a) * 0.09], a, 1, 0.4, 0), sphere: [n.x, n.y + 0.15, n.z, 0.2] }); }
      for (let k = 0; k < n.fea; k++) { const a = n.rot + 1 + k * 2.6; items.push({ mesh: this.mFea, model: mat4.compose([n.x + Math.sin(a) * 0.3, n.y + 0.15, n.z + Math.cos(a) * 0.3], a, 1, 0.15, 0.3), sphere: [n.x, n.y + 0.15, n.z, 0.4] }); } } }
}
