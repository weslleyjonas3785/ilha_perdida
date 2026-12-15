# Sistemas de jogo

## Sobrevivência
- Radiação: itens têm `rad` (0–100); zona tóxica contamina; contaminação passa entre itens do inventário (`radwash.js`). Lavar: item no chão + sabonete na mão → segurar E → rolar → Lavar.
- **Sangue e dor**: ferimento (golpe, tiro, explosão, queda) → `bleed` (proporcional ao dano) + `pain`. Sangramento não para sozinho (só arranhão < 5); bandagem/kit médico estancam e curam a vida do item. Com dor, geme a cada 3,5–9,5 s (`game._moan`, ouvido pelos outros) até tomar **analgésico** (`painkiller`, único que cura `pain`). HUD: 🩸 Sangrando, 😣 Com dor.
- Gripe → pneumonia conta só tempo jogado (`_personalClock`).
- Morte: `playerDie` ignora morte fora de `playing/paused/dead`; morto com jogo em `playing` por 2,5 s abre "Escolha onde renascer".

## Combate
- Inimigos acertam 60% (desvio em `spawnProjectile`).
- Sentinela (`mecha`): vê o jogador (em pé ou agachado) só se o holofote pegar 80% do corpo; atrás de obstáculo não vê (`_lampSees`).
- Granada de luz: tela branca por `grenades.flashT`; zumbido em laço (`_ring`) que some 2 s depois de voltar a ver.

## Ferramentas
- Maçarico (`torch.js`): gás por cilindro; cortes externos via `extJob`.
- Motosserra e broca (`powertools.js`): combustível, R reabastece do galão; som ouvido pelos outros.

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
