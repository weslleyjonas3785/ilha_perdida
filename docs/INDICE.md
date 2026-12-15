# Ilha Perdida — Índice da documentação

Comece por aqui numa conversa nova. Cada assunto fica em **um** arquivo só, sem repetir informação entre eles.

| Arquivo | Quando abrir |
|---|---|
| [SPRINT_ATUAL.md](SPRINT_ATUAL.md) | **Primeiro sempre**: o que está sendo feito agora, o que falta e o que está pendente |
| [ERROS_E_CORRECOES.md](ERROS_E_CORRECOES.md) | Antes de mexer no código: erros já cometidos e como evitar |
| [01_PROJETO.md](01_PROJETO.md) | Regras do dono, pastas, como publicar (GitHub + artefato), versão publicada |
| [02_ARQUITETURA.md](02_ARQUITETURA.md) | Motor, módulos, convenções de código (itens, bancadas, props, colisores, addons, interação) |
| [03_MUNDO.md](03_MUNDO.md) | Geração do mapa: lugares, zona tóxica, vulcão, usina nuclear, galpões, minérios, recursos soltos |
| [04_ITENS_E_CRAFTING.md](04_ITENS_E_CRAFTING.md) | Itens, bancadas, receitas, titânio, pólvora, urânio e maleta |
| [05_SISTEMAS.md](05_SISTEMAS.md) | Sobrevivência, combate, ferramentas, criaturas, eventos, usina, mercadores, saldo |
| [06_MULTIPLAYER.md](06_MULTIPLAYER.md) | Rede, o que é sincronizado e o checklist obrigatório para toda função nova |
| [07_AUDIO.md](07_AUDIO.md) | Sons, áudio posicional e atenuação |
| [08_TESTES.md](08_TESTES.md) | Como testar (Playwright), testes existentes e armadilhas |

Fora desta pasta:
- `README.md` (raiz) — manual do jogador e histórico de recursos, por tema. Não é documentação técnica.
- `FIREBASE.md` (raiz do repositório) — passo a passo da nuvem para o dono do mundo.

## Como manter
- Depois de **todo** pedido concluído: atualizar `SPRINT_ATUAL.md` e o arquivo do assunto que mudou (só o fato novo, sem repetir).
- Erro novo encontrado e corrigido → uma linha em `ERROS_E_CORRECOES.md`.
- Nunca copiar o mesmo texto para dois arquivos: aponte com link.
