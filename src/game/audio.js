// Áudio procedural (Web Audio): ambiente, passos por superfície, coleta, combate, clima e música.
// Todos os sons são sintetizados em tempo real — não há arquivos de áudio externos.
const GUNSND = new Set(['barrett', 'pistol', 'rifle', 'shotgun', 'sniper', 'harpoon', 'laser', 'minigun']); /* tiros de robô também usam o som das armas reais */
// trechos de motor constante das gravações (carro: a acelerada no meio fica de fora)
const ENG_LOOP = { carro: [8.0, 15.4] }; // moto: _motoSet (gravação com subida de giro)
export class GameAudio {
  constructor() { this.ctx = null; this.vol = { master: 0.8, sfx: 0.9, music: 0.35, ambient: 0.7 }; this.musicOn = true; this.lastPlay = {}; this.amb = {}; this.nextBird = 0; this.nextCricket = 0; this.nextMusic = 6; this.nextDrip = 0; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.connect(this.master); this.music = c.createGain(); this.music.connect(this.master); this.ambG = c.createGain(); this.ambG.connect(this.master);
    const len = c.sampleRate * 2; this.noise = c.createBuffer(1, len, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // brown noise para vento
    this.brown = c.createBuffer(1, len, c.sampleRate); const b = this.brown.getChannelData(0); let last = 0; for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = last * 3.5; }
    this.amb.wind = this._loop(this.brown, 'lowpass', 500); this.amb.rain = this._loop(this.noise, 'highpass', 900); this.amb.fire = this._loop(this.noise, 'bandpass', 600);
    this.amb.water = this._loop(this.noise, 'bandpass', 350);
    this.applyVolumes();
    // sons de tiro gravados (arquivos): pistola, fuzil de assalto, escopeta e fuzil de precisão
    this.samples = {}; this.sampleGain = { vaca: 1.0, ovelha: 1.0, pato1: 1.0, pato2: 1.0, pato3: 1.0, asa_pato: 0.9, acerto_animal: 1.0, cervo: 1.0, barrett: 1.6, trilho: 0.55, buzina_trem: 0.9, buzina_moto: 1.0, buzina_carro: 1.0, pistol: 1.5, rifle: 1.0, shotgun: 0.95, sniper: 1.0, tinnitus: 0.7, smokegren: 1.0, barulhenta: 1.0, helicoptero: 1.1, armando_bastao: 1.0, disparo: 1.2, dor: 1.0, vomit: 1.1, galo: 0.9, coruja: 0.7, natureza: 1.0, treefall: 1.0, toras: 1.0, pedras_caindo: 1.0, ferro: 1.0, raio: 1.25, tempestade: 1.0, abelha: 1.6, colmeia: 0.5, formiga: 0.8, escorpiao: 0.55, fogueira: 1.4, aranha: 0.8, rinoceronte: 1.1, tigre: 1.0, drone: 1.5, carro: 2.4, moto: 0.75, sentinela: 0.7, risada: 0.55, bunker_porta: 1.2, bunker_aviso: 1.0, bunker_alarme: 1.1, aviao: 1.6, galinha_fugindo: 1.0, macarico_liga: 1.0, macarico_loop: 0.8, macarico_desliga: 1.0, meteoro_passando: 1.2, meteoro_caindo: 1.6, passo1: 1, passo2: 1, passo3: 1, passo4: 1, radio_sinal: 0.9, radio_curto: 0.9, som_ambiente: 1, grilo_noite: 0.8, noite: 1, perto_de_rios: 1, robo_andando: 1, gancho_disparo: 1.1, gancho_trava: 1.2, gancho_puxa: 0.9, deslize: 1.1, minerar: 0.9, dor_tiro: 1.15, dor_queda: 1.15, dor_sede: 1.15, dor_golpe: 1.15, dor_doenca: 1.15, dor_explosao: 1.15, dor_frio: 1.15, dor_fome: 1.15, dor_fogo: 1.15, serra_lenta: 0.8, serra_corte: 0.9, serra_acelera: 0.9, serra_liga: 0.85, serra_solta: 0.85, lobos: 0.45, coruja2: 0.45 };
    for (const k of ['vaca', 'ovelha', 'pato1', 'pato2', 'pato3', 'asa_pato', 'acerto_animal', 'cervo', 'barrett', 'trilho', 'buzina_trem', 'buzina_moto', 'buzina_carro', 'pistol', 'rifle', 'shotgun', 'sniper', 'skill', 'mechastep', 'spindown', 'tinnitus', 'smokegren', 'barulhenta', 'helicoptero', 'armando_bastao', 'disparo', 'dor', 'vomit', 'galo', 'coruja', 'natureza', 'treefall', 'toras', 'pedras_caindo', 'ferro', 'raio', 'tempestade', 'abelha', 'colmeia', 'formiga', 'escorpiao', 'fogueira', 'aranha', 'rinoceronte', 'tigre', 'drone', 'carro', 'moto', 'sentinela', 'risada', 'riso_h1', 'riso_h2', 'riso_h3', 'riso_h4', 'riso_h5', 'riso_m1', 'riso_m2', 'riso_m3', 'riso_m4', 'riso_m5', 'riso_m6', 'riso_m7', 'riso_m8', 'riso_m9', 'riso_m10', 'riso_m11', 'riso_m12', 'bunker_porta', 'bunker_aviso', 'bunker_alarme', 'aviao', 'galinha_fugindo', 'macarico_liga', 'macarico_loop', 'macarico_desliga', 'meteoro_passando', 'meteoro_caindo', 'passo1', 'passo2', 'passo3', 'passo4', 'radio_sinal', 'radio_curto', 'som_ambiente', 'grilo_noite', 'noite', 'perto_de_rios', 'robo_andando', 'gancho_disparo', 'gancho_trava', 'gancho_puxa', 'deslize', 'minerar', 'dor_tiro', 'dor_queda', 'dor_sede', 'dor_golpe', 'dor_doenca', 'dor_explosao', 'dor_frio', 'dor_fome', 'dor_fogo', 'serra_lenta', 'serra_corte', 'serra_acelera', 'serra_liga', 'serra_solta', 'lobos', 'coruja2', 'molotov_acende', 'garrafa_quebrando', 'fogo_no_chao', 'xixi', 'coco']) fetch(`assets/audio/${k}.mp3`).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then((buf) => { this.samples[k] = buf; }).catch(() => {});
  }
  // som longo posicional que segue a distância/direção do jogador e pode ser abaixado aos poucos (sirene da granada barulhenta)
  voice(name, o = {}) {
    const c = this.ctx, buf = this.samples && this.samples[name]; if (!c || c.state !== 'running' || !buf) return null;
    const s = c.createBufferSource(); s.buffer = buf; s.loop = !!o.loop; if (o.loop && o.loopStart) { s.loopStart = o.loopStart; s.loopEnd = buf.duration; } /* laço depois do começo (ex.: acende 1 vez, depois só a chama) */ const g = c.createGain(); g.gain.value = 0; const pan = o.at ? this._mkPan() : c.createStereoPanner(); s.connect(g); g.connect(pan); pan.connect(this.sfx); s.start();
    const v = { src: s, base: (o.vol ?? 1) * (this.sampleGain[name] || 1), at: o.at, max: o.max || 150, ref: o.ref, mul: 1, done: false,
      update: () => { if (v.done) return; let fall = 1, p = 0; const L = v.at && this.listener && this.listener(); if (L) { const dx = v.at[0] - L.eye[0], dz = v.at[2] - L.eye[2], d = Math.hypot(dx, dz); fall = this._fall(d, v.max, v.ref); p = Math.max(-1, Math.min(1, -Math.sin(Math.atan2(dx, dz) - L.yaw) * Math.min(1, d / 3))); }
        g.gain.setTargetAtTime(v.base * fall * v.mul, c.currentTime, 0.05); if (v.at) this._aimPan(pan, v.at, true); else pan.pan.setTargetAtTime(p, c.currentTime, 0.05); },
      stop: (fade = 0.3) => { if (v.done) return; v.done = true; g.gain.setTargetAtTime(0, c.currentTime, Math.max(0.02, fade / 4)); setTimeout(() => { try { s.stop(); s.disconnect(); g.disconnect(); pan.disconnect(); } catch (e) { /* já parou */ } }, fade * 1000 + 200); } };
    s.onended = () => { v.done = true; }; v.update(); return v;
  }
  _sample(name, o) { const c = this.ctx, buf = this.samples && this.samples[name]; if (!buf) return false; const s = c.createBufferSource(); s.buffer = buf; s.playbackRate.value = (o.rate || 1) * (0.97 + Math.random() * 0.06);
    const g = c.createGain(); g.gain.value = (o.vol ?? 1) * (this.sampleGain[name] || 1); s.connect(g); g.connect(this.sfx); s.start(c.currentTime + (o.delay || 0)); return true; }
  // contador Geiger real (arquivo de áudio) em laço, volume e ritmo conforme a exposição (0 = desligado)
  setGeiger(level) {
    if (!this.ctx || this.ctx.state !== 'running') return; const c = this.ctx;
    if (!this._gBuf && !this._gLoading) { this._gLoading = true; fetch('assets/audio/geiger.mp3').then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then((buf) => { this._gBuf = buf; }).catch(() => { this._gFail = true; }); }
    if (level > 0.01 && this._gBuf && !this._gSrc) { const s = c.createBufferSource(); s.buffer = this._gBuf; s.loop = true; const g = c.createGain(); g.gain.value = 0; s.connect(g); g.connect(this.sfx); s.start(0, Math.random() * 8); this._gSrc = s; this._gGain = g; }
    if (this._gSrc) { const t = c.currentTime; this._gGain.gain.setTargetAtTime(Math.min(1, level) * 0.9, t, 0.25); this._gSrc.playbackRate.setTargetAtTime(0.85 + Math.min(1, level) * 0.45, t, 0.4);
      if (level <= 0.01) { this._gOffT = this._gOffT || t; if (t - this._gOffT > 1.5) { try { this._gSrc.stop(); } catch (e) {} this._gSrc = null; this._gOffT = 0; } } else this._gOffT = 0; }
    else if (level > 0.01 && this._gFail && Math.random() < 0.15) this.play('geiger', { n: 2 + Math.floor(level * 5) });
  }
  applyVolumes() { if (!this.ctx) return; this.master.gain.value = this.vol.master; this.sfx.gain.value = this.vol.sfx; this.music.gain.value = this.musicOn ? this.vol.music : 0; this.ambG.gain.value = this.vol.ambient; }
  _loop(buf, type, freq) { const c = this.ctx; const s = c.createBufferSource(); s.buffer = buf; s.loop = true; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; const g = c.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.ambG); s.start(); return { s, f, g }; }
  _env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  // motor do veículo em laço: dente-de-serra grave + harmônico + ronco filtrado; rotação pela velocidade
  engineStart() { const c = this.ctx; if (!c || this._eng) return; const o1 = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain(); o1.type = 'sawtooth'; o2.type = 'square'; lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 2;
    g.gain.value = 0; o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(this.sfx); o1.frequency.value = 42; o2.frequency.value = 21; o1.start(); o2.start(); g.gain.linearRampToValueAtTime(0.07, c.currentTime + 0.6); this._eng = { o1, o2, lp, g }; }
  // motor: acelerando o giro sobe (moto mais aguda e rasgada); soltando, cai
  // moto (gravação nova): marcha lenta = trecho final [5,0–5,95 s]; acelerando = toca a subida do giro desde o começo e segura no trecho de giro alto [3,0–4,6 s] até soltar o acelerador
  _motoSet(rpm, thr) { const e = this._eng, c = this.ctx, t = c.currentTime, buf = this.samples.moto, G = 0.42 * (this.sampleGain.moto || 1);
    if (!e.idle) { e.g.gain.setTargetAtTime(0, t, 0.1); const src = c.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = 5.02; src.loopEnd = 5.93; const g = c.createGain(); g.gain.value = 0; src.connect(g); g.connect(this.sfx); src.start(t, 5.02 + Math.random() * 0.8); e.idle = { src, g }; }
    const on = thr > 0.1;
    if (on && !e.acc) { const src = c.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = 3.0; src.loopEnd = 4.58; const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(G, t + 0.12); src.connect(g); g.connect(this.sfx); src.start(t, Math.min(2.8, 0.15 + rpm * 2.6)); e.acc = { src, g }; }
    if (!on && e.acc) { const a = e.acc; a.g.gain.cancelScheduledValues(t); a.g.gain.setValueAtTime(a.g.gain.value, t); a.g.gain.linearRampToValueAtTime(0, t + 0.45); try { a.src.stop(t + 0.5); } catch (x) { /* ok */ } e.acc = null; }
    if (e.acc) e.acc.src.playbackRate.setTargetAtTime(0.92 + rpm * 0.16, t, 0.4);
    e.idle.src.playbackRate.setTargetAtTime(0.85 + rpm * 0.35, t, 0.3); e.idle.g.gain.setTargetAtTime(G * (e.acc ? 0.12 : 0.55 + rpm * 0.35), t, e.acc ? 0.15 : 0.35); }
  engineSet(rpm, load, moto, thr = 0) { const e = this._eng; if (!e) return; if (moto && this.samples && this.samples.moto) return this._motoSet(rpm, thr); const nm = moto ? 'moto' : 'carro'; const buf = this.samples && this.samples[nm];
    if (buf) { const c = this.ctx, t = c.currentTime; if (!e.smp || e.smp.nm !== nm) { if (e.smp) { try { e.smp.src.stop(); } catch (x) { /* já parado */ } } const src = c.createBufferSource(); src.buffer = buf; src.loop = true; const g = c.createGain(); g.gain.value = 0; src.connect(g); g.connect(this.sfx); const LR = ENG_LOOP[nm]; let off = Math.random() * buf.duration * 0.8; if (LR && buf.duration > LR[1]) { src.loopStart = LR[0]; src.loopEnd = LR[1]; off = LR[0] + Math.random() * (LR[1] - LR[0]); } /* só o trecho de motor constante: a gravação tem uma acelerada no meio (16 s) que fazia parecer que estava sempre acelerando */ src.start(t, off); e.smp = { nm, src, g }; e.g.gain.setTargetAtTime(0, t, 0.1); }
      e.smp.src.playbackRate.setTargetAtTime((moto ? 0.8 : 0.75) + rpm * (moto ? 0.75 : 0.6) + load * 0.06, t, 0.12); e.smp.g.gain.setTargetAtTime((0.8 + rpm * 0.4 + load * 0.25) * (this.sampleGain[nm] || 1) * 0.6, t, 0.2); return; } const t = this.ctx.currentTime, f = moto ? 62 + rpm * 230 + load * 22 : 40 + rpm * 120 + load * 14; e.o1.frequency.setTargetAtTime(f, t, 0.12); e.o2.frequency.setTargetAtTime(f * 0.5, t, 0.12); e.lp.frequency.setTargetAtTime(380 + rpm * 900 + load * 300, t, 0.15); e.g.gain.setTargetAtTime(0.11 + rpm * 0.08 + load * 0.06, t, 0.2); }
  engineStop() { const e = this._eng; if (!e) return; const t = this.ctx.currentTime; for (const k of ['idle', 'acc']) if (e[k]) { e[k].g.gain.cancelScheduledValues(t); e[k].g.gain.setTargetAtTime(0, t, 0.1); try { e[k].src.stop(t + 0.6); } catch (x) { /* ok */ } } if (e.smp) { e.smp.g.gain.setTargetAtTime(0, t, 0.15); try { e.smp.src.stop(t + 0.8); } catch (x) { /* ok */ } } e.g.gain.setTargetAtTime(0, t, 0.15); e.o1.stop(t + 0.8); e.o2.stop(t + 0.8); this._eng = null; }
  _noise(t, dur, type, freq, q, peak, dest = this.sfx, a = 0.004) {
    const c = this.ctx; const s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    const g = c.createGain(); this._env(g, t, a, peak, dur); s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 1.5); s.stop(t + a + dur + 0.05); return f;
  }
  _tone(t, type, f0, f1, dur, peak, dest = this.sfx, a = 0.005) {
    const c = this.ctx; const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + a + dur);
    const g = c.createGain(); this._env(g, t, a, peak, dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + a + dur + 0.05); return o;
  }
  // tiro de outro jogador/NPC: estéreo pela direção, bem alto perto da fonte e espalhando — mais baixo, abafado (perde os agudos)
  // e atrasado com a distância (o som anda ~343 m/s); de longe ganha um eco. Atrás de você fica um pouco mais abafado.
  _gunAt(name, o) { const c = this.ctx, L = this.listener(); if (!L) return; const dx = o.at[0] - L.eye[0], dz = o.at[2] - L.eye[2], dy = (o.at[1] || 0) - (L.eye[1] || 0); const d = Math.hypot(dx, dz, dy); const big = o.big || (o.vol || 1) > 1.5; const max = big ? 520 : 320; if (d > max) return; /* Barrett e armas pesadas: ouvidas a 500 m (com direção); as outras até 300 m, bem baixinho */
    const fall = Math.max(1 / (1 + Math.pow(d / 22, 1.35)), (big ? 0.34 : 0.09) * Math.pow(1 - d / max, 0.7)); const ang = Math.atan2(dx, dz) - L.yaw; const side = -Math.sin(ang), front = Math.cos(ang);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.max(700, 16000 / (1 + d / 45)) * (front < -0.2 ? 0.7 : 1); lp.Q.value = 0.5;
    const pan = this._mkPan(); this._aimPan(pan, o.at, false); lp.connect(pan); pan.connect(this.sfx);
    const delay = Math.min(2.5, d / 343); const saved = this.sfx; this.sfx = lp;
    try { this._play(name, { ...o, at: null, vol: (o.vol ?? 1) * fall, delay }); if (d > 70 && this.samples && this.samples[name]) this._sample(name, { vol: (o.vol ?? 1) * fall * 0.35, delay: delay + 0.18 + Math.min(0.6, d / 900), rate: 0.94 }); } finally { this.sfx = saved; }
    setTimeout(() => { try { pan.disconnect(); lp.disconnect(); } catch (e) {} }, 9000); }
  // som posicional estéreo: volume pela distância e lado (esquerda/direita) em relação à câmera
  play(name, o = {}) {
    if (o.at && GUNSND.has(name) && this.ctx && this.ctx.state === 'running' && this.listener) return this._gunAt(name, o);
    if (o.at && this.ctx && this.ctx.state === 'running' && this.listener) { const L = this.listener(); if (L) { const dx = o.at[0] - L.eye[0], dz = o.at[2] - L.eye[2]; const d = Math.hypot(dx, dz); const max = o.max || 60; if (d > max) return; const fall = this._fall(Math.hypot(d, (o.at[1] ?? L.eye[1]) - L.eye[1]), max, o.ref);
      const pan = this._mkPan(); this._aimPan(pan, o.at, false); pan.connect(this.sfx); const saved = this.sfx; this.sfx = pan;
      try { this._play(name, { ...o, at: null, far: true, vol: (o.vol ?? 1) * fall }); } finally { this.sfx = saved; } setTimeout(() => { try { pan.disconnect(); } catch (e) {} }, 6000); return; } }
    return this._play(name, o);
  }
  canLaugh() { return !this.ctx || this.ctx.currentTime >= (this._painUntil || 0); } // não começa a rir no meio de um gemido de dor
  _play(name, o = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    // dor do jogador: um som de dor diferente para cada situação (tiro, queda, golpe, explosão, fogo, doença, fome, sede, frio)
    // a própria voz: risada do kuru e dor/gemido nunca tocam juntos (um espera o outro acabar)
    { const own = !o.far && !o.at, now1 = this.ctx.currentTime; if (own && (name === 'pain' || name === 'groan') && now1 < (this._laughUntil || 0)) return; if (own && /^riso_/.test(name)) { const b = this.samples && this.samples[name]; if (!b) return; this._laughUntil = now1 + (b.duration || 2) + 0.15; return this._sample(name, o); } }
    if (name === 'pain') { const k = 'dor_' + (o.kind || 'golpe'); if (this.samples && this.samples[k]) { const now0 = this.ctx.currentTime; if (this._painT && now0 - this._painT < 0.4) return; this._painT = now0; if (!o.far) this._painUntil = now0 + ((this.samples[k] && this.samples[k].duration) || 1) + 0.2; return this._sample(k, { ...o, rate: ((o.f0 || 150) > 180 ? 1.12 : 1), vol: (o.vol ?? 1) * (o.big ? 1.1 : 0.95) }); } name = 'groan'; }
    if (name === 'groan' && this.samples && this.samples.dor) { const now0 = this.ctx.currentTime; if (this._dorT && now0 - this._dorT < 0.9) return; this._dorT = now0; if (!o.far) this._painUntil = now0 + ((this.samples.dor && this.samples.dor.duration) || 1) + 0.2; return this._sample('dor', { ...o, rate: (o.big ? 0.95 : 1.02) * ((o.f0 || 150) > 180 ? 1.12 : 1), vol: (o.vol ?? 1) * (o.big ? 1.15 : 0.95) }); }
    if (name === 'static' && this.samples && this.samples.radio_curto && this._sample('radio_curto', o)) return; /* interferência do rádio (som real) */
    if (name === 'step' && o.surface !== 'water' && this.samples && this.samples.passo1) { const k = 'passo' + (1 + Math.floor(Math.random() * 4)); const v = o.vol ?? 0.6; const run = o.run ?? v >= 0.85, crouch = v < 0.4; /* passos reais: andando mais lento, correndo acelerado */ if (this._sample(k, { ...o, rate: (run ? 1.18 : crouch ? 0.8 : 0.9) + Math.random() * 0.08, vol: v * (run ? 1 : 0.75) })) return; }
    if ((name === 'laser' || name === 'minigun') && this.samples && this.samples.rifle) { if (name === 'minigun') { const n0 = this.ctx.currentTime; if (this._mgT && n0 - this._mgT < 0.07) return; this._mgT = n0; } if (this._sample('rifle', { ...o, rate: name === 'minigun' ? 1.18 + Math.random() * 0.06 : 0.92 + Math.random() * 0.06, vol: (o.vol ?? 1) * (name === 'minigun' ? 0.75 : 0.9) })) return; } /* armas dos robôs: som de arma real */
    if (this.samples && this.samples[name] && this._sample(name, o)) return;
    { const alias = { tigerRoar: 'tigre', rhinoRoar: 'rinoceronte' }[name]; if (alias && this.samples && this.samples[alias] && this._sample(alias, o)) return; } // rugidos gravados
    const now = this.ctx.currentTime; if (this.lastPlay[name] && now - this.lastPlay[name] < 0.04) return; this.lastPlay[name] = now;
    const t = now + 0.005, v = o.vol ?? 1, R = Math.random;
    switch (name) {
      case 'step': { const s = o.surface || 'grass';
        if (s === 'grass') this._noise(t, 0.09, 'lowpass', 700 + R() * 300, 0.7, 0.18 * v);
        else if (s === 'sand') this._noise(t, 0.12, 'lowpass', 1400, 0.5, 0.12 * v);
        else if (s === 'wood') { this._noise(t, 0.06, 'bandpass', 450, 2, 0.3 * v); this._tone(t, 'sine', 140, 90, 0.07, 0.12 * v); }
        else if (s === 'stone') { this._noise(t, 0.05, 'highpass', 1800, 0.8, 0.12 * v); this._tone(t, 'sine', 110, 80, 0.04, 0.08 * v); }
        else if (s === 'water') { this._noise(t, 0.16, 'bandpass', 1100 + R() * 500, 1.2, 0.2 * v); }
        else if (s === 'snow') this._noise(t, 0.13, 'bandpass', 900, 0.8, 0.15 * v);
        break; }
      case 'jump': this._noise(t, 0.12, 'bandpass', 600, 1, 0.08); break;
      case 'ladder': this._tone(t, 'triangle', 620 + R() * 120, 540, 0.08, 0.1 * v); this._noise(t, 0.05, 'bandpass', 2400, 3, 0.12 * v); break; // degrau de metal
      case 'ladderSlide': this._noise(t, 0.5, 'bandpass', 3200 + R() * 600, 6, 0.16 * v); this._tone(t, 'sawtooth', 900, 700, 0.45, 0.025 * v); break;
      case 'suppressed': { const rr = o.rate || 1; this._noise(t, 0.09, 'bandpass', 1100 * rr, 1.2, 0.5 * v); this._noise(t, 0.03, 'highpass', 3500, 0.7, 0.22 * v); this._tone(t, 'sine', 160 * rr, 60, 0.08, 0.35 * v); this._tone(t + 0.01, 'triangle', 900 * rr, 300, 0.05, 0.08 * v); break; } // tiro com silenciador (abafado)
      case 'pin': this._tone(t, 'triangle', 2600, 2200, 0.05, 0.12 * v); this._noise(t + 0.06, 0.04, 'highpass', 4000, 1, 0.1 * v); this._tone(t + 0.12, 'square', 1300, 900, 0.04, 0.05 * v); break; // pino puxado + alavanca
      case 'flashbang': this._noise(t, 0.45, 'highpass', 900, 0.5, 1.2 * v, this.sfx, 0.001); this._tone(t, 'sine', 120, 40, 0.4, 0.9 * v); break;
      case 'rumble': this._noise(t, 3.2, 'lowpass', 90, 1, 0.6 * v); this._tone(t, 'sine', 34, 24, 3, 0.35 * v); break; // tremor de terra
      case 'wind': this._noise(t, 2.6, 'bandpass', 420, 0.5, 0.25 * v); break; // rajada
      case 'carHorn': for (const [d, l] of [[0, 0.55]]) { this._tone(t + d, 'square', 392, 392, l, 0.1 * v); this._tone(t + d, 'square', 494, 494, l, 0.08 * v); this._tone(t + d, 'sawtooth', 196, 196, l, 0.04 * v); } break; // buzina do carro
      case 'trainHorn': for (const f of [311, 370, 466]) { this._tone(t, 'sawtooth', f, f * 0.99, 1.6, 0.07 * v); this._tone(t + 1.9, 'sawtooth', f, f * 0.99, 0.9, 0.06 * v); } this._tone(t, 'square', 155, 155, 1.6, 0.03 * v); break; // apito do trem (acorde grave, longo-curto)
      case 'trainClack': this._noise(t, 0.05, 'bandpass', 1800, 2, 0.25 * v); this._noise(t + 0.13, 0.05, 'bandpass', 1500, 2, 0.22 * v); this._tone(t, 'sine', 70, 55, 0.25, 0.12 * v); this._noise(t, 0.5, 'lowpass', 300, 1, 0.08 * v); break; // rodas batendo nas emendas dos trilhos
      case 'torchHiss': this._noise(t, 0.4, 'bandpass', 2600, 0.8, 0.09 * v); this._noise(t, 0.4, 'lowpass', 500, 1, 0.05 * v); if (Math.random() < 0.4) this._noise(t + Math.random() * 0.2, 0.03, 'highpass', 4000, 1, 0.08 * v); break; // chama do maçarico chiando (com estalos de faísca)
      case 'motoHorn': this._tone(t, 'square', 620, 620, 0.35, 0.09 * v); this._tone(t, 'square', 740, 740, 0.35, 0.06 * v); break;
      case 'tirePop': this._noise(t, 0.18, 'highpass', 900, 1, 0.5 * v); this._tone(t, 'sine', 120, 50, 0.2, 0.25 * v); this._noise(t + 0.05, 0.9, 'lowpass', 1500, 1, 0.1 * v); break;
      case 'carBoom': this._noise(t, 1.6, 'lowpass', 260, 1, 0.9 * v); this._tone(t, 'sine', 70, 28, 1.2, 0.6 * v); this._noise(t + 0.1, 2.4, 'bandpass', 900, 0.6, 0.18 * v); break;
      case 'horn': for (let i = 0; i < 10; i++) { const d = i * 0.6; this._tone(t + d, 'sawtooth', 420, 400, 0.45, 0.22 * v); this._tone(t + d, 'square', 840, 820, 0.45, 0.06 * v); } break; // buzina da granada barulhenta
      case 'shout': { const c = this.ctx, f0 = (o.f0 || 170) * (0.9 + R() * 0.2), dur = 0.5 + R() * 0.2; const src = c.createOscillator(); src.type = 'sawtooth'; src.frequency.setValueAtTime(f0 * 1.3, t); src.frequency.linearRampToValueAtTime(f0 * 1.5, t + 0.12); src.frequency.exponentialRampToValueAtTime(f0, t + dur);
        const out = c.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.35 * v, t + 0.03); out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        const f1 = c.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 800; f1.Q.value = 4; const f2 = c.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1250; f2.Q.value = 5; src.connect(f1); src.connect(f2); f1.connect(out); f2.connect(out); out.connect(this.sfx); src.start(t); src.stop(t + dur + 0.05); break; }
      case 'butcher': this._noise(t, 0.12, 'lowpass', 900, 0.8, 0.35 * v); this._noise(t + 0.05, 0.18, 'bandpass', 500, 2, 0.25 * v); this._tone(t, 'sine', 160, 70, 0.12, 0.2 * v); break;
      case 'swapWeapon': this._noise(t, 0.12, 'bandpass', 1500, 1.5, 0.12 * v); this._tone(t + 0.08, 'square', 700, 500, 0.04, 0.05 * v); break;
      case 'land': this._tone(t, 'sine', 90, 45, 0.15, 0.3 * v); this._noise(t, 0.1, 'lowpass', 500, 0.7, 0.25 * v); break;
      case 'climb': this._noise(t, 0.2, 'lowpass', 900, 0.6, 0.15); this._noise(t + 0.3, 0.1, 'lowpass', 700, 0.6, 0.15); break;
      case 'swing': { const f = this._noise(t, 0.18, 'bandpass', 500, 2, 0.12); f.frequency.exponentialRampToValueAtTime(2500, t + 0.15); break; }
      case 'chop': this._tone(t, 'sine', 210, 95, 0.12, 0.45); this._noise(t, 0.09, 'bandpass', 900, 1.5, 0.4); this._noise(t + 0.02, 0.25, 'lowpass', 400, 0.6, 0.12); break;
      case 'treefall': this._noise(t, 1.6, 'lowpass', 300, 0.5, 0.35, this.sfx, 0.4); this._tone(t + 1.3, 'sine', 70, 35, 0.6, 0.5); this._noise(t + 1.3, 0.5, 'lowpass', 600, 0.6, 0.5); break;
      case 'mine': this._tone(t, 'triangle', 1500 + R() * 300, 1300, 0.18, 0.18); this._tone(t, 'triangle', 2300, 2100, 0.12, 0.1); this._noise(t, 0.06, 'highpass', 2500, 0.7, 0.35); this._noise(t + 0.02, 0.2, 'lowpass', 500, 0.5, 0.15); break;
      case 'rockbreak': this._noise(t, 0.6, 'lowpass', 900, 0.5, 0.5); this._tone(t, 'sine', 120, 40, 0.4, 0.35); break;
      case 'pickup': this._tone(t, 'sine', 520, 880, 0.08, 0.15); this._noise(t, 0.05, 'bandpass', 2000, 1, 0.05); break;
      case 'craft': for (let i = 0; i < 3; i++) { this._noise(t + i * 0.12, 0.06, 'bandpass', 700 + i * 200, 2, 0.25); this._tone(t + i * 0.12, 'sine', 300, 200, 0.05, 0.08); } break;
      case 'build': for (let i = 0; i < 3; i++) { this._tone(t + i * 0.18, 'sine', 180, 90, 0.08, 0.4); this._noise(t + i * 0.18, 0.07, 'bandpass', 1100, 2, 0.3); } break;
      case 'eat': for (let i = 0; i < 4; i++) this._noise(t + i * 0.11, 0.05, 'bandpass', 1800 + R() * 800, 2, 0.15); break;
      case 'bite': for (let i = 0; i < 3; i++) this._noise(t + i * 0.07, 0.045, 'bandpass', 1500 + R() * 1400, 1.5, 0.2 * v); this._tone(t, 'sine', 160, 90, 0.06, 0.1 * v); break;
      case 'gulp': this._tone(t, 'sine', 180, 120, 0.12, 0.28 * v); this._tone(t + 0.05, 'sine', 420, 260, 0.08, 0.1 * v); this._noise(t, 0.1, 'lowpass', 500, 1, 0.12 * v); break;
      case 'unscrew': for (let i = 0; i < 6; i++) this._noise(t + i * 0.055, 0.02, 'highpass', 3500 + R() * 1500, 2, 0.12 * v); this._noise(t + 0.34, 0.05, 'bandpass', 900, 2, 0.15 * v); break;
      case 'pillShake': for (let i = 0; i < 5; i++) this._noise(t + i * 0.05 + R() * 0.02, 0.025, 'bandpass', 4000 + R() * 2000, 4, 0.12 * v); break;
      case 'blister': this._noise(t, 0.05, 'highpass', 2500, 1, 0.35 * v); this._noise(t + 0.03, 0.08, 'bandpass', 5000, 2, 0.2 * v); this._tone(t, 'triangle', 1400, 700, 0.03, 0.12 * v); break;
      case 'vomit': { for (let i = 0; i < 3; i++) { const d = i * 0.45; this._tone(t + d, 'sawtooth', 160 - i * 15, 70, 0.32, 0.18 * v); this._noise(t + d + 0.05, 0.35, 'bandpass', 500, 1.2, 0.35 * v); this._noise(t + d + 0.25, 0.25, 'lowpass', 900, 0.7, 0.25 * v); } break; }
      case 'sizzle': this._noise(t, 0.9, 'highpass', 3500 + R() * 1500, 0.6, 0.09 * v, this.sfx, 0.05); this._noise(t + 0.2, 0.5, 'bandpass', 6000, 2, 0.05 * v); break;
      case 'cooked': this._noise(t, 0.6, 'highpass', 2800, 0.5, 0.2 * v, this.sfx, 0.01); this._tone(t + 0.05, 'sine', 880, 870, 0.12, 0.06 * v); this._tone(t + 0.2, 'sine', 1320, 1310, 0.16, 0.05 * v); break;
      case 'trapArm': this._tone(t, 'square', 1800, 1700, 0.04, 0.05 * v); this._noise(t + 0.05, 0.08, 'highpass', 3000, 1, 0.08 * v); this._tone(t + 0.15, 'triangle', 600, 400, 0.08, 0.08 * v); break;
      case 'swallow': this._tone(t, 'sine', 220, 110, 0.18, 0.22 * v); this._noise(t + 0.02, 0.12, 'lowpass', 400, 1, 0.1 * v); break;
      case 'cloth': for (let i = 0; i < 3; i++) this._noise(t + i * 0.09, 0.12, 'bandpass', 900 + R() * 600, 0.8, 0.12 * v); break;
      case 'wash': for (let i = 0; i < 8; i++) this._noise(t + i * 0.12 + R() * 0.05, 0.15, 'bandpass', 600 + R() * 1200, 0.7, 0.18 * v); break;
      case 'harpoon': this._noise(t, 0.08, 'lowpass', 900, 0.8, 0.6 * v); this._tone(t, 'square', 180, 60, 0.08, 0.18 * v); this._noise(t + 0.02, 0.35, 'bandpass', 1800, 0.6, 0.12 * v); break;
      case 'hookHit': this._tone(t, 'triangle', 900, 500, 0.08, 0.25 * v); this._noise(t, 0.06, 'highpass', 2500, 1, 0.3 * v); break;
      case 'reel': for (let i = 0; i < 4; i++) this._noise(t + i * 0.03, 0.012, 'bandpass', 3200, 4, 0.18 * v); break;
      case 'geiger': for (let i = 0; i < (o.n || 3); i++) this._noise(t + R() * 0.25, 0.006, 'highpass', 3000, 1, 0.2 * v); break;
      case 'drink': for (let i = 0; i < 3; i++) { const os = this._tone(t + i * 0.22, 'sine', 300, 500, 0.12, 0.12); void os; } break;
      case 'punch': this._tone(t, 'sine', 130, 60, 0.1, 0.4); this._noise(t, 0.06, 'lowpass', 1200, 0.7, 0.4); break;
      case 'hit': this._tone(t, 'sine', 160, 70, 0.12, 0.45); this._noise(t, 0.08, 'bandpass', 1500, 1, 0.35); break;
      case 'block': this._noise(t, 0.08, 'bandpass', 2200, 3, 0.35); this._tone(t, 'triangle', 800, 600, 0.1, 0.12); break;
      case 'engineStart': for (let i = 0; i < 4; i++) this._tone(t + i * 0.11, 'sawtooth', 60 + i * 12, 45, 0.09, 0.08 * v); this._noise(t, 0.5, 'lowpass', 500, 1, 0.08 * v); break;
      case 'pour': for (let i = 0; i < 4; i++) this._noise(t + i * 0.07 + R() * 0.03, 0.08, 'bandpass', 700 + R() * 900, 4, 0.06 * v); break;
      case 'groan': { // gemido de dor: voz (dente-de-serra com vibrato) passando por formantes de vogal "a/é", queda de tom
        const c = this.ctx, k = o.big ? 1 : 0.75, f0 = (o.f0 || 150) * (0.92 + R() * 0.16), dur = (o.big ? 0.62 : 0.42) + R() * 0.12;
        const src = c.createOscillator(); src.type = 'sawtooth'; src.frequency.setValueAtTime(f0 * 1.18, t); src.frequency.linearRampToValueAtTime(f0, t + 0.08); src.frequency.exponentialRampToValueAtTime(f0 * 0.72, t + dur);
        const vib = c.createOscillator(); vib.frequency.value = 6 + R() * 2; const vg = c.createGain(); vg.gain.value = f0 * 0.03; vib.connect(vg); vg.connect(src.frequency);
        const out = c.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.2 * v * k, t + 0.04); out.gain.setValueAtTime(0.2 * v * k, t + dur * 0.55); out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        for (const [fq, q, gn] of [[650 + R() * 120, 6, 1], [1150 + R() * 150, 8, 0.55], [2500, 10, 0.18]]) { const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(fq, t); bp.frequency.linearRampToValueAtTime(fq * 0.82, t + dur); bp.Q.value = q; const gg = c.createGain(); gg.gain.value = gn; src.connect(bp); bp.connect(gg); gg.connect(out); }
        out.connect(this.sfx); src.start(t); vib.start(t); src.stop(t + dur + 0.05); vib.stop(t + dur + 0.05); this._noise(t, 0.12, 'bandpass', 1800, 1.5, 0.03 * v * k); break; }
      case 'laugh': { // risada involuntária (kuru): "ha-ha-ha-ha" — pulsos de voz com formantes de "a", tom caindo
        const c = this.ctx, f0 = (o.f0 || 150) * 1.15, N = 5 + Math.floor(R() * 3);
        for (let i = 0; i < N; i++) { const t0 = t + i * (0.17 + R() * 0.03), d = 0.11; const src = c.createOscillator(); src.type = 'sawtooth'; src.frequency.setValueAtTime(f0 * (1.25 - i * 0.05), t0); src.frequency.linearRampToValueAtTime(f0 * (1.05 - i * 0.05), t0 + d);
          const out = c.createGain(); out.gain.setValueAtTime(0.0001, t0); out.gain.exponentialRampToValueAtTime(0.16 * v, t0 + 0.02); out.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
          for (const [fq, q, gn] of [[780, 6, 1], [1250, 8, 0.5], [2600, 10, 0.15]]) { const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fq; bp.Q.value = q; const gg = c.createGain(); gg.gain.value = gn; src.connect(bp); bp.connect(gg); gg.connect(out); }
          out.connect(this.sfx); src.start(t0); src.stop(t0 + d + 0.03); this._noise(t0, 0.05, 'bandpass', 2200, 1.2, 0.04 * v); }
        break; }
      case 'hurt': { const o2 = this._tone(t, 'sawtooth', 220, 130, 0.25, 0.13); void o2; this._noise(t, 0.15, 'bandpass', 900, 3, 0.1); break; }
      case 'growl': { const o1 = this._tone(t, 'sawtooth', 75 + R() * 20, 55, 0.8, 0.16 * v, this.sfx, 0.1); void o1; this._noise(t, 0.7, 'bandpass', 300, 4, 0.12 * v, this.sfx, 0.1); break; }
      case 'screech': this._tone(t, 'sawtooth', 380, 220, 0.4, 0.12 * v); this._noise(t, 0.35, 'bandpass', 1300, 5, 0.12 * v); break;
      case 'howl': { const os = this.ctx.createOscillator(); os.type = 'sine'; const g = this.ctx.createGain(); os.frequency.setValueAtTime(380, t); os.frequency.linearRampToValueAtTime(720, t + 0.6); os.frequency.linearRampToValueAtTime(560, t + 2.2);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.12 * v, t + 0.4); g.gain.linearRampToValueAtTime(0.0001, t + 2.4); os.connect(g); g.connect(this.ambG); os.start(t); os.stop(t + 2.5); break; }
      case 'laser': { const o2 = this._tone(t, 'sawtooth', 1800, 300, 0.18, 0.08 * v); void o2; this._tone(t, 'square', 900, 200, 0.12, 0.04 * v); break; }
      case 'servo': { const o3 = this._tone(t, 'sawtooth', 140 + R() * 60, 260 + R() * 80, 0.35, 0.06 * v, this.sfx, 0.05); void o3; this._noise(t, 0.3, 'bandpass', 2400, 6, 0.04 * v, this.sfx, 0.05); break; }
      case 'buzz': this._tone(t, 'sawtooth', 210 + R() * 40, 235, 0.6, 0.05 * v, this.sfx, 0.1); this._tone(t, 'sawtooth', 420, 440, 0.6, 0.02 * v, this.sfx, 0.1); break;
      case 'alarm': for (let i = 0; i < 3; i++) this._tone(t + i * 0.22, 'square', 1250, 1250, 0.12, 0.05 * v); break;
      case 'metalHit': this._tone(t, 'triangle', 900 + R() * 400, 500, 0.15, 0.18); this._noise(t, 0.08, 'highpass', 3000, 0.7, 0.3); this._tone(t, 'sine', 140, 70, 0.1, 0.25); break;
      case 'robotDie': this._noise(t, 0.6, 'bandpass', 3000, 2, 0.25 * v); this._tone(t, 'sawtooth', 400, 40, 0.9, 0.12 * v); this._noise(t + 0.4, 0.5, 'lowpass', 600, 0.6, 0.35 * v); for (let i = 0; i < 5; i++) this._noise(t + R() * 0.8, 0.03, 'highpass', 4000, 1, 0.12 * v); break;
      case 'rhinoRoar': { // buzina mecânica grave + rangido
        const o1 = this._tone(t, 'sawtooth', 62, 95, 1.1, 0.22 * v, this.sfx, 0.08); void o1; this._tone(t + 0.05, 'square', 93, 140, 1.0, 0.07 * v, this.sfx, 0.1);
        this._noise(t, 1.1, 'bandpass', 380, 3, 0.18 * v, this.sfx, 0.1); this._noise(t + 0.2, 0.6, 'highpass', 3000, 1, 0.05 * v); break; }
      case 'tigerRoar': { const o1 = this._tone(t, 'sawtooth', 180, 70, 1.3, 0.16 * v, this.sfx, 0.12); void o1; this._noise(t, 1.2, 'bandpass', 700, 2.5, 0.24 * v, this.sfx, 0.1); this._noise(t, 1.2, 'lowpass', 300, 0.7, 0.2 * v, this.sfx, 0.15); break; }
      case 'missileLaunch': { const f = this._noise(t, 0.9, 'bandpass', 400, 1.5, 0.35 * v, this.sfx, 0.02); f.frequency.exponentialRampToValueAtTime(2200, t + 0.7); this._tone(t, 'sine', 120, 50, 0.3, 0.3 * v); break; }
      case 'glShot': this._tone(t, 'sine', 120, 45, 0.25, 0.7 * v); this._noise(t, 0.18, 'lowpass', 900, 0.8, 0.6 * v); this._noise(t + 0.02, 0.1, 'bandpass', 2200, 1.5, 0.15 * v); break;
      case 'rpgShot': this._noise(t, 0.35, 'lowpass', 700, 0.7, 0.9 * v); this._tone(t, 'sine', 90, 35, 0.4, 0.6 * v); this._noise(t + 0.05, 1.4, 'bandpass', 1400, 0.6, 0.35 * v); break;
      case 'explosion': this._noise(t, 1.6, 'lowpass', 600, 0.6, 0.9 * v, this.sfx, 0.005); this._tone(t, 'sine', 70, 28, 0.9, 0.7 * v); this._noise(t, 0.25, 'highpass', 1500, 0.6, 0.4 * v); for (let i = 0; i < 6; i++) this._noise(t + 0.2 + R() * 0.8, 0.05, 'bandpass', 2000 + R() * 2000, 2, 0.1 * v); break;
      case 'spinup': { const c = this.ctx; const o = c.createOscillator(); o.type = 'sawtooth'; const g2 = c.createGain(); const f2 = c.createBiquadFilter(); f2.type = 'bandpass'; f2.Q.value = 3;
        o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(820, t + 1.0); f2.frequency.setValueAtTime(400, t); f2.frequency.exponentialRampToValueAtTime(2400, t + 1.0);
        g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(0.12 * v, t + 0.6); g2.gain.exponentialRampToValueAtTime(0.0001, t + 1.15); o.connect(f2); f2.connect(g2); g2.connect(this.sfx); o.start(t); o.stop(t + 1.2); break; }
      // armas de fogo: estalo supersônico + corpo grave + cauda (eco) — sintetizados
      case 'pistol': this._noise(t, 0.07, 'highpass', 2500, 0.7, 0.55 * v); this._noise(t, 0.22, 'lowpass', 900, 0.8, 0.6 * v, this.sfx, 0.002); this._tone(t, 'sine', 160, 50, 0.16, 0.4 * v); this._noise(t + 0.05, 0.6, 'lowpass', 500, 0.5, 0.12 * v, this.sfx, 0.05); break;
      case 'rifle': this._noise(t, 0.05, 'highpass', 3200, 0.7, 0.7 * v); this._noise(t, 0.3, 'lowpass', 1200, 0.8, 0.7 * v, this.sfx, 0.002); this._tone(t, 'sine', 120, 40, 0.2, 0.5 * v); this._noise(t + 0.06, 0.9, 'lowpass', 420, 0.5, 0.16 * v, this.sfx, 0.06); break;
      case 'leaves': this._noise(t, 0.35, 'bandpass', 2400, 0.6, 0.32 * v); this._noise(t + 0.09, 0.25, 'bandpass', 3400, 0.7, 0.22 * v); break; // farfalhar do arbusto
      case 'barrett': case 'sniper': this._noise(t, 0.06, 'highpass', 2600, 0.7, 0.85 * v); this._noise(t, 0.4, 'lowpass', 900, 0.8, 0.9 * v, this.sfx, 0.002); this._tone(t, 'sine', 95, 30, 0.35, 0.6 * v); this._noise(t + 0.1, 1.8, 'lowpass', 300, 0.5, 0.22 * v, this.sfx, 0.1); break;
      case 'shotgun': this._noise(t, 0.08, 'highpass', 1800, 0.6, 0.6 * v); this._noise(t, 0.45, 'lowpass', 700, 0.7, 0.9 * v, this.sfx, 0.002); this._tone(t, 'sine', 90, 32, 0.32, 0.6 * v); this._noise(t + 0.08, 1.2, 'lowpass', 350, 0.5, 0.2 * v, this.sfx, 0.08); break;
      case 'engine': this._tone(t, 'sawtooth', 48 + R() * 6, 44, 1.2, 0.08 * v); this._noise(t, 1.1, 'lowpass', 220, 0.6, 0.12 * v, this.sfx, 0.2); break;
      case 'bowShot': this._tone(t, 'triangle', 180, 110, 0.12, 0.25 * v); this._noise(t, 0.05, 'bandpass', 1400, 2, 0.25 * v); { const f = this._noise(t + 0.02, 0.25, 'bandpass', 900, 1.5, 0.1 * v); f.frequency.exponentialRampToValueAtTime(400, t + 0.25); } break;
      case 'arrowHit': this._noise(t, 0.05, 'bandpass', 900, 2, 0.3 * v); this._tone(t, 'sine', 300, 140, 0.08, 0.12 * v); break;
      case 'dryfire': this._noise(t, 0.03, 'bandpass', 3500, 3, 0.25); break;
      case 'magOut': this._noise(t, 0.05, 'bandpass', 1800, 4, 0.3); this._tone(t, 'square', 900, 600, 0.03, 0.05); break;
      case 'magIn': this._noise(t, 0.04, 'bandpass', 2400, 4, 0.35); this._noise(t + 0.03, 0.05, 'bandpass', 1200, 3, 0.3); this._tone(t + 0.03, 'square', 500, 380, 0.03, 0.06); break;
      case 'bolt': this._noise(t, 0.06, 'bandpass', 2000, 3, 0.35); this._noise(t + 0.12, 0.05, 'bandpass', 2800, 3, 0.35); break;
      case 'pump': this._noise(t, 0.09, 'bandpass', 1300, 2, 0.35); this._noise(t + 0.16, 0.08, 'bandpass', 1700, 2, 0.35); break;
      case 'shell': this._tone(t + 0.25, 'sine', 4200 + R() * 600, 3800, 0.06, 0.05 * v); this._tone(t + 0.38, 'sine', 3900, 3600, 0.05, 0.03 * v); break;
      case 'carAlarm': for (let i = 0; i < 3; i++) { const t0 = t + i * 0.3; this._tone(t0, 'square', 880, 1320, 0.14, 0.22 * v); this._tone(t0 + 0.15, 'square', 1320, 880, 0.14, 0.22 * v); } break; // sirene do alarme do carro (vai e volta)
      case 'zap': for (let i = 0; i < 4; i++) this._noise(t + i * 0.035 + Math.random() * 0.02, 0.03, 'bandpass', 3200 + Math.random() * 2500, 3, 0.45 * v); this._tone(t, 'square', 1800, 600, 0.08, 0.08 * v); break; // faísca elétrica (toco de robô)
      case 'splat': this._noise(t, 0.22, 'lowpass', 700, 1.2, 0.7 * v); this._noise(t + 0.02, 0.1, 'bandpass', 1500, 2, 0.35 * v); this._tone(t, 'sine', 110, 45, 0.18, 0.4 * v); break; // carne sendo arrancada
      case 'whoosh': this._noise(t, 0.9, 'bandpass', 900, 1.5, 0.35 * v, this.sfx, 0.25); this._tone(t, 'sine', 220, 90, 1.1, 0.12 * v); break; // câmera lenta da bala
      case 'thud': this._noise(t, 0.12, 'bandpass', 520, 0.9, 0.5 * v); this._tone(t, 'sine', 140, 60, 0.12, 0.35 * v); break; // batida de objeto jogado no chão
      case 'impactDirt': this._noise(t, 0.08, 'lowpass', 1200, 0.6, 0.18 * v); break;
      case 'impactWood': this._noise(t, 0.06, 'bandpass', 700, 2, 0.25 * v); this._tone(t, 'sine', 220, 120, 0.06, 0.1 * v); break;
      case 'impactMetal': this._tone(t, 'triangle', 2400 + R() * 800, 1800, 0.12, 0.12 * v); this._noise(t, 0.04, 'highpass', 3000, 1, 0.2 * v); break;
      case 'hitmark': this._tone(t, 'square', 1800, 1700, 0.04, 0.05); break;
      case 'minigun': this._noise(t, 0.05, 'bandpass', 1400 + R() * 400, 1.2, 0.28 * v); this._tone(t, 'square', 180, 90, 0.04, 0.06 * v); this._tone(t, 'sawtooth', 820, 800, 0.09, 0.03 * v); break;
      case 'steam': { const f = this._noise(t, 1.6, 'highpass', 4000, 0.7, 0.22 * v, this.sfx, 0.05); f.frequency.exponentialRampToValueAtTime(1500, t + 1.5); this._tone(t, 'sine', 900, 200, 0.6, 0.04 * v); break; }
      case 'animal': break; /* era um bip sintético quando um bicho fugia: desligado */
      case 'enemyDie': this._tone(t, 'sawtooth', 160, 40, 0.9, 0.15 * v); this._noise(t, 0.5, 'lowpass', 400, 0.6, 0.2 * v); break;
      case 'splash': this._noise(t, 0.5, 'bandpass', 900, 0.8, 0.35); this._noise(t, 0.3, 'lowpass', 400, 0.6, 0.3); break;
      case 'swim': this._noise(t, 0.35, 'bandpass', 700 + R() * 300, 0.9, 0.12, this.sfx, 0.08); break;
      case 'robotStep': this._noise(t, 0.05, 'bandpass', 900 + R() * 300, 3, 0.35 * v); this._tone(t, 'square', 140 + R() * 30, 90, 0.05, 0.07 * v); this._tone(t + 0.04, 'sawtooth', 700 + R() * 200, 520, 0.09, 0.03 * v); break;
      case 'webShot': this._noise(t, 0.25, 'bandpass', 2200, 2, 0.35 * v); this._tone(t, 'sine', 600, 180, 0.2, 0.08 * v); break;
      case 'webHit': this._noise(t, 0.18, 'lowpass', 900, 1, 0.4 * v); break;
      case 'beep': this._tone(t, 'sine', 2200, 2200, 0.04, 0.05 * v); break; /* bip só da C4/armadilha, bem baixo */
      case 'c4arm': this._tone(t, 'square', 1200, 1200, 0.06, 0.1 * v); this._tone(t + 0.1, 'square', 1800, 1800, 0.06, 0.1 * v); this._tone(t + 0.2, 'square', 2400, 2400, 0.12, 0.12 * v); break;
      case 'static': for (let i = 0; i < 3; i++) this._noise(t + i * 0.09 + Math.random() * 0.03, 0.07 + Math.random() * 0.08, 'bandpass', 1800 + Math.random() * 2400, 0.6, 0.22 * v); break;
      case 'sneeze': this._noise(t, 0.35, 'bandpass', 900, 0.8, 0.18 * v); this._tone(t, 'sine', 420, 640, 0.32, 0.05 * v); this._noise(t + 0.38, 0.22, 'highpass', 2200, 0.7, 0.9 * v); this._tone(t + 0.38, 'sawtooth', 260, 140, 0.12, 0.09 * v); break;
      case 'sniff': for (let i = 0; i < 2; i++) this._noise(t + i * 0.22, 0.16, 'bandpass', 1800 + Math.random() * 400, 2.5, 0.35 * v); break;
      case 'cough': for (let i = 0; i < 3; i++) { const d = i * 0.28 + Math.random() * 0.05; this._noise(t + d, 0.14, 'bandpass', 520 + Math.random() * 200, 1.2, 0.5 * v); this._tone(t + d, 'sawtooth', 190, 120, 0.1, 0.08 * v); } break;
      case 'page': this._noise(t, 0.16, 'bandpass', 2600 + R() * 1200, 0.6, 0.09 * v); this._noise(t + 0.07, 0.1, 'highpass', 3500, 0.7, 0.05 * v); break;
      case 'skill': this._tone(t, 'sine', 660, 990, 0.4, 0.08 * v); break;
      case 'nvgOn': this._tone(t, 'sine', 2400, 5200, 0.35, 0.06 * v); break;
      case 'snap': this._noise(t, 0.08, 'highpass', 2400, 0.6, 0.4 * v); this._tone(t, 'triangle', 900, 300, 0.12, 0.12 * v); break;
      case 'reelin': this._tone(t, 'square', 2400, 2100, 0.015, 0.03 * v); break;
      case 'click': this._tone(t, 'square', 1800, 1200, 0.02, 0.05 * v); break;
      case 'glass': for (let i = 0; i < 9; i++) { const d = Math.random() * 0.25; this._tone(t + d, 'triangle', 2500 + Math.random() * 3500, 1800 + Math.random() * 2000, 0.06 + Math.random() * 0.12, 0.08 * v); } this._noise(t, 0.25, 'highpass', 3000, 0.8, 0.45 * v); break;
      case 'thunder': { const d = o.delay || 0; if (this.samples && this.samples.raio) { this._sample('raio', { vol: 0.9 * v, delay: d, rate: o.far ? 0.9 : 1 }); break; } this._noise(t + d, 3.5, 'lowpass', 180, 0.5, 0.8 * v, this.ambG, 0.05); this._noise(t + d, 0.4, 'lowpass', 1200, 0.5, 0.4 * v, this.ambG, 0.01); break; }
      case 'ui': this._tone(t, 'sine', 900, 1200, 0.04, 0.06); break;
      case 'ping': this._tone(t, 'sine', 1320, 1320, 0.06, 0.09 * v); this._tone(t + 0.07, 'sine', 1760, 1760, 0.09, 0.08 * v); break;
      case 'error': this._tone(t, 'square', 220, 180, 0.12, 0.05); break;
      case 'door': this._noise(t, 0.35, 'bandpass', 400, 6, 0.2); this._tone(t, 'sawtooth', 120, 180, 0.3, 0.03); break;
      case 'fireLight': this._noise(t, 0.6, 'lowpass', 900, 0.5, 0.3, this.sfx, 0.2); break;
      case 'death': this._tone(t, 'sine', 300, 60, 2.0, 0.2, this.music, 0.05); this._tone(t, 'sine', 360, 72, 2.0, 0.12, this.music, 0.05); break;
      case 'sleep': [262, 330, 392].forEach((f, i) => this._tone(t + i * 0.25, 'sine', f, f, 1.2, 0.08, this.music, 0.2)); break;
    }
  }
  // Atualiza camadas ambientais contínuas
  // som em laço preso a um lugar (fogueira acesa, colmeia, drone voando): chamado todo quadro enquanto deve tocar; some sozinho quando para de ser chamado
  // som 3D de verdade (HRTF): sai do lugar da coisa — esquerda/direita E frente/trás (o "stereo" simples só sabia esquerda/direita)
  // atenuação por distância (procedural): cai como no mundo real (inverso do quadrado a partir de 'ref' metros) e some no alcance máximo
  _fall(d, max, ref) { if (d >= max) return 0; const r = ref || max / 4; return (1 / (1 + (d / r) * (d / r))) * Math.pow(1 - d / max, 0.6); }
  // ---- áudio posicional de verdade (Web Audio 3D) ----
  // O ouvinte (listener) fica na câmera e vira junto com ela a cada quadro; cada som fica parado na posição do MUNDO de onde saiu.
  // Assim a direção continua certa mesmo quando você gira a câmera depois do som começar. HRTF dá a direção (frente/trás/lados/
  // cima), um panning estéreo reforça esquerda/direita (alto-falantes e fones comuns) e um filtro abafa o que vem de trás.
  // A atenuação por distância é feita no ganho de cada som (cai até zero no alcance dele), o panner só cuida da direção.
  _mkPan() { const c = this.ctx; try { const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1e6; p.maxDistance = 1e7; p.rolloffFactor = 0; p.coneInnerAngle = 360; p.coneOuterAngle = 360;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 20000; lp.Q.value = 0.4; const sp = c.createStereoPanner(); AudioNode.prototype.connect.call(p, lp); lp.connect(sp);
      p.connect = (d) => sp.connect(d); p.disconnect = () => { try { sp.disconnect(); lp.disconnect(); AudioNode.prototype.disconnect.call(p); } catch (e) { /* já desligado */ } }; p._sp = sp; p._lp = lp; return p; } catch (e) { return c.createStereoPanner(); } }
  _listenerTick() { const c = this.ctx, L = this.listener && this.listener(); if (!c || !L || !L.eye) return; const Ls = c.listener, t = c.currentTime, e = L.eye, f = L.fwd || [Math.sin(L.yaw), 0, Math.cos(L.yaw)];
    const set = (prm, v, old) => { if (prm) prm.setTargetAtTime(v, t, 0.012); };
    if (Ls.positionX) { set(Ls.positionX, e[0]); set(Ls.positionY, e[1] || 0); set(Ls.positionZ, e[2]); set(Ls.forwardX, f[0]); set(Ls.forwardY, f[1] || 0); set(Ls.forwardZ, f[2]); set(Ls.upX, 0); set(Ls.upY, 1); set(Ls.upZ, 0); }
    else { Ls.setPosition(e[0], e[1] || 0, e[2]); Ls.setOrientation(f[0], f[1] || 0, f[2], 0, 1, 0); }
    // sons curtos já tocando: refaz o panning/abafado conforme você vira
    if (this._live) for (const v of this._live) { if (t > v.until) { this._live.delete(v); continue; } this._aimPan(v.p, v.at, true, true); } }
  _aimPan(p, at, smooth, again) { const L = this.listener && this.listener(); if (!L || !at) return; const c = this.ctx; const dx = at[0] - L.eye[0], dz = at[2] - L.eye[2], dy = (at[1] ?? L.eye[1]) - L.eye[1]; const h = Math.hypot(dx, dz), d = Math.hypot(h, dy) || 1; const ang = Math.atan2(dx, dz) - L.yaw;
    const side = -Math.sin(ang) * h / d, back = -Math.cos(ang) * h / d; // +1 = direita / +1 = atrás (relativo à câmera)
    const t = c.currentTime, tc = smooth ? 0.05 : 0.004;
    if (p.pan && !p.positionX && !p.setPosition) { p.pan.setTargetAtTime(Math.max(-1, Math.min(1, side * Math.min(1, d / 2))), t, tc); return; }
    const y = at[1] ?? L.eye[1]; if (p.positionX) { p.positionX.setTargetAtTime(at[0], t, tc); p.positionY.setTargetAtTime(y, t, tc); p.positionZ.setTargetAtTime(at[2], t, tc); } else p.setPosition(at[0], y, at[2]);
    if (p._sp) { const near = Math.min(1, d / 2.5); p._sp.pan.setTargetAtTime(Math.max(-1, Math.min(1, side * 0.7 * near)), t, tc); const fb = back > 0.2 ? 20000 - 14000 * Math.min(1, (back - 0.2) / 0.7) * near : 20000, fd = 20000 / (1 + d / 30); p._lp.frequency.setTargetAtTime(Math.max(600, Math.min(fb, fd)), t, tc); } /* atrás: abafado; longe: perde os agudos (o ar absorve) */
    if (!again && !smooth && p._sp) (this._live || (this._live = new Set())).add({ p, at: [at[0], y, at[2]], until: t + 6 }); }
  loopAt(key, name, at, o = {}) { const c = this.ctx; if (!c || c.state !== 'running' || !this.samples || !this.samples[name] || !this.listener) return; const L = this.listener(); if (!L) return;
    const dx = at[0] - L.eye[0], dz = at[2] - L.eye[2], d = Math.hypot(dx, dz, (at[1] || 0) - (L.eye[1] || 0)), max = o.max || 40; const vol = this._fall(d, max, o.ref) * (o.vol ?? 1) * (this.sampleGain[name] || 1);
    const t = c.currentTime; let s = (this._loops || (this._loops = new Map())).get(key);
    if (!s) { if (vol <= 0.001) return; const src = c.createBufferSource(); src.buffer = this.samples[name]; src.loop = true; const g = c.createGain(); g.gain.value = 0; const pan = this._mkPan(); src.connect(g); g.connect(pan); pan.connect(this.sfx); { const LR = ENG_LOOP[name], B = src.buffer; if (LR && B.duration > LR[1]) { src.loopStart = LR[0]; src.loopEnd = LR[1]; src.start(t, LR[0] + Math.random() * (LR[1] - LR[0])); } else src.start(t, Math.random() * B.duration); } s = { src, g, pan }; this._loops.set(key, s); }
    s.seen = t; s.g.gain.setTargetAtTime(vol, t, 0.2); this._aimPan(s.pan, at, true); if (o.rate) s.src.playbackRate.setTargetAtTime(o.rate, t, 0.2); }
  _loopsTick() { if (!this._loops) return; const t = this.ctx.currentTime; for (const [k, s] of this._loops) if (t - s.seen > 0.35) { s.g.gain.setTargetAtTime(0, t, 0.15); try { s.src.stop(t + 0.7); } catch (e) { /* ok */ } this._loops.delete(k); } }
  update(dt, e) {
    if (!this.ctx || this.ctx.state !== 'running') return; this._loopsTick(); this._listenerTick();
    const t = this.ctx.currentTime, k = 0.15;
    const set = (n, v, f) => { const a = this.amb[n]; if (!a) return; a.g.gain.setTargetAtTime(v, t, k); if (f) a.f.frequency.setTargetAtTime(f, t, 0.5); };
    set('wind', (0.08 + e.wind * 0.12) * (e.inCave ? 0.3 : 1), 300 + e.wind * 300);
    const storm = this.samples && this.samples.tempestade; set('rain', e.rain * (storm ? 0.06 : 0.22) * (e.inCave ? 0.25 : 1)); // com o arquivo de tempestade, o chiado sintético fica só de fundo
    if (storm) { if (!this._storm) { const src = this.ctx.createBufferSource(); src.buffer = storm; src.loop = true; const g = this.ctx.createGain(); g.gain.value = 0; src.connect(g); g.connect(this.ambG); src.start(); this._storm = { src, g }; }
      const rk = Math.max(0, Math.min(1, (e.rain - 0.05) / 0.6)); this._storm.g.gain.setTargetAtTime(0.85 * rk * (e.inCave ? 0.18 : 1), t, 1.2); } set('fire', e.fire * 0.05); set('water', this.samples && this.samples.perto_de_rios ? 0 : e.water * 0.07);
    if (e.fire > 0.05 && Math.random() < dt * 10 * e.fire) this._noise(t, 0.02, 'highpass', 3000, 1, 0.08 * e.fire, this.ambG);
    // som de natureza (arquivo) em laço durante o dia; some à noite, na chuva forte e na caverna
    /* sons de ambiente (arquivos): de dia o "som ambiente" e, de vez em quando, um tempo com os pássaros (alternando para não cansar);
       de noite o som da noite com grilos ao longe; perto de rio o som da água */
    const bed = (name) => { const b = (this._beds || (this._beds = {}))[name]; if (b) return b; if (!this.samples || !this.samples[name]) return null; const src = this.ctx.createBufferSource(); src.buffer = this.samples[name]; src.loop = true; const g = this.ctx.createGain(); g.gain.value = 0; src.connect(g); g.connect(this.ambG); src.start(t, Math.random() * src.buffer.duration * 0.8); return (this._beds[name] = { src, g }); };
    const dayK = Math.max(0, Math.min(1, (e.day - 0.35) / 0.4)), nightK = Math.max(0, Math.min(1, (0.4 - e.day) / 0.25)), dry = (1 - Math.min(1, e.rain * 1.4)) * (e.inCave ? 0 : 1);
    this._ambT = (this._ambT ?? (150 + Math.random() * 120)) - dt; if (this._ambT <= 0) { this._birds = !this._birds; this._ambT = this._birds ? 45 + Math.random() * 45 : 180 + Math.random() * 180; }
    const amb = bed('som_ambiente'), birds = bed('natureza'), night = bed('noite'), river = bed('perto_de_rios'); const useBirds = this._birds || !amb;
    if (amb) amb.g.gain.setTargetAtTime((useBirds ? 0.12 : 0.6) * dayK * dry, t, 3); if (birds) birds.g.gain.setTargetAtTime((useBirds ? 0.5 : 0) * dayK * dry, t, 3);
    if (night) night.g.gain.setTargetAtTime(0.55 * nightK * dry, t, 3); if (river) river.g.gain.setTargetAtTime(Math.min(1, (e.water || 0) * 1.3) * 0.85 * (e.inCave ? 0.3 : 1), t, 1.2);
    this.nextGrilo = (this.nextGrilo ?? 10) - dt; if (this.nextGrilo <= 0) { this.nextGrilo = 14 + Math.random() * 30; if (false && nightK > 0.5 && dry > 0.5 && this.samples && this.samples.grilo_noite) this._ambSample('grilo_noite', 0.35 + Math.random() * 0.35); } /* grilo de "tic-tac" desligado: soava como um relógio à noite */
    // coruja de vez em quando à noite (de um lado qualquer)
    // noite com medo: de vez em quando (baixinho, de longe) uma coruja ou uivo de lobos de algum lado
    this.nextOwl = (this.nextOwl ?? 15) - dt; if (this.nextOwl <= 0) { this.nextOwl = 35 + Math.random() * 55; if (e.day < 0.3 && e.rain < 0.3 && !e.inCave && this.samples) { const opts = ['coruja', 'coruja2', 'lobos', 'lobos'].filter((k) => this.samples[k]); if (opts.length) { const k = opts[Math.floor(Math.random() * opts.length)]; this._ambSample(k, (k === 'lobos' ? 0.3 : 0.38) + Math.random() * 0.2); } } }
    // pássaros (dia) e grilos (noite)
    this.nextBird -= dt; if (this.nextBird <= 0) { this.nextBird = 2 + Math.random() * 6; if (e.day > 0.5 && e.rain < 0.3 && !e.inCave && !(this.samples && this.samples.natureza)) this._bird(); } /* com o som real de natureza, sem os piados sintéticos (soavam estranhos) */
    this.nextCricket -= dt; if (this.nextCricket <= 0) { this.nextCricket = 0.4 + Math.random() * 1.2; if (false && e.day < 0.4 && e.rain < 0.3 && !e.inCave) this._cricket(); } /* grilos sintéticos desligados: faziam barulho estranho do nada */
    if (false && e.inCave) { /* pingo sintético (beep) desligado */ this.nextDrip -= dt; if (this.nextDrip <= 0) { this.nextDrip = 1 + Math.random() * 3; this._tone(t, 'sine', 1400 + Math.random() * 600, 600, 0.12, 0.05, this.ambG); } }
    this.nextMusic -= dt; if (false && this.nextMusic <= 0 && this.musicOn) { /* música procedural desligada: eram os "barulhos estranhos do nada" */ this.nextMusic = 28 + Math.random() * 20; this._music(e.day < 0.4); }
  }
  // amostra de ambiente vinda de uma direção aleatória (coruja, galo ao longe)
  _ambSample(name, vol = 1, pan) { const c = this.ctx, buf = this.samples && this.samples[name]; if (!buf) return; const s = c.createBufferSource(); s.buffer = buf; s.playbackRate.value = 0.95 + Math.random() * 0.1; const g = c.createGain(); g.gain.value = vol * (this.sampleGain[name] || 1); const p = c.createStereoPanner(); p.pan.value = pan ?? (Math.random() * 1.6 - 0.8); s.connect(g); g.connect(p); p.connect(this.ambG); s.start(); }
  _bird() { const t = this.ctx.currentTime; const base = 2200 + Math.random() * 1800; const n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) this._tone(t + i * 0.13, 'sine', base, base * (1.2 + Math.random() * 0.3), 0.07, 0.025, this.ambG, 0.01); }
  _cricket() { const t = this.ctx.currentTime; for (let i = 0; i < 3; i++) this._tone(t + i * 0.05, 'sine', 4300, 4300, 0.03, 0.012, this.ambG, 0.005); }
  _music(night) {
    const t = this.ctx.currentTime; const prog = night ? [[220, 261.6, 329.6], [196, 246.9, 293.7], [174.6, 220, 261.6], [164.8, 207.7, 246.9]] : [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]];
    prog.forEach((ch, i) => ch.forEach((f) => { const o = this.ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f / 2; const g = this.ctx.createGain(); const s = t + i * 3.2;
      g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(0.035, s + 1.2); g.gain.linearRampToValueAtTime(0.0001, s + 3.8); o.connect(g); g.connect(this.music); o.start(s); o.stop(s + 4); }));
  }
}
