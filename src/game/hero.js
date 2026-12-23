// Personagem do jogador: o modelo GLB original enviado (modular_character_male_integrated_to_ue4_als.glb), sem remodelar.
// Cada uma das 16 figuras do arquivo foi separada com as MESMAS malhas, UVs, normais, tangentes e materiais, só girada/escalada
// para o tamanho do jogo e com braços/pernas encaixados nos ossos (para andar). Texturas na resolução original (4K):
// cor base em JPG e mapa de normais em WebP (o PNG original tinha 285 MB). Carregamento assíncrono com indicador.
// MODULAR: um corpo (figura 0) + cada roupa do arquivo como peça separada (vestida conforme o item equipado; as roupas
// estão espalhadas pelo mapa) + cabelos (social, moicano, rabo de cavalo, careca). Cor da pele, do cabelo e da roupa
// inicial são escolhidas na criação (troca de cor preservando o detalhe da textura).
export const HERO_COUNT = 0; export const HERO_NAMES = [];
export const HERO_HAIR = { social: 'Social', moicano: 'Moicano', rabo: 'Rabo de cavalo', careca: 'Careca' };
const HAIR_KEY = { social: 'hair_social', moicano: 'hair_mohawk', rabo: 'hair_ponytail' };
// item equipado → peça de roupa do modelo
export const GARMENT = { camiseta: 'tshirt', shirt: 'tshirt2', rags_shirt: 'tshirt2', impro_clothes: 'tshirt2', top_f: 'tshirt2', camisa_botao: 'shirt', camisa_social: 'shirt1', camisa_xadrez: 'shirt2', camisa_estampada: 'shirt3', milshirt: 'shirt1', camo: 'shirt2', desert_robe: 'shirt', jaqueta: 'jacket', blazer: 'blazer', hoodie: 'jacket', coat: 'blazer', parka: 'jacket', fur_coat: 'jacket', heat_coat: 'jacket',
  shorts: 'shorts3', bermuda_clara: 'shorts2', sunga: 'shorts1', short_f: 'shorts2', rags_pants: 'shorts1', calca_jeans: 'jeans', pants: 'jeans', calca_social: 'pant5', calca_cargo: 'pantF', calca_sarja: 'pantF1', milpants: 'pantF', fur_pants: 'pantF2', desert_pants: 'pantF1', heat_pants: 'pant5',
  tenis: 'sneakers', tenis_esportivo: 'sneakers2', fibershoes: 'sneakers2', rags_shoes: 'sneakers2', sapato: 'shoes', sapato_marrom: 'shoes1', bota: 'boots', clothboots: 'shoes1', leatherboots: 'shoes1', milboots: 'shoes' };
const SLOT_DEF = { shirt: 'tshirt2', pants: 'jeans', shoes: 'sneakers' };
// cor de algumas peças do jogo (recolore a textura); as roupas do mapa usam a cor original
const ITEM_COL = { bota: 0x343438, milshirt: 0x4e5a36, camo: 0x55603c, milpants: 0x4a5634, milboots: 0x24221e, parka: 0x3a5a3a, fur_coat: 0x8a6a48, fur_pants: 0x6a4a30, heat_coat: 0xb4b8bc, heat_pants: 0xa4a8ac, desert_robe: 0xe2d2a6, desert_pants: 0xd8c8a0, rags_shirt: 0x8a7a62, rags_pants: 0x7a6a52, rags_shoes: 0x4a3a2e, shirt: 0xb89a6a, pants: 0x5a4632, fibershoes: 0xa89060, leatherboots: 0x5a3a22, hoodie: 0x3a3c44, coat: 0x4a3a30, impro_clothes: 0x9a8a6a };
const rgb = (n) => [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
const DIR = 'assets/models/heroi/';
const NRM_EXT = { t2: 'webp', t3: 'webp', t5: 'webp', t7: 'webp', t8: 'webp', t10: 'webp', t12: 'webp', t14: 'webp', t16: 'webp', t18: 'webp', t20: 'webp' };
export class HeroModels {
  constructor(game) { this.g = game; this.tex = new Map(); this.loading = new Map(); }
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
  // biblioteca (hero.bin): corpo, roupas e cabelos — carrega uma vez
  loadLib() { if (this.lib) return Promise.resolve(this.lib); if (this._libP) return this._libP;
    this._libP = (async () => { const label = 'Carregando personagem…'; this._bar(0, label);
      try { const buf = await this._fetch(DIR + 'hero.bin', (k) => this._bar(k * 0.7, label)); const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength); const hl = dv.getUint32(0, true);
        const hdr = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + hl))); const base = 4 + hl; const L = { parts: new Map(), hide: {} };
        for (const [k, b64] of Object.entries(hdr.hide || {})) { const t = atob(b64), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); L.hide[k] = u; }
        let done = 0; for (const ph of hdr.parts) { let o = base + ph.off; const take = (Type, n) => { const bytes = n * Type.BYTES_PER_ELEMENT; const a = new Type(buf.buffer.slice(buf.byteOffset + o, buf.byteOffset + o + bytes)); o += bytes; return a; };
          const nv = ph.nv, D = { P: take(Float32Array, nv * 3), N8: take(Int8Array, nv * 3), T8: take(Int8Array, nv * 4), UV: take(Float32Array, nv * 2), J: take(Uint8Array, nv * 4), W: take(Uint8Array, nv * 4), IDX: take(ph.i32 ? Uint32Array : Uint16Array, ph.ni) };
          const part = { key: ph.key, slot: ph.slot, name: ph.name, D, mats: ph.mats, subs: [] };
          for (const m of ph.mats) { const [tex, nrmTex] = await Promise.all([this._texture(m.base), this._texture(m.nrm)]); const sub = { m, tex, nrmTex, rough: Math.max(0.35, Math.min(1, m.rough ?? 0.8)), lum: m.lum || 0.5 }; if (!(ph.key === 'body' && /Body1/.test(m.name))) sub.mesh = this._mesh(D, m.start, m.count, m); part.subs.push(sub); }
          L.parts.set(ph.key, part); done++; this._bar(0.7 + 0.3 * done / hdr.parts.length, label); }
        this.lib = L; return L; }
      catch (e) { console.warn('Personagem não carregou:', e.message); this.g.ui && this.g.ui.toast && this.g.ui.toast('Não foi possível carregar o personagem — usando o modelo simples', 'warn'); this._libP = null; return null; }
      finally { this._bar(null); } })(); return this._libP; }
  // compat: load(f) carrega a biblioteca; cache.has(...) diz se já está pronta
  load() { return this.loadLib(); }
  get cache() { const me = this; return { has: () => !!me.lib, get: () => me.lib }; }
  _mesh(D, start, count, m, triMask) { const { P, N8, T8, UV, J, W, IDX } = D; const sub = IDX.subarray(start, start + count); const map = new Map(), vs = [], tri = [];
    for (let t = 0; t < sub.length; t += 3) { if (triMask && triMask(t / 3)) continue; for (let k = 0; k < 3; k++) { const v = sub[t + k]; if (!map.has(v)) { map.set(v, vs.length); vs.push(v); } tri.push(map.get(v)); } }
    const n = vs.length; if (!n) return null; const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), tan = new Float32Array(n * 4), uv = new Float32Array(n * 2), col = new Float32Array(n * 4), jo = new Float32Array(n * 4), we = new Float32Array(n * 4);
    const c = m.color || [1, 1, 1, 1], code = m.skin ? 0.76 : 0.83;
    vs.forEach((v, i) => { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = P[v * 3 + k]; nrm[i * 3 + k] = N8[v * 3 + k] / 127; } let s = 0; for (let k = 0; k < 4; k++) { tan[i * 4 + k] = T8[v * 4 + k] / 127; jo[i * 4 + k] = J[v * 4 + k]; we[i * 4 + k] = W[v * 4 + k] / 255; s += we[i * 4 + k]; } s = s || 1; for (let k = 0; k < 4; k++) we[i * 4 + k] /= s;
      uv[i * 2] = UV[v * 2]; uv[i * 2 + 1] = UV[v * 2 + 1]; col[i * 4] = Math.pow(c[0], 1 / 2.2); col[i * 4 + 1] = Math.pow(c[1], 1 / 2.2); col[i * 4 + 2] = Math.pow(c[2], 1 / 2.2); col[i * 4 + 3] = m.hair ? 0.83 : code; });
    return this.g.renderer.createMesh({ pos, nrm, col, joints: jo, weights: we, uv: m.base || m.nrm ? uv : null, tan: m.nrm ? tan : null, idx: new Uint32Array(tri), keepData: false }); }
  garment(slot, id) { if (!id) return null; return GARMENT[id] || SLOT_DEF[slot] || null; }
  // peças a desenhar para uma aparência (corpo sem as partes cobertas + roupas + cabelo), com cache por combinação
  outfit(Lk) { const L = this.lib; if (!L) return null; const q = Lk.heq || {}; const gs = { shirt: this.garment('shirt', q.shirt), pants: this.garment('pants', q.pants), shoes: this.garment('shoes', q.shoes) }; const hs = HAIR_KEY[Lk.hairStyle] ? Lk.hairStyle : (Lk.hairStyle === 'careca' ? 'careca' : ['longo', 'coque', 'trancas', 'rabo'].includes(Lk.hairStyle) ? 'rabo' : 'social');
    const userC = { shirt: q.shirt === 'camiseta' ? Lk.shirtCol : null, pants: q.pants === 'shorts' ? Lk.shortCol : null, shoes: q.shoes === 'tenis' ? Lk.shoeCol : null };
    const key = JSON.stringify([gs, hs, Lk.skin, Lk.hair, userC, q]); this._oc = this._oc || new Map(); if (this._oc.has(key)) return this._oc.get(key);
    const out = [], B = L.parts.get('body'), on = Object.values(gs).filter(Boolean); const skin = Lk.skin != null ? [...rgb(Lk.skin), 1] : null;
    for (const s of B.subs) { if (/Body1/.test(s.m.name)) { if (!s._bm) s._bm = new Map(); const hk = on.join(','); if (!s._bm.has(hk)) s._bm.set(hk, this._mesh(B.D, s.m.start, s.m.count, s.m, (t) => on.some((g) => { const h = L.hide[g]; return h && (h[t >> 3] >> (7 - (t & 7))) & 1; }))); const mesh = s._bm.get(hk); if (mesh) out.push({ ...s, mesh, recol: skin }); }
      else out.push({ ...s, recol: skin }); }
    for (const [slot, g] of Object.entries(gs)) { const P = g && L.parts.get(g); if (!P) continue; const id = q[slot]; const c = userC[slot] != null ? userC[slot] : ITEM_COL[id]; for (const s of P.subs) if (s.mesh) out.push({ ...s, recol: c != null ? [...rgb(c), 0.92] : null }); }
    if (HAIR_KEY[hs]) { const P = L.parts.get(HAIR_KEY[hs]); if (P) for (const s of P.subs) if (s.mesh) out.push({ ...s, recol: [...rgb(Lk.hair != null ? Lk.hair : 0x3b2417), 1], lum: 1 }); }
    if (this._oc.size > 40) this._oc.clear(); this._oc.set(key, out); return out; }
  // itens de desenho do personagem (mesmo modelo/ossos para todas as partes)
  push(items, parts, model, bones, sphere, alpha) { if (!parts) return; for (const q of parts) items.push({ mesh: q.mesh, model, bones, doubleSided: true, inner: true, tex: q.tex || undefined, nrmTex: q.nrmTex || undefined, orig: true, rough: q.rough, metal: 0, recol: q.recol || undefined, recolLum: q.lum, tint: q.tint, sphere, alpha, rim: 0.2 }); }
}
