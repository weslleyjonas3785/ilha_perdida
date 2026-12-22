// Painel do dono do mundo (Ctrl + Shift + F1). Só aparece para quem criou o mundo: no jogo solo sempre, no
// multiplayer só para o dono (o navegador que hospeda). Tem:
// • DROPAR: todos os itens do jogo e também NPCs, robôs e animais — escolhe o que, a quantidade e onde (aos pés,
//   onde está mirando ou perto de um jogador). Lista para dropar várias coisas de uma vez.
// • MODO DEUS: imortalidade, vitalidade infinita, durabilidade infinita, invisibilidade, munição infinita, um tiro mata,
//   voar pelo mapa, esqueletos com nome/ID dos jogadores (e das criaturas), itens no mapa, regeneração, proteção
//   ambiental e teleporte clicando no mapa.
// • JOGADORES (ir até / trazer), MUNDO (hora, clima, inimigos, loot), SISTEMA (desempenho) e CONSOLE (comandos).
import { ITEMS, PIECES, FREE } from './items.js';
import { VTYPES } from './vehicles.js';
import { DEFS } from './creatures.js';
import { HALF, SIZE } from './world.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const GOD = [
  ['immortal', 'Imortalidade', 'Não perde vida, não desmaia e não morre'],
  ['vital', 'Vitalidade infinita', 'Fome, sede, energia e fôlego sempre cheios'],
  ['dur', 'Durabilidade infinita', 'Roupas, mochila e ferramentas não gastam'],
  ['invis', 'Invisibilidade', 'Fica transparente: os outros jogadores não te veem, e robôs, NPCs e animais não te enxergam'],
  ['ammo', 'Munição infinita', 'O pente não esvazia'],
  ['onehit', 'Um tiro mata', 'Qualquer dano seu mata a criatura na hora'],
  ['fly', 'Voar pelo mapa', 'WASD + câmera; Espaço sobe, C desce, Shift acelera'],
  ['esp', 'Esqueletos dos jogadores', 'Vê o esqueleto, o nome e o ID dos jogadores e dos Andarilhos através das paredes (clique na etiqueta do Andarilho para ir até ele)'],
  ['espn', 'Esqueletos dos NPCs e robôs', 'Vê NPCs, soldados e robôs através das paredes'],
  ['espa', 'Esqueletos dos animais', 'Vê os animais por perto através das paredes'],
  ['easy', 'Liberar tudo / criar fácil', 'Todas as habilidades liberadas (sem ler os livros) e constrói e fabrica sem gastar materiais'],
  ['items', 'Itens no mapa', 'Loot no chão, caixas, carros e baús aparecem no mapa'],
  ['regen', 'Regeneração rápida', 'Vida volta rápido e as doenças somem'],
  ['env', 'Proteção ambiental', 'Sem frio, calor, névoa tóxica ou radiação'],
];
// categorias do DROPAR
const CATS = [
  ['all', 'Todos os itens', null, null, () => [...Object.keys(ITEMS).filter((k) => !ITEMS[k].legacy), 'x:jerryfull', ...Object.keys(VTYPES).map((k) => 'v:' + k), ...Object.keys(PIECES).filter((k) => !k.startsWith('s_')).map((k) => 'b:' + k), ...Object.entries(DEFS).filter(([k]) => k !== 'avatar').map(([k]) => 'c:' + k)]],
  ['guns', 'Armas de fogo', (it) => it.type === 'tool' && it.tool === 'gun'],
  ['melee', 'Armas brancas e ferramentas', (it) => it.type === 'tool' && !['gun', 'grenade', 'c4'].includes(it.tool)],
  ['explo', 'Granadas e explosivos', (it) => it.type === 'tool' && ['grenade', 'c4'].includes(it.tool)],
  ['ammo', 'Munição', (it) => it.type === 'ammo'],
  ['attach', 'Acessórios de arma', (it) => it.type === 'attachment'],
  ['med', 'Saúde', (it) => it.type === 'medical'],
  ['food', 'Comida e bebida', (it) => it.type === 'food' || it.type === 'drink'],
  ['cloth', 'Roupas e mochilas', (it) => ['clothing', 'backpack', 'suit'].includes(it.type)],
  ['cards', 'Cartões dos bunkers', (it) => it.bunker !== undefined && !it.legacy],
  ['res', 'Materiais', (it) => (it.type === 'resource' || it.type === 'part') && it.bunker === undefined && !it.legacy],
  ['misc', 'Máquinas, livros e outros', (it) => ['machine', 'book', 'misc'].includes(it.type), null, () => ['x:jerryfull']],
  ['veh', 'Veículos (prontos para andar)', null, null, () => Object.keys(VTYPES).map((k) => 'v:' + k)],
  ['build', 'Territoritek e construções', null, null, () => Object.keys(PIECES).filter((k) => !k.startsWith('s_')).sort((a, b) => (b === 'flag') - (a === 'flag')).map((k) => 'b:' + k)],
  ['npc', 'NPCs', null, (d) => d.ai === 'npc'],
  ['robot', 'Robôs', null, (d) => d.robot],
  ['animal', 'Animais', null, (d) => !d.robot && !d.human],
];

export class Admin {
  constructor(game) {
    this.g = game; this.on = Object.fromEntries(GOD.map(([k]) => [k, false])); this.isOpen = false; this.tab = 'god'; this.page = 'god';
    this.cat = 'all'; this.sel = null; this.qty = 1; this.dest = 'me'; this.cart = []; this.tpMode = false; this.search = ''; this.log = [];
    window.addEventListener('keydown', (e) => { if (e.code === 'F1' && e.ctrlKey && e.shiftKey) { e.preventDefault(); e.stopPropagation(); this.toggle(); } else if (e.code === 'F1') e.preventDefault(); }, true);
  }
  // só o dono do mundo: jogo solo ou quem hospeda (amigos conectados não têm o painel)
  allowed() { const N = this.g.net; return this.g.state !== 'menu' && this.g.state !== 'loading' && !(N && N.client) && !this.g.official && !(this.g.sharedHost && this.g._sharedOwner && this.g.net && this.g._sharedOwner !== this.g.net.pid()); } /* mundo de amigo aberto por você: sem ADM */ // mundo de outra pessoa ou oficial: sem ADM
  get any() { return Object.values(this.on).some(Boolean); }
  toggle() { if (this.isOpen) this.close(); else this.open(); }
  open() {
    const g = this.g; if (!this.allowed()) return; this._build(); g.ui.closePanels(true); if (g.state === 'paused') g.resume(); g.ui.open = 'admin'; g.input.exitLock(); this.isOpen = true; $('adminPanel').classList.remove('hidden'); this.render(); g.audio.play('click');
  }
  close(silent) { if (!this.isOpen) return; this.isOpen = false; this.tpMode = false; const el = $('adminPanel'); if (el) el.classList.add('hidden'); if (this.g.ui.open === 'admin') { this.g.ui.open = null; if (!silent) this.g.onPanelClosed && this.g.onPanelClosed(); } }

  // ---------- montagem da tela ----------
  _build() {
    if ($('adminPanel')) return; const el = document.createElement('div'); el.id = 'adminPanel'; el.className = 'hidden';
    el.innerHTML = `<div class="adm adm2"><div class="admHead"><div><div class="admTitle">ADM / MODO DEUS</div><div class="admSubT">Ferramentas do jogador · itens, teleporte e mundo <span id="admId"></span> · <span id="admStatus"></span></div></div><button class="admX admXBig" data-x="1" title="Fechar">✕</button></div>
      <div class="admSide">${[['god', 'MODO DEUS'], ['players', 'JOGADORES'], ['itens', 'ITENS'], ['eventos', 'EVENTOS'], ['tp', 'TELEPORTE'], ['console', 'CONSOLE'], ['veh', 'VEÍCULOS'], ['system', 'DIAGNÓSTICO'], ['clima', 'CLIMA E HORA']].map(([k, n]) => `<button data-page="${k}">${n}</button>`).join('')}</div>
      <div class="admMain" id="admMain"></div><div class="admFoot"><span>Ferramentas ADM · o jogo continua rodando enquanto o painel está aberto</span><span><kbd>ESC</kbd> voltar ao jogo</span></div></div>`;
    document.body.appendChild(el);
    el.addEventListener('click', (e) => this._click(e)); el.addEventListener('input', (e) => this._input(e)); el.addEventListener('change', (e) => this._input(e));
    el.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && e.target.id === 'admCmd') { this.run(e.target.value); e.target.value = ''; } if (e.key === 'Escape') this.close(); });
    el.addEventListener('keyup', (e) => e.stopPropagation());
    const cv = document.createElement('canvas'); cv.id = 'espCanvas'; document.body.appendChild(cv); this.esp = cv;
  }
  _click(e) {
    const b = e.target.closest('[data-page],[data-tab],[data-god],[data-act],[data-item],[data-x],[data-rm],[data-money]'); if (!b) return; const d = b.dataset; this.g.audio.play('click', { vol: 0.5 });
    if (d.x) return this.close();
    if (d.money) { const g = this.g, n = +d.money, P = g.player.pos, f = [Math.sin(g.player.yaw), Math.cos(g.player.yaw)]; g.drops.push({ items: [['dinheiro', n]], x: P[0] + f[0] * 1.2, y: g.world.height(P[0] + f[0] * 1.2, P[2] + f[1] * 1.2), z: P[2] + f[1] * 1.2, rot: 0 }); g.ui.toast(`💵 ${n.toLocaleString('pt-BR')} em dinheiro no chão`, 'ok'); return; } // dropar dinheiro
    if (d.page) { if (d.page === 'exit') return this.close(); this.page = d.page; return this.render(); }
    if (d.tab) { this.tab = d.tab; return this.render(); }
    if (d.god) { this.set(d.god, !this.on[d.god]); return this.render(); }
    if (d.item) { this.sel = d.item; return this.render(); }
    if (d.rm !== undefined) { this.cart.splice(+d.rm, 1); return this.render(); }
    const a = d.act, arg = d.arg;
    if (a === 'drop') { if (!this.sel) return this.say('Escolha um item da lista'); this.drop(this.sel, this.qty, this.dest); }
    if (a === 'add') { if (!this.sel) return this.say('Escolha um item da lista'); const ex = this.cart.find((c) => c.id === this.sel); if (ex) ex.n += this.qty; else this.cart.push({ id: this.sel, n: this.qty }); }
    if (a === 'dropall') { if (!this.cart.length) return this.say('A lista está vazia'); for (const c of this.cart) this.drop(c.id, c.n, this.dest, true); this.say(`📦 ${this.cart.length} coisa(s) dropada(s)`); this.cart = []; }
    if (a === 'clear') this.cart = [];
    if (a === 'godoff') { for (const k of Object.keys(this.on)) this.set(k, false); this.say('Modo deus desativado'); }
    if (a === 'reset') this.resetStats();
    if (a === 'plsel') { this.selPl = +arg; const N = this.g.net; if (N && N.active) N.send({ to: +arg, t: 'admReq' }); return this.render(); }
    if (a === 'plgod') { const [id, k] = String(arg).split(':'); const pid = +id; const cur = (this.plSt && this.plSt[pid] && this.plSt[pid].god) || {}; const nx = { ...cur, [k]: !cur[k] }; if (this.plSt && this.plSt[pid]) this.plSt[pid].god = nx; const N = this.g.net; if (N && N.active) { N.send({ to: pid, t: 'admGod', on: nx }); setTimeout(() => N.send({ to: pid, t: 'admReq' }), 400); } return this.render(); }
    if (a === 'plheal') { const N = this.g.net; if (N && N.active) { N.send({ to: +arg, t: 'admHeal' }); setTimeout(() => N.send({ to: +arg, t: 'admReq' }), 500); } this.say('❤ Jogador curado'); return; }
    if (a === 'tpz') { if (this.tpV) { this.tpV.s = Math.max(0.02, Math.min(6, this.tpV.s * +d.arg)); this._tpDraw && this._tpDraw(); } return; }
    if (a === 'tpall') { if (this.tpV) { this.tpV.cx = 0; this.tpV.cz = 0; this.tpV.s = 470 / SIZE; this._tpDraw && this._tpDraw(); } return; }
    if (a === 'tpme') { const P = this.g.player; if (this.tpV) { this.tpV.cx = P.pos[0]; this.tpV.cz = P.pos[2]; this.tpV.s = 0.6; this._tpDraw && this._tpDraw(); } return; }
    if (a === 'tpgo') { const x = +$('tpX').value, z = +$('tpZ').value; if (!isFinite(x) || !isFinite(z)) return; this.close(true); this.teleport(x, z); this.g.onPanelClosed && this.g.onPanelClosed(); return; }
    if (a === 'tp') { this.page = 'tp'; return this.render(); }
    if (a === 'tp_old') { this.close(true); this.g.ui.openPanel('map'); this.tpMode = true; this.g.ui.toast('🗺 Clique no mapa para onde quer ir (teleporte do modo deus)', 'info'); return; }
    if (a === 'gotoand') this.gotoAndarilho(+arg); if (a === 'bringand') this.bringAndarilho(+arg); if (a === 'goto') this.gotoPlayer(+arg); if (a === 'bring') this.bringPlayer(+arg);
    if (a === 'time') { this.g.env.time = +arg; this.say('Hora alterada'); } if (a === 'day') { this.g.env.day++; this.say('Dia +1'); }
    if (a === 'weather') { this.g.env.setWeather(arg); this.say('Clima: ' + arg); }
    if (a === 'sat' || a === 'satspd' || a === 'satskip') { const E = this.g.events; if (!E) return; const S = E.s.sat;
      if (a === 'sat') { if (S) this.say('🛰️ Já tem um satélite no céu ou caído'); else { E._startSat(); this.say(E.s.sat ? '🛰️ Satélite chamado: ele já aparece no céu e a contagem começou' : 'Não achei lugar para o satélite cair, tente de novo'); } }
      else if (!S || S.phase !== 'sky') this.say('🛰️ Não tem satélite no céu agora — chame um primeiro');
      else if (a === 'satspd') { S.speed = S.speed === +arg ? 1 : +arg; S.lastC = null; this.say(S.speed > 1 ? `⏩ Tempo do satélite acelerado x${S.speed}` : '⏸️ Tempo do satélite normal'); }
      else { const left = 3 - E.satAge(S); S.skip = (S.skip || 0) + Math.min(+arg, Math.max(0, left)); this.say(+arg >= 99 ? '☄️ O satélite vai cair agora!' : `⏩ Satélite adiantado ${+arg >= 1 ? '1 dia' : '6 horas'}`); } }
    if (a === 'kill') this.killNear(+arg); if (a === 'airdrop') { const E = this.g.events; if (!E) return; if (E.s.drop && E.s.drop.phase !== 'gone') this.say('📦 Já tem um airdrop acontecendo'); else { E.s.drop = null; E._startDrop(true); this.say(E.s.drop ? '✈️ Airdrop chamado: o avião está vindo e vai jogar o container perto de você' : 'Não achei lugar para o drop aqui perto, tente de novo'); } } if (a === 'heli') { const P = this.g.player; this.g.helis.spawn({ at: [P.pos[0], P.pos[2]] }); this.say('🚁 Helicóptero chamado: vem de longe e passa por cima de você'); } if (a === 'convoy') { const cv = this.g.convoys && this.g.convoys.spawn({ force: true }); this.say(cv ? '🚚 Comboio chamado numa estrada perto' : 'Nenhuma estrada perto para o comboio'); }
    if (a === 'loot') this.respawnLoot(); if (a === 'save') { this.g.saveGame(true); } if (a === 'heal') this.resetStats();
    this.render();
  }
  _input(e) { const t = e.target; if (t.id === 'admCat') { this.cat = t.value; this.sel = null; this.render(); } if (t.id === 'admQty' || t.id === 'admQtyN') { this.qty = Math.max(1, Math.min(999, Math.round(+t.value || 1))); const o = t.id === 'admQty' ? $('admQtyN') : $('admQty'); if (o) o.value = this.qty; }
    if (t.id === 'admDest') this.dest = t.value; if (t.id === 'admSearch') { this.search = t.value; this._renderList(); } if (t.id === 'admTime' && e.type === 'change') { this.g.env.time = +t.value; } }
  // ---------- modo deus para outro jogador (o dono do mundo escolhe o que liberar) ----------
  onNet(o) { const g = this.g, N = g.net; if (!o || !N) return false;
    if (o.t === 'admReq') { if (o.from !== 1) return true; const s = g.player.stats; const pick = {}; for (const k of ['hp', 'hunger', 'thirst', 'energy', 'stamina', 'temp', 'pain', 'bleed', 'poison', 'fever', 'rad', 'dirtinf', 'gut', 'flu', 'pneu', 'hypo', 'fatigue', 'kuru', 'breath']) if (s[k] != null) pick[k] = +(+s[k]).toFixed(1); pick.dead = !!g.player.dead; N.send({ to: o.from, t: 'admSt', s: pick, god: { ...this.on } }); return true; }
    if (o.t === 'admSt') { (this.plSt = this.plSt || {})[o.from] = { s: o.s, god: o.god, at: performance.now() }; if (this.isOpen && this.page === 'players' && this.selPl === o.from) this.render(); return true; }
    if (o.t === 'admGod') { if (o.from !== 1) return true; const on = o.on || {}; const nw = GOD.filter(([k]) => !!on[k] && !this.on[k]).map(([, n]) => n); for (const [k] of GOD) if (!!on[k] !== !!this.on[k]) this.set(k, !!on[k]); if (nw.length) g.ui.toast('⚡ O dono do mundo ativou para você: ' + nw.join(', '), 'ok'); return true; }
    if (o.t === 'admHeal') { if (o.from !== 1) return true; this.resetStats(); if (g.bodycare && g.bodycare.healAll) g.bodycare.healAll(); g.ui.toast('❤ O dono do mundo te curou', 'ok'); return true; }
    return false; }
  say(msg) { this.g.ui.toast(msg, 'ok'); this.log.unshift(msg); this.log.length = Math.min(this.log.length, 40); const el = $('admLog'); if (el) el.innerHTML = this.log.map(esc).join('<br>'); }

  render() {
    const g = this.g, N = g.net; if (!this.isOpen) return; clearInterval(this._plIv); if (this.page === 'players') { const sig = () => (N && N.active ? [...N.peers.values()].map((p) => p.id + p.name).join() : ''); let last = sig(); this._plIv = setInterval(() => { if (!this.isOpen || this.page !== 'players') return clearInterval(this._plIv); const now = sig(); if (now !== last) { last = now; this.render(); } else { const st = $('admStatus'); if (st) st.textContent = N && N.host ? `HOSPEDANDO "${N.worldName}" · ${1 + N.peers.size} jogador(es)` : N && N.active ? `ONLINE "${N.worldName || ''}" · ${1 + N.peers.size} jogador(es)` : 'MUNDO LOCAL (solo)'; } }, 1000); } /* jogador entrou/saiu com o painel aberto: atualiza a lista */ { const L = $('admList'); if (L) this._listScroll = L.scrollTop; } // dropar não volta a lista para o 1º item
    $('admId').textContent = `[ID: ${N ? N.pid() : 'local'}]`; $('admStatus').textContent = N && N.host ? `HOSPEDANDO "${N.worldName}" · ${1 + N.peers.size} jogador(es)` : N && N.active ? `ONLINE "${N.worldName || ''}" · ${1 + N.peers.size} jogador(es)` : 'MUNDO LOCAL (solo)';
    for (const b of document.querySelectorAll('.admSide button')) b.classList.toggle('on', b.dataset.page === this.page);
    const M = $('admMain');
    if (this.page === 'geral') this.page = 'itens'; M.className = 'admMain pg-' + this.page;
    if (this.page === 'itens' || this.page === 'veh') { this.tab = 'drop'; if (this.page === 'veh') this.cat = 'veh'; else if (this.cat === 'veh') this.cat = 'all'; M.innerHTML = this._pageGeral(); }
    else if (this.page === 'god') { this.tab = 'god'; M.innerHTML = this._pageGeral(); }
    else if (this.page === 'tp') { M.innerHTML = this._pageTp(); this._tpInit(); }
    else if (this.page === 'clima' || this.page === 'eventos') { const h = this._pageWorld(), cut = h.indexOf('<div class="admSub">INIMIGOS E LOOT</div>'); M.innerHTML = cut < 0 ? h : this.page === 'clima' ? h.slice(0, cut) : '<h3>EVENTOS</h3>' + h.slice(cut); }
    else if (this.page === 'players') M.innerHTML = this._pagePlayers();
    else if (this.page === 'world') M.innerHTML = this._pageWorld();
    else if (this.page === 'system') M.innerHTML = this._pageSystem();
    else if (this.page === 'console') { M.innerHTML = `<h3>CONSOLE</h3><input id="admCmd" class="admInp" placeholder="ex.: give rifle_ak 1 · spawn soldier 3 · tp 120 -340 · time 0.5 · god on · heal" autocomplete="off"><div class="admHelp">Comandos: <b>give</b> id qtd · <b>spawn</b> tipo qtd · <b>tp</b> x z · <b>time</b> 0–1 · <b>weather</b> limpo|chuva|tempestade|neblina · <b>god</b> on|off · <b>heal</b> · <b>kill</b> raio · <b>items</b> busca</div><div id="admLog" class="admLog">${this.log.map(esc).join('<br>')}</div>`; setTimeout(() => $('admCmd') && $('admCmd').focus(), 0); }
    if (this.page === 'itens' || this.page === 'veh') this._renderList();
  }
  _pageGeral() {
    const godRows = GOD.map(([k, n, tip]) => `<div class="admRow" title="${esc(tip)}"><span>${n}</span><button data-god="${k}" class="admBadge ${this.on[k] ? 'on' : ''}">${this.on[k] ? 'ATIVADO' : 'DESATIVADO'}</button></div>`).join('');
    const peers = this.g.net && this.g.net.host ? [...this.g.net.peers.values()] : [];
    const dest = `<option value="me" ${this.dest === 'me' ? 'selected' : ''}>Aos meus pés</option><option value="aim" ${this.dest === 'aim' ? 'selected' : ''}>Onde estou mirando</option>${peers.map((p) => `<option value="p${p.id}" ${this.dest === 'p' + p.id ? 'selected' : ''}>Aos pés de ${esc(p.name)} (ID ${p.id})</option>`).join('')}`;
    const cart = this.cart.map((c, i) => `<div class="admCart"><span class="ic">${this._ic(c.id)}</span><span>${esc(this._name(c.id))}</span><b>x${c.n}</b><button data-rm="${i}">✕</button></div>`).join('') || '<div class="muted small">Nada na lista — escolha um item e clique em “Adicionar à lista”.</div>';
    return `<h3>PAINEL DE CONTROLE GERAL</h3><div class="admTabs"><button data-tab="drop" class="drop ${this.tab === 'drop' ? 'on' : ''}">DROPAR</button><button data-tab="god" class="god ${this.tab === 'god' ? 'on' : ''}">MODO DEUS</button></div><div class="admRow"><span>💵 Dropar dinheiro</span>${[1000, 10000, 100000].map((n) => `<button data-money="${n}" class="admBadge on">${n.toLocaleString('pt-BR')}</button>`).join(' ')}</div>
      <div class="admCols"><div class="admCol ${this.tab === 'drop' ? 'act' : ''}"><div class="admSub">ITENS PARA DROPAR</div>
        <div class="admGrid2"><label>Categoria<select id="admCat">${CATS.map(([k, n]) => `<option value="${k}" ${k === this.cat ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label>Quantidade<div class="admQty"><input id="admQty" type="range" min="1" max="100" value="${Math.min(100, this.qty)}"><input id="admQtyN" type="number" min="1" max="999" value="${this.qty}"></div></label>
        <label>Buscar<input id="admSearch" value="${esc(this.search)}" placeholder="nome…" autocomplete="off"></label><label>Destino<select id="admDest">${dest}</select></label></div>
        <div id="admList" class="admList"></div>
        <div class="admSub">LISTA PARA DROPAR</div><div class="admCartBox">${cart}</div>
        <div class="admBtns"><button data-act="drop" class="admB">[DROPAR ITEM]</button><button data-act="add" class="admB">[ADICIONAR À LISTA]</button><button data-act="dropall" class="admB">[DROPAR TUDO]</button><button data-act="clear" class="admB dim">[LIMPAR LISTA]</button></div></div>
      <div class="admCol ${this.tab === 'god' ? 'act' : ''}"><div class="admSub">STATUS MODO DEUS</div>${godRows}
        <div class="admSub">CLIMA E HORA</div><div class="admBtns"><button data-act="weather" data-arg="chuva" class="admB blue">🌧 CHUVA</button><button data-act="weather" data-arg="limpo" class="admB blue">☀ SOL</button><button data-act="time" data-arg="0.95" class="admB blue">🌙 NOITE</button><button data-act="time" data-arg="0.4" class="admB blue">🌞 DIA</button></div>
        <div class="admSub">TELEPORTE DE JOGADORES</div>${peers.length ? peers.map((p) => `<div class="admRow"><span>${esc(p.name)} <small>(ID ${p.id})</small></span><span><button data-act="bring" data-arg="${p.id}" class="admB sm">Trazer até minha localização</button> <button data-act="goto" data-arg="${p.id}" class="admB sm">Ir até ele</button></span></div>`).join('') : '<div class="muted small">Nenhum jogador conectado no momento.</div>'}
        <div class="admBtns"><button data-act="tp" class="admB blue">[TELEPORTAR PELO MAPA]</button><button data-act="godoff" class="admB blue">[DESATIVAR MODO DEUS]</button><button data-act="reset" class="admB blue">[REDEFINIR ATRIBUTOS]</button></div></div></div>`;
  }
  _renderList() {
    const el = $('admList'); if (!el) return; const C = CATS.find((c) => c[0] === this.cat); const q = this.search.trim().toLowerCase(); let rows = [];
    if (C[2]) rows = Object.entries(ITEMS).filter(([, it]) => C[2](it)).map(([id]) => id).concat(C[4] ? C[4]() : []); else if (C[4]) rows = C[4](); else rows = Object.entries(DEFS).filter(([k, d]) => k !== 'avatar' && C[3](d)).map(([k]) => 'c:' + k);
    if (q) rows = rows.filter((id) => this._name(id).toLowerCase().includes(q) || id.includes(q)); if (this.cat === 'all') rows.sort((a, b) => this._name(a).localeCompare(this._name(b), 'pt'));
    const keep = this._listScroll || 0; this._listScroll = 0;
    el.innerHTML = rows.map((id) => `<button data-item="${id}" class="${id === this.sel ? 'on' : ''}"><span class="ic">${this._ic(id)}</span><span>${esc(this._name(id))}</span><small>${id.replace('c:', '')}</small></button>`).join('') || '<div class="muted small">Nada encontrado</div>'; if (keep && !q) el.scrollTop = keep;
  }
  _name(id) { if (id === 'x:jerryfull') return 'Galão de combustível CHEIO (20 L)'; if (id.startsWith('v:')) return VTYPES[id.slice(2)].name + ' (completo, tanque cheio)'; if (id.startsWith('b:')) return PIECES[id.slice(2)].name; if (id.startsWith('c:')) { const d = DEFS[id.slice(2)]; return d ? d.name : id; } return ITEMS[id] ? ITEMS[id].name : id; }
  _ic(id) { if (id === 'x:jerryfull') id = 'jerrycan'; if (id.startsWith('v:')) return VTYPES[id.slice(2)].moto ? '🏍️' : '🚗'; if (id.startsWith('b:')) return PIECES[id.slice(2)].icon || '🧱'; if (id.startsWith('c:')) { const d = DEFS[id.slice(2)]; return d.ai === 'npc' ? '🧍' : d.robot ? '🤖' : '🐾'; } try { return this.g.ui._icon(id); } catch (e) { return ITEMS[id] ? ITEMS[id].icon : '?'; } }
  // ---------- TELEPORTE: mapa com zoom/arraste + lista de localidades + X/Z ----------
  _tpSites() { const w = this.g.world; return (w.sites || []).filter((q) => q.name).map((q) => ({ name: q.name, kind: q.kind, x: q.x, z: q.z })); }
  _pageTp() { const S = this._tpSites(); const K = { city: 'Cidade', village: 'Vilarejo', military: 'Militar', nuclear: 'Usina', farm: 'Fazenda', lab: 'Laboratório', port: 'Porto', airport: 'Aeroporto', prison: 'Presídio' }; const kinds = [...new Set(S.map((q) => q.kind))];
    const q = (this.tpQ || '').toLowerCase(), cat = this.tpCat || ''; const L = S.filter((s2) => (!cat || s2.kind === cat) && (!q || s2.name.toLowerCase().includes(q))).sort((a, b) => a.name.localeCompare(b.name, 'pt')); const t = this.tpT || [this.g.player.pos[0], this.g.player.pos[2]];
    return `<div class="admTp"><div class="tpMapBox"><canvas id="admTpMap" width="760" height="470"></canvas><div class="tpBtns"><button class="admB sm" data-act="tpz" data-arg="0.5">−</button><button class="admB sm" data-act="tpz" data-arg="2">+</button><button class="admB sm" data-act="tpall">MAPA INTEIRO</button><button class="admB sm" data-act="tpme">MINHA POSIÇÃO</button><span class="muted small">scroll: zoom · arraste: mover · clique: selecionar</span></div><div class="muted small" id="tpInfo"></div></div>
      <div class="tpSide"><div class="admSub">DESLOCAMENTO ADMINISTRATIVO</div><div class="tpH">Escolha o destino</div><p class="muted small">Clique em qualquer ponto do mapa ou selecione uma localidade. O jogo calcula a altura automaticamente.</p>
        <label>BUSCAR DESTINO<input id="tpQ" value="${esc(this.tpQ || '')}" placeholder="Ex.: militar, vilarejo, usina" autocomplete="off"></label>
        <label>CATEGORIA<select id="tpCat"><option value="">Todos os locais</option>${kinds.map((k) => `<option value="${k}" ${k === cat ? 'selected' : ''}>${K[k] || k}</option>`).join('')}</select></label><div class="muted small">${L.length} de ${S.length} destinos</div>
        <label>LOCALIDADE<select id="tpLoc"><option value="">Selecione uma localidade</option>${L.map((s2, i) => `<option value="${s2.x.toFixed(1)},${s2.z.toFixed(1)}">${esc(s2.name)} — ${K[s2.kind] || s2.kind}</option>`).join('')}</select></label>
        <label>X (metros)<input id="tpX" type="number" step="0.1" value="${t[0].toFixed(1)}"></label><label>Z (metros)<input id="tpZ" type="number" step="0.1" value="${t[1].toFixed(1)}"></label>
        <button class="tpGo" data-act="tpgo">TELEPORTAR AGORA</button></div></div>`; }
  _tpInit() { const cv = $('admTpMap'); if (!cv) return; const g = this.g, P = g.player; if (!this.tpV) this.tpV = { cx: P.pos[0], cz: P.pos[2], s: 0.6 };
    if (g.map && !g.map.base && g.map._buildBase) try { g.map._buildBase(); } catch (e) { /* */ }
    const V = this.tpV, W = cv.width, H = cv.height; const toS = (x, z) => [W / 2 + (x - V.cx) * V.s, H / 2 + (z - V.cz) * V.s], toW = (sx, sy) => [V.cx + (sx - W / 2) / V.s, V.cz + (sy - H / 2) / V.s];
    const draw = () => { const c = cv.getContext('2d'); c.fillStyle = '#1d2a1a'; c.fillRect(0, 0, W, H); const B = g.map && g.map.base; if (B) { const [x0, y0] = toS(-HALF, -HALF); c.imageSmoothingEnabled = V.s < 1; c.drawImage(B, x0, y0, SIZE * V.s, SIZE * V.s); }
      c.font = '600 12px Barlow, sans-serif'; c.textAlign = 'center'; for (const s2 of this._tpSites()) { const [a, b] = toS(s2.x, s2.z); if (a < -50 || b < -20 || a > W + 50 || b > H + 20) continue; if (s2.kind !== 'city' && V.s < 0.08) continue; c.fillStyle = '#d9a441'; c.fillRect(a - 3, b - 3, 6, 6); c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.7)'; c.strokeText(s2.name, a, b - 7); c.fillStyle = '#fff'; c.fillText(s2.name, a, b - 7); }
      { const [a, b] = toS(P.pos[0], P.pos[2]); c.fillStyle = '#4cc3ff'; c.beginPath(); c.arc(a, b, 5, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); }
      if (this.tpT) { const [a, b] = toS(this.tpT[0], this.tpT[1]); c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(a - 12, b); c.lineTo(a + 12, b); c.moveTo(a, b - 12); c.lineTo(a, b + 12); c.stroke(); }
      { const m = 100 * V.s, bar = m > 30 ? 100 : 1000, px = bar * V.s; c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(8, H - 28, px + 16, 20); c.fillStyle = '#fff'; c.fillRect(16, H - 14, px, 2); c.textAlign = 'left'; c.fillText(bar >= 1000 ? '1 km' : '100 m', 16, H - 17); }
      const inf = $('tpInfo'); if (inf && this.tpT) { const d = Math.hypot(this.tpT[0] - P.pos[0], this.tpT[1] - P.pos[2]); inf.textContent = `${(d / 1000).toFixed(2)} km daqui · altura ${Math.max(0, g.world.height(this.tpT[0], this.tpT[1])).toFixed(0)} m`; } };
    this._tpDraw = draw; draw(); let drag = null;
    cv.onwheel = (e) => { e.preventDefault(); const k = e.deltaY < 0 ? 1.25 : 0.8; const r = cv.getBoundingClientRect(); const sx = (e.clientX - r.left) * W / r.width, sy = (e.clientY - r.top) * H / r.height; const [wx, wz] = toW(sx, sy); V.s = Math.max(0.02, Math.min(6, V.s * k)); V.cx = wx - (sx - W / 2) / V.s; V.cz = wz - (sy - H / 2) / V.s; draw(); };
    cv.onpointerdown = (e) => { drag = { x: e.clientX, y: e.clientY, cx: V.cx, cz: V.cz, moved: false }; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = (e) => { if (!drag) return; const r = cv.getBoundingClientRect(), k = W / r.width; const dx = (e.clientX - drag.x) * k, dy = (e.clientY - drag.y) * k; if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true; V.cx = drag.cx - dx / V.s; V.cz = drag.cz - dy / V.s; draw(); };
    cv.onpointerup = (e) => { if (drag && !drag.moved) { const r = cv.getBoundingClientRect(); const [wx, wz] = toW((e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height); this._tpSet(wx, wz); } drag = null; };
    const q = $('tpQ'); q.oninput = () => { this.tpQ = q.value; const p0 = q.selectionStart; this.render(); const n = $('tpQ'); n.focus(); try { n.setSelectionRange(p0, p0); } catch (e) { /* */ } };
    $('tpCat').onchange = (e) => { this.tpCat = e.target.value; this.render(); }; $('tpLoc').onchange = (e) => { if (!e.target.value) return; const [x, z] = e.target.value.split(',').map(Number); this._tpSet(x, z, true); };
    for (const id of ['tpX', 'tpZ']) $(id).onchange = () => this._tpSet(+$('tpX').value, +$('tpZ').value); }
  _tpSet(x, z, center) { if (!isFinite(x) || !isFinite(z)) return; x = Math.max(-HALF + 5, Math.min(HALF - 5, x)); z = Math.max(-HALF + 5, Math.min(HALF - 5, z)); this.tpT = [x, z]; if (center && this.tpV) { this.tpV.cx = x; this.tpV.cz = z; this.tpV.s = Math.max(this.tpV.s, 0.6); } const X = $('tpX'), Z = $('tpZ'); if (X) X.value = x.toFixed(1); if (Z) Z.value = z.toFixed(1); this._tpDraw && this._tpDraw(); }
  _plPanel() { const id = this.selPl, N = this.g.net; if (id == null || !N || !N.peers.get(id)) return ''; const p = N.peers.get(id), R = this.plSt && this.plSt[id]; const s = R ? R.s : null, god = (R && R.god) || {};
    const bar = (k, n, inv) => { const v = s && s[k] != null ? s[k] : null; if (v == null) return ''; const pc = Math.max(0, Math.min(100, v)); const bad = inv ? pc > 0.5 : pc < 30; return `<div class="plBar"><span>${n}</span><i><b style="width:${pc}%;background:${bad ? '#c0392b' : '#7fbf5a'}"></b></i><em>${Math.round(v)}${inv ? '' : '%'}</em></div>`; };
    const cond = s ? [['pain', '😣 Dor'], ['bleed', '🩸 Sangrando'], ['poison', '🤢 Intoxicado'], ['fever', '🌡️ Febre'], ['rad', '☢️ Radiação'], ['dirtinf', '🦠 Infecção'], ['gut', '🤮 Estômago'], ['flu', '🤧 Gripe'], ['pneu', '🫁 Pneumonia'], ['hypo', '❄️ Hipotermia'], ['fatigue', '⚡ Fadiga'], ['kuru', '🧠 Kuru']].filter(([k]) => (s[k] || 0) > 0.5).map(([, n]) => `<span class="plCond">${n}</span>`).join('') || '<span class="muted">nenhuma doença ou dor</span>' : '';
    return `<div class="plBox"><div class="plHead"><b>${esc(p.name || 'Jogador')}</b> <small class="muted">ID ${id}</small>${s && s.dead ? ' <span class="plCond">☠ morto</span>' : ''}<span style="margin-left:auto"><button class="admB sm" data-act="plsel" data-arg="${id}">↻ Atualizar</button> <button class="admB sm" data-act="plheal" data-arg="${id}">❤ Curar tudo</button> <button class="admB sm" data-act="bring" data-arg="${id}">Trazer</button> <button class="admB sm" data-act="goto" data-arg="${id}">Ir até ele</button></span></div>
      ${s ? `<div class="plGrid">${bar('hp', '❤ Vida')}${bar('hunger', '🍖 Fome')}${bar('thirst', '💧 Sede')}${bar('energy', '😴 Energia')}${bar('stamina', '🏃 Fôlego')}</div><div class="plConds">${s.temp != null ? `<span class="plCond">🌡 ${(+s.temp).toFixed(1)} °C</span>` : ''}${cond}</div>` : '<div class="muted small">Pedindo os dados do jogador…</div>'}
      <div class="admSub">MODO DEUS PARA ESTE JOGADOR <small class="muted">— você escolhe o que liberar</small></div><div class="plGod">${GOD.map(([k, n, tip]) => `<button title="${esc(tip)}" class="admBadge ${god[k] ? 'on' : ''}" data-act="plgod" data-arg="${id}:${k}">${n}: ${god[k] ? 'ATIVADO' : 'DESATIVADO'}</button>`).join('')}</div></div>`; }
  _pagePlayers() {
    const g = this.g, N = g.net, P = g.player; const me = `<tr><td>${esc(g.look?.name || 'Você')} <small class="muted">(você)</small></td><td>${N ? (N.host ? 1 : '-') : 'local'}</td><td>${P.pos.map((v) => v.toFixed(0)).join(', ')}</td><td>${Math.round(P.stats.hp)}</td><td>—</td></tr>`;
    const rows = N && N.active ? [...N.peers.values()].map((p) => { const s = p.st; const d = s && s.p ? Math.hypot(s.p[0] - P.pos[0], s.p[2] - P.pos[2]) : 0; return `<tr><td><button class="admLink" data-act="plsel" data-arg="${p.id}" title="Ver doenças, fome, sede e liberar modo deus para ele">${esc(p.name || '?')} ▸</button></td><td>${p.id}</td><td>${s ? s.p.map((v) => v.toFixed(0)).join(', ') : '?'} <small>(${d.toFixed(0)} m)</small></td><td>${s && s.d ? '☠' : '—'}</td><td><button data-act="goto" data-arg="${p.id}" class="admB sm">Ir até ele</button>${N.host ? ` <button data-act="bring" data-arg="${p.id}" class="admB sm">Trazer até minha localização</button>` : ''}</td></tr>`; }).join('') : '';
    const SV = g.survivors; const ACT = { loot: 'saqueando', hunt: 'caçando', fish: 'pescando', stash: 'guardando loot na base', raid: 'invadindo base de jogador', raidai: 'invadindo base de outro Andarilho', military: 'infiltrando base militar', roam: 'andando pelo mapa', gather: 'coletando madeira/pedra', build: 'construindo a base', scavenge: 'saqueando um corpo', cook: 'assando carne / fervendo água', water: 'buscando água' };
    const and = SV ? SV.agents.map((a) => { const p = SV.where(a); const d = Math.hypot(p[0] - P.pos[0], p[2] - P.pos[2]); return `<tr><td>🚶 ${esc(SV.tagOf(a) + a.name)}${a.kuru ? ' 🧠' : ''}${a.rat ? ' ☣️' : ''}</td><td>${a.code}</td><td>${p[0].toFixed(0)}, ${p[2].toFixed(0)} <small>(${d.toFixed(0)} m)</small></td><td>${a.dead ? '☠' : a.c ? Math.round(a.c.hp) : '—'}</td><td>${a.dead ? `morto — volta em ${Math.max(1, Math.ceil((a.dead - Date.now()) / 60000))} min, em outro lugar` : ACT[a.act] || a.act} <small>🍖 ${Math.round(a.food ?? 100)}% 💧 ${Math.round(a.water ?? 100)}%</small> <button data-act="gotoand" data-arg="${a.id}" class="admB sm">Ir até ele</button> <button data-act="bringand" data-arg="${a.id}" class="admB sm">Trazer até minha localização</button></td></tr>`; }).join('') : '';
    return `<h3>JOGADORES</h3>${this._plPanel()}<div class="muted small" style="margin:4px 0 6px">Clique no nome de um jogador para ver o estado dele e liberar o modo deus.</div><table class="admTable"><tr><th>Nome</th><th>ID</th><th>Posição</th><th>Vida</th><th></th></tr>${me}${rows}</table><h3>ANDARILHOS (IA) — ${SV ? (SV.clans || []).length : 0} clãs, até 3 por clã</h3><table class="admTable"><tr><th>Nome</th><th>Código</th><th>Posição</th><th>Vida</th><th>Fazendo</th></tr>${and}</table>${N && N.active ? '' : '<div class="muted small">Abra o mundo para amigos (Multiplayer → Hospedar) para ver os outros jogadores aqui.</div>'}`;
  }
  _pageWorld() {
    const e = this.g.env; const W = ['limpo', 'nublado', 'chuva', 'tempestade', 'neblina'];
    return `<h3>MUNDO</h3><div class="admRow"><span>Hora do dia (Dia ${e.day})</span><input id="admTime" type="range" min="0" max="0.999" step="0.01" value="${e.time}"></div>
      <div class="admBtns"><button class="admB" data-act="time" data-arg="0.3">Manhã</button><button class="admB" data-act="time" data-arg="0.5">Meio-dia</button><button class="admB" data-act="time" data-arg="0.78">Pôr do sol</button><button class="admB" data-act="time" data-arg="0.95">Noite</button><button class="admB" data-act="day">Dia +1</button></div>
      <div class="admSub">CLIMA</div><div class="admBtns">${W.map((w) => `<button class="admB" data-act="weather" data-arg="${w}">${w}</button>`).join('')}</div>
      <div class="admSub">INIMIGOS E LOOT</div><div class="admBtns"><button class="admB" data-act="kill" data-arg="80">Matar tudo em 80 m</button><button class="admB" data-act="kill" data-arg="300">Matar tudo em 300 m</button><button class="admB" data-act="convoy">Chamar comboio</button><button class="admB" data-act="heli">Chamar helicóptero</button><button class="admB" data-act="airdrop">Chamar airdrop</button><button class="admB" data-act="sat">Chamar satélite</button><button class="admB" data-act="satspd" data-arg="60">Satélite x60</button><button class="admB" data-act="satspd" data-arg="600">Satélite x600</button><button class="admB" data-act="satskip" data-arg="0.25">Satélite +6 h</button><button class="admB" data-act="satskip" data-arg="1">Satélite +1 dia</button><button class="admB" data-act="satskip" data-arg="99">Satélite cair agora</button><button class="admB" data-act="loot">Repor loot das caixas</button><button class="admB" data-act="save">Salvar o mundo</button></div>`;
  }
  _pageSystem() {
    const g = this.g; const CL = g.creatures.list; return `<h3>SISTEMA</h3><table class="admTable"><tr><td>FPS</td><td>${Math.round(g.fps || 0)}</td></tr><tr><td>Criaturas carregadas</td><td>${CL.length} (${CL.filter((c) => c.npc).length} NPCs, ${CL.filter((c) => c.def.robot).length} robôs)</td></tr>
      <tr><td>Construções</td><td>${g.build.pieces.length}</td></tr><tr><td>Loot no chão</td><td>${g.drops.length}</td></tr><tr><td>Posição</td><td>${g.player.pos.map((v) => v.toFixed(1)).join(', ')}</td></tr><tr><td>Dia / hora</td><td>${g.env.day} / ${(g.env.time * 24).toFixed(1)} h</td></tr>
      <tr><td>Multiplayer</td><td>${g.net && g.net.active ? (g.net.host ? 'hospedando' : 'conectado') : 'desligado'}</td></tr></table>`;
  }

  // ---------- ações ----------
  set(k, v) { const g = this.g, P = g.player; this.on[k] = v; if (k === 'fly') { P.fly = v; P.vel = [0, 0, 0]; P.airTime = 0; if (!v) { P._flySafe = 2; } } if (k === 'invis') P.invis = v; if (k === 'easy') { FREE.on = v; if (g.ui.refreshCraft) g.ui.refreshCraft(); } this._hud(); }
  _hud() { let el = $('godBadge'); if (!el) { el = document.createElement('div'); el.id = 'godBadge'; document.body.appendChild(el); } const on = GOD.filter(([k]) => this.on[k]).map(([, n]) => n); el.classList.toggle('hidden', !on.length); el.textContent = '⚡ MODO DEUS: ' + on.join(' · '); }
  resetStats() { const g = this.g, P = g.player, s = P.stats; Object.assign(s, { hp: 100, hunger: 100, thirst: 100, energy: 100, stamina: 100 }); s.rad = 0; s.temp = 37; s.fever = 0; for (const k of ['kuru', 'burntSick', 'sickVomits', 'poison', 'bleed', 'infection']) { if (k in s) s[k] = 0; } if (g.status) g.status = {}; if (P.fainted > 0) { P.fainted = 0.01; } this.say('❤ Atributos redefinidos (vida, fome, sede, energia, doenças)'); }
  // onde dropar: aos pés, na mira ou perto de outro jogador
  where(dest) {
    const g = this.g, P = g.player; if (dest && dest[0] === 'p') { const pr = g.net && g.net.peers.get(+dest.slice(1)); if (pr && pr.st) return [pr.st.p[0] + 1.5, pr.st.p[1], pr.st.p[2] + 1]; }
    if (dest === 'aim') { const c = g.cam, e = c.eye, t = c.target; let d = [t[0] - e[0], t[1] - e[1], t[2] - e[2]]; const l = Math.hypot(...d) || 1; d = d.map((v) => v / l); const w = g.world;
      for (let s = 2; s < 220; s += 0.5) { const x = e[0] + d[0] * s, y = e[1] + d[1] * s, z = e[2] + d[2] * s; const h = w.height(x, z); if (y <= h + 0.05) return [x, h, z]; if (s > 3 && g.physics.query(x, z, 0.3).some((cl) => !cl.ghost && !cl.camOnly && !cl.isPlayer && y > cl.y0 && y < cl.y1 && g.physics.insideXZ(cl, x, z, 0.05))) return [x - d[0] * 0.6, Math.max(h, y - 0.5), z - d[2] * 0.6]; } }
    const f = [Math.sin(P.yaw), Math.cos(P.yaw)]; return [P.pos[0] + f[0] * 1.2, P.pos[1], P.pos[2] + f[1] * 1.2];
  }
  drop(id, n, dest, quiet) {
    const g = this.g, at = this.where(dest); n = Math.max(1, Math.min(999, n | 0));
    if (id.startsWith('c:')) { const kind = id.slice(2); let k = 0; g.creatures.force = true; try { for (let i = 0; i < Math.min(n, 40); i++) { const c = g.creatures.spawnNear(kind, at[0], at[2], 1.5, 6 + i * 0.5) || g.creatures.spawnNear(kind, at[0], at[2], 3, 16); if (!c) continue; k++; if (DEFS[kind].ai === 'npc' && g.npcs && g.npcs._setup) { try { g.npcs._setup(c, kind); } catch (e) { /* ok */ } c.home = [c.pos[0], c.pos[2]]; c.homeR = 12; } c.adminSpawn = true; } } finally { g.creatures.force = false; }
      if (!quiet) this.say(k ? `🧍 ${k}x ${this._name(id)} criado(s)` : `Não deu para colocar ${this._name(id)} aí (sem espaço)`); return k; }
    if (id === 'x:jerryfull') { for (let i = 0; i < Math.min(n, 20); i++) { g.dropItem('jerrycan', 1, at); } const d = g.drops.filter((q) => q.items.some((it) => it[0] === 'jerrycan')).sort((a, b) => Math.hypot(a.x - at[0], a.z - at[2]) - Math.hypot(b.x - at[0], b.z - at[2]))[0]; if (d) d.fuel = (d.fuel || 0) + 20 * Math.min(n, 20); if (!quiet) this.say(`⛽ ${Math.min(n, 20)}x galão cheio dropado(s)`); return n; }
    if (id.startsWith('v:')) { const P = g.player; const k = Math.min(n, 6); for (let i = 0; i < k; i++) { const a = P.yaw + (i - (k - 1) / 2) * 0.5, R = 5 + i * 0.3; const x = at[0] + Math.sin(a) * (this.dest === 'me' ? R : 3 + i * 3.2), z = at[2] + Math.cos(a) * (this.dest === 'me' ? R : 3); g.vehicles.spawnAt(id.slice(2), x, z, P.yaw + Math.PI / 2); } if (!quiet) this.say(`🚗 ${k}x ${this._name(id)} colocado(s)`); return k; }
    if (id.startsWith('b:') && !quiet) { const type = id.slice(2); this.close(true); g.ui.closePanels(true); g.build.adminPlace = true; g.build.start(type, Math.min(Math.max(1, n), 10)); g.input.requestLock && !navigator.webdriver && g.input.requestLock(); g.ui.toast(`🛠️ Modo deus: mire onde quer colocar ${PIECES[type].name} e clique (${Math.min(Math.max(1, n), 10)}× sem gastar nada) · botão direito ou Esc cancela`, 'info'); return 1; }
    if (id.startsWith('b:')) { const type = id.slice(2), P = g.player; let k = 0; for (let i = 0; i < Math.min(n, 10); i++) { const x = at[0] + (i % 4) * 2.2, z = at[2] + Math.floor(i / 4) * 2.2; const [y] = g.physics.ground(x, z, 0.3, at[1] + 1, 0.6); const np = g.build.add({ type, x, y, z, rot: P.yaw, data: type === 'flag' ? { owner: g.struct ? g.struct.myId() : 'me' } : undefined }); if (g.territory) g.territory.onPlaced(np); k++; } if (!quiet) this.say(`${PIECES[type].icon || '🧱'} ${k}x ${PIECES[type].name} colocado(s)`); return k; }
    if (!ITEMS[id]) return 0; if ((dest || this.dest) === 'me') { const P = g.player; const k = g.inv.add(id, n); if (k < n) g.dropItem(id, n - k, [P.pos[0], P.pos[1], P.pos[2]]); if (!quiet) this.say(k >= n ? `🎒 ${n}x ${ITEMS[id].name} no seu inventário` : `🎒 ${k}x ${ITEMS[id].name} no inventário · ${n - k}x nos seus pés (sem espaço)`); return n; }
    g.dropItem(id, n, at); if (!quiet) this.say(`📦 ${n}x ${ITEMS[id].name} dropado(s)`); return n;
  }
  teleport(x, z) { const g = this.g, w = g.world, P = g.player; if (g.vehicles.driving) g.vehicles.exit(); g.stream.flush([x, 0, z]); const y = Math.max(w.height(x, z), 0) + (this.on.fly ? 3 : 0.2); P.setPosition(x, y, z); P.airTime = 0; P._flySafe = 2; if (!this.on.fly && w.height(x, z) < 0) P.swimming = true; this.say(`🌀 Teleportado para ${x.toFixed(0)}, ${z.toFixed(0)}`); }
  gotoPlayer(id) { const pr = this.g.net && this.g.net.peers.get(id); if (pr && pr.st) this.teleport(pr.st.p[0] + 2, pr.st.p[2] + 2); }
  bringPlayer(id) { const g = this.g, N = g.net; if (!N || !N.host) return; const P = g.player; N.send({ to: id, t: 'admtp', p: [P.pos[0] + 2, P.pos[1], P.pos[2] + 2] }); this.say('Jogador trazido até você'); }
  killNear(r) { const g = this.g, P = g.player; let n = 0; for (const c of [...g.creatures.list]) { if (c.dead || c.net || c.avatar) continue; if (Math.hypot(c.pos[0] - P.pos[0], c.pos[2] - P.pos[2]) > r) continue; g.creatures.damage(c, 1e7, 0, c.def.heavyArmor ? 'c4' : 'bullet'); if (c.def.heavyArmor) for (let i = 0; i < 4 && !c.dead; i++) g.creatures.damage(c, 1e7, 0, 'c4'); n++; } this.say(`💀 ${n} criatura(s) eliminada(s) em ${r} m`); }
  respawnLoot() { const g = this.g, w = g.world; let n = 0; for (const c of w.crates) if (c.looted) { c.looted = false; n++; } for (const q of w.props) if (q.kind === 'car' && q.looted) q.looted = false; g._dirtyAll && g._dirtyAll(); this.say(`🎁 ${n} caixa(s) com loot de novo`); }
  run(line) {
    const g = this.g, a = line.trim().split(/\s+/), c = (a[0] || '').toLowerCase(); if (!c) return; this.say('> ' + line);
    try {
      if (c === 'give' || c === 'drop') { const id = a[1]; if (!ITEMS[id]) return this.say('Item não existe: ' + id); this.drop(id, +a[2] || 1, 'me'); }
      else if (c === 'spawn') { const k = a[1]; if (!DEFS[k] || k === 'avatar') return this.say('Criatura não existe: ' + k + ' (' + Object.keys(DEFS).filter((x) => x !== 'avatar').join(', ') + ')'); this.drop('c:' + k, +a[2] || 1, 'aim'); }
      else if (c === 'tp') { const x = +a[1], z = +a[2]; if (!Number.isFinite(x) || !Number.isFinite(z)) return this.say('Use: tp x z'); this.teleport(x, z); }
      else if (c === 'time') { g.env.time = Math.max(0, Math.min(0.999, +a[1] || 0)); this.say('Hora: ' + (g.env.time * 24).toFixed(1) + ' h'); }
      else if (c === 'weather') { g.env.setWeather(a[1] || 'limpo'); this.say('Clima: ' + (a[1] || 'limpo')); }
      else if (c === 'god') { const v = a[1] !== 'off'; for (const k of ['immortal', 'vital', 'dur', 'ammo', 'regen', 'env']) this.set(k, v); this.say('Modo deus ' + (v ? 'ligado' : 'desligado')); }
      else if (c === 'heal') this.resetStats();
      else if (c === 'kill') this.killNear(+a[1] || 80);
      else if (c === 'items') { const q = (a.slice(1).join(' ') || '').toLowerCase(); this.say(Object.entries(ITEMS).filter(([k, it]) => k.includes(q) || it.name.toLowerCase().includes(q)).slice(0, 30).map(([k, it]) => `${k} (${it.name})`).join(', ') || 'nada'); }
      else this.say('Comando desconhecido: ' + c);
    } catch (e) { this.say('Erro: ' + e.message); }
  }

  // ---------- efeitos por quadro ----------
  tick(dt) {
    const g = this.g, P = g.player, s = P.stats; if (!this.any) { this._espClear(); return; }
    if (this.isOpen && this.page === 'system') { this._sysT = (this._sysT || 0) - dt; if (this._sysT <= 0) { this._sysT = 1; this.render(); } }
    if (this.on.immortal) { for (const k of ['pain', 'bleed', 'poison', 'dirtinf', 'infection', 'fever', 'gut', 'breath']) if (s[k]) s[k] = 0; if (g.bodycare && g.bodycare.healAll) g.bodycare.healAll(); s.hp = Math.max(s.hp, 100); if (P.dead && P.revive) { P.revive(); g.ui.hideDeath && g.ui.hideDeath(); } }
    if (this.on.vital) { s.hunger = Math.max(s.hunger, 99); s.thirst = Math.max(s.thirst, 99); s.energy = 100; s.stamina = Math.max(s.stamina, 1); P.staminaLock = false; } /* estamina gasta e recarrega normalmente (só nunca zera) */
    if (this.on.regen) { s.hp = Math.min(100, s.hp + 15 * dt); s.fever = 0; if (s.poison) s.poison = 0; if (s.bleed) s.bleed = 0; }
    if (this.on.env) { s.rad = 0; s.temp = 37; if (s.wet) s.wet = 0; }
    if (this.on.dur) { const E = g.equip; if (E.dur) for (const k of Object.keys(E.dur)) { const id = E[k]; if (id && ITEMS[id] && ITEMS[id].dur) E.dur[k] = ITEMS[id].dur; } }
    if (this.on.ammo && g.guns) { const id = g.guns.gunId, gun = g.guns.gun; if (id && gun) { if (gun.direct) { if (g.inv.count(gun.ammo) < 1) g.inv.add(gun.ammo, 1); } else if ((g.guns.mags[id] || 0) < gun.mag) g.guns.mags[id] = gun.mag; } }
    P.invis = this.on.invis; P.fly = this.on.fly; FREE.on = !!this.on.easy;
    this._drawEsp();
  }
  // dano do jogador com "um tiro mata"
  dmgMul(c) { return this.on.onehit && !c.avatar ? 1e6 : 1; }
  // mapa: itens e jogadores
  drawMap(c, map) {
    if (!this.on.items && !this.on.esp && !this.tpMode) return; const g = this.g, w = g.world; c.save();
    if (this.on.items) { const dot = (x, z, col, r) => { const [a, b] = map.toScreen(x, z); if (a < -5 || b < -5 || a > map.W + 5 || b > map.H + 5) return; c.fillStyle = col; c.beginPath(); c.arc(a, b, r, 0, 6.29); c.fill(); };
      for (const k of w.crates) if (!k.looted) dot(k.x, k.z, '#ffcc33', 2.2); for (const q of w.props) if (q.kind === 'car' && !q.looted) dot(q.x, q.z, '#ff8a33', 2.4);
      for (const d of g.drops) dot(d.x, d.z, '#33ff88', 3.2); for (const p of g.build.pieces) if (p.type === 'chest') dot(p.x, p.z, '#33ccff', 3); }
    if (this.on.esp && g.net) for (const p of g.net.peers.values()) { if (!p.st) continue; const [a, b] = map.toScreen(p.st.p[0], p.st.p[2]); c.fillStyle = '#ff4466'; c.beginPath(); c.arc(a, b, 5, 0, 6.29); c.fill(); c.font = '700 11px sans-serif'; c.fillStyle = '#fff'; c.fillText(`${p.name} [${p.id}]`, a, b - 9); }
    if (this.tpMode) { c.fillStyle = 'rgba(80,160,255,0.9)'; c.font = '700 15px sans-serif'; c.textAlign = 'center'; c.fillText('MODO DEUS — clique no mapa para teleportar', map.W / 2, 28); }
    c.restore();
  }
  // esqueletos através das paredes
  _espClear() { this._andTags && this._andTags(null); if (this.esp && this._espOn) { const x = this.esp.getContext('2d'); x.clearRect(0, 0, this.esp.width, this.esp.height); this._espOn = false; } }
  _drawEsp() {
    const g = this.g; if (!this.esp) this._build(); const cv = this.esp; if (!this.on.esp && !this.on.espn && !this.on.espa) { this._espClear(); return; }
    if (!this.on.esp) this._andTags(null); const W = window.innerWidth, H = window.innerHeight; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const x = cv.getContext('2d'); x.clearRect(0, 0, W, H); this._espOn = true;
    const VP = g.renderer.viewProj; if (!VP) return; const P = g.player.pos;
    const proj = (p) => { const cx = VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12], cy = VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13], cw = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15]; if (cw <= 0.1) return null; return [((cx / cw) * 0.5 + 0.5) * W, (1 - ((cy / cw) * 0.5 + 0.5)) * H]; };
    const list = []; if (this.on.esp && g.net) for (const p of g.net.peers.values()) if (p.av) list.push([p.av, `${p.name} · ID ${p.id}`, '#ff4466']);
    const SV = g.survivors; const far = []; if (this.on.esp && SV) for (const a of SV.agents) { if (a.dead) continue; if (a.c && !a.c.dead && !a.c.inVeh) list.push([a.c, `🚶 ${SV.tagOf(a)}${a.name} · ${a.code}`, '#7dff7a']); else far.push(a); }
    for (const c of g.creatures.list) { if (c.surv && this.on.esp) continue; const isN = c.npc || c.def.robot || c.def.human || c.def.ai === 'npc'; if (isN ? !this.on.espn : !this.on.espa) continue; if (c.avatar || Math.hypot(c.pos[0] - P[0], c.pos[2] - P[2]) > 200) continue; list.push([c, `${c.def.name}${c.dead ? ' (morto)' : ''} · #${c.uid ?? c.nid ?? ''}`, c.def.robot ? '#ffaa33' : c.npc ? '#ffee55' : '#66ddff']); }
    for (const [c, label, col] of list) {
      const sk = c.skel || (c.rig && c.rig.skel); const A = c.anim; if (!A || !A.world) continue; const bones = sk && sk.bones; const pts = [];
      for (let i = 0; i < A.world.length; i++) { const m = A.world[i]; const lx = m[12], ly = m[13], lz = m[14]; const M = c.model; pts.push(proj([M[0] * lx + M[4] * ly + M[8] * lz + M[12], M[1] * lx + M[5] * ly + M[9] * lz + M[13], M[2] * lx + M[6] * ly + M[10] * lz + M[14]])); }
      x.strokeStyle = col; x.lineWidth = 2; x.globalAlpha = 0.95;
      if (bones) for (let i = 0; i < bones.length; i++) { const pa = bones[i].parent; if (pa < 0 || !pts[i] || !pts[pa]) continue; x.beginPath(); x.moveTo(...pts[pa]); x.lineTo(...pts[i]); x.stroke(); }
      for (const p of pts) if (p) { x.fillStyle = col; x.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3); }
      const top = proj([c.pos[0], c.pos[1] + 2.2 * (c.def.scale || 1), c.pos[2]]); if (top) { const d = Math.hypot(c.pos[0] - P[0], c.pos[2] - P[2]); x.font = '700 12px sans-serif'; x.textAlign = 'center'; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,0.85)'; const t = `${label} · ${d.toFixed(0)} m`; x.strokeText(t, top[0], top[1]); x.fillStyle = col; x.fillText(t, top[0], top[1]); }
    }
    // Andarilhos longe (sem corpo carregado): losango + nome e código na posição deles
    for (const a of far) { const p = SV.where(a); const t = proj([p[0], p[1] + 2.2, p[2]]); if (!t) continue; const d = Math.hypot(p[0] - P[0], p[2] - P[2]); x.fillStyle = '#7dff7a'; x.beginPath(); x.moveTo(t[0], t[1] + 4); x.lineTo(t[0] + 6, t[1] + 12); x.lineTo(t[0], t[1] + 20); x.lineTo(t[0] - 6, t[1] + 12); x.fill(); x.font = '700 12px sans-serif'; x.textAlign = 'center'; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,0.85)'; const s = `🚶 ${SV.tagOf(a)}${a.name} · ${a.code} · ${d.toFixed(0)} m`; x.strokeText(s, t[0], t[1]); x.fillText(s, t[0], t[1]); }
    x.globalAlpha = 1; this._andTags(this.on.esp && SV ? proj : null);
  }
  // etiquetas clicáveis dos Andarilhos (modo deus): clique (com o cursor solto — TAB, mapa ou ALT) e vai até ele
  _andTags(proj) { const g = this.g, SV = g.survivors; let box = document.getElementById('espAnd'); if (!proj || !SV) { if (box) box.style.display = 'none'; return; }
    if (!box) { box = document.createElement('div'); box.id = 'espAnd'; box.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:40'; document.body.appendChild(box); } box.style.display = '';
    for (const a of SV.agents) { let b = document.getElementById('espAnd' + a.id); if (!b) { b = document.createElement('button'); b.id = 'espAnd' + a.id; b.className = 'espAndBtn'; b.style.cssText = 'position:absolute;transform:translate(-50%,-150%);pointer-events:auto;background:rgba(20,60,20,.75);color:#bfffbf;border:1px solid #7dff7a;border-radius:6px;font:700 11px sans-serif;padding:2px 6px;cursor:pointer'; b.onclick = (e) => { e.stopPropagation(); this.gotoAndarilho(a.id); }; box.appendChild(b); }
      const p = SV.where(a); const t = !a.dead && proj([p[0], p[1] + 2.2, p[2]]); if (!t) { b.style.display = 'none'; continue; } b.style.display = ''; b.style.left = t[0] + 'px'; b.style.top = (t[1] - 14) + 'px'; b.textContent = `➜ ir até ${a.code}`; } }
  /* traz o Andarilho até você (vivo; se estiver longe e "dormindo" na simulação, ele aparece aqui) */
  bringAndarilho(id) { const g = this.g, SV = g.survivors; const a = SV && SV.agents.find((q) => q.id === id); if (!a) return; if (a.dead) return this.say(`🚶 ${a.name} está morto — volta mais tarde`);
    const P = g.player, f = g.camera ? g.camera.yaw : 0, x = P.pos[0] - Math.sin(f) * 3, z = P.pos[2] - Math.cos(f) * 3, y = g.world.height(x, z);
    a.pos = [x, z]; for (const k of ['path', 'route', 'tgt', 'goal', '_via']) if (k in a) a[k] = null; if (a.c && !a.c.dead) { a.c.pos[0] = x; a.c.pos[1] = Math.max(y, P.pos[1]); a.c.pos[2] = z; if (a.c.vel) a.c.vel.fill && a.c.vel.fill(0); a.c.path = null; }
    this.say(`🚶 ${SV.tagOf(a)}${a.name} (${a.code}) trazido até você`); }
  gotoAndarilho(id) { const SV = this.g.survivors; const a = SV && SV.agents.find((q) => q.id === id); if (!a) return; const p = SV.where(a); this.teleport(p[0] + 2.5, p[2] + 2.5); this.say(`🚶 Teleportado até o Andarilho ${SV.tagOf(a)}${a.name} (${a.code})`); }
}
