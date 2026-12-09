// Servidor do mundo multiplayer da Ilha Perdida (sem dependências: só o Node.js).
// O dono do mundo roda este arquivo (dois cliques em "Hospedar mundo.bat"). Ele:
//  • serve o jogo em http://SEU-IP:8790 e também na porta 80 (http://SEU-IP), para quem digitar só o IP no navegador;
//  • faz a ponte entre os jogadores (WebSocket em /mp): o navegador do dono é quem roda o mundo
//    (robôs, NPCs, loot) e os outros recebem as atualizações;
//  • /mp/info mostra o nome do mundo, quantos jogadores e se tem senha (para o botão "Buscar").
// Funciona em rede local ou por VPN (Radmin VPN, Hamachi, ZeroTier…): é só usar o IP da VPN.
import http from 'http'; import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import os from 'os'; import { exec } from 'child_process'; import { fileURLToPath } from 'url';
const PORT = +(process.env.PORT || process.argv[2] || 8790), ROOT = path.dirname(fileURLToPath(import.meta.url)), VERSION = 1;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.ico': 'image/x-icon', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };

// salas: 'lan' (o mundo do dono do PC) e, no servidor oficial, 'oficial1'…'oficialN' (sem senha, até 40 jogadores, sem ADM)
const OFFICIAL = +(process.env.OFFICIAL || 0), MAX_LAN = 15, MAX_OFFICIAL = 40;
const rooms = new Map(); const roomOf = (name) => { const k = /^oficial[1-9]$/.test(name) && +name.slice(7) <= OFFICIAL ? name : 'lan'; if (!rooms.has(k)) rooms.set(k, { key: k, official: k !== 'lan', world: null, host: null, peers: new Map(), nextId: 2 }); return rooms.get(k); };
for (let i = 1; i <= OFFICIAL; i++) roomOf('oficial' + i);
const info = (R) => ({ ok: true, game: 'ilha_perdida', version: VERSION, room: R.key, official: R.official, max: R.official ? MAX_OFFICIAL : MAX_LAN + 1, open: !!R.host, name: R.world ? R.world.name : null, pass: !!(R.world && R.world.pass), players: R.host ? (R.official ? 0 : 1) + R.peers.size : 0, names: R.host ? [...(R.official ? [] : [R.host.name]), ...[...R.peers.values()].map((p) => p.name)] : [] });
const isLocal = (s) => { const a = (s.remoteAddress || '').replace('::ffff:', ''); return a === '127.0.0.1' || a === '::1'; };

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x'); res.setHeader('Access-Control-Allow-Origin', '*');
  if (url.pathname === '/mp/info') { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); return res.end(JSON.stringify(info(roomOf(url.searchParams.get('room') || 'lan')))); }
  if (url.pathname === '/mp/ips') { const ips = []; for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) ips.push(a.address); res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); return res.end(JSON.stringify({ ok: true, ips, port: PORT })); } /* IPs deste PC: o jogo registra o mundo na nuvem com eles */
  if (url.pathname === '/mp/rooms') { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); return res.end(JSON.stringify({ ok: true, game: 'ilha_perdida', rooms: [...rooms.values()].map(info) })); }
  let p = decodeURIComponent(url.pathname); if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(ROOT, p)); if (!file.startsWith(ROOT) || /server\.m?js$|\.bat$|\.sh$/.test(file)) { res.writeHead(403); return res.end('proibido'); }
  fs.stat(file, (e, st) => { if (e || !st.isFile()) { res.writeHead(404); return res.end('não encontrado'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-cache' }); fs.createReadStream(file).pipe(res); });
});

// ---------- WebSocket mínimo (RFC 6455) ----------
function wsAccept(req, sock) {
  const key = req.headers['sec-websocket-key']; if (!key) return sock.destroy();
  const acc = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${acc}\r\n\r\n`); sock.setNoDelay(true);
  const c = { sock, buf: Buffer.alloc(0), frag: [], id: 0, name: '?', alive: true, local: isLocal(sock), R: roomOf(new URL(req.url, 'http://x').searchParams.get('room') || 'lan') };
  sock.on('data', (d) => { c.buf = Buffer.concat([c.buf, d]); parse(c); }); sock.on('close', () => drop(c)); sock.on('error', () => drop(c));
}
function parse(c) {
  for (;;) { const b = c.buf; if (b.length < 2) return; const fin = b[0] & 0x80, op = b[0] & 0x0f, masked = b[1] & 0x80; let len = b[1] & 0x7f, off = 2;
    if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); off = 4; } else if (len === 127) { if (b.length < 10) return; len = Number(b.readBigUInt64BE(2)); off = 10; }
    if (len > 64 * 1024 * 1024) return c.sock.destroy(); const mlen = masked ? 4 : 0; if (b.length < off + mlen + len) return;
    let data = b.subarray(off + mlen, off + mlen + len); if (masked) { const m = b.subarray(off, off + 4); data = Buffer.from(data); for (let i = 0; i < data.length; i++) data[i] ^= m[i & 3]; }
    c.buf = b.subarray(off + mlen + len);
    if (op === 8) { send(c, null, 8); return c.sock.end(); } if (op === 9) { send(c, data, 10); continue; } if (op === 10) continue;
    if (op === 1 || op === 2) c.frag = [data]; else if (op === 0) c.frag.push(data); if (!fin) continue;
    const msg = Buffer.concat(c.frag).toString('utf8'); c.frag = []; let o; try { o = JSON.parse(msg); } catch (e) { continue; } onMsg(c, o, msg); }
}
function send(c, data, op = 1) {
  if (!c || c.sock.destroyed) return; const p = data === null ? Buffer.alloc(0) : Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8'); let h;
  if (p.length < 126) { h = Buffer.from([0x80 | op, p.length]); } else if (p.length < 65536) { h = Buffer.alloc(4); h[0] = 0x80 | op; h[1] = 126; h.writeUInt16BE(p.length, 2); } else { h = Buffer.alloc(10); h[0] = 0x80 | op; h[1] = 127; h.writeBigUInt64BE(BigInt(p.length), 2); }
  c.sock.write(Buffer.concat([h, p]));
}
const sendJ = (c, o) => send(c, JSON.stringify(o));
function drop(c) {
  if (!c.alive) return; c.alive = false; try { c.sock.destroy(); } catch (e) { /* já fechado */ } const R = c.R, peers = R.peers;
  if (c === R.host) { R.host = null; R.world = null; for (const p of peers.values()) { sendJ(p, { t: 'hostgone' }); p.sock.end(); } peers.clear(); console.log(`[${R.key}] O dono saiu — mundo fechado.`); return; }
  if (peers.delete(c.id)) { console.log(`[${R.key}] ${c.name} saiu.`); const m = JSON.stringify({ t: 'leave', from: c.id }); if (R.host) send(R.host, m); for (const p of peers.values()) send(p, m); }
}
function onMsg(c, o, raw) {
  const R = c.R, peers = R.peers; const host = R.host;
  if (!c.id) { // primeira mensagem: quem é
    if (o.t !== 'hello') return c.sock.end();
    if (o.role === 'host') { if (!c.local) { sendJ(c, { t: 'denied', why: 'Só o computador que roda o servidor pode hospedar.' }); return c.sock.end(); } if (host) { sendJ(c, { t: 'denied', why: 'Este servidor já tem um mundo aberto.' }); return c.sock.end(); }
      c.id = 1; c.name = String(o.name || 'Dono').slice(0, 24); R.host = c; R.world = { name: R.official ? `Oficial #${R.key.slice(7)}` : String((o.world && o.world.name) || 'Mundo').slice(0, 40), pass: R.official ? '' : String((o.world && o.world.pass) || '') }; sendJ(c, { t: 'welcome', id: 1, host: true, official: R.official, room: R.key }); console.log(`[${R.key}] Mundo "${R.world.name}" aberto${R.world.pass ? ' (com senha)' : ''}.`); return; }
    if (!host) { sendJ(c, { t: 'denied', why: 'Nenhum mundo aberto neste IP agora. Peça para o dono abrir o mundo.' }); return c.sock.end(); }
    if (R.world.pass && String(o.pass || '') !== R.world.pass) { sendJ(c, { t: 'denied', why: 'Senha errada.' }); return c.sock.end(); }
    if (peers.size >= (R.official ? MAX_OFFICIAL : MAX_LAN)) { sendJ(c, { t: 'denied', why: R.official ? 'O mundo oficial está cheio (40/40).' : 'O mundo está cheio.' }); return c.sock.end(); }
    c.id = R.nextId++; c.name = String(o.name || 'Jogador').slice(0, 24); peers.set(c.id, c); sendJ(c, { t: 'welcome', id: c.id, host: false, world: R.world.name, official: R.official, room: R.key });
    sendJ(host, { t: 'join', from: c.id, name: c.name, pid: o.pid, look: o.look }); console.log(`[${R.key}] ${c.name} entrou (${(c.sock.remoteAddress || '').replace('::ffff:', '')}).`); return; }
  // repasse: to = id | 'all' | (sem 'to' = para o dono)
  o.from = c.id; const m = JSON.stringify(o);
  if (o.t === 'ps' && Array.isArray(o.p)) { c.pos = o.p; c.psN = (c.psN || 0) + 1; } /* posição de cada jogador (para mandar o estado só para quem está perto) */
  if (o.to === 'all' && o.t === 'ps' && peers.size > 6) { const far = c.psN % 12 === 0; /* longe: ~1x/s (lista, mapa, nomes) */ if (c !== host && host) send(host, m); for (const p of peers.values()) { if (p === c) continue; if (far || !p.pos || !c.pos || Math.hypot(p.pos[0] - c.pos[0], p.pos[2] - c.pos[2]) < 450) send(p, m); } }
  else if (o.to === 'all') { if (c !== host && host) send(host, m); for (const p of peers.values()) if (p !== c) send(p, m); }
  else if (typeof o.to === 'number') { const d = o.to === 1 ? host : peers.get(o.to); if (d && d !== c) send(d, m); }
  else if (c !== host && host) send(host, m);
}
const onUpgrade = (req, sock) => { if (new URL(req.url, 'http://x').pathname !== '/mp') return sock.destroy(); wsAccept(req, sock); };
server.on('upgrade', onUpgrade);
server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `A porta ${PORT} já está em uso — feche o outro servidor ou use outra porta (node server.mjs 8791).` : e); process.exit(1); });
server.listen(PORT, '0.0.0.0', () => {
  const ips = []; for (const [n, list] of Object.entries(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) ips.push([a.address, n]);
  console.log('==============================================');
  console.log('  ILHA PERDIDA — servidor do mundo ligado');
  console.log('==============================================');
  console.log(`Jogue aqui neste PC:  http://localhost:${PORT}/?host=1`);
  for (const [ip, n] of ips) console.log(`Amigos abrem no navegador:  http://${ip}:${PORT}   (${n}${ip.startsWith('26.') ? ' — Radmin VPN' : ''})`);
  console.log('(ou, no jogo, Multijogador → Entrar e colocam só o IP)');
  // também na porta 80: quem digitar só o IP no navegador (sem :porta) cai no jogo em vez de "conexão recusada"
  if (PORT !== 80) { const s80 = http.createServer(server.listeners('request')[0]); s80.on('upgrade', onUpgrade);
    s80.on('error', (e) => console.log(`(porta 80 indisponível${e.code === 'EACCES' ? ' — sem permissão' : e.code === 'EADDRINUSE' ? ' — outro programa está usando' : ''}: os amigos precisam digitar o IP com :${PORT})`));
    s80.listen(80, '0.0.0.0', () => { for (const [ip] of ips) console.log(`Também funciona só com o IP:  http://${ip}`); }); }
  console.log('Deixe esta janela aberta enquanto jogarem. Ctrl+C fecha o servidor.');
  if (!process.env.NO_BROWSER) { const u = `http://localhost:${PORT}/?host=1`; const cmd = process.platform === 'win32' ? `start "" "${u}"` : process.platform === 'darwin' ? `open "${u}"` : `xdg-open "${u}"`; exec(cmd, () => {}); }
});
setInterval(() => { for (const R of rooms.values()) for (const c of [R.host, ...R.peers.values()]) if (c) send(c, null, 9); }, 20000);
