# Sprint atual

Atualizar este arquivo a cada pedido: mover para "Feito" o que foi entregue e manter o "A fazer" na ordem em que o dono pediu.

## Em andamento
- Nada em andamento.

## A fazer
- Nada pendente: o pedido grande de 10/12 foi todo entregue (último lote: itens 10–14 em 15/12). Aguardando os próximos itens numerados.

## Feito (últimas entregas)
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
