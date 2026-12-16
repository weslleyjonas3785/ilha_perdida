# Multiplayer

## Modelo
- **Dono (host)** roda o mundo; **amigos (clients)** espelham. Host tem id `1`. `g.net` (`net.js`), `g.netClient` true no amigo.
- Conexões: WebSocket na LAN (`server.mjs`, porta 8790) ou WebRTC por **código** (Firebase em `rtc.js`/`cloud.js`). Depois de conectado, a lógica é a mesma.
- Mesmo código = mesmo mundo: a lista de mundos remove duplicados; código do próprio mundo abre o seu. Se o mundo do amigo não baixar da nuvem, dá erro (nunca cria mundo novo).

## O que já é compartilhado
| Coisa | Como |
|---|---|
| Jogadores (posição, anim, mão `st.h`, costas `st.bk`, aparência) | `ps` a cada quadro; aparência = `g.fullLook()` (corpo + roupa + traje + mochila — a mesma do próprio boneco) vai quando muda e a cada 5 s; mão e armas nas costas desenhadas por `net.renderHands` |
| Baú carregado / modo de disparo / lançamento do gancho | Baú: peça some pelo diff `pc`, `ps.cb` mostra o baú nas mãos (`renderHands`) e anim `box*` pelo clipe; no carro vai no `rec` (`v.bags`). Tiro e movimento já vão por `shot`/`ps` |
| Conteúdo de baús/armários/caixas do mundo (`world.crates`) | Só o dono sorteia (`_crateItems`); amigo pede `crq` e recebe `crs`; toda mudança (`_crateBox` setter) manda `crs` para todos e atualiza painel aberto |
| Criaturas/robôs/NPCs | host simula, manda `cs` |
| Construções, drops, árvores, rochas, caixas saqueadas, portas, carros | diffs `dr`/`wm` (loot único) |
| Explosões, tiros, sons pontuais | `boom`, `shot`, `sfx/sfxAt`, `wsfx/wloop` (sons do mundo do dono perto do amigo) |
| Helicóptero | `mh` (0,2 s) → helis espelho (`h.mirror`); persegue o jogador mais perto (dono ou amigo); tiro do amigo vira ação `heliHit` |
| Drop e satélite | `me` (0,25–1 s); amigo corta trava/desmonta peça → ações `dropOpen`/`satPart` |
| Usina, mercadores, destroços | `mw`; ações `plant`, `mdeal`; dentro da área do mercador ninguém toma dano de inimigo |
| Granadas de luz/fumaça/barulhenta | `gren` |
| Veículos (dirigir, empurrar, peças, capô, capotar, afundar) | `veh` a cada 0,1–0,3 s: quem mexe manda os `rec` que mudaram; `d` = carro que ele dirige/empurra → os outros marcam `_netDrv` (não empurram nem dirigem); ao soltar manda `d` nulo. Pose de empurrar vai no clipe do `ps` |
| Transferência bancária (caixa eletrônico) | `bankTx` direto para o jogador do código |
| Cercas quebradas | `fence` (chave + buracos) e `fh` no snapshot |
| Amizade (lista P) | `friendReq` → `friendOk`/`friendNo` direto para o jogador (`players.onNet`) |
| Arma nas mãos / mirando | `ps.am` (mirando) e `ps.ap` (inclinação) → IK no avatar (`_avatarRig`) |
| Satélite: peças desmontadas | `S.gone` vai no estado dos eventos; amigo manda `satPart` com o índice |
| Gemidos de dor e sangue pingando | `pain` (som no lugar do jogador, alcance 40 m); `ps.bl` faz o avatar pingar sangue |
| Choque, fogo e maçarico | `zap` (arcos + cada um paralisa o próprio), `fz` (fogo do Molotov), `brn` (jogador pegando fogo), `tch` (luz e som do maçarico aceso) |

Ações de amigo: `g.net.mirror.act({a:'…', …})` → host aplica em `_hostAct` e manda para todos.

## Contagem e painel do dono
- `_peer` atualiza o selo "N jogadores" para todos na hora em que alguém aparece. O painel do dono (Jogadores) se atualiza sozinho a cada 1 s enquanto aberto (`admin._plIv`), com Ir até / Trazer.

## Nomes dos outros jogadores
- O nome de outro jogador só aparece se ele for **amigo** (lista P) ou da **mesma equipe/clã** (bandeira Teamtek): `players.known(pid)` / `players.nameOf(p)`.
- Estranho: sem etiqueta em cima da cabeça, "Um sobrevivente entrou/saiu da partida", "Desconhecido" na lista P e no chat, pedido de amizade e transferência bancária mostram só o código.

## Checklist obrigatório para toda função nova
1. Estado no mundo (aberto/fechado, posição, estoque)? → o host é a verdade; mandar para os amigos (`mw`/`me` ou mensagem nova em `netmirror.js`).
2. O amigo pode mudar esse estado? → ação `mirror.act` + `_hostAct`; marcar local como pendente para não piscar.
3. Tem som/efeito? → usar `audio.play(..., {at})` no host (vai por `wsfx`) ou mandar evento.
4. Loot gerado? → sempre como `g.drops` (sincroniza sozinho) e marcar a origem como usada no host.
5. Testar com `tests/play103.py` (dono + amigo).

## Limites atuais
Saldo é de cada jogador. Mercador espelhado não tem física de criatura no amigo (vem por `cs`).
