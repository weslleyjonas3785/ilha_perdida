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

## Moeda
`g.plant.saldo` (🪙), mostrado embaixo do nome. Entra pela venda de maletas, sai nos mercadores. (Pedido pendente: dinheiro físico, caixa eletrônico e conta — ver sprint.)
