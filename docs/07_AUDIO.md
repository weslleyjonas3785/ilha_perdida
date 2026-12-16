# Áudio (`audio.js`)

## Uso
- `g.audio.play(nome, {at:[x,y,z], vol, max, ref, rate})` — som pontual; sem `at` = som do próprio personagem.
- `loopAt(chave, nome, at, {max, vol})` — laço que precisa ser renovado a cada quadro (para sozinho ~0,35 s depois).
- `voice(nome, {at, loop, max, vol})` — fonte que se move (`v.at = …; v.update()`).
- Amostras: `assets/audio/<nome>.mp3`, listadas no array de carregamento em `audio.js` (linha ~20) e com ganho em `sampleGain`.

## Posicional
- O ouvinte fica na câmera e gira com ela todo quadro (`_listenerTick`); cada som fica preso na posição do mundo.
- HRTF dá a direção; `StereoPanner` reforça esquerda/direita; filtro abafa o que vem de trás e tira agudos com a distância.
- Atenuação: `_fall(d, max, ref)` = inverso do quadrado a partir de `ref` (padrão `max/4`) × fade até 0 em `max`. Passos dos outros: `max 38, ref 3`.

## Amostras novas ainda sem uso
`molotov_acende.mp3`, `garrafa_quebrando.mp3`, `fogo_no_chao.mp3` (para o molotov — ver sprint).
- Motosserra (jogador, amigos e escorpião): ouvida até 100 m (`max: 100, ref: 14`). Passos metálicos só nos robôs de duas pernas (`def.rig === 'human'`). Motor do carro: parado = marcha lenta; sobe só quando a velocidade sobe de verdade (`v._ld`). Câmera do passageiro a 8,5 m e não bate no próprio carro (`cam.skipVeh`).

- Molotov: `molotov_acende` (acende e crepita na mão, laço depois de 2,2 s), `garrafa_quebrando` (impacto), `fogo_no_chao` (44 s, tocado em laço só enquanto o fogo dura). Precisam estar na lista de amostras de `audio.js` (linha do `for (const k of [...])`) — senão não tocam.
- Necessidades: `xixi` (11,8 s) e `coco` (10,3 s), tocados no lugar durante a ação (xixi 7 s, cocô 9 s) e cortados com fade no fim; os outros jogadores também ouvem. Sem o arquivo, cai no som sintetizado.
