// Mundo na nuvem (Firebase — Realtime Database, pela API REST, sem biblioteca):
//  • O dono marca o mundo como "na nuvem". Enquanto ele joga, o jogo salva uma cópia do mundo em worlds/<id> e registra
//    os IPs do PC dele em ips/<ip> (assim o amigo acha o mundo digitando o mesmo IP de sempre).
//  • Amigo em "ENTRAR COM IP": se o dono está online, entra direto no PC dele (como antes). Se o dono está offline,
//    o jogo acha o mundo na nuvem e o amigo entra nele assim mesmo (o tempo passou: armário gastou, comida estragou…).
//    Enquanto o amigo joga, o mundo continua sendo salvo na nuvem; quando o dono voltar, ele carrega a versão mais nova.
//  • Configuração: assets/firebase.json → { "databaseURL": "https://SEU-PROJETO-default-rtdb.firebaseio.com" }
//    (opcional "secret" se as regras pedirem autenticação). Passo a passo no FIREBASE.md.
export const ONLINE_MS = 3 * 60 * 1000;
export const DEFAULT_DB = 'https://ilha-perdida-3c576-default-rtdb.firebaseio.com'; /* banco do jogo (vale também no arquivo único, sem a pasta assets) */
export class Cloud {
  constructor(g) { this.g = g; this.cfg = null; this._ips = null; this._busy = false; this.last = 0; }
  async config() { if (this.cfg !== null) return this.cfg; let c = null; try { const r = await fetch('assets/firebase.json', { cache: 'no-store' }); if (r.ok) c = await r.json(); } catch (e) { c = null; }
    const s = this.g.settings || {}; if (s.fbUrl) c = { ...(c || {}), databaseURL: s.fbUrl }; if (!c || !c.databaseURL || /SEU-PROJETO/i.test(c.databaseURL)) c = { ...(c || {}), databaseURL: DEFAULT_DB };
    if (!c || !c.databaseURL || /SEU-PROJETO/i.test(c.databaseURL) || !/^https:\/\//.test(c.databaseURL)) c = false; this.cfg = c; return c; }
  on() { return !!this.cfg; }
  url(path) { const c = this.cfg; let u = c.databaseURL.replace(/\/+$/, '') + '/' + path + '.json'; if (c.secret) u += '?auth=' + encodeURIComponent(c.secret); return u; }
  key(ip) { return 'ip_' + String(ip || '').trim().replace(/^https?:\/\//, '').replace(/[:/].*$/, '').replace(/[^a-zA-Z0-9]/g, '_').toLowerCase(); }
  async _get(path) { const r = await fetch(this.url(path), { cache: 'no-store' }); if (!r.ok) throw new Error('nuvem ' + r.status); return r.json(); }
  async _put(path, v) { const r = await fetch(this.url(path), { method: 'PUT', body: JSON.stringify(v) }); if (!r.ok) throw new Error('nuvem ' + r.status); return true; }
  // IPs deste PC: os da rede (pelo servidor do "Hospedar mundo.bat") e o IP público (se der para descobrir)
  async myIps() { if (this._ips) return this._ips; const out = new Set(); try { if (location.protocol === 'http:' && location.port) { const r = await fetch('/mp/ips', { cache: 'no-store' }); const j = await r.json(); for (const ip of j.ips || []) out.add(ip); } } catch (e) { /* sem servidor */ }
    try { const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 4000); const r = await fetch('https://api.ipify.org?format=json', { signal: ctl.signal }); clearTimeout(tm); const j = await r.json(); if (j.ip) out.add(j.ip); } catch (e) { /* sem internet */ }
    this._ips = [...out]; return this._ips; }
  // sobe o mundo (de tempos em tempos) e avisa que está online
  async publish(save, meta) { if (this._busy) return false; const c = await this.config(); if (!c) return false; this._busy = true;
    try { await this._put('worlds/' + meta.id, { name: meta.name, day: meta.day, at: Date.now(), owner: meta.owner || '', pass: meta.pass || '', seen: Date.now(), data: JSON.stringify(save) });
      for (const ip of await this.myIps()) await this._put('ips/' + this.key(ip), { id: meta.id, name: meta.name, seen: Date.now(), host: !!meta.host });
      if (meta.code) await this._put('ips/' + this.key(meta.code), { id: meta.id, name: meta.name, seen: Date.now(), host: !!meta.host }); this.last = Date.now(); return true; }
    catch (e) { console.warn('nuvem:', e); return false; } finally { this._busy = false; } }
  // procura pelo IP (ou pelo código do mundo)
  async find(ipOrCode) { const c = await this.config(); if (!c) return null; let ref = null; try { ref = await this._get('ips/' + this.key(ipOrCode)); } catch (e) { ref = null; }
    const id = ref && ref.id ? ref.id : null; if (!id) return null; let w = null; try { w = await this._get('worlds/' + id); } catch (e) { w = null; } if (!w || !w.data) return null;
    return { id, name: w.name, day: w.day, at: w.at, owner: w.owner, pass: w.pass, online: !!(ref.host && Date.now() - (ref.seen || 0) < ONLINE_MS), data: w.data }; }
  async fetchWorld(id) { const c = await this.config(); if (!c) return null; try { return await this._get('worlds/' + id); } catch (e) { return null; } }
}
