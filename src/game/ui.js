import { VEINS, RIG_SLOT, RIG_RATE } from './mining.js';
import { DB, LOBBY_TTL, normCode, showCode } from './rtc.js';
import { BATT, RADV, CARRY_KG } from './items.js';
// Interface: HUD, inventário, fabricação, equipamento, construção, baú, menus e configurações.
import * as VEHMOD from './vehicles.js';
import { ITEMS, RECIPES, PIECES, costText, Inventory, itemSize, CLOTH_SLOTS, LARGE, SKILLS, SKILL_OF, BENCH_TIER, SLOT_NAMES as SLOT_LABEL } from './items.js';
const HAND_COST = { campfire: { stone: 5, stick: 4 } }; /* fogueira: monta em qualquer lugar, direto com pedras e galhos */
const HAND_PIECES_UI = ['campfire', 'bench_pilao', 'bench', 'bench_carp', 'bench_textil', 'bench_med', 'bench_guns', 'bench_tech', 'bench_mech', 'bench_metal', 'furnace', 'flag']; // estações que se constroem sem bancada
import { PRINTS, WIRE_MAX, WIRE_PER, BATT_CAP, USE_W, CHARGE_T } from './power.js';
import { TANK_CAP, PUMP_W } from './pipes.js';
import * as FIRE from './campfire.js';
import { GUNS, gunMesh, scopeMesh, silencerMesh, SCOPE_MOUNT, silMount, attSlots, fits } from './weapons.js';
import { mergeMeshes, meshIcon } from './iconrender.js';
import { mat4 } from '../engine/math.js';
import { LOCKS, CABINET_OK } from './territory.js';

const $ = (id) => document.getElementById(id);
export class UI {
  constructor(game) {
    this.game = game; this.sel = null; this.open = null; this.hudT = 0;
    this.touchZone = $('touchZone'); this.joy = $('joy'); this.joyKnob = $('joyKnob'); this.touchButtons = [...document.querySelectorAll('.tbtn')];
    this.bars = {}; for (const b of document.querySelectorAll('.bar')) this.bars[b.dataset.k] = { el: b, fill: b.querySelector('.fill'), val: b.querySelector('b') };
    // bússola
    const strip = $('compassStrip'); const labels = { 0: 'N', 45: 'NE', 90: 'L', 135: 'SE', 180: 'S', 225: 'SO', 270: 'O', 315: 'NO' };
    this.pxPerDeg = 3; let html = '';
    for (let d = -360; d <= 720; d += 15) { const n = ((d % 360) + 360) % 360; const l = labels[n]; html += `<span class="${l && l.length === 1 ? 'c' : ''}" style="left:${(d + 360) * this.pxPerDeg}px">${l || '·'}</span>`; }
    strip.innerHTML = html + '<span class="m" id="homeMark" style="display:none">⌂</span>'; this.strip = strip;
    // barra rápida
    const hb = $('hotbar'); this.hslots = [];
    for (let i = 0; i < 8; i++) { const d = document.createElement('div'); d.className = 'hslot' + (i === 2 || i === 3 ? ' gapL' : '') + (i < 2 ? ' big' : i === 2 ? ' side' : ''); d.innerHTML = `<span class="k">${i + 1}</span><span class="ic"></span><span class="q"></span>`; d.onclick = () => { game.audio.init(); game.hotbar(i); }; hb.appendChild(d); this.hslots.push(d); }
    // painéis
    for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => this.closePanels();
    for (const t of document.querySelectorAll('.tabs button')) t.onclick = () => this.tab(t.dataset.tab);
    $('btnNew').onclick = () => { this.click(); this.showCreateWorld(); }; /* CRIAR NOVO MUNDO */
    if ($('btnOnline')) $('btnOnline').onclick = () => { this.click(); this.showServers('lan'); }; /* jogar com amigos: aba LAN */
    if ($('btnJoinIp')) $('btnJoinIp').onclick = () => { this.click(); this.showMulti(); }; /* ENTRAR COM IP */
    this._bindServers();
    this._bindCreator();
    $('btnContinue').onclick = () => { this.click(); this.showWorlds(); }; /* CONTINUAR: lista todos os mundos salvos */
    $('btnSettings').onclick = $('btnSettings2').onclick = () => { this.click(); this.showSettings(); };
    $('btnControls').onclick = $('btnControls2').onclick = () => { this.click(); this.menuStack('controlsPanel'); };
    $('btnQuit').onclick = () => { this.click(); game.quit(); };
    $('btnBackFromQuit').onclick = () => this.showMain();
    $('btnResume').onclick = () => { this.click(); game.resume(); };
    $('btnSuicide').onclick = () => { this.click(); this.ask('☠ Tem certeza? Seu personagem vai morrer aqui (o que você carrega fica no corpo) e você escolhe renascer na cama da base ou num lugar aleatório.', () => { game.resume(); game.player.stats.hp = 0; game.damage(99999, 'suicídio', true); }); }; /* menu Esc: suicídio com confirmação */
    $('btnOpenWorld').onclick = () => { this.click(); this.showWorld(); };
    for (const b of document.querySelectorAll('.wlock button')) b.onclick = () => { this.click(); this._wLocked = b.dataset.lock === '1'; this._wPaint(); };
    $('mpFind').onclick = () => { this.click(); this.mpFind(); };
    $('mpJoin').onclick = () => { this.click(); this.mpJoin(); };
    $('mpHost').onclick = () => { this.click(); this.mpHost(); };
    $('btnSave').onclick = () => { this.click(); game.saveGame(true); this.updatePauseInfo(); };
    $('btnUnstuck').onclick = () => { this.click(); game.unstuck(); game.resume(); };
    $('btnToMenu').onclick = () => { this.click(); game.saveGame(false); game.toMenu(); };
    $('btnRespawn').onclick = () => { this.click(); game.respawn(); };
    $('btnLoadLast').onclick = () => { this.click(); game.continueGame(); };
    $('btnDeathMenu').onclick = () => { this.click(); game.toMenu(); };
    for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => { this.click(); this.back(); };
    this._bindSettings();
  }
  _bindCreator() {
    const g = this.game; const P = { hair: [0x120f0e, 0x271b18, 0x3b2417, 0x5a3a22, 0x6b4426, 0x8a5a2e, 0xa8783a, 0xc9a25a, 0xe6cf8a, 0xf2e6c2, 0x8a2a1c, 0xc0442a, 0xe07a2a, 0x9aa0a8, 0xe8e8ec, 0x2a63c8, 0x2aa8c8, 0x2a9a4a, 0x7a3ac8, 0xd94a8a, 0xff8ac0, 0xc81e3a], skin: g.constructor.SKIN_TONES || [0xf3d2b8, 0xe2ae88, 0xc98e62, 0xa86e45, 0x8a5634, 0x5e3a22] }; /* sem roupa na criação: pele, cabelo e cor do cabelo */
    const hexs = (n) => '#' + n.toString(16).padStart(6, '0');
    for (const [k, list] of Object.entries(P)) { const box = $('cc' + k[0].toUpperCase() + k.slice(1)); for (const c of list) { const b = document.createElement('button'); b.style.background = hexs(c); b.dataset.v = c; b.title = hexs(c); b.onclick = () => { g.look[k] = c; g.applyLook(); this.syncCreator(); }; box.appendChild(b); } }
    for (const [k, label] of Object.entries(g.constructor.HAIR_STYLES || {})) { const b = document.createElement('button'); b.textContent = label; b.dataset.v = k; b.onclick = () => { g.look.hairStyle = k; g.applyLook(); this.syncCreator(); }; $('ccHairStyle').appendChild(b); }
    for (const b of $('ccSex').children) b.onclick = () => { const v = b.dataset.v; if (g.look.sex !== v) { g.look.sex = v; g.look.voice = v === 'f' ? 235 : null; if (v === 'f') { g.look.hairStyle = 'rabo'; Object.assign(g.look, g.constructor.FEM_LOOK || {}); } if (v === 'm') { for (const k of ['hair', 'shirt', 'jacket', 'pants']) if ((g.constructor.FEM_LOOK || {})[k] === g.look[k]) g.look[k] = g.constructor.LOOK_DEFAULT ? g.constructor.LOOK_DEFAULT[k] : g.look[k]; } if (v === 'm' && g.look.hairStyle === 'rabo') g.look.hairStyle = 'espetado'; } g.applyLook(); this.syncCreator(); };
    $('ccName').addEventListener('input', () => { g.look.name = $('ccName').value.trim() || 'Sobrevivente'; });
    $('btnCreateStart').onclick = () => { this.click(); g.look.name = $('ccName').value.trim() || 'Sobrevivente'; $('createPanel').classList.add('hidden'); g.newGame(); };
    $('btnCreateBack').onclick = () => { this.click(); $('createPanel').classList.add('hidden'); g.toMenu(); };
  }
  syncCreator() { const L = this.game.look; for (const k of ['hair', 'skin']) for (const b of $('cc' + k[0].toUpperCase() + k.slice(1)).children) b.classList.toggle('on', +b.dataset.v === L[k]);
    for (const b of $('ccHairStyle').children) b.classList.toggle('on', b.dataset.v === L.hairStyle); for (const b of $('ccSex').children) b.classList.toggle('on', b.dataset.v === (L.sex || 'm')); $('ccName').value = L.name; }
  showCreator() { this.hideMenus(); $('hud').classList.add('hidden'); $('createPanel').classList.remove('hidden'); this.syncCreator(); }
  click() { this.game.audio.init(); this.game.audio.play('ui'); }
  // ---------- Menus ----------
  // CONTINUAR: todos os mundos e salvamentos deste navegador (dia, quando foi salvo, se está na nuvem)
  showWorlds() { const g = this.game; this.hideMenus(); let el = $('worldsPanel'); if (!el) { el = document.createElement('div'); el.id = 'worldsPanel'; el.className = 'menu dim'; document.body.appendChild(el); }
    el.classList.remove('hidden'); const L = g.worlds(); const fmt = (t) => { try { return new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
    el.innerHTML = `<div class="box mp"><h2>Continuar</h2><p class="muted small">Seus mundos salvos. O tempo continua passando enquanto você está fora: o armário gasta material, a comida estraga e o canteiro apodrece.</p><div class="wlist" style="display:flex;flex-direction:column;gap:6px;max-height:52vh;overflow:auto"></div><div class="cbtns"><button class="wback">Voltar</button></div></div>`;
    const box = el.querySelector('.wlist'); if (!L.length) box.innerHTML = '<div class="muted">Nenhum mundo salvo ainda — crie um em CRIAR NOVO MUNDO.</div>';
    for (const w of L) { const r = document.createElement('div'); r.className = 'srow big'; r.style.cssText = 'display:flex;align-items:center;gap:8px'; r.innerHTML = `<span style="flex:1"><b>${w.remote ? '🌐 ' : ''}${(w.name || 'Mundo').replace(/</g, '&lt;')}</b>${w.cloud ? ' ☁️' : ''}<small style="display:block" class="muted">${w.remote ? 'Mundo de amigo · código ' + showCode(w.code) + ' · abre mesmo com o dono offline' : 'Dia ' + (w.day || 1) + ' · salvo em ' + fmt(w.at)}${w.guest ? ' · mundo de amigo' : ''}</small></span>`;
      const play = document.createElement('button'); play.className = 'pri'; play.textContent = w.remote ? 'Entrar' : 'Jogar'; play.onclick = () => { this.click(); if (w.remote) { this.openShared(w.code, w.name); return; } el.classList.add('hidden'); g.continueWorld(w.id); };
      const cl = document.createElement('button'); cl.textContent = w.cloud ? '☁️ Nuvem: ligada' : '☁️ Nuvem: desligada'; cl.title = 'Com a nuvem ligada, os amigos entram pelo seu IP mesmo com você offline (precisa do Firebase configurado)'; cl.onclick = () => { const LL = g.worlds(); const q = LL.find((x) => x.id === w.id); if (q) { q.cloud = !q.cloud; g._setWorlds(LL); } this.showWorlds(); };
      const del = document.createElement('button'); del.textContent = '🗑'; del.title = 'Apagar este mundo'; del.onclick = () => this.ask(`Apagar o mundo "${w.name}" para sempre?`, () => { g.deleteWorld(w.id); this.showWorlds(); });
      r.append(play, cl, del); box.appendChild(r); }
    el.querySelector('.wback').onclick = () => { this.click(); el.classList.add('hidden'); this.showMain && this.showMain(); }; }
  hideMenus() { { const wp = $('worldsPanel'); if (wp) wp.classList.add('hidden'); } for (const id of ['mainMenu', 'pauseMenu', 'settingsPanel', 'controlsPanel', 'multiPanel', 'worldPanel', 'serverPanel', 'createWorldPanel', 'deathScreen', 'quitScreen', 'loading']) $(id).classList.add('hidden'); }
  showMain() {
    this.hideMenus(); this.closePanels(true); $('hud').classList.add('hidden'); $('mainMenu').classList.remove('hidden'); this.prev = 'mainMenu';
    const info = this.game.saveInfo(); $('btnContinue').disabled = !(this.game.worlds && this.game.worlds().length) && !info;
    $('saveInfo').textContent = info ? `Salvamento: Dia ${info.day} · ${new Date(info.at).toLocaleString('pt-BR')}` : (this.game.storageOk ? 'Nenhum jogo salvo ainda.' : 'Armazenamento local indisponível: o progresso não poderá ser salvo neste navegador.');
  }
  showPause() { this.hideMenus(); this.closePanels(true); $('pauseMenu').classList.remove('hidden'); this.prev = 'pauseMenu'; this.updatePauseInfo(); this._codeBox(); }
  // código do mundo no menu (para passar aos amigos): clicar copia
  _codeBox() { const g = this.game, N = g.net; let el = $('worldCode'); if (!el) { el = document.createElement('div'); el.id = 'worldCode'; el.style.cssText = 'margin:6px 0 10px;padding:8px 12px;border-radius:8px;background:rgba(0,0,0,.35);border:1px solid #556;font:600 15px system-ui;color:#e8e8e8;cursor:pointer;text-align:center'; const pm = $('pauseMenu'); pm.insertBefore(el, pm.querySelector('.mbtns')); }
    if (N && N.rtc) { const c = showCode(N.rtc.code); el.innerHTML = `🌐 Código do mundo: <b style="font-size:19px;letter-spacing:1px">${c}</b> <small class="muted">(clique para copiar — os amigos colam em ENTRAR COM IP ou veem o mundo na aba LAN)</small>`; el.onclick = () => { try { navigator.clipboard.writeText(c); this.toast('📋 Código copiado: ' + c, 'ok'); } catch (e) { this.toast(c, 'info'); } }; el.style.display = ''; }
    else if (N && N.client) { el.innerHTML = `🌐 Jogando no mundo de um amigo (${String(N.worldName || '').replace(/</g, '&lt;')})`; el.onclick = null; el.style.display = ''; } else el.style.display = 'none'; /* código de jogador: o dono do Territoritek coloca ele para chamar você para a equipe */ let pc = $('playerCode'); if (!pc) { pc = document.createElement('div'); pc.id = 'playerCode'; pc.style.cssText = el.style.cssText.replace('display: none;', ''); pc.style.display = ''; pc.style.fontSize = '13px'; el.after(pc); } const myc = g.playerCode(); pc.innerHTML = `👤 Seu código de jogador: <b style="letter-spacing:1px">${myc}</b> <small class="muted">(clique para copiar — passe para o dono do Territoritek te chamar para a equipe)</small>`; pc.onclick = () => { try { navigator.clipboard.writeText(myc); this.toast('📋 Código copiado: ' + myc, 'ok'); } catch (e) { this.toast(myc, 'info'); } }; }
  updatePauseInfo() { const i = this.game.saveInfo(); $('pauseInfo').textContent = i ? `Último salvamento: ${new Date(i.at).toLocaleTimeString('pt-BR')} (salvamento automático a cada 60 s)` : ''; }
  // ---------- Novo jogo: OFICIAL (5 mundos abertos na nuvem, sem senha, até 40, sem ADM) e LAN (criar mundo / IP de amigo) ----------
  _bindServers() { for (const b of document.querySelectorAll('[data-stab]')) b.onclick = () => { this.click(); this.showServers(b.dataset.stab); };
    const sel = { cwDiff: 'diff', cwRobots: 'robots', cwNpcs: 'npcs', cwLoot: 'loot', cwDay: 'day', cwHunger: 'hunger' };
    $('cwOpen').onclick = () => { this._cwLocked = false; this._cwPaint(); }; $('cwLock').onclick = () => { this._cwLocked = true; this._cwPaint(); };
    $('cwBack').onclick = () => { this.click(); this.showServers('lan'); };
    $('cwNext').onclick = () => { this.click(); const c = this.worldCfg(), g = this.game; c.name = $('cwName').value.trim() || c.name; c.pass = $('cwPass').value; c.cloud = !!($('cwCloud') && $('cwCloud').checked); c.locked = !!this._cwLocked; c.wcfg = {}; for (const [id, k] of Object.entries(sel)) c.wcfg[k] = +$(id).value; g._saveJSON && g._saveJSON('ilhaperdida_settings_v1', g.settings); this.hideMenus(); g.openCreator(); }; }
  _cwPaint() { $('cwOpen').classList.toggle('on', !this._cwLocked); $('cwLock').classList.toggle('on', !!this._cwLocked); }
  showCreateWorld() { const c = this.worldCfg(), w = c.wcfg || {}; this.hideMenus(); $('createWorldPanel').classList.remove('hidden'); $('cwName').value = c.name; $('cwPass').value = c.pass || ''; if ($('cwCloud')) $('cwCloud').checked = !!c.cloud; this._cwLocked = !!c.locked; this._cwPaint();
    for (const [id, k] of Object.entries({ cwDiff: 'diff', cwRobots: 'robots', cwNpcs: 'npcs', cwLoot: 'loot', cwDay: 'day', cwHunger: 'hunger' })) if (w[k] !== undefined) $(id).value = String(w[k]); }
  async officialCfg() { if (this._ofc) return this._ofc; try { const r = await fetch('assets/oficiais.json', { cache: 'no-store' }); this._ofc = await r.json(); } catch (e) { this._ofc = { servidor: '', mundos: 7 }; } return this._ofc; }
  // entra (ou abre, se ninguém estiver nele) num mundo de amigo pelo código: o mundo fica salvo na nuvem
  async openShared(code, name) { const g = this.game; if (this._shBusy) return; this._shBusy = true; this.toast(`🌐 Abrindo "${name || showCode(code)}"…`, 'info'); try { if (g.state === 'playing' || g.state === 'paused') g.saveGameIfAny && g.saveGameIfAny(); { const own = g.worlds().find((w) => w.code && normCode(w.code) === normCode(code) && !w.remote); if (own) { this.hideMenus(); g.continueWorld(own.id); return; } } /* código do seu próprio mundo: abre o seu (o mesmo, não outro) */ const how = await g.enterShared(code, name); this.hideMenus(); if (how === 'host') this.showHUD(); } catch (e) { this.toast('🌐 ' + e.message, 'warn'); } finally { this._shBusy = false; } }
  async showServers(tab, refresh) { const g = this.game; tab = 'lan'; /* só LAN (os mundos oficiais foram removidos) */ this.hideMenus(); $('serverPanel').classList.remove('hidden'); this.prev = 'mainMenu'; this.srvTab = tab; for (const b of document.querySelectorAll('[data-stab]')) b.classList.toggle('on', b.dataset.stab === tab);
    const list = $('srvList'), head = $('srvHead'); if (!refresh) list.innerHTML = ''; $('srvNote').textContent = '';
    if (tab === 'lan') { head.style.gridTemplateColumns = '1fr'; head.innerHTML = '<span>Jogar com amigos (mesma rede ou VPN, ex.: Radmin VPN)</span>';
      const row = (ic, t, sub, btn, fn) => { const d = document.createElement('div'); d.className = 'srow big'; d.innerHTML = `<span class="ic">${ic}</span><span>${t}<small>${sub}</small></span>`; const b = document.createElement('button'); b.className = 'pri'; b.textContent = btn; b.onclick = (e) => { e.stopPropagation(); this.click(); fn(); }; d.onclick = () => { this.click(); fn(); }; d.appendChild(b); list.appendChild(d); };
      row('🛠', 'Criar mundo', 'Nome, senha, dificuldade, robôs, NPCs, loot, duração do dia… depois você monta o personagem. Você tem o painel de ADM no seu mundo.', 'Criar', () => this.showCreateWorld());
      row('🔎', 'Colocar código ou IP de amigo', 'Cole o código do mundo do seu amigo (ex.: ILHA-7K3QX2) ou o IP dele e clique em Buscar.', 'Buscar', () => this.showMulti());
      $('srvNote').textContent = 'Seu mundo já fica aberto para os amigos quando você entra nele (sem instalar nada): ele aparece aqui na lista deles. Se não aparecer, passe o código do mundo (Menu do jogo → Código do mundo).';
      if (!refresh) { const mine = g.worlds().filter((w) => w.remote); if (mine.length) { const h = document.createElement('div'); h.className = 'muted small'; h.style.margin = '8px 4px 2px'; h.textContent = 'Mundos de amigos em que você já entrou (abrem mesmo com o dono offline):'; list.appendChild(h); for (const w of mine) row('🌐', (w.name || 'Mundo').replace(/</g, '&lt;'), 'Código ' + showCode(w.code) + ' — se alguém estiver nele você entra junto; se não, você abre a sala', 'Entrar', () => this.openShared(w.code, w.name)); } }
      this._lobbyList(list, refresh); return; }
    head.style.gridTemplateColumns = ''; head.innerHTML = '<span>Mundo oficial</span><span>Jogadores</span><span>Ping</span><span>Situação</span><span></span>';
    { /* mundos oficiais sem servidor: sempre online (o primeiro que entra abre o mundo; a nuvem guarda o mundo) */
      const cfg0 = await this.officialCfg(); const n = Math.max(1, Math.min(9, cfg0.mundos || 7)); let L = null, ping = null;
      try { await g.cloud.config(); const db = new DB(g); const t0 = performance.now(); L = (await db.get('_lobby')) || {}; /* banco vazio (ninguém abriu mundo ainda) também é online */ ping = Math.round(performance.now() - t0); } catch (e) { L = null; }
      if (this.srvTab !== 'oficial' || $('serverPanel').classList.contains('hidden')) return; const now = Date.now(); list.innerHTML = '';
      for (let i = 1; i <= n; i++) { const w = L && L[g.officialCode(i)]; const live = !!(w && now - (w.seen || 0) < 45000 && (w.players || 0) > 0); const pl = live ? w.players : 0, mx = 40, full = pl >= mx;
        const pc = ping == null ? '' : ping < 120 ? 'on' : ping < 250 ? '' : 'off'; const d = document.createElement('div'); d.className = 'srow';
        d.innerHTML = `<span>🌐 Oficial #${i} <span class="muted small">— sem senha · sem ADM${live && w.day ? ' · dia ' + w.day : ''}</span></span><span>👥 ${pl}/${mx}</span><span class="${pc}">📶 ${ping == null ? '—' : ping + ' ms'}</span><span class="${L ? (full ? 'off' : 'on') : 'off'}">${L ? (full ? 'Cheio' : 'Online') : 'Sem internet'}</span>`;
        const b = document.createElement('button'); b.className = 'pri'; b.textContent = 'Entrar'; b.disabled = !L || full;
        b.onclick = async () => { this.click(); if (this._ofcBusy) return; this._ofcBusy = true; b.disabled = true; $('srvNote').textContent = `Entrando no Oficial #${i}…`; try { if (g.state === 'playing' || g.state === 'paused') g.saveGameIfAny(); const how = await g.enterOfficial(i); if (how === 'join') this.hideMenus(); } catch (e) { $('srvNote').textContent = e.message; b.disabled = false; } this._ofcBusy = false; };
        d.appendChild(b); list.appendChild(d); }
      $('srvNote').textContent = L ? `Mundos oficiais: sempre online, qualquer um entra, sem senha, até 40 jogadores. Ninguém tem ADM. O mundo fica salvo na nuvem.` : 'Sem conexão com a internet agora — os mundos oficiais precisam de internet.';
      clearTimeout(this._srvRef); this._srvRef = setTimeout(() => { if (this.srvTab === 'oficial' && !$('serverPanel').classList.contains('hidden')) this.showServers('oficial', true); }, 5000); return; }
    const cfg = await this.officialCfg(); if (this.srvTab !== 'oficial') return; const srv = ((cfg.servidor || '').trim() || (this.mpServed() ? location.host : '')).replace(/^https?:\/\//, '').replace(/\/.*$/, ''); /* sem servidor configurado: se o jogo veio de um servidor, usa ele */ const n = Math.max(1, Math.min(9, cfg.mundos || 5));
    let rooms = null, err = '';
    if (!srv) err = 'Servidor oficial ainda não configurado (assets/oficiais.json).';
    else if (location.protocol === 'https:' || location.host !== srv && !this.mpServed()) err = 'open';
    else { try { const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 6000); const r = await fetch(`http://${srv}/mp/rooms`, { cache: 'no-store', signal: ctl.signal }); clearTimeout(tm); const j = await r.json(); rooms = new Map((j.rooms || []).map((q) => [q.room, q])); } catch (e) { err = 'O servidor oficial não respondeu agora.'; } }
    if (this.srvTab !== 'oficial') return;
    if (rooms && !this._pinging) { this._pinging = true; (async () => { const pg = {}; await Promise.all([...Array(n).keys()].map(async (k) => { const i = k + 1; try { const t0 = performance.now(); await fetch(`http://${srv}/mp/info?room=oficial${i}`, { cache: 'no-store' }); pg[i] = Math.round(performance.now() - t0); } catch (e) { pg[i] = null; } })); this._ping = pg; this._pinging = false; if (this.srvTab === 'oficial' && !$('serverPanel').classList.contains('hidden')) { clearTimeout(this._srvRef); this._srvRef = setTimeout(() => { if (this.srvTab === 'oficial' && !$('serverPanel').classList.contains('hidden')) this.showServers('oficial', true); }, 4000); this.showServers('oficial', true); } })(); }
    list.innerHTML = ''; for (let i = 1; i <= n; i++) { const R = rooms && rooms.get('oficial' + i); const d = document.createElement('div'); d.className = 'srow'; const on = !!(R && R.open), full = on && R.players >= R.max;
      const ping = this._ping && this._ping[i]; const pc = ping == null ? '' : ping < 80 ? 'on' : ping < 160 ? '' : 'off';
      d.innerHTML = `<span>🌐 Oficial #${i} <span class="muted small">— sem senha · sem ADM</span></span><span>👥 ${on ? `${R.players}/${R.max}` : '—/40'}</span><span class="${pc}">📶 ${ping == null ? '—' : ping + ' ms'}</span><span class="${on ? 'on' : 'off'}">${on ? (full ? 'Cheio' : 'Online') : err === 'open' ? 'Abrir lista' : 'Offline'}</span>`;
      const b = document.createElement('button'); b.className = 'pri'; b.textContent = 'Entrar'; b.disabled = !(on && !full) && err !== 'open';
      b.onclick = async () => { this.click(); if (err === 'open') { location.href = `http://${srv}/?menu=oficial`; return; } $('srvNote').textContent = `Entrando no Oficial #${i}…`; try { if (g.state === 'playing' || g.state === 'paused') g.saveGameIfAny(); await g.net.join(srv, '', 'oficial' + i); this.hideMenus(); } catch (e) { $('srvNote').textContent = e.message; } };
      d.appendChild(b); list.appendChild(d); }
    $('srvNote').innerHTML = err === 'open' ? `Os mundos oficiais abrem pelo endereço do servidor (<b>http://${srv}</b>) — clique em Entrar.` : err || 'Mundos oficiais: qualquer um entra, sem senha, até 40 jogadores. Ninguém tem ADM.'; }
  // mundos abertos agora (qualquer jogador que está com o mundo aberto: na mesma Radmin VPN ou não)
  async _lobbyList(list, refresh) { const g = this.game; let L = null; try { await g.cloud.config(); const db = new DB(g); L = await db.get('_lobby'); } catch (e) { L = null; } if (this.srvTab !== 'lan') return;
    for (const el of list.querySelectorAll('.lobrow')) el.remove(); const mine = g.net && g.net.rtc ? g.net.rtc.code : null; const now = Date.now();
    const W = Object.values(L || {}).filter((w) => w && w.code && !w.official && now - (w.seen || 0) < LOBBY_TTL && w.code !== mine).sort((a, b) => (b.players || 0) - (a.players || 0));
    const hd = document.createElement('div'); hd.className = 'srow lobrow'; hd.style.cssText = 'grid-template-columns:1fr;height:34px;color:#bbb;font-size:14px'; hd.textContent = W.length ? `🌐 Mundos abertos agora (${W.length}) — clique para entrar` : '🌐 Nenhum mundo de amigo aberto agora (atualiza sozinho)'; list.appendChild(hd);
    for (const w of W) { const d = document.createElement('div'); d.className = 'srow big lobrow'; const esc = (t) => String(t || '').replace(/</g, '&lt;'); d.innerHTML = `<span class="ic">${w.pass ? '🔒' : '🌍'}</span><span>${esc(w.name)} <small>de ${esc(w.owner)} · dia ${w.day || 1} · 👥 ${w.players || 1}/${w.max || 16} · ${showCode(w.code)}</small></span>`;
      const b = document.createElement('button'); b.className = 'pri'; b.textContent = 'Entrar'; const go = () => { this.click(); if (w.pass) this.askText(`Senha do mundo "${esc(w.name)}"`, '', (v) => this.joinCode(w.code, v)); else this.joinCode(w.code, ''); }; b.onclick = (e) => { e.stopPropagation(); go(); }; d.onclick = go; d.appendChild(b); list.appendChild(d); }
    clearTimeout(this._lobT); this._lobT = setTimeout(() => { if (this.srvTab === 'lan' && !$('serverPanel').classList.contains('hidden')) this._lobbyList(list, true); }, 5000); }
  async joinCode(code, pass) { const g = this.game; $('srvNote') && ($('srvNote').textContent = `Entrando no mundo ${showCode(code)}…`); try { if (g.state === 'playing' || g.state === 'paused') { g.saveGameIfAny && g.saveGameIfAny(); if (g.net.active) g.net.leave(); } await g.net.joinCode(code, pass); this.hideMenus(); $('serverPanel') && $('serverPanel').classList.add('hidden'); }
    catch (e) { this.toast(e.message, 'warn'); if ($('srvNote')) $('srvNote').textContent = e.message; if ($('mpStatus')) $('mpStatus').textContent = e.message; if (e.needPass) $('mpPassRow') && $('mpPassRow').classList.remove('hidden'); } }
  // ---------- multiplayer ----------
  mpServed() { return location.protocol === 'http:' && !!location.port; }
  async showMulti() { const g = this.game, N = g.net; this.menuStack('multiPanel'); $('mpName').value = (g.look && g.look.name) || 'Sobrevivente';
    $('mpFound').classList.add('hidden'); $('mpPassRow').classList.add('hidden'); $('mpJoin').classList.add('hidden');
    $('mpStatus').textContent = N.active ? (N.host ? `Você está hospedando "${N.worldName}" — ${1 + N.peers.size} jogador(es)` : `Conectado a "${N.worldName}"`) : (g.settings.lastIp ? 'Último IP usado já está preenchido.' : '');
    if (!$('mpIp').value && g.settings.lastIp) $('mpIp').value = g.settings.lastIp;
    if (location.hash.startsWith('#mp=')) { const ip = decodeURIComponent(location.hash.slice(4)); $('mpIp').value = ip; history.replaceState(null, '', location.pathname + location.search); this.mpFind(); } }
  _mpAddr() { let ip = $('mpIp').value.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/\s+/g, ''); if (!ip) return null; if (!/:\d+$/.test(ip)) ip += ':8790'; return ip; }
  // Multiplayer: IP do amigo → Buscar → entra direto (se o mundo tiver senha, pede a senha antes)
  async mpFind() { const g = this.game; { const code = normCode($('mpIp').value); if (code) { const nm = $('mpName').value.trim(); if (nm) g.look.name = nm; $('mpStatus').textContent = 'Procurando o mundo pelo código…'; return this.joinCode(code, $('mpPass') ? $('mpPass').value : ''); } } const addr = this._mpAddr(); if (!addr) return this.toast('Digite o código do mundo ou o IP do seu amigo', 'warn'); const nm = $('mpName').value.trim(); if (nm) g.look.name = nm; g.settings.lastIp = $('mpIp').value.trim(); g._saveJSON && g._saveJSON('ilha_settings', g.settings);
    // mundo na nuvem: se o dono está offline, entra na cópia da nuvem
    { const C = g.cloud; if (C && (await C.config())) { $('mpStatus').textContent = 'Procurando na nuvem…'; const cw = await C.find($('mpIp').value.trim()).catch(() => null);
        if (cw && !cw.online) { $('mpFound').classList.remove('hidden'); $('mpFound').innerHTML = `<b>☁️ ${String(cw.name).replace(/</g, '&lt;')}</b> — dia ${cw.day}<br>O dono (${String(cw.owner || '?').replace(/</g, '&lt;')}) está offline, mas o mundo está na nuvem.`; const b = document.createElement('button'); b.className = 'pri'; b.textContent = 'Entrar no mundo (nuvem)';
          b.onclick = () => { if (cw.pass && $('mpPass').value !== cw.pass) { $('mpPassRow').classList.remove('hidden'); $('mpStatus').textContent = 'Esse mundo tem senha — digite e clique de novo.'; return; } this.hideMenus(); g.joinCloudWorld(cw); }; $('mpFound').appendChild(b); $('mpStatus').textContent = 'Mundo encontrado na nuvem.'; return; } } }
    // mundos abertos direto no navegador (sem .bat): procura pelo IP do dono na lista; se não achar pelo IP, mostra os mundos abertos agora
    { let L = null; try { L = await new DB(g).get('_lobby'); } catch (e) { L = null; } const ip = $('mpIp').value.trim().replace(/:.*$/, ''); const now = Date.now(); const W = Object.values(L || {}).filter((w) => w && w.code && !w.official && now - (w.seen || 0) < LOBBY_TTL);
      const hit = W.find((w) => (w.ips || []).includes(ip)); if (hit) { $('mpStatus').textContent = `Mundo "${hit.name}" encontrado — entrando…`; return this.joinCode(hit.code, $('mpPass') ? $('mpPass').value : ''); }
      if (W.length) { const esc = (t) => String(t || '').replace(/</g, '&lt;'); $('mpFound').classList.remove('hidden'); $('mpFound').innerHTML = `<b>Mundos abertos agora</b> — clique no do seu amigo:`;
        for (const w of W) { const b = document.createElement('button'); b.className = 'pri'; b.style.cssText = 'display:block;width:100%;margin-top:6px;text-align:left'; b.innerHTML = `${w.pass ? '🔒' : '🌍'} ${esc(w.name)} <small>de ${esc(w.owner)} · 👥 ${w.players || 1}/${w.max || 16} · ${showCode(w.code)}</small>`; b.onclick = () => { if (w.pass && !$('mpPass').value) { $('mpPassRow').classList.remove('hidden'); $('mpStatus').textContent = 'Esse mundo tem senha — digite e clique de novo.'; return; } this.joinCode(w.code, $('mpPass').value); }; $('mpFound').appendChild(b); }
        $('mpStatus').textContent = 'Não achei o mundo por esse IP, mas esses mundos estão abertos agora. Dica: peça o CÓDIGO do mundo (Menu do jogo do seu amigo).'; return; } }
    /* sem .bat e sem abrir nenhum programa: tudo passa pelo próprio jogo (código do mundo / lista da LAN) */
    $('mpStatus').innerHTML = 'Não achei nenhum mundo aberto nesse IP agora. Peça ao seu amigo o <b>código do mundo</b> (ele vê no Menu do jogo, ex.: <b>ILHA-7K3QX2</b>), cole aqui e clique em Buscar — mesmo com ele offline o mundo abre, se vocês já jogaram juntos nele.'; }
  async mpJoin() { const g = this.game, addr = this._mpFoundAddr || this._mpAddr(); const nm = $('mpName').value.trim(); if (nm) g.look.name = nm; $('mpStatus').textContent = 'Conectando…';
    try { if (g.state === 'playing' || g.state === 'paused') g.saveGameIfAny(); await g.net.join(addr, $('mpPass').value); this.hideMenus(); } catch (e) { $('mpStatus').textContent = e.message; } }
  // Configurações do mundo (dono): nome, aberto/trancado e senha. Aberto = os amigos entram pelo IP; trancado = ninguém entra
  worldCfg() { const s = this.game.settings; if (!s.world) s.world = { name: `Mundo de ${(this.game.look && this.game.look.name) || 'Sobrevivente'}`, locked: false, pass: '' }; if (!s.world.wcfg) s.world.wcfg = {}; return s.world; }
  async showWorld() { const g = this.game, N = g.net, c = this.worldCfg(); this.menuStack('worldPanel'); $('mpWorld').value = c.name; $('mpWorldPass').value = c.pass || ''; this._wLocked = !!c.locked; this._wPaint();
    let served = false; if (this.mpServed()) { try { const r = await fetch('/mp/info', { cache: 'no-store' }); const j = await r.json(); served = j.game === 'ilha_perdida'; } catch (e) { served = false; } } this._served = served && ['localhost', '127.0.0.1'].includes(location.hostname);
    $('mpHostInfo').innerHTML = N.client ? 'Você está no mundo de outra pessoa — só o dono muda estas opções.' : N.host ? `✔ Mundo aberto agora — ${1 + N.peers.size} jogador(es). Os amigos usam o IP deste PC na VPN (aparece na janela preta do servidor).` : this._served ? 'Servidor ligado ✔ — com o mundo <b>aberto</b>, os amigos já podem entrar pelo seu IP.' : 'Para os amigos entrarem: baixe o jogo, dê dois cliques em <b>Hospedar mundo.bat</b> (precisa do Node.js) e jogue pela janela que ele abrir. Ele já libera o Firewall.'; }
  _wPaint() { $('wOpen').classList.toggle('on', !this._wLocked); $('wLock').classList.toggle('on', !!this._wLocked); }
  async mpHost() { const g = this.game, N = g.net; if (N.client) return this.back(); const c = this.worldCfg(); const before = JSON.stringify(c); c.name = $('mpWorld').value.trim() || c.name; c.pass = $('mpWorldPass').value; c.locked = !!this._wLocked; g._saveJSON && g._saveJSON('ilha_settings', g.settings);
    try { if (N.host && (c.locked || JSON.stringify(c) !== before)) { N.leave(); if (c.locked) this.toast('🔒 Mundo trancado — ninguém mais entra', 'info'); }
      if (!c.locked && !N.active && (g.state === 'playing' || g.state === 'paused')) await g.autoHost(true); this.back(); } catch (e) { $('mpHostInfo').textContent = e.message; } }
  // aviso grande no meio da tela: "Fulano entrou / saiu da partida"
  mpEvent(msg) { const el = $('mpEvent'); if (!el) return; el.textContent = msg; el.classList.remove('hidden'); el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); clearTimeout(this._mpEvT); this._mpEvT = setTimeout(() => el.classList.add('hidden'), 4200); }
  menuStack(id) { const cur = ['mainMenu', 'pauseMenu', 'serverPanel'].find((m) => !$(m).classList.contains('hidden')); if (cur) this.prev = cur; this.hideMenus(); $(id).classList.remove('hidden'); }
  back() { this.hideMenus(); $(this.prev || 'mainMenu').classList.remove('hidden'); if (this.prev === 'mainMenu') this.showMain(); }
  showDeath(cause) { this.hideMenus(); this.closePanels(true); $('deathScreen').classList.remove('hidden'); $('deathCause').textContent = cause; $('btnLoadLast').disabled = !this.game.saveInfo(); }
  showQuit() { this.hideMenus(); $('hud').classList.add('hidden'); $('quitScreen').classList.remove('hidden'); }
  showHUD() { this.hideMenus(); $('hud').classList.remove('hidden'); $('pname').textContent = this.game.look ? this.game.look.name : ''; }
  loading(p, text) { $('loading').classList.remove('hidden'); $('lfill').style.width = Math.round(p * 100) + '%'; if (text) $('ltext').textContent = text; }
  error(msg) { $('errorBox').classList.remove('hidden'); $('errorText').textContent = msg; $('loading').classList.add('hidden'); }
  showSettings() { this._loadSettings(); this.menuStack('settingsPanel'); }
  _bindSettings() {
    const g = this.game, s = () => g.settings;
    const bind = (id, key, conv = (v) => v, prop = 'value') => { $(id).addEventListener('input', () => { s()[key] = conv($(id)[prop]); g.applySettings(); }); };
    bind('setMaster', 'master', Number); bind('setSfx', 'sfx', Number); bind('setAmb', 'ambient', Number); bind('setMusic', 'music', Number); bind('setSens', 'sens', Number);
    bind('setInvert', 'invertY', Boolean, 'checked'); bind('setShadows', 'shadows', Boolean, 'checked'); bind('setGrass', 'grass', Number); bind('setView', 'viewDist'); bind('setRes', 'res', Number); bind('setFps', 'fpsCap', Number); bind('setDiff', 'enemyMul', Number); bind('setAutoRes', 'autoRes', Boolean, 'checked');
    const custom = () => { s().quality = 'custom'; $('setQuality').value = 'custom'; };
    for (const [id, key, cv, pr] of [['setSsao', 'ssao', Boolean, 'checked'], ['setBloom', 'bloom', Boolean, 'checked'], ['setFxaa', 'fxaa', Boolean, 'checked'], ['setDetail', 'detail', Number, 'value']]) $(id).addEventListener('change', () => { s()[key] = cv($(id)[pr]); custom(); g.applySettings(); });
    for (const id of ['setShadows', 'setGrass', 'setRes']) $(id).addEventListener('change', custom);
    $('setQuality').addEventListener('change', () => { const q = $('setQuality').value; if (q !== 'custom') { g.applyQuality(q); this._loadSettings(); } });
    for (const id of ['setInvert', 'setShadows', 'setGrass', 'setView', 'setRes', 'setDiff']) $(id).addEventListener('change', () => $(id).dispatchEvent(new Event('input')));
  }
  _loadSettings() { const s = this.game.settings; $('setMaster').value = s.master; $('setSfx').value = s.sfx; $('setAmb').value = s.ambient; $('setMusic').value = s.music; $('setSens').value = s.sens;
    $('setInvert').checked = s.invertY; $('setShadows').checked = s.shadows; $('setGrass').value = String(s.grass); $('setView').value = s.viewDist; $('setRes').value = String(s.res); if ($('setFps')) $('setFps').value = String(s.fpsCap || 0); if ($('setAutoRes')) $('setAutoRes').checked = !!s.autoRes; if (![...$('setRes').options].some((o) => o.value === String(s.res))) { const o = document.createElement('option'); o.value = String(s.res); o.textContent = Math.round(s.res * 100) + '%'; $('setRes').appendChild(o); $('setRes').value = String(s.res); } $('setDiff').value = String(s.enemyMul);
    $('setQuality').value = s.quality || 'custom'; $('setSsao').checked = !!s.ssao; $('setBloom').checked = !!s.bloom; $('setFxaa').checked = !!s.fxaa; $('setDetail').value = String(s.detail ?? 1); }

  // ---------- HUD ----------
  // feed de mortes no canto superior direito
  feed(html) { let box = $('killfeed'); if (!box) { box = document.createElement('div'); box.id = 'killfeed'; document.getElementById('hud').appendChild(box); } const t = document.createElement('div'); t.className = 'kf'; t.innerHTML = '💀 ' + html; box.appendChild(t); while (box.children.length > 5) box.firstChild.remove(); setTimeout(() => t.classList.add('out'), 9000); setTimeout(() => t.remove(), 9600); }
  // aviso grande de perigo no centro
  danger(msg) { let d = $('dangerMsg'); if (!d) { d = document.createElement('div'); d.id = 'dangerMsg'; document.getElementById('hud').appendChild(d); } d.textContent = msg; d.classList.remove('show'); void d.offsetWidth; d.classList.add('show'); }
  // granada de luz: branco total e clareando no último segundo e meio
  // granada de luz (como no CS): tela toda branca; ao voltar, o branco vai sumindo e a imagem fica turva até normalizar
  flash(t) { const el = this._flashEl || (this._flashEl = document.getElementById('flashOv')); if (!el) return; const o = t <= 0 ? 0 : t >= 2 ? 1 : Math.pow(t / 2, 0.8); const bl = t <= 0 ? 0 : t >= 2 ? 14 : t * 6; // tela TODA branca (por cima do HUD) uns 4,5 s, depois volta aos poucos em ~2 s
    const key = o.toFixed(3) + '|' + bl.toFixed(1); if (el._k === key) return; el._k = key; el.style.opacity = o.toFixed(3); const cv = this._cv || (this._cv = document.querySelector('canvas')); if (cv) cv.style.filter = bl > 0.05 ? `blur(${bl.toFixed(1)}px) brightness(${(1 + o * 0.6).toFixed(2)})` : ''; }
  toast(msg, type = 'info') {
    const t = document.createElement('div'); t.className = 'toast ' + type; t.innerHTML = msg; const box = $('toasts'); box.appendChild(t);
    while (box.children.length > 6) box.firstChild.remove();
    setTimeout(() => t.classList.add('out'), 2600); setTimeout(() => t.remove(), 3100);
  }
  prompt(html) { const p = $('prompt'); if (!html) { if (!p.classList.contains('hidden')) p.classList.add('hidden'); return; } if (p._h !== html) { p.innerHTML = html; p._h = html; } p.classList.remove('hidden'); }
  update(dt) {
    const g = this.game, P = g.player, st = P.stats;
    this.hudT -= dt; if (this.hudT > 0) return; this.hudT = 0.1;
    if (this.open === 'inv' && this.curTab === 'inv' && (this._nearT = (this._nearT || 0) - 0.1) <= 0) { this._nearT = 0.4; this.renderNear(); }
    if (this.open === 'power') this.renderPower();
    for (const k of ['hp', 'stamina']) { const b = this.bars[k]; if (!b) continue; const v = Math.max(0, st[k]); b.fill.style.width = v + '%'; b.val.textContent = Math.round(v); b.el.classList.toggle('low', v < 20); }
    { const vt = document.getElementById('vitals'); const up = st.stamina > (this._stPrev ?? st.stamina) + 1e-4; this._stPrev = st.stamina; if (up) this._stUpT = 0.4; else this._stUpT = (this._stUpT || 0) - dt; if (vt) vt.classList.toggle('run', this._stUpT > 0 || !!(g.input && (g.input.keys.has('ShiftLeft') || g.input.keys.has('ShiftRight') || (g.input.touch && g.input.touch.buttons && g.input.touch.buttons.has('sprint'))))); } /* estamina aparece segurando Shift e enquanto recarrega */
    if (!this._needs) { this._needs = {}; for (const el of document.querySelectorAll('#needs .need')) this._needs[el.dataset.k] = { el, r: el.querySelector('.lvl'), t: el.querySelector('b'), last: -1 }; }
    for (const [k, N] of Object.entries(this._needs)) { const v = Math.max(0, Math.min(100, k === 'dirt' ? (st.dirt || 0) : st[k] ?? 100)); const q = Math.round(v); if (q === N.last) continue; N.last = q; N.r.setAttribute('y', String(24 * (1 - v / 100))); N.t.textContent = q + '%'; N.el.classList.toggle('low', k === 'dirt' ? v >= 80 : v < 20); } /* o ícone vai secando (ou, a sujeira, enchendo) */
    const e = g.env; const h = e.hours; $('clockDay').textContent = 'Dia ' + e.day; { const ic = $('clockIcon'); if (ic) { const hh = Math.floor(h) % 12; const em = (h >= 6 && h < 18.5 ? '' : '') + String.fromCodePoint(0x1F550 + (hh === 0 ? 11 : hh - 1)); if (ic.textContent !== em) ic.textContent = em; ic.title = h >= 6 && h < 18.5 ? 'Dia' : 'Noite'; } } $('clockTime').textContent = String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 60)).padStart(2, '0'); $('clockWeather').textContent = (e.isNight ? '☾ ' : '☀ ') + e.label;
    const deg = ((-g.cam.yaw * 180 / Math.PI) % 360 + 360 + 180) % 360; // 0 = norte (−Z)
    this.strip.style.transform = `translateX(${(this.strip.parentElement.clientWidth / 2) - (deg + 360) * this.pxPerDeg}px)`;
    const hm = $('homeMark'); if (g.home) { const a = Math.atan2(g.home[0] - P.pos[0], -(g.home[2] - P.pos[2])) * 180 / Math.PI; const hd = ((a % 360) + 360) % 360; hm.style.display = ''; hm.style.left = (hd + 360) * this.pxPerDeg + 'px'; } else hm.style.display = 'none';
    g.syncQuick && g.state === 'playing' && g.syncQuick(); for (let i = 0; i < 8; i++) { let id = g.quick[i]; if (id && g.countAll(id) <= 0 && g.state === 'playing') { g.quick[i] = null; id = null; } const n = id ? g.countAll(id) : 0, stk = id && ITEMS[id] ? (ITEMS[id].stack || 1) > 1 : false, s = id ? { id, qty: n } : null, el = this.hslots[i]; const ic = el.querySelector('.ic'); const key = id ? id + (n ? '' : '0') : ''; if (ic.dataset.k !== key) { ic.innerHTML = id ? this._icon(id) : ''; ic.dataset.k = key; } el.classList.toggle('empty', !!id && !n); el.querySelector('.q').textContent = id && (stk || n > 1) ? n : ''; el.classList.toggle('eq', g.equip.hand ? (!!id && g.equip.hand === id && (g._wheelSel === undefined || g._wheelSel < 0 || g.quick[g._wheelSel] !== id || g._wheelSel === i)) : g._wheelSel === i); /* marca o espaço onde a rodinha parou (mesmo vazio) */ el.title = s ? ITEMS[s.id].name : ''; }
    const hand = g.equip.hand; if (this._handK !== hand) { this._handK = hand; $('handIcon').innerHTML = hand ? this._icon(hand) : '✊'; } $('handName').textContent = hand ? (hand === 'jerrycan' ? `${ITEMS[hand].name} (${g.jerryFuel.toFixed(1)}/${g.vehicles.jerryCap()} L)` : hand === 'flashlight' ? `${ITEMS[hand].name} · ${g.equip.lampCell > 0 ? `[L] ${g.equip.lampSw ? 'desligar' : 'ligar'} · 🔋${Math.round(g.equip.lampCell / (BATT[g.equip.lampCellT] || 900) * 100)}%` : 'sem bateria'}` : ITEMS[hand].name) : 'Mãos';
    if (!g.vehicles.driving && !$('driveHud').classList.contains('hidden')) $('driveHud').classList.add('hidden');
    // munição, retícula (abre com a dispersão) e marcador de acerto
    const F = g.guns, gun = F && F.gun; const am = $('ammo'); am.classList.toggle('hidden', !gun);
    if (gun) { const m = F.mag(), rs = F.reserve(); $('ammoMag').textContent = F.reloading ? '↻' : m; $('ammoRes').textContent = gun.direct ? 'flechas' : rs; am.classList.toggle('direct', !!gun.direct); am.classList.toggle('low', !F.reloading && m <= Math.ceil(gun.mag * 0.25)); am.classList.toggle('reload', !!F.reloading); const md = $('ammoMode'); if (md) { const t = F.modeLabel(F.gunId); if (md.textContent !== t) md.textContent = t; md.style.display = t ? '' : 'none'; } }
    // luneta: as marcas de compensação são calculadas pela queda real da bala a 100/200/300/400 m
    const scoped = !!(gun && F.scope && F.aimT > 0.9); const so = $('scope'); so.classList.toggle('hidden', !scoped); document.body.classList.toggle('scoped', scoped);
    if (scoped) { so.classList.toggle('s4', F.scope === 'scope4'); so.classList.toggle('s8', F.scope === 'scope8'); $('scopeMag').textContent = F.magX.toFixed(1).replace('.', ',') + 'x';
      for (let k = 1; k <= 4; k++) { const t = k * 100 / gun.speed, drop = 0.5 * 9.8 * t * t; so.style.setProperty('--m' + k, (Math.tan(Math.atan(drop / (k * 100))) / Math.tan(g.cam.fov / 2) * window.innerHeight / 2).toFixed(1) + 'px'); } }
    const ret = $('reticle'); ret.classList.toggle('hidden', !gun || scoped); { const gr = !!(gun && gun.grapple), ok = gr && F.grappleOK; ret.classList.toggle('gok', ok); ret.classList.toggle('gno', gr && !ok); $('crosshair').classList.toggle('gok', ok); $('crosshair').classList.toggle('gno', gr && !ok); const gd = $('grapDist'); gd.className = (!gr || g.grapple.busy ? 'hidden ' : '') + (ok ? 'gok' : 'gno'); if (gr) { gd.textContent = ok ? `${F.grappleDist.toFixed(0)} m` : 'fora de alcance'; } } $('crosshair').style.opacity = gun ? 0.9 : '';
    if (gun) { const sp = (F.aiming ? gun.spread : gun.hipSpread) * (1 + F.bloom * 2.2); const px = Math.max(3, Math.tan(sp) / Math.tan(g.cam.fov / 2) * window.innerHeight / 2); ret.style.setProperty('--s', px.toFixed(1) + 'px'); }
    const hk = $('hitmark'); hk.classList.toggle('hidden', !(F && F.hitMark > 0)); if (F && F.hitMark > 0) { hk.classList.toggle('kill', F.hitKill); hk.classList.toggle('head', !F.hitKill && F.lastHitRegion === 'head'); hk.style.opacity = Math.min(1, F.hitMark / 0.1); }
    $('vignette').style.opacity = st.hp < 25 ? 0.9 : st.energy < 15 ? 0.6 : g.player.inCave ? 0.4 : 0;
    $('hurt').style.opacity = Math.min(1, P.hurtFlash * 2.5 + (st.hp < 15 ? 0.25 : 0));
    $('caveTag').classList.toggle('hidden', !P.inCave); if (P.inCave) { const t = P.inCave.cells ? 'BUNKER' : 'CAVERNA'; if ($('caveTag').textContent !== t) $('caveTag').textContent = t; }
    // estado: temperatura corporal, sangramento, veneno, molhado
    const tC = st.temp ?? 37; const tags = [];
    { const ct = $('clockTemp'); if (ct) { const tx = `🌡 ${tC.toFixed(1)}°C`; if (ct.textContent !== tx) ct.textContent = tx; ct.className = tC < 35.5 ? 'cold' : tC > 38.8 ? 'hot' : ''; } } // temperatura do corpo: no relógio, ao lado do tempo (sol)
    if (st.bleed > 0) tags.push('<span class="st bad">🩸 Sangrando</span>'); if (st.pain > 0) tags.push('<span class="st bad" title="Só para com um analgésico">😣 Com dor</span>'); if (st.poison > 0) tags.push('<span class="st bad">🧪 Envenenado</span>'); if (st.dirtinf > 0) tags.push('<span class="st bad" title="Tome banho (água + sabonete, sem roupa) e um antibiótico">🦠 Infecção por sujeira</span>'); if (st.kuruSym) tags.push('<span class="st bad" title="Kuru (sem cura): tremores, só carne humana; resiste mais a dano e enxerga melhor no escuro">🧠 Kuru</span>'); if (st.burntSick) tags.push('<span class="st bad">🤢 Enjoado</span>'); if (g.player.fainted > 0) tags.push('<span class="st bad">💫 Desmaiado</span>');
    if ((st.wet || 0) > 25) tags.push('<span class="st">💧 Molhado</span>');
    { let seen = false, hunted = false; for (const c of g.creatures.list) { if (c.dead || !(c.def.hostile || c.angry > 0)) continue; if (Math.abs(c.pos[0] - P.pos[0]) > 60 || Math.abs(c.pos[2] - P.pos[2]) > 60) continue; if ((c.seenT ?? 99) < 0.3 && c.state !== 'wander') seen = true; else if (c.state === 'chase' || c.state === 'search') hunted = true; }
      if (seen) tags.push('<span class="st bad">👁 Visto</span>'); else if (hunted) tags.push('<span class="st">❓ Procurando você</span>'); else if (P.crouch) tags.push('<span class="st ok">🥷 Furtivo</span>'); }
    { let ob = $('o2Bar'); if (!ob) { ob = document.createElement('div'); ob.id = 'o2Bar'; ob.innerHTML = '<span>🫁 O₂ R.A.T</span><div><i></i></div><b></b>'; document.body.appendChild(ob); } const on = g.equip.suit === 'ratsuit'; ob.style.display = on ? 'flex' : 'none';
      if (on) { const o = g.equip.suitO2 ?? 40; ob.querySelector('i').style.width = o.toFixed(1) + '%'; ob.querySelector('b').textContent = Math.round(o) + '%'; ob.classList.toggle('low', o <= 20); ob.classList.toggle('empty', o <= 0); } } // barra de oxigênio da roupa R.A.T
    if (g.equip.suit === 'ratsuit') tags.push('<span class="st suit">☣ R.A.T</span>'); { const tx = g.world.toxicAt(P.pos[0], P.pos[2]); if (tx > 0) tags.push(`<span class="st bad">☣ Zona tóxica ${Math.round(tx * 100)}%</span>`); }
    { const nc = g.inv.contaminated(); if (nc) tags.push(`<span class="st bad">☢ ${nc} item(ns) contaminado(s)</span>`); }
    // contador Geiger na mão: mostrador + barra da leitura na direção apontada
    { const G = g.geiger, on = G && G.active, el = $('geigerHud'); el.classList.toggle('hidden', !on);
      if (on) { const r = G.reading; $('ghFill').style.width = (r * 100).toFixed(1) + '%'; $('ghNeedle').style.transform = `rotate(${(-60 + r * 120).toFixed(1)}deg)`; $('ghVal').textContent = (r * 10).toFixed(2).replace('.', ',') + ' mSv/h';
        const [lb, cl] = G.label(); const lab = $('ghLabel'); lab.textContent = lb; lab.className = cl; el.dataset.lvl = cl; const src = G.raw > 0.02 ? G.src : 'Nenhuma radiação nessa direção'; if (src !== this._ghSrc) { this._ghSrc = src; $('ghSrc').textContent = src; } } }
    // barra e contagem de radiação acima das barras
    { const rad = st.rad || 0, ex = g.radExposed, rh = $('radHud'); const show = ex || rad > 0.3; rh.classList.toggle('hidden', !show);
      if (show) { rh.querySelector('.rfill').style.width = rad.toFixed(1) + '%'; $('radPct').textContent = Math.floor(rad) + '%'; const cont = rad >= 50; rh.classList.toggle('cont', cont); rh.classList.toggle('exp', !!ex);
        const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
        const info = cont ? `CONTAMINADO — tome o remédio antirradiação · morte em ${mmss((100 - rad) / (0.11 + (g.radRate || 0)))}` : ex ? `Exposto! Saia da área em ${mmss((50 - rad) / Math.max(1e-4, g.radRate))}` : 'Fora da área — a radiação está baixando';
        if (info !== this._radInfo) { this._radInfo = info; $('radInfo').textContent = info; } } }
    // símbolos das doenças acima das barras (cor = comprimido que cura)
    const C = [['poison', '☠', 'green', 'Toxinas / veneno / enjoo — comprimido verde'], ['fever', '🌡', 'orange', 'Febre / inflamação — comprimido laranja'], ['fatigue', '⚡', 'yellow', 'Fadiga / fraqueza — comprimido amarelo'], ['hypo', '❄', 'blue', 'Hipotermia — comprimido azul'], ['breath', '🫁', 'blue', 'Falta de ar — comprimido azul'], ['rad', '☢', 'white', 'Radiação — remédio antirradiação (frasco branco)'], ['bleed', '🩸', 'red', 'Sangramento — bandagem'], ['flu', '🤧', 'green', 'Gripe — chá de ervas ou antibiótico (em 4 dias vira pneumonia)'], ['pneu', '🫁', 'red', 'Pneumonia — só o antibiótico cura'], ['gut', '🤮', 'green', 'Infecção do estômago (mão suja) — chá de ervas, comprimido verde ou antibiótico'], ['blood', '🖐', 'red', 'Sujo de sangue — lave-se na água (segure E na beira → Se lavar)'], ['wet', '💧', 'blue', 'Roupa molhada — esfria o corpo; pendure no varal da fogueira']];
    const ch = C.filter(([k]) => (k === 'rad' ? (st.rad || 0) > 0.5 : k === 'wet' ? (st.wet || 0) > 35 : k === 'blood' ? (st.blood || 0) > 10 : (st[k] || 0) > 0.5)).map(([k, ic, col, tip]) => `<span class="cond ${col}${k === 'rad' ? ' blink' : ''}" title="${tip}">${ic}${k === 'rad' ? `<small>${Math.round(st.rad)}</small>` : ''}</span>`).join('');
    if (ch !== this._cdHtml) { this._cdHtml = ch; $('conds').innerHTML = ch; }
    const html = tags.join(''); if (html !== this._stHtml) { this._stHtml = html; $('status').innerHTML = html; }
    if (!document.body.classList.contains('touch') && !document.body.classList.contains('mobile')) { const bb = $('bars').getBoundingClientRect(); const want = Math.round(window.innerHeight - bb.top + 8); if (want !== this._stB && bb.height > 0) { this._stB = want; $('status').style.bottom = want + 'px'; } } /* avisos (sangrando, molhado…) sempre acima dos ícones, sem cobrir nada */
    for (const el of [...$('dmgDir').children]) { const t = (+el.dataset.t) - 1 / 60; el.dataset.t = t; el.style.opacity = Math.max(0, t); if (t <= 0) el.remove(); }
  }
  // indicador de direção do dano (ângulo relativo à câmera)
  damageFrom(rel) { return; /* sem seta: a direção do tiro se descobre pelo som (gemido + estampido de onde veio) */ const box = $('dmgDir'); if (!box) return; const el = document.createElement('i'); el.dataset.t = 1.2; el.style.transform = `rotate(${(-rel * 180 / Math.PI).toFixed(1)}deg)`; box.appendChild(el); if (box.children.length > 6) box.firstChild.remove(); }
  setBuildMode(type) {
    document.body.classList.toggle('building', !!type); $('buildHint').classList.toggle('hidden', !type);
    if (type) this.closePanels();
  }
  buildStatus(gh) {
    if (!gh) { $('buildHint').classList.add('hidden'); document.body.classList.remove('building'); return; }
    if (gh.struct) { $('buildHint').classList.remove('hidden'); document.body.classList.add('building');
      $('buildHint').innerHTML = `<div>${PIECES[gh.type].icon} <b>${PIECES[gh.type].name}</b> — ${costText(this.game.structCost(gh.type), this.game.inv)}</div><div class="st ${gh.valid ? 'ok' : 'no'}">${gh.valid ? 'Posição válida — clique para construir' : gh.reason}</div>${gh.sockInfo ? `<div style="color:#ffd36b;font-weight:700">${gh.sockInfo}</div>` : ''}<div class="muted">Clique: construir · R: próximo encaixe (ou girar) · roda: girar · segure o botão direito: trocar peça · troque o item da mão para sair</div>`; return; }
    const d = PIECES[gh.type];
    $('buildHint').innerHTML = `<div>${d.icon} <b>${d.name}</b> — ${costText(gh.cost || d.cost, this.game.inv)}</div><div class="st ${gh.valid ? 'ok' : 'no'}">${gh.valid ? 'Posição válida' : gh.reason}</div><div class="muted">Clique/F: construir · Espaço/R/roda: girar · X: desmontar · Esc/clique dir.: sair</div>`;
  }

  // ---------- Painéis ----------
  get anyOpen() { return !!this.open; }
  openPanel(name, opts = {}) {
    this.closePanels(true); this.open = name; this.game.input.exitLock();
    if (name === 'inv') { this.craftAt = opts.at || null; this._craftQ = ''; $('invPanel').classList.remove('hidden'); this.tab(opts.tab || 'inv'); }
    if (name === 'build') { $('buildPanel').classList.remove('hidden'); this.renderBuild(); }
    if (name === 'chest') { this.chest = opts.piece; $('chestPanel').classList.remove('hidden'); this.renderChest(); }
    if (name === 'fire') { this.fire = opts.piece; $('firePanel').classList.remove('hidden'); this.renderFire(); }
    if (name === 'power') { this.power = opts.piece; this._pwSig = null; $('powerPanel').classList.remove('hidden'); this.renderPower(); }
    if (name === 'map') this.game.map.open();
    if (name === 'vehicle') { this.veh = opts.v; this.veh._wasComplete = this.game.vehicles.complete(opts.v); $('vehiclePanel').classList.remove('hidden'); this.renderVehicle(); }
  }
  closePanels(silent) { if (this.game.bodycare) this.game.bodycare.closeBody(); this.craftAt = null; if (this.game.furnace) this.game.furnace.close(); this.closeItemMenu(); this.closeGunCheck(); if (this.game.admin && this.game.admin.isOpen) this.game.admin.close(true); for (const id of ['invPanel', 'buildPanel', 'chestPanel', 'firePanel', 'powerPanel', 'vehiclePanel']) $(id).classList.add('hidden'); if (this.veh) { const g = this.game, v = this.veh; this.veh = null; if (!v._wasComplete && g.vehicles.complete(v)) { g.audio.play('craft'); g.ui.toast(`🚗 Veículo montado! Abasteça com o galão e aperte E para dirigir.`, 'ok'); } } this.power = null; if (this.game.map) this.game.map.close(); const was = this.open; this.open = null; this.sel = null; this.chest = null; if (was && !silent) this.game.onPanelClosed(); }
  tab(t) { for (const b of document.querySelectorAll('.tabs button')) b.classList.toggle('on', b.dataset.tab === t); for (const p of document.querySelectorAll('#invPanel .pane')) p.classList.toggle('on', p.dataset.pane === t); this.curTab = t; this.refresh(); }
  refresh() { if (this.open === 'inv') { if (this.curTab === 'inv') this.renderInv(); if (this.curTab === 'craft') this.renderCraft(); if (this.curTab === 'equip') this.renderEquip(); if (this.curTab === 'skills') this.renderSkills(); if (this.curTab === 'prog' && this.game.prog) this.game.prog.renderPanel($('progBox')); } if (this.open === 'chest') this.renderChest(); if (this.open === 'build') this.renderBuild(); if (this.open === 'power') this.renderPower(true); }
  // caixa de pergunta Sim/Não dentro do jogo
  // pergunta com várias opções (cada uma [rótulo, ação, desativada?]); sempre tem "Cancelar"
  choose(text, opts) { document.querySelector('.askbox')?.remove(); const g = this.game; g.input.exitLock(); /* solta o mouse: a setinha aparece para escolher */ const d = document.createElement('div'); d.className = 'askbox choose'; d.innerHTML = `<div class="askin"><p>${text}</p><div class="acts col"></div></div>`; const acts = d.querySelector('.acts');
    const end = (fn) => { d.remove(); fn && fn(); this.refresh(); if (!this.open && !document.querySelector('.askbox')) g.onPanelClosed && g.onPanelClosed(); };
    for (const [label, fn, off] of opts) { const b = document.createElement('button'); b.innerHTML = label; if (off) { b.disabled = true; b.title = off; } b.onclick = () => end(fn); acts.appendChild(b); }
    const c = document.createElement('button'); c.className = 'n'; c.textContent = 'Cancelar'; c.onclick = () => end(null); acts.appendChild(c); d.onclick = (e) => { if (e.target === d) end(null); }; document.body.appendChild(d); return d; }
  // caixa para digitar um texto (ex.: nome do baú)
  askText(title, value, then) { document.querySelector('.askbox')?.remove(); const g = this.game; g.input.exitLock(); const d = document.createElement('div'); d.className = 'askbox choose';
    d.innerHTML = `<div class="askin"><p>${title}</p><input class="askInput" maxlength="24" style="width:100%;padding:6px 8px;font-size:15px;margin:6px 0 10px"><div class="acts"><button class="y">Salvar</button><button class="n">Cancelar</button></div></div>`;
    const inp = d.querySelector('input'); inp.value = value || ''; const end = (ok) => { d.remove(); if (ok) then(inp.value.trim()); this.refresh(); if (!this.open) g.onPanelClosed && g.onPanelClosed(); };
    d.querySelector('.y').onclick = () => end(true); d.querySelector('.n').onclick = () => end(false); inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); }; inp.onkeyup = (e) => e.stopPropagation();
    document.body.appendChild(d); setTimeout(() => { inp.focus(); inp.select(); }, 30); return d; }
  // clique numa bateria: onde colocar
  cellMenu(i) { const g = this.game, T = g.cellTargets(); if (!T.length) return this.toast('🔋 Nenhum aparelho para essa bateria (serve no óculos de visão noturna e na lanterna)', 'info'); const bid = g.inv.slots[i] && g.inv.slots[i].id;
    this.choose('🔋 Colocar a bateria? Escolha o aparelho:', T.map((t) => [t.has ? `${t.label} — trocar a bateria atual` : t.label, () => { const k = g.inv.slots[i] && g.inv.slots[i].id === bid ? i : g.inv.slots.findIndex((e) => e && e.id === bid); if (k >= 0) g.attachCell(k, t.id); }])); }
  // clique numa roupa: vestir (no lugar dela) ou cortar em retalhos com algo afiado
  clothMenu(i) { const g = this.game, s = g.inv.slots[i]; if (!s) return; const it = ITEMS[s.id]; const cur = g.equip[it.slot]; const n = g.ragsOf(s.id), b = g.blade();
    const opts = [[`👕 Vestir — ${SLOT_LABEL[it.slot] || it.slot}${cur ? ` (troca: ${ITEMS[cur].name})` : ' (vazio)'}`, () => g.equipFromSlot(i), g.equip.suit && it.slot !== 'hat' ? 'Tire a roupa R.A.T primeiro' : null]];
    if (n) opts.push([`✂ Cortar em retalhos (+${n} 🧵 Pano)${b ? ` com ${ITEMS[b].name}` : ''}`, () => g.cutCloth(i), b ? null : 'Precisa de um objeto cortante (faca ou machado)']);
    this.choose(`${it.icon} <b>${it.name}</b> — o que fazer?`, opts); }
  // clique num peixe: tirar os filés com algo afiado
  fishMenu(i) { const g = this.game, s = g.inv.slots[i]; if (!s) return; const it = ITEMS[s.id], b = g.blade();
    this.choose(`${it.icon} <b>${it.name}</b> — o que fazer?`, [[`🔪 Tirar ${it.fish} filé${it.fish > 1 ? 's' : ''} de peixe${b ? ` com ${ITEMS[b].name}` : ''}`, () => g.fillet(i), b ? null : 'Precisa de um objeto cortante (faca ou machado)']]); }
  ask(text, yes, no) { document.querySelector('.askbox')?.remove(); const d = document.createElement('div'); d.className = 'askbox'; d.innerHTML = `<div class="askin"><p>${text}</p><div class="acts"><button class="y">Sim</button><button class="n">Não</button></div></div>`;
    document.body.appendChild(d); const close = () => d.remove(); d.querySelector('.y').onclick = () => { close(); yes && yes(); this.refresh(); }; d.querySelector('.n').onclick = () => { close(); no && no(); }; return d; }
  askAttachCell(i) { const g = this.game; this.ask('🔋 Anexar esta bateria ao óculos de visão noturna?', () => g.attachCell(i)); }
  askRemoveCell() { const g = this.game, c = g.equip.nvgCell; if (c == null) return this.toast('O óculos está sem bateria', 'info'); const pct = Math.round(c / (BATT[g.equip.nvgCellT] || 900) * 100);
    this.ask(c > 0 ? `Tirar a bateria do óculos? Ela ainda tem ${pct}% de carga${pct < 98 ? ' (uma bateria usada não volta a carregar)' : ''}.` : '🪫 A bateria acabou. Tirar a bateria do óculos?', () => g.removeCell()); }
  _icon(id) { const it = ITEMS[id]; if (id === 'nvg' && !(this.game.equip.nvgCell > 0)) return `<img class="iimg" draggable="false" src="assets/icons/nvg_off.png" alt="">`; return it.img ? `<img class="iimg" draggable="false" src="assets/icons/${it.img}.png" alt="">` : `<span class="iemo">${it.icon}</span>`; }
  _slotEl(s, i, onClick, sel) { const d = document.createElement('div'); d.className = 'slot' + (sel ? ' sel' : '') + (s && s.rad ? ' rad' : ''); d.innerHTML = s ? `${this._icon(s.id)}<span class="q">${s.qty > 1 ? s.qty : ''}</span>` : ''; if (s) d.title = ITEMS[s.id].name + (s.rad ? ' (contaminado)' : ''); d.onclick = onClick; return d; }
  // inventário em grade: bolsos + mochila; cada item ocupa células conforme o tamanho
  // "Próximo": o que está no chão perto do jogador (loot largado, mochilas, galhos, pedras…). Clique pega; "Pegar tudo" pega o que couber
  // arrastar do chão ("Próximo") para onde quiser: um lugar da grade, a barra rápida, a Mão ou um espaço de roupa/ombro
  _dragNear(el, get) { el.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; const g = this.game, s0 = [e.clientX, e.clientY]; let ghost = null;
    const mv = (ev) => { if (!ghost && Math.hypot(ev.clientX - s0[0], ev.clientY - s0[1]) > 6) { ghost = el.cloneNode(true); ghost.classList.add('ghost', 'gghost'); Object.assign(ghost.style, { position: 'fixed', pointerEvents: 'none', zIndex: 99999, width: el.offsetWidth + 'px', height: el.offsetHeight + 'px' }); document.body.appendChild(ghost); } if (ghost) { ghost.style.left = ev.clientX - 22 + 'px'; ghost.style.top = ev.clientY - 22 + 'px'; } };
    const up = (ev) => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); if (!ghost) return; ghost.remove(); this._justDragged = true; setTimeout(() => (this._justDragged = false), 50);
      const it = get(); if (!it) return; const t = document.elementFromPoint(ev.clientX, ev.clientY); const q = t && t.closest && t.closest('[data-quick]'), gr = t && t.closest && t.closest('[data-cont]'), eq = t && t.closest && t.closest('[data-eq]'); if (!q && !gr && !eq) return;
      const idxOf = (id) => { let j = -1; g.inv.slots.forEach((x, n) => { if (x && x.id === id) j = n; }); return j; }; const before = g.inv.count(it.id);
      if (eq) { const k = eq.dataset.eq; if (k === 'hand') { if (g.inv.room(it.id) > 0 && g.takeNear(it)) { const j = idxOf(it.id); if (j >= 0) g.takeToHand(j); } else g.holdNear(it); } else g.takeWear(it); }
      else { const k = g.takeNear(it); if (!k) { if (q || gr) g.holdNear(it); } else if (g.inv.count(it.id) > before) { const j = idxOf(it.id); if (j >= 0) { if (q) g.bindQuick(it.id, +q.dataset.quick, j); else if (gr) { const rc = gr.getBoundingClientRect(), C = 46; const x = Math.floor((ev.clientX - rc.left) / C), y = Math.floor((ev.clientY - rc.top) / C); g.inv.moveTo(j, +gr.dataset.cont, x, y, 0); } } } }
      g.audio.play('pickup'); this.refresh(); this.renderNear(true); };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); }); }
  renderNear(force) {
    const g = this.game, box = $('invNear'); if (!box) return; const L = g.nearLoot(); const sig = L.map((e) => e.id + ':' + e.n + ':' + (e.rad ? RADV(e.rad) : 0)).join('|');
    if (!force && box._sig === sig) return; box._sig = sig;
    box.innerHTML = `<h3 class="hbtitle">Próximo <span class="muted">— no chão perto de você${L.length ? ' · clique pega' : ''}</span>${L.length > 1 ? '<button class="nearAll">Pegar tudo</button>' : ''}</h3>`;
    const grid = document.createElement('div'); grid.className = 'nearGrid';
    if (!L.length) grid.innerHTML = '<div class="muted small nearEmpty">Nada no chão por perto.</div>';
    L.forEach((e, i) => { const it = ITEMS[e.id]; if (!it) return; const d = document.createElement('div'); d.className = 'nearItem' + (e.rad ? ' rad' : ''); d.title = `${it.name}${e.n > 1 ? ' ×' + e.n : ''}${e.rad ? ' — contaminado por radiação' : ''} · clique para pegar`;
      d.innerHTML = `<span class="ic">${this._icon(e.id)}</span>${e.n > 1 ? `<b class="q">${e.n}</b>` : ''}${e.rad ? '<i class="rb">☢</i>' : ''}`;
      if (e.src === 'jack') { d.classList.add('jackOn'); d.title = `Macaco embaixo do ${VEHMOD.vName(e.v)} — botão direito: Finalizar serviço`; d.innerHTML += '<i class="jk">🔧</i>'; const menu = (ev) => { ev && ev.preventDefault(); this.itemMenu(d, `Macaco — ${VEHMOD.vName(e.v)}`, [['🔧 Finalizar serviço', () => g.finishJack(e.v)]]); }; d.oncontextmenu = menu; d.onclick = menu; }
      else { this._dragNear(d, () => L[i]); d.onclick = () => { if (this._justDragged) return; const e = L[i]; g.clickNear(e); this.click(); this.refresh(); }; /* clique: vai para o inventário; sem espaço, fica na mão (nunca some) */ d.oncontextmenu = (ev) => { ev.preventDefault(); const e = L[i]; if (e.src === 'drop' || e.src === 'trunk') return this.ctxMenu(ev, g.groundActions(e)); this.itemMenu(d, it.name, [['✋ Pegar', () => g.clickNear(L[i])]]); } }
      grid.appendChild(d); });
    box.appendChild(grid); const all = box.querySelector('.nearAll'); if (all) all.onclick = () => { for (const e of g.nearLoot()) g.takeNear(e, true); g.audio.play('pickup'); this.refresh(); };
  }
  renderInv() {
    const g = this.game, inv = g.inv, C = 46;
    // boneco com os espaços de roupa ao redor (chapéu, camisa, colete, luvas, calça, sapatos) + R.A.T, mochila, mão e 2 armas nas costas
    const ec = $('equipCol'); ec.innerHTML = '<div class="eqhead">🎒 <b>Equipar</b></div>'; const doll = document.createElement('div'); doll.className = 'eqgrid2';
    const SN = { hat: ['Cabeça', '⛑'], shirt: ['Blusa', '🧥'], vest: ['Colete', '🦺'], gloves: ['Luva', '🧤'], pants: ['Calças', '👖'], shoes: ['Sapato', '🥾'], suit: ['Roupa RAT', '☣'], back: ['Mochila', '🎒'], hand: ['Mão', '✋'], backA: ['Ombro Direito', '+'], backB: ['Ombro Esquerdo', '+'] };
    const eslot = (k) => { const id = g.equip[k]; const d = document.createElement('div'); d.className = 'eqs eq2' + (id ? ' on' : '') + (k === 'suit' && id ? ' rat' : '') + (k === 'hand' ? ' handbig' : ''); d.dataset.eq = k;
      const it = id && ITEMS[id]; const max = it && it.dur, cur = g.equip.dur && g.equip.dur[k]; const durBar = k === 'hat' && id === 'nvg' ? `<div class="dur nv"><i style="width:${Math.max(0, Math.min(100, (g.equip.nvgCell || 0) / 9))}%"></i></div>` : max && max < 9000 && cur !== undefined ? `<div class="dur"><i style="width:${Math.max(0, Math.min(100, cur / max * 100)).toFixed(0)}%"></i></div>` : '';
      d.innerHTML = id ? `<small>${SN[k][0]}</small><div class="ic">${this._icon(id)}</div>${durBar}` : (k === 'backA' || k === 'backB') ? `<small>${SN[k][0]}</small><div class="ic plus">+</div>` : `<div class="ghostic">${SN[k][1]}</div><span class="eqname">${SN[k][0]}</span>`; /* vazio: desenho transparente e o nome no meio */ d.title = id ? `${it.name}${it.pockets ? ` · ${it.pockets[0] * it.pockets[1]} bolsos` : ''}${it.armor ? ` · proteção ${Math.round(it.armor * 100)}%` : ''} — ${k === 'backA' || k === 'backB' ? 'clique: segurar na mão · clique direito: guardar no inventário' : k === 'hand' ? 'clique para guardar' : 'clique para tirar'}` : `${SN[k][0]}: vazio`;
      if (id) { d.onclick = () => { if (k === 'backA' || k === 'backB') { g.equip.hand = g.equip.hand === id ? null : id; g.audio.play('pickup'); } else g.unequip(k); this.refresh(); }; d.oncontextmenu = (e) => { e.preventDefault(); if (k === 'hat' && id === 'nvg') return this.askRemoveCell(); if (GUNS[id] && ITEMS[id].tool === 'gun') return this.ctxMenu(e, [['🔧 Verificar', () => this.gunCheck(id)], [k === 'hand' ? 'Guardar da mão' : 'Guardar no inventário', () => g.unequip(k)]]); g.unequip(k); this.refresh(); }; }
      if (id && k !== 'hand') d.onpointerdown = (e0) => { if (e0.button !== 0) return; const sx = e0.clientX, sy = e0.clientY; let ghost = null; /* segurar e arrastar: costas, roupa e mochila */
        const mv = (ev) => { if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 6) { ghost = d.cloneNode(true); ghost.classList.add('ghost', 'gghost'); ghost.style.position = 'fixed'; ghost.style.pointerEvents = 'none'; ghost.style.zIndex = 99999; ghost.style.width = d.offsetWidth + 'px'; document.body.appendChild(ghost); } if (ghost) { ghost.style.left = ev.clientX - 28 + 'px'; ghost.style.top = ev.clientY - 28 + 'px'; } };
        const up = (ev) => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); if (!ghost) return; ghost.remove(); this._justDragged = true; setTimeout(() => { this._justDragged = false; }, 50); d.onclick = null;
          const tgt = document.elementFromPoint(ev.clientX, ev.clientY); const eq = tgt && tgt.closest('.eqs'); const panel = tgt && tgt.closest('#invPanel, .panel');
          if (eq && eq.dataset.eq && eq.dataset.eq !== k && (k === 'backA' || k === 'backB') && (eq.dataset.eq === 'backA' || eq.dataset.eq === 'backB')) { const o = eq.dataset.eq; [g.equip[k], g.equip[o]] = [g.equip[o], g.equip[k]]; g.audio.play('pickup'); }
          else if (eq && eq.dataset.eq === 'hand' && (k === 'backA' || k === 'backB')) { g.equip.hand = id; g.audio.play('pickup'); }
          else if ((!panel && (!tgt || tgt.id === 'gl' || tgt === document.body)) || (tgt && tgt.closest('#invNear'))) { const before = g.inv.count(id); g.unequip(k); if (g.inv.count(id) > before) { const i = g.inv.slots.findIndex((q) => q && q.id === id); if (i >= 0) g.dropFromSlot(i, 1); } }
          else g.unequip(k); this.refresh(); };
        window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); };
      if ((CLOTH_SLOTS.includes(k) || k === 'back') && g.equip.suit) d.classList.add('off'); doll.appendChild(d); };
    doll.innerHTML = ''; eslot('hat'); eslot('vest'); eslot('shirt'); eslot('back'); eslot('pants'); eslot('suit'); eslot('shoes'); eslot('gloves'); ec.appendChild(doll);
    { const hh = document.createElement('div'); hh.className = 'eqhead'; hh.innerHTML = '✋ <b>Mão</b>'; ec.appendChild(hh); const hw = document.createElement('div'); hw.className = 'eqhand'; ec.appendChild(hw); const save = doll; const tmp = document.createElement('div'); /* reaproveita eslot */
      const put = (k, box) => { const before = save.children.length; eslot(k); const el = save.children[before]; box.appendChild(el); }; put('hand', hw); const sh = document.createElement('div'); sh.className = 'eqshoulders'; ec.appendChild(sh); put('backA', sh); put('backB', sh); }
    if (g.equip.handPack) { const hp = g.equip.handPack, n = g.handPackItems().length; const bx = document.createElement('div'); bx.className = 'handpack';
      bx.innerHTML = `<div class="hpt">✋ <b>${ITEMS[hp.id].name}</b> na mão${n ? ` · ${n} ite${n > 1 ? 'ns' : 'm'} dentro` : ' · vazia'}</div>`;
      const btn = (t, fn, dis) => { const b = document.createElement('button'); b.className = 'itb'; b.textContent = t; if (dis) { b.disabled = true; b.title = dis; } b.onclick = () => { fn(); this.click(); this.refresh(); }; bx.appendChild(b); };
      btn('🎒 Vestir nas costas', () => g.handPackToBack(), g.equip.back ? 'Já tem mochila nas costas' : ''); btn('⬇ Largar no chão', () => g.dropHandPack()); btn('📥 Guardar no inventário', () => g.handPackToInv(), n ? 'Com coisas dentro só vai pro chão, pras costas ou pra um carro' : '');
      ec.appendChild(bx); }
    { const av = g.armorVal(), wv = g.warmVal(); const p2 = document.createElement('div'); p2.className = 'muted dollinfo'; p2.textContent = `Proteção ${Math.round(av * 100)}% · Aquecimento ${wv.toFixed(1)}`; ec.appendChild(p2); }
    // barra rápida
    const hb = $('invHotbar'); hb.innerHTML = '';
    g.syncQuick && g.syncQuick(); g.quick.forEach((id, k) => { const d = document.createElement('div'); d.className = 'slot qs' + (id && g.equip.hand === id ? ' eq' : '') + (k === 2 || k === 3 ? ' gapL' : ''); d.dataset.quick = k; const n = id ? g.countAll(id) : 0;
      d.innerHTML = `<span class="k">${k + 1}</span>` + (id ? `${this._icon(id)}<span class="q">${n > 1 ? n : n === 0 ? '0' : ''}</span>` : ''); if (id && !n) d.classList.add('empty'); d.title = id ? ITEMS[id].name + ' (clique para desassociar)' : (k < 2 ? 'Arma grande (fuzil, escopeta, machado, picareta…)' : k === 2 ? 'Pistola ou faca' : 'Outros itens');
      d.onclick = () => { if (id) { g.unquick(k); g.audio.play('ui'); this.renderInv(); } }; if (id) d.title = `${ITEMS[id].name} — clique para devolver ao inventário`; hb.appendChild(d); });
    // grades
    const box = $('invGrids'); box.innerHTML = ''; this.multi = this.multi || new Set();
    { const tb = document.createElement('div'); tb.className = 'invtools'; const nSel = this.multi.size;
      tb.innerHTML = `<button class="itb" data-a="org" title="O — organizar tudo">O</button><span class="muted">${nSel ? `${nSel} selecionado(s) · SHIFT+clique seleciona` : 'SHIFT+clique seleciona vários · arraste para fora para largar'}</span><button class="itb drop" data-a="drop" title="Largar ${nSel ? 'os selecionados' : 'tudo'} no chão">⬇</button>`;
      tb.querySelector('[data-a=org]').onclick = () => { const o = g.inv.organize(); if (o.length) g.dropNear(o.map((e) => [e.id, e.qty])); this.multi.clear(); g.audio.play('ui'); this.renderInv(); };
      tb.querySelector('[data-a=drop]').onclick = (ev) => { const btn = ev.currentTarget; if (!btn.classList.contains('arm')) { btn.classList.add('arm'); btn.textContent = 'Confirmar ⬇'; setTimeout(() => { btn.classList.remove('arm'); btn.textContent = '⬇'; }, 2500); return; } this.dropMany(); };
      box.appendChild(tb); }
    inv.conts.forEach((c, ci) => { if (c.belt) return; const wrap = document.createElement('div'); wrap.className = 'gwrap'; wrap.innerHTML = `<h3 class="hbtitle">${c.name} <span class="muted">${c.w}×${c.h}</span></h3>`;
      const gr = document.createElement('div'); gr.className = 'igrid'; gr.style.width = c.w * C + 'px'; gr.style.height = c.h * C + 'px'; gr.dataset.cont = ci; gr.style.setProperty('--c', C + 'px');
      for (const [i, e] of inv.items.entries()) { if (e.c !== ci) continue; const [w, h] = inv.dims(e); const el = document.createElement('div'); el.className = 'gitem' + (this.sel === i ? ' sel' : '') + (e.rad ? ' rad' : '') + (g.equip.hand === e.id ? ' eq' : '');
        el.style.left = e.x * C + 'px'; el.style.top = e.y * C + 'px'; el.style.width = w * C - 2 + 'px'; el.style.height = h * C - 2 + 'px'; el.dataset.idx = i;
        el.innerHTML = `<div class="gimg${e.rot ? ' rot' : ''}" style="--w:${w * C}px;--h:${h * C}px">${this._icon(e.id)}</div><span class="q">${e.qty > 1 ? e.qty : ''}</span>${e.rad ? '<span class="radb">☢</span>' : ''}`;
        el.title = ITEMS[e.id].name + (e.rad ? ' — contaminado por radiação' : ''); if (this.multi.has(i)) el.classList.add('msel'); el.onclick = (ev) => { if (ev.shiftKey) { if (this.multi.has(i)) this.multi.delete(i); else this.multi.add(i); this.renderInv(); return; } if (!this._justDragged) { const I0 = ITEMS[e.id]; if (I0.type === 'backpack' && g.betterPack(e.id)) { g.equipFromSlot(i); this.sel = null; this.refresh(); return; } if (BATT[e.id]) this.cellMenu(i); else if (I0.fish) this.fishMenu(i); else if (I0.type === 'clothing' && I0.slot) this.clothMenu(i); else { this.sel = i; this.renderInv(); const el2 = this._slotElAt(i); if (el2) this.openItemMenu(el2, i); return; } } this.sel = this.sel === i ? null : i; this.renderInv(); }; el.dataset.si = i; el.oncontextmenu = (ev) => { ev.preventDefault(); this.sel = i; this.renderInv(); const el2 = this._slotElAt(i); if (el2) this.openItemMenu(el2, i); }; this._dragItem(el, i); gr.appendChild(el); }
      wrap.appendChild(gr); box.appendChild(wrap); });
    { const kg = g.carryKg ?? inv.kg(); $('invCap').classList.toggle('heavy', kg > (g.carryCap ? g.carryCap() : CARRY_KG)); } { const el = $('invKg'); if (el) { const kg = g.carryKg ?? inv.kg(), cap = g.carryCap ? g.carryCap() : CARRY_KG; el.textContent = `⚖ ${kg.toFixed(1)} / ${cap.toFixed(1)}`; el.classList.toggle('heavy', kg > cap); } }
    $('invCap').textContent = `Peso: ${(g.carryKg ?? inv.kg()).toFixed(1)} kg${(g.carryKg ?? 0) > (g.carryCap ? g.carryCap() : CARRY_KG) ? ' (muito pesado: você fica mais lento)' : ` / ${(g.carryCap ? g.carryCap() : CARRY_KG).toFixed(0)} kg sem perder velocidade`} · Ocupado: ${inv.used()}/${inv.size} células${inv.contaminated() ? ` · ☢ ${inv.contaminated()} item(ns) contaminado(s): lave num rio com sabonete líquido` : ''} · arraste para mover · ESPAÇO (ou R) gira ao arrastar`;
    this.renderNear(); if (this._gc) this._renderGunCheck();
    const det = $('invDetail'); const s = this.sel !== null ? inv.slots[this.sel] : null;
    if (!s) { det.innerHTML = '<p class="muted">Clique num item para ver as ações. Arraste itens dentro da grade para organizar, ou para a barra rápida (1–6) para usar pela tecla.</p>'; return; }
    const it = ITEMS[s.id]; const idx = this.sel; const [w, h] = inv.dims(s);
    det.innerHTML = `<div class="dico">${this._icon(s.id)}</div><h3>${it.name}</h3><p>${it.desc}</p><p class="muted">Quantidade: ${s.qty} · ocupa ${w}×${h}${s.rad ? ' · <b class="radt">☢ contaminado</b>' : ''}</p><div class="acts"></div>`;
    const acts = det.querySelector('.acts'); const add = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { fn(); this.refresh(); }; acts.appendChild(b); };
    for (const [label, fn] of this.itemActions(idx)) add(label, fn);
  }
  // ações de um item do inventário (painel de detalhes, menu ao lado do item e botão direito)
  itemActions(idx) { const g = this.game, inv = g.inv, s = inv.slots[idx]; if (!s) return []; const it = ITEMS[s.id]; const out = []; const add = (label, fn) => out.push([label, fn]);
    if (it.type === 'food') add('🍽 Consumir (comer)', () => g.consume(idx)); if (it.type === 'drink') add('💧 Consumir (beber)', () => g.consume(idx)); if (it.type === 'medical') add(it.pill ? '💊 Usar (tomar comprimido)' : it.bottle ? '💊 Usar (tomar remédio)' : '🩹 Usar', () => g.consume(idx));
    if (/^maleta_/.test(s.id) && g.plant) add(it.maletaS ? '💼 Ver a maleta selada' : '🧳 Abrir a maleta (colocar urânio / travar)', () => g.plant.openMaleta(idx));
    if (it.type === 'tool') add(g.equip.hand === s.id ? '✋ Guardar da mão' : '✋ Usar (pegar na mão)', () => (g.equip.hand === s.id ? g.unequip('hand') : g.equipFromSlot(idx)));
    if (it.install) add(it.install === 'door' ? 'Colocar porta (mirar no vão)' : 'Colocar janela (mirar no buraco)', () => { this.closePanels(true); g.startInstall(it.install, s.id); g.onPanelClosed(); });
    if (it.place && PIECES[it.place]) add(`Posicionar ${PIECES[it.place].name.toLowerCase()}`, () => { if (!g.inv.has(PIECES[it.place].cost)) return this.toast(`Precisa de: ${Object.entries(PIECES[it.place].cost).map(([k, n]) => n + '× ' + ITEMS[k].name).join(', ')}`, 'warn'); this.closePanels(true); g.build.start(it.place); g.onPanelClosed(); });
    if (it.slot || it.type === 'backpack' || it.type === 'suit') add(it.type === 'backpack' ? '🎒 Usar (equipar mochila)' : '👕 Usar (vestir)', () => g.equipFromSlot(idx)); if (it.type === 'backpack' && g.isPack(s.id) && !g.equip.handPack) add('✋ Carregar na mão', () => g.carryFromSlot(idx)); if (LARGE.has(s.id)) add('Pôr nas costas', () => g.invToBack(idx, !g.equip.backA ? 'backA' : 'backB')); if (it.type === 'attachment' && g.equip.hand && fits(g.equip.hand, s.id)) add('Encaixar na arma da mão', () => g.attachItem(idx)); if (GUNS[s.id] && it.tool === 'gun') add('🔧 Verificar', () => this.gunCheck(s.id));
    if (s.id === 'nvg') { if (g.equip.nvgCell != null) add('Tirar bateria', () => this.askRemoveCell()); }
    if (s.id === 'flashlight') { if (g.equip.lampCell != null) add(`Tirar bateria (${Math.round(g.equip.lampCell / (BATT[g.equip.lampCellT] || 900) * 100)}%)`, () => g.removeCell('flashlight')); else add('Colocar bateria', () => { const k = g.inv.slots.findIndex((e) => e && BATT[e.id]); if (k < 0) return this.toast('Você não tem bateria', 'warn'); this.cellMenu(k); }); }
    if (s.id === 'repairkit') add('🧰 Usar (consertar o que está vestindo)', () => g.useRepairKit());
    if (it.fish) add(`🔪 Tirar ${it.fish} filé${it.fish > 1 ? 's' : ''}`, () => g.fillet(idx));
    if (it.type === 'book') add(g.skills.has(it.skill) ? '📖 Ler (já sabe)' : '📖 Ler', () => g.readBook(idx));
    if (BATT[s.id] && g.cellTargets().length) add('Colocar num aparelho', () => this.cellMenu(idx));
    if (['tool', 'food', 'drink', 'medical'].includes(it.type)) add(g.quick.includes(s.id) ? `Na barra (tecla ${g.quick.indexOf(s.id) + 1})` : 'Pôr na barra rápida', () => g.bindQuick(s.id));
    add('🔍 Examinar', () => this.examine(idx)); add(s.qty > 1 ? '⬇ Descartar 1' : '⬇ Descartar', () => { g.dropFromSlot(idx, 1); this.sel = null; }); if (s.qty > 1) { add('⬇ Descartar qtd…', () => this.dropQty(idx)); add('⬇ Descartar tudo', () => { g.dropFromSlot(idx, s.qty); this.sel = null; }); }
    if (s.qty > 1) add('Dividir', () => { if (!inv.split(idx)) this.toast('Sem espaço para dividir', 'warn'); });
      return out; }

  // larga no chão os itens selecionados (SHIFT) ou, sem seleção, tudo
  dropMany() { const g = this.game; const idx = this.multi && this.multi.size ? [...this.multi] : g.inv.items.map((_, k) => k); const list = idx.map((k) => g.inv.items[k]).filter(Boolean);
    for (const e of list) { const k = g.inv.items.indexOf(e); if (k >= 0) g.dropFromSlot(k, e.qty); } this.multi.clear(); this.sel = null; g.audio.play('drop'); this.refresh(); }
  // arrastar item na grade (com R para girar) ou para a barra rápida / equipamento
  _dragItem(el, i) {
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return; const g = this.game, inv = g.inv, e0 = inv.items[i]; if (!e0) return; const start = [e.clientX, e.clientY]; let ghost = null, rot = e0.rot ? 1 : 0; const C = 46;
      const r0 = el.getBoundingClientRect(); const off = [start[0] - r0.left, start[1] - r0.top];
      const key = (ev) => { if (ghost && (ev.key === 'r' || ev.key === 'R' || ev.code === 'Space')) { ev.preventDefault(); rot = rot ? 0 : 1; const [w, h] = itemSize(e0.id); const [ww, hh] = rot ? [h, w] : [w, h]; ghost.style.width = ww * C - 2 + 'px'; ghost.style.height = hh * C - 2 + 'px'; } };
      const move = (ev) => { if (!ghost && Math.hypot(ev.clientX - start[0], ev.clientY - start[1]) > 6) { ghost = el.cloneNode(true); ghost.classList.add('ghost', 'gghost'); document.body.appendChild(ghost); el.classList.add('dragging'); window.addEventListener('keydown', key); }
        if (ghost) { ghost.style.left = ev.clientX - Math.min(off[0], 20) + 'px'; ghost.style.top = ev.clientY - Math.min(off[1], 20) + 'px'; } };
      const up = (ev) => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('keydown', key);
        if (!ghost) return; ghost.remove(); el.classList.remove('dragging'); this._justDragged = true; setTimeout(() => (this._justDragged = false), 0);
        const t = document.elementFromPoint(ev.clientX, ev.clientY); const q = t && t.closest && t.closest('[data-quick]'), gr = t && t.closest && t.closest('[data-cont]'), eq = t && t.closest && t.closest('[data-eq]');
        const inPanel = t && t.closest && t.closest('#invPanel, #chestPanel, .imenu, .panel, #hotbar, #hud'); const overWorld = !t || t.id === 'gl' || t === document.body || t === document.documentElement; /* só descarta soltando em cima do mundo (nunca sumir sem querer) */
        if (q) { if (g.bindQuick(e0.id, +q.dataset.quick, i)) g.audio.play('ui'); }
        else if (BATT[e0.id] && ((eq && eq.dataset.eq === 'hand' && g.equip.hand === 'flashlight') || (t.closest('.gitem') && inv.items[+t.closest('.gitem').dataset.idx]?.id === 'flashlight'))) { if (g.attachCell(i, 'flashlight')) g.audio.play('ui'); } /* bateria arrastada em cima da lanterna */
        else if (BATT[e0.id] && ((eq && eq.dataset.eq === 'hat' && g.equip.hat === 'nvg') || (t.closest('.gitem') && inv.items[+t.closest('.gitem').dataset.idx]?.id === 'nvg'))) this.askAttachCell(i);
        else if (eq) { const k = eq.dataset.eq, it0 = ITEMS[e0.id], ty = it0.type; if (k === 'backA' || k === 'backB') { g.invToBack(i, k); g.syncQuick(); } else if (k === 'hand') g.takeToHand(i); else if (k === 'suit' && e0.id === 'charcoal_pills' && g.equip.suit) g.chargeSuit(i); else if ( (it0.slot && it0.slot === k) || (k === 'back' && ty === 'backpack') || (k === 'suit' && ty === 'suit')) g.equipFromSlot(i); else this.toast('Esse item não vai nesse espaço', 'warn'); }
        else if (!inPanel && overWorld) { if (this.multi.has(i) && this.multi.size > 1) this.dropMany(); else { g.dropFromSlot(i, e0.qty); this.multi.clear(); } this.sel = null; }
        else if (gr) { const rc = gr.getBoundingClientRect(); const x = Math.floor((ev.clientX - Math.min(off[0], 20) - rc.left + C / 2) / C), y = Math.floor((ev.clientY - Math.min(off[1], 20) - rc.top + C / 2) / C);
          if (inv.moveTo(i, +gr.dataset.cont, x, y, rot)) { g.audio.play('ui'); this.sel = null; } else this.toast('Não cabe aí', 'warn'); }
        this.renderInv(); };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    });
    el.addEventListener('click', (e) => { if (this._justDragged) e.stopImmediatePropagation(); }, true);
  }
  renderCraft() {
    const g = this.game, list = $('craftList'); list.innerHTML = '';
    // cada bancada fabrica só a lista dela; sem bancada perto, aqui só dá para construir as estações
    const near = this.craftAt ? g.nearBench(this.craftAt) : null; /* receitas da bancada só aparecem abrindo a bancada (E nela), nunca pelo TAB */ const st = near ? near.type : null; const BD = st ? PIECES[st] : null;
    const head = (t) => { const h = document.createElement('div'); h.className = 'craftHead'; h.textContent = t; list.appendChild(h); };
    const note = (t) => { const n = document.createElement('div'); n.className = 'muted craftNote'; n.innerHTML = t; list.appendChild(n); };
    const sk = BD ? (Object.values(BENCH_TIER).find((v) => v[0] === st) || [])[2] : null; const lvOf = (k) => (g.skills.has(k + '3') ? 3 : g.skills.has(k + '2') ? 2 : g.skills.has(k) ? 1 : 0);
    $('craftStation').innerHTML = BD ? `${BD.icon} <b>${BD.name}</b> · livros de ${g.skillName(sk)} lidos: <b>nível ${lvOf(sk)} de 3</b> (cada nível libera mais receitas)` : 'Para fabricar, chegue perto de uma bancada e aperte E nela (as receitas de cada bancada só aparecem lá)';
    if (!BD) {
      note('Na mão dá para fazer as ferramentas de pedra e o básico. O resto é feito nas bancadas: construa uma (a <b>comum</b> e a de <b>carpintaria</b> não precisam de Territoritek) e aperte E nela.');
      head('Fabricar na mão (sem bancada)');
      for (const r of RECIPES.filter((q) => !q.station).sort((a, b) => (g.inv.has(b.cost) - g.inv.has(a.cost)) || ITEMS[a.out].name.localeCompare(ITEMS[b.out].name, 'pt'))) { /* o que já dá para fazer vem primeiro */ const it = ITEMS[r.out]; const can = g.inv.has(r.cost); const d = document.createElement('div'); d.className = 'recipe';
        d.innerHTML = `<div class="ic">${this._icon(r.out)}</div><div><div class="nm">${it.name}${r.n > 1 ? ` ×${r.n}` : ''}</div><div class="muted">${it.desc || ''}</div><div class="cost">${costText(r.cost, g.inv)}</div></div>`;
        const b = document.createElement('button'); b.textContent = 'Fabricar'; b.disabled = !can; b.dataset.recipe = r.id; b.onclick = () => { g.craft(r); this.refresh(); }; d.appendChild(b); list.appendChild(d); }
      head('Estações (posicionar no chão)');
      for (const type of [...HAND_PIECES_UI].sort((a, b) => { const ok = (t) => { const pc = PIECES[t]; if (!pc) return 0; const hc = HAND_COST[t]; return (hc ? true : g.hasSkillFor(t)) && g.inv.has(hc || pc.cost) ? 1 : 0; }; return (ok(b) - ok(a)) || ((PIECES[a] || {}).name || '').localeCompare((PIECES[b] || {}).name || '', 'pt'); })) { const pc = PIECES[type]; if (!pc) continue; const hc = HAND_COST[type], cost = hc || pc.cost; const skOk = hc ? true : g.hasSkillFor(type); const can = skOk && g.inv.has(cost); const el = document.createElement('div'); el.className = 'recipe' + (skOk ? '' : ' locked noskill');
        el.innerHTML = `<div class="ic">${pc.img ? `<img class="iimg" src="assets/icons/${pc.img}.png" alt="">` : pc.icon}</div><div><div class="nm">${pc.name}</div><div class="muted">${pc.desc}${!skOk ? ` <span class="lk">🔒 ${g.skillName(SKILL_OF[type])}</span>` : ''}</div><div class="cost">${costText(cost, g.inv)}</div></div>`;
        const b = document.createElement('button'); b.textContent = 'Construir'; b.disabled = !can; b.dataset.piece = type; b.onclick = () => { this.closePanels(true); g.build.start(type, 0, hc || null); g.onPanelClosed(); }; el.appendChild(b); list.appendChild(el); }
      return; }
    const q0 = (this._craftQ || '').trim(), norm = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    { const sb = document.createElement('div'); sb.className = 'craftSearch'; sb.style.cssText = 'display:flex;align-items:center;gap:6px;margin:4px 0 8px'; sb.innerHTML = '<span style="font-size:17px">🔍</span><input id="craftQ" placeholder="Pesquisar item pelo nome" style="flex:1;padding:6px 8px;font-size:14px;border-radius:6px;border:1px solid #556;background:#1c1f24;color:#eee">'; list.appendChild(sb);
      const inp = sb.querySelector('input'); inp.value = this._craftQ || ''; inp.oninput = () => { this._craftQ = inp.value; const pos = inp.selectionStart; this.renderCraft(); const ni = $('craftQ'); if (ni) { ni.focus(); try { ni.setSelectionRange(pos, pos); } catch (e) { /* */ } } };
      inp.onkeydown = (e) => { if (e.key !== 'Escape') e.stopPropagation(); }; inp.onkeyup = (e) => e.stopPropagation(); }
    /* itens em ordem alfabética; a lupa filtra pelo nome (sem ligar para acento) */
    const mine = RECIPES.filter((r) => r.station === st && (!q0 || norm(ITEMS[r.out].name).includes(norm(q0)))).sort((a, b) => ITEMS[a.out].name.localeCompare(ITEMS[b.out].name, 'pt')); if (q0 && !mine.length) note(`Nenhum item com “${q0}” nesta bancada.`); const tierOf = (r) => (BENCH_TIER[r.id] || [0, 0])[1];
    for (const lv of [0, 1, 2, 3]) { const okR = (r) => (g.hasSkillFor(r.id) && g.inv.has(r.cost)) ? 1 : 0; const rs = mine.filter((r) => tierOf(r) === lv).sort((a, b) => okR(b) - okR(a)); /* o que já dá para fazer vem primeiro (sort estável mantém a ordem alfabética) */ if (!rs.length) continue;
      const open = lv === 0 || lvOf(sk) >= lv; head(lv === 0 ? 'Básico (livre)' : `Nível ${lv} — ${open ? '✔ liberado' : `🔒 leia o Livro de ${g.skillName(sk)} Nv. ${lv}`}`);
      for (const r of rs) { const it = ITEMS[r.out]; const skOk = g.hasSkillFor(r.id); const can = skOk && g.inv.has(r.cost);
        const d = document.createElement('div'); d.className = 'recipe' + (skOk ? '' : ' locked noskill');
        d.innerHTML = `<div class="ic">${this._icon(r.out)}</div><div><div class="nm">${it.name}${r.n > 1 ? ` ×${r.n}` : ''}</div><div class="muted">${it.desc || ''}</div>${skOk ? '' : `<div class="lk">🔒 Precisa ler o Livro de ${g.skillName(SKILL_OF[r.id])}</div>`}<div class="cost">${costText(r.cost, g.inv)}</div></div>`;
        const b = document.createElement('button'); b.textContent = skOk ? 'Fabricar' : '🔒'; b.disabled = !can; b.dataset.recipe = r.id; b.onclick = () => { g.craft(r); this.refresh(); }; d.appendChild(b); list.appendChild(d); } }
  }
  // menu do veículo: arraste as peças do inventário para os encaixes (pneus, motor, câmbio)
  renderVehicle() { const g = this.game, v = this.veh; if (!v) return; const VS = g.vehicles, VEH = VEHMOD; const T = VEH.VTYPES[v.type]; $('vehTitle').textContent = `${T.moto ? '🏍' : '🚗'} ${VEH.vName(v)}`;
    const body = $('vehBody'); const skill = g.skills.has('mecanica'); const slots = []; for (let i = 0; i < T.wheels; i++) slots.push({ key: 'wheels', i, item: T.tire, on: VS.wheelOn(v, i), flat: (v.flats || []).includes(i), label: T.moto ? (i ? 'Pneu traseiro' : 'Pneu dianteiro') : ['Pneu diant. esq.', 'Pneu diant. dir.', 'Pneu tras. esq.', 'Pneu tras. dir.'][i] });
    slots.push({ key: 'engine', item: T.engine, on: v.engine, label: T.moto ? 'Motor de moto' : 'Motor' }); slots.push({ key: 'gear', item: 'gearbox', on: v.gear, label: 'Câmbio (engrenagens)' }); slots.push({ key: 'bat', item: v.bat === 2 ? 'carbat_dead' : 'carbat', on: !!v.bat, label: v.bat === 2 ? 'Bateria (descarregada)' : 'Bateria' }); if (T.moto) slots.push({ key: 'bag', item: 'motobag', on: !!v.bag, label: 'Bolsa (150 de espaço)' }); const bd = v.bad || {}; for (const q of slots) q.bad = q.on && (q.key === 'engine' ? bd.engine : q.key === 'gear' ? bd.gear : q.i < (bd.flat || 0));
    const need = [...VS.missing(v), ...VS.damaged(v)]; const pct = Math.round(v.fuel / T.tank * 100);
    body.innerHTML = `<div class="vehwrap"><div><div class="vstat">${need.length ? `Faltam: <b>${need.join(', ')}</b>` : '<b class="ok">✔ Completo — finalize o serviço (TAB → botão direito no macaco), abasteça e aperte E para dirigir</b>'}</div>${v.jack ? '' : v.hoodOpen ? '<div class="lk">🔧 Capô aberto: dá para mexer no motor, câmbio e bateria. Pneus precisam do macaco.</div>' : '<div class="lk">🔧 Mire no capô e aperte E para abrir (motor, câmbio, bateria) · pneus: macaco na mão e E no carro</div>'}${v.bat === 2 ? '<div class="lk bad">🪫 Bateria descarregada — tire ela e carregue no carregador de baterias (ou troque por uma carregada)</div>' : ''}${VS.damaged(v).filter((x) => !x.startsWith('bateria')).length ? `<div class="lk bad">⚠ ${VS.damaged(v).filter((x) => !x.startsWith('bateria')).join(', ')} — consertar precisa da habilidade Mecânica${skill ? '' : ' (você não tem: leia o livro)'}</div>` : ''}
      <div class="vslots ${T.moto ? 'moto' : 'car'}">${slots.map((s, k) => `<div class="vslot ${s.on ? 'on' : ''} ${s.bad ? 'dmg' : ''} ${s.key}" data-vs="${k}" title="${s.label}${s.bad ? ' — danificado' : ''}"><div class="vi">${s.on ? this._icon(s.item) : '➕'}</div><small>${s.label}${s.bad ? ' ⚠' : ''}</small>${s.bad ? `<button class="vfix" data-fix="${k}">🔧 Consertar</button>` : ''}</div>`).join('')}</div>
      <div class="vfuel">⛽ Combustível: ${v.fuel.toFixed(1)} / ${T.tank} L<div class="fb"><i style="width:${pct}%"></i></div></div></div>
      <div><h3 class="hbtitle">Suas peças <span class="muted">— arraste até o encaixe (ou clique)</span></h3><div class="vparts"></div><p class="muted">Clique com o botão direito num encaixe preenchido para tirar a peça.</p></div></div>`;
    const parts = body.querySelector('.vparts'); const ids = [T.tire, ...(T.moto ? ['motobag'] : ['tire']), T.engine, 'gearbox', 'carbat', 'carbat_dead']; let any = false;
    for (const id of ids) { const n = g.inv.count(id); if (!n) continue; any = true; const d = document.createElement('div'); d.className = 'vpart'; d.dataset.id = id; d.innerHTML = `<div class="vi">${ITEMS[id].icon}</div><div>${ITEMS[id].name}<br><span class="muted">× ${n}</span></div>`; parts.appendChild(d);
      d.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; const gh = d.cloneNode(true); gh.classList.add('vghost'); document.body.appendChild(gh); const mv = (ev) => { gh.style.left = ev.clientX - 30 + 'px'; gh.style.top = ev.clientY - 20 + 'px'; }; mv(e);
        const up = (ev) => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); gh.remove(); const t = document.elementFromPoint(ev.clientX, ev.clientY); const sl = t && t.closest && t.closest('[data-vs]');
          if (sl) this._vInstall(slots[+sl.dataset.vs], id); else if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 6) { const s = slots.find((q) => !q.on && (q.item === id || (id === 'tire' && q.key === 'wheels'))); if (s) this._vInstall(s, id); } };
        window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); }); }
    if (!any) parts.innerHTML = `<p class="muted">Você não tem peças para este veículo. Procure ${T.moto ? 'pneus de moto, motor de moto e câmbio' : 'pneus e motor'} em indústrias, carros abandonados, vilarejos, bases militares e na lojinha dos postos.</p>`;
    body.querySelectorAll('[data-fix]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); g.repairPart(v, slots[+b.dataset.fix]); this.renderVehicle(); }; });
    body.querySelectorAll('[data-vs]').forEach((el) => { const s = slots[+el.dataset.vs]; el.onclick = () => { if (s.on) return; if (g.inv.count(s.item)) this._vInstall(s, s.item); else if (s.key === 'wheels' && !T.moto && g.inv.count('tire')) this._vInstall(s, 'tire'); else if (s.key === 'bat' && g.inv.count('carbat_dead')) this._vInstall(s, 'carbat_dead'); };
      el.oncontextmenu = (e) => { e.preventDefault(); if (!s.on) return; if (!this._vCan(v, s)) return this.toast(s.key === 'wheels' ? '🛞 Para tirar pneu precisa do macaco embaixo do carro' : '🔧 Abra o capô (mire no capô e aperte E) ou use o macaco', 'warn'); if (g.inv.add(s.item, 1) < 1) return this.toast('Inventário cheio', 'warn'); if (s.key === 'bag' && (v.trunk || []).some(Boolean)) { g.inv.remove(s.item, 1); return this.toast('Esvazie a bolsa antes de tirar', 'warn'); } if (s.key === 'wheels') { VS.ws(v)[s.i] = false; v.flats = (v.flats || []).filter((q) => q !== s.i); VS.syncWheels(v); } else if (s.key === 'bat') v.bat = 0; else v[s.key] = false; g.audio.play('cloth'); this.renderVehicle(); };
      // arrastar um pneu do carro para outro encaixe de pneu vazio (ex.: tirar da frente e pôr atrás)
      if (s.key === 'wheels' && s.on) el.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; const gh = el.cloneNode(true); gh.classList.add('vghost'); document.body.appendChild(gh); const mv = (ev) => { gh.style.left = ev.clientX - 30 + 'px'; gh.style.top = ev.clientY - 20 + 'px'; }; mv(e);
        const up = (ev) => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); gh.remove(); const t = document.elementFromPoint(ev.clientX, ev.clientY); const sl = t && t.closest && t.closest('[data-vs]'); if (!sl) return; const d = slots[+sl.dataset.vs]; if (!d || d === s || d.key !== 'wheels' || d.on) return;
          if (!v.jack) return this.toast('🔧 Coloque o macaco no carro antes de mudar os pneus de lugar', 'warn'); const W = VS.ws(v); W[s.i] = false; W[d.i] = true; if ((v.flats || []).includes(s.i)) v.flats = v.flats.map((q) => (q === s.i ? d.i : q)); VS.syncWheels(v); g.audio.play('craft'); this.toast(`🛞 Pneu passado de "${s.label}" para "${d.label}"`, 'ok'); this.renderVehicle(); };
        window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); }); }); }
  _vCan(v, s) { return !!v.jack || (!!v.hoodOpen && s.key !== 'wheels' && s.key !== 'bag'); } /* capô aberto: motor, câmbio e bateria; pneus só com o macaco */
  _vInstall(s, id) { const g = this.game, v = this.veh; if (!v || s.on) return; if (s.key === 'bat' && (id === 'carbat' || id === 'carbat_dead')) s = { ...s, item: id }; if (s.item !== id && !(id === 'tire' && s.key === 'wheels' && !VEHMOD.VTYPES[v.type].moto)) return this.toast(`Essa peça não vai nesse encaixe${s.key === 'wheels' ? ` (precisa de ${ITEMS[s.item].name})` : ''}`, 'warn'); if (!this._vCan(v, s)) return this.toast(s.key === 'wheels' ? '🛞 Para trocar pneu precisa do macaco embaixo do carro' : '🔧 Abra o capô (mire no capô e aperte E) ou use o macaco', 'warn');
    if (g.inv.count(id) < 1) return; g.inv.remove(id, 1); if (s.key === 'wheels') { g.vehicles.ws(v)[s.i] = true; g.vehicles.syncWheels(v); } else if (s.key === 'bat') v.bat = id === 'carbat' ? 1 : 2; else v[s.key] = true; g.audio.play('craft'); this.renderVehicle(); }
  // roda de opções do projeto/martelo
  radial(R) { const el = this._rdEl || (this._rdEl = $('radial')); if (!el) return; if (!R) { el.classList.add('hidden'); this._rdKey = null; return; } el.classList.remove('hidden');
    const key = R.kind + R.opts.map((o) => o.id + o.label).join('|'); if (this._rdKey !== key) { this._rdKey = key; el.querySelectorAll('.ro').forEach((n) => n.remove()); const n = R.opts.length, rr = n > 6 ? 165 : 130;
      R.opts.forEach((o, i) => { const a = i / n * Math.PI * 2; const d = document.createElement('div'); d.className = 'ro'; d.style.left = (220 + Math.sin(a) * rr) + 'px'; d.style.top = (220 - Math.cos(a) * rr) + 'px'; d.innerHTML = `<b>${o.icon}</b>${o.label}`; el.appendChild(d); }); }
    el.querySelectorAll('.ro').forEach((n, i) => n.classList.toggle('on', i === R.sel)); const o = R.opts[R.sel]; el.querySelector('.rc').innerHTML = o ? `${o.label}${o.sub ? `<small>${o.sub}</small>` : ''}` : (R.kind === 'build' ? 'Mova o mouse até a categoria e solte o botão' : R.kind === 'cat' ? `<b>${R.title || ''}</b><small>mova o mouse até a peça e clique · botão direito cancela</small>` : 'Mova o mouse e solte'); }
  // barra de força do arremesso: gradiente verde→amarelo→vermelho com o marcador preto; mostra o tempo do pino
  throwBar(pw, fuse, label) { const el = this._tbEl || (this._tbEl = $('throwBar')); if (!el) return; if (pw === null || pw === undefined) { if (!el.classList.contains('hidden')) el.classList.add('hidden'); return; }
    el.classList.remove('hidden'); el.querySelector('.tbm').style.left = (pw * 100).toFixed(1) + '%'; const z = pw < 1 / 3 ? 'Perto' : pw < 2 / 3 ? 'Médio' : 'Longe';
    el.querySelector('.tbl').textContent = label ? `${label} · ${z}` : `💣 ${Math.max(0, fuse).toFixed(1).replace('.', ',')} s · ${z}`; }
  fuelBars(o) { const el = $('fuelBars'); if (!o) { el.classList.add('hidden'); return; } el.classList.remove('hidden'); el.querySelector('.fbl').textContent = o.label; el.querySelector('.c').style.width = (o.canMax ? Math.min(100, o.can / o.canMax * 100) : 0) + '%'; el.querySelector('.cv').textContent = `${o.can.toFixed(1)}/${o.canMax} L`;
    el.querySelector('.t').style.width = Math.min(100, o.tank / o.tankMax * 100) + '%'; el.querySelector('.tv').textContent = `${o.tank.toFixed(1)} L`; el.querySelector('.tl').textContent = o.tankLabel; }
  // painel do veículo: velocímetro, combustível, estado (vida), pneus, faróis/freio/motor
  driveHud(v, T) { const el = $('driveHud'), g = this.game, VS = g.vehicles; el.classList.remove('hidden'); const kmh = Math.abs(v.speed) * 3.6, mx = T.max * 3.6; el.querySelector('.spd').textContent = Math.round(kmh);
    const f = Math.min(1, kmh / mx); $('dhArc').style.strokeDashoffset = (151 * (1 - f)).toFixed(1); $('dhArc').style.stroke = f > 0.85 ? '#ff6a3a' : f > 0.6 ? '#ffd040' : '#5ad05a'; $('dhNdl').style.transform = `rotate(${(-90 + f * 180).toFixed(1)}deg)`;
    const fb = el.querySelectorAll('.fb i'); fb[0].style.width = (v.fuel / T.tank * 100).toFixed(1) + '%'; el.querySelector('.fl').textContent = `${v.fuel.toFixed(1)} L`; const hp = VS.hp(v) / VS.hpMax(v); fb[1].style.width = (hp * 100).toFixed(0) + '%'; el.querySelector('.hpv').textContent = Math.round(hp * 100) + '%';
    const W = VS.ws(v), fl = v.flats || []; const tk = W.map((on, i) => `<span class="${on ? (fl.includes(i) ? 'flat' : 'on') : ''}" title="${['diant. esq.', 'diant. dir.', 'tras. esq.', 'tras. dir.'][i] || ''}"></span>`).join(''); const tr = el.querySelector('.tires'); const tH = '🛞 ' + tk; if (tr._h !== tH) { tr._h = tH; tr.innerHTML = tH; }
    const ind = el.querySelector('.ind'); const iH = `<span class="${v.lights ? 'on' : ''}">💡</span><span class="${g.input.down && g.input.down('Space') ? 'on' : ''}">🅿️</span><span class="${v.bat === 1 ? 'on' : ''}">🔋</span><span class="${v.glass && Object.keys(v.glass).length ? 'on' : ''}">🪟</span>`; if (ind._h !== iH) { ind._h = iH; ind.innerHTML = iH; }
    el.querySelector('.nm').textContent = g.player.fainted > 0 ? '💫 desmaiado…' : 'E sair · L faróis · H buzina · Espaço freio'; }
  renderSkills() { const g = this.game, box = $('skillList'); box.innerHTML = '';
    for (const s of SKILLS) { const lv = g.skills.has(s.id + '3') ? 3 : g.skills.has(s.id + '2') ? 2 : g.skills.has(s.id) ? 1 : 0;
      const rows = [1, 2, 3].map((n) => { const key = n === 1 ? s.id : s.id + n; const unl = [...RECIPES.filter((r) => SKILL_OF[r.id] === key).map((r) => ITEMS[r.out].name), ...Object.keys(PIECES).filter((k) => SKILL_OF[k] === key).map((k) => PIECES[k].name)]; return `<div class="unl">${lv >= n ? '✔' : '🔒'} <b>Nv. ${n}</b>: ${unl.length ? unl.join(', ') : '—'}</div>`; }).join('');
      const d = document.createElement('div'); d.className = 'skill' + (lv ? ' on' : ''); d.innerHTML = `<img class="bk" src="assets/icons/book_${s.id}.png" draggable="false" alt=""><div><div class="nm">${s.name} ${lv ? `<span class="ok">✔ nível ${lv} de 3</span>` : '<span class="lk">🔒 encontre o livro Nv. 1</span>'}</div><div class="muted">${s.desc}</div>${rows}<div class="where">📍 ${s.where} (Nv. 2 e 3 são mais raros)</div></div>`; box.appendChild(d); } }
  // anel de progresso: lendo (📖), cortando com maçarico (🔥), lavando (🧼), estripando (🔪), desmontando (🔧)…
  readProgress(p, label) { const el = $('readRing'); if (p === null || p === undefined) { el.classList.add('hidden'); return; } el.classList.remove('hidden'); el.querySelector('.rr').style.setProperty('--p', (p * 100).toFixed(1) + '%');
    const L = label || 'Lendo', ic = /^Cort/i.test(L) ? '🔥' : /lava/i.test(L) ? '🧼' : /^(Estrip|Picot)/i.test(L) ? '🔪' : /^(Desmont|Desvir)/i.test(L) ? '🔧' : label ? '⏳' : '📖';
    const inn = el.querySelector('.rrin'); if (inn && inn.textContent !== ic) inn.textContent = ic; el.querySelector('.rrtx').textContent = p >= 1 ? 'Concluído!' : `${L.replace(/…$/, '')}… ${Math.round(p * 100)}%`; }
  // "Verificar": a arma com os acessórios encaixados e os espaços de pente, mira e silenciador
  gunCheck(gid) { this._gc = gid; this._renderGunCheck(); }
  closeGunCheck() { this._gc = null; document.getElementById('gunCheck')?.remove(); }
  gunPreview(gid, cv) { const g = this.game, G = GUNS[gid]; const S = (G.look && G.look.scale) || 1; const parts = [[gunMesh(gid, { noMag: !g.hasMag(gid) }), null]]; const sc = g.attOf(gid, 'scope'), sl = g.attOf(gid, 'sil');
    if (sc) parts.push([scopeMesh(sc), mat4.compose(SCOPE_MOUNT[G.model] || [0, 0.13, 0.06], 0, S)]); const sm = sl && silMount(gid); if (sm) parts.push([silencerMesh(sl), mat4.compose(sm, 0, S)]);
    // enquadramento fixo por arma (com tudo encaixado), para a arma não "pular" de tamanho ao trocar acessórios
    this._gcFrame = this._gcFrame || {}; if (!this._gcFrame[gid]) { const full = [[gunMesh(gid), null]]; const sl0 = attSlots(gid); if (sl0.includes('scope')) full.push([scopeMesh((G.scopes || []).includes('scope8') ? 'scope8' : 'scope4'), mat4.compose(SCOPE_MOUNT[G.model] || [0, 0.13, 0.06], 0, S)]); if (sl0.includes('sil')) full.push([silencerMesh(G.model === 'pistol' ? 'sil_pistol' : G.model === 'sniper' ? 'sil_sniper_max' : 'sil_rifle_long'), mat4.compose(silMount(gid), 0, S)]); const f = meshIcon(mergeMeshes(full), { w: 8, h: 8 }); this._gcFrame[gid] = { frame: f.frame, axis: f.axis }; }
    const F = this._gcFrame[gid]; return meshIcon(mergeMeshes(parts), { canvas: cv, w: 480, h: 200, fit: 0.9, frame: F.frame, axis: F.axis }); }
  _renderGunCheck() { const g = this.game, gid = this._gc; if (!gid || !GUNS[gid] || g.countAll(gid) <= 0) return this.closeGunCheck(); let p = document.getElementById('gunCheck');
    if (!p) { p = document.createElement('div'); p.id = 'gunCheck'; p.className = 'panel gunCheck'; (document.getElementById('invPanel') || document.body).appendChild(p); }
    const slots = attSlots(gid), NM = { mag: ['Pente', 'mag'], scope: ['Mira', 'scope'], sil: ['Silenciador', 'sil'] };
    p.innerHTML = `<div class="gcHead"><h3>🔧 ${ITEMS[gid].name}</h3><button class="gcX" title="Fechar">✕</button></div><canvas class="gcView" width="480" height="200"></canvas>
      <div class="gcSlots">${slots.length ? slots.map((k) => { const a = g.attOf(gid, k); return `<div class="gcSlot${a ? ' on' : ''}" data-s="${k}" title="${a ? ITEMS[a].name + ' — clique para retirar' : NM[k][0] + ': vazio'}"><small>${NM[k][0]}</small><div class="ic">${a ? this._icon(a) : '<span class="muted">vazio</span>'}</div></div>`; }).join('') : '<p class="muted">Essa arma não tem espaços para acessórios.</p>'}</div>
      <div class="gcInv"></div><p class="muted gcHint">${slots.length ? 'Clique num acessório da mochila para encaixar; clique no espaço ocupado para tirar.' + (slots.includes('mag') ? ' Sem pente a arma não recarrega.' : '') : ''}</p>`;
    this.gunPreview(gid, p.querySelector('.gcView'));
    p.querySelector('.gcX').onclick = () => this.closeGunCheck();
    for (const el of p.querySelectorAll('.gcSlot.on')) el.onclick = () => { g.detachAtt(gid, el.dataset.s); this.refresh(); };
    const list = p.querySelector('.gcInv'); const seen = new Set(); g.inv.slots.forEach((e, i) => { if (!e || seen.has(e.id) || !fits(gid, e.id)) return; seen.add(e.id); const b = document.createElement('button'); b.className = 'gcItem'; b.title = `${ITEMS[e.id].name} — encaixar`; b.innerHTML = `${this._icon(e.id)}<span>${ITEMS[e.id].name}</span>`; b.onclick = () => { g.attachItem(i, gid); this.refresh(); }; list.appendChild(b); });
    if (slots.length && !seen.size) list.innerHTML = '<p class="muted">Nenhum acessório compatível na mochila.</p>'; }
  _slotElAt(i) { return document.querySelector(`#invPanel [data-si="${i}"]`); }
  openItemMenu(el, i) { const s = this.game.inv.slots[i]; if (!s) return; const it = ITEMS[s.id]; this.itemMenu(el, `${it.name}${s.qty > 1 ? ' ×' + s.qty : ''}${s.rad ? ' <b class="radt">☢</b>' : ''}</div><div class="imd">${(it.desc || '').slice(0, 160)}`, this.itemActions(i)); }
  // menu de opções preso ao lado do item (direita, ou esquerda se não couber); fecha ao clicar fora, Esc ou depois da ação
  itemMenu(anchor, title, entries) { this.closeItemMenu(); const m = document.createElement('div'); m.className = 'imenu'; m.innerHTML = `<div class="imt">${title}</div>`;
    for (const [label, fn] of entries) { const b = document.createElement('button'); b.innerHTML = label; b.onclick = (e) => { e.stopPropagation(); this.closeItemMenu(); fn(); this.refresh(); }; m.appendChild(b); }
    document.body.appendChild(m); const r = anchor.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight, mw = m.offsetWidth, mh = m.offsetHeight;
    let x = r.right + 6; if (x + mw > W - 4) x = r.left - mw - 6; if (x < 4) x = Math.max(4, Math.min(W - mw - 4, r.left)); let y = r.top; if (y + mh > H - 4) y = Math.max(4, H - mh - 4);
    m.style.left = x + 'px'; m.style.top = y + 'px'; anchor.classList.add('menuOn'); this._imenu = { m, anchor };
    setTimeout(() => { const off = (e) => { if (!this._imenu || this._imenu.m !== m) return window.removeEventListener('pointerdown', off, true); if (!m.contains(e.target)) { this.closeItemMenu(); window.removeEventListener('pointerdown', off, true); } }; window.addEventListener('pointerdown', off, true); }, 0); return m; }
  closeItemMenu() { if (this._imenu) { this._imenu.m.remove(); this._imenu.anchor.classList.remove('menuOn'); this._imenu = null; } }
  // examinar: mostra o item grande com a descrição, peso e tamanho
  examine(i) { const g = this.game, s = g.inv.slots[i]; if (!s) return; const it = ITEMS[s.id], [w, h] = g.inv.dims(s); document.querySelector('.askbox')?.remove(); const d = document.createElement('div'); d.className = 'askbox exam';
    d.innerHTML = `<div class="askin"><div class="exico">${this._icon(s.id)}</div><h3>${it.name}</h3><p>${it.desc || ''}</p><p class="muted">Quantidade: ${s.qty} · ocupa ${w}×${h}${s.rad ? ' · ☢ contaminado' : ''}</p><div class="acts"><button>Fechar</button></div></div>`;
    d.querySelector('button').onclick = () => d.remove(); d.onclick = (e) => { if (e.target === d) d.remove(); }; document.body.appendChild(d); }
  // descartar uma quantidade escolhida
  dropQty(i) { const g = this.game, s = g.inv.slots[i]; if (!s) return; document.querySelector('.askbox')?.remove(); const d = document.createElement('div'); d.className = 'askbox';
    d.innerHTML = `<div class="askin"><p>⬇ Descartar quanto de <b>${ITEMS[s.id].name}</b>?</p><div class="qrow"><input type="range" min="1" max="${s.qty}" value="${Math.max(1, Math.floor(s.qty / 2))}"><input type="number" class="codeIn" min="1" max="${s.qty}" value="${Math.max(1, Math.floor(s.qty / 2))}"></div><div class="acts"><button class="y">Descartar</button><button class="n">Cancelar</button></div></div>`;
    const [rg, nb] = d.querySelectorAll('input'); rg.oninput = () => { nb.value = rg.value; }; nb.oninput = () => { rg.value = nb.value; };
    d.querySelector('.y').onclick = () => { const n = Math.max(1, Math.min(s.qty, Math.floor(+nb.value || 1))); d.remove(); g.dropFromSlot(i, n); this.sel = null; this.refresh(); }; d.querySelector('.n').onclick = () => d.remove(); document.body.appendChild(d); }
  ctxMenu(ev, entries) { document.querySelector('.ctxm')?.remove(); const m = document.createElement('div'); m.className = 'ctxm'; m.style.left = ev.clientX + 'px'; m.style.top = ev.clientY + 'px';
    for (const [label, fn] of entries) { const b = document.createElement('button'); b.textContent = label; b.onclick = (e) => { e.stopPropagation(); m.remove(); fn(); this.refresh(); }; m.appendChild(b); }
    document.body.appendChild(m); setTimeout(() => window.addEventListener('pointerdown', function off(e) { if (!m.contains(e.target)) { m.remove(); window.removeEventListener('pointerdown', off, true); } }, true), 0); }
  renderEquip() { const g = this.game, box = $('equipSlots'); box.innerHTML = ''; const st = g.player.stats; const prot = g.equip.suit ? 'Protegido da névoa tóxica e da radiação (R.A.T).' : 'Sem proteção contra a névoa tóxica.';
    const arm = g.armorVal(); box.innerHTML = `<div class="eslot wide"><small>Proteção</small><div>${Math.round(arm * 100)}% de redução de dano</div><div class="muted">${prot}</div><div class="muted">Radiação no corpo: ${Math.round(st.rad || 0)}%</div></div>`; }
  // painel de aparelho elétrico: rede, conexões, fios e (na impressora) filamento e impressões
  renderPower(force) {
    const g = this.game, p = this.power; if (!p || !g.build.pieces.includes(p)) return this.closePanels(true); const PW = g.power; const net = PW.netOf(p); const d = p.data;
    const W = (x) => `${Math.round(x)} W`, kj = (x) => `${(x / 1000).toFixed(1)} kJ`;
    const K = PIECES[p.type].power; const bt = p.type === 'battery' ? p : K === 'use' ? PW.batteryOf(p) : K === 'hub' ? d.links.map((u) => PW.byUid(u)).find((o) => o && o.type === 'battery') : null;
    const pctMin = (w) => { const pc = w * 60 / BATT_CAP * 100; return `${pc.toFixed(pc < 10 ? 1 : 0)}% da bateria por minuto`; };
    const sig = JSON.stringify([p._work, d.full, d.links, Math.floor(d.level || 0), d.run, d.motor, d.filter, d.full, (d.pipes || []).length, g.inv.count('pump_motor'), g.inv.count('pump_filter'), p._st && p._st.msg, d.fuel && Math.floor(d.fuel * 10), d.on, g.jerryFuel && Math.floor(g.jerryFuel * 10), d.filament, d.tray, d.slots, d.on, d.job && Math.floor(d.job.t), bt && Math.floor(bt.data.charge / 900), bt && [Math.round(bt.gen || 0), bt.use], Math.round(p.out || 0), p.shade, g.inv.count('copperwire'), g.inv.count('filament'), g.inv.count('carbat_dead') + g.inv.count('nvcell_dead'), p.powered]);
    if (!force && sig === this._pwSig) return; this._pwSig = sig;
    if (p.type === 'wtank') { const lv = d.level || 0; $('powerTitle').textContent = '🛢️ Reservatório de água'; const src = g.build.pieces.filter((q) => q.type === 'pump' && q.data && q.data.run && g.pipes.status(q).tank === p).length;
      const body = $('powerBody'); body.innerHTML = `<div class="pwbox"><div>Água: <b>${Math.floor(lv)} / ${TANK_CAP} L</b> ${d.full ? '· <span class="ok">CHEIO (a bomba desligou)</span>' : src ? '· <span class="ok">enchendo pela bomba</span>' : '· <span class="muted">sem bomba enchendo agora</span>'}</div><div class="pbar"><i style="width:${(lv / TANK_CAP * 100).toFixed(1)}%"></i></div><div class="muted">Leve o cano da SAÍDA da bomba até a boca em cima do reservatório. Água filtrada: potável.</div><div class="acts"><button id="tkFill" ${lv >= 10 ? '' : 'disabled'}>💧 Encher garrafas (10 L cada)</button><button id="tkDrink" ${lv >= 2 ? '' : 'disabled'}>🥤 Beber</button></div></div>`;
      $('tkFill').onclick = () => { g.pipes.fillBottles(p); this.renderPower(true); }; $('tkDrink').onclick = () => { g.pipes.drink(p); this.renderPower(true); }; return; }
    $('powerTitle').textContent = `${PIECES[p.type].icon} ${PIECES[p.type].name}`;
    const batLine = (b) => `Bateria <b>${Math.round(b.data.charge / BATT_CAP * 100)}%</b> · entrando <b>${W(b.gen || 0)}</b> · saindo <b>${W(b.use || 0)}</b>`;
    let net0;
    if (K === 'gen') { const b = d.links.map((u) => PW.byUid(u)).find((o) => o && o.type === 'battery'); net0 = b ? `<span class="ok">Ligada na ENTRADA de uma bateria</span> · ${batLine(b)}` : '<span class="no">Desligada — puxe o fio de cobre até a ENTRADA (polo vermelho) de uma bateria de energia.</span>'; }
    else if (K === 'store') { const src = PW.sourcesOf(p), devs = PW.devicesOf(p); net0 = `<div><span style="color:#e05050">● ENTRADA</span> (fontes): ${src.length ? src.map((o) => `${PIECES[o.type].icon} ${PIECES[o.type].name} ${W(o.out || 0)}`).join(', ') : '<span class="no">nenhuma fonte ligada</span>'} <span class="muted">(máx 3)</span></div><div><span style="color:#30c050">● SAÍDA</span> (aparelhos): ${devs.length ? devs.map((o) => `${PIECES[o.type].icon} ${PIECES[o.type].name} ${W(PW.demand(o))} = ${pctMin(PW.demand(o))}`).join(', ') : '<span class="no">nada ligado</span>'} <span class="muted">(1 aparelho direto, ou um painel elétrico com até 3)</span></div><div>Saldo: <b>${W((p.gen || 0) - (p.use || 0))}</b></div>`; }
    else if (K === 'hub') { net0 = bt ? `<span class="ok">Ligado na SAÍDA de uma bateria</span> · ${batLine(bt)}` : '<span class="no">Sem bateria — ligue o painel na SAÍDA (polo verde) de uma bateria de energia.</span>'; const devs = d.links.map((u) => PW.byUid(u)).filter((o) => o && PIECES[o.type].power === 'use'); net0 += `<div>Aparelhos no painel: <b>${devs.length}/3</b>${devs.map((o) => `<div>• ${PIECES[o.type].icon} ${PIECES[o.type].name} — ${W(PW.demand(o))} (${pctMin(PW.demand(o))})</div>`).join('')}</div>`; }
    else net0 = bt ? `${p.powered ? '<span class="ok">Com energia</span>' : '<span class="no">Bateria vazia</span>'} · ${batLine(bt)} · este aparelho gasta <b>${W(USE_W[p.type] || 0)}</b> (${pctMin(USE_W[p.type] || 0)}) quando está funcionando` : '<span class="no">Sem energia — ligue na SAÍDA (polo verde) de uma bateria, direto ou por um painel elétrico.</span>';
    let h = `<div class="pwbox"><div>${net0}</div>`;
    if (K === 'gen') { const why = p.type === 'solar' && p.shade ? ' (na sombra — tire o que está tapando o sol)' : p.type === 'solar' && (p.out || 0) < 3 ? ' (sem sol agora)' : p.type === 'wind' && (p.out || 0) <= 0 ? ' (sem vento agora)' : p.type === 'waterwheel' && !d.water ? ' (fora da água)' : p.type === 'rod' ? ' — cada raio que cair nele carrega 25% da bateria' : ''; h += `<div>Produzindo agora: <b>${W(p.out || 0)}</b>${why}</div>`; }
    if (p.type === 'battery') h += `<div>Carga: <b>${Math.round(d.charge / BATT_CAP * 100)}%</b> (${(d.charge / 3600).toFixed(1)} de ${BATT_CAP / 3600} Wh)</div><div class="pbar"><i style="width:${(d.charge / BATT_CAP * 100).toFixed(1)}%"></i></div>`;
    if (p.type === 'generator') h += `<div>⛽ Combustível: <b>${(d.fuel || 0).toFixed(1)} L</b> (1 L a cada 4 min) ${d.on === false ? '· desligado' : ''}</div><div class="acts"><button id="pwGenFuel" ${g.inv.count('jerrycan') && g.jerryFuel > 0.1 ? '' : 'disabled'}>⛽ Abastecer com o galão (${(g.jerryFuel || 0).toFixed(1)} L)</button><button id="pwGenOn">${d.on === false ? '▶ Ligar' : '⏹ Desligar'}</button></div>`;
    if (p.type === 'ebutton') h += `<div class="muted">Botão: cada aperto (E) manda energia por um instante. Portão ou porta ligado nele abre/fecha a cada aperto.</div><div class="acts"><button id="pwBt">🔴 Apertar</button></div>`;
    if (p.type === 'eswitch') h += `<div>Estado: <b>${d.on === false ? '<span class="no">DESLIGADO</span>' : '<span class="ok">LIGADO</span>'}</div><div class="muted">Fio da SAÍDA da bateria (ou de um painel) até o interruptor; do interruptor até 3 aparelhos.</div><div class="acts"><button id="pwSw">${d.on === false ? '🔘 Ligar' : '🔘 Desligar'}</button></div>`;
    if (p.type === 'pump') { const st = g.pipes.status(p, true); const nIn = (d.pipes || []).filter((x) => x.side === 'in').length, nOut = (d.pipes || []).length - nIn;
      h += `<h3 class="hbtitle">Bomba d'água (${PUMP_W} W)</h3><div>${st.ok ? '<span class="ok">💧 Bombeando água para o reservatório</span>' : `<span class="no">⛔ ${st.msg}</span>`}</div>`;
      { const ends = nIn ? g.pipes.ends(p, 'in') : []; const wet = ends.length > 0 && ends.every((e) => g.pipes.inWater(e.p) === 1); const ok = (b) => (b ? 'pdok' : 'pdno');
        h += `<div class="pumpDiag"><div class="pd ${ok(wet)}"><b style="color:#4f4">⬅ ENTRADA</b><br><small>seta verde · motor</small><br>${nIn} cano(s)<br>${nIn ? (wet ? '💧 ponta na água ✓' : '✗ ponta fora da água') : '✗ sem cano'}</div><div class="pd pdbody">⛲ <b>BOMBA</b><br>⚙️ motor ${d.motor ? '✓' : '✗'} · 🧽 filtro ${d.filter ? '✓' : '✗'}<br>⚡ fio de cobre ${p.powered ? '✓ energia' : (d.links || []).length ? '✗ sem carga' : '✗ sem fio'}</div><div class="pd ${ok(!!st.tank)}"><b style="color:#f55">SAÍDA ➡</b><br><small>seta vermelha</small><br>${nOut} cano(s)<br>${st.tank ? '🛢️ reservatório ✓' : '✗ não chega no reservatório'}</div></div>`; }
      h += `<div>⚙️ Motor: ${d.motor ? '<span class="ok">instalado</span>' : '<span class="no">falta</span>'} · 🧽 Filtro: ${d.filter ? '<span class="ok">instalado</span>' : '<span class="no">falta</span>'} · Canos: ${nIn} na entrada, ${nOut} na saída${st.tank ? ` · Reservatório ${Math.floor(st.tank.data.level || 0)}/${TANK_CAP} L` : ''}</div>`;
      h += `<div class="acts">${d.motor ? '' : `<button id="pmMotor" ${g.inv.count('pump_motor') ? '' : 'disabled'}>⚙️ Instalar motor da bomba (${g.inv.count('pump_motor')})</button>`}${d.filter ? '' : `<button id="pmFilter" ${g.inv.count('pump_filter') ? '' : 'disabled'}>🧽 Instalar filtro (${g.inv.count('pump_filter')})</button>`}<button id="pmOn">${d.on === false ? '▶ Ligar bomba' : '⏹ Desligar bomba'}</button>${(d.pipes || []).length ? '<button id="pmPipes">Recolher todos os canos</button>' : ''}</div>`;
      h += '<div class="muted">Com um cano de ferro na mão: olhe para o MOTOR (entrada) ou a SAÍDA da bomba até ficar verde e clique. A ponta da entrada tem que ficar DENTRO da água (rio/lago); a da saída, na boca em cima do reservatório.</div>'; }
    if (p.type === 'elamp') h += `<div class="acts"><button id="pwLamp">${d.on ? '💡 Desligar lâmpada' : '💡 Ligar lâmpada'}</button></div>`;
    if (p.type === 'charger') { h += `<h3 class="hbtitle">Baterias no carregador (${d.slots.length}/4)</h3>`; for (const q of d.slots) { const c = CHARGE_T[q[0]]; h += `<div>${ITEMS[q[0]].icon} ${ITEMS[q[0]].name} ${c ? `· ${Math.floor(q[1] / c[0] * 100)}% ${p.powered ? '' : '(parado, sem energia)'}<div class="pbar"><i style="width:${(q[1] / c[0] * 100).toFixed(1)}%"></i></div>` : '· <span class="ok">carregada</span>'}</div>`; }
      h += `<div class="acts"><button id="pwChPut">Colocar baterias descarregadas (${g.inv.count('carbat_dead') + g.inv.count('nvcell_dead')})</button><button id="pwChTake">Tirar as carregadas</button><button id="pwChAll">Tirar todas</button></div>`; }
    if (p.type === 'drillrig') { const v = d.vein && VEINS[d.vein], sl = d.slots || [0, 0, 0, 0], tot = sl.reduce((a, n) => a + n, 0);
      h += `<h3 class="hbtitle">Máquina de mineração (150 W)</h3>`;
      h += `<div style="display:flex;gap:10px;align-items:center">${v ? `<img src="assets/icons/vein_${d.vein}.png" style="width:96px;height:96px;flex:none" alt="">` : ''}<div>${v ? `Veio de <b>${v.name}</b> → <img src="assets/icons/${ITEMS[v.ore].img || v.ore}.png" style="width:24px;height:24px;vertical-align:middle" alt=""> <b>${ITEMS[v.ore].name}</b>` : '<span class="no">Fora de um veio de minério</span>'}<br>${p._work ? '<span class="ok">⛏️ Perfurando…</span> (1 minério a cada ' + RIG_RATE + ' s)' : d.full ? '<span class="no">⛔ CHEIA (400) — retire o minério para voltar a perfurar</span>' : d.on === false ? '<span class="no">⏹ Desligada</span>' : !p.powered ? '<span class="no">⚡ Sem energia — ligue o fio da SAÍDA de uma bateria</span>' : '<span class="muted">parada</span>'}</div></div>`;
      h += `<div>Minério guardado: <b>${tot}</b> / ${RIG_SLOT * 4}</div>`; sl.forEach((n, i) => { h += `<div class="muted" style="font-size:12px">Compartimento ${i + 1}: ${n}/${RIG_SLOT}</div><div class="pbar"><i style="width:${(n / RIG_SLOT * 100).toFixed(1)}%"></i></div>`; });
      h += `<div class="acts"><button id="rgTake" ${tot ? '' : 'disabled'}>📦 Retirar o minério (${tot})</button><button id="rgOn">${d.on === false ? '▶ Ligar' : '⏹ Desligar'}</button></div>`; }
    h += `</div><h3 class="hbtitle">Conexões (fio de cobre)</h3><div class="pwlinks">`;
    for (const u of d.links) { const o = PW.byUid(u); if (!o) continue; h += `<div class="pwl">${PIECES[o.type].icon} ${PIECES[o.type].name} <span class="muted">${PW.dist(p, o).toFixed(1)} m</span><button data-unlink="${u}">Desconectar</button></div>`; }
    if (!d.links.length) h += '<div class="muted">Nenhuma ligação.</div>';
    h += `</div><div class="acts"><button id="pwWire" ${g.inv.count('copperwire') ? '' : 'disabled'}>〰️ Puxar fio daqui (${g.inv.count('copperwire')} fio(s) na mochila · 1 fio a cada ${WIRE_PER} m · máx ${WIRE_MAX} m)</button></div>`;
    if (p.type === 'printer') {
      const j = d.job; h += `<h3 class="hbtitle">Impressora 3D</h3><div class="pwbox"><div>Filamento carregado: <b>${d.filament}</b>/20 <span class="muted">(${g.inv.count('filament')} na mochila)</span></div><div class="acts"><button data-fil="1">Colocar 1 filamento</button><button data-fil="20">Colocar todos</button></div>`;
      if (j) h += `<div>${j.t >= 0 && p.powered ? '🖨️ Imprimindo' : '⏸️ Pausada — sem energia'} <b>${ITEMS[j.out].name}</b> · ${Math.floor(j.t)}/${j.time} s</div><div class="pbar"><i style="width:${(j.t / j.time * 100).toFixed(1)}%"></i></div>`;
      if (d.tray.length) h += `<div>Pronto na bandeja: ${d.tray.map(([id, n]) => `${ITEMS[id].icon} ${n}× ${ITEMS[id].name}`).join(', ')}</div><div class="acts"><button id="pwTake">Retirar peças</button></div>`;
      h += `</div><div class="list cards">`;
      for (const r of PRINTS) { const it = ITEMS[r.out], why = PW.canPrint(p, r); const cost = Object.entries(r.cost).map(([id, n]) => { const have = id === 'filament' ? d.filament : g.inv.count(id); return `<span class="${have >= n ? 'ok' : 'no'}">${ITEMS[id].icon} ${have}/${n} ${ITEMS[id].name}${id === 'filament' ? ' (na impressora)' : ''}</span>`; }).join(' ');
        h += `<div class="recipe"><div class="ic">${this._icon(r.out)}</div><div><div class="nm">${it.name} <span class="muted">· ${r.time} s · 60 W</span></div><div class="muted">${it.desc}</div><div class="cost">${cost}</div></div><button data-print="${r.id}" ${why ? `disabled title="${why}"` : ''}>Imprimir</button></div>`; }
      h += '</div>';
    }
    const body = $('powerBody'); body.innerHTML = h;
    for (const b of body.querySelectorAll('[data-unlink]')) b.onclick = () => { PW.disconnect(p, b.dataset.unlink); this.renderPower(true); };
    const wb = $('pwWire'); if (wb) wb.onclick = () => PW.startWire(p);
    for (const b of body.querySelectorAll('[data-fil]')) b.onclick = () => { PW.loadFilament(p, +b.dataset.fil); this.renderPower(true); };
    { const f = $('pwGenFuel'), o = $('pwGenOn'); if (f) f.onclick = () => { const k = Math.min(g.jerryFuel || 0, 20 - (d.fuel || 0)); if (k <= 0) return; g.jerryFuel -= k; d.fuel = (d.fuel || 0) + k; g.audio.play('pour'); this.renderPower(true); }; if (o) o.onclick = () => { d.on = d.on === false; this.renderPower(true); }; }
    { const bt2 = $('pwBt'); if (bt2) bt2.onclick = () => { PW.press(p); this.renderPower(true); }; }
    { const a = $('rgTake'), b = $('rgOn'); if (a) a.onclick = () => { g.mining.takeOre(p); this.renderPower(true); }; if (b) b.onclick = () => { d.on = d.on === false; g.audio.play('click'); this.renderPower(true); }; }
    { const sw = $('pwSw'); if (sw) sw.onclick = () => { d.on = d.on === false; PW.dirty = true; g.audio.play('click'); this.renderPower(true); }; }
    { const a = $('pmMotor'), b = $('pmFilter'), c = $('pmOn'), e = $('pmPipes'); if (a) a.onclick = () => { if (g.inv.count('pump_motor') < 1) return; g.inv.remove('pump_motor', 1); d.motor = true; g.audio.play('build'); this.renderPower(true); }; if (b) b.onclick = () => { if (g.inv.count('pump_filter') < 1) return; g.inv.remove('pump_filter', 1); d.filter = true; g.audio.play('build'); this.renderPower(true); }; if (c) c.onclick = () => { d.on = d.on === false; this.renderPower(true); }; if (e) e.onclick = () => { g.pipes.collectAll(p); this.renderPower(true); }; }
    const lb = $('pwLamp'); if (lb) lb.onclick = () => { d.on = !d.on; this.renderPower(true); };
    { const a = $('pwChPut'), b = $('pwChTake'), c = $('pwChAll'); if (a) a.onclick = () => { PW.chargerPut(p); this.renderPower(true); }; if (b) b.onclick = () => { PW.chargerTake(p, false); this.renderPower(true); }; if (c) c.onclick = () => { PW.chargerTake(p, true); this.renderPower(true); }; }
    const tb = $('pwTake'); if (tb) tb.onclick = () => { PW.takeTray(p); this.renderPower(true); };
    for (const b of body.querySelectorAll('[data-print]')) b.onclick = () => { PW.print(p, PRINTS.find((r) => r.id === b.dataset.print)); this.renderPower(true); };
  }
  renderBuild() {
    const g = this.game, list = $('buildList'); list.innerHTML = '';
    for (const [type, d] of Object.entries(PIECES)) { if (d.hidden || d.legacy) continue;
      const skOk = g.hasSkillFor(type); const can = skOk && g.inv.has(d.cost); const el = document.createElement('div'); el.className = 'recipe' + (skOk ? '' : ' locked noskill');
      el.innerHTML = `<div class="ic">${d.img ? `<img class="iimg" draggable="false" src="assets/icons/${d.img}.png" alt="">` : d.icon}</div><div><div class="nm">${d.name}</div><div class="muted">${d.desc}</div>${skOk ? '' : `<div class="lk">🔒 Precisa da habilidade ${g.skillName(SKILL_OF[type])}</div>`}<div class="cost">${costText(d.cost, g.inv)}</div></div>`;
      const b = document.createElement('button'); b.textContent = 'Posicionar'; b.disabled = !can; b.dataset.piece = type; b.onclick = () => { this.closePanels(true); g.build.start(type); g.onPanelClosed(); }; el.appendChild(b); list.appendChild(el);
    }
  }
  // fogueira: combustível, grelha (com barra de assar), sobras e a mochila
  renderFire() {
    const g = this.game, p = this.fire; if (!p || !g.build.pieces.includes(p)) { this.fire = null; return; } const d = FIRE.fireData(p);
    const lit = $('fireLit'); lit.textContent = p.lit ? '🔥 Apagar' : '🔥 Acender'; lit.onclick = () => { g.fires.setLit(p, !p.lit); this.renderFire(); };
    { let bar = $('firePot'); if (!bar) { bar = document.createElement('div'); bar.id = 'firePot'; bar.className = 'firePot'; lit.parentElement.insertAdjacentElement('afterend', bar); } // suporte de cozimento + panela
      const btn = (id, txt, ok) => `<button id="${id}" ${ok ? '' : 'disabled'}>${txt}</button>`; const nS = g.inv.count('cookstand'), nP = g.inv.count('pot');
      bar.innerHTML = `<div class="muted">${d.pot ? '🍲 <b>Panela no fogo</b>: cozinha 2× mais rápido e ferve a água suja (vira água potável).' : d.stand ? '🔩 Suporte montado — coloque a panela.' : 'Monte o <b>suporte de cozimento</b> e coloque a <b>panela</b> (bancada do ferreiro) para cozinhar mais rápido e ferver água.'}</div>`
        + (!d.stand ? btn('fpStand', `🔩 Montar suporte (${nS})`, nS > 0) : !d.pot ? btn('fpPot', `🍲 Colocar panela (${nP})`, nP > 0) + btn('fpUnS', 'Tirar suporte', true) : btn('fpUnP', 'Tirar panela', true));
      const on = (id, fn) => { const e = $(id); if (e) e.onclick = () => { fn(); g.audio.play('metalHit', { vol: 0.4 }); this.renderFire(); }; };
      on('fpStand', () => { if (g.inv.count('cookstand') > 0) { g.inv.remove('cookstand', 1); d.stand = true; } }); on('fpPot', () => { if (g.inv.count('pot') > 0) { g.inv.remove('pot', 1); d.pot = true; } });
      on('fpUnP', () => { if (g.inv.add('pot', 1) > 0) d.pot = false; }); on('fpUnS', () => { if (g.inv.add('cookstand', 1) > 0) d.stand = false; }); }
    const tot = d.burnId ? FIRE.FUEL[d.burnId].t : 1; $('fireBurn').firstElementChild.style.width = (p.lit && d.burnId ? Math.max(0, d.burn / tot) * 100 : 0).toFixed(1) + '%';
    const fill = (el, arr, area) => { el.innerHTML = ''; arr.forEach((s, i) => { const v = s ? { id: s.id, qty: s.qty || 1 } : null; const sl = this._slotEl(v, -1, () => { if (!s) return; g.fires.take(p, area, i); this.renderFire(); });
        if (area === 'cook' && s) { const raw = !!FIRE.COOK[s.id], ck = !!FIRE.BURN[s.id], bt = ITEMS[s.id].burnt; const f = raw ? s.t / FIRE.COOK_T : ck ? s.t / FIRE.BURN_T : 1; const b = document.createElement('div'); b.className = 'cookbar' + (raw ? '' : bt ? ' burnt' : ' done'); b.innerHTML = `<i style="width:${(Math.min(1, f) * 100).toFixed(0)}%"></i>`; sl.style.position = 'relative'; sl.appendChild(b); sl.title = ITEMS[s.id].name + (raw ? ' — assando' : ck ? ' — pronta (vai queimar se ficar)' : ''); }
        el.appendChild(sl); }); };
    fill($('fireFuel'), d.fuel, 'fuel'); fill($('fireCook'), d.cook, 'cook'); fill($('fireOut'), d.out, 'out');
    const ig = $('fireInv'); ig.innerHTML = ''; g.inv.slots.forEach((s, i) => ig.appendChild(this._slotEl(s, i, () => { if (!s) return; if (g.fires.putFromInv(p, i)) g.audio.play('pickup'); this.renderFire(); })));
    this._fireSig = JSON.stringify([p.lit, d.fuel, d.cook.map((c) => c && c.id), d.out]);
  }
  renderChest() {
    const g = this.game, p = this.chest; if (!p) return; const T = g.territory; const box = new Inventory(T ? T.cap(p) : 16); box.load(p.items); const cab = p.type === 'cabinet';
    { const h = $('chestPanel').querySelector('h2'); if (h) h.textContent = (p.data && p.data.name) || p.title || (PIECES[p.type] || PIECES.chest).name; }
    // armário: só materiais de manutenção; mostra o gasto por dia e quantos dias o estoque aguenta
    { let info = $('chestInfo'); if (!info) { info = document.createElement('div'); info.id = 'chestInfo'; $('chestGrid').parentNode.insertBefore(info, $('chestGrid')); }
      const L = T && T.lockOf(p); let html = '';
      if (cab && T) { const f = T.flagFor(p.x, p.z); const N = { wood: '🪵 madeira', stone: '🪨 pedra', scrap: '⚙ sucata/ferro', iron: 'ferro' }; if (f) { const r = T.daysLeft(f); const need = Object.entries(r.need); html += need.length ? `Gasto por dia: ${need.map(([k, n]) => `${n < 10 ? n.toFixed(1) : Math.round(n)} ${N[k] || k}`).join(' · ')}<br>Mantém a base de pé por <b>${isFinite(r.days) ? `${Math.floor(r.days)} d ${Math.floor((r.days % 1) * 24)} h` : '∞'}</b> · manutenção <b>${isFinite(r.days) ? Math.min(100, Math.round(r.days / 7 * 100)) : 100}%</b> <span class="muted">(100% = 7 dias)</span><div style="height:6px;background:#0006;border-radius:3px;margin:4px 0"><div style="height:6px;border-radius:3px;background:${r.days < 1 ? '#e05040' : r.days < 3 ? '#e0b040' : '#5ac85a'};width:${isFinite(r.days) ? Math.min(100, r.days / 7 * 100) : 100}%"></div></div>${r.days < 1 ? ' — ⚠ coloque mais material!' : ''}` : 'Nenhuma construção do Projeto neste território ainda.'; info.className = 'chestInfo' + (need.length && r.days < 1 ? ' bad' : ''); } else { html = 'Fora de um território: não mantém nada.'; info.className = 'chestInfo bad'; } html += '<br><span class="muted">Aceita madeira, pedra, sucata e barras de ferro (1 barra = 2 sucatas).</span>'; }
      else info.className = 'chestInfo';
      if (L) html += `${html ? '<br>' : ''}🔒 ${LOCKS[L.id].name} (${Math.round(L.hp)}/${LOCKS[L.id].hp})${L.owner === T.me() ? ' <button class="itb" id="unlockBtn">Tirar tranca</button>' : ''}`;
      else if (!cab && p.type !== 'loot') html += `${html ? '<br>' : ''}<span class="muted">Sem tranca: qualquer um pode abrir${p.type === 'trunk' ? ' (e ver pelo TAB → Próximo enquanto estiver aberto)' : ''}. Crie uma tranca e, com ela na mão, clique ${p.type === 'trunk' ? 'no veículo' : 'no baú'}.</span>`;
      if (p.type === 'trunk') { const v = p.veh; if (g.equip.handPack) html += `${html ? '<br>' : ''}<button class="itb" id="bagIn">✋→🧳 Guardar a ${ITEMS[g.equip.handPack.id].name} da mão aqui</button>`; (v.bags || []).forEach((b, k) => { if (b.chest) { const n = (b.bag || []).filter(Boolean).length; html += `${html ? '<br>' : ''}📦 ${PIECES[b.id] ? PIECES[b.id].name : 'Baú'} (${n} ite${n === 1 ? 'm' : 'ns'} dentro · ${Math.round(g.chestKg({ type: b.id, items: b.bag }))} kg) <button class="itb chestHand" data-k="${k}">Pegar na mão</button> <button class="itb chestGround" data-k="${k}">Tirar e pôr no chão</button>`; return; } html += `${html ? '<br>' : ''}🎒 ${ITEMS[b.id] ? ITEMS[b.id].name : b.id} (${b.bag.length} ite${b.bag.length === 1 ? 'm' : 'ns'} dentro) <button class="itb bagOut" data-k="${k}">Pegar na mão</button>`; }); }
      if (p.type === 'trunk') html += `${html ? '<br>' : ''}<button class="itb" id="trunkClose">${p.veh.type === 'moto' ? 'Fechar a bolsa' : 'Fechar o porta-malas'}</button> <span class="muted">(se sair sem fechar, ele fica aberto)</span>`;
      info.innerHTML = html; info.style.display = html ? 'block' : 'none'; const ub = $('unlockBtn'); if (ub) ub.onclick = () => { T.removeLock(p); this.renderChest(); }; const tc = $('trunkClose'); if (tc) tc.onclick = () => { g.closeTrunk(p.veh); this.closePanels(); }; const bi = $('bagIn'); if (bi) bi.onclick = () => { g.handPackToTrunk(p.veh); this.renderChest(); }; for (const b of info.querySelectorAll('.bagOut')) b.onclick = () => { g.trunkBagToHand(p.veh, +b.dataset.k); this.renderChest(); }; for (const b of info.querySelectorAll('.chestHand')) b.onclick = () => g.chestFromCar(p.veh, +b.dataset.k, true); for (const b of info.querySelectorAll('.chestGround')) b.onclick = () => g.chestFromCar(p.veh, +b.dataset.k, false); }
    if (cab) { const bad = box.slots.map((q, k) => q && !CABINET_OK.includes(q.id) ? k : -1).filter((k) => k >= 0); for (const k of bad) { const q = box.slots[k]; const n = g.inv.add(q.id, q.qty); if (n < q.qty) g.dropItem(q.id, q.qty - n, [p.x, p.y + 0.5, p.z]); box.takeSlot(k, q.qty); } if (bad.length) { p.items = box.serialize(); this.toast('O armário só guarda madeira, pedra, sucata e ferro', 'warn'); } }
    const cg = $('chestGrid'), ig = $('chestInv'); cg.innerHTML = ''; ig.innerHTML = '';
    this.cmulti = this.cmulti || new Set(); this.imulti = this.imulti || new Set(); this.xferDir = this.xferDir || 'up';
    { let tb = $('chestTools'); if (!tb) { tb = document.createElement('div'); tb.id = 'chestTools'; tb.className = 'invtools'; cg.parentNode.insertBefore(tb, cg); }
      const up = this.xferDir === 'up'; const nSel = up ? this.imulti.size : this.cmulti.size;
      tb.innerHTML = `<button class="itb" data-a="org" title="O — organizar meu inventário">O</button><button class="itb xfer ${up ? 'up' : 'down'}" data-a="xfer" title="${up ? 'Colocar no baú' : 'Pegar do baú'} ${nSel ? 'os selecionados' : 'tudo'}">${up ? '⬆' : '⬇'}</button><span class="muted">${up ? `Vermelha: ${nSel ? 'selecionados' : 'tudo'} da mochila → baú` : `Azul: ${nSel ? 'selecionados' : 'tudo'} do baú → mochila`} · SHIFT+clique seleciona</span>`;
      tb.querySelector('[data-a=org]').onclick = () => { g.inv.organize(); g.audio.play('ui'); this.renderChest(); };
      tb.querySelector('[data-a=xfer]').onclick = () => { if (this.xferDir === 'up') { const idx = this.imulti.size ? [...this.imulti] : g.inv.slots.map((_, k) => k); const list = idx.map((k) => g.inv.slots[k]).filter(Boolean); let full = false;
          for (const s of list) { const k = box.add(s.id, s.qty, { rad: s.rad }); if (k < s.qty) full = true; const at = g.inv.slots.indexOf(s); if (at >= 0 && k) g.inv.takeSlot(at, k); } if (full) this.toast('Baú cheio', 'warn'); }
        else { const idx = this.cmulti.size ? [...this.cmulti] : box.slots.map((_, k) => k); let full = false; for (const k of idx) { const s = box.slots[k]; if (!s) continue; const kb = g._backFirst(s.id, s.qty); const n = kb + (s.qty > kb ? g.inv.add(s.id, s.qty - kb, { rad: s.rad }) : 0); if (n < s.qty) full = true; box.takeSlot(k, n); } if (full) this.toast('Mochila cheia', 'warn'); }
        p.items = box.serialize(); this.imulti.clear(); this.cmulti.clear(); this.xferDir = this.xferDir === 'up' ? 'down' : 'up'; g.audio.play('pickup'); this.renderChest(); }; }
    box.slots.forEach((s, i) => cg.appendChild(this._slotEl(s, -1, (ev) => { if (ev && ev.shiftKey) { if (this.cmulti.has(i)) this.cmulti.delete(i); else this.cmulti.add(i); this.renderChest(); return; } if (!s) return; const kb = g._backFirst(s.id, s.qty); const k = kb + (s.qty > kb ? g.inv.add(s.id, s.qty - kb, { rad: s.rad }) : 0); if (k < s.qty) this.toast('Mochila cheia', 'warn'); box.takeSlot(i, k); p.items = box.serialize(); g.audio.play('pickup'); this.renderChest(); })));
    for (let k = 0; k < (p.lockedSlots || 0); k++) { const el = document.createElement('div'); el.className = 'slot lockedSlot'; el.title = 'Espaço bloqueado (futuras DLCs)'; el.innerHTML = '<b>✕</b>'; cg.appendChild(el); } /* armário da Safe: espaços travados com X vermelho */
    g.inv.slots.forEach((s, i) => ig.appendChild(this._slotEl(s, i, (ev) => { if (ev && ev.shiftKey) { if (this.imulti.has(i)) this.imulti.delete(i); else this.imulti.add(i); this.renderChest(); return; } if (!s) return; const k = box.add(s.id, s.qty, { rad: s.rad }); if (k < s.qty) this.toast('Baú cheio', 'warn'); g.inv.takeSlot(i, k); p.items = box.serialize(); g.audio.play('pickup'); this.renderChest(); })));
    [...cg.children].forEach((el, k) => el.classList.toggle('sel', this.cmulti.has(k))); [...ig.children].forEach((el, k) => el.classList.toggle('sel', this.imulti.has(k)));
  }
}
