# Erros e correções (não repetir)

| Erro | Correção / regra |
|---|---|
| Carregamento de 5 min: `w.height` longe do jogador custa ~11 ms | Usar `w.coarseHeight` na geração; ajustar Y depois |
| `this.g` dentro de `CreatureManager` | Lá é `this.game` |
| Atualizador travado lendo o corpo da resposta | `fetch` com `AbortController` e timeout; atualização recarrega a página (`location.reload`), nunca `document.write` |
| `}` faltando ao substituir bloco grande (events.js) | Depois de toda edição: `node --check arquivo.js` |
| Publicar com `base_version` velha → 409 | Usar a versão `live` informada; manter a atual em `01_PROJETO.md` |
| Nome errado do módulo (`g.heli`) | Helicópteros são `g.helis` |
| `readProgress` ignorava o rótulo (mostrava "Lendo") | Passar o rótulo; o ícone sai dele |
| Item novo no mundo mudou o sorteio de outras coisas (vulcão mudou de lugar) | Gerador próprio `rng(seed+N)` e excluir `nuclear` onde se escolhe lugar por `sites` |
| Sentinela nunca via o agachado (pontos do corpo só até 1,0 m) | Espalhar os pontos pela altura real do corpo |
| Som posicional só mirava no começo do som | Ouvinte Web Audio na câmera a cada quadro; som preso no mundo |
| Tela preta ao morrer entrando no mundo do amigo | Não morrer durante carregamento; vigia abre o renascer |
| Mundo duplicado com o mesmo código | Deduplicar lista por código; código próprio abre o próprio mundo |
| Função nova sem multiplayer (helicóptero/eventos só no dono) | Seguir o checklist de [06_MULTIPLAYER.md](06_MULTIPLAYER.md) em todo pedido |
| Mensagem do amigo para o dono com `to` errado | Dono é `to: 1` |
| Teste com porta diferente de 8790 no multiplayer LAN falha | O cliente procura na 8790 |
| Veículos dirigíveis não eram sincronizados no multiplayer (só o loot dos carros de enfeite) | Mensagem `veh` com `rec(v)` (`netmirror.vehTick`) |
| Estado local que se desfaz sozinho (capô fecha ao se afastar) rodando em todos os jogadores | Só quem fez a ação desfaz (`v._hoodMine`); os outros só recebem |
| Teste multiplayer em tempo real conta com o tempo de jogo andando igual ao relógio (2 páginas headless rodam a poucos fps e o `dt` é limitado) | Esperar o efeito com laço de checagem (até ~30 s), não `sleep` fixo |
| Aparência mandada pela rede diferente da usada no próprio boneco (faltava mochila/traje) | Uma função só: `g.fullLook()` para `applyLook` e para o `ps` |
| Loot de baú/armário sorteado com `Math.random` em cada jogador (cada um via um loot) | Conteúdo compartilhado tem um dono só: o host sorteia e manda (`crq`/`crs`) |
| `play103`/`play104`: “Buscar IP”, “nasce perto” e helicóptero falham às vezes também na versão anterior (lentidão do headless) | Não é regressão; comparar rodando o teste na versão publicada |
| `Building.remove(p, false)` joga os itens do baú no chão | Para mover um baú: `p.items = null` antes do `remove` |
| `endGrapple` freia a velocidade (×0,35) | Para manter embalo, guardar `vel` antes e repor depois |
| Addon com método `render()` de painel: o jogo chama `a.render(items, eye)` todo quadro em todos os addons | Nome de método de UI diferente (`_draw`) |
| Bunker em chão baixo: piso (10 m abaixo) ficou abaixo do mar e virou “água” | Altura mínima de 13 m no lugar da entrada |
| Testes multiplayer longos derrubam o navegador por falta de memória (2 navegadores swiftshader ~4,5 GB) | Dividir em arquivos menores (`play104`, `play105`); `pkill -f chromium` antes |
| Remédio bloqueado por "não precisa desse remédio" antes da regra de doença | Exceção para remédio de radiação na checagem `cures` |
| Nada novo no começo de `crateSpots` (muda o id das caixas salvas) | Colocar no fim (`w.nukeLoot`) |
| `setTimeout` depois de fechar o menu não rodou no teste (suicídio) | Fazer a ação direto no clique de confirmação |
| `takeNear` já veste? | Não: `_autoWear` retorna false; vestir é `equipFromSlot` (menu Pegar/Equipar) |
| Muro da Safe em pedaços retos de 4 m, cada um na altura do chão do meio (flutua/frestas no relevo) | Cada tora no próprio chão (`_wallMesh`, 16 pedaços) |
| Abelhas dentro da Safe voltavam sempre (colmeia renasce as vespas) | `updateHives` ignora colmeia dentro da Safe; `spawnNear` não cria nada lá dentro |
| Estamina parada em 100 no modo Vitalidade infinita (admin forçava 100) | Admin só impede zerar (`max(stamina,1)`) |
| Muro e grade da usina atravessados (radiais) | Giro do pedaço em anel = ângulo `am` (local x tangente); `am + π/2` deixa radial |
| `audio.play` não retorna nada: `play(a) || play(b)` tocava os dois sons | Escolher pelo `audio.samples[nome]` antes de tocar |
| `rollLoot` com multiplicador de loot saía antes do filtro (sucata voltava) | Filtrar antes do bloco `LOOT_MUL` |
| Dois navegadores no mesmo teste MP + testes longos estouram memória | Teste MP novo em arquivo separado (`play106.py`) |
| Sons do Molotov não tocavam (mp3 na pasta mas fora da lista de amostras do `audio.js`) | Nome adicionado na lista de `this.samples` |
| Soltar item arrastado em cima de menu/janela fora do painel descartava (item "sumia") | Só descarta soltando no canvas (`overWorld`) |
| Cone transparente da lanterna ficava estranho (cilindro do MeshBuilder começa em y=0, não no centro) | Feixe feito com luzes ao longo da direção + poeira; `cylinder(m, r0, r1, h)` vai de 0 a h |
| Envenenado "do nada": tocar E perto/dentro da água (mar/rio) bebia na hora (salgada 30%, rio 45% de intoxicar) | Toque só dá dica; beber só segurando E |
| Pacote GLB de carros (conversão de OBJ do Sketchfab): 57 malhas soltas, eixo de cima = z do modelo | Agrupar triângulos por carro pela pegada no chão; frente pelas lanternas vermelhas; tirar a roda pela distância ao eixo; boneco sentado atravessava o teto → `T.seatDy` |
| Modelo humano GLB em pose A (braços a 45°, pernas abertas) não casa com o esqueleto do jogo (braços retos) | Posar no Python com skinning (girar braço/antebraço/coxa/canela até ficar reto e levar o ombro ao pivô do jogo) e salvar os pesos já nos ossos do jogo |
| GLB modular da mulher com os ossos sem posição (todos na origem) e pele aparecendo por dentro da roupa | Usar só as matrizes inversas (IBM) para achar as juntas; remover triângulos de pele cobertos (raio na normal de cada vértice bate na roupa a menos de 4,5 cm) |
| Estrada sobre o rio virava aterro (a água sumia embaixo da "ponte") | Não aterrar onde o terreno sem estrada é água; pista na altura do tabuleiro (`deck`) e prop `bridge` com colisores de plataforma |
- Câmera lenta da bala: o traçante da própria bala cobria a tela → `a.tracer = false` quando a câmera liga; a câmera do impacto entrava em parede → testa lados com `_worldTrace` e escolhe um livre; tempo da câmera por relógio real (`performance.now`), não pelo `dt` limitado.
- Acerto em criatura usa esferas nas juntas (`firearms.trace`): o meio da coxa pode não acertar nada; perna conta pelo joelho/pé.
- Robô GLB em pose T (brutamontes): baixar os braços girando em volta do ombro antes de mapear para o esqueleto; braços ficavam dentro do tronco largo → deslocados 17 cm para fora.
- Muro de madeira da Safe flutuando: `cylinder` cresce da base (0..h); a tora era posta em `h + (top-2,5)/2` → agora `h - 2,5` (2,5 m enterrada).
- ESC para voltar ao jogo: o navegador solta a trava do mouse ao soltar o Esc e o `onUnlock` pausava de novo → trava só no keyup e ignora o unlock por 600 ms.
- Mercador da Safe abria a pausa: a loja fechava na hora (o mercador da Safe não está na lista dos ambulantes) e soltar o mouse pausava → `m.safe` e `onUnlock` ignora janelas abertas.
- Pálpebra com `tint` saía branca (o tint não pinta a malha): malha própria por tom de pele.
- Arma das costas "sumia" ao largar: ia num saco (`dropNear` com `bag`) — agora `dropBeside` deixa a própria arma no chão.
- `play106` garupa da moto: às vezes a moto do dono demora mais de 3 s para chegar no amigo (máquina de teste lenta); com 8 s passa.
- `play79`/`play83` (encanamento): falham no começo com "sem margem" (não acham margem de rio no mundo gerado atual) — o teste precisa de outro jeito de achar água.
- 16/12 — **Artifact no limite de 512 arquivos** (publish_files HTTP 422 "manifest exceeds 512 entries"). Agora está com 512 exatos. Ícones novos NÃO podem ser arquivos soltos: embutir em JS como `farm_icons.js` (data URI webp 112 px) e usar `iconSrc(nome)` (ui.js, merchants.js, firearms.js, groundloot.js e game.js já usam). Tirados do artifact: README.md e `ratpack.png` (sem uso). Para liberar mais vagas: juntar ícones antigos no mesmo esquema.
- 22/12 — **Container trocado**: `/home/claude/survival3d` (fonte) e o `sync_github.sh` sumiram; o clone `/home/claude/ilha_perdida` ficou e virou a fonte de trabalho (editar direto nele). `sync_github.sh` recriado: `node tools/build_single.mjs ilha_perdida.html` + `git add -A` + commit + push. Os testes `tests/play*.py` não estão no repositório (não eram copiados) — testes agora são scripts Playwright avulsos em /tmp/mt (base.py com `start()` e `CAM()`). Servidor: `python3 -m http.server 8765` no repositório.
- 22/12 — O pedido de 16/12 (deserto, estradas, pneu, som do motor, drop, áudio da moto) tinha sido feito mas não sincronizado antes da troca do container: refeito e entregue junto com os frutos.

## 22/12 — Personagem original
- Peças de vitrine do GLB entravam nas figuras 1, 2, 10 e 11 → corte por distância de 0,6 m da cabeça.
- Short/calça esticava com as mãos (pesos copiados de vértice de mão do Tom) → vértice de braço só copia de braço, o resto nunca de braço.
- Artifact no limite de 512 arquivos → ícones empacotados num único JS.

## 22/12 — Base de NPC caía com uma granada
- Causa: a IA constrói em galho (60 de vida) e a granada tirava 150; além disso a base sem Territoritek levava ×1,6.
- Correção: granada bem mais fraca contra muros e bases da IA com dano ×0,15 (exceto C4).

## 22/12 — Ícones repetidos e arma atravessando
- Vários itens usavam o mesmo desenho (calças iguais etc.) → o gerador agora nunca reaproveita um desenho já usado.
- Arma das costas entrava no corpo do personagem novo (mais largo) → deslocamento das costas de 0,19 para 0,29 m (+0,1 com mochila).
- Cano atravessava parede ao mirar encostado → pose "cano para cima" e bloqueio do tiro.

## 22/12 15:16
- Recarga da Barrett travava a tela: `GRIPS.barrett` sem `bolt` → exceção no desenho a cada quadro. Adicionado o ferrolho e um valor padrão.
- Amigo invisível ao reentrar: avatar recriado mantinha `p.lookKey` e ganhava a malha "sem corpo" do personagem GLB; agora o visual é refeito e só esconde o corpo quando o GLB carregou.
- Robôs do satélite sumiam: criaturas a mais de 200 m do jogador eram apagadas; os guardas/sucateiros agora ficam até 2,5 km.
- Chuva a cada ~3 min: troca de clima era 150–390 s; agora por estação e bem mais longa.
- Entrava dentro da rocha: colisor 1,05×escala para uma rocha de raio 1,33.

## 22/12 — galpão
- Paredes sumiam por dentro (malha de um lado só): `doubleSided` no corpo e nas portas.
- Grama e árvores dentro do galpão: `world.inGalpao` no gerador de tiles e na grama; Safe usa `world.galpaoSafe`.
- Listras no piso (sombra rasante no próprio piso): piso de cimento e calçada com `shadow: false`.

## 22/12 (2)
- Mãos paradas/esticando no soco: pele das mãos (abaixo de 0,93 m na pose original) era classificada como tronco; `build_mod.py` agora marca o corpo inteiro e mangas encostadas no braço como braço.
- Inventário quebrava com espaço de roupa vazio (`it.pockets` de null) — corrigido.

## 22/12 (3)
- `legfix` gerava pesos em float sobre uint8 (0–255): pesos estouravam e rasgavam ombros — agora converte /255 e requantiza somando 255.
- NPCs (`man_glb`): vértices de calça com osso do braço dominante; limpeza dos pesos em `manData()`.
- Limites de ±5050 m (player.js, creatures.spawnNear, nests) esquecidos ao ir para 15 km.

## 22/12 (4)
- Mão "sem preenchimento"/esticando: regra dN>0,03 deixava a palma (encostada na coxa) no tronco; agora crescimento por vizinhança a partir do braço.
- Perna vazada: roupas do herói eram de um lado só e a pele embaixo estava escondida; `doubleSided` + `inner` (shader escurece o verso).
