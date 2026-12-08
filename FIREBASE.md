# Mundo na nuvem com o Firebase (passo a passo)

Com o Firebase configurado, o seu mundo fica salvo também na nuvem. Seus amigos entram nele pelo **mesmo IP de sempre**
(em **ENTRAR COM IP**) **mesmo com você offline**. Quando você voltar, o jogo carrega a versão mais nova.

O jogo usa o **Realtime Database** do Firebase, porque aceita mundos grandes (o Firestore limita cada documento a 1 MB).
É grátis no plano Spark.

## 1. Criar o projeto
1. Entre em https://console.firebase.google.com com a sua conta Google.
2. Clique em **Adicionar projeto** (ou **Criar projeto**).
3. Dê um nome, por exemplo `ilha-perdida`. Pode desligar o Google Analytics. Clique em **Criar projeto**.

## 2. Criar o banco de dados
1. No menu da esquerda, abra **Criação → Realtime Database** (em inglês: *Build → Realtime Database*).
2. Clique em **Criar banco de dados**.
3. Escolha o local (por exemplo **Estados Unidos (us-central1)**) e clique em **Próxima**.
4. Escolha **Iniciar no modo de teste** e clique em **Ativar**.
5. No alto da página aparece o endereço do banco, parecido com:
   `https://ilha-perdida-1234-default-rtdb.firebaseio.com/`
   Copie esse endereço.

## 3. Regras de acesso
Na aba **Regras** do Realtime Database, cole o texto abaixo e clique em **Publicar**:

```json
{
  "rules": {
    "worlds": { "$id": { ".read": true, ".write": true } },
    "ips":    { "$ip": { ".read": true, ".write": true } }
  }
}
```

Essas regras liberam só as duas pastas que o jogo usa:
- `worlds`: os mundos salvos.
- `ips`: liga cada IP ao mundo correspondente.

O "modo de teste" expira em 30 dias; com essas regras publicadas, o jogo continua funcionando depois disso.

## 4. Colocar o endereço no jogo
Abra o arquivo **`assets/firebase.json`** (na pasta do jogo) e troque o endereço pelo seu:

```json
{
  "databaseURL": "https://ilha-perdida-1234-default-rtdb.firebaseio.com"
}
```

Salve o arquivo. Se você joga pelo GitHub, envie esse arquivo para o repositório (`assets/firebase.json`).

## 5. Ligar a nuvem no mundo
- Ao criar um mundo novo, marque **☁️ Mundo na nuvem** na tela **Criar mundo**.
- Para um mundo que já existe: em **CONTINUAR**, clique em **☁️ Nuvem: desligada** e ela passa para **ligada**.

Enquanto você joga, o mundo sobe para a nuvem a cada 1 min e meio, e na hora quando você usa **Salvar jogo**. Junto
sobem os IPs do seu PC:
- os IPs da rede, quando você abre pelo **Hospedar mundo.bat**;
- o IP público, quando o jogo consegue descobrir.

## 6. Como o amigo entra
1. Abre o jogo e clica em **ENTRAR COM IP**.
2. Digita o seu IP (o mesmo de sempre, por exemplo o da Radmin VPN) e clica em **Buscar**.
   - **Você online** (com o *Hospedar mundo.bat* aberto): ele entra direto no seu PC, jogando junto com você.
   - **Você offline**: aparece **Entrar no mundo (nuvem)**. Ele joga no seu mundo com o personagem dele; o seu personagem
     fica guardado do jeito que você deixou.
3. Se o mundo tem senha, o jogo pede a senha antes.

## 7. O tempo passa mesmo com o jogo fechado
Quando você (ou um amigo) volta a um mundo, o jogo avança o tempo que passou:
- os dias passam;
- o **Armário de território** gasta o material de manutenção;
- **comida** de carne, peixe e frutas guardada nos baús, no chão e na mochila **estraga** (vira *Comida estragada*);
- **canteiros** com fruta madura mais de 2 dias sem colher **apodrecem**.

## Hospedar para os amigos entrarem pelo IP (online)
Abra o **Hospedar mundo.bat** (precisa do Node.js: https://nodejs.org). Na primeira vez:
- clique em **Sim** no aviso do administrador (ele libera as portas 8790 e 80 no Firewall);
- clique em **Permitir** se o Windows perguntar.

Depois disso, qualquer amigo entra pelo seu IP sem você precisar aprovar nada (a não ser que você coloque senha no mundo).
