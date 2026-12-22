// Personagem do jogador: o modelo GLB original enviado (modular_character_male_integrated_to_ue4_als.glb), sem remodelar.
// Cada uma das 16 figuras do arquivo foi separada com as MESMAS malhas, UVs, normais, tangentes e materiais, só girada/escalada
// para o tamanho do jogo e com braços/pernas encaixados nos ossos (para andar). Texturas na resolução original (4K):
// cor base em JPG e mapa de normais em WebP (o PNG original tinha 285 MB). Carregamento assíncrono com indicador.
export const HERO_COUNT = 16;
export const HERO_NAMES = ['Sem roupa', 'Jaqueta e jeans', 'Jaqueta e jeans 2', 'Camisa estampada', 'Camiseta e short', 'Camisa e calça', 'Camiseta e calça', 'Sem camisa e calça', 'Camisa e bermuda', 'Camisa clara e bermuda', 'Sem camisa e calça escura', 'Short e tênis', 'Short e tênis 2', 'Jaqueta e calça cinza', 'Camiseta e jeans', 'Camisa e jeans'];
const DIR = 'assets/models/heroi/';
const NRM_EXT = { t2: 'webp', t3: 'webp', t5: 'webp', t7: 'webp', t8: 'webp', t10: 'webp', t12: 'webp', t14: 'webp', t16: 'webp', t18: 'webp', t20: 'webp' };
export class HeroModels {
  constructor(game) { this.g = game; this.cache = new Map(); this.tex = new Map(); this.loading = new Map(); }
  // indicador de carregamento (barra pequena no canto)
  _bar(pct, label) { let el = document.getElementById('heroLoad'); if (pct === null) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'heroLoad'; el.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:9999;background:rgba(12,14,18,.82);color:#e8e8e8;font:12px system-ui;padding:8px 10px;border-radius:8px;min-width:180px;pointer-events:none'; el.innerHTML = '<div class="t"></div><div style="height:5px;background:#333;border-radius:3px;margin-top:5px;overflow:hidden"><div class="f" style="height:100%;width:0;background:#4ab0ff"></div></div>'; document.body.appendChild(el); }
    el.querySelector('.t').textContent = label; el.querySelector('.f').style.width = Math.round(pct * 100) + '%'; }
  _texture(name) { if (!name) return Promise.resolve(null); if (this.tex.has(name)) return this.tex.get(name);
    const ext = NRM_EXT[name] || 'jpg'; const p = new Promise((res) => { const im = new Image(); im.decoding = 'async'; im.onload = () => { try { res(this.g.renderer.createTexture(im)); } catch (e) { console.warn('textura', name, e); res(null); } }; im.onerror = () => { console.warn('textura não carregou:', name); res(null); }; im.src = DIR + name + '.' + ext; });
    this.tex.set(name, p); return p; }
  async _fetch(url, onp) { const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status + ' em ' + url); const tot = +r.headers.get('content-length') || 0;
    if (!r.body || !tot) return new Uint8Array(await r.arrayBuffer()); const rd = r.body.getReader(), chunks = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; chunks.push(value); got += value.length; onp && onp(got / tot); }
    const out = new Uint8Array(got); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; } return out; }
  // carrega a figura f: devolve [{mesh, tex, nrmTex, rough, metal}] (uma parte por material)
  load(f) { f = Math.max(0, Math.min(HERO_COUNT - 1, f | 0)); if (this.cache.has(f)) return Promise.resolve(this.cache.get(f)); if (this.loading.has(f)) return this.loading.get(f);
    const p = (async () => { const label = 'Carregando personagem…'; this._bar(0, label);
      try { const buf = await this._fetch(DIR + 'h' + f + '.bin', (k) => this._bar(k * 0.6, label)); const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength); const hl = dv.getUint32(0, true);
        const hdr = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + hl))); let o = 4 + hl; const nv = hdr.nv, ni = hdr.ni;
        const take = (Type, n) => { const bytes = n * Type.BYTES_PER_ELEMENT; const a = new Type(buf.buffer.slice(buf.byteOffset + o, buf.byteOffset + o + bytes)); o += bytes; return a; };
        const P = take(Float32Array, nv * 3), N8 = take(Int8Array, nv * 3), T8 = take(Int8Array, nv * 4), UV = take(Float32Array, nv * 2), J = take(Uint8Array, nv * 4), W = take(Uint8Array, nv * 4), IDX = take(hdr.i32 ? Uint32Array : Uint16Array, ni);
        const R = this.g.renderer, parts = []; let done = 0;
        for (const m of hdr.mats) { // uma malha por material (só os vértices dele)
          const sub = IDX.subarray(m.start, m.start + m.count), map = new Map(), vs = []; for (const v of sub) if (!map.has(v)) { map.set(v, vs.length); vs.push(v); }
          const n = vs.length, pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), tan = new Float32Array(n * 4), uv = new Float32Array(n * 2), col = new Float32Array(n * 4), jo = new Float32Array(n * 4), we = new Float32Array(n * 4);
          const c = m.color || [1, 1, 1, 1], code = m.skin ? 0.76 : 0.83;
          vs.forEach((v, i) => { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = P[v * 3 + k]; nrm[i * 3 + k] = N8[v * 3 + k] / 127; } for (let k = 0; k < 4; k++) { tan[i * 4 + k] = T8[v * 4 + k] / 127; jo[i * 4 + k] = J[v * 4 + k]; we[i * 4 + k] = W[v * 4 + k] / 255; }
            uv[i * 2] = UV[v * 2]; uv[i * 2 + 1] = UV[v * 2 + 1]; col[i * 4] = Math.pow(c[0], 1 / 2.2); col[i * 4 + 1] = Math.pow(c[1], 1 / 2.2); col[i * 4 + 2] = Math.pow(c[2], 1 / 2.2); col[i * 4 + 3] = code; });
          for (let i = 0; i < n; i++) { const s = we[i * 4] + we[i * 4 + 1] + we[i * 4 + 2] + we[i * 4 + 3] || 1; for (let k = 0; k < 4; k++) we[i * 4 + k] /= s; }
          const idx = new Uint32Array(sub.length); for (let i = 0; i < sub.length; i++) idx[i] = map.get(sub[i]);
          const mesh = R.createMesh({ pos, nrm, col, joints: jo, weights: we, uv: m.base ? uv : (m.nrm ? uv : null), tan: m.nrm ? tan : null, idx, keepData: false });
          const [tex, nrmTex] = await Promise.all([this._texture(m.base), this._texture(m.nrm)]);
          parts.push({ mesh, tex, nrmTex, rough: Math.max(0.35, Math.min(1, m.rough ?? 0.8)), metal: Math.min(1, m.metal ?? 0) * 0 }); done++; this._bar(0.6 + 0.4 * done / hdr.mats.length, label); }
        this.cache.set(f, parts); return parts; }
      catch (e) { console.warn('Personagem (GLB original) não carregou:', e.message); this.g.ui && this.g.ui.toast && this.g.ui.toast('Não foi possível carregar o personagem original — usando o modelo simples', 'warn'); return null; }
      finally { this.loading.delete(f); this._bar(null); } })();
    this.loading.set(f, p); return p; }
  // itens de desenho do personagem (mesmo modelo/ossos para todas as partes)
  push(items, parts, model, bones, sphere, alpha) { if (!parts) return; for (const q of parts) items.push({ mesh: q.mesh, model, bones, tex: q.tex || undefined, nrmTex: q.nrmTex || undefined, orig: true, rough: q.rough, metal: q.metal, sphere, alpha, rim: 0.2 }); }
}
