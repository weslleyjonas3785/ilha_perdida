# Sprint atual

Atualizar este arquivo a cada pedido: mover para "Feito" o que foi entregue e manter o "A fazer" na ordem em que o dono pediu.

## Em andamento
- Nada em andamento.

## A fazer
- Nada pendente: o pedido grande de 10/12 foi todo entregue (último lote: itens 10–14 em 15/12). Aguardando os próximos itens numerados.

## Feito (últimas entregas)
- 22/12 (4): **personagem novo (homem modular, GLB enviado)** no lugar do Tom: corpo realista + roupas de verdade (camiseta, camisa manga longa, jaqueta sobre camisa, calça+cinto, short, tênis, bota) escolhidas pelos itens vestidos e tingidas com a cor do item; pele no tom escolhido, couro cabeludo na cor do cabelo + penteados por cima; braços robóticos continuam. **Mulher removida da criação** (botão ♀ escondido; save antigo com mulher vira homem); NPCs mulheres continuam. Criação ganhou **Cor do short**. Arquivo novo `src/game/man_glb.js` (283 KB). Para caber no limite de 512 arquivos do artifact, `src/game/playermodel.js` (sem uso) foi apagado.
- 22/12 (3): **fibra do nada**: capim de fibra saiu da lista "Próximo" do inventário (um clique sem querer colhia e, com mochila cheia, largava pacote de fibra no chão) — só colhe com E. **HUD vida/estamina** menor e discreto (barra fina 170×5 px, ícone pequeno, vida cheia fica quase transparente). **Formiga**: brocas aparecem até 170 m (antes sumiam a 70 m) e um pouco maiores. **Raio** não procura mais quem tem metal na mão (só aleatório); no deserto raios 4× mais raros.
- 22/12 (2): **MP jogador duplicado parado**: boneco de outro jogador some se ficar 8 s sem receber posição (volta no próximo 'ps'); mesmo jogador (mesmo pid) que reconecta com outro id tira o boneco antigo (`net._dedupe`, só se o antigo parou de mandar há 3 s). **Morte**: tela de renascer em 0,7 s (finalizado 1,1 s); **suicídio** morre na hora (`playerDie` direto, sem desmaio) e já abre a escolha cama/aleatório. **Primeira pessoa (V)**: `cam.fp`, olho 13 cm à frente do rosto, corpo vira com a câmera, olhando para baixo vê braços/arma/corpo; plano perto 0,03; salvo nas configurações; os outros veem o corpo normal. **Recuo**: pistolas e fuzis de precisão (inclui Barrett) sobem a mira 30% do que subiam; fuzil de assalto igual.
- 22/12: **frutos com modelo de verdade** (GLBs enviados, simplificados, em `FARM_GLB.fruits`): abóbora, melancia, cenoura e 3 culturas novas — **cebola, pimentão, toranja** (sementes no chão das vilas e nas casas; ícones novos renderizados dos modelos em `farm_icons.js`). Também (pedido de 16/12 que tinha ficado sem entregar): **tempestade de areia** só de vez em quando (1–2,5 min a cada 9–18 min; save antigo começa sem); **estradas coladas no terreno** (perfil no máx. ±1,6 m do chão natural, rampa até 15%, barranco 1:3); **pneu no asfalto** (`roadLift` = diferença real faixa×terreno; rua da cidade +6 cm); **som do motor para** ao explodir/morrer/renascer; **drop do avião sempre com robôs** (6; mortos contam, sumidos voltam quando alguém chega a 320 m); **moto com som novo** (gravação enviada: marcha lenta em laço + subida de giro que segura enquanto acelera, `audio._motoSet`).
- 16/12: **sentinela (mecha) atingida de longe (>30 m)**: vira para quem atirou e dispara um morteiro para cima que cai onde o alvo ESTAVA (não persegue); círculo vermelho piscando no chão avisa onde vai cair; recarga 8–12 s; no MP os outros veem o míssil ('mortar') e a explosão ('boom').
- 16/12: **canteiros encaixam um no outro** (lado a lado, 1,3 m, mesma rotação) e **só no chão de terra** (nunca em fundação/piso, rua, casa, caverna, areia ou neve); **minérios** = a rocha grande nova com veios coloridos: ferro (ferrugem), cobre (laranja + verde), chumbo (azul-escuro, agora também na picareta), prata (branco), ouro, cristal (pontas que brilham; dá cristal) e enxofre; **bichos comem a plantação** (galinha/galo, ovelha, cervo, vaca vão até canteiro com planta, comem 5 s e destroem o canteiro) se o canteiro não estiver cercado; **chuveiro de irrigação** (`sprinklerkit`, bancada de elétrica: 3 ferro + 2 sucata + 1 cano): cano da SAÍDA da bomba até a boca do lado dele, E abre/fecha, gira jogando água e molha canteiros num raio de 6 m; **poça de sangue** dos mortos bem menor (~0,5 m).
- 16/12: **modelos novos + plantação**: fogueira = `bonfire.glb`; pedrinha coletável = `rock.glb` simplificada (338 tri); rochas grandes = as 2 de `rocks.glb` (colisão e mineração iguais); **canteiro de plantio** (`Prop_Soil_Tile` seco/molhado) feito na bancada de carpintaria (`canteirokit`: 4 tábuas + 6 terra) e posto no chão; 9 culturas (tomate, alface, abóbora, melancia, uva, morango, cenoura, milho, batata) com sementes `seed_*` e frutos `crop_*` (ícones novos); sementes no chão em volta das vilas (planta com vagens, renasce em 2 dias) e nas casas da vila; regar com garrafa ou chuva, só cresce com a terra molhada; adubo +50%; colheita devolve sementes. MP: estado na peça (sincroniza), chuva só o host.
- 16/12: **muro do reator** = placas PO-2 (`feance_po2.glb`, `po2_glb.js`) de 5,1 m, 3 por trecho, cada uma na altura do chão (concreto enterrado 1,5 m, colisão placa a placa), arame farpado em cima, símbolo de radiação nos trechos marcados; anel fechado com **um só trecho rachado** (placa do meio com rachadura de 1,4 × 2,7 m) — a única entrada. **Ajuste da luneta limitado**: sem mira 200 m, mira 4x 300 m, mira 8x 450 m, Barrett 400 m (`firearms.zeroMax`).
- 16/12: **Barrett**: arranca 92% das vezes que pega em perna/braço/cabeça e mostra a câmera lenta 92% (sniper: 25%/35%); quem está do lado só vê a parte saindo. **Ajuste de distância da luneta** (fuzil de precisão e Barrett): mirando aparece 🎯 100 m; F2 +50 m, F1 −50 m (50–1200 m); a bala sai inclinada para cruzar a mira nessa distância (`firearms.zeroAngle`, testado: erro 2–16 cm a 100/300/600 m).
- 16/12: **árvores novas** dos arquivos do Blender (`Trees.blend`, lidos sem Blender por um leitor próprio de .blend 2.93; texturas não vieram → cor por triângulo): carvalho = 7 modelos, bétula = 3 (casca clara), 10,4–12,1 m, tronco engrossado (~2× na base), versão simplificada a >90 m; mesmas regras (cortar, cair com a variante certa, toco, rebrotar, colisão). **Arbustos de esconder** = Bush A–D (`FilesPlants.blend`); **plantinhas no chão da mata** (samambaias, flores, trevos, taboas) perto de ~30% das árvores (até 55 m). Pinheiro, palmeira, árvore seca e cacto continuam os antigos.
- 16/12: **Kuru por dias do jogo** (`kuruDays`): dias 0–3 só a mira treme (`kuruShake` 0,45); dia 2 enxerga no escuro (`kuruNight`, anda sem lanterna) e aparece o 🧠; dia 5+ risadas reais (`riso_h1–5`, `riso_m1–12`, cortadas dos áudios enviados) cada vez mais frequentes (420 s → 35 s) e altas, ouvidas longe (`noise` 70→180 m), sempre trocando; risada e dor nunca juntas (`audio._laughUntil/_painUntil`, `canLaugh`); vômito de outra comida só do dia 5. **Menos animais** (cervo 2, ovelhas 1 grupo, vaca 1, galinhas 1 grupo, reposição a cada 1,5–3 min). **Bomba d'água nova** (motor `ac_motor.glb`, cabeça azul, filtro na entrada, ponto de energia ⚡ e chave liga/desliga com alavanca e luz; setas verde/vermelha mantidas; portas iguais → canos antigos continuam ligados) e **canos com o modelo** (`modular_pipes`: reto, joelho e T) em `pump_glb.js`.
- 16/12: **sentinelas/robôs não veem através de parede** (de perto também checa a linha de visão; debaixo de teto quem está de fora em cima não vê: `game.roofBlocks`); **baú**: segurar e arrastar o item para fora do baú larga no chão; roupa/mochila/traje: clicar pergunta se quer vestir direto; **arma das costas**: clicar pergunta (segurar / guardar / largar no chão) e a arma fica no chão do seu lado (`dropBeside`, não vira saco); **alarme de carro**: ~1/6 dos carros (pelo id) têm alarme com luz vermelha piscando no painel (com bateria); abrir porta-malas ou porta dispara (sirene `carAlarm`, faróis piscando, `noise` 'impacto' a cada 3,5 s por 30 s → robôs/mechas/NPCs vão ao carro); abrir o capô e arrastar a bateria para fora (ou clique direito) desliga.
- 16/12: mulher com **olhos de verdade** (branco, íris, pupila, brilho, cílios; `FEM_EYE`) e **piscar** certo na mulher e no Tom (`mesh.data.eyes` → pálpebra na cor da pele, `blink.lidMesh`); criação de personagem **parada** (gira só arrastando) e **sem escolha de rosto** (`faces_glb.js` e `rostos_homem.glb` removidos); **mercador da Safe** abre o mercado (antes fechava na hora e a pausa abria por cima: `m.safe`); caixa eletrônico/escolhas não pausam mais (`onUnlock` ignora `.askbox`, loja, livro, maleta); ESC fecha caixas de escolha; **inventário escuro** de novo; **Safe = mini cidade** (raio 52 m, anel de rua r 19, 4 ruas, 12 casas de enfeite maciças, sem tocos; lugar no mapa igual, `GEN_R`); **fogueira da Safe** abre o menu de fogueira (só grelha e panela, fogo eterno, suporte já montado, salva com a Safe).
- 16/12: **ESC** sai de tudo de uma vez (pausa/configurações → jogo; trava o mouse de novo depois de soltar o Esc); **TAB** volta um nível (submenu → pausa → jogo; menu do item → inventário → fecha). Muro de madeira da Safe enterrado (antes flutuava). **Gore**: corpo melado de sangue onde a bala pega (`stains` presos ao osso), poças espalhadas, ponta cortada vermelha; granada/C4/foguete arrancam partes perto do estouro e espalham pedaços (carne ou lata); câmera lenta só às vezes (35%) e opção **Morte em gore (câmera lenta da bala)** nas Configurações (`settings.goreCam`).
- 16/12: **Brutamontes** (`heavy`) = robô `brute_glb.js` preto/vermelho de ombros e braços grandes: arma os braços (`windup`), corre e dá **ombrada** que arremessa; mais deles na zona tóxica/base militar. **Gore** (`gore.js`): tiro arranca perna/braço/cabeça de NPC/androide (sniper 25%, titânio 45%, Barrett 60%), pedaço voa, toco faísca/sangra; robô pula numa perna, sem braço direito perde a arma, sem cabeça cai; NPC cai gritando, amarra e volta a atirar (sem perna, agachado). **Câmera lenta da bala** só para quem atirou de sniper. **Barrett**: drop 10%, caixa militar de bunker/área tóxica 2,5%; bunkers com mais guardas (entrada/saída), mais agressivos. Teste MP `tests/play110.py`.
- 16/12: **pato abatido → esfolar** (faca/machado/item `sharp`: coxas de pato cruas `meat_duck` + penas no chão; assadas `cooked_duck` douradas, queimadas `burnt_duck`), "Estripar" virou **Esfolar**, vaca 7–10 carnes + ossos, ovelha 3–4 + ossos; **garrafa vazia** e **lanterna** com modelo low poly (`items_glb.js` + `glbitems.js`); **robôs armados** (soldado/caçador) = androide `robot_glb.js` em 3 cores cada, segurando o fuzil.
- 16/12: mecha novo com farol de luz de verdade; objeto jogado (G) faz barulho e robôs/mechas/NPCs vão ver; patos só saem do junco com tiro/explosão ou alguém na água; vaca e ovelha novas (javali removido) com mugido e balido.
- 16/12: mata alta seca na beira de rios e lagos com patos (asas pretas) que levantam voo com batida de asa e grasnado; som de acertar animais; cervo novo low poly com berro.
- 16/12: deserto quase sem chuva e com tempestades de areia (não entram em construção); margens de praia em rios, lagos e mar; pontes de verdade (água por baixo, pilares, treliça nas grandes). Atenção: o terreno perto da água mudou — bases antigas na beira podem ficar um pouco acima/abaixo do chão.
- 16/12: som próprio do tiro da Barrett com eco; arbustos densos para se esconder (fora do deserto).
- 16/12: armas novas low poly (pistolas, escopeta, fuzis de assalto) e a Barrett .50 rara (munição .50 raríssima, só achada).
- 16/12: muro de tábuas alto (4×5 m, 3 C4); nível Pedra com a parede de pedra do pacote em todas as peças (incl. escada e rampa); bancadas com a mesa do pacote + ferramentas em cima; bancada tecnológica = torno amarelo.
- 16/12: 8 rostos para o homem na criação; fundação com pernas de tronco e Shift + rodinha para travar e mudar a altura (verde com os pés no chão, vermelho no ar); paredes/piso de madeira do pacote low poly.
- 16/12: personagem mulher trocada pelo modelo modular (Sketchfab), com os mesmos movimentos e a personalização (pele, cabelo, roupas, descalça); vale também no multiplayer e nas NPCs.
- 16/12: personagem homem trocado pelo modelo **Tom Hollow**, mantendo pele, cabelo (cor e estilo), roupas, short/descalço e braços robóticos da criação; vale também no multiplayer e nos NPCs.
- 16/12: carros do pacote **Low Poly Cars** (Sketchfab, CC-BY) no lugar dos carros desenhados: picape = Hilux, sedã = sedã antigo, hatch = hatch fastback, SUV = minivan; cada um com 4 cores, capô que abre, rodas do próprio modelo. Moto continua a mesma. Pendente: nome do autor para o crédito.
- 16/12: inventário transparente (vê o mundo em volta).
- 16/12: sons gravados de xixi e cocô.
- 15/12: amigo no carro não morre; rodinha passa por todos os espaços; som do motor sem acelerar sempre; arrastar do chão para qualquer lugar; mochila no chão com o inventário aberto; inimigos não nascem colados; higiene mais lenta e Infecção por sujeira; roda do TAB (vaso com xixi/cocô e corpo com bandagem na parte cortada); helicóptero a cada 20–30 min.
- 15/12: menu do projeto por categorias (fundações/paredes/telhados/muros/escadas) com fundação e telhado com alçapão e telhado inclinado; não bebe mais água sem querer (envenenamento "do nada").
- 15/12: painel do dono atualiza com o amigo (Ir até/Trazer) e contagem certa para todos; rinoceronte mais fraco; tigre sem ré e com salto lateral; ninguém nasce na área tóxica; entrar no carro depois do macaco e fechar o capô; moto com garupa.
- 15/12: inventário novo (Equipar/Mão/Ombros, abas Criar/Habilidades/Skills), nível e pontos de skill (peso, sede, fome, vitalidade, estamina, sono), desmaio de sono, Descansar/Dormir na cama, animação de vestir.
- 15/12: defesa com a arma na frente do rosto; lanterna (bateria arrastada/clique, L liga, braço apontando, feixe que ilumina a direção, visível para os outros); clicar item do chão: inventário ou mão, nunca some; robô/NPC atingido: perto vem, longe procura.
- 15/12: nome dos outros jogadores escondido (etiqueta, avisos de entrar/sair, lista P, chat, banco) até virar amigo ou entrar na mesma equipe/clã.
- 15/12: sons do Molotov (acender/na mão, garrafa quebrando, fogo no chão), área do fogo ~4 m, fogo no corpo 4 s.
- 15/12 (itens 10–14): abelhas/libélulas só revidam; flecha/granada/mina de choque (Núcleo de energia) e flecha explosiva; titânio só nas bancadas; barraca improvisada removida; armário de território na bancada comum nv1 com tempo e % de manutenção; sucata só de carros/estruturas/carcaça de robô com maçarico; maçarico com luz forte e som para os outros; pá alterna valeta/areia; garrafa de vidro, combustível e Molotov; fogo no corpo; explosões não atravessam parede e a C4 derruba com a onda de choque.
- 15/12: muro e grade da usina nuclear de concreto rente ao chão e fechando em círculo (estavam atravessados).
- 15/12: Safes com muro colado no chão e sem frestas, 4 portões enormes abertos, sem criaturas dentro; Arthur na Safe Sul e Helena (missões) na Safe Norte, área do Arthur saiu do mapa; estamina gasta com Shift e recarrega ao soltar.
- 15/12: zona tóxica (círculo do gás, cidade nova, usina oposta à base, prateleiras dos galpões), **item 7** (atropelar, desmaio na batida, cercas quebráveis) e **item 8** (suicídio, menu do item no próprio item, arrastar equipamento, criação só pele/cabelo).
- 15/12: **item 6** (áudio motosserra/robôs/carro, radiação/higiene/banho, fábrica radioativa acessível, 2 Áreas Safe completas, dinheiro vivo + caixa eletrônico) + HUD novo e poça de sangue na morte.
- 15/12: **item 5** (piloto com capacete/microfone, peças do satélite somem e reciclam, robô sucateiro pacífico) + poses de arma e morte, deitar (Z), desmaio de costas, rodinha troca slot, P = lista de jogadores/amizade, bunkers planos sem labirinto, C4 focada, trem derruba construções, Territoritek destrutível.
- 15/12: **gancho** (Espaço solta e lança), **fuzil** (B: Rajada/Único no HUD), **baús** (em qualquer lugar fora de território alheio; carregar com peso; arrastar para o carro).
- 15/12: **multiplayer**: roupa, mochila, traje e armas nas costas visíveis para todos; baús/armários do mundo com o mesmo conteúdo para todos.
- 15/12: **empurrar veículos** (P encosta e põe as mãos, W empurra para longe de si com física e relevo; visível no multiplayer).
- 15/12: **manutenção e destruição de veículos** (capô com E, macaco para pneus e desvirar, carro afunda e explode na água; veículos sincronizados no multiplayer).
- 15/12: **sangue, dor e cura** (sangra ao se ferir, gemidos audíveis para quem está perto até tomar analgésico; bandagem/kit médico estancam).
- 15/12: docs organizados; sons do molotov guardados em `assets/audio`; publicadas as melhorias de multiplayer de outra sessão (helicóptero persegue o mais perto, sons do mundo do dono, granadas de luz/fumaça para todos, sem dano na área do mercador).
- 10/12: satélite com física, zumbido da granada de luz, menu Pegar/Equipar/Segurar, peso só acima de 45 kg.
- 09/12: multiplayer compartilhado (helicóptero, drop, satélite, usina, mercadores, mão), usina nuclear, maleta/urânio, mercadores, galpões, enxofre/pólvora/pilão, mina nova, sentinela, áudio posicional.

## 22/12 14:17 — GLB original do personagem (sem remodelar)
- Pedido: usar o `modular_character_male_integrated_to_ue4_als.glb` original, com qualidade preservada (texturas nítidas, PBR, anisotrópico), carregamento assíncrono com indicador, e integrar todo arquivo enviado "do jeito que é".
- Feito: as 16 figuras do GLB viraram 16 opções em "Personagem" na criação (`src/game/hero.js`, `assets/models/heroi/h0..h15.bin`). Malha original (35k–58k triângulos, sem decimar), UVs, cores e materiais originais; texturas base em JPG 4K e normal maps em WebP 4K (mesma resolução).
- Animação: a malha só ganhou pesos de osso (esqueleto do jogo). Braço pega peso só de osso de braço; perna/short nunca pega peso da mão.
- Ícones: os 262 PNGs viraram `src/game/icons_bundle.js` (limite de 512 arquivos do artifact).
- HTML único: embute .bin e as texturas de cor; os normal maps 4K ficam só na versão online (limite de 100 MB do GitHub).
- Multiplayer: o `look.hero` vai no look e os avatares remotos carregam o mesmo personagem.

## 22/12 14:38 — Muros resistentes + armadilha de fio no TAB
- Granada contra construções: tabela `BLAST.grenade` caiu de [150,120,55,25] para [70,40,16,7] e ainda ×0,6 em paredes. Muro de madeira aguenta ~11 granadas, de pedra dezenas.
- Bases dos NPCs (`owner 'ai:'`): todo dano que não é C4 ×0,15 e sem o bônus de "sem Territoritek". Muro de galho de NPC aguenta ~10 granadas.
- Armadilha de fio: tocar TAB a até 2 m da ponta abre o inventário com o quadro "Armadilha de fio": slot do explosivo (clique retira) e as granadas da mochila (clique arma). "Mais opções…" abre o menu antigo (C4, desmontar).

## 22/12 14:48 — Telas novas (inventário, criação, ADM) e ícones para todos os itens
- Pedido: inventário, criação e painel de ADM parecidos com as imagens de referência; itens mostrados como ícones; buscar imagem para os itens sem imagem.
- Inventário em tela cheia com 3 colunas: ARREDORES (chão/corpos/contêineres, armadilha de fio), SOBREVIVENTE (personagem 3D no meio — câmera de frente enquanto o TAB está aberto — com os espaços de roupa dos lados, NAS MÃOS, ARMAS e ATALHOS 1–8) e CARGA (grades de cada roupa/mochila).
- Criação: categorias à esquerda (Ferramentas, Armas, Munição, Médico, Roupas, Comida, Construção, Estações, Peças, Materiais…) com "pode/total", cards com o ícone no meio, detalhe à direita com requisitos, materiais (tem/precisa, "Faltam N"), quantidade (-5, –, +, +5, MÁX) e FABRICAR. Busca e "Só disponíveis".
- Painel de ADM: cabeçalho "PAINEL DE ADMINISTRAÇÃO", abas ITENS, MODO DEUS, TELEPORTE, CLIMA E HORA, VEÍCULOS, EVENTOS, JOGADORES, DIAGNÓSTICO, CONSOLE. Teleporte novo com mapa (zoom na roda, arrastar, clique escolhe), busca/categoria/localidade, X/Z e "TELEPORTAR AGORA".
- Ícones: os 205 itens sem imagem ganharam ícone de game-icons.net (CC BY 3.0), colorido e sombreado (`src/game/item_icons.js`). Créditos em `docs/CREDITOS.md`.

## 22/12 15:08 — Arma encostada, arma nas costas, ADM e ícones sem repetição
- Arma na mão perto de parede, carro, árvore, rocha etc.: o personagem levanta o cano (junto ao peito, apontando para cima), aparece um ✖ vermelho na mira e o tiro não sai. Teste: raio do ombro na direção da mira (0,62 m pistola, 0,95 m fuzil, 1,15 m RPG/Barrett). No multiplayer os outros veem a arma levantada (`gb` no estado).
- Armas nas costas afastadas do corpo (e mais ainda com mochila) para não atravessar o personagem — local e avatares remotos (`pk`).
- Painel: título "ADM / MODO DEUS"; abas em outra ordem (Modo Deus, Jogadores, Itens, Eventos, Teleporte, Console, Veículos, Diagnóstico, Clima e hora).
- Ícones: cada item tem um desenho diferente (antes alguns repetiam, ex.: calças, canos, barras, chapas, comprimidos).

## 22/12 15:16 — Lista grande (multiplayer, bases, satélite, estações, pesca, ADM)
- Multiplayer: boneco do amigo nunca mais fica invisível ao reentrar (avatar recriado refazia o visual; antes ficava sem corpo enquanto o personagem GLB não carregava); amigo dentro do carro/moto não empurra o veículo e com alguém dirigindo você só entra como passageiro; voz: portão do microfone mais baixo (transmitia nada com supressão de ruído), retoma o áudio parado, alcance 60 m; cratera do satélite, colisão do satélite e do caminhão também nos outros jogadores; mochila do morto aparece como mochila para todos; gemido de dor só enquanto tiver dor (antes gemia com qualquer dano contínuo).
- Territoritek: leva dano de tiro (60%), granada (2%), foguete (8%) e C4 (3 grudados ou 4 do lado destroem); ao zerar a base vira órfã (como já era).
- Som de tiro: Barrett/armas pesadas ouvidas até ~500 m com direção; as outras até 300 m bem baixinho.
- Barrett em construção: dano por tiro limitado (madeira ~26 tiros). Recarga da Barrett travava o jogo (ferrolho não definido) — corrigido.
- Lockpick: novo item (bancada comum, 2 sucatas + 1 fibra → 2). Com ele no inventário, E na tranca trancada: arromba em 4/8/13 s (madeira/ferro/ouro), chance 75/45/22% (+ Mecânica); falhar quebra.
- Robôs: pedaço arrancado fica no chão 15 min; sem as duas pernas ele deita e se arrasta com os braços.
- Satélite: bola de fogo com rastro de fumaça visível de qualquer lugar do mapa (rastro fica ~1 min no céu); ponto exato "Satélite caído" no mapa; caminhão para a 5 m da borda da cratera, com as rodas no chão; robôs do satélite não somem mais por estar longe.
- Estações: Primavera, Verão, Outono, Inverno (20 dias cada) ao lado do dia no HUD. Chuva por estação (inverno chove muito, verão quase nada), clima dura 20–45 min (chuva 5–13 min), dias longos no verão e curtos no inverno, temperatura (+7 verão, −8 inverno), sede no verão +25%, plantações rendem +45% no outono e −30% no inverno, árvores amarelando/perdendo folhas no outono (voltam no começo do inverno), floração na primavera.
- Fome ~65 min e sede ~48 min para zerar (antes 18/13 min); deserto até 2× mais sede.
- Rochas: colisão com o raio real da base da rocha nova (1,33 em vez de 1,05).
- Modo Deus: imortalidade tira dor, sangramento e ferimentos na hora. Clique no nome do jogador (Jogadores) mostra vida, fome, sede, energia, temperatura, doenças e dores, e liga/desliga cada opção do modo deus só para ele, além de Curar tudo / Trazer / Ir até ele.
- TAB segurado: a roda (vaso/corpo) fica aberta com o mouse; clique escolhe, ESC/clique fora/TAB fecha. Cocô 10 s; andar, pular, ESC ou X cancelam.
- P: só a lista de jogadores (sem abrir o menu); desfazer amizade e desfazer pedido.
- Veículos novos: vidros transparentes e divisórias das portas desenhadas sobre a lataria.
- Pesca: Examinar a vara mostra os encaixes (linha, boia, anzol, isca); livros de Pesca Nv. 1–3 (mordida mais rápida, faixa verde maior e mais lenta, linha estica menos); o peixe aparece rondando e chegando na isca, morde, se debate e é tirado da água e vai para o inventário; amigos perto veem a boia, o peixe e a fisgada; peixe no chão + faca na mão → E estripa e saem os filés.
- Rinoceronte e aranha-tanque (aranha gigante) não nascem mais; clãs de Andarilhos 7 → 4.
- Pendente (precisa da decisão do usuário): mapa +20 km e mais cidades pequenas — muda o terreno dos mundos salvos e aumenta muito o tempo de carregamento.

## 22/12 15:58 — Personagem modular, roupas no mapa, criação na mão, portas, estações
- Personagem agora é modular (um arquivo `assets/models/heroi/hero.bin`): corpo da figura 0 + cada roupa do GLB como peça separada + cabelos (social, moicano, rabo de cavalo, careca). Começa de camiseta, bermuda e tênis; as outras roupas (camisas, jaqueta, blazer, calças, botas, tênis) estão nos guarda-roupas do mapa. Na criação: cor da pele, do cabelo, da camiseta, da bermuda e do tênis (troca de cor preservando a textura).
- Pesos dos ossos suavizados (média de vizinhos; ombro/axila mistura tronco e braço; barra da jaqueta não segue mais a mão) — o corpo não estica mais andando (no balanço máximo do braço a manga ainda deforma um pouco).
- Inventário: sem o aviso do modo deus e de jogadores online em cima; personagem menor e mais baixo (cabeça não sai); menus um pouco mais para baixo.
- Criação na mão: Ferramentas (machado, picareta e faca de pedra, martelo, vara de pesca, anzol improvisado, projeto), Armas (arco, flecha, flecha com pena, lança, molotov), Bancadas (as 12, na ordem pedida), Materiais (corda de fibra, tecido de fibra, linha de pesca, boia de pesca), Medicina (bandagem improvisada).
- Carros novos: portas medidas pelas rodas e pelo para-brisa (sedan, SUV e picape com 4 portas; hatch com 2).
- Estações: verão sem chuva e mais quente (+10 °C); inverno chove mais; outono com folhas caindo das árvores e algumas árvores só nos galhos.

## 22/12 — Galpão, mapa de 15 km, roupas por estado, cores com nome, controles configuráveis
- Galpão (`ibuilding49.glb`) integrado sem remodelar: mesma malha, UVs e texturas 8K (`assets/models/galpao/`). Em algumas cidades, 6 na cidade tóxica (no lugar dos prédios) e um em cada Safe (sem portas, com calçada; mercador e missões dentro).
- Portas e portões abrem no E (sincroniza no multiplayer por `openDoors`); janelas baixas da frente são vãos de passagem; piso de cimento; escada até a plataforma e saída pela janela alta para andar no telhado.
- Mapa 15 km (TILES 78; ilha esticada ×1,444), +12 vilarejos.
- Roupas: espalhadas (lojas, vilarejos, igrejas, acampamentos, carros); militares só em áreas militares. Bolsos aleatórios por peça (comum ≤10, militar ≤20) que acompanham a peça.
- Tiro estraga roupa/colete/mochila por calibre (boa → mediana → danificada → destruída; Barrett destrói). Destruída sai do corpo; mochila destruída derruba o conteúdo; tiro pode estragar itens guardados. Conserto: Kit de costura ou bancada têxtil (E, 2 linhas).
- Criação: 10 tons de pele e 12 cores de cabelo com nome.
- Configurações → Controles: clicar na tecla, apertar a nova, Salvar; sair com mudanças pergunta se salva.

## 22/12 (2) — soco, câmeras, ADM, galpão, habilidades, TAB, modo Deus, energia
- Soco: mãos/antebraços seguem o braço (antes as mãos ficavam presas ao quadril e esticavam).
- Primeira pessoa: olho na frente do rosto. Terceira pessoa: mais perto, sobre o ombro direito (2,7 m).
- ADM: botão X para fechar (sem o F1 no canto).
- Galpão: escada de degraus + passarela de ponta a ponta lá em cima, com guarda-corpo.
- Habilidades em cartões pequenos lado a lado (clique abre o que libera).
- TAB: só o personagem, sem cenário; nome escolhido na criação no lugar de "Sobrevivente".
- Modo Deus "Liberar tudo / criar fácil": todas as habilidades sem ler livros.
- Energia: fonte liga direto no aparelho (funciona enquanto gera); dicas em texto do próximo passo.

## 22/12 (3) — cintura, bermuda, ícones de pesca, NPCs, XP
- Cintura: pele perto da borda de cima da roupa (cintura, barra, mangas, gola) não some mais (sem afinar/abrir buraco).
- Bermuda/calça não estica entre as pernas: cada perna só usa os ossos da própria perna.
- Ícones: Linha de pesca = carretel; Boia de pesca = boia redonda.
- NPCs humanos: calça/short esticando até a mão e camisa rasgando corrigidos (pesos do braço só onde a pele é do braço).
- Mapa 15 km: jogador, NPCs/robôs e ninhos usavam o limite antigo (±5050 m) — agora ±7420 m.
- XP de abate só quando o jogador causou a morte (morte por queda, fome, raio, gás, árvore, NPC ou robô não conta).
- Modo Deus com durabilidade infinita: tiro não estraga roupa (sem aviso repetido).

## 22/12 (4) — mãos e pernas sem buraco
- Mãos: o braço do corpo agora é achado pela malha (ligado ao braço de cima), então a mão inteira segue o braço (antes parte da palma ficava presa ao quadril e esticava/abria).
- Roupa do personagem desenhada dos dois lados, com o lado de dentro escuro: a perna da bermuda/calça não fica mais vazada mostrando o chão.
- Barra da perna da roupa: a pele fica visível 2,2 cm para dentro (cintura 4,5 cm).

## 22/12 (5) — volta o Tom
- Pedido: voltar o personagem Tom (TomHollow.glb = assets/models/personagem_masculino_tom.glb, já no projeto) como estava antes.
- Jogador e os outros jogadores (multiplayer) usam o Tom (`look.tom = true`, `buildChibiMesh` pula o homem modular). O personagem modular (hero.bin) fica no projeto, sem uso pelo jogador.
- Roupas novas (camisetas, camisas, jaqueta, blazer, calças, bermudas, sapatos, tênis) viram as cores do Tom; camiseta, bermuda e tênis iniciais seguem as cores escolhidas na criação.
- NPCs continuam com o homem modular (corrigido na rodada anterior).

## 22/12 (6) — braços normais e criação animada
- Tom com braços de pele (sem os braços robóticos); camiseta com manga curta, camisas/jaquetas com manga comprida.
- Criação: o personagem aparece sendo montado do chão para cima, com faíscas; cada escolha (cabelo, pele, roupa) atualiza na hora com um brilho.

## 22/12 (7) — primeira pessoa correndo
- Correndo (Shift) em primeira pessoa apareciam pedaços do próprio boneco (cabeça/cabelo) na frente da câmera: o olho agora acompanha o osso da cabeça (com o corpo inclinado) e fica 22 cm à frente dela.

## 22/12 (8) — primeira pessoa agachado/correndo
- Em primeira pessoa o boneco é desenhado sem cabeça, cabelo e chapéu (`_headless`), então agachado ou correndo não aparecem mais olhos/cabelo na tela; o olho fica na posição dos olhos.

## 22/12 (9) — parede de armários na Safe
- Dentro do galpão da Safe: parede inteira de armários (26 portas) no fundo. E em qualquer ponto da parede abre o seu armário.
- O armário é do jogador: fica salvo no aparelho dele (`localStorage ilha_armario`), é o mesmo em todas as Safes, em qualquer mundo e no multiplayer; nenhum outro jogador abre o seu. O armário antigo (salvo no mundo) é migrado uma vez.

## 23/12 — Safe: piso, armário, mercador/missões, sunga
- Piso do galpão da Safe colado no chão (galpão na altura do terreno nivelado + chão refeito quando o jogador chega perto).
- Armários da parede mais altos (3 m). Armário da Safe: 32 espaços abertos (8 por linha), o resto travado com X; o que passar de 32 volta para o jogador ao abrir. O inventário do personagem não mudou.
- Mercador num lado do galpão e o de missões do outro, um pouco longe; mercadores só nas 2 Safes (sem mercador andando pelo mapa).
- Roupa: pode tirar tudo (clicar ou arrastar o slot); sem calça/bermuda o personagem fica de sunga, nunca nu.

## 23/12 (2) — salinhas de troca e missões, roupa do personagem
- Galpão da Safe: tenda e carro (van do Arthur) removidos. Duas salinhas de tijolo iguais (como o print), uma em cada lado: mercador (troca, compra e venda) e missões (Arthur na Safe Sul, Helena na Norte), cada um atrás de uma bancada, com armários, caixote, botijão, lona e luminária.
- Mercador de colete tático; Arthur sem chapéu.
- Roupa do personagem limpa: camisa de uma cor no tronco e ombros, manga curta reta na camiseta e comprida nas camisas/jaquetas; bermuda com barra reta (sem os rasgos do modelo).
