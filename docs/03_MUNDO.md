# Mundo

Ilha procedural de 10.368 m (`SIZE`, centro em 0, `HALF` = 5184), semente por mundo. Mudar a ordem dos sorteios (`r()`) muda o mundo de quem já joga: **coisa nova usa um gerador próprio** (`rng(seed + N)`).

## Lugares (`w.sites`)
- Tipos: `city`, `village`, `industry`, `military`, `port`, `lab`, `nuclear`. Índice espacial: `w._idx('sites', …)`; consulta `w.siteAt(x,z,pad)`.
- Terreno plano: `w.pads.push({x,z,y,R})` antes de gerar os blocos.

## Zona tóxica (Cidade Morta)
- No mapa: círculo verde-claro do tamanho de `TOXIC.r` (toda a área onde o gás pega). Cidade tóxica com prédios, casas, praças (`spec` tóxico em `world.js`), pouco entulho. A usina fica do lado **oposto** da base militar tóxica (`genNuclear`, `milA`).
- `TOXIC = {x,z,r:640}` (export em `world.js`); `w.toxicAt(x,z)` 0–1. Tem cidade tóxica e base militar tóxica (torres/cerca com símbolo de radiação).

## Usina nuclear (`nuclear.js` → `genNuclear`)
- Dentro da névoa, a 400–540 m do centro tóxico, raio 124, pad plano, marcada no mapa ☢️. `w.nuclear` (fogo/vapor) e `w.nukePlant` (porta, armários, baús).
- Muro externo de concreto (raio 118) **fechado**, pedaços tangentes ao círculo (giro `am`) e enterrados 1,5 m (rente ao chão), com um trecho arrebentado. Grade interna de 7 m (raio 98), também tangente.
- Entrada: brecha → rampa de ferro retorcido → passarela presa na grade → porta de aço (maçarico) no prédio de entrada → escada → pátio.
- Dentro: 2 torres de resfriamento (vapor), reator em chamas, salão de turbinas, chaminé, 3 galpões, 9 armários, 12 baús.
- Ao escolher o lugar do vulcão/tempestade, ignorar `kind === 'nuclear'` (senão o vulcão muda de lugar).

## Bunkers (`bunkers.js` → `genBunker`, chamado em `world._genBunkers`)
- Sempre em **chão plano** (variação ≤ 1,6 m num quadrado de 36 m em volta da entrada) e com altura ≥ 13 m (o piso fica 10 m abaixo, acima do mar). Saída também em chão plano.
- **Sem labirinto**: 6 salas grandes (Laboratório, Alojamento, Sala militar, Arsenal, Enfermaria, Saída) + entrada, ligadas por corredores retos em L (`mazeCells` ficou sem uso). Até 4 bunkers.

## Usina nuclear = Fábrica Radioativa (acessível)
- Salão das turbinas (`turbMesh`/`TURB`), prédio auxiliar e reator (contenção feita de 40 segmentos, porta do lado do auxiliar) são **ocos**: portas, estantes e turbinas por dentro. Caixas nas estantes (salão, auxiliar e as prateleiras dos 3 galpões da usina) = `w.nukeLoot` (somadas no **fim** de `crateSpots` para não mudar o número das caixas antigas). +6 baús de urânio (`nukePlant.chests`). No mapa: círculo verde-claro.

## Áreas Safe (`safezones.js`, `g.safes`)
- 2 Safes (semente do mundo, mata fechada, ≥ 2600 m uma da outra), raio 100 m; nomes **Safe Norte** (z menor) e **Safe Sul**. Muro de toras de 5,5 m, cada tora no próprio chão (segue o relevo, sem frestas; malha em 16 pedaços `_wallMesh`), travessas por dentro; 4 portões enormes abertos (vão de 24 m, folhas de 11,6 m viradas para fora); 14 carros destruídos em volta, círculo amarelo no mapa. Árvores da praça, da paliçada e das saídas são derrubadas (`_clearTrees`); o resto da mata fica e é protegido.
- Dentro: arma guardada ao entrar e não saca (`isWeapon`, ícone `#safeIcon`), sem dano (`game.damage`), sem construir (`building`/`struct`), nenhuma criatura nasce (`spawnNear`) ou fica lá dentro (removida a cada 0,5 s; colmeias de dentro não soltam abelhas). Fogueira de pedra eterna (só assa carne), barril de água potável infinito, cabana do mercador com balcão + barreira invisível (`S.merchant`, NPC `merchant`), armários (`locker`, 50 espaços + 30 travados, os mesmos nas duas, salvos no jogador), caixa eletrônico (sacar/depositar/transferir por código → `bankTx`), **Arthur** fixo no motorhome da Safe Sul (`safes.arthurSpot`) e **Helena** (NPC `helena`, mesmo livro de missões) na barraca da Safe Norte (`safes.questSpot2`, `missions.c2`). O mapa não tem mais a área do Arthur: o nome de quem dá missões aparece junto da Safe.

## Galpões (`galpao`)
30×22×10 m, entra pela porta grande, escada até o mezanino (4,8 m) e até o telhado. Em várias cidades (1–2 no lugar de uma quadra de casas) e 3 dentro da usina.

## Minérios e recursos
- Rochas com `rk.ore`: ferro, cobre, prata, ouro, **enxofre** (mais no vulcão: 45% das rochas de minério de lá; 4% no resto). Pedido pendente de sucata mais rara: ver sprint.
- Recursos soltos: 240 extras por bloco (galho/pedra/fibra; deserto mais pedra; neve sem fibra) num gerador próprio.

## Mercadores
3 no mapa, em qualquer lugar da ilha, sempre ≥ 220 m fora da névoa e longe de lugares tóxicos, ≥ 1500 m um do outro. Mudam a cada 30–50 min reais. (Pedido pendente: mover para áreas safe — ver sprint.)

- **Ninguém nasce na área tóxica**: `randomSpawn`, Andarilhos (`_okSpot`) e cama dentro dela (`game._inToxic`) ficam a pelo menos `TOXIC.r + 30` do centro.
