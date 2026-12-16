// Malhas das árvores e plantas novas (trees_glb.js, vindas dos arquivos do Blender).
// Cada triângulo tem cor própria e "flex" (quanto balança no vento: folhas 1, tronco 0,1).
import { MeshBuilder } from '../engine/mesh.js';
import { TREES_GLB } from './trees_glb.js';
const dec = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
export function glbPlantMesh(kind, i) { const D = TREES_GLB[kind][i]; const P = new Int16Array(dec(D.pos).buffer), C = dec(D.col), F = dec(D.flex); const mb = new MeshBuilder();
  for (let t = 0; t < D.n; t++) { const o = t * 9, v = [0, 1, 2].map((q) => [P[o + q * 3] / 1000, P[o + q * 3 + 1] / 1000, P[o + q * 3 + 2] / 1000]); const c = [C[t * 3] / 255, C[t * 3 + 1] / 255, C[t * 3 + 2] / 255]; mb.setColor(c, F[t] / 255); mb.flatTri(v[0], v[1], v[2], c); }
  return mb.build(); }
export const glbCount = (kind) => TREES_GLB[kind].length;
// variante fixa de cada objeto (pelo id: igual em todos os computadores)
export const variantOf = (o, n) => { if (o.vi === undefined) { const x = Math.imul((o.id | 0) ^ 0x9e3779b9, 2654435761) >>> 0; o.vi = x % n; } return o.vi % n; };
