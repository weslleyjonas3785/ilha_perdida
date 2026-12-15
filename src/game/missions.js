// Arthur, o NPC de missões: aparece num lugar sorteado do mapa ao lado da van dele (área segura em volta), fica marcado
// com um círculo amarelo no mapa e, falando com ele (E), abre o livro de missões — Leve, Médio e Difícil.
// Ao aceitar, o que a missão precisa nasce no mundo (animais, saqueadores com o documento, encomenda na cidade,
// amostra na zona tóxica, documentos na base militar, remédios no laboratório, sentinela, robôs, soldados…).
import { ITEMS } from './items.js';
import { carMesh, carSpec } from './props.js';
import { mat4, rng } from '../engine/math.js';

export const SAFE_R = 25; const MOVE_MS = 45 * 60 * 1000; // ele muda de lugar a cada 45 min (vida real)
const Q_ITEMS = {
  q_pkg: { name: 'Encomenda do Arthur', icon: '📦', stack: 1, type: 'resource', kg: 1.5, quest: true, desc: 'Uma caixa lacrada que o Arthur pediu para buscar. Leve até ele.' },
  q_doc: { name: 'Documento roubado', icon: '📄', stack: 1, type: 'resource', kg: 0.05, quest: true, desc: 'Papéis que os saqueadores roubaram do Arthur. Leve até ele.' },
  q_sample: { name: 'Amostra tóxica', icon: '🧪', stack: 1, type: 'resource', kg: 0.3, quest: true, desc: 'Frasco com a névoa tóxica coletada na zona contaminada. Leve até o Arthur.' },
  q_mildoc: { name: 'Documentos militares', icon: '🗂️', stack: 1, type: 'resource', kg: 0.2, quest: true, desc: 'Pasta com documentos sigilosos da base militar. Leve até o Arthur.' },
  q_meds: { name: 'Remédios do laboratório', icon: '💊', stack: 1, type: 'resource', kg: 0.4, quest: true, desc: 'Caixa de remédios do laboratório. Leve até o Arthur.' },
};
for (const [k, v] of Object.entries(Q_ITEMS)) if (!ITEMS[k]) ITEMS[k] = v;

const R = (a) => a.filter(([id]) => ITEMS[id]);
const REWARD = {
  leve: () => R([['canned', 3], ['water', 2], ['bandage', 2], ['ammo42', 15]]),
  medio: () => R([['medkit', 1], ['ammo555', 30], ['shells', 12], ['canned', 4], ['pack_medium', 1]]),
  dificil: () => R([['vest', 1], ['nvg', 1], ['hg_frag', 2], ['ammo555', 60], ['medkit', 2]]),
};
// modelos de missão: kill = matar (conta só os que a missão criou ou, sem criar, qualquer um perto de você);
// bring = entregar itens; fetch = item especial que nasce num lugar (ou com um NPC) e precisa ser entregue
const T = {
  leve: [
    { id: 'javali', name: 'Caçada de javali', txt: 'Mate 2 javalis e traga 3 carnes de javali e 2 couros.', kill: { kind: 'boar', n: 2, spawn: 'near' }, bring: [['meat_boar', 3], ['leather', 2]] },
    { id: 'vacas', name: 'Carne pro acampamento', txt: 'Mate 2 vacas e traga 4 carnes de vaca.', kill: { kind: 'cow', n: 2, spawn: 'near' }, bring: [['meat_cow', 4]] },
    { id: 'galinhas', name: 'Galinhada', txt: 'Mate 3 galinhas e traga 3 carnes de galinha.', kill: { kind: 'chicken', n: 3, spawn: 'near' }, bring: [['meat_chicken', 3]] },
    { id: 'lenha', name: 'Lenha para a van', txt: 'Junte e traga 30 madeiras.', bring: [['wood', 30]] },
    { id: 'pedras', name: 'Pedras para o fogão', txt: 'Junte e traga 25 pedras.', bring: [['stone', 25]] },
    { id: 'fibra', name: 'Costura', txt: 'Traga 20 fibras e 3 couros.', bring: [['fiber', 20], ['leather', 3]] },
  ],
  medio: [
    { id: 'encomenda', name: 'Encomenda na cidade', txt: 'Entre na cidade marcada no mapa, ache a encomenda do Arthur e traga para ele.', fetch: { item: 'q_pkg', where: 'city' } },
    { id: 'documento', name: 'Documento roubado', txt: 'Um bando de saqueadores roubou um documento do Arthur. Mate o líder (marcado no mapa) e traga o documento.', fetch: { item: 'q_doc', where: 'bandits' } },
    { id: 'saqueadores', name: 'Limpar a estrada', txt: 'Mate os 5 saqueadores que estão no lugar marcado no mapa.', kill: { kind: 'bandit', n: 5, spawn: 'mark' } },
    { id: 'andarilho', name: 'Cobrança', txt: 'Mate 4 Carregadores ou soldados na região marcada.', kill: { kind: 'porter', n: 4, spawn: 'mark' } },
  ],
  dificil: [
    { id: 'toxica', name: 'Amostra da névoa', txt: 'Entre na zona tóxica (use a roupa R.A.T ou aguente o veneno), pegue a amostra marcada no mapa e traga.', fetch: { item: 'q_sample', where: 'toxic' } },
    { id: 'sentinela', name: 'Derrubar a sentinela', txt: 'Destrua a sentinela (mecha de combate) marcada no mapa.', kill: { kind: 'mecha', n: 1, spawn: 'mark', at: 'military' } },
    { id: 'robos', name: 'Ferro-velho', txt: 'Destrua 6 robôs no lugar marcado no mapa.', kill: { kind: 'robot', n: 6, spawn: 'mark', spawnKind: 'hunter' } },
    { id: 'militares', name: 'Baixas militares', txt: 'Mate 6 soldados na base militar marcada.', kill: { kind: 'milsoldier', n: 6, spawn: 'mark', at: 'military' } },
    { id: 'mildoc', name: 'Documentos da base', txt: 'Entre na base militar marcada, pegue os documentos sigilosos e traga.', fetch: { item: 'q_mildoc', where: 'military' } },
    { id: 'remedios', name: 'Remédios do laboratório', txt: 'Entre no laboratório marcado, pegue os remédios e traga.', fetch: { item: 'q_meds', where: 'lab' } },
  ],
};
const TIER_NAME = { leve: 'Leve', medio: 'Médio', dificil: 'Difícil' };
const TIER_COL = { leve: '#5fbf5f', medio: '#e0a63a', dificil: '#e05050' };

export class Missions {
  constructor(g) { this.g = g; this.ar = null; this.cur = null; this.offers = null; this.c = null; this.open = false; this._vanMesh = null; this.done = 0; }
  serialize() { const a = this.ar; return { ar: a ? { x: a.x, z: a.z, yaw: a.yaw, until: a.until } : null, cur: this.cur, offers: this.offers, done: this.done }; }
  load(s) { this._despawnArthur(); this.ar = null; this.cur = null; this.offers = null; this.done = 0; if (!s) return; this.done = s.done || 0; this.offers = s.offers || null; this.cur = s.cur || null;
    if (this.cur) { if (this.cur.spawned) this.cur.spawned = false; if (this.cur.targets) this.cur.targets = []; } if (s.ar && s.ar.until > Date.now()) this._placeAt(s.ar.x, s.ar.z, s.ar.yaw, s.ar.until, true); }
  reset() { this.load(null); }

  // ---------- onde o Arthur aparece ----------
  _pickSpot() { const g = this.g, w = g.world, P = g.player.pos; const V = (w.vehicleSpots || []).filter((v) => { const d = Math.hypot(v.x - P[0], v.z - P[2]); return d > 220 && d < 1100 && !(w.toxicAt(v.x, v.z) > 0) && !(w.siteAt && w.siteAt(v.x, v.z, 40)); });
    if (V.length) { const v = V[Math.floor(Math.random() * V.length)]; return [v.x, v.z, v.yaw || 0]; }
    for (let k = 0; k < 200; k++) { const a = Math.random() * 6.283, d = 250 + Math.random() * 700; const x = P[0] + Math.cos(a) * d, z = P[2] + Math.sin(a) * d; if (w.toxicAt(x, z) > 0 || w.height(x, z) < 1.5) continue; return [x, z, Math.random() * 6.283]; } return [P[0] + 60, P[2] + 60, 0]; }
  _placeAt(x, z, yaw, until, quiet) { const g = this.g; this._despawnArthur(); const y = g.world.height(x, z); this.ar = { x, z, yaw, y, until };
    // van: colisor e posição do Arthur (ao lado da porta)
    if (this._vanCol) g.physics.remove(this._vanCol); const sp = carSpec(this._vanSeed()); this._vanCol = g.physics.add({ type: 'box', x, z, hx: sp.L / 2, hz: sp.W / 2, rot: yaw, y0: y, y1: y + sp.H });
    const s = Math.sin(yaw), c = Math.cos(yaw); this.ar.ax = x + c * 0 + s * 2.4; this.ar.az = z - s * 0 + c * 2.4; /* 2,4 m para o lado da van */ this.ar.ay = g.world.height(this.ar.ax, this.ar.az);
    if (!quiet) { g.ui.toast('🟡 O Arthur está nas redondezas, encontre ele para ajudar ele em suas missões', 'ok'); g.audio.play('skill', { vol: 0.5 }); } this.offers = null; }
  _vanSeed() { if (this._vs) return this._vs; for (let s = 11; s < 5000; s++) if (carSpec(s).type === 'van' && rng(s)() >= 0.18) return (this._vs = s); return (this._vs = 11); }
  _despawnArthur() { const c = this.c; if (c) { this.g.creatures.remove(c); this.c = null; } }

  // ---------- livro de missões ----------
  _roll() { const o = {}; for (const t of ['leve', 'medio', 'dificil']) { const L = T[t].slice().sort(() => Math.random() - 0.5).slice(0, 3); o[t] = L.map((m) => m.id); } this.offers = o; }
  _tpl(tier, id) { return T[tier].find((m) => m.id === id); }
  openBook() { const g = this.g; if (!this.offers) this._roll(); this.closeBook(); this.open = true; g.input.exitLock && g.input.exitLock(); if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
    const d = document.createElement('div'); d.id = 'questBook'; d.style.cssText = 'position:fixed;inset:0;z-index:9300;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55)'; document.body.appendChild(d);
    for (const ev of ['mousedown', 'pointerdown', 'touchstart', 'wheel']) d.addEventListener(ev, (e) => e.stopPropagation()); this._kd = (e) => { if (e.code === 'Escape' || e.code === 'Tab' || e.code === 'KeyE') { e.preventDefault(); e.stopPropagation(); this.closeBook(); } }; setTimeout(() => window.addEventListener('keydown', this._kd, true), 150);
    this._sig = JSON.stringify(this.progress()); this._renderBook(); g.audio.play('ui'); }
  closeBook() { const el = document.getElementById('questBook'); if (el) el.remove(); if (this._kd) { window.removeEventListener('keydown', this._kd, true); this._kd = null; } if (this.open) { this.open = false; this.g.input.wantLock = true; } }
  _renderBook() { const d = document.getElementById('questBook'); if (!d) return; const cur = this.cur, it = (id) => ITEMS[id] ? `${ITEMS[id].icon} ${ITEMS[id].name}` : id;
    const rew = (L) => L.map(([id, n]) => `${n}× ${it(id)}`).join(', ');
    let body = '';
    if (cur) { const tp = this._tpl(cur.tier, cur.id), pr = this.progress();
      body = `<div style="border:2px solid ${TIER_COL[cur.tier]};border-radius:10px;padding:12px;margin-bottom:10px;background:rgba(0,0,0,.18)"><div style="font-size:13px;color:${TIER_COL[cur.tier]};font-weight:700">MISSÃO EM ANDAMENTO · ${TIER_NAME[cur.tier]}</div><div style="font-size:20px;font-weight:700;margin:4px 0">${tp.name}</div><div>${tp.txt}</div>
        <ul style="margin:8px 0 6px 18px;padding:0">${pr.lines.map((l) => `<li style="color:${l.ok ? '#7ad67a' : '#f2e6c8'}">${l.ok ? '✔' : '○'} ${l.t}</li>`).join('')}</ul><div style="font-size:13px;opacity:.85">Recompensa: ${rew(cur.reward)}</div>
        <div style="margin-top:10px;display:flex;gap:8px"><button data-q="deliver" ${pr.ok ? '' : 'disabled'} style="${btn('#2f7a3a')}${pr.ok ? '' : 'opacity:.45;'}">Entregar</button><button data-q="quit" style="${btn('#7a2f2f')}">Desistir da missão</button></div></div>`; }
    const cols = ['leve', 'medio', 'dificil'].map((t) => `<div style="flex:1;min-width:220px"><h3 style="margin:0 0 8px;color:${TIER_COL[t]};font-size:18px;border-bottom:2px solid ${TIER_COL[t]};padding-bottom:4px">${TIER_NAME[t]}</h3>${this.offers[t].map((id) => { const m = this._tpl(t, id); if (!m) return '';
      return `<div style="background:rgba(0,0,0,.12);border-radius:8px;padding:8px;margin-bottom:8px"><div style="font-weight:700;font-size:15px">${m.name}</div><div style="font-size:13px;margin:3px 0 6px">${m.txt}</div><div style="font-size:12px;opacity:.85">Recompensa: ${rew(REWARD[t]())}</div>${cur ? '' : `<button data-q="take" data-t="${t}" data-id="${id}" style="${btn(TIER_COL[t])}margin-top:6px">Aceitar</button>`}</div>`; }).join('')}</div>`).join('');
    d.innerHTML = `<div style="background:linear-gradient(#efe2c2,#e2d0a6);color:#3a2a14;border:6px solid #6a4a26;border-radius:14px;box-shadow:0 14px 50px rgba(0,0,0,.7);padding:16px 20px;width:min(980px,94vw);max-height:88vh;overflow:auto;font-family:Barlow,sans-serif">
      <div style="display:flex;justify-content:space-between;align-items:center"><div><div style="font-size:26px;font-weight:800">📖 Livro de missões do Arthur</div><div style="font-size:13px;opacity:.8">"Me ajuda que eu te pago bem. Uma missão de cada vez." · Missões feitas: ${this.done}</div></div><button data-q="close" style="${btn('#6a4a26')}">Fechar (Esc)</button></div>
      <div style="margin-top:10px">${body}</div><div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:6px">${cols}</div></div>`;
    d.querySelectorAll('[data-q]').forEach((b) => b.onclick = () => { const q = b.dataset.q; if (q === 'close') return this.closeBook(); if (q === 'take') this.accept(b.dataset.t, b.dataset.id); if (q === 'deliver') this.deliver(); if (q === 'quit') this.quit(); if (q === 'sell' && this.g.plant) this.g.plant.sellToArthur(); this._renderBook(); }); }
  _salePanel() { const g = this.g, P = g.plant; if (!P) return ''; const L = P.sealedIn(), dirty = L.filter((e) => e.rad).length, val = L.reduce((a, e) => a + Math.round(50000 * ITEMS[e.id].maletaS / 15), 0);
    return `<div style="margin-top:10px;border:2px solid #8a6a2a;border-radius:10px;padding:10px 12px;background:rgba(255,220,120,.25);display:flex;align-items:center;gap:12px;flex-wrap:wrap"><div style="flex:1;min-width:240px"><div style="font-weight:800;font-size:16px">☢️ Compro maletas de urânio seladas</div><div style="font-size:13px">"Maleta cheia (15/15), lavada no rio: pago 🪙 50.000." · Seu saldo: <b>${'🪙 ' + Math.round(P.saldo).toLocaleString('pt-BR')}</b></div>${L.length ? `<div style="font-size:13px;margin-top:3px">Você tem ${L.length} maleta(s) selada(s)${dirty ? ` — <b style="color:#a02020">${dirty} ainda contaminada(s): lave no rio</b>` : ` = <b>🪙 ${val.toLocaleString('pt-BR')}</b>`}</div>` : ''}</div>${L.length ? `<button data-q="sell" ${dirty ? 'disabled' : ''} style="${btn('#8a6a1a')}${dirty ? 'opacity:.45;' : ''}">Vender maletas</button>` : ''}</div>`; }

  accept(tier, id) { const g = this.g, m = this._tpl(tier, id); if (!m || this.cur) return; const cur = { tier, id, kills: 0, reward: REWARD[tier](), mark: null, spawned: false, targets: [] };
    if (m.fetch || (m.kill && m.kill.spawn === 'mark')) { const where = m.fetch ? m.fetch.where : m.kill.at || 'wild'; const p = this._markFor(where); if (!p) { g.ui.toast('Não achei lugar para essa missão agora — escolha outra', 'warn'); return; } cur.mark = p; }
    this.cur = cur; if (m.fetch && m.fetch.where !== 'bandits') this._dropQuestItem(); if (m.kill && m.kill.spawn === 'near') this._spawnKill(true);
    g.ui.toast(`📖 Missão aceita: <b>${m.name}</b> — ${m.txt}`, 'ok'); g.audio.play('ui'); }
  quit() { if (!this.cur) return; for (const c of this._targets()) if (!c.dead) this.g.creatures.remove(c); const it = this._tpl(this.cur.tier, this.cur.id); if (it && it.fetch) { const q = it.fetch.item; this.g.drops = this.g.drops.filter((d) => !(d.items || []).some((x) => x && x[0] === q)); const n = this.g.inv.count(q); if (n) this.g.inv.remove(q, n); } this.cur = null; this.g.ui.toast('Missão abandonada', 'info'); }
  progress() { const g = this.g, cur = this.cur; if (!cur) return { ok: false, lines: [] }; const m = this._tpl(cur.tier, cur.id), lines = [];
    if (m.kill) lines.push({ t: `Mortos: ${Math.min(cur.kills, m.kill.n)} / ${m.kill.n} ${this._killName(m.kill.kind)}`, ok: cur.kills >= m.kill.n });
    for (const [id, n] of m.bring || []) { const h = g.inv.count(id); lines.push({ t: `${ITEMS[id] ? ITEMS[id].name : id}: ${Math.min(h, n)} / ${n}`, ok: h >= n }); }
    if (m.fetch) lines.push({ t: `${ITEMS[m.fetch.item].name} no inventário`, ok: g.inv.count(m.fetch.item) > 0 });
    return { ok: lines.every((l) => l.ok), lines }; }
  _killName(k) { return { boar: 'javalis', cow: 'vacas', chicken: 'galinhas', bandit: 'saqueadores', porter: 'carregadores/soldados', mecha: 'sentinela', robot: 'robôs', milsoldier: 'soldados' }[k] || k; }
  deliver() { const g = this.g, cur = this.cur; if (!cur || !this.progress().ok) return; const m = this._tpl(cur.tier, cur.id);
    for (const [id, n] of m.bring || []) g.inv.remove(id, n); if (m.fetch) g.inv.remove(m.fetch.item, 1);
    let lost = []; for (const [id, n] of cur.reward) { const k = g.inv.add(id, n); if (k < n) lost.push([id, n - k]); } if (lost.length) g.dropNear(lost, 'Parte da recompensa ficou no chão (inventário cheio)');
    this.cur = null; this.done++; this._roll(); g.audio.play('skill'); g.ui.toast(`✅ Missão concluída! O Arthur te pagou: ${cur.reward.map(([id, n]) => `${n}× ${ITEMS[id].name}`).join(', ')}`, 'ok'); }

  // ---------- lugares e coisas que a missão cria ----------
  _markFor(where) { const g = this.g, w = g.world, P = g.player.pos, far = (x, z) => Math.hypot(x - P[0], z - P[2]);
    const pick = (L) => L.length ? L[Math.floor(Math.random() * Math.min(L.length, 3))] : null;
    if (where === 'city') { const L = w.sites.filter((s) => (s.kind === 'city' || s.kind === 'village') && !s.toxic && !(w.toxicAt(s.x, s.z) > 0)).sort((a, b) => far(a.x, a.z) - far(b.x, b.z)); const s = pick(L); if (!s) return null; const sp = (w.crateSpots || []).filter((c) => Math.hypot(c.x - s.x, c.z - s.z) < 90 && !c.toxic); const c = sp.length ? sp[Math.floor(Math.random() * sp.length)] : null; return c ? { x: c.x, z: c.z, y: c.y, name: s.name } : { x: s.x, z: s.z, name: s.name }; }
    if (where === 'military') { const L = w.sites.filter((s) => s.kind === 'military').sort((a, b) => far(a.x, a.z) - far(b.x, b.z)); const s = pick(L); return s ? { x: s.x + (Math.random() - 0.5) * 20, z: s.z + (Math.random() - 0.5) * 20, name: s.name } : null; }
    if (where === 'lab') { const L = (g.labs && g.labs.list || []).map((a) => ({ x: a.b.x, z: a.b.z, y: a.y })).sort((a, b) => far(a.x, a.z) - far(b.x, b.z)); const s = pick(L); return s ? { ...s, name: 'Laboratório' } : null; }
    if (where === 'toxic') { for (let k = 0; k < 400; k++) { const a = Math.random() * 6.283, d = 300 + Math.random() * 3000; const x = P[0] + Math.cos(a) * d, z = P[2] + Math.sin(a) * d; if (w.toxicAt(x, z) > 0.4 && w.height(x, z) > 1.5) return { x, z, name: 'Zona tóxica' }; } const s = w.sites.find((q) => q.toxic); return s ? { x: s.x + 30, z: s.z + 30, name: 'Zona tóxica' } : null; }
    for (let k = 0; k < 200; k++) { const a = Math.random() * 6.283, d = 300 + Math.random() * 500; const x = P[0] + Math.cos(a) * d, z = P[2] + Math.sin(a) * d; if (w.toxicAt(x, z) > 0 || w.height(x, z) < 1.5 || (w.siteAt && w.siteAt(x, z, 30))) continue; return { x, z, name: 'Local marcado' }; } return null; }
  _dropQuestItem() { const g = this.g, cur = this.cur, m = this._tpl(cur.tier, cur.id), p = cur.mark; if (!p) return; const y = p.y ?? g.world.height(p.x, p.z); g.drops.push({ items: [[m.fetch.item, 1]], x: p.x, y, z: p.z, box: true, rot: Math.random() * 6.28, quest: true }); }
  _targets() { return this.g.creatures.list.filter((c) => c.qm && this.cur && c.qm === this.cur.uid); }
  _spawnKill(near) { const g = this.g, cur = this.cur, m = this._tpl(cur.tier, cur.id), K = m.kill; cur.uid = cur.uid || Math.random().toString(36).slice(2, 8);
    const need = Math.max(0, K.n - cur.kills) - this._targets().filter((c) => !c.dead).length; if (need <= 0) return; const kind = K.spawnKind || (K.kind === 'robot' ? 'hunter' : K.kind);
    const P = g.player.pos, at = near ? (() => { const a = Math.random() * 6.283; return [P[0] + Math.cos(a) * 70, P[2] + Math.sin(a) * 70]; })() : [cur.mark.x, cur.mark.z];
    g.creatures.force = true; try { for (let i = 0; i < need; i++) { const c = g.creatures.spawnNear(kind, at[0], at[1], 2, 10 + i) || g.creatures.spawnNear(kind, at[0], at[1], 4, 24); if (!c) continue; c.qm = cur.uid; c.adminSpawn = true;
      if (c.def.ai === 'npc' && g.npcs && g.npcs._setup) { try { g.npcs._setup(c, kind); } catch (e) { /* ok */ } c.home = [c.pos[0], c.pos[2]]; c.homeR = 14; } } } finally { g.creatures.force = false; } }
  _spawnBandits() { const g = this.g, cur = this.cur, p = cur.mark; cur.uid = cur.uid || Math.random().toString(36).slice(2, 8); g.creatures.force = true;
    try { for (let i = 0; i < 4; i++) { const c = g.creatures.spawnNear('bandit', p.x, p.z, 2, 9); if (!c) continue; c.qm = cur.uid; c.adminSpawn = true; if (g.npcs && g.npcs._setup) { try { g.npcs._setup(c, 'bandit'); } catch (e) { /* ok */ } } c.home = [c.pos[0], c.pos[2]]; c.homeR = 10; if (i === 0) c.qmDoc = true; } } finally { g.creatures.force = false; } }
  onKilled(c) { const cur = this.cur; if (!cur) return; const m = this._tpl(cur.tier, cur.id), g = this.g;
    if (c.qmDoc && c.qm === cur.uid) { const y = g.world.height(c.pos[0], c.pos[2]); g.drops.push({ items: [['q_doc', 1]], x: c.pos[0] + 0.6, y, z: c.pos[2], box: true, rot: 0, quest: true }); g.ui.toast('📄 O líder dos saqueadores deixou cair o documento do Arthur', 'ok'); }
    if (!m.kill) return; const K = m.kill; const P = g.player.pos; const match = K.kind === 'robot' ? c.def.robot : K.kind === 'porter' ? (c.kind === 'porter' || c.kind === 'milsoldier') : c.kind === K.kind;
    if (!match) return; if (c.qm !== cur.uid && Math.hypot(c.pos[0] - P[0], c.pos[2] - P[2]) > 120) return; cur.kills++; if (cur.kills <= K.n) g.ui.toast(`🎯 ${this._tpl(cur.tier, cur.id).name}: ${Math.min(cur.kills, K.n)} / ${K.n}`, 'info'); }

  // ---------- por quadro ----------
  update(dt) { const g = this.g; if (g.state !== 'playing' && !g.dedicated) return; const now = Date.now(); const P = g.player;
    { const sp = g.safes && g.safes.arthurSpot(P.pos); if (sp) { if (!this.ar || Math.hypot(this.ar.x - sp[0], this.ar.z - sp[1]) > 1) this._placeAt(sp[0], sp[1], sp[2], 1e15, !!this.ar); } /* o Arthur fica fixo no motorhome das Áreas Safe (a mais perto de você) */
      else if (!this.ar || now > this.ar.until) { const [x, z, yaw] = this._pickSpot(); this._placeAt(x, z, yaw, now + MOVE_MS); } }
    const A = this.ar, d = Math.hypot(A.ax - P.pos[0], A.az - P.pos[2]);
    if (d < 170 && (!this.c || this.c.dead || !g.creatures.list.includes(this.c))) { const c = g.creatures.spawnAt('arthur', A.ax, A.ay + 0.05, A.az); if (c) { c.quest = true; c.yaw = A.yaw + Math.PI / 2; this.c = c; } }
    else if (d > 230 && this.c) this._despawnArthur();
    // área segura: ninguém hostil entra; quem estiver dentro é empurrado para fora e esquece você
    const R2 = SAFE_R + 6; for (const c of g.creatures.list) { if (c.dead || c === this.c || !c.def.hostile) continue; const dx = c.pos[0] - A.ax, dz = c.pos[2] - A.az, r = Math.hypot(dx, dz); if (r > R2 || r < 0.01) continue;
      const push = Math.min(R2 - r, 6 * dt); c.pos[0] += dx / r * push; c.pos[2] += dz / r * push; c.alerted = 0; c.angry = 0; if (c.state === 'chase' || c.state === 'attack' || c.state === 'search') { c.state = 'wander'; c.goal = [A.ax + dx / r * (R2 + 15), A.az + dz / r * (R2 + 15)]; } c.target = null; c.lastSeen = null; }
    // missão: cria os alvos quando você chega perto do lugar marcado
    const cur = this.cur; if (cur) { const m = this._tpl(cur.tier, cur.id);
      if (cur.mark && Math.hypot(cur.mark.x - P.pos[0], cur.mark.z - P.pos[2]) < 200) {
        if (m.kill && m.kill.spawn === 'mark' && cur.kills < m.kill.n && !this._targets().some((c) => !c.dead)) this._spawnKill(false);
        if (m.fetch && m.fetch.where === 'bandits' && g.inv.count('q_doc') < 1 && !g.drops.some((q) => (q.items || []).some((x) => x && x[0] === 'q_doc')) && !this._targets().some((c) => !c.dead && c.qmDoc)) this._spawnBandits(); }
      if (m.kill && m.kill.spawn === 'near' && cur.kills < m.kill.n) { this._nearT = (this._nearT || 0) - dt; if (this._nearT <= 0) { this._nearT = 20; if (!this._targets().some((c) => !c.dead)) this._spawnKill(true); } }
      if (m.fetch && m.fetch.where !== 'bandits' && g.inv.count(m.fetch.item) < 1 && !g.drops.some((q) => (q.items || []).some((x) => x && x[0] === m.fetch.item))) this._dropQuestItem(); /* sumiu? volta para o lugar */ }
    if (this.open && d > 6) this.closeBook(); if (this.open) { const sig = JSON.stringify(this.progress()); if (sig !== this._sig) { this._sig = sig; this._renderBook(); } } }
  inSafe(p) { const A = this.ar; return !!A && Math.hypot(p[0] - A.ax, p[2] - A.az) < SAFE_R; }
  quest() { const c = this.c; if (!c) return; const P = this.g.player; c.pos[1] = this.g.world.height(c.pos[0], c.pos[2]); const d = Math.hypot(P.pos[0] - c.pos[0], P.pos[2] - c.pos[2]); if (d < 9) { const tgt = Math.atan2(P.pos[0] - c.pos[0], P.pos[2] - c.pos[2]); let df = tgt - c.yaw; df = Math.atan2(Math.sin(df), Math.cos(df)); c.yaw += df * 0.08; }
    if (c.clips && c.clips.idle && c.anim && c.anim.cur !== c.clips.idle && !c._idleSet) { c.anim.play(c.clips.idle, 0.3); c._idleSet = true; } }

  // ---------- desenho ----------
  render(items) { const A = this.ar; if (!A) return; const g = this.g, eye = g.cam.eye; if (Math.abs(A.x - eye[0]) > 220 || Math.abs(A.z - eye[2]) > 220) return;
    if (!this._vanMesh) this._vanMesh = g.renderer.createMesh(carMesh(this._vanSeed())); items.push({ mesh: this._vanMesh, model: mat4.compose([A.x, A.y, A.z], A.yaw), sphere: [A.x, A.y + 1, A.z, 4] }); }
  drawMap(c, map) { const A = this.ar; if (!A) return; const [a, b] = map.toScreen(A.ax, A.az), [a2] = map.toScreen(A.ax + 70, A.az); const rr = Math.max(10, Math.abs(a2 - a));
    c.save(); c.strokeStyle = '#ffd400'; c.lineWidth = 3; c.fillStyle = 'rgba(255,212,0,0.18)'; c.beginPath(); c.arc(a, b, rr, 0, 6.29); c.fill(); c.stroke(); c.fillStyle = '#ffd400'; c.beginPath(); c.arc(a, b, 4, 0, 6.29); c.fill();
    c.font = '700 13px Barlow, sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.strokeText('Arthur (missões)', a, b - rr - 5); c.fillText('Arthur (missões)', a, b - rr - 5);
    const m = this.cur && this.cur.mark; if (m) { const [x, y] = map.toScreen(m.x, m.z); c.strokeStyle = '#ff9a1a'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 9, 0, 6.29); c.stroke(); c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x + 6, y); c.moveTo(x, y - 6); c.lineTo(x, y + 6); c.stroke(); c.fillStyle = '#ffb04a'; c.strokeStyle = 'rgba(0,0,0,0.85)'; const t = '📖 ' + (this._tpl(this.cur.tier, this.cur.id).name); c.strokeText(t, x, y - 14); c.fillText(t, x, y - 14); }
    c.restore(); }
}
function btn(bg) { return `font:inherit;font-weight:700;padding:7px 14px;border-radius:8px;border:none;background:${bg};color:#fff;cursor:pointer;`; }
