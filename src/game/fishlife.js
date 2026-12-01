// Peixes nadando na água perto do jogador (ambiente): cardumes que vagam, desviam do raso e fogem de quem chega perto.
import { mat4, quat } from '../engine/math.js';
import { fishMesh } from './fishing.js';
import { WATER } from './world.js';

const KINDS = ['fish_bass', 'fish_koi', 'fish_angel'];
export class FishLife {
  constructor(game) { this.g = game; this.list = []; this.meshes = null; this.t = 0; }
  _deep(x, z) { return WATER - this.g.world.height(x, z); }
  update(dt) { const g = this.g, P = g.player; if (!P) return; this.t -= dt; const p = P.pos;
    // tira os que ficaram longe; repõe perto do jogador quando há água funda por perto
    this.list = this.list.filter((f) => Math.hypot(f.x - p[0], f.z - p[2]) < 75);
    if (this.t <= 0) { this.t = 0.5; if (this.list.length < 18) for (let k = 0; k < 6; k++) { const a = Math.random() * 6.283, r = 12 + Math.random() * 45, x = p[0] + Math.sin(a) * r, z = p[2] + Math.cos(a) * r; const d = this._deep(x, z); if (d < 1.4) continue;
      const kind = KINDS[(Math.random() * 3) | 0], n = kind === 'fish_angel' ? 4 : kind === 'fish_koi' ? 2 : 1; for (let i = 0; i < n && this.list.length < 22; i++) this.list.push({ kind, x: x + (Math.random() - 0.5) * 2, z: z + (Math.random() - 0.5) * 2, y: WATER - 0.5 - Math.random() * Math.min(3, d - 0.8), yaw: Math.random() * 6.283, sp: 0.6 + Math.random() * 0.6, turn: 0, ph: Math.random() * 6, sc: kind === 'fish_bass' ? 1.3 : 1 }); break; } }
    for (const f of this.list) { f.ph += dt * 9 * f.sp; f.turn -= dt; if (f.turn <= 0) { f.turn = 1.5 + Math.random() * 3; f.tyaw = f.yaw + (Math.random() - 0.5) * 2.2; }
      const dp = Math.hypot(f.x - p[0], f.z - p[2], f.y - p[1] - 1); let sp = f.sp; if (dp < 4.5) { f.tyaw = Math.atan2(f.x - p[0], f.z - p[2]); sp = 3.2; } // foge de quem chega perto
      let dy = (f.tyaw ?? f.yaw) - f.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); f.yaw += dy * Math.min(1, dt * 2.5);
      const nx = f.x + Math.sin(f.yaw) * sp * dt, nz = f.z + Math.cos(f.yaw) * sp * dt; const d = this._deep(nx, nz);
      if (d < 1.1) { f.tyaw = f.yaw + Math.PI * (0.6 + Math.random() * 0.4); continue; } // raso: dá meia-volta
      f.x = nx; f.z = nz; const floor = WATER - d + 0.35; if (f.y < floor) f.y = floor; if (f.y > WATER - 0.3) f.y = WATER - 0.3; }
  }
  render(items) { if (!this.list.length) return; const R = this.g.renderer; if (!this.meshes) { this.meshes = {}; for (const k of KINDS) this.meshes[k] = R.createMesh(fishMesh(k)); }
    for (const f of this.list) { const m = mat4.fromTRS(mat4.create(), [f.x, f.y, f.z], quat.fromEuler(0, f.yaw + Math.sin(f.ph) * 0.18, 0), [f.sc, f.sc, f.sc]); items.push({ mesh: this.meshes[f.kind], model: m, sphere: [f.x, f.y, f.z, 0.6], shadow: false }); } }
}

// lanterna a pilha (na mão): corpo preto emborrachado, cabeça com lente
import { MeshBuilder, M, hex } from '../engine/mesh.js';
export function flashlightMesh() { const mb = new MeshBuilder(); const b = hex(0x1d1f22), g = hex(0x3a3d42), l = hex(0xfff6d8);
  mb.setColor(b, 0.75); mb.cylinder(M(0, -0.06, 0), 0.022, 0.022, 0.16, 10, b); mb.setColor(g, 0.5); mb.cylinder(M(0, 0.1, 0), 0.024, 0.034, 0.05, 10, g);
  mb.setColor(l, 0.3, 0.9); mb.cylinder(M(0, 0.15, 0), 0.03, 0.03, 0.006, 10, l); mb.setColor(hex(0x8a1c1c), 0.6); mb.box(M(0, 0.04, 0.024), 0.012, 0.018, 0.006, hex(0x8a1c1c)); return mb.build(); }
