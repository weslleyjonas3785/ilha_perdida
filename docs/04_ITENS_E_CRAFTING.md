# Itens e fabricação

## Onde ficam
- `benches.js` → `NEW_ITEMS` (`[nome, ícone, tipo, opts, descrição]`), `BENCHES`, `BENCH_COST`, `BENCH_RECIPES` (`[saída, qtd, 'a:1 b:2', tier, skill]`).
- `items.js` → `ITEMS`, `HAND_RECIPES`, `SIZE_BY_ID`, `CARRY_KG = 45`, `MAX_KG = 95` (lento só acima de 45 kg).
- Estações montáveis na mão: `HAND_PIECES` (`game.js`) e `HAND_PIECES_UI` (`ui.js`).
- Malha de bancada: `benchMesh(kind)` em `decomesh.js` + lista em `building.js`.

## Materiais e cadeias
- **Titânio**: sucata de titânio → fornalha (2 → 1 lingote). Machado, picareta, armadura, cofre (`d_tsafe`), construção nível titânio, **munição `*_ti`** (30 munições + 1 lingote; dano ×1,4; segurar R escolhe a munição; fura robôs com buraco visível).
- **Pólvora** (só no **pilão** `bench_pilao`): minério de enxofre → enxofre em pó; carvão → carvão em pó; osso → potássio; os 3 → 3 pólvoras. Carvão sai da lenha queimada na fogueira/fornalha.
- **Mina terrestre** (`mine`/`d_mine`): `sheet_iron:2 gunpowder:4 spring:1`; explode com qualquer coisa passando por cima (`game._mineTick`).
- **Urânio**: `uranio` (disco) só nos baús da usina.
- **Maleta de contenção**: ids `maleta_u0…15` (aberta, n discos) e `maleta_s1…15` (selada). Botão direito → abrir: colocar/tirar discos, TRAVAR (sela). Selada só lava **dentro da água**; lavada não recontamina. Vale `50000 × n/15` (cheia = 🪙 50.000).

- **Choque** (bancada de armas, Engenharia): `arrow_shock` ×4 (`arrow:4 core:1 copperwire:1`), `hg_shock` (`sheet_iron:1 core:1 copperwire:2`), `mine_shock` (`sheet_iron:2 core:1 spring:1 copperwire:2`). **Flecha explosiva** `arrow_exp` ×4 (`arrow:4 gunpowder:2 cloth:1`).
- **Titânio só em bancada**: munição `*_ti` na de armas, armadura na têxtil, machado/picareta/cofre na do ferreiro. Nada de titânio na mão.
- **Garrafa** (`bottle`): loot de casas ou forno (3 areias → 1). Na mão: água na beira (segurar E), combustível na bomba de posto (E) ou do galão (clique) → `bottle_fuel`. **Molotov** (na mão): `bottle_fuel:1 cloth:1`.
- **Sucata**: não sai mais de caixas/móveis nem de revistar robô. Só desmontando carro (2–4), estruturas de metal e cortando carcaça de robô com maçarico (sucata + circuitos).
- **Armário de território** (`cabinetkit`): bancada comum nível 1. Painel mostra o tempo que a base aguenta (d/h) e a % (100% = 7 dias). Barraca improvisada (`bedrollkit`) não é mais fabricada.

## Moeda
`g.plant.saldo` (🪙), mostrado embaixo do nome. Entra pela venda de maletas, sai nos mercadores. (Pedido pendente: dinheiro físico, caixa eletrônico e conta — ver sprint.)
