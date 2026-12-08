// Corpo do jogador: quando morre, o corpo fica no chão uns 10 minutos (tempo real) — depois some e ficam só a mochila
// com o loot e as roupas. Morreu dentro do carro: o corpo fica no banco, tombado (motorista com a cabeça no volante);
// chegando perto do carro, E → "Tirar o corpo do carro": o personagem puxa e joga o corpo no chão.
import { quat, mat4 } from '../engine/math.js';

const BODY_MS = 10 * 60 * 1000;
export class Bodies {
  constructor(g) { this.g = g; this.key = 'bodies'; this.list = [];
    g.regSave('bodies', { save: () => this.list.map((b) => ({ p: b.c.pos.map((v) => +v.toFixed(2)), yaw: b.c.yaw, look: b.look, t0: b.t0, car: b.car ? { id: b.car.v.id, key: b.car.key } : null })),
      load: (d) => { for (const b of this.list) this.g.creatures.remove(b.c); this.list = []; for (const o of d || []) { if (Date.now() - o.t0 > BODY_MS) continue; const car = o.car && this.g.vehicles.list.find((v) => v.id === o.car.id); this.add({ pos: o.p, yaw: o.yaw, look: o.look, t0: o.t0, car: car ? { v: car, key: o.car.key } : null }); } } });
    g.regInteract((p) => { const out = []; for (const b of this.list) { if (!b.car) continue; const v = b.car.v; if (Math.abs(v.x - p[0]) > 4 || Math.abs(v.z - p[2]) > 4) continue; out.push({ x: b.c.pos[0], y: b.c.pos[1], z: b.c.pos[2], r: 3.2, prio: 3, label: '🫳 Tirar o corpo do carro', use: () => this.pullOut(b) }); } return out; }); }
  add(o) { const g = this.g, CM = g.creatures; const c = CM.addNet(CM.assets.rigs.avatar ? 'avatar' : 'survivor', o.pos[0], o.pos[1], o.pos[2]); if (!c) return null; c.npc = false; c.net = false; c.playerBody = true; c.avatar = true; c.dead = true; c.looted = true; c.deadTime = 0; c.yaw = o.yaw || 0; c.collider.ghost = true;
    try { c.mesh = g.renderer.createMesh(g.buildAvatarMesh(o.look || g.look || {})); } catch (e) { /* sem malha própria: usa a padrão */ }
    const b = { c, look: o.look || null, t0: o.t0 || Date.now(), car: o.car || null }; const C = c.clips; if (b.car && C.sit) c.anim.play(C.sit, 0); else if (C.die) { c.anim.play(C.die, 0); c.anim.time = 99; } c.anim.update(0.016); this.list.push(b); return b; }
  pullOut(b) { const g = this.g, P = g.player; if (!b.car) return; const v = b.car.v, VS = g.vehicles; if (P.anim.busy) return; P.doAction && P.doAction('pickup', null, { faceCam: false }); g.audio.play('door', { at: [v.x, v.y, v.z] });
    const T = VS.constructor && v; const side = b.car.key === 'doorL' || b.car.key === 'doorRL' ? -1 : 1; const W = (v.type === 'moto' ? 0.4 : 1.0) + 0.6; const pt = VS.toW(v, side * W, 0, VS.toL(v, b.c.pos)[2]); b.car = null; b.c.pos = [pt[0], g.world.height(pt[0], pt[2]), pt[2]]; b.c.yaw = v.yaw + side * Math.PI / 2;
    const C = b.c.clips; if (C.die) { b.c.anim.play(C.die, 0.2); } g.ui.toast('Você tirou o corpo do carro e largou no chão', 'info'); void T; }
  update(dt) { const g = this.g, now = Date.now(); for (const b of [...this.list]) { const c = b.c;
      if (now - b.t0 > BODY_MS || !g.creatures.list.includes(c)) { g.creatures.remove(c); this.list.splice(this.list.indexOf(b), 1); continue; } // 10 min: o corpo some (a mochila com o loot fica)
      if (b.car) { const v = b.car.v; if (!g.vehicles.list.includes(v)) { b.car = null; continue; } const sp = g.vehicles.seatPosKey(v, b.car.key); c.pos = [sp[0], sp[1], sp[2]]; c.yaw = v.yaw; }
      c.anim.update(dt); if (c.anim.time !== undefined && b.car === null && c.clips.die && c.anim.time > (c.clips.die.duration || 1)) c.anim.time = c.clips.die.duration || 1;
      mat4.fromTRS(c.model, c.pos, b.car ? quat.fromEuler(0.5, c.yaw, 0) : quat.fromEuler(0, c.yaw, 0), [1, 1, 1]); } } // no banco: tombado para a frente
}
