import { iconSrc } from './farm_icons.js';
// Mercadores: aparecem em lugares sorteados do mapa (barraca + mercador), cada um com estoque aleatório (armas, munição,
// remédios, ferramentas, roupas…). Compra com o saldo (🪙). Em volta da barraca é área segura: os inimigos não entram.
// Ficam marcados no mapa e mudam de lugar (e de estoque) de tempos em tempos.
import { MeshBuilder, M, hex, shade } from '../engine/mesh.js';
import { mat4 } from '../engine/math.js';
import { ITEMS } from './items.js';
import { GUNS } from './weapons.js';
import { fmtSaldo } from './plant.js';
import { TOXIC, HALF } from './world.js';

const SELL_K = 0.4, N_MERCH = 0, /* mercador só nas 2 Safes */ SAFE_R = 22, MOVE_MS = 40 * 60 * 1000;
const GUN_P = { bow: 3000, bow2: 5000, crossbow: 7000, harpoon: 5000, pistol35: 8000, pistol: 10000, pistol65: 13000, shotgun: 15000, rifle540: 18000, rifle: 22000, rifle577: 26000, sniper745: 30000, sniper: 36000, sniper790: 45000, gl: 40000, rpg: 60000 };
const FIX = { medkit: 2500, firstaid: 1800, antibiotic: 1200, radpills: 1500, soap: 400, gascyl: 1500, torchtip: 1200, blowtorch: 6000, nvg: 9000, armor_titan: 20000, ratsuit: 25000, milhelmet: 3000, vest: 6000, scope4: 4000, scope8: 7000, rocket: 4000, gren_he: 1500, gren_gas: 1200, gren_smoke: 600,
  arrow: 40, shells: 90, circuit: 600, gunpowder: 200, ingot_titanium: 1500, titanium: 700, chainsaw: 9000, mdrill: 9000, jerrycan: 1500, gps: 4000, repairkit: 2000, gunkit: 2500, cleankit: 800, canned: 250, water: 200, honey: 300, bandage: 300, painkiller: 600 };
const NO = /^(dinheiro|q_|maleta|uranio|kit_|book_|blueprint|meat_human|cooked_human|burnt_)/;
function price(id) { const it = ITEMS[id]; if (FIX[id]) return FIX[id]; if (GUN_P[id]) return GUN_P[id]; const t = it.type;
  if (t === 'ammo') return /_ti$/.test(id) ? 160 : 60; if (t === 'medical') return 700; if (t === 'tool') return /titan/.test(id) ? 8000 : /iron/.test(id) ? 3000 : 1800; if (t === 'clothing') return 1500; if (t === 'backpack') return { pack_impro: 1500, pack_small: 3000, pack_medium: 5000, pack_large: 8000, pack_climb: 7000, milbag: 9000 }[id] || 4000;
  if (t === 'attachment') return /^sil_/.test(id) ? 4500 : 2000; if (t === 'part') return 2500; if (t === 'misc') return 1200; if (t === 'food') return 180; if (t === 'drink') return 200; if (t === 'machine') return 3500; return 150; }
const pick = (L, r) => L[Math.floor(r() * L.length)];
export function rollStock(r) { const all = Object.keys(ITEMS).filter((k) => !NO.test(k) && !ITEMS[k].quest); const by = (f) => all.filter((k) => f(ITEMS[k], k)); const out = []; const add = (id, qty, pack = 1) => { if (id && ITEMS[id] && !out.some((o) => o.id === id)) out.push({ id, qty, pack, p: Math.round(price(id) * pack * (0.85 + r() * 0.35) / 10) * 10 }); };
  const guns = Object.keys(GUN_P).filter((k) => ITEMS[k]); for (let k = 0; k < 2 + Math.floor(r() * 2); k++) { const g = pick(guns, r); add(g, 1); const a = GUNS[g] && GUNS[g].ammo; if (a && ITEMS[a]) add(a, 4 + Math.floor(r() * 5), a === 'rocket' || /^gren_/.test(a) ? 1 : 10); }
  for (let k = 0; k < 2; k++) add(pick(by((it) => it.type === 'ammo'), r), 3 + Math.floor(r() * 5), 10);
  for (let k = 0; k < 3; k++) add(pick(by((it) => it.type === 'medical'), r), 1 + Math.floor(r() * 3));
  for (let k = 0; k < 2; k++) add(pick(by((it, id) => it.type === 'tool' && !GUNS[id]), r), 1);
  add(pick(by((it) => it.type === 'clothing' || it.type === 'backpack'), r), 1); add(pick(by((it) => it.type === 'attachment' || it.type === 'misc'), r), 1 + Math.floor(r() * 2));
  for (let k = 0; k < 2; k++) add(pick(by((it) => it.type === 'food' || it.type === 'drink'), r), 2 + Math.floor(r() * 4)); add(pick(by((it) => it.type === 'part'), r), 1);
  if (r() < 0.5) add('gascyl', 1 + Math.floor(r() * 2)); if (r() < 0.5) add('soap', 2); return out; }

function stallMesh() { const mb = new MeshBuilder(); const wd = hex(0x7a5a3a), cv = hex(0xc8402a), cv2 = hex(0xe8d8b0);
  mb.setColor(wd, 0.63); for (const [x, z] of [[-1.6, -1], [1.6, -1], [-1.6, 1], [1.6, 1]]) mb.box(M(x, 1.25, z), 0.12, 2.5, 0.12, wd); mb.box(M(0, 0.9, -0.6), 3.4, 0.08, 1.0, wd); mb.box(M(0, 0.45, -0.6), 3.3, 0.9, 0.06, shade(wd, 0.8));
  for (let k = 0; k < 6; k++) { const c = k % 2 ? cv : cv2; mb.setColor(c, 0.83); mb.box(mat4.mul(mat4.create(), M(-1.5 + k * 0.6, 2.65, 0), M(0, 0, 0, 0, 1, 0.18, 0)), 0.6, 0.06, 2.6, c); }
  for (const [x, z, s, c] of [[-1, -0.6, 0.35, 0x9a7a50], [0.2, -0.55, 0.3, 0x4a6a3a], [1.1, -0.6, 0.4, 0x8a8e90], [2.3, 0.6, 0.6, 0x9a7a50], [2.3, -0.3, 0.5, 0xa08060]]) { mb.setColor(hex(c), 0.8); mb.box(M(x, (z > 0 || x > 2 ? 0 : 0.94) + s / 2, z), s * 1.3, s, s, hex(c)); }
  return mb.build(); }

export class Merchants {
  constructor(g) { this.g = g; this.key = 'merchants'; this.list = []; this.open = null;
    g.regSave('merchants', { save: () => this.list.map((m) => ({ x: m.x, z: m.z, yaw: m.yaw, until: m.until, stock: m.stock, name: m.name })), load: (d) => { this._despawnAll(); this.list = Array.isArray(d) ? d.filter((m) => m.until > Date.now()).map((m) => this._mk(m)) : []; } });
    g.regInteract((p) => { const out = []; for (const m of this.list) { if (Math.abs(m.ax - p[0]) > 4 || Math.abs(m.az - p[2]) > 4) continue; out.push({ x: m.ax, y: m.y + 1, z: m.az, r: 2.8, prio: 3, label: `🛒 Negociar com ${m.name}`, use: () => this.openShop(m) }); } return out; }); }
  // multiplayer: os mercadores são do mundo do dono; os amigos recebem a lista (lugar e estoque) e mandam as compras para ele
  applyNet(mc) { const by = new Map(this.list.map((m) => [m.name, m])); const keep = []; for (const o of mc) { const m = by.get(o.name); if (m && Math.abs(m.x - o.x) < 0.1 && Math.abs(m.z - o.z) < 0.1) { m.stock = o.stock; m.until = o.until; keep.push(m); by.delete(o.name); } else keep.push(this._mk(o)); }
    for (const m of by.values()) this._despawn(m); this.list = keep; if (this.open && !this.open.safe && !this.list.includes(this.open)) this.closeShop(); else if (this.open) this._render(); }
  netDeal(o) { const m = this.list.find((q) => q.name === o.name); if (!m) return; for (const [i, n] of Object.entries(o.buy || {})) { const s = m.stock[i]; if (s) s.qty = Math.max(0, s.qty - n); } }
  _mk(o) { return { ...o, y: this.g.world.height(o.x, o.z), ax: o.x + Math.sin(o.yaw) * 1.6, az: o.z + Math.cos(o.yaw) * 1.6, c: null, col: null }; }
  _despawnAll() { for (const m of this.list) this._despawn(m); }
  _despawn(m) { const g = this.g; if (m.c) { g.creatures.remove(m.c); m.c = null; } if (m.col) { g.physics.remove(m.col); m.col = null; } }
  // lugar sorteado em QUALQUER parte da ilha (terra firme, plano), sempre bem longe da névoa tóxica
  _bad(x, z) { const w = this.g.world; if (Math.hypot(x - TOXIC.x, z - TOXIC.z) < TOXIC.r + 220 || w.toxicAt(x, z) > 0) return true; return w.sites.some((s) => s.toxic && Math.hypot(x - s.x, z - s.z) < (s.r || 100) + 220); }
  _spot() { const g = this.g, w = g.world; for (let k = 0; k < 600; k++) { const x = (Math.random() * 2 - 1) * HALF * 0.92, z = (Math.random() * 2 - 1) * HALF * 0.92; if (this._bad(x, z)) continue; const h = w.height(x, z);
      if (h < 2 || h > 70 || (w.siteAt && w.siteAt(x, z, 25)) || (w.onRoad && w.onRoad(x, z, 4)) || (w.inLake && w.inLake(x, z, 10))) continue; if (this.list.some((m) => Math.hypot(m.x - x, m.z - z) < 1500)) continue;
      const e = 2, sl = Math.abs(w.height(x + e, z) - w.height(x - e, z)) + Math.abs(w.height(x, z + e) - w.height(x, z - e)); if (sl > 1.2) continue; return [x, z]; } return null; }
  idle(c) { const g = this.g, P = g.player; c.pos[1] = g.world.height(c.pos[0], c.pos[2]); const d = Math.hypot(P.pos[0] - c.pos[0], P.pos[2] - c.pos[2]); if (d < 10) { const tgt = Math.atan2(P.pos[0] - c.pos[0], P.pos[2] - c.pos[2]); let df = tgt - c.yaw; df = Math.atan2(Math.sin(df), Math.cos(df)); c.yaw += df * 0.08; }
    if (c.clips && c.clips.idle && c.anim && c.anim.cur !== c.clips.idle && !c._idleSet) { c.anim.play(c.clips.idle, 0.3); c._idleSet = true; } }
  update(dt) { const g = this.g; if (g.state !== 'playing') return; const now = Date.now(), P = g.player;
    if (g.netClient) { for (const m of this.list) { const d = Math.hypot(m.ax - P.pos[0], m.az - P.pos[2]); if (d < 170 && !m.col) m.col = g.physics.add({ type: 'box', x: m.x, z: m.z, hx: 1.7, hz: 0.6, rot: m.yaw, y0: m.y, y1: m.y + 1.0 }); else if (d > 230 && m.col) { g.physics.remove(m.col); m.col = null; } }
      if (this.open && Math.hypot(this.open.ax - P.pos[0], this.open.az - P.pos[2]) > 7) this.closeShop(); return; }
    for (let i = this.list.length - 1; i >= 0; i--) if (now > this.list[i].until || this._bad(this.list[i].x, this.list[i].z)) { this._despawn(this.list[i]); this.list.splice(i, 1); }
    this._t = (this._t || 0) - dt; if (this._t <= 0 && this.list.length < N_MERCH) { this._t = 3; const sp = this._spot(); if (sp) { const r = Math.random, NM = ['Mercador Zé', 'Mercadora Lia', 'Mercador Tonho', 'Mercadora Dora', 'Mercador Bento', 'Mercadora Rosa'];
        const m = this._mk({ x: sp[0], z: sp[1], yaw: r() * 6.283, until: now + MOVE_MS * (0.7 + r() * 0.6), stock: rollStock(r), name: pick(NM.filter((n) => !this.list.some((q) => q.name === n)), r) }); this.list.push(m); if (this.list.length === N_MERCH && !this._told) { this._told = true; g.ui.toast('🛒 Há mercadores pelo mapa (marcados em laranja): compre armas e itens com o seu saldo', 'info'); } } }
    for (const m of this.list) { const d = g.net && g.net.active ? g.net.minDist([m.ax, 0, m.az]) : Math.hypot(m.ax - P.pos[0], m.az - P.pos[2]); /* multiplayer: aparece perto de qualquer jogador */
      if (d < 170 && (!m.c || m.c.dead || !g.creatures.list.includes(m.c))) { const c = g.creatures.spawnAt('merchant', m.ax, g.world.height(m.ax, m.az) + 0.05, m.az); if (c) { c.variant = (m.name.includes('Mercadora') ? 1 : 0); c.yaw = m.yaw + Math.PI; m.c = c; } if (!m.col) m.col = g.physics.add({ type: 'box', x: m.x, z: m.z, hx: 1.7, hz: 0.6, rot: m.yaw, y0: m.y, y1: m.y + 1.0 }); }
      else if (d > 230 && m.c) this._despawn(m);
      if (d < 220) { const R2 = SAFE_R + 6; for (const c of g.creatures.list) { if (c.dead || c === m.c || !c.def.hostile) continue; const dx = c.pos[0] - m.ax, dz = c.pos[2] - m.az, r = Math.hypot(dx, dz); if (r > R2 || r < 0.01) continue;
        const push = Math.min(R2 - r, 6 * dt); c.pos[0] += dx / r * push; c.pos[2] += dz / r * push; c.alerted = 0; c.angry = 0; if (c.state === 'chase' || c.state === 'attack' || c.state === 'search') { c.state = 'wander'; c.goal = [m.ax + dx / r * (R2 + 15), m.az + dz / r * (R2 + 15)]; } c.target = null; c.lastSeen = null; } } }
    if (this.open) { const m = this.open; if ((!m.safe && !this.list.includes(m)) || Math.hypot(m.ax - P.pos[0], m.az - P.pos[2]) > 7) this.closeShop(); } } /* mercador da Safe não está na lista dos ambulantes */
  inSafe(p) { return this.list.some((m) => Math.hypot(p[0] - m.ax, p[2] - m.az) < SAFE_R); }
  render(items, eye) { if (!this.list.length) return; if (!this._st) this._st = this.g.renderer.createMesh(stallMesh());
    for (const m of this.list) { if (Math.abs(m.x - eye[0]) > 260 || Math.abs(m.z - eye[2]) > 260) continue; items.push({ mesh: this._st, model: mat4.compose([m.x, m.y, m.z], m.yaw), sphere: [m.x, m.y + 1.3, m.z, 3] }); } }
  drawMap(c, map) { for (const m of this.list) { const [a, b] = map.toScreen(m.ax, m.az), [a2] = map.toScreen(m.ax + SAFE_R * 2.5, m.az); const rr = Math.max(9, Math.abs(a2 - a));
    c.save(); c.strokeStyle = '#ff9a2a'; c.lineWidth = 3; c.fillStyle = 'rgba(255,154,42,0.18)'; c.beginPath(); c.arc(a, b, rr, 0, 6.29); c.fill(); c.stroke(); c.font = '700 15px sans-serif'; c.textAlign = 'center'; c.fillText('🛒', a, b + 5);
    c.font = '700 12px Barlow, sans-serif'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.85)'; c.fillStyle = '#ffc27a'; c.strokeText(m.name, a, b - rr - 5); c.fillText(m.name, a, b - rr - 5); c.restore(); } }
  // ---------- loja ----------
  openShop(m) { const g = this.g; this.closeShop(); this.open = m; this.tr = { buy: {}, sell: {} }; g.input.exitLock && g.input.exitLock(); if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
    const d = document.createElement('div'); d.id = 'shopPanel'; d.style.cssText = 'position:fixed;inset:0;z-index:9300;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55)'; document.body.appendChild(d);
    for (const ev of ['mousedown', 'pointerdown', 'touchstart', 'wheel']) d.addEventListener(ev, (e) => e.stopPropagation()); this._kd = (e) => { if (e.code === 'Escape' || e.code === 'Tab' || e.code === 'KeyE') { e.preventDefault(); e.stopPropagation(); this.closeShop(); } }; setTimeout(() => window.addEventListener('keydown', this._kd, true), 0);
    this._render(); g.audio.play('ui'); }
  closeShop() { const el = document.getElementById('shopPanel'); if (el) el.remove(); if (this._kd) { window.removeEventListener('keydown', this._kd, true); this._kd = null; } if (this.open) { this.open = null; this.g.input.wantLock = true; } }
  // ---------- troca (3 inventários: o seu · a troca · o do mercador) ----------
  sellPrice(id, rad) { const mm = /^maleta_s(\d+)$/.exec(id); if (mm) return Math.round(50000 * +mm[1] / 15); /* maleta travada e lavada: preço cheio */ const v = Math.max(5, Math.round(price(id) * SELL_K / 10) * 10); return rad ? Math.round(v / 2 / 10) * 10 : v; } // o seu item vale menos do que o dele (40%)
  _mine() { const g = this.g, out = new Map(); for (const e of g.inv.items) { if (!ITEMS[e.id] || ITEMS[e.id].quest) continue; if (NO.test(e.id) && !(/^maleta_s[1-9]/.test(e.id) && !e.rad)) continue; /* maleta: só travada e lavada (0%) */ const k = e.id + (e.rad ? '#r' : ''); const o = out.get(k) || { id: e.id, rad: !!e.rad, qty: 0 }; o.qty += e.qty; out.set(k, o); } return [...out.values()]; }
  _totals() { const m = this.open, T = this.tr; let buy = 0, sell = 0; for (const [i, n] of Object.entries(T.buy)) buy += m.stock[i].p * n; for (const [k, n] of Object.entries(T.sell)) { const [id, r] = k.split('#'); sell += this.sellPrice(id, !!r) * n; } return { buy, sell }; }
  _render() { const g = this.g, m = this.open, d = document.getElementById('shopPanel'); if (!m || !d) return; const saldo = g.inv.count('dinheiro'); /* compra só com dinheiro vivo no inventário */ const T = this.tr || (this.tr = { buy: {}, sell: {} });
    const icon = (id, sz = 38) => { const it = ITEMS[id]; return `<span style="width:${sz}px;height:${sz}px;display:inline-flex;align-items:center;justify-content:center;flex:none">${it.img ? `<img src="${iconSrc(it.img)}" style="max-width:${sz}px;max-height:${sz}px">` : `<span style="font-size:${sz * 0.7}px">${it.icon || '📦'}</span>`}</span>`; };
    const card = (attr, id, top, bottom, col, dim) => `<div ${attr} title="${ITEMS[id].name}" style="display:flex;align-items:center;gap:6px;background:rgba(0,0,0,.28);border:1px solid ${col};border-radius:8px;padding:4px 6px;cursor:pointer;${dim ? 'opacity:.35;pointer-events:none;' : ''}">${icon(id)}<div style="flex:1;min-width:0"><div style="font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${top}</div><div style="font-size:12px;opacity:.85">${bottom}</div></div></div>`;
    const mine = this._mine(); const left = mine.map((o) => { const k = o.id + (o.rad ? '#r' : ''), used = T.sell[k] || 0, rest = o.qty - used; return card(`data-s="${k}"`, o.id, `${ITEMS[o.id].name}${o.rad ? ' ☢' : ''}`, `×${rest} · vende por <b style="color:#9fe08a">${fmtSaldo(this.sellPrice(o.id, o.rad))}</b>`, '#3a5a3a', rest <= 0); }).join('') || '<div style="opacity:.6">Inventário vazio</div>';
    const right = m.stock.map((s, i) => { const rest = s.qty - (T.buy[i] || 0); return card(`data-b="${i}"`, s.id, `${ITEMS[s.id].name}${s.pack > 1 ? ' ×' + s.pack : ''}`, `estoque ${rest} · <b style="color:#ffd27a">${fmtSaldo(s.p)}</b>`, '#6a4a2a', rest <= 0); }).join('');
    const midB = Object.entries(T.buy).map(([i, n]) => { const s = m.stock[i]; return card(`data-ub="${i}"`, s.id, `🛒 ${ITEMS[s.id].name}${s.pack > 1 ? ' ×' + s.pack : ''} ×${n}`, `<b style="color:#ff9a7a">−${fmtSaldo(s.p * n)}</b>`, '#8a4a2a'); }).join('');
    const midS = Object.entries(T.sell).map(([k, n]) => { const [id, r] = k.split('#'); return card(`data-us="${k}"`, id, `💰 ${ITEMS[id].name}${r ? ' ☢' : ''} ×${n}`, `<b style="color:#9fe08a">+${fmtSaldo(this.sellPrice(id, !!r) * n)}</b>`, '#3a6a3a'); }).join('');
    const { buy, sell } = this._totals(), diff = sell - buy, ok = (buy || sell) && saldo + diff >= 0, frac = buy ? Math.min(1, (sell + saldo) / buy) : sell ? 1 : 0;
    const bar = `<div style="height:16px;border-radius:8px;background:#3a1a1a;overflow:hidden;border:1px solid #000"><div style="height:100%;width:${Math.round(frac * 100)}%;background:${ok ? '#3fbf4a' : '#d03a2a'};transition:width .2s"></div></div>`;
    const col = (title, body, w) => `<div style="flex:${w};min-width:0;display:flex;flex-direction:column;gap:6px"><div style="font-weight:800;font-size:15px;border-bottom:2px solid #8a5a2a;padding-bottom:3px">${title}</div><div style="display:flex;flex-direction:column;gap:5px;overflow:auto;max-height:56vh;padding-right:3px">${body}</div></div>`;
    const mid = `<div style="font-size:12px;opacity:.75">Clique nos itens para colocar ou tirar da troca</div>${midB}${midS || ''}${!midB && !midS ? '<div style="opacity:.55;padding:20px 0;text-align:center">Nada na troca</div>' : ''}
      <div style="margin-top:6px;font-size:13px">Ele te vende: <b style="color:#ff9a7a">${fmtSaldo(buy)}</b><br>Você vende: <b style="color:#9fe08a">${fmtSaldo(sell)}</b><br>${diff < 0 ? `Falta pagar em dinheiro: <b>${fmtSaldo(-diff)}</b>` : diff > 0 ? `Você recebe: <b style="color:#9fe08a">${fmtSaldo(diff)}</b>` : ''}</div>${bar}
      <button data-x="ok" ${ok ? '' : 'disabled'} style="font:inherit;font-weight:800;padding:9px;border-radius:8px;border:none;background:${ok ? '#2f8a3a' : '#555'};color:#fff;cursor:pointer;${ok ? '' : 'opacity:.6;'}">${!buy && !sell ? 'Monte a troca' : ok ? (buy && sell ? '🤝 Fechar a troca' : buy ? '🛒 Comprar' : '💰 Vender') : '❌ Falta dinheiro ou itens'}</button>`;
    d.innerHTML = `<div style="background:#2b2420;color:#f2e6d2;border:4px solid #8a5a2a;border-radius:14px;padding:14px 18px;width:min(1100px,96vw);font-family:Barlow,sans-serif;box-shadow:0 14px 50px #000">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><div><div style="font-size:23px;font-weight:800">🛒 ${m.name}</div><div style="font-size:13px;opacity:.8">"Compro e vendo de tudo. Aqui ninguém te ataca." · Dinheiro na mão: <b style="color:#ffe08a">💵 ${saldo.toLocaleString('pt-BR')}</b> (saque no caixa eletrônico da Safe) · o que você vende vale 40% do preço dele</div></div><button data-x="x" style="font:inherit;font-weight:700;padding:7px 14px;border-radius:8px;border:none;background:#5a3a2a;color:#fff;cursor:pointer">Fechar (E)</button></div>
      <div style="display:flex;gap:14px">${col('🎒 Seu inventário', left, 1)}${col('🤝 Troca', mid, 1)}${col(`🏪 ${m.name}`, right, 1)}</div></div>`;
    const add = (o, k, n, max) => { o[k] = Math.min(max, (o[k] || 0) + n); };
    d.querySelectorAll('[data-b]').forEach((b) => b.onclick = () => { const i = +b.dataset.b; add(T.buy, i, 1, m.stock[i].qty); this._render(); });
    d.querySelectorAll('[data-s]').forEach((b) => b.onclick = (ev) => { const k = b.dataset.s, o = mine.find((q) => q.id + (q.rad ? '#r' : '') === k); add(T.sell, k, ev.shiftKey ? o.qty : 1, o.qty); this._render(); });
    d.querySelectorAll('[data-ub]').forEach((b) => b.onclick = () => { const i = b.dataset.ub; if (--T.buy[i] <= 0) delete T.buy[i]; this._render(); });
    d.querySelectorAll('[data-us]').forEach((b) => b.onclick = (ev) => { const k = b.dataset.us; T.sell[k] = ev.shiftKey ? 0 : T.sell[k] - 1; if (T.sell[k] <= 0) delete T.sell[k]; this._render(); });
    d.querySelectorAll('[data-x]').forEach((b) => b.onclick = () => { if (b.dataset.x === 'x') return this.closeShop(); this.deal(); }); }
  deal() { const g = this.g, m = this.open, T = this.tr, P = g.plant; if (!m || !T || !P) return; const { buy, sell } = this._totals(); const cash = g.inv.count('dinheiro'); if (!(buy || sell) || cash + sell - buy < 0) return g.ui.toast('Falta dinheiro na mão (💵) para essa troca — saque no caixa eletrônico da Safe', 'warn');
    // tira os itens vendidos (os contaminados primeiro, quando é a pilha ☢)
    for (const [k, n] of Object.entries(T.sell)) { const [id, r] = k.split('#'); let left = n; for (let i = g.inv.items.length - 1; i >= 0 && left > 0; i--) { const e = g.inv.items[i]; if (e.id !== id || !!e.rad !== !!r) continue; const q = Math.min(e.qty, left); e.qty -= q; left -= q; if (e.qty <= 0) g.inv.items.splice(i, 1); }
      if (g.equip.hand === id && g.inv.count(id) <= 0) g.equip.hand = null; }
    g.inv._changed(); const got = []; for (const [i, n] of Object.entries(T.buy)) { const s = m.stock[i]; s.qty -= n; const q = s.pack * n, k = g.inv.add(s.id, q); if (k < q) g.dropNear([[s.id, q - k]], 'Inventário cheio: parte da compra ficou no chão'); got.push(`${q > 1 ? q + '× ' : ''}${ITEMS[s.id].name}`); }
    if (g.netClient && g.net) g.net.mirror.act({ a: 'mdeal', name: m.name, buy: { ...T.buy } }); /* o estoque é um só: avisa o dono */
    { const net = sell - buy; if (net < 0) g.inv.remove('dinheiro', -net); else if (net > 0) { const k = g.inv.add('dinheiro', net); if (k < net) g.dropNear([['dinheiro', net - k]]); } } this.tr = { buy: {}, sell: {} }; g.audio.play('skill', { vol: 0.6 }); g.ui.toast(`🤝 Negócio fechado${got.length ? ': ' + got.join(', ') : ''}${sell - buy ? ` (${sell - buy > 0 ? '+' : '−'}${fmtSaldo(Math.abs(sell - buy))})` : ''}`, 'ok'); g.ui.refresh && g.ui.refresh(); this._render(); }
  buy(i) { this.tr = { buy: { [i]: 1 }, sell: {} }; this.deal(); }
}
