# Mundo

Ilha procedural de 10.368 m (`SIZE`, centro em 0, `HALF` = 5184), semente por mundo. Mudar a ordem dos sorteios (`r()`) muda o mundo de quem já joga: **coisa nova usa um gerador próprio** (`rng(seed + N)`).

## Lugares (`w.sites`)
- Tipos: `city`, `village`, `industry`, `military`, `port`, `lab`, `nuclear`. Índice espacial: `w._idx('sites', …)`; consulta `w.siteAt(x,z,pad)`.
- Terreno plano: `w.pads.push({x,z,y,R})` antes de gerar os blocos.

## Zona tóxica (Cidade Morta)
- `TOXIC = {x,z,r:640}` (export em `world.js`); `w.toxicAt(x,z)` 0–1. Tem cidade tóxica e base militar tóxica (torres/cerca com símbolo de radiação).

## Usina nuclear (`nuclear.js` → `genNuclear`)
- Dentro da névoa, a 400–540 m do centro tóxico, raio 124, pad plano, marcada no mapa ☢️. `w.nuclear` (fogo/vapor) e `w.nukePlant` (porta, armários, baús).
- Muro externo (raio 118) **fechado**, com um trecho arrebentado. Grade interna de 7 m (raio 98).
- Entrada: brecha → rampa de ferro retorcido → passarela presa na grade → porta de aço (maçarico) no prédio de entrada → escada → pátio.
- Dentro: 2 torres de resfriamento (vapor), reator em chamas, salão de turbinas, chaminé, 3 galpões, 9 armários, 12 baús.
- Ao escolher o lugar do vulcão/tempestade, ignorar `kind === 'nuclear'` (senão o vulcão muda de lugar).

## Bunkers (`bunkers.js` → `genBunker`, chamado em `world._genBunkers`)
- Sempre em **chão plano** (variação ≤ 1,6 m num quadrado de 36 m em volta da entrada) e com altura ≥ 13 m (o piso fica 10 m abaixo, acima do mar). Saída também em chão plano.
- **Sem labirinto**: 6 salas grandes (Laboratório, Alojamento, Sala militar, Arsenal, Enfermaria, Saída) + entrada, ligadas por corredores retos em L (`mazeCells` ficou sem uso). Até 4 bunkers.

## Galpões (`galpao`)
30×22×10 m, entra pela porta grande, escada até o mezanino (4,8 m) e até o telhado. Em várias cidades (1–2 no lugar de uma quadra de casas) e 3 dentro da usina.

## Minérios e recursos
- Rochas com `rk.ore`: ferro, cobre, prata, ouro, **enxofre** (mais no vulcão: 45% das rochas de minério de lá; 4% no resto). Pedido pendente de sucata mais rara: ver sprint.
- Recursos soltos: 240 extras por bloco (galho/pedra/fibra; deserto mais pedra; neve sem fibra) num gerador próprio.

## Mercadores
3 no mapa, em qualquer lugar da ilha, sempre ≥ 220 m fora da névoa e longe de lugares tóxicos, ≥ 1500 m um do outro. Mudam a cada 30–50 min reais. (Pedido pendente: mover para áreas safe — ver sprint.)
