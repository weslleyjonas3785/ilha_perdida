# Sistemas de jogo

## Sobrevivência
- Radiação: itens têm `rad` (0–100); zona tóxica contamina; contaminação passa entre itens do inventário (`radwash.js`). Lavar: item no chão + sabonete na mão → segurar E → rolar → Lavar.
- **Sangue e dor**: ferimento (golpe, tiro, explosão, queda) → `bleed` (proporcional ao dano) + `pain`. Sangramento não para sozinho (só arranhão < 5); bandagem/kit médico estancam e curam a vida do item. Com dor, geme a cada 3,5–9,5 s (`game._moan`, ouvido pelos outros) até tomar **analgésico** (`painkiller`, único que cura `pain`). HUD: 🩸 Sangrando, 😣 Com dor.
- Gripe → pneumonia conta só tempo jogado (`_personalClock`).
- **Sujeira** (`stats.dirt`, 0→100 em ~1,5 dia; mais rápido com sangue, correndo, deitado): ≥ 85% pode dar febre/intoxicação. **Banho** (`health.startBath`): na água, sabonete na mão, sem roupa (só a de baixo), 6 s → zera sujeira, sangue e radiação do corpo. Na água com sabonete, segurar E: Beber / Coletar água suja / Tomar banho.
- **Radiação**: remédio baixa até 15% (o resto só no banho); tomado sem radiação → fica doente (rad 30). Itens no chão não mostram % (só o Geiger); lavados voltam a contaminar em 1–3 min perto de fonte (zona tóxica, item ≥ 40%, urânio, maleta aberta). Roupa no chão dentro da água pode ser lavada (sabonete). Maleta destravada com discos emite radiação em quem está perto.
- **Dinheiro**: banco = `plant.saldo`; mercador só aceita 💵 `dinheiro` no inventário (vender dá dinheiro). Mercador compra maleta só **travada e lavada** (preço cheio); o Arthur só faz missões. Admin: botões de dropar dinheiro.
- **HUD**: gota (sede), estômago (fome), lua (sono) e sujeira com % e o ícone secando/enchendo (`#needs`); vida no centro acima da barra (`#vitals`); estamina aparece segurando Shift e enquanto recarrega (só quando está subindo; um limite de máximo, como gás ou cansaço, não deixa a barra presa na tela) (gasta correndo, enche ao soltar; no modo Vitalidade infinita também gasta, só não zera). Avisos (sangrando, molhado…) ficam sempre logo acima dos ícones (`#status` posicionado pelo topo de `#bars`); o chat (Enter) fica no alto, à esquerda (`#chatBox` top 96 px).
- **Desmaio**: cai **de costas** (anim `faint`/`supine`); ao acordar rola de bruços (`player._roll`, o modelo gira no eixo do corpo), fica deitado (`prone`) e a câmera gira junto.
- **Deitar (Z)**: `player.prone` (altura 0,55, rasteja a 0,8 m/s, anims `proneIdle/crawl`; Z/Espaço levanta, C agacha). Mira: balanço ×0,28 deitado / ×0,55 agachado; dispersão e coice menores (`firearms.js`).
- Morte: poça de sangue em volta do corpo (também para os outros jogadores). Anim `die` cai de costas com os braços ao lado do corpo (nunca levantados).
- Morte: `playerDie` ignora morte fora de `playing/paused/dead`; morto com jogo em `playing` por 2,5 s abre "Escolha onde renascer".

## Combate
- Inimigos acertam 60% (desvio em `spawnProjectile`).
- Sentinela (`mecha`): vê o jogador (em pé ou agachado) só se o holofote pegar 80% do corpo; atrás de obstáculo não vê (`_lampSees`).
- Fuzis de assalto (`model: 'rifle'`, `auto`): **B** com o fuzil na mão alterna Rajada ↔ Disparo Único (`guns.toggleMode`, salvo em `fireModes`); HUD de munição mostra `RAJADA`/`ÚNICO` (`#ammoMode`). Sem fuzil na mão, B continua abrindo a construção.
- **C4** (`placeC4` guarda `b.piece`; `bigExplosion(p, target)`): a peça onde grudou leva o golpe inteiro; as vizinhas ×0,22 (até 4 m) caindo para ×0,04 — 3 paredes, C4 na do meio: só ela cai. Sem alvo (no chão): perto ×1, até 6 m ×0,35. Bancadas/baús só somem se estiverem a até 4 m.
- **Territoritek** destrutível: `TC_HP` 10.000 (`territory.js`), C4 grudado tira 1/5 (5 C4), perto bem menos; foguete/granada arranham. Destruído (`destroyTC`): peças da área ficam `data.orphan` → perdem vida sozinhas (~4× a falta de manutenção), levam ×1,6 de dano, trancas travam para todos (só arrombando). Um Territoritek novo cobrindo a área tira o `orphan`.
- **Trem** derruba qualquer construção nos trilhos (`trains._smash`, só o dono/sozinho): peças caem, baús soltam o loot, Territoritek é destruído.
- Armas nas mãos dos outros jogadores e NPCs: IK de duas mãos (`GunRig`) — fuzil/escopeta com a esquerda no guarda-mão (`net._avatarRig`, `npcs.rigStep`).
- **Cercas das casas** (`wfence`) quebram no ponto atingido (`g.breakFence`): tiro ±0,22 m, explosão até ±3 m, carro na largura dele. Buracos em `g.fenceHoles` (chave pela posição, `fenceKey`), salvos, no snapshot e na mensagem `fence`; o `stream` monta só os pedaços inteiros.
- Granada de luz: tela branca por `grenades.flashT`; zumbido em laço (`_ring`) que some 2 s depois de voltar a ver.
- **Choque** (`shock.js`, `g.shock.zap(p)`): flecha `arrow_shock`, granada `hg_shock`, mina `d_mine_shock`. Arcos azuis para alvos até 7,5 m com visão livre (não passa parede); robôs levam ~320 de dano, bichos 28 e ficam em `stun`; jogador até 5 m fica paralisado (`P.stunT` ~3,5 s: velocidade 0, sem pulo, sem tiro) com faíscas no corpo. Rede: `zap` (cada um paralisa o próprio).
- **Flecha explosiva** (`arrow_exp`): `_boom` → explosão r 4,5 / dano 210 (menor que a granada). Arco/besta: `ammoTypes` = comum, choque, explosiva (segurar R).
- **Explosões e paredes**: bichos/robôs atrás de parede não levam dano (vale também para a C4); jogador atrás de parede só desmaia com a C4 (onda de choque, `bigExplosion` → `behind`). C4 de outro jogador também derruba quem está perto (`explode` com `fxOnly`).
- **Fogo** (`flames.js`, `g.flames`): Molotov (`molotov`, granada com `impact`: quebra ao bater; F acende com `molotov_acende`, que fica em laço a partir de 2,2 s enquanto está na mão — `voice` com `loopStart`). `zone(p)`: até ~4 m por 7 s (som `fogo_no_chao` em laço até apagar), cada ponto testado com raio a partir do centro (não passa parede); na água apaga. Fogo no corpo `P.burnT` 4 s, 5 de dano a cada 0,5 s, apaga entrando na água. Tiro com Molotov na mão: 30% de estourar (`handBreak`). Rede: `fz` (área) e `brn` (jogador pegando fogo).

## Controles e interface
- **TAB**: toque = inventário (com mochila nas costas, tira, põe no chão e mexe nela; ao fechar, põe de volta); **segurar** = roda (`bodycare.js`): 🚽 Vaso e 🧍 Corpo.
  - **Vaso**: passar no vaso abre 💧 Xixi e 💩 Cocô (apagados sem vontade; vontade `s.pee`/`s.poo` sobe com o tempo, beber e comer; ≥30 libera). Solta o TAB em cima → faz: mulher agacha nos dois, homem faz xixi em pé de costas para a câmera e agacha no cocô; região embaçada (`#wcBlur`), partículas (jato / cocô), som feito na hora (água caindo, pum). Rede: `wc` (os outros veem embaçado, partículas e ouvem).
  - **Corpo**: boneco com cabeça, tronco, braços e pernas; vermelho = sangramento, roxo = hematoma. Sangramento **só** para arrastando bandagem/curativo até a parte cortada.
- **Rodinha**: passa por todos os espaços da barra, um por vez (acumula o giro, 70 ms entre passos).
- **Arrastar do chão** (Próximo): para a grade, barra rápida, Mão ou roupa/ombro.
- **Higiene**: sujeira sobe mais devagar (100% em ~3,5 dias); acima de 85% pode dar **Infecção por sujeira** (`dirtinf`, banho + antibiótico curam).
- **Inventário (Tab)**: fundo transparente (sem desfoque) para ver o mundo em volta; abas Inventário · Criar (fabricação na mão) · Habilidades (livros lidos e os que faltam) · Skills. Inventário: à esquerda **Equipar** em 2 colunas (Cabeça, Colete, Blusa, Mochila, Calças, Roupa RAT, Sapato, Luva — vazio = desenho transparente com o nome no meio), **Mão** (arrastar item até ela = segurar) e **Ombro Direito/Esquerdo** (`backA`/`backB`, armas longas); à direita barra rápida, grade e peso `kg / capacidade`.
- **Skills** (`progress.js`, `g.prog`): pontuação por coletar (1), fabricar (5), construir (3), abater (6–22), andar 150 m (2), novo dia (30), missão (60). Nível `need = 120·lv^1,35`; cada nível = 1 ponto (máx. 10 por skill): Peso +5 kg (`carryCap`), Sede/Fome/Sono −6% de gasto, Vitalidade (sangra menos, regenera mais), Estamina (gasta menos, enche mais).
- **Sono**: energia em 0 fora da cama → desmaia e dorme no chão (`_sleepCollapse`): acorda com −15 vida, −15 fome, −18 sede, energia 30 e 2 h depois. Cama: de dia só **Descansar** (`rest.restOn`, `P.resting`: energia +0,5/s, Espaço/E levanta); depois das 20:00 escolhe **Dormir** (pula a noite) ou Descansar.
- **Vestir roupa**: `applyLook` vê a troca de roupa e toca `dress` (bate nos braços); a peça aparece no evento `wear` no meio da animação.
- **Defesa** (botão direito com arma branca): mãos na frente do rosto e a arma deitada atravessada (`BLOCK_ROT` em `player.updateTool`), não entra mais na cabeça.
- **Itens do chão** (Próximo): clique → inventário; sem espaço → fica na mão (`equip.handX`, fora do inventário, conta em `countAll`); guarda sozinho quando abrir espaço; se trocar de mão sem espaço, vai para o chão (`_dropHandX`). Botão direito: Pegar/Equipar ou Segurar. Arrastar item do inventário só descarta se soltar em cima do mundo (canvas), nunca em cima de menu/painel.
- **Esc → Suicídio** (confirmação) mata e abre a escolha de renascer. **Inventário**: sem o painel do lado; clicar no item abre o menu ali mesmo (nome, descrição, ações). Segurar e arrastar costas/roupa/mochila do boneco: para a grade guarda, para fora (ou “Próximo”) larga no chão, costas↔costas troca, para a Mão segura.
- **Criação**: sem roupa; tom de pele (`SKIN_TONES`, 6), 10 cabelos (`HAIR_STYLES`, +raspado/careca/black power/coque/tranças), 22 cores de cabelo. `look.skin` pinta o corpo (também a modelo feminina).
- **Homem = Tom Hollow** (`tom_glb.js`, gerado de `assets/models/personagem_masculino_tom.glb`): malha já posada (braços e pernas retos) com pesos nos ossos do jogo; `tomBody()` em `chibi.js` pinta por região — pele (`look.skin`), cabelo do modelo (`look.hair`; careca/moicano viram pele, raspado mistura; rabo/longo/moicano/black power/coque/tranças somam peças por cima), jaqueta/camiseta/calça/cinto/tênis nas cores da criação, short, descalço, braço robótico com luzes (sem `humanArms`). Capacete esconde o topo do cabelo. Vale para jogador, outros jogadores e NPCs homens.
- **Mulher = modelo modular** (`fem2_glb.js`, de `assets/models/personagem_feminina_modular.glb`): corpo, cabelo, blusa, short e sapato já posados nos ossos do jogo (mesmos movimentos); `fem2Body()` em `chibi.js` tinge cada parte mantendo o sombreado do original — pele, cabelo (espetado/rabo = cabelo do modelo com rabo de cavalo; curto/longo/coque/black power/tranças sem o rabo + peças; careca/moicano/raspado tiram o cabelo), blusa = top quando sem camisa (`shirt`) e jaqueta quando vestida (pinta a barriga), short/calça (`pants` pinta as pernas), sapato (some descalça). Pele coberta pela roupa foi removida na conversão. `femBody2` só fica de reserva.
- **Rodinha do mouse**: troca a ferramenta/arma da barra (`_wheelSlot`, pula comida/remédio, passa pela mão vazia). Câmera fixa em terceira pessoa (sem zoom; o save não muda a distância).
- **P**: lista de jogadores online (`players.js`, `g.players`): nome, código, amizade (pedido → o outro aceita/recusa), amigos com distância/direção e **📍 no mapa**; amizades salvas no navegador (`ilha_friends`). Encostado num veículo, P empurra.

## Ferramentas
- **Projeto** (botão direito): 1º nível = categorias (`BP_CATS` em `struct.js`): Fundações (quadrada, triangular, com alçapão `s_fhatch`), Paredes (parede, meia, com porta, com janela, grade, portão, porta/janela/tranca de madeira), Telhados (reto, inclinado `s_ramp`, triangular, com alçapão), Muros (muro de madeira, portão do muro), Escadas. Solta na categoria → 2º nível fica aberto (`sticky`): mexe o mouse e clica na peça.
- **Água**: toque no E perto/dentro da água só mostra a dica; **segurar E** abre o menu (beber / coletar / se lavar ou banho). Água do mar também só com segurar (antes um toque bebia sem querer e intoxicava).
- **Lanterna**: bateria pequena arrastada em cima dela (inventário ou espaço da mão) ou clique nela/na bateria → `attachCell(i,'flashlight')`. Na mão, **L** liga/desliga (`equip.lampSw`; o HUD da mão mostra `[L]` e a %). Acesa: braço esticado apontando (`torchPose`/`torchAim`, `P._lampPose`), feixe = luzes ao longo da direção até bater em algo (`_lampBeam`, máx. 28 m; inclinação pela câmera `_lampPitch`) + brilho na ponta e poeira iluminada. Rede: `ps.lp` (inclinação) → os outros veem a luz do feixe.
- Gancho: sendo puxado, **Espaço** solta e lança com o embalo (`player._grappleStep`; `_flingT` reduz o controle no ar para o embalo durar; não passa pelo freio do `endGrapple`).
- Maçarico (`torch.js`): gás por cilindro; cortes externos via `extJob`. Chama acesa (`burning()`): luz azul forte (`lights`, alcance 26 m), som de metal retorcendo; em rede manda `tch` a cada 0,4 s e os outros veem a luz e ouvem (`remoteTip`). **Carcaça de robô + maçarico** (E): `_startSalvage`/`_updateSalvage` → sucata e circuitos (a única forma de tirar isso de robô).
- Pá (`trench.js`): segurar E + scroll alterna `mode` **valeta**/**areia**; areia: clique no chão (praia/deserto 3, resto 1).
- Motosserra e broca (`powertools.js`): combustível, R reabastece do galão; som ouvido pelos outros.

## Veículos (`vehicles.js`, `g.vehicles`)
- **Modelos dos carros**: `cars_glb.js` (gerado do pacote *Low Poly Cars*, Sketchfab CC-BY) guarda por tipo a geometria (Int16 em mm; +Z frente, +Y cima), as cores de cada variante, a máscara do capô e a roda. `glbCarMesh(tipo, cor, 'body'|'hood')`/`glbWheelMesh(tipo)`; `T.glb` marca o tipo e sobrescreve `wr/wf/wb/W/roof/hood/hoodY/seatDy` com as medidas do modelo. Sem porta/vidro/porta-malas separados nesses carros. `VCOLORS[i]` → variante mais parecida (`cmap`). Fiorino e furgão do pacote não foram usados.
- Passageiro/piloto (avatar com `st.dr`/`st.rd`) não é atropelado pelo próprio carro. Som do motor: laço só no trecho constante da gravação (`ENG_LOOP`), sem a acelerada.
- **Capô**: E na frente do carro abre um menu — Abrir o capô / Mexer no motor / **Fechar o capô** / Entrar no veículo (se já dá para dirigir). Depois de tirar o macaco dá para entrar direto pela frente.
- **Moto com garupa**: com alguém pilotando, E na moto = "Subir na garupa" (`seatPosKey 'garupa'`, clip `rideBack`, mãos na cintura de quem pilota). Quem pilota é conhecido pelo `veh.d` mesmo parado (`_netDrv`).
- Veículo criado no jogo (painel do dono, `spawned`) vai no `rec` (`[tipo, cor]` no fim) e os outros jogadores criam igual.
- **Capô**: mirar na frente do carro + E → abre (`v.hoodOpen`, anima e mostra o motor) e abre o painel; com capô aberto dá para mexer em motor, câmbio e bateria (`ui._vCan`). Fecha sozinho quando quem abriu se afasta 7 m.
- **Macaco** obrigatório para pneus (`v.jack`) e para **desvirar** carro capotado (`g._startUnflip`: 4 s com o macaco na mão, ele continua na mão).
- **Capotar** (`flip`): barranco lateral > ~41° ou curva fechada acima de 17 m/s; motorista sai machucado; não dirige até desvirar.
- **Água funda** (`startSink`): sai do carro, afunda devagar com bolhas e fumaça e explode em 9 s; fica `sunk` (some, não recupera, salvo assim).
- **Empurrar** (tecla **P**, `g._pushStart/_pushTick/_pushEnd` + `VS.pushContact/_pushMove`): encosta, põe as duas mãos (anim `pushWalk/pushIdle`) e W empurra para longe de si (frente → trás, trás → frente, lado → de lado, mais pesado). Física: força × atrito (pneu faltando/furado, de lado, SUV/picape) × inclinação; solto, ainda rola e para; trava em obstáculo; gasta energia; água funda → afunda. Sem pneus suficientes, no macaco, capotado ou usado por outro jogador: não empurra. **P não pausa mais** (só Esc).
- **Atropelar**: gente e bicho pequeno ficam sem colisão para o carro (passa por cima) e levam `v²·2,2` de dano (~30 km/h mata); bicho grande segura o carro. **Batida** acima de 9 m/s desmaia `(v−9)·1,4` s (2–20 s, `faintPlayer(t, msg, exact)`). O carro arrebenta a cerca no ponto da frente.
- Registro único por veículo `rec(v)`/`applyRec(v,r)` (salvar e multiplayer); campos novos vão no **fim** do array.

## Baús (`CHESTS`: chest, chest_wi, chest_iron)
- Colocar: em qualquer lugar, **menos no território de outro jogador** (`building.js`; outros armazenamentos continuam só no próprio território).
- Segurar E no baú → **Pegar e carregar**: peso = vazio (`CHEST_KG` 10/22/38) + itens (`itemKg`); até `CHEST_LIFT_KG` 40 kg levanta (anim `boxLift`, depois `boxIdle/boxWalk`, joelhos dobrados, mãos embaixo; só anda, sem correr/pular). Mais pesado: anim `boxLiftFail` + “este baú está muito pesado, impossivel carregar!”.
- Carregando (`g.carryBox` = tipo, itens, dados; vai no save): E põe no chão na frente (não em território alheio, água ou em cima de algo); perto do carro, E guarda no porta-malas. Morreu: o baú cai ali.
- Com carro a até 9 m, o menu tem **Arrastar para o porta-malas** (3 s, vale mesmo cheio/pesado). No carro fica em `v.bags` com `chest: 1` (até 2 por carro, moto não); no porta-malas: “Pegar na mão” (checa peso) ou “Tirar e pôr no chão” (sem limite).

## Criaturas
- Inimigo nunca surge a menos de 45 m de nenhum jogador (`_nearAnyPlayer`). Helicóptero: o primeiro em 20–30 min de jogo real e depois a cada 20–30 min.
- Rinoceronte mais fraco (vida 190, dano 18, visão 18 m, míssil a cada 18–22 s). Tigre-canhão: não dá mais ré, fica parado de frente atirando quando perto; levou tiro → salto lateral (`dodgeT`, `hopY`).
- **Levou dano do jogador** (`creatures.damage`): até 30 m vem direto (`chase` / NPC `target='player'`); mais longe fica em `search` em volta de um ponto perto de onde veio o tiro (erro até 18 m) por 14–20 s.
- Abelha (`wasp`) e libélula (`fly`): `hostile: false, retaliate: true`. Abelha da colmeia ataca se chegar a 5,5 m da colmeia, correr perto dela, pegar o mel ou ferir uma abelha (`hive.angry`). Libélula só revida.
- Escorpião-serra (`sawscorpion.js`): só na floresta; liga a motosserra perto da árvore (`serra_liga` → `serra_lenta` → `serra_acelera` → `serra_corte`), corta ~8 s, derruba (`_fellTree`), `serra_solta`.
- Helicóptero (`heli.js`, `g.helis`): persegue, tripulação atira, cai com destroços. Piloto com capacete + fone e microfone (`hatKind: 'pilot'` em `chibi.js`, malha `milsoldierPilot`), visível pelas janelas da cabine e atingível; no multiplayer vai como `variant 99`.

## Eventos (`events.js`, `g.events`)
- Drop: avião → container de paraquedas → trava cortada com maçarico → loot; autodestruição.
- Satélite: cai, 26 peças **com física** (voam, quicam, ficam sólidas; explosão joga longe: `blastSat`). Cada pedaço é uma peça (`PARTS` = `SAT_LAYOUT.length`): desmontada (jogador 5 s de maçarico mirando a peça, ou robô sucateiro) **some** (`_pieceGone`, `S.gone`) e vira material reciclado (titânio, circuito…) para quem desmontou. Caminhão traz 4 robôs armados + 2 **sucateiros** (`scrapAI`, `events.scrapStep`): só maçarico, não atacam, vão de peça em peça (20 s cada) e no fim voltam ao caminhão, que só sai depois deles. Robôs armados vivos impedem o jogador de desmontar.

## Usina nuclear (`plant.js`, `g.plant`)
Porta (30% de gás), armário (20%), baú (50% → maçarico cheio = 2 baús). Baú: 1–5 discos. Armário: maleta (70%) e extras. Tudo volta trancado/cheio após 3 dias com o jogador longe. Venda de maletas hoje é com o Arthur (pedido pendente muda para mercadores).

## Mercadores (`merchants.js`, `g.merchants`)
Troca em 3 colunas (seu inventário · troca · dele); barra vermelha/verde; o que você vende vale 40% do preço dele (contaminado: metade). Área segura de 22 m em volta (inimigos empurrados). Maleta/urânio fora da troca.

## Arthur (`missions.js`)
Missões; hoje também compra maletas seladas e lavadas.
