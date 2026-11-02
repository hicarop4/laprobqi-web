# Regras do Firestore a publicar em produção

O arquivo [`firestore.rules`](firestore.rules) é a versão que a web espera
encontrar no banco. Esta lista registra **tudo o que mudou desde as regras de
produção** e precisa ser publicado no console do Firebase (*Firestore Database
→ Regras*) por quem administra o projeto. A referência de produção é a primeira
versão do arquivo, copiada do app Android (commit `b836aba`).

Para publicar, basta colar o conteúdo inteiro de `firestore.rules` no console.
Os itens abaixo explicam cada diferença, para a decisão ser consciente.

**Projeto de teste (`laprobqi-web`).** Publique lá antes, para testar a web
com as regras que ela espera. Pelo terminal, entre uma vez com a conta Google
dona do projeto (abre o navegador):

```bash
npm run firebase:login
```

Depois, sempre que as regras mudarem:

```bash
npm run regras:publicar-teste
```

O script fixa `--project laprobqi-web`, e o `.firebaserc` aponta o projeto
padrão para o de teste — publicar na produção exige trocar o projeto de
propósito.

| # | Coleção | Mudança | Fase | Sem ela, na web… |
| - | ------- | ------- | ---- | ---------------- |
| 1 | `usuarios` | Coordenador lê todos os perfis | 1 | a tela Membros dá "sem permissão" |
| 2 | `usuarios` | `create` só para Coordenador | 1 | o cadastro pela web dá "sem permissão", e o autocadastro pelo Android continua aberto |
| 3 | `usuarios` | Coordenador altera perfis; ninguém altera o próprio `status` | 1 / 7 | não dá para suspender ou reativar acesso |
| 4 | `configuracoes/checklist` | documento novo: todos leem, Coordenador escreve | 2 | o checklist não carrega e o Coordenador não consegue editá-lo |
| 5 | `checklists_limpeza` | coleção nova: membro cria e lê os próprios, Coordenador lê todos | 2 | o envio do checklist dá "sem permissão" |
| 6 | `equipamentos` | o dono de um uso muda só `status`/`usoAtualId`, conferido pelo registro de uso | 3 | iniciar e finalizar uso pela web dá "sem permissão" |
| 7 | `reservas` | criação validada; dono altera/cancela só com 2 h de antecedência e finaliza depois do início | 3 | a regra de 2 h fica só na tela, e dá para burlá-la pelo SDK |
| 8 | `registros_uso` | criação exige reserva do próprio usuário | 3 | qualquer um poderia criar registro apontando para reserva alheia |
| 9 | `usuarios` e `convites_cancelados` | Coordenador apaga o perfil de quem ainda não entrou; coleção nova guarda a conta do convite cancelado | 1 | cancelar o cadastro na tela Membros dá "sem permissão" |
| 10 | `configuracoes/documentos` | só o Coordenador grava o link da pasta | 6 | qualquer membro troca o link da pasta pelo SDK ou pelo Android |

## 1. `usuarios` — o Coordenador lê todos os perfis

```diff
- allow read: if request.auth != null && request.auth.uid == userId;
+ allow read: if request.auth != null &&
+                (request.auth.uid == userId || isCoordinator());
```

A tela Membros lista quem tem acesso ao sistema. Em produção cada usuário só lê
o próprio documento. Alunos continuam sem ver os perfis dos outros.

## 2. `usuarios` — só o Coordenador cria perfis

```diff
- allow create: if request.auth != null && request.auth.uid == userId;
+ allow create: if isCoordinator();
```

**Por quê.** A coordenação decidiu que o Aluno é cadastrado pelo Coordenador,
sem autocadastro. A regra de produção deixa qualquer pessoa autenticada gravar o
próprio perfil — inclusive escolhendo `nivelAcesso: "COORDENADOR"` — e é isso
que a tela "Cadastrar" do app Android faz.

**Como a web cadastra.** O Coordenador cria a conta numa instância secundária do
Firebase Auth (sem derrubar a própria sessão) e grava `usuarios/{uid}` com a
sessão dele, o que esta regra permite. O membro recebe o e-mail padrão de
redefinição de senha do Firebase para definir a senha. Vale personalizar esse
modelo em *Authentication → Modelos → Redefinição de senha* com um texto de
boas-vindas.

**Efeito colateral no Android.** A tela "Cadastrar" do app deixa de funcionar:
a conta é criada no Firebase Auth, mas a gravação do perfil é recusada, e a
pessoa não consegue entrar. Sobra uma conta no Auth sem perfil, que precisa ser
apagada no console (*Authentication → Usuários*) antes de o Coordenador
cadastrar esse e-mail pela web — senão a web avisa "e-mail já cadastrado". O
ideal é esconder o botão "Cadastrar" numa próxima versão do app.

## 3. `usuarios` — o Coordenador altera perfis

```diff
- allow update: if request.auth != null &&
-                  request.auth.uid == userId &&
-                  request.resource.data.nivelAcesso == resource.data.nivelAcesso;
+ allow update: if request.auth != null && (
+                  isCoordinator() ||
+                  (request.auth.uid == userId &&
+                   request.resource.data.nivelAcesso == resource.data.nivelAcesso &&
+                   request.resource.data.get('status', 'APROVADO')
+                     == resource.data.get('status', 'APROVADO'))
+                );
```

O Coordenador passa a poder alterar o nível de acesso e o `status` de outros
membros (suspender, reativar). O próprio usuário continua podendo editar o
resto do perfil — como o campo `idioma` das Configurações —, mas não o nível de
acesso nem o `status`, para ninguém se autopromover ou se autoaprovar.

## 4. `configuracoes/checklist` — documento novo

```diff
+ match /configuracoes/checklist {
+   allow read: if request.auth != null;
+   allow write: if isCoordinator();
+ }
```

Guarda os itens do checklist de limpeza, definidos pelo Coordenador. Sem uma
regra própria, o documento cai na negação padrão do Firestore: ninguém lê nem
grava. Enquanto isso, a web mostra a lista provisória e a edição falha. O
Android não usa esse documento.

## 5. `checklists_limpeza` — coleção nova

```diff
+ match /checklists_limpeza/{envioId} {
+   allow read: if request.auth != null &&
+                  (resource.data.usuarioId == request.auth.uid || isCoordinator());
+   allow create: if request.auth != null &&
+                    request.resource.data.usuarioId == request.auth.uid &&
+                    request.resource.data.usuarioEmail == request.auth.token.email &&
+                    request.resource.data.usuarioNome ==
+                      get(/databases/$(database)/documents/usuarios/$(request.auth.uid)).data.nome &&
+                    request.resource.data.enviadoEm == request.time &&
+                    request.resource.data.itens is list &&
+                    request.resource.data.itens.size() > 0 &&
+                    request.resource.data.itens.size() <= 20;
+   allow update: if false;
+   allow delete: if isCoordinator();
+ }
```

Guarda cada checklist de limpeza enviado: quem preencheu, quando e quais itens
confirmou. Cada membro lê só os próprios envios; o Coordenador lê todos, para
acompanhar por período. O envio não pode ser alterado depois (é a declaração
do membro), e `enviadoEm == request.time` obriga a gravar o horário do
servidor — sem isso, alguém poderia registrar um checklist com data passada.
Nome e e-mail precisam ser os do perfil e do token de quem envia, para ninguém
assinar um checklist com o nome de outra pessoa; a tela do Coordenador, por
garantia, ainda busca o nome pelo `usuarioId`. O limite de 20 itens acompanha o
máximo do editor.

Esta coleção também precisa de um **índice composto** (`usuarioId` ASC +
`enviadoEm` DESC) para a lista "Seus envios", declarado em
[`firestore.indexes.json`](firestore.indexes.json). No projeto de teste:
`npm run indices:publicar-teste`. Na produção, crie o índice pelo link da
mensagem de erro ou pelo console: publicar o arquivo de índices pela CLI
oferece apagar os índices que não estão nele, inclusive os do app Android.

## 6. `equipamentos` — o dono de um uso muda o status

```diff
- allow create, update, delete: if isCoordinator();
+ allow create, delete: if isCoordinator();
+ allow update: if isCoordinator() || iniciaUsoProprio() || encerraUsoProprio();
```

As duas funções estão em [`firestore.rules`](firestore.rules). Ao começar o
horário de uma reserva, a web cria o registro de uso e marca o equipamento como
`EM_USO` com `usoAtualId` apontando para ele, numa escrita única (batch). A
regra deixa um aluno mudar **só** `status` e `usoAtualId`, e só quando:

- para iniciar: o registro apontado (lido com `getAfter`, já com o batch
  aplicado) é dele, deste equipamento e está `EM_ANDAMENTO`;
- para encerrar: o equipamento volta a `DISPONIVEL` sem `usoAtualId`, e o
  registro que estava gravado era dele.

Assim ninguém libera ou ocupa um equipamento em nome de outra pessoa.

**Android.** Os botões "Iniciar uso" e "Finalizar uso" do app só alternam o
status, e já falham para alunos com as regras de produção (só o Coordenador
altera equipamentos). Nada muda para eles.

## 7. `reservas` — criação validada e prazo de 2 h no servidor

A regra de produção deixa o dono editar a própria reserva sem restrição. A
nova:

- na criação, exige status `ATIVA` e fim depois do início;
- deixa o dono **alterar horário ou cancelar só até 2 h antes do início**
  (RF-08), sem trocar dono nem equipamento;
- deixa o dono **finalizar** a reserva (status `FINALIZADA`) depois que ela
  começou — é o encerramento do uso (RF-09);
- o Coordenador continua alterando qualquer reserva.

Não se exige início no futuro: o Android permite reservar horários de hoje que
já passaram, e recusar quebraria o app.

**Efeitos no Android.** Cancelar uma reserva com menos de 2 h para o início
passa a falhar no app (é exatamente o que o RF-08 pede). O método
`atualizarReserva` do app regrava o documento inteiro e seria recusado, mas
nenhuma tela o usa hoje.

**Índices.** As listas de reservas da web precisam de dois índices compostos
(`status` + `horaFim` e `usuarioId` + `horaFim`), declarados em
[`firestore.indexes.json`](firestore.indexes.json). No projeto de teste,
`npm run indices:publicar-teste`; na produção, crie pelo link da mensagem de
erro (ver o item 5).

## 8. `registros_uso` — registro ligado a uma reserva própria

```diff
  allow create: if request.auth != null &&
-                  request.resource.data.usuarioId == request.auth.uid;
+                  request.resource.data.usuarioId == request.auth.uid &&
+                  get(/databases/$(database)/documents/reservas/$(request.resource.data.reservaId)).data.usuarioId == request.auth.uid;
```

O registro de uso precisa apontar para uma reserva do próprio usuário. O
Android não cria registros de uso, então não é afetado.

## 9. `usuarios` e `convites_cancelados` — cancelar um cadastro não aceito

```diff
- allow delete: if false;
+ allow delete: if isCoordinator() &&
+                  request.auth.uid != userId &&
+                  resource.data.get('criadoPorId', null) != null &&
+                  resource.data.get('primeiroAcessoEm', null) == null;
```

Na tela Membros, o Coordenador cancela o cadastro de quem foi convidado pela web
e ainda não entrou. O perfil é apagado; quem já entrou (tem
`primeiroAcessoEm`, gravado pelo próprio membro na primeira sessão web) ou veio
do Android (não tem `criadoPorId`) continua protegido.

A conta do Firebase Auth não pode ser apagada pelo cliente, e sem tratamento o
e-mail ficaria preso. Por isso a coleção nova `convites_cancelados/{e-mail}`
guarda o UID da conta, gravada no mesmo lote da remoção do perfil. Ao cadastrar
o mesmo e-mail de novo, a web recria o perfil sobre essa conta e apaga o
registro. Só o Coordenador lê e escreve a coleção.

**Efeitos no Android.** Sem perfil, o login do app falha com "Dados do usuário
não encontrados", então o cancelamento vale nas duas plataformas. A limitação:
o primeiro acesso só é registrado pela web, e quem foi convidado mas entrou só
pelo app continua com o botão de cancelar disponível.

## 10. `configuracoes/documentos` — só o Coordenador configura a pasta

```diff
  match /configuracoes/documentos {
    allow read: if request.auth != null;
-   allow write: if request.auth != null;
+   allow write: if isCoordinator();
  }
```

RF-16 diz que o Coordenador configura o link da pasta de documentos. Na
produção, qualquer membro autenticado grava esse documento, e o link vira
`href` para todos — um Aluno poderia apontá-lo para qualquer site.

**Efeitos no Android.** A tela `ConfigurarDocumentosActivity` aparece para
qualquer membro logado. Com a regra nova, o Coordenador segue salvando
normalmente, e o Aluno recebe "Erro ao salvar". Esconder o botão para o Aluno
exige mudar o app.
