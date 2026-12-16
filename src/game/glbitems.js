// Itens com modelo low poly (items_glb.js): lanterna e garrafa de vidro vazia. tf(x, y, z) leva do modelo para o espaço desejado.
import { MeshBuilder } from '../engine/mesh.js';
import { ITEMS_GLB } from './items_glb.js';
export function itemGlbMesh(name, tf = (x, y, z) => [x, y, z]) { const D = ITEMS_GLB[name], b = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0)); const P = new Int16Array(b(D.pos).buffer), C = b(D.col), G = D.glass ? b(D.glass) : null;
  const mb = new MeshBuilder(); for (let t = 0; t < D.n; t++) { const o = t * 9, v = [0, 1, 2].map((q) => tf(P[o + q * 3] / 1000, P[o + q * 3 + 1] / 1000, P[o + q * 3 + 2] / 1000)); const c = [C[t * 3] / 255, C[t * 3 + 1] / 255, C[t * 3 + 2] / 255];
    mb.setColor(c, G && G[t] ? 0.02 : name === 'bottle' ? 0.25 : 0.5); mb.flatTri(v[0], v[1], v[2], c); } return mb.build(); }
