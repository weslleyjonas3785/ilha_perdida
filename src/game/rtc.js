// Multiplayer direto pelo navegador (WebRTC), sem programa nenhum para instalar:
//  • O dono abre o mundo e o jogo já fica "hospedado" no próprio navegador dele. O mundo ganha um CÓDIGO (ex.: ILHA-7K3QX2)
//    e aparece na aba LAN da lista de todo mundo (por isso amigos na mesma Radmin VPN — ou em qualquer lugar — veem o mundo).
//  • O amigo clica no mundo na aba LAN (ou cola o código em ENTRAR COM IP), clica em Entrar e pronto.
//  • A "apresentação" das duas pontas (sinalização) passa pelo Firebase do jogo; depois a conversa é direta entre os PCs.
//  • O navegador do dono faz o papel do antigo servidor (Hospedar mundo.bat): repassa as mensagens entre os jogadores.
import { DEFAULT_DB } from './cloud.js';

export const RTC_MAX = 15, LOBBY_TTL = 60000;
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
  { urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' }];
const CHUNK = 15000;
export const normCode = (s) => { const t = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); const c = t.startsWith('ILHA') ? t.slice(4) : t; return /^[A-Z0-9]{6}$/.test(c) ? c : null; };
export const showCode = (c) => 'ILHA-' + c;
export function newCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 6; i++) s += A[Math.floor(Math.random() * A.length)]; return s; }

// banco (REST do Realtime Database); tudo fica dentro de ips/ (pasta já liberada nas regras)
class DB {
  constructor(g) { this.g = g; }
  base() { const c = this.g.cloud && this.g.cloud.cfg; return ((c && c.databaseURL) || DEFAULT_DB).replace(/\/+$/, ''); }
  url(p) { const c = this.g.cloud && this.g.cloud.cfg; return `${this.base()}/ips/${p}.json${c && c.secret ? '?auth=' + encodeURIComponent(c.secret) : ''}`; }
  async get(p) { const r = await fetch(this.url(p), { cache: 'no-store' }); if (!r.ok) throw new Error('banco ' + r.status); return r.json(); }
  async put(p, v) { const r = await fetch(this.url(p), { method: 'PUT', body: JSON.stringify(v) }); if (!r.ok) throw new Error('banco ' + r.status); }
  async del(p) { try { await fetch(this.url(p), { method: 'DELETE' }); } catch (e) { /* tanto faz */ } }
}

// canal de dados com mensagens grandes partidas em pedaços (o mundo inicial passa de 1 MB)
function wrapChannel(dc, onMsg) { let bufs = new Map(); dc.onmessage = (ev) => { const s = ev.data; if (s.charCodeAt(0) === 1) { const i1 = s.indexOf('|', 1), i2 = s.indexOf('|', i1 + 1), i3 = s.indexOf('|', i2 + 1); const id = s.slice(1, i1), k = +s.slice(i1 + 1, i2), n = +s.slice(i2 + 1, i3); let b = bufs.get(id); if (!b) { b = []; bufs.set(id, b); } b[k] = s.slice(i3 + 1); if (b.filter((x) => x !== undefined).length === n) { bufs.delete(id); onMsg(b.join('')); } return; } onMsg(s); };
  let seq = 0; return { get readyState() { return dc.readyState === 'open' ? 1 : 3; }, send(str) { if (dc.readyState !== 'open') return; if (str.length <= CHUNK) { dc.send(str); return; } const id = (++seq).toString(36), n = Math.ceil(str.length / CHUNK); for (let k = 0; k < n; k++) dc.send(`\u0001${id}|${k}|${n}|${str.slice(k * CHUNK, (k + 1) * CHUNK)}`); }, close() { try { dc.close(); } catch (e) { /* já fechado */ } } }; }
function waitIce(pc, ms = 3500) { return new Promise((res) => { if (pc.iceGatheringState === 'complete') return res(); const t = setTimeout(res, ms); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } }); }); }

// ---------- dono: o navegador vira o "servidor" do mundo ----------
export class RtcHost {
  constructor(g, net, { name, pass, code, official, claim, max }) { this.g = g; this.net = net; this.db = new DB(g); this.name = name; this.pass = pass || ''; this.code = code; this.official = !!official; this.claim = claim || null; this.max = max || RTC_MAX; this.peers = new Map(); this.nextId = 2; this.done = new Set(); this.alive = true;
    const self = this; this.local = { get readyState() { return self.alive ? 1 : 3; }, send(str) { self._fromHost(JSON.parse(str)); }, close() { self.close(); } }; }
  async _probeIps() { try { const pc = new RTCPeerConnection({ iceServers: [] }); pc.createDataChannel('x'); const ips = new Set(); pc.onicecandidate = (e) => { const c = e.candidate && e.candidate.candidate; const m = c && c.match(/ (\d+\.\d+\.\d+\.\d+) \d+ typ host/); if (m) ips.add(m[1]); }; await pc.setLocalDescription(await pc.createOffer()); await new Promise((r) => setTimeout(r, 1500)); pc.close(); this.localIps = [...ips]; } catch (e) { this.localIps = []; } }
  async start() { await this._probeIps(); await this._lobby(); this._iv = setInterval(() => this._poll(), 1200); this._hb = setInterval(() => this._lobby(), 20000); }
  async _lobby() { const g = this.g; let ips = []; try { ips = g.cloud ? await g.cloud.myIps() : []; } catch (e) { ips = []; } return this.db.put('_lobby/' + this.code, { ips: [...new Set([...ips, ...(this.localIps || [])])], code: this.code, name: this.name, owner: (g.look && g.look.name) || 'Dono', pass: !!this.pass, players: this.peers.size + 1, max: this.max + 1, official: this.official, claim: this.claim, day: g.env ? g.env.day : 1, seen: Date.now(), v: 1 }).catch(() => {}); }
  async _poll() { if (!this.alive) return; let sig = null; try { sig = await this.db.get('_sig_' + this.code); } catch (e) { return; } if (!sig) return;
    for (const [pk, o] of Object.entries(sig)) { if (!o || !o.offer || o.answer || this.done.has(pk)) continue; this.done.add(pk); this._accept(pk, o).catch((e) => { console.warn('rtc:', e); this.db.put(`_sig_${this.code}/${pk}/answer`, { err: 'Falha ao conectar' }); }); } }
  async _accept(pk, o) { const db = this.db; if (this.pass && o.pass !== this.pass) { await db.put(`_sig_${this.code}/${pk}/answer`, { err: 'Senha errada.' }); return; } if (this.peers.size >= this.max) { await db.put(`_sig_${this.code}/${pk}/answer`, { err: 'O mundo está cheio.' }); return; }
    const pc = new RTCPeerConnection({ iceServers: ICE }); const id = this.nextId++; const P = { id, pc, name: String(o.name || 'Jogador').slice(0, 24), pid: o.pid, look: o.look, ch: null, ok: false };
    pc.ondatachannel = (ev) => { const dc = ev.channel; P.ch = wrapChannel(dc, (s) => this._fromPeer(P, s)); dc.onopen = () => this._hello(P); dc.onclose = () => this._drop(P); if (dc.readyState === 'open') this._hello(P); };
    pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) this._drop(P); };
    await pc.setRemoteDescription(o.offer); await pc.setLocalDescription(await pc.createAnswer()); await waitIce(pc); await db.put(`_sig_${this.code}/${pk}/answer`, { sdp: pc.localDescription.toJSON(), at: Date.now() }); P.pk = pk;
    setTimeout(() => db.del(`_sig_${this.code}/${pk}`), 30000); }
  _hello(P) { if (P.ok || !this.alive) return; P.ok = true; this.peers.set(P.id, P); P.ch.send(JSON.stringify({ t: 'welcome', id: P.id, host: false, world: this.name, official: this.official, room: this.official ? 'oficial' : 'lan' })); this.net.inbox.push({ t: 'join', from: P.id, name: P.name, pid: P.pid, look: P.look }); this._lobby(); this.g.ui.toast(`🌐 ${P.name} entrou no seu mundo`, 'info'); }
  _drop(P) { if (!this.peers.has(P.id)) return; this.peers.delete(P.id); try { P.pc.close(); } catch (e) { /* já fechado */ } const m = JSON.stringify({ t: 'leave', from: P.id }); this.net.inbox.push({ t: 'leave', from: P.id }); for (const q of this.peers.values()) q.ch.send(m); this._lobby(); }
  // mesma regra de repasse do server.mjs: to = id | 'all' | (sem to = para o dono)
  _fromPeer(P, s) { let o; try { o = JSON.parse(s); } catch (e) { return; } o.from = P.id; const m = JSON.stringify(o);
    if (o.to === 'all') { this.net.inbox.push(o); for (const q of this.peers.values()) if (q !== P) q.ch.send(m); }
    else if (typeof o.to === 'number' && o.to !== 1) { const d = this.peers.get(o.to); if (d) d.ch.send(m); } else this.net.inbox.push(o); }
  _fromHost(o) { o.from = 1; const m = JSON.stringify(o); if (o.to === 'all' || o.to === undefined) { for (const q of this.peers.values()) q.ch.send(m); } else if (typeof o.to === 'number') { const d = this.peers.get(o.to); if (d) d.ch.send(m); } }
  close() { if (!this.alive) return; this.alive = false; clearInterval(this._iv); clearInterval(this._hb); const m = JSON.stringify({ t: 'hostgone' }); for (const q of this.peers.values()) { q.ch.send(m); setTimeout(() => { try { q.pc.close(); } catch (e) { /* ok */ } }, 300); } this.peers.clear(); this.db.del('_lobby/' + this.code); this.db.del('_sig_' + this.code); }
}

// ---------- amigo: entra pelo código ----------
export async function rtcJoin(g, code, hello, onStatus) { const db = new DB(g); const pk = 'p' + Math.random().toString(36).slice(2, 10); const pc = new RTCPeerConnection({ iceServers: ICE }); const dc = pc.createDataChannel('ilha', { ordered: true });
  let lob = null; try { lob = await db.get('_lobby/' + code); } catch (e) { lob = null; } if (!lob || Date.now() - (lob.seen || 0) > LOBBY_TTL) { pc.close(); throw new Error('Nenhum mundo aberto com esse código agora. Peça para o dono entrar no mundo dele.'); }
  if (lob.pass && !hello.pass) { pc.close(); const e = new Error('Esse mundo tem senha — digite a senha.'); e.needPass = true; throw e; }
  onStatus && onStatus(`Conectando ao mundo "${lob.name}"…`);
  await pc.setLocalDescription(await pc.createOffer()); await waitIce(pc); await db.put(`_sig_${code}/${pk}`, { offer: pc.localDescription.toJSON(), name: hello.name, pass: hello.pass || '', pid: hello.pid, look: hello.look || null, at: Date.now() });
  let ans = null; for (let k = 0; k < 40 && !ans; k++) { await new Promise((r) => setTimeout(r, 750)); try { const a = await db.get(`_sig_${code}/${pk}/answer`); if (a) ans = a; } catch (e) { /* tenta de novo */ } }
  if (!ans) { pc.close(); db.del(`_sig_${code}/${pk}`); throw new Error('O mundo não respondeu. Confira se o dono está com o mundo aberto e tente de novo.'); }
  if (ans.err) { pc.close(); throw new Error(ans.err); } await pc.setRemoteDescription(ans.sdp);
  await new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('Não deu para ligar os dois PCs (rede bloqueando). Tentem pela mesma Radmin VPN.')), 20000); dc.onopen = () => { clearTimeout(t); res(); }; if (dc.readyState === 'open') { clearTimeout(t); res(); } });
  return { pc, dc, lob }; }
export { wrapChannel, DB };
