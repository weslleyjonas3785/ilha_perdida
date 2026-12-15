# Sistemas de jogo

## Sobrevivência
- Radiação: itens têm `rad` (0–100); zona tóxica contamina; contaminação passa entre itens do inventário (`radwash.js`). Lavar: item no chão + sabonete na mão → segurar E → rolar → Lavar.
- **Sangue e dor**: ferimento (golpe, tiro, explosão, queda) → `bleed` (proporcional ao dano) + `pain`. Sangramento não para sozinho (só arranhão < 5); bandagem/kit médico estancam e curam a vida do item. Com dor, geme a cada 3,5–9,5 s (`game._moan`, ouvido pelos outros) até tomar **analgésico** (`painkiller`, único que cura `pain`). HUD: 🩸 Sangrando, 😣 Com dor.
- Gripe → pneumonia conta só tempo jogado (`_personalClock`).
- Morte: `playerDie` ignora morte fora de `playing/paused/dead`; morto com jogo em `playing` por 2,5 s abre "Escolha onde renascer".

## Combate
- Inimigos acertam 60% (desvio em `spawnProjectile`).
- Sentinela (`mecha`): vê o jogador (em pé ou agachado) só se o holofote pegar 80% do corpo; atrás de obstáculo não vê (`_lampSees`).
- Fuzis de assalto (`model: 'rifle'`, `auto`): **B** com o fuzil na mão alterna Rajada ↔ Disparo Único (`guns.toggleMode`, salvo em `fireModes`); HUD de munição mostra `RAJADA`/`ÚNICO` (`#ammoMode`). Sem fuzil na mão, B continua abrindo a construção.
- Granada de luz: tela branca por `grenades.flashT`; zumbido em laço (`_ring`) que some 2 s depois de voltar a ver.

## Ferramentas
- Gancho: sendo puxado, **Espaço** solta e lança com o embalo (`player._grappleStep`; `_flingT` reduz o controle no ar para o embalo durar; não passa pelo freio do `endGrapple`).
- Maçarico (`torch.js`): gás por cilindro; cortes externos via `extJob`.
- Motosserra e broca (`powertools.js`): combustível, R reabastece do galão; som ouvido pelos outros.

## Veículos (`vehicles.js`, `g.vehicles`)
- **Capô**: mirar na frente do carro + E → abre (`v.hoodOpen`, anima e mostra o motor) e abre o painel; com capô aberto dá para mexer em motor, câmbio e bateria (`ui._vCan`). Fecha sozinho quando quem abriu se afasta 7 m.
- **Macaco** obrigatório para pneus (`v.jack`) e para **desvirar** carro capotado (`g._startUnflip`: 4 s com o macaco na mão, ele continua na mão).
- **Capotar** (`flip`): barranco lateral > ~41° ou curva fechada acima de 17 m/s; motorista sai machucado; não dirige até desvirar.
- **Água funda** (`startSink`): sai do carro, afunda devagar com bolhas e fumaça e explode em 9 s; fica `sunk` (some, não recupera, salvo assim).
- **Empurrar** (tecla **P**, `g._pushStart/_pushTick/_pushEnd` + `VS.pushContact/_pushMove`): encosta, põe as duas mãos (anim `pushWalk/pushIdle`) e W empurra para longe de si (frente → trás, trás → frente, lado → de lado, mais pesado). Física: força × atrito (pneu faltando/furado, de lado, SUV/picape) × inclinação; solto, ainda rola e para; trava em obstáculo; gasta energia; água funda → afunda. Sem pneus suficientes, no macaco, capotado ou usado por outro jogador: não empurra. **P não pausa mais** (só Esc).
- Registro único por veículo `rec(v)`/`applyRec(v,r)` (salvar e multiplayer); campos novos vão no **fim** do array.

## Baús (`CHESTS`: chest, chest_wi, chest_iron)
- Colocar: em qualquer lugar, **menos no território de outro jogador** (`building.js`; outros armazenamentos continuam só no próprio território).
- Segurar E no baú → **Pegar e carregar**: peso = vazio (`CHEST_KG` 10/22/38) + itens (`itemKg`); até `CHEST_LIFT_KG` 40 kg levanta (anim `boxLift`, depois `boxIdle/boxWalk`, joelhos dobrados, mãos embaixo; só anda, sem correr/pular). Mais pesado: anim `boxLiftFail` + “este baú está muito pesado, impossivel carregar!”.
- Carregando (`g.carryBox` = tipo, itens, dados; vai no save): E põe no chão na frente (não em território alheio, água ou em cima de algo); perto do carro, E guarda no porta-malas. Morreu: o baú cai ali.
- Com carro a até 9 m, o menu tem **Arrastar para o porta-malas** (3 s, vale mesmo cheio/pesado). No carro fica em `v.bags` com `chest: 1` (até 2 por carro, moto não); no porta-malas: “Pegar na mão” (checa peso) ou “Tirar e pôr no chão” (sem limite).

## Criaturas
- Escorpião-serra (`sawscorpion.js`): só na floresta; liga a motosserra perto da árvore (`serra_liga` → `serra_lenta` → `serra_acelera` → `serra_corte`), corta ~8 s, derruba (`_fellTree`), `serra_solta`.
- Helicóptero (`heli.js`, `g.helis`): persegue, tripulação atira, cai com destroços.

## Eventos (`events.js`, `g.events`)
- Drop: avião → container de paraquedas → trava cortada com maçarico → loot; autodestruição.
- Satélite: cai, 26 peças **com física** (voam, quicam, ficam sólidas; explosão joga longe: `blastSat`), caminhão com robôs; desmontar peças com maçarico.

## Usina nuclear (`plant.js`, `g.plant`)
Porta (30% de gás), armário (20%), baú (50% → maçarico cheio = 2 baús). Baú: 1–5 discos. Armário: maleta (70%) e extras. Tudo volta trancado/cheio após 3 dias com o jogador longe. Venda de maletas hoje é com o Arthur (pedido pendente muda para mercadores).

## Mercadores (`merchants.js`, `g.merchants`)
Troca em 3 colunas (seu inventário · troca · dele); barra vermelha/verde; o que você vende vale 40% do preço dele (contaminado: metade). Área segura de 22 m em volta (inimigos empurrados). Maleta/urânio fora da troca.

## Arthur (`missions.js`)
Missões; hoje também compra maletas seladas e lavadas.
