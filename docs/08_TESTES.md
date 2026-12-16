# Testes

- **Regressão geral**: `cd /home/claude/survival3d && timeout 550 python3 tests/play98.py` → deve dar `RESULTADO 18 / 18`.
- **Multiplayer (dono + amigo pela LAN)**: `pkill -f server.mjs; timeout 900 python3 tests/play26.py` (básico) e `tests/play103.py` (helicóptero, mão, drop, usina, mercadores, dor, veículos: capô/capotar/empurrar) `tests/play106.py` (choque paralisa o amigo, fogo do Molotov visto pelo dono, nome escondido para estranho e visível para amigo, contagem e painel do dono, moto com garupa) `tests/play104.py` (roupa/mochila/costas visíveis, baús com o mesmo loot, baú carregado e no carro) e `tests/play105.py` (lista P/amizade, fuzil nas duas mãos, peças do satélite). Usam a porta **8790** (o cliente procura nela).
- Testes rápidos ad hoc ficam em `/tmp/mt/` (base: `wash2.py`, que cria jogo novo e expõe `__game`).

## Como escrever um teste rápido
- Página em `http://localhost:8765`, `pg.evaluate("(()=>{const g=__game; … return {...}})()")`.
- Avançar o jogo: `g.debugStep(n, 1/30)`.
- Câmera: `g.cam.yaw = atan2(alvoX−x, alvoZ−z)` olha para o alvo; teleporte com `P.setPosition(x, w.height(x,z)+0.05, z)`.

## Armadilhas
- Coisas que dependem de tempo real (`performance.now`, ex.: maçarico aceso `T.lit()` precisa de 700 ms) não andam com `debugStep` rápido: esperar com `pg.wait_for_timeout` ou adiantar `g.torch._burn`.
- Testar visibilidade (sentinela, raios) em lugar aberto: o ponto inicial tem construções que bloqueiam raios.
- No multiplayer, o quadro do dono em headless é lento: esperar com `wait_for_function` em vez de `sleep` curto.
- O servidor http cai entre comandos às vezes: religar antes (ver [01_PROJETO.md](01_PROJETO.md)).
- `tests/play110.py` (MP): gore — braço arrancado pelo dono aparece no amigo; perna arrancada pelo amigo vale no dono.
