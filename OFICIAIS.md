# Mundos oficiais da Ilha Perdida (Google Cloud)

Os 7 mundos oficiais ficam abertos 24 horas numa máquina da nuvem do Google (Google Cloud / Compute Engine). Quem abrir **MUNDOS ONLINE → OFICIAIS** vê os 7 mundos e entra direto: sem senha, até 40 jogadores por mundo, e ninguém tem ADM.

> **Por que não é só um "banco" do Google:** um banco de dados guarda informação, mas não roda o mundo (robôs, NPCs, loot, trens…). Quem roda os mundos é um computador ligado o tempo todo. Por isso usamos uma máquina virtual (VM) do Google Cloud, que fica ligada e roda o servidor e os 7 mundos.

## Como funciona

- `tools/oficial.mjs` liga o `server.mjs` com as salas `oficial1` … `oficial7` e abre cada mundo num navegador invisível (Chromium sem janela). Esse navegador simula o mundo e guarda o salvamento sozinho a cada minuto.
- Os jogadores entram pelo IP da máquina (porta 80). Pela página do GitHub, o botão **Entrar** leva para `http://IP-DO-SERVIDOR`, onde a lista dos oficiais mostra quantos jogadores tem em cada mundo (ex.: 12/40).

## Passo a passo (uma vez só)

1. **Conta:** entre em https://cloud.google.com com sua conta Google e ative o Google Cloud. Contas novas costumam ganhar créditos grátis para testar; confira os valores e o preço da máquina na própria página do Google Cloud (calculadora de preços).
2. **Criar a máquina:** no menu, abra **Compute Engine → Instâncias de VM → Criar instância** e preencha assim:
   - Nome: `ilha-oficial`
   - Região: `southamerica-east1` (São Paulo), para os brasileiros terem menos atraso
   - Tipo de máquina: `e2-standard-2` (2 vCPU, 8 GB). Para os 7 mundos com até 40 jogadores cada, use `e2-standard-8` (8 vCPU, 32 GB).
   - Disco de inicialização: **Ubuntu 22.04 LTS**, 20 GB
   - Firewall: marque **Permitir tráfego HTTP**
   - Clique em **Criar**.
3. **IP fixo:** abra **Rede VPC → Endereços IP** e clique em **Reservar endereço estático externo**. Escolha a mesma região e associe-o à `ilha-oficial`. Anote o IP, por exemplo `34.95.10.20`.
4. **Instalar o jogo:** na lista de VMs, clique em **SSH**. Uma janela preta abre; cole os comandos abaixo, um bloco de cada vez:
   ```bash
   sudo apt update && sudo apt install -y git curl
   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt install -y nodejs
   git clone https://github.com/weslleyjonas3785/ilha_perdida.git && cd ilha_perdida
   npm i playwright && sudo npx playwright install --with-deps chromium
   ```
5. **Testar:** rode `sudo node tools/oficial.mjs` e espere aparecer `[oficial1] Mundo "Oficial #1" aberto.` (e assim até o 7). No seu PC, abra `http://SEU-IP` no navegador → **MUNDOS ONLINE → OFICIAIS**: os 7 mundos devem aparecer como **Online**. Aperte `Ctrl+C` para parar o teste.
6. **Deixar ligado sempre (reinicia sozinho):**
   ```bash
   sudo tee /etc/systemd/system/ilha.service >/dev/null <<'EOF'
   [Unit]
   Description=Ilha Perdida - mundos oficiais
   After=network-online.target
   [Service]
   WorkingDirectory=/home/$USER/ilha_perdida
   ExecStart=/usr/bin/node tools/oficial.mjs
   Restart=always
   Environment=MUNDOS=7 PORT=80
   [Install]
   WantedBy=multi-user.target
   EOF
   sudo sed -i "s#\$USER#$USER#" /etc/systemd/system/ilha.service
   sudo systemctl daemon-reload && sudo systemctl enable --now ilha
   ```
   Ver o que está acontecendo: `sudo journalctl -u ilha -f`
7. **Ligar o jogo ao servidor:** coloque o IP em `assets/oficiais.json` (`"servidor": "34.95.10.20"`) e envie para o GitHub. Se você me mandar o IP, eu faço isso. A partir daí, a aba **OFICIAL** de qualquer jogador mostra os seus 7 mundos.

## Atualizar os mundos quando o jogo mudar

```bash
cd ~/ilha_perdida && git pull && sudo systemctl restart ilha
```
Os salvamentos dos mundos ficam em `~/ilha_oficial/oficial1` … `oficial5` (não se perdem ao atualizar).

## Regras dos oficiais

- Sem senha; qualquer um entra (até **40/40** por mundo). Cheio, aparece **Cheio** e o botão fica desligado.
- O painel de **ADM fica desligado** para todo mundo, inclusive para quem é dono da máquina.
- O mundo continua rodando mesmo sem ninguém dentro. Robôs e NPCs nascem perto de quem está jogando.
