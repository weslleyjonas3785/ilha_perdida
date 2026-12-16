import { iconSrc } from './farm_icons.js';
// Itens no chão e nos móveis aparecem como eles mesmos (não como bolsinha): armas e ferramentas com o modelo 3D,
// o resto como uma plaquinha recortada com a imagem do item (sempre de frente para a câmera). A cada 7 s (tempo real)
// passa um brilho no item para chamar a atenção. A bolsinha fica só para montes com itens diferentes.
import { MeshBuilder, M, hex } from '../engine/mesh.js';
import { mat4 } from '../engine/math.js';
import { ITEMS } from './items.js';
import { GUNS } from './weapons.js';
import { grenadeMesh as handGrenadeMesh } from './grenades.js';
import * as VEH from './vehicles.js';
import * as MX from './machines.js';

// altura do tampo/prateleira de cada móvel (onde o item aparece)
const FURN_H = { desk: 0.78, table: 0.78, kitchen: 0.92, kcab: 0.92, night: 0.58, wardrobe: 1.05, fridge: 0.95, shelf: 1.2, locker: 1.05, medcabinet: 1.1, cart: 0.9, labbench: 0.92, labcabinet: 1.1, hospital: 1.0, milcontainer: 0.9, tentbox: 0.55, gasshop: 0.9 };
export class GroundLoot {
  constructor(game) { this.g = game; this.tex = {}; this.cardMesh = null; this.meshes = {}; }
  _card() { if (this.cardMesh) return this.cardMesh; const mb = new MeshBuilder(); mb.hasUV = true; mb.setColor([1, 1, 1], 0.95); const n = [0, 0, 1], c = [1, 1, 1];
    const v = (p, u, w) => { mb._uv = [u, w]; return mb.vert(p, n, c); }; const a = v([-0.25, 0, 0], 0, 1), b = v([0.25, 0, 0], 1, 1), cc = v([0.25, 0.5, 0], 1, 0), d = v([-0.25, 0.5, 0], 0, 0); mb.tri(a, b, cc); mb.tri(a, cc, d);
    return (this.cardMesh = this.g.renderer.createMesh(mb.build())); }
  _texFor(id) { const it = ITEMS[id]; const k = (it && it.img) || id; if (this.tex[k] !== undefined) return this.tex[k]; this.tex[k] = null; const im = new Image(); im.onload = () => { try { this.tex[k] = this.g.renderer.createTexture(im); } catch (e) {} }; im.src = iconSrc(k); return null; }
  // modelo 3D quando existe; senão a plaquinha com a imagem
  modelFor(id) { const g = this.g; if (g.tools && g.tools[id]) return { mesh: g.tools[id], kind: GUNS[id] ? 'gun' : 'tool' };
    if (this.meshes[id] !== undefined) return this.meshes[id]; let m = null; const R = g.renderer;
    try { if (/^hg_/.test(id)) m = { mesh: R.createMesh(handGrenadeMesh(id)), kind: 'small' }; else if (/^gren_/.test(id)) m = { mesh: R.createMesh(MX.grenadeMesh(id)), kind: 'small' };
      else if (id === 'c4' && g.c4Mesh) m = { mesh: g.c4Mesh, kind: 'small' }; else if (id === 'printer3d') m = { mesh: R.createMesh(MX.printerMesh()), kind: 'box' };
      else if (/^tire_|^mototire$/.test(id)) { const T = Object.values(VEH.VTYPES).find((t) => t.tire === id) || VEH.VTYPES.sedan; m = { mesh: R.createMesh(VEH.wheelMesh(T.wr, T.moto ? 0.12 : 0.24)), kind: 'tire', r: T.wr }; } } catch (e) { m = null; }
    this.meshes[id] = m; return m; }
  glint(seed) { const t = performance.now() / 1000 + (seed % 7); const ph = t % 7; return ph < 0.55 ? 1.4 * Math.sin(Math.PI * ph / 0.55) : 0; }
  // um item no lugar (chão ou móvel)
  push(items, id, x, y, z, yaw, seed, eye) { const g = this.g, md = this.modelFor(id), gl = this.glint(seed); const sph = [x, y + 0.3, z, 1.2];
    if (md) { let m; if (md.kind === 'gun') m = mat4.compose([x, y + 0.06, z], yaw, 1, 0, Math.PI / 2); else if (md.kind === 'tool') m = mat4.compose([x, y + 0.05, z], yaw, 1, Math.PI / 2, 0); else if (md.kind === 'tire') m = mat4.compose([x, y + 0.12, z], yaw, 1, 0, Math.PI / 2); else m = mat4.compose([x, y, z], yaw, 1);
      items.push({ mesh: md.mesh, model: m, sphere: sph, emissive: gl, tint: gl > 0 ? [1 + gl * 0.6, 1 + gl * 0.55, 1 + gl * 0.3, 1] : null }); return; }
    const tex = this._texFor(id); if (!tex) return; const fy = Math.atan2(eye[0] - x, eye[2] - z); items.push({ mesh: this._card(), model: mat4.compose([x, y + 0.02, z], fy, 1), sphere: sph, tex, alphaTest: true, doubleSided: true, shadow: false, emissive: 0.15 + gl, cull: false }); }
  // escolhe o que mostrar de um monte: arma > ferramenta > o resto (até 2 itens)
  pick(list) { const L = (list || []).filter((q) => q && q[1] > 0 && ITEMS[q[0]]); const sc = (id) => (GUNS[id] ? 3 : ITEMS[id].type === 'tool' ? 2 : 1); return L.sort((a, b) => sc(b[0]) - sc(a[0])).slice(0, 2).map((q) => q[0]); }
  furnH(o) { return FURN_H[o.furn] ?? (o.kind === 'milcrate' ? 1.0 : 0.85); }
}
