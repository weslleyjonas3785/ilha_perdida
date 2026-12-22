// Gera um único arquivo HTML com o jogo inteiro (código, estilo, ícones e sons embutidos),
// para sites que só aceitam "um arquivo .html". Uso: node tools/build_single.mjs [saida.html]
import fs from 'fs'; import crypto from 'crypto'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))); const OUT = process.argv[2] || path.join(ROOT, 'dist', 'ilha_perdida.html');
const require = createRequire(import.meta.url); let esbuild;
for (const p of ['esbuild', '/opt/npm-tools/node_modules/esbuild']) { try { esbuild = require(p); break; } catch (e) { /* tenta o próximo */ } }
if (!esbuild) { console.error('Precisa do esbuild (npm i -D esbuild)'); process.exit(1); }

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.json': 'application/json', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream' };
const SKIP = new Set(['assets/models/reference_player.glb', 'assets/models/trem.glb', 'assets/models/personagem_feminina.glb', 'assets/models/personagem_masculino_tom.glb', 'assets/models/personagem_feminina_modular.glb', 'assets/models/rostos_homem.glb', 'assets/models/animais_lowpoly.glb', 'assets/models/construcao_madeira.glb', 'assets/models/moto_lowpoly.fbx']); // trem.glb já vai embutido em src/game/trem_glb.js; // modelo de referência não usado pelo jogo
const assets = {}; let raw = 0;
(function walk(dir) { for (const f of fs.readdirSync(path.join(ROOT, dir))) { const rel = dir + '/' + f, abs = path.join(ROOT, rel); if (fs.statSync(abs).isDirectory()) walk(rel); else if (!SKIP.has(rel) && !/^assets\/models\/heroi\/.*\.webp$/.test(rel) && MIME[path.extname(f).toLowerCase()]) { const b = fs.readFileSync(abs); raw += b.length; assets[rel] = `data:${MIME[path.extname(f).toLowerCase()]};base64,${b.toString('base64')}`; } } })('assets');

const res = await esbuild.build({ entryPoints: [path.join(ROOT, 'src/main.js')], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020', legalComments: 'none', logLevel: 'error' });
const js = res.outputFiles[0].text;
// os arquivos de "assets/..." passam a vir de dentro do próprio HTML (fetch, <img src>, innerHTML)
const shim = `(()=>{const A=window.__ASSETS=${JSON.stringify(assets)};
const key=(u)=>{if(u&&typeof u!=='string')u=u.url||String(u);if(typeof u!=='string')return null;const i=u.indexOf('assets/');if(i<0)return null;const k=u.slice(i).split(/[?#]/)[0];return k;};
const of=window.fetch.bind(window);window.fetch=(u,o)=>{const k=key(u);if(k){const d=A[k];if(!d)return Promise.resolve(new Response('',{status:404,statusText:'Not Found'}));return of(d);}return of(u,o);};
const rx=/(?:\\.\\/)?assets\\/[\\w\\/.\\-]+\\.(?:png|jpe?g|webp|svg)/g;const sub=(s)=>typeof s==='string'&&s.indexOf('assets/')>=0?s.replace(rx,(m)=>A[m.replace(/^\\.\\//,'')]||m):s;
const d=Object.getOwnPropertyDescriptor(Element.prototype,'innerHTML');Object.defineProperty(Element.prototype,'innerHTML',{configurable:true,enumerable:d.enumerable,get(){return d.get.call(this);},set(v){d.set.call(this,sub(v));}});
const ia=Element.prototype.insertAdjacentHTML;Element.prototype.insertAdjacentHTML=function(p,h){return ia.call(this,p,sub(h));};
const sa=Element.prototype.setAttribute;Element.prototype.setAttribute=function(n,v){return sa.call(this,n,(n==='src'||n==='href'||n==='style')?sub(v):v);};
const ds=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');Object.defineProperty(HTMLImageElement.prototype,'src',{configurable:true,enumerable:ds.enumerable,get(){return ds.get.call(this);},set(v){ds.set.call(this,sub(v));}});
})();`;
let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'); const css = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
const safe = (s) => s.replace(/<\/script/gi, '<\\/script');
html = html.replace(/<link rel="stylesheet" href="style\.css">/, () => `<style>\n${css.replace(/url\((['"]?)(?:\.\/)?(assets\/[^'")]+)\1\)/g, (m, q, p) => (assets[p] ? `url("${assets[p]}")` : m))}\n</style>`);
// versão desta cópia (muda a cada build com código/arquivos diferentes)
const VER = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '') + '-' + crypto.createHash('sha1').update(js).update(JSON.stringify(Object.keys(assets))).update(css).digest('hex').slice(0, 8);
// atualização automática: ao abrir, confere se há versão mais nova publicada no GitHub; se houver, carrega a nova.
// Sem internet (ou GitHub fora do ar) roda a cópia que está dentro deste arquivo.
const BASES = process.env.ILHA_BASES ? process.env.ILHA_BASES.split(',') : ['https://weslleyjonas3785.github.io/ilha_perdida/', 'https://raw.githubusercontent.com/weslleyjonas3785/ilha_perdida/main/'];
const gate = `(function(){var V=${JSON.stringify(VER)},B=${JSON.stringify(BASES)};window.ILHA_PERDIDA_BUILD=V;
var REPO=(function(){for(var k=0;k<B.length;k++){var u=B[k],m='raw.githubusercontent.com/',p=u.indexOf(m);if(p>=0){var q=u.slice(p+m.length).split('/');if(q.length>=2)return q[0]+'/'+q[1];}}return null;})();
async function fontes(){var L=[];if(REPO){try{var r=await tget('https://api.github.com/repos/'+REPO+'/commits/main?t='+Date.now(),5000);if(r.ok){var c=await r.json();if(c&&c.sha)L.push('https://raw.githubusercontent.com/'+REPO+'/'+c.sha+'/');}}catch(e){}}return L.concat(B);}
function run(){var g=document.getElementById('ilhaGame');if(!g)return;if(window.__ilhaRan||window.__game){location.reload();return;}window.__ilhaRan=1;var s=document.createElement('script');s.textContent=g.textContent;document.body.appendChild(s);}
function tget(u,ms){return Promise.race([fetch(u,{cache:'no-store'}),new Promise(function(_,r){setTimeout(function(){r(new Error('tempo'))},ms)})]);}
// baixa o jogo novo mostrando o progresso; desiste se a conexão travar (20 s sem receber nada) ou passar de 3 min
var CUR=null;async function baixa(u,onp){var ac=new AbortController();CUR=ac;var last=Date.now(),t0=Date.now(),tm=setInterval(function(){if(Date.now()-last>20000||Date.now()-t0>180000)ac.abort();},1000);
try{var h=await fetch(u,{cache:'no-store',signal:ac.signal});if(!h.ok)throw new Error('http');var tot=+h.headers.get('content-length')||0;if(!h.body||!h.body.getReader){var tx=await h.text();return tx;}
var rd=h.body.getReader(),parts=[],got=0;for(;;){var q=await rd.read();if(q.done)break;parts.push(q.value);got+=q.value.length;last=Date.now();if(onp)onp(got,tot);}
var all=new Uint8Array(got),o=0;for(var k=0;k<parts.length;k++){all.set(parts[k],o);o+=parts[k].length;}return new TextDecoder('utf-8').decode(all);}finally{clearInterval(tm);CUR=null;}}
var PULA=false;function tela(msg){if(!msg)return;msg.style.display='flex';msg.style.flexDirection='column';msg.style.gap='12px';if(!msg.querySelector('button')){msg.innerHTML='<div id="ilhaUpdT">Baixando a versão mais nova do jogo…</div><div style="width:280px;height:8px;background:#223;border-radius:4px;overflow:hidden"><i id="ilhaUpdB" style="display:block;height:100%;width:0;background:#4fa3e0"></i></div><button style="font:600 14px system-ui;padding:8px 14px;border-radius:8px;border:0;cursor:pointer;background:#2a3a50;color:#cfe0f0">Jogar agora sem atualizar</button>';
msg.querySelector('button').onclick=function(){PULA=true;if(CUR)CUR.abort();msg.style.display='none';run();vigia();};}}
function prog(got,tot){var t=document.getElementById('ilhaUpdT'),b=document.getElementById('ilhaUpdB');var mb=function(n){return (n/1048576).toFixed(1)};if(tot&&got>tot)tot=0;if(t)t.textContent='Baixando a versão mais nova do jogo… '+(tot?Math.round(got/tot*100)+'% ('+mb(got)+' de '+mb(tot)+' MB)':mb(got)+' MB');if(b&&tot)b.style.width=Math.round(got/tot*100)+'%';}
async function upd(){if(/[?&#]noupdate/.test(location.href))return false;var msg=document.getElementById('ilhaUpd');var B=await fontes();
for(var i=0;i<B.length;i++){try{var r=await tget(B[i]+'version.json?t='+Date.now(),3000);if(!r.ok)continue;var j=await r.json();if(!j||!j.v||!(j.v>V))return false;
tela(msg);var t=await baixa(B[i]+(j.file||'ilha_perdida.html')+'?v='+encodeURIComponent(j.v),function(g,tt){prog(g,j.size||0);});if(PULA)return true;
if(t.indexOf('ILHA_PERDIDA_BUILD')<0||t.indexOf(j.v)<0)continue;document.open();document.write(t);document.close();return true;}catch(e){}}
if(PULA)return true;if(msg)msg.style.display='none';return false;}
function go(){upd().then(function(u){if(!u){run();vigia();}},function(){run();vigia();});}
async function nova(){if(/[?&#]noupdate/.test(location.href))return null;var B=await fontes();for(var i=0;i<B.length;i++){try{var r=await tget(B[i]+'version.json?t='+Date.now(),5000);if(!r.ok)continue;var j=await r.json();if(j&&j.v&&j.v>V)return {b:B[i],j:j};}catch(e){}}return null;}
// troca de versão com o jogo já rodando: salva e RECARREGA a página (a atualização acontece na abertura, antes de o jogo
// começar). Antes escrevia a versão nova por cima com o jogo antigo ainda rodando: os dois jogos ficavam ligados juntos e a
// tela virava a do menu sem o menu.
async function trocar(n){try{var g=window.__game;if(g&&g.state!=='menu'&&g.saveGame)g.saveGame(false);}catch(e){}setTimeout(function(){location.reload();},300);}
function aviso(n){var e=document.getElementById('ilhaNova');if(e)return;e=document.createElement('div');e.id='ilhaNova';e.style.cssText='position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:9998;background:#1d6b3a;color:#fff;font:600 14px system-ui,sans-serif;padding:8px 14px;border-radius:8px;box-shadow:0 4px 18px #0008;display:flex;gap:10px;align-items:center';
e.innerHTML='Nova versão do jogo disponível <button style="font:inherit;padding:4px 10px;border-radius:6px;border:0;cursor:pointer">Atualizar agora (salva o jogo)</button>';e.querySelector('button').onclick=function(){e.textContent='Atualizando…';trocar(n).catch(function(){e.remove();});};document.body.appendChild(e);}
// de 2 em 2 minutos confere se saiu versão nova: no menu atualiza sozinho; jogando, mostra o aviso com o botão (e atualiza sozinho ao voltar ao menu)
function vigia(){var pend=null;setInterval(async function(){try{if(!pend)pend=await nova();if(!pend)return;var g=window.__game;if(!g||g.state==='menu'){trocar(pend);return;}aviso(pend);}catch(e){}},120000);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();})();`;
html = html.replace(/<script type="module" src="src\/main\.js"><\/script>/, () => `<div id="ilhaUpd" style="display:none;position:fixed;inset:0;z-index:9999;align-items:center;justify-content:center;background:#0b0e14;color:#cfe0f0;font:600 16px system-ui,sans-serif">Baixando a versão mais nova do jogo…</div>\n<script>${safe(shim)}</script>\n<script type="text/plain" id="ilhaGame">${safe(js)}</script>\n<script>${safe(gate)}</script>`);
fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(path.join(path.dirname(OUT), 'version.json'), JSON.stringify({ v: VER, file: 'ilha_perdida.html', at: new Date().toISOString(), size: Buffer.byteLength(html) }) + '\n');
try { new Function(gate); } catch (e) { console.error('Erro no código de atualização automática:', e.message); process.exit(1); } // nunca publicar uma cópia que não abre
if (html.includes('src/main.js')) { console.error('Não achei a tag do script principal no index.html'); process.exit(1); }
fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, html);
console.log(`OK: ${OUT} — ${(fs.statSync(OUT).size / 1048576).toFixed(2)} MB (código ${(js.length / 1048576).toFixed(2)} MB, ${Object.keys(assets).length} arquivos embutidos, ${(raw / 1048576).toFixed(2)} MB originais)`);
