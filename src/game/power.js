// Rede elétrica com fios de cobre:  FONTE → (entrada) BATERIA DE ENERGIA (saída) → painel elétrico ou aparelho.
// Fontes: placa solar (só com sol batendo, sem sombra), roda d'água (dentro da água), turbina eólica (só com vento)
// e para-raios (cada raio carrega 25% da bateria). A bateria tem ENTRADA (polo vermelho, até 3 fontes) e SAÍDA
// (polo verde, 1 ligação). Na saída vai um aparelho direto ou um painel elétrico, que liga até 3 aparelhos.
// Aparelhos: impressora 3D, carregador de baterias e lâmpada elétrica. Energia em joules (W × s).
import { decoLampBulb } from './decomesh.js';
import { mat4 } from '../engine/math.js';
import { PIECES, ITEMS } from './items.js';
import * as MX from './machines.js';

export const WIRE_MAX = 60, WIRE_PER = 10, BATT_CAP = 360000, PRINT_W = 60; // bateria: 100 Wh
export const USE_W = { drillrig: 150, printer: 60, charger: 40, elamp: 12, pump: 80 }; export const PANEL_MAX = 3;
export const CHARGE_T = { nvcell_dead: [40, 'nvcell'], carbat_dead: [150, 'carbat'] }; // carregador: segundos e o que vira
// receitas da impressora 3D: filamento + materiais, tempo em segundos
export const PRINTS = [
  { id: 'gunparts', out: 'gunparts', n: 1, cost: { filament: 2 }, time: 25 },
  { id: 'harpoon', out: 'harpoon', n: 1, cost: { filament: 4, gunparts: 2, scrap: 4, circuit: 2, iron: 2 }, time: 45 },
  { id: 'geiger', out: 'geiger', n: 1, cost: { filament: 2, circuit: 2, scrap: 3, crystal: 1 }, time: 35 },
  { id: 'scope4', out: 'scope4', n: 1, cost: { filament: 2, gunparts: 1, circuit: 1 }, time: 30 },
  { id: 'scope8', out: 'scope8', n: 1, cost: { filament: 3, gunparts: 1, circuit: 2, crystal: 1 }, time: 40 },
];
const MAXLINK = { drillrig: 1, printer: 1, charger: 1, elamp: 1, panel: PANEL_MAX + 1, solar: 2, wind: 2, waterwheel: 2, rod: 1, generator: 2, battery: 4, eswitch: PANEL_MAX + 1, ebutton: PANEL_MAX + 1, pump: 1, wtank: 0, door: 1, wallgate: 1, s_doorway: 1 };
const KIND = (p) => (PIECES[p.type] && PIECES[p.type].power) || null; // gen | store | hub | use
// ponto onde o fio encosta em cada aparelho (coordenadas locais)
const ANCHOR = { drillrig: [0.6, 1.3, -0.84], printer: [0.42, 0.18, -0.32], panel: [0, 0.95, 0], solar: [0.2, 0.4, 0.24], wind: [0, 0.25, 0.4], waterwheel: [0.98, 1.4, 0.18], battery: [0.15, 0.62, 0], charger: [0.38, 0.5, 0.22], elamp: [0, 0.3, 0.2], rod: [0.25, 0.3, 0], pump: [-0.32, 0.27, 0.33], eswitch: [0, 1.15, 0.12], ebutton: [0, 1.15, 0.12], door: [1.2, 2.2, 0], wallgate: [1.3, 2.2, 0], s_doorway: [0.7, 2.5, 0] };
const B_IN = [-0.15, 0.62, 0], B_OUT = [0.15, 0.62, 0]; // polos da bateria: vermelho = entrada, verde = saída
let UID = 1; const WIND_MIN = 0.45; // abaixo disso (neblina, calmaria) a turbina não gira

export class PowerSystem {
  constructor(game) {
    this.g = game; this.nets = []; this.dirty = true; this.wiring = null; const r = game.renderer;
    this.mesh = { head: r.createMesh(MX.printerHeadMesh()), nozzle: r.createMesh(MX.printerNozzleMesh()), obj: r.createMesh(MX.printObjMesh()), rotor: r.createMesh(MX.windRotorMesh()), wheel: r.createMesh(MX.wheelMesh()), wire: r.createMesh(MX.segMesh([0.09, 0.07, 0.05])), bar: r.createMesh(MX.barMesh()), bulb: r.createMesh(MX.elampBulbMesh()) };
  }
  static isPower(p) { return !!(PIECES[p.type] && PIECES[p.type].power); }
  // dados persistentes do aparelho
  init(p) { if (!PowerSystem.isPower(p)) return; const d = p.data = p.data || {}; d.uid = d.uid || `${Date.now().toString(36)}${(UID++).toString(36)}${Math.floor(Math.random() * 1e4)}`; d.links = d.links || [];
    if (p.type === 'battery') d.charge = d.charge || 0; if (p.type === 'charger') d.slots = d.slots || []; if ((p.type === 'elamp' || p.type === 'eswitch' || p.type === 'pump') && d.on === undefined) d.on = (p.type === 'eswitch' ? false : true); if (p.type === 'pump') d.pipes = d.pipes || []; if (p.type === 'wtank') d.level = d.level || 0; if (p.type === 'generator') d.fuel = d.fuel || 0; if (p.type === 'printer') { d.filament = d.filament || 0; d.tray = d.tray || []; d.job = d.job || null; } p.rotA = 0; this.dirty = true; }
  byUid(uid) { return this.g.build.pieces.find((q) => q.data && q.data.uid === uid); }
  pieces() { return this.g.build.pieces.filter((p) => PowerSystem.isPower(p)); }
  anchor(p, other) { const a = p.type === 'battery' && other ? (KIND(other) === 'gen' ? B_IN : B_OUT) : ANCHOR[p.type] || [0, 0.5, 0]; return mat4.transformPoint(p.model, a); }
  // regra das ligações: fonte → entrada da bateria; saída da bateria → painel ou aparelho; painel → até 3 aparelhos
  // regra das ligações: fonte → entrada da bateria; saída da bateria → painel, interruptor/botão ou aparelho; painel → até 3 (aparelhos, portas ou interruptores);
  // interruptor/botão → até 3 aparelhos ou portas/portões. Ex.: placa solar → bateria → painel → interruptor → máquina
  rule(a, b) { const ka = KIND(a), kb = KIND(b); if (ka === 'tank' || kb === 'tank') return 'O reservatório não usa energia: ligue-o na bomba com canos de ferro'; const has = (p, ks) => p.data.links.map((u) => this.byUid(u)).filter((o) => o && ks.includes(KIND(o))).length;
    const pair = (x, y) => (ka === x && kb === y) || (ka === y && kb === x); const of = (k) => (ka === k ? a : b); const isSw = (p) => p.type === 'eswitch' || p.type === 'ebutton';
    if (pair('gen', 'store')) { const bt = of('store'); return has(bt, ['gen']) >= 3 ? 'A ENTRADA da bateria já tem 3 fontes' : null; }
    if (ka === 'gen' && kb === 'gen') return 'Fonte não liga em fonte: ligue a fonte numa bateria ou direto no aparelho';
    if (ka === 'gen' || kb === 'gen') { const o = ka === 'gen' ? b : a; if (o.type === 'rod' || (ka === 'gen' ? a : b).type === 'rod') return 'O para-raios só carrega baterias (ligue na ENTRADA da bateria)'; return null; } /* fonte direto no aparelho, painel ou interruptor: funciona só enquanto a fonte gera */
    if (ka === 'store' && kb === 'store') return 'Bateria não liga em bateria: ligue a SAÍDA num painel elétrico, interruptor ou aparelho';
    if (ka === 'store' || kb === 'store') { const bt = of('store'); return has(bt, ['hub', 'use', 'door']) >= 1 ? 'A SAÍDA da bateria já está ligada (use um painel elétrico para ligar até 3 coisas)' : null; }
    if (ka === 'hub' && kb === 'hub') return isSw(a) || isSw(b) ? null : 'Painel não liga em painel: use um interruptor entre eles';
    if (ka === 'hub' || kb === 'hub') { const hb = of('hub'); const up = hb.data.links.map((u) => this.byUid(u)).filter((o) => o && (KIND(o) === 'store' || KIND(o) === 'hub')).length; return hb.data.links.length - Math.min(1, up) >= PANEL_MAX ? `${PIECES[hb.type].name} já tem ${PANEL_MAX} ligações de saída` : null; }
    if (ka === 'door' || kb === 'door') return 'A porta/portão liga num interruptor, botão ou painel (que recebe energia da bateria)';
    return 'Ligue os aparelhos na SAÍDA de uma bateria (direto, por um painel elétrico ou por um interruptor)'; }
  dist(a, b) { const pa = this.anchor(a, b), pb = this.anchor(b, a); return Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]); }
  wiresFor(a, b) { return Math.max(1, Math.ceil(this.dist(a, b) / WIRE_PER)); }

  // ---------- fios ----------
  startWire(p) {
    const g = this.g; if (p.type === 'wtank') return g.ui.toast('O reservatório não usa energia: ligue-o na bomba com canos de ferro', 'warn'); if (g.inv.count('copperwire') < 1) return g.ui.toast('Precisa de fio de cobre (fabrique na bancada: circuito + sucata)', 'warn');
    if (p.data.links.length >= (MAXLINK[p.type] ?? 1)) return g.ui.toast(`${PIECES[p.type].name} já tem o máximo de ligações`, 'warn');
    this.wiring = { from: p }; g.ui.closePanels(true); g.onPanelClosed && g.onPanelClosed(); g.audio.play('cloth');
    const K = KIND(p), tip = K === 'gen' ? 'Leve até a ENTRADA de uma bateria (guarda energia) ou direto no aparelho' : K === 'store' ? 'Leve até o aparelho, painel ou interruptor (sai pela SAÍDA verde) — ou até uma fonte para carregar' : K === 'use' ? 'Leve até a SAÍDA de uma bateria, um painel ou direto numa fonte (placa solar, turbina, roda d\'água, gerador)' : 'Leve até a bateria/fonte e depois ligue os aparelhos';
    g.ui.toast(`〰️ Puxando fio de ${PIECES[p.type].name}. ${tip} e aperte E (até ${WIRE_MAX} m). X cancela.`, 'info');
  }
  cancelWire(msg) { if (!this.wiring) return; this.wiring = null; if (msg) this.g.ui.toast(msg, 'warn'); }
  connect(a, b) {
    const g = this.g; if (a === b) return false;
    if (a.data.links.includes(b.data.uid)) { g.ui.toast('Esses aparelhos já estão ligados', 'warn'); return false; }
    if (b.data.links.length >= (MAXLINK[b.type] ?? 1)) { g.ui.toast(`${PIECES[b.type].name} já tem o máximo de ligações`, 'warn'); return false; }
    { const why = this.rule(a, b); if (why) { g.ui.toast(why, 'warn'); return false; } }
    const d = this.dist(a, b); if (d > WIRE_MAX) { g.ui.toast(`Longe demais: ${d.toFixed(0)} m (máx ${WIRE_MAX} m)`, 'warn'); return false; }
    const n = this.wiresFor(a, b); if (g.inv.count('copperwire') < n) { g.ui.toast(`Precisa de ${n} fio(s) de cobre para ${d.toFixed(0)} m`, 'warn'); return false; }
    g.inv.remove('copperwire', n); a.data.links.push(b.data.uid); b.data.links.push(a.data.uid); this.dirty = true; g.audio.play('build');
    const role = (x, y) => x.type === 'battery' ? (KIND(y) === 'gen' ? ' (entrada)' : ' (saída)') : ''; const hint = this._hint(a, b);
    g.ui.toast(`🔌 ${PIECES[a.type].name}${role(a, b)} ligado a ${PIECES[b.type].name}${role(b, a)} (${n} fio${n > 1 ? 's' : ''})${hint}`, 'ok'); return true;
  }
  // dica do próximo passo depois de ligar o fio
  _hint(a, b) { const ks = [KIND(a), KIND(b)], has = (k) => ks.includes(k); const dev = [a, b].find((o) => KIND(o) === 'use');
    if (has('gen') && has('store')) return '. Agora puxe outro fio da SAÍDA da bateria (polo verde) até o aparelho ou um painel elétrico';
    if (has('gen') && dev) return `. ${PIECES[dev.type].name} funciona enquanto a fonte gera; para guardar energia (noite/sem vento), passe por uma bateria`;
    if (has('gen') && has('hub')) return '. Agora ligue os aparelhos no painel/interruptor';
    if (has('store') && dev) return `. Pronto: ${PIECES[dev.type].name} usa a energia da bateria — confira se a bateria tem uma fonte na ENTRADA`;
    if (has('hub')) return '. Ligue até 3 aparelhos nele e a outra ponta numa bateria ou fonte'; return ''; }
  disconnect(a, uid) { const b = this.byUid(uid); a.data.links = a.data.links.filter((u) => u !== uid); if (b) b.data.links = b.data.links.filter((u) => u !== a.data.uid); this.dirty = true; const n = b ? this.wiresFor(a, b) : 1; this.g.give('copperwire', Math.ceil(n / 2)); }
  // ao desmontar um aparelho: solta os fios e devolve o que estava dentro
  onRemove(p) { if (!p.data) return; if (p.type === 'pump' && this.g.pipes) this.g.pipes.onRemove(p); for (const uid of [...p.data.links]) this.disconnect(p, uid);
    if (p.type === 'printer') { const g = this.g; if (p.data.filament) g.dropItem('filament', p.data.filament, [p.x, p.y + 0.3, p.z]); for (const [id, n] of p.data.tray || []) g.dropItem(id, n, [p.x, p.y + 0.3, p.z]); if (p.data.job) for (const [id, n] of Object.entries(p.data.job.cost)) if (id !== 'filament') g.dropItem(id, n, [p.x, p.y + 0.3, p.z]); }
    if (this.wiring && this.wiring.from === p) this.wiring = null; this.dirty = true; }

  // ---------- redes ----------
  rebuild() {
    this.dirty = false; this.nets = []; const all = this.pieces(); const seen = new Set();
    for (const p of all) { if (seen.has(p)) continue; const net = { list: [], hub: false, gen: 0, use: 0, stored: 0, cap: 0, ok: false }; const q = [p]; seen.add(p);
      while (q.length) { const c = q.pop(); net.list.push(c); c.net = net; if (c.type === 'panel') net.hub = true; for (const u of c.data.links) { const o = this.byUid(u); if (o && !seen.has(o)) { seen.add(o); q.push(o); } } }
      this.nets.push(net); }
  }
  netOf(p) { if (this.dirty) this.rebuild(); return p.net || null; }
  output(p) {
    const g = this.g, env = g.env, e = g.renderer.env; const cur = env.cur || {};
    if (p.type === 'solar') { const day = Math.max(0, Math.min(1, (e.sunDir ? e.sunDir[1] : 0.5) * 2.2)); if (day <= 0) { p.shade = false; return 0; } if (this._shaded(p)) return 0; return 60 * day * (1 - (cur.cloud || 0) * 0.75) * (1 - (cur.rain || 0) * 0.3); }
    if (p.type === 'wind') { const wd = cur.wind || 0; return wd < WIND_MIN ? 0 : Math.min(120, 30 + 40 * (wd - WIND_MIN)); }
    if (p.type === 'waterwheel') return p.data.water ? 90 : 0;
    if (p.type === 'generator') return p.data.fuel > 0 && p.data.on !== false ? 150 : 0; // gerador: 150 W enquanto tiver combustível
    return 0; // para-raios: só quando cai um raio
  }
  // placa solar na sombra (prédio, telhado, árvore grande ou morro entre ela e o sol) não carrega; confere a cada 2 s
  _shaded(p) { const g = this.g, e = g.renderer.env, t = g.env.elapsed; if (p._shT && t - p._shT < 2) return p.shade; p._shT = t; const sd = e.sunDir || [0, 1, 0]; const L = Math.hypot(...sd) || 1; const d = sd.map((v) => v / L);
    const o = mat4.transformPoint(p.model, [0, 2.45, 0]); const far = 70; const b = [o[0] + d[0] * far, o[1] + d[1] * far, o[2] + d[2] * far]; let sh = false;
    try { sh = g.physics.rayFree(o, b, 0.05) < 0.98; } catch (x) { sh = false; }
    if (!sh) for (let k = 1; k <= 14 && !sh; k++) { const q = k * 5; if (g.world.height(o[0] + d[0] * q, o[2] + d[2] * q) > o[1] + d[1] * q) sh = true; }
    if (!sh) for (const tr of g.world.trees) { if (tr.felled || Math.abs(tr.x - o[0]) > 30 || Math.abs(tr.z - o[2]) > 30) continue; const top = tr.y + 7 * (tr.s || 1); for (let q = 1; q < 30; q += 1.5) { const x = o[0] + d[0] * q, y = o[1] + d[1] * q, z = o[2] + d[2] * q; if (y > top) break; if (Math.hypot(x - tr.x, z - tr.z) < 1.8 * (tr.s || 1) && y > tr.y + 2) { sh = true; break; } } if (sh) break; }
    p.shade = sh; return sh; }
  // raio no para-raios: carrega 25% das baterias ligadas nele e solta faíscas na ponta
  lightning(rod) { rod.data = rod.data || { links: [] }; rod.data.zap = 1.6; let n = 0; for (const u of rod.data.links || []) { const b = this.byUid(u); if (b && b.type === 'battery') { b.data.charge = Math.min(BATT_CAP, (b.data.charge || 0) + BATT_CAP * 0.25); n++; } } return n; }
  // aparelhos alimentados por uma bateria: direto na saída ou pelo painel (até 3)
  passes(o) { if (o.type === 'eswitch') return o.data.on !== false; if (o.type === 'ebutton') return (o.data.pulse || 0) > 0; return true; }
  // tudo que recebe energia da SAÍDA da bateria: passa por painéis e por interruptores ligados / botões apertados
  devicesOf(b) { const out = [], seen = new Set([b]); const q = []; for (const u of b.data.links) { const o = this.byUid(u); if (o && KIND(o) !== 'gen') q.push(o); }
    while (q.length) { const o = q.shift(); if (seen.has(o)) continue; seen.add(o); const k = KIND(o); if (k === 'use' || k === 'door') { out.push(o); continue; } if (k !== 'hub' || !this.passes(o)) continue;
      for (const u of o.data.links) { const d = this.byUid(u); if (d && !seen.has(d) && KIND(d) !== 'store' && KIND(d) !== 'gen') q.push(d); } }
    return out; }
  // E no interruptor liga/desliga; no botão manda um pulso curto
  press(p) { const g = this.g; if (p.type === 'eswitch') { p.data.on = p.data.on === false; g.audio.play('click', { at: [p.x, p.y + 1, p.z] }); g.ui.toast(p.data.on ? '🔘 Interruptor LIGADO' : '🔘 Interruptor DESLIGADO', 'info'); }
    else if (p.type === 'ebutton') { p.data.pulse = 1.2; g.audio.play('click', { at: [p.x, p.y + 1, p.z] }); }
    if (g.net && g.net.sendPiece) g.net.sendPiece(p); }
  sourcesOf(b) { return b.data.links.map((u) => this.byUid(u)).filter((o) => o && KIND(o) === 'gen'); }
  batteryOf(dev) { for (const b of this.pieces()) if (b.type === 'battery' && this.devicesOf(b).includes(dev)) return b; return null; }
  // aparelhos novos (bancada tecnológica): gasto fixo; a iluminação automática só liga à noite
  isNight() { const h = this.g.env.hours; return h >= 18.3 || h < 5.8; }
  demand(p) { if (p.type === 'pump') return p.data && p.data.run ? 80 : 0; if (p.type === 'drillrig') return p.data && p.data.run ? 150 : 0; /* máquina de mineração: só gasta perfurando */ const DD = PIECES[p.type] && PIECES[p.type].deco; if (DD && DD.power === 'use') return DD.lamp ? (this.isNight() ? DD.watts : 0) : DD.watts; if (p.type === 'printer') return p.data.job ? USE_W.printer : 0; if (p.type === 'charger') return (p.data.slots || []).some((q) => CHARGE_T[q[0]]) ? USE_W.charger : 0; if (p.type === 'elamp') return p.data.on ? USE_W.elamp : 0; return 0; }
  // carregador: coloca as baterias descarregadas da mochila / tira as carregadas
  chargerPut(p) { const g = this.g; const sl = p.data.slots; let n = 0; for (const id of ['carbat_dead', 'nvcell_dead']) while (sl.length < 4 && g.inv.count(id) > 0) { g.inv.remove(id, 1); sl.push([id, 0]); n++; } if (!n) return g.ui.toast(sl.length >= 4 ? 'O carregador está cheio (4 baterias)' : 'Você não tem baterias descarregadas (de carro ou pequenas)', 'warn'); g.audio.play('click'); g.ui.toast(`🔌 ${n} bateria(s) no carregador`, 'ok'); }
  chargerTake(p, all) { const g = this.g; const keep = []; let n = 0; for (const q of p.data.slots) { if (!all && CHARGE_T[q[0]]) { keep.push(q); continue; } if (g.inv.add(q[0], 1) < 1) { keep.push(q); continue; } n++; } p.data.slots = keep; if (n) { g.audio.play('pickup'); g.ui.toast(`🔋 ${n} bateria(s) retirada(s)`, 'ok'); } else g.ui.toast(all ? 'Nada para tirar (ou inventário cheio)' : 'Nenhuma bateria carregada ainda', 'info'); }
  update(dt) {
    if (this.dirty) this.rebuild(); const g = this.g; const all = this.pieces();
    for (const p of all) { p.powered = false; p.out = KIND(p) === 'gen' ? this.output(p) : 0; if (p.type === 'ebutton' && p.data.pulse > 0) p.data.pulse -= dt; }
    for (const b of all) { if (b.type !== 'battery') continue; const d = b.data; const gen = this.sourcesOf(b).reduce((a, q) => a + (q.out || 0), 0); const devs = this.devicesOf(b); const use = devs.reduce((a, q) => a + this.demand(q), 0);
      d.charge = Math.max(0, Math.min(BATT_CAP, (d.charge || 0) + (gen - use) * dt)); b.gen = gen; b.use = use; const ok = d.charge > 0 || gen >= use && gen > 0; for (const q of devs) if (ok) { q.powered = true; q.bat = b; } }
    { for (const q of all) q._gin = 0; for (const gp of all) { if (KIND(gp) !== 'gen' || !gp.out) continue; const devs = this.devicesOf(gp); for (const q of devs) { q._gin += gp.out / devs.length; q.genDirect = gp; } } for (const q of all) if (q._gin > 0 && !q.powered && q._gin >= this.demand(q) * 0.7) { q.powered = true; q.bat = null; } } /* fonte ligada direto no aparelho (sem bateria): funciona enquanto gera */
    for (const p of all) {
      if (p.type === 'printer' && p.data.job && p.powered) { const j = p.data.job; j.t += dt; if (j.t >= j.time) this._finish(p); }
      if (p.type === 'charger' && p.powered) for (const q of p.data.slots) { const c = CHARGE_T[q[0]]; if (!c) continue; q[1] += dt; if (q[1] >= c[0]) { q[0] = c[1]; q[1] = 0; if (Math.hypot(p.x - g.player.pos[0], p.z - g.player.pos[2]) < 30) { g.audio.play('click'); g.ui.toast(`🔋 ${ITEMS[c[1]].name} carregada no carregador`, 'ok'); } } }
      if (p.type === 'rod' && p.data.zap > 0) p.data.zap -= dt;
      if (p.type === 'generator' && p.data.fuel > 0 && p.data.on !== false) { p.data.fuel = Math.max(0, p.data.fuel - dt / 240); if (Math.hypot(p.x - g.player.pos[0], p.z - g.player.pos[2]) < 30) g.audio.loopAt && g.audio.loopAt('gen' + p.data.uid, 'carro', [p.x, p.y + 0.5, p.z], { max: 30, vol: 0.35, rate: 1.4 }); }
    }
    // portas e portões ligados: no interruptor ficam abertos enquanto ele está ligado; no botão, cada aperto abre/fecha
    for (const p of all) { if (KIND(p) !== 'door' || !p.data.links.length) continue; const pw = !!p.powered; if (p._pw === undefined) { p._pw = pw; continue; } if (pw === p._pw) continue; p._pw = pw;
      const btn = p.data.links.some((u) => { const o = this.byUid(u); return o && o.type === 'ebutton'; }); if (p.data.blown || p.data.empty) continue;
      if (btn) { if (pw) g.build.toggleDoor(p); } else if (!!p.open !== pw) g.build.toggleDoor(p); }
    // rotores giram conforme a geração
    for (const p of all) { if (p.type === 'wind') { const wd = g.env.cur.wind || 0; p.spin = (p.spin || 0) + ((wd >= WIND_MIN ? 0.5 + wd * 1.6 : 0) - (p.spin || 0)) * Math.min(1, dt * 0.6); p.rotA = (p.rotA || 0) + dt * p.spin; } if (p.type === 'waterwheel' && p.data.water) p.rotA = (p.rotA || 0) + dt * 0.55; } // sem vento a turbina para devagar; a roda d’água gira lenta
    // fio sendo puxado: arrebenta se o jogador se afastar demais
    if (this.wiring) { const a = this.anchor(this.wiring.from), P = g.player.pos; if (Math.hypot(a[0] - P[0], a[2] - P[2]) > WIRE_MAX + 3) this.cancelWire(`O fio não alcança mais de ${WIRE_MAX} m — ligação cancelada`); }
  }

  // ---------- impressora 3D ----------
  loadFilament(p, n) { const g = this.g; const k = Math.min(n, g.inv.count('filament'), 20 - p.data.filament); if (k <= 0) return g.ui.toast(p.data.filament >= 20 ? 'A impressora já está cheia de filamento' : 'Sem filamento na mochila', 'warn'); g.inv.remove('filament', k); p.data.filament += k; g.audio.play('pickup'); }
  canPrint(p, r) { const g = this.g; if (p.data.job) return 'Imprimindo…'; if (p.data.filament < (r.cost.filament || 0)) return 'Falta filamento na impressora'; for (const [id, n] of Object.entries(r.cost)) if (id !== 'filament' && g.inv.count(id) < n) return `Falta ${ITEMS[id].name}`; return null; }
  print(p, r) {
    const g = this.g; const why = this.canPrint(p, r); if (why) return g.ui.toast(why, 'warn');
    p.data.filament -= r.cost.filament || 0; for (const [id, n] of Object.entries(r.cost)) if (id !== 'filament') g.inv.remove(id, n);
    p.data.job = { id: r.id, out: r.out, n: r.n, t: 0, time: r.time, cost: r.cost }; g.audio.play('build');
    const net = { hub: !!this.batteryOf(p) }; g.ui.toast(net && net.hub ? `🖨️ Imprimindo ${ITEMS[r.out].name} (${r.time} s)` : '🖨️ Trabalho na fila — a impressora está sem energia (ligue-a na saída de uma bateria)', net && net.hub ? 'ok' : 'warn');
  }
  _finish(p) { const g = this.g, j = p.data.job; p.data.job = null; const t = p.data.tray.find((x) => x[0] === j.out); if (t) t[1] += j.n; else p.data.tray.push([j.out, j.n]);
    if (Math.hypot(p.x - g.player.pos[0], p.z - g.player.pos[2]) < 40) { g.audio.play('craft'); g.ui.toast(`🖨️ Impressão pronta: ${ITEMS[j.out].name}. Retire na impressora.`, 'ok'); } }
  takeTray(p) { const g = this.g; const left = []; for (const [id, n] of p.data.tray) { const k = g.inv.add(id, n); if (k) g.ui.toast(`+${k} ${ITEMS[id].icon} ${ITEMS[id].name}`, 'ok'); if (k < n) left.push([id, n - k]); } p.data.tray = left; if (left.length) g.ui.toast('Inventário cheio', 'warn'); g.audio.play('pickup'); }

  // ---------- desenho: partes móveis e fios ----------
  render(items) {
    const g = this.g; const eye = g.renderer.camPos || g.player.pos; const tmp = mat4.create();
    for (const p of this.pieces()) {
      if (Math.hypot(p.x - eye[0], p.z - eye[2]) > 150) continue; const sph = [p.x, p.y + 1, p.z, 4];
      if (p.type === 'printer') { const j = p.data.job, f = j ? j.t / j.time : p.data.tray.length ? 1 : 0, on = j && p.powered, t = g.env.elapsed;
        const hy = 0.42 + f * 0.25, hx = on ? Math.sin(t * 5.3) * 0.18 : 0, hz = on ? Math.cos(t * 3.7) * 0.12 : 0;
        items.push({ mesh: this.mesh.head, model: mat4.mul(mat4.create(), p.model, mat4.compose([0, hy, 0], 0)), sphere: sph });
        items.push({ mesh: this.mesh.nozzle, model: mat4.mul(mat4.create(), p.model, mat4.compose([hx, hy + 0.0, hz], 0)), sphere: sph, emissive: on ? 0.15 : 0 });
        if (f > 0.02) items.push({ mesh: this.mesh.obj, model: mat4.mul(mat4.create(), p.model, mat4.compose([0, 0.325, 0.02], 0, [1, Math.max(0.05, f), 1])), sphere: sph }); }
      if (p.type === 'wind') items.push({ mesh: this.mesh.rotor, model: mat4.mul(mat4.create(), p.model, mat4.compose([0, 6.3, 0.34], 0, 1, 0, p.rotA || 0)), sphere: [p.x, p.y + 6, p.z, 3] });
      if (p.type === 'waterwheel') items.push({ mesh: this.mesh.wheel, model: mat4.mul(mat4.create(), p.model, mat4.compose([0, 1.55, 0], 0, 1, p.rotA || 0)), sphere: [p.x, p.y + 1.5, p.z, 2.5] });
      if (p.type === 'rod' && p.data && p.data.zap > 0) this._zap(items, mat4.transformPoint(p.model, [0, 6.85, 0]), p.data.zap);
      if (p.type === 'elamp' && p.powered && p.data.on) items.push({ mesh: this.mesh.bulb, model: p.model, sphere: sph, emissive: 1.2 });
      if (p.type === 'elamp_auto' && p.powered && this.isNight()) items.push({ mesh: this.mesh.abulb || (this.mesh.abulb = this.g.renderer.createMesh(decoLampBulb())), model: p.model, sphere: sph, emissive: 1.4 });
      if (p.type === 'charger') (p.data.slots || []).forEach((q, i) => { const c = CHARGE_T[q[0]]; const f = c ? q[1] / c[0] : 1; items.push({ mesh: this.mesh.bar, model: mat4.mul(mat4.create(), p.model, mat4.compose([-0.36 + i * 0.2, 0.585, -0.15], 0, [0.12, 0.03, 0.3 * Math.max(0.08, f)])), sphere: sph, emissive: 0.7, tint: !c ? null : p.powered ? [2.2, 1.6, 0.4, 1] : [2, 0.5, 0.4, 1] }); });
      if (p.type === 'battery') { const f = p.data.charge / BATT_CAP; if (f > 0.01) items.push({ mesh: this.mesh.bar, model: mat4.mul(mat4.create(), p.model, mat4.compose([-0.14, 0.2, 0.212], 0, [0.28 * f, 0.1, 0.01])), sphere: sph, emissive: 0.6, tint: f < 0.2 ? [2, 0.5, 0.4, 1] : null }); }
    }
    // fios entre aparelhos (catenária simples)
    const done = new Set();
    for (const p of this.pieces()) for (const u of p.data.links) { const k = p.data.uid < u ? p.data.uid + u : u + p.data.uid; if (done.has(k)) continue; done.add(k); const o = this.byUid(u); if (!o) continue;
      const a = this.anchor(p, o), b = this.anchor(o, p); if (Math.min(Math.hypot(a[0] - eye[0], a[2] - eye[2]), Math.hypot(b[0] - eye[0], b[2] - eye[2])) > 120) continue; this._wire(items, a, b, 0.016); }
    if (this.wiring) { const a = this.anchor(this.wiring.from), h = g.player.handWorldPos(); this._wire(items, a, h, 0.016, 0.4); }
    void tmp;
  }
  // feixe de energia na ponta do para-raios: raios curtos e tortos que piscam
  _zap(items, tip, k) { const t = this.g.env.elapsed; for (let i = 0; i < 6; i++) { let prev = tip; const a0 = i * 1.05 + Math.floor(t * 18) * 0.7; for (let s = 1; s <= 4; s++) { const r = s * 0.28 * Math.min(1, k + 0.3), ang = a0 + Math.sin(t * 40 + i * 3 + s) * 0.9; const q = [tip[0] + Math.cos(ang) * r, tip[1] + (Math.random() - 0.4) * 0.35 * s, tip[2] + Math.sin(ang) * r];
      const d = [q[0] - prev[0], q[1] - prev[1], q[2] - prev[2]], len = Math.hypot(...d), h = Math.hypot(d[0], d[2]); items.push({ mesh: this.mesh.wire, model: mat4.compose(prev, Math.atan2(d[0], d[2]), [0.025, 0.025, len], -Math.atan2(d[1], h)), sphere: [q[0], q[1], q[2], 2], emissive: 3, tint: [2.2, 2.6, 4, 1], shadow: false }); prev = q; } } }
  lights(list) { for (const p of this.pieces()) { if (p.type === 'elamp_auto' && p.powered && this.isNight()) list.push({ pos: mat4.transformPoint(p.model, [0, 2.2, 0.3]), range: 16, col: [2.4, 2.2, 1.7], d: 20 }); if (p.type === 'elamp' && p.powered && p.data.on) list.push({ pos: mat4.transformPoint(p.model, [0, 2.3, 0]), range: 15, col: [2.4, 2.1, 1.6], d: 20 }); if (p.type === 'rod' && p.data && p.data.zap > 0) list.push({ pos: mat4.transformPoint(p.model, [0, 6.9, 0]), range: 30, col: [1.4 * p.data.zap * 2, 1.6 * p.data.zap * 2, 3.2 * p.data.zap * 2], d: 0 }); } }
  _wire(items, a, b, r, sagK = 1) {
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]); const sag = Math.min(1.6, L * 0.06) * sagK; const N = Math.max(2, Math.min(10, Math.ceil(L / 2)));
    let prev = a; for (let i = 1; i <= N; i++) { const t = i / N; const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
      const d = [p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]], len = Math.hypot(...d), h = Math.hypot(d[0], d[2]);
      items.push({ mesh: this.mesh.wire, model: mat4.compose(prev, Math.atan2(d[0], d[2]), [r, r, len], -Math.atan2(d[1], h)), sphere: [p[0], p[1], p[2], len + 1], shadow: false }); prev = p; }
  }

  serializePiece(p) { if (!p.data) return undefined; const d = { ...p.data }; if (d.job) d.job = { ...d.job }; return d; }
}
