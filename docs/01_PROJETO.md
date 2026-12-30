# Projeto

## Regras do dono (sempre)
- Responder **em português**.
- Toda mudança vai para o **GitHub** e a resposta lista os arquivos **adicionados / alterados / removidos**.
- No fim de toda entrega: mandar o jogo jogável (`ilha_perdida.html`) e publicar o artefato.
- **Tudo vale também no multiplayer** (ver [06_MULTIPLAYER.md](06_MULTIPLAYER.md)): o que um vê/faz, o outro perto vê.
- Documentar cada pedido nesta pasta `docs/` (ver [INDICE.md](INDICE.md)).
- **Prints de teste:** no fim de todo trabalho, apagar as capturas de tela usadas nos testes (`/tmp/mt/*.png|jpg` e prévias de trabalho). Nunca guardar prints na pasta do jogo. Texturas e ícones de origem (`/tmp/hero/tex`, `/tmp/galp/img*`, `/tmp/fr/ic_*`) não são prints: ficam.

## Pastas
| Caminho | O que é |
|---|---|
| `/home/claude/survival3d` | Fonte de trabalho (editar aqui) |
| `/home/claude/ilha_perdida` | Clone do GitHub `weslleyjonas3785/ilha_perdida` (só recebe cópia via script) |
| `src/engine/` | Motor WebGL2 próprio (render, shaders, malhas, esqueleto, glTF, matemática) |
| `src/game/` | Jogo (~100 módulos) |
| `assets/audio` `assets/icons` `assets/models` | Sons mp3, ícones png 256 px, modelos glb |
| `tools/build_single.mjs` | Gera `dist/ilha_perdida.html` (tudo embutido num arquivo) |
| `tests/` | Testes Playwright (ver [08_TESTES.md](08_TESTES.md)) |
| `docs/` | Esta documentação |

## Publicar (ordem fixa)
1. `sh /home/claude/sync_github.sh "mensagem"` — gera o html único, copia `src/ assets/ docs/ tools/` e raiz, faz commit (com o trailer de autoria) e push. Imprime adicionados/alterados/removidos.
2. `mcp__claude-artifacts__publish_files` — slug `6de3d31f-431f-4c10-a5fd-5f74e8abf731`, `mode: patch`, `base_version` = versão publicada atual (abaixo), arquivos `{as, path:/home/claude/ilha_perdida/<caminho>}`: `version.json` + cada `src/...` e `assets/...` mudado. Erro 409 → usar a versão `live` informada.
3. Atualizar a linha "Versão publicada" abaixo com o `version` devolvido.
4. `SendUserFile /home/claude/ilha_perdida/ilha_perdida.html` e mensagem em português.

**Versão publicada (base_version):** `1797997759-c6ce`

## Servidor local
`(curl -s -o /dev/null localhost:8765 || (cd /home/claude/survival3d && setsid nohup python3 -m http.server 8765 >/dev/null 2>&1 < /dev/null &))`

## Sessões paralelas
Outra sessão às vezes edita `/home/claude/survival3d`. Antes de começar: `diff -rq survival3d/src ilha_perdida/src` e `find src assets -newer /home/claude/ilha_perdida/version.json`. Mudanças que não são suas: revisar, testar e publicar junto (nunca apagar).
