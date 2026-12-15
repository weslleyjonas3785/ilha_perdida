# Arquitetura e convenções

## Motor (`src/engine`)
- `mesh.js` — `MeshBuilder`: `box(m,sx,sy,sz,col)` (centrado), `cylinder(m,r0,r1,h,seg,col)` (base em m), `sphere`, `loft(rings,seg,col,capTop,capBot)`, `vert/tri`, `build()` → `{pos,…}`. Helpers `M(x,y,z,ry,s,rx,rz)`, `hex()`, `shade()`.
- `math.js` — `mat4.compose(pos, yaw, scale, pitch, roll)`, `mat4.mul/transformPoint/transformDir/fromTRS`, `quat`, `angleDiff`.
- `renderer.js` — itens de render `{mesh, model, tint, alpha, emissive, sphere, shadow}`.

## Convenções de coordenadas
- Y para cima. `yaw` olha para `(sin yaw, cos yaw)`; direita da câmera = `(-cos yaw, sin yaw)`.
- Objeto local → mundo (props/colisores): `x = px + lx·cos r + lz·sin r`, `z = pz − lx·sin r + lz·cos r`.

## Jogo (`src/game`) — peças centrais
| Módulo | Papel |
|---|---|
| `game.js` | Laço, estados (`menu/playing/paused/dead`), interação (`_targets`, `_interactPrompt`, `interact`), salvar, explosões, drops |
| `world.js` | Geração procedural (sítios, cidades, estradas, pads planos `w.pads`, índice espacial `_idx`) — ver [03_MUNDO.md](03_MUNDO.md) |
| `stream.js` | Carrega props/colisores por balde; props de kinds novos entram por `NK_KINDS` (`nuclear.js`) |
| `physics.js` | Colisores em grade: `add({type:'box'|'cyl', x,z,hx,hz,rot,y0,y1, platform, noClimb, ghost})`, `remove`, `rayFree`, `ground`, `pointBlocked` |
| `items.js` / `benches.js` | Itens, receitas, inventário em grade — ver [04_ITENS_E_CRAFTING.md](04_ITENS_E_CRAFTING.md) |
| `props.js` / `decomesh.js` / `basemeshes.js` | Malhas de sítios, bancadas/decoração, minérios |
| `creatures.js` / `npcs.js` | Bichos, robôs, NPCs (DEFS, `ai`, aparência em `npcs.js`) |
| `net.js` + `netmirror.js` | Multiplayer — ver [06_MULTIPLAYER.md](06_MULTIPLAYER.md) |
| `audio.js` | Sons — ver [07_AUDIO.md](07_AUDIO.md) |
| `ui.js` | HUD, inventário, menus, `ctxMenu`, `readProgress(p,label)` |

## Padrões para funções novas
- **Addon** (módulo independente): classe com `key`, `update(dt)`, `render(items, eye)`; registrar em `addons.js` (`ADDONS`). Fica acessível como `g[key]`.
- **Interação (E)**: `g.regInteract((p) => [{x,y,z,r,prio,label,use}])`.
- **Salvar**: `g.regSave('chave', { save: () => dados, load: (d) => {...} })` (load recebe `null` em mundo novo).
- **Progresso na tela**: `g.ui.readProgress(0..1, 'Cortando…')` e `readProgress(null)` para esconder. O ícone sai do rótulo (Cort→🔥, lava→🧼, Estrip→🔪, Desmont→🔧, sem rótulo→📖).
- **Trabalho com maçarico**: `g.torch.extJob = true`, `P.torchPose`, `P.torchAim`, `T._flame(dt, at, true)`, esperar `T.lit()`.
- **Escolha pela rodinha**: `g._choice` (ex.: Pegar/Lavar) — segurar E abre o menu, soltar executa.
- **Menu de item no chão**: `g.groundActions(e)` → Pegar/Equipar ou Segurar na mão.
- **Física de item no chão**: drop com `d.v=[vx,vy,vz]` cai/quica em `game._dropPhysics`.
- Ícone novo: png 256 px em `assets/icons/<id>.png` e `img:'<id>'` no item.
