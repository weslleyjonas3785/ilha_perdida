// Multiplayer: o que acontece no mundo de quem hospeda aparece igual para todos (e as ações dos amigos voltam para ele).
// • Helicóptero (posição, giro, estado, destroços), avião/container do drop e satélite, usina nuclear (portas, armários,
//   baús abertos), mercadores (lugar e estoque) — o dono manda; os amigos espelham.
// • Ações dos amigos que mudam essas coisas (tiro no helicóptero, abrir o container, desmontar peça do satélite, cortar
//   armário/baú/porta da usina, comprar no mercador) vão para o dono, que aplica e manda para todos: o loot é um só.
export class NetMirror {
  constructor(net) { this.net = net; this.g = net.g; this.tH = 0; this.tE = 0; this.tS = 0; this.last = {}; }
  // ---------- veículos: quem mexe (dirige, conserta, capota, afunda) manda; todos aplicam ----------
  vehTick(dt) { const g = this.g, N = this.net, VS = g.vehicles; if (!VS || !N.active || !N.peers.size) return; this.tV = (this.tV || 0) - dt; if (this.tV > 0) return; const dv = VS.driving || (g._push && g._push.v) || null; this.tV = dv ? 0.1 : 0.3; const did = dv ? dv.id : null, dch = did !== this._vd; this._vd = did;
    const P = g.player.pos, H = this.vh || (this.vh = new Map()), out = [];
    for (const v of VS.list) { if (Math.abs(v.x - P[0]) > 300 || Math.abs(v.z - P[2]) > 300) continue; if (v._netDrv && v !== VS.driving) continue; const r = VS.rec(v); const k = JSON.stringify(r); if (H.get(v.id) !== k) { H.set(v.id, k); out.push(r); } }
    if (out.length || dch) N.send({ to: 'all', t: 'veh', r: out, d: did }); }

  // sons do mundo do dono (bichos, robôs, motosserra do escorpião, árvore caindo, alarmes…) tocam também para os amigos perto
  _hookAudio() { if (this._hooked) return; this._hooked = true; const A = this.g.audio, N = this.net, me = this; const SKIP = new Set(['explosion', 'step', 'barrett', 'leaves', 'pistol', 'rifle', 'shotgun', 'sniper', 'pistol35', 'pistol65']); let budget = 0, bt = 0;
    const far = (at) => { const P = me.g.player.pos; return Math.hypot(at[0] - P[0], at[2] - P[2]) > 2.5; }, anyNear = (at, max) => { for (const p of N.peers.values()) if (p.st && Math.hypot(p.st.p[0] - at[0], p.st.p[2] - at[2]) < (max || 60)) return true; return false; };
    const ok = () => { const t = performance.now(); if (t - bt > 1000) { bt = t; budget = 40; } return budget-- > 0; };
    const play0 = A.play.bind(A); A.play = (name, o = {}) => { const r = play0(name, o); try { if (N.host && N.peers.size && o && o.at && !o._net && !SKIP.has(name) && far(o.at) && anyNear(o.at, o.max) && ok()) N.send({ to: 'all', t: 'wsfx', n: name, p: o.at.map((v) => +(+v).toFixed(2)), v: o.vol, m: o.max, r: o.rate }); } catch (e) { /* som */ } return r; };
    if (A.loopAt) { const loop0 = A.loopAt.bind(A), lastL = new Map(); A.loopAt = (key, name, at, o = {}) => { const r = loop0(key, name, at, o); try { if (N.host && N.peers.size && at && far(at) && anyNear(at, o.max)) { const t = performance.now(); if (t - (lastL.get(key) || 0) > 180) { lastL.set(key, t); N.send({ to: 'all', t: 'wloop', k: 'h' + key, n: name, p: at.map((v) => +(+v).toFixed(2)), v: o.vol, m: o.max }); } } } catch (e) { /* som */ } return r; }; } }
  hostTick(dt) { const g = this.g, N = this.net; if (!N.host || !N.peers.size) return; this._hookAudio();
    this.tH -= dt; if (this.tH <= 0) { this.tH = 0.2; const H = g.helis; if (H && (H.list.length || this.last.hl)) { const hl = H.list.map((h) => [h.id, ...h.pos.map((v) => +v.toFixed(2)), +h.yaw.toFixed(3), +(h.pitch || 0).toFixed(3), +(h.roll || 0).toFixed(3), h.state, +(h.door || 0).toFixed(2)]); this.last.hl = hl.length; N.send({ to: 'all', t: 'mh', hl }); } }
    const fast = g.events && g.events.s && ((g.events.s.drop && (g.events.s.drop.phase === 'fly' || g.events.s.drop.phase === 'fall' || g.events.s.drop.plane)) || (g.events.s.sat && (g.events.s.sat.phase === 'fall' || (g.events.s.sat.truck && g.events.s.sat.truck.p))));
    this.tE -= dt; if (this.tE <= 0) { this.tE = fast ? 0.25 : 1; const ev = g.events ? g.events._save() : null; const s = JSON.stringify(ev); if (s !== this.last.ev || (this.tS -= 1) <= 0) { this.last.ev = s; this.tS = 6; N.send({ to: 'all', t: 'me', ev: ev ? { drop: ev.drop, sat: ev.sat } : null }); }
      const wr = g.helis ? g.helis.wrecks.map((w) => [+w.x.toFixed(2), +w.y.toFixed(2), +w.z.toFixed(2), +w.yaw.toFixed(3), Math.round(w.burn), w.tail]) : []; const pl = g.plant ? g.plant.st : null; const mc = g.merchants ? g.merchants.list.map((m) => ({ x: m.x, z: m.z, yaw: m.yaw, until: m.until, stock: m.stock, name: m.name })) : [];
      const o = { to: 'all', t: 'mw', wr, pl: pl ? { door: pl.door, L: pl.L, C: pl.C } : null, mc }; const s2 = JSON.stringify([o.wr.map((w) => [w[0], w[2]]), o.pl, o.mc]); if (s2 !== this.last.mw || (this.tW = (this.tW || 0) - 1) <= 0) { this.last.mw = s2; this.tW = 8; N.send(o); } } }
  // ---------- amigos: aplicam o que o dono mandou ----------
  on(o) { const g = this.g, N = this.net;
    if (o.t === 'mh' && N.client && g.helis) { const H = g.helis, seen = new Set();
      for (const r of o.hl || []) { const [id, x, y, z, yaw, pitch, roll, state, door] = r; seen.add(id); let h = H.list.find((q) => q.netId === id);
        if (!h) { h = { id: 'n' + id, netId: id, pos: [x, y, z], yaw, pitch, roll, speed: 0, vy: 0, state, door: door || 0, rotA: 0, trotA: 0, spin: 0, voice: null, life: 0, crew: {}, mirror: true, tgt: null }; H.list.push(h); }
        h.tgt = { pos: [x, y, z], yaw, pitch, roll }; if (h.state !== 'fall' && state === 'fall') g.audio.play('metalHit', { at: [x, y, z], vol: 1, max: 600 }); h.state = state; h.door = door || 0; }
      for (const h of [...H.list]) if (h.mirror && !seen.has(h.netId)) { if (h.voice) h.voice.stop(1.2); H.list.splice(H.list.indexOf(h), 1); } return true; }
    if (o.t === 'gren' && Array.isArray(o.p) && g.grenades) { if (o.id === 'hg_horn') { g.audio.play('barulhenta', { at: o.p, vol: 0.5, max: 110, _net: true }) || g.audio.play('horn', { at: o.p, vol: 0.45, max: 100, _net: true }); } else g.grenades._activate({ id: o.id, p: o.p, remote: true }); return true; }
    if (o.t === 'pain' && Array.isArray(o.p)) { g.audio.play('pain', { kind: o.k, big: !!o.b, f0: o.f0 || 150, at: o.p, max: 40, ref: 5, _net: true }); return true; } /* gemido de outro jogador perto */
    if (o.t === 'wsfx' && N.client) { g.audio.play(o.n, { at: o.p, vol: o.v, max: o.m, rate: o.r, _net: true }); return true; }
    if (o.t === 'wloop' && N.client) { const L = g.audio._wl || (g.audio._wl = new Map()); L.set(o.k, { n: o.n, p: o.p, v: o.v, m: o.m, until: performance.now() + 450 }); if (!this._wlT) this._wlT = setInterval(() => { const now = performance.now(); for (const [k, q] of L) { if (now > q.until) { L.delete(k); continue; } g.audio.loopAt(k, q.n, q.p, { vol: q.v, max: q.m }); } if (!L.size) { clearInterval(this._wlT); this._wlT = null; } }, 100); return true; }
    if (o.t === 'veh' && g.vehicles && Array.isArray(o.r)) { const VS = g.vehicles, H = this.vh || (this.vh = new Map()); const by = new Map(VS.list.map((v) => [v.id, v]));
      for (const v of VS.list) if (v._netDrv === o.from && v.id !== o.d) v._netDrv = null;
      if (o.d) { const v = by.get(o.d); if (v && v !== VS.driving) v._netDrv = o.from; } /* sabe quem está pilotando mesmo parado (garupa da moto) */
      for (const r of o.r) { if (!by.has(r[0]) && Array.isArray(r[29]) && VS.spawnAt) { const nv = VS.spawnAt(r[29][0], r[1], r[3], r[4], r[29][1]); if (nv) { nv.id = r[0]; by.set(nv.id, nv); } } const v = by.get(r[0]); if (!v || v === VS.driving) continue; const wasW = v.wrecked; VS.applyRec(v, r); if (o.d === v.id) v._netDrv = o.from; else if (v._netDrv === o.from) v._netDrv = null; H.set(v.id, JSON.stringify(VS.rec(v))); if (!wasW && v.wrecked && !v.sunk) v.burnT = 45; } return true; }
    if (o.t === 'me' && N.client && g.events) { this._applyEvents(o.ev || {}); return true; }
    if (o.t === 'mw' && N.client) { this._applyWorld(o); return true; }
    // ações dos amigos (só o dono aplica)
    if (o.t === 'ma' && N.host) { this._hostAct(o); return true; }
    return false; }
  _applyEvents(ev) { const E = this.g.events, g = this.g, old = E.s, oD = old.drop, oS = old.sat; const D = ev.drop || null, S = ev.sat || null;
    if (D) { if (oD) { if (oD.cutting) { D.cutting = oD.cutting; D.cut = oD.cut; } if (oD.plane && D.plane) D.plane.voice = oD.plane.voice; else if (oD.plane && oD.plane.voice && !D.plane) oD.plane.voice.stop(2); }
      if (!oD || oD.phase !== D.phase) { if (D.phase === 'fall') g.ui.toast('🪂 O avião soltou um container de paraquedas! Vai sair fumaça amarela onde ele cair.', 'warn'); if (D.phase === 'landed') g.ui.toast('📦 O container tocou o chão: 15 minutos para a AUTODESTRUIÇÃO!', 'danger'); if (D.phase === 'open') { E._dropCol(true); } } }
    else if (oD && oD.plane && oD.plane.voice) oD.plane.voice.stop(2);
    if (S) { if (oS) for (const k of ['dis', 'voice', 'passSnd', 'flashed', 'rumT', 'lastC', '_lay']) if (oS[k] !== undefined) S[k] = oS[k];
      if (!oS || oS.phase !== S.phase) { if (S.phase === 'fall') g.ui.toast('☄️ O objeto do céu está caindo! Uma bola de fogo cruza o céu…', 'danger'); if (S.phase === 'down') { E._satFresh = performance.now(); E.flash(Math.max(0.5, 1 - Math.hypot(S.at[0] - g.player.pos[0], S.at[2] - g.player.pos[2]) / 4000)); g.audio.play('meteoro_caindo', { at: S.at, vol: 1, max: 7000 }); g.ui.toast('☄️ O SATÉLITE CAIU! A fumaça mostra onde.', 'danger'); } } }
    if (!S && E._sc) { g.physics.remove(E._sc); E._sc = null; } if (S && S.phase === 'down' && !E._sc) E._sc = g.physics.add({ type: 'box', x: S.at[0], z: S.at[2], y0: S.at[1] - 1, y1: S.at[1] + 2, hx: 1.2, hz: 1.6, rot: 0.4, platform: true });
    const hadCol = oD && (oD.phase === 'landed' || oD.phase === 'open'); E.s = { ...old, drop: D, sat: S }; if (!D && hadCol) E._dropCol(false); }
  _applyWorld(o) { const g = this.g;
    if (g.helis && Array.isArray(o.wr)) { const H = g.helis; const key = (w) => Math.round(w.x) + ',' + Math.round(w.z); const have = new Map(H.wrecks.map((w) => [key(w), w]));
      for (const r of o.wr) { const [x, y, z, yaw, burn, tail] = r; const k = Math.round(x) + ',' + Math.round(z); let w = have.get(k); if (!w) { w = { x, y, z, yaw, burn, t: 0, tail }; w.col = g.physics.add({ type: 'box', x, z, hx: 1.3, hz: 2.8, rot: yaw, y0: y, y1: y + 2.9 }); H.wrecks.push(w); g.audio.play('carBoom', { at: [x, y, z], vol: 1, max: 1500 }); } else w.burn = burn; have.delete(k); }
      for (const w of have.values()) { if (w.col) g.physics.remove(w.col); H.wrecks.splice(H.wrecks.indexOf(w), 1); } }
    if (g.plant && o.pl) { const P = g.plant, pend = P._pend || {}; const now = performance.now(); const st = { ...P.st, door: o.pl.door, L: { ...o.pl.L }, C: { ...o.pl.C } };
      for (const [k, t] of Object.entries(pend)) { if (now - t > 4000) { delete pend[k]; continue; } if (k === 'door') st.door = 1; else if (k[0] === 'L') st.L[k.slice(1)] = st.L[k.slice(1)] ?? 0; else st.C[k.slice(1)] = st.C[k.slice(1)] ?? 0; }
      P.st = st; P._syncCols(); }
    if (g.merchants && Array.isArray(o.mc)) g.merchants.applyNet(o.mc); }
  // ---------- dono aplica a ação de um amigo ----------
  _hostAct(o) { const g = this.g; const a = o.a;
    if (a === 'heliHit' && g.helis) { const h = g.helis.list.find((q) => q.id === o.id); if (h) g.helis.shot(h, o.part, o.dmg, o.p); }
    else if (a === 'dropOpen' && g.events && g.events.s.drop && g.events.s.drop.phase === 'landed') g.events._openDrop();
    else if (a === 'satPart' && g.events && g.events.s.sat && g.events.s.sat.parts > 0) { if (typeof o.i === 'number') g.events._pieceGone(g.events.s.sat, o.i, false); else g.events.s.sat.parts--; }
    else if (a === 'plant' && g.plant) { const P = g.plant, d = P.day(); if (o.k === 'door') { P.st.door = 1; P._syncCols(); } else if (o.k === 'locker') P.st.L[o.i] = d; else if (o.k === 'chest') P.st.C[o.i] = d; }
    else if (a === 'mdeal' && g.merchants) g.merchants.netDeal(o); }
  // ---------- amigo manda a ação para o dono ----------
  act(o) { const N = this.net; if (N.client) N.send({ to: 1, t: 'ma', ...o }); }
}
