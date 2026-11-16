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
| 7 | `reservas` | criação validada (o Coordenador cria em nome de um membro); dono altera/cancela só com 2 h de antecedência e finaliza depois do início | 3 / 8 | a regra de 2 h fica só na tela, e dá para burlá-la pelo SDK; reservar em nome de um membro na Gestão dá "sem permissão" |
| 8 | `registros_uso` | criação exige reserva do próprio usuário | 3 | qualquer um poderia criar registro apontando para reserva alheia |
| 9 | `usuarios` e `convites_cancelados` | Coordenador exclui qualquer membro, menos a si mesmo; coleção nova guarda a conta do membro excluído | 1 | excluir na tela Membros dá "sem permissão" |
| 10 | `configuracoes/documentos` | só o Coordenador grava o link da pasta | 6 | qualquer membro troca o link da pasta pelo SDK ou pelo Android |
| 11 | `configuracoes/modulos` | documento novo: todos leem, Coordenador escreve | 7 | ocultar módulos em Configurações dá erro ao salvar (o menu continua completo) |
| 12 | todas | "autenticado" passa a ser "membro": perfil existe e cadastro liberado | auditoria | qualquer conta criada pelo SDK, ou de membro excluído/suspenso, lê o laboratório e apaga o estoque |
| 13 | `usuarios` | o próprio usuário só altera `idioma` e `primeiroAcessoEm` | auditoria | um Aluno troca o próprio e-mail ou nome e pode ser promovido por engano ou assinar checklist como outra pessoa |
| 14 | `solicitacoes_coordenador` | pedido só para o e-mail da própria conta, nascendo pendente; só o Coordenador e o próprio solicitante leem | auditoria | qualquer conta pede o perfil para um e-mail de terceiros, e aprovar cria a conta dele como Coordenador |
| 15 | `reservas` | reservas de vários dias: campos do grupo conferidos na criação; dono encerra antes da hora cancelando os dias seguintes | BUG-01 | encerrar antes da hora falha ao cancelar um dia seguinte que começa em menos de 2 h, e um grupo com início inventado burla o prazo de 2 h |
| 16 | `registros_uso` | o dono só atualiza o próprio registro enquanto está em andamento | BUG-03 | uma aba atrasada reabre um uso já encerrado e prende o equipamento em "Em uso" |
| 17 | `equipamentos` e `registros_uso` | iniciar o uso exige uma reserva ativa do próprio usuário, deste equipamento e em andamento; o registro de uso precisa ser do mesmo equipamento da reserva | QA | um aluno toma de outra pessoa um equipamento em uso, usando qualquer reserva própria (cancelada, futura ou de outro equipamento), e cria registros de uso inventados no relatório |
| 18 | `reservas` e `logs_reservas` | o membro grava reserva e log só com o próprio id e o nome do perfil (o Coordenador age em nome de membros) | QA | um aluno reserva exibindo o nome de outra pessoa no calendário e escreve no histórico em nome de outro membro |

**Testes.** Todas as regras acima têm testes no emulador do Firestore, em
[`tests/regras`](../tests/regras/firestore.rules.test.ts). Rode antes de
publicar qualquer mudança nas regras:

```bash
npm run test:regras
```

O emulador precisa de Java 21+ (o script acha sozinho o Temurin e o Java do
Android Studio) e roda num projeto fictício (`demo-laprobqi`), sem tocar
nenhum banco real.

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
+ allow update: if isCoordinator() || (
+                  request.auth != null &&
+                  request.auth.uid == userId &&
+                  request.resource.data.diff(resource.data).affectedKeys()
+                    .hasOnly(['idioma', 'primeiroAcessoEm']) && …);
```

O Coordenador passa a poder alterar o nível de acesso e o `status` de outros
membros (suspender, reativar). O próprio usuário só altera as preferências da
web — ver o item 13.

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

- na criação, exige status `ATIVA` e fim depois do início, em nome de quem
  cria — ou de qualquer membro, se quem cria é o Coordenador (Gestão);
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

## 9. `usuarios` e `convites_cancelados` — excluir um membro

```diff
- allow delete: if false;
+ allow delete: if isCoordinator() && request.auth.uid != userId;
```

Na tela Membros, o Coordenador exclui qualquer membro, menos a si mesmo. O
perfil é apagado; as reservas do membro que ainda não começaram são
canceladas pela web, e o histórico (usos, checklists, reservas passadas) fica.

A conta do Firebase Auth não pode ser apagada pelo cliente, e sem tratamento o
e-mail ficaria preso. Por isso a coleção nova `convites_cancelados/{e-mail}`
guarda o UID da conta, gravada no mesmo lote da remoção do perfil. Ao cadastrar
o mesmo e-mail de novo, a web recria o perfil sobre essa conta e apaga o
registro. Só o Coordenador lê e escreve a coleção.

**Efeitos no Android.** Sem perfil, o login do app falha com "Dados do usuário
não encontrados", então a exclusão vale nas duas plataformas. A limitação: o
Android guarda a sessão no celular, então quem já estava logado não é
desconectado na hora — as telas que leem o perfil passam a falhar, e o próximo
login é recusado. Na web, a sessão cai na próxima releitura do perfil.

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

## 11. `configuracoes/modulos` — documento novo

```diff
+ match /configuracoes/modulos {
+   allow read: if request.auth != null;
+   allow write: if isCoordinator();
+ }
```

Guarda os módulos que o Coordenador ocultou em Configurações; eles somem do
menu e do painel inicial de todos. Sem a regra, a leitura é recusada e a web
trata como "nada oculto" — o menu nunca some por erro. O Android não usa esse
documento.

## 12. Todas as coleções — "membro", não só "autenticado"

```diff
+ function ehMembro() {
+   return request.auth != null &&
+          exists(caminhoPerfil()) &&
+          get(caminhoPerfil()).data.get('status', 'APROVADO') == 'APROVADO';
+ }
- allow read: if request.auth != null;
+ allow read: if ehMembro();
```

**Por quê.** As regras herdadas do Android liberavam quase tudo para
`request.auth != null`. Mas ter conta no Firebase Auth não faz de ninguém
membro do laboratório: qualquer pessoa cria uma conta pelo SDK com a chave
pública do site (a própria web cria contas assim), e a conta de um membro
excluído continua existindo depois que o perfil some. Com uma conta dessas era
possível ler reservas, presenças e logs — com nomes e e-mails — e alterar ou
apagar o estoque inteiro.

Agora toda leitura e escrita do laboratório exige perfil em `usuarios` com o
cadastro liberado. Perfil sem `status` (todos os criados pelo Android) vale
como aprovado. `isCoordinator()` também passa a exigir cadastro liberado: um
Coordenador suspenso perde os poderes. O próprio perfil continua legível por
quem está pendente ou rejeitado, porque é assim que o login descobre a situação.

**Efeitos no Android.** Nenhum para quem tem perfil. Quem tem conta sem perfil
(autocadastro depois do item 2) já não conseguia entrar no app, e agora também
não lê nada pelo SDK. A exclusão de membro (item 9) passa a valer de fato:
mesmo com a sessão antiga ainda aberta no celular, as leituras são recusadas.

## 13. `usuarios` — o próprio usuário só altera as preferências

```diff
- (request.auth.uid == userId &&
-  request.resource.data.nivelAcesso == resource.data.nivelAcesso &&
-  request.resource.data.get('status', 'APROVADO') == resource.data.get('status', 'APROVADO'))
+ (request.auth.uid == userId &&
+  request.resource.data.diff(resource.data).affectedKeys()
+    .hasOnly(['idioma', 'primeiroAcessoEm']) &&
+  request.resource.data.get('idioma', 'pt-BR') in ['pt-BR', 'en'] && …)
```

**Por quê.** A regra anterior listava o que NÃO podia mudar (`nivelAcesso` e
`status`), e o resto ficava livre. Um Aluno podia trocar o próprio `email` pelo
de alguém com solicitação de Coordenador pendente — ao aprovar, a busca pelo
e-mail podia achar o perfil dele e promovê-lo — ou trocar o `nome` e assinar
checklists como outra pessoa (a regra do item 5 confere o nome pelo perfil).
Agora a regra lista o que PODE mudar: o idioma e a marca do primeiro acesso,
esta só com o horário do servidor.

**Efeitos no Android.** Nenhum: o app só grava o perfil no cadastro.

## 14. `solicitacoes_coordenador` — pedido preso ao e-mail de quem pede

```diff
- allow read: if request.auth != null;
- allow create: if request.auth != null;
+ allow read: if isCoordinator() ||
+                (request.auth != null && resource.data.email == request.auth.token.email);
+ allow create: if request.auth != null &&
+                  request.resource.data.email.lower() == request.auth.token.email.lower() &&
+                  request.resource.data.status == 'PENDENTE' &&
+                  request.resource.data.keys().hasOnly(['nome', 'email', 'status', 'dataSolicitacao']);
```

**Por quê.** Qualquer conta criava uma solicitação com nome e e-mail livres,
inclusive já `APROVADA`. Ao aprovar um e-mail que não tem conta, a web cria a
conta dele já como Coordenador e manda o link de acesso — então um clique
desatento entregava a administração a um e-mail de terceiros. Agora o pedido
só vale para o e-mail da conta que o cria, nasce pendente e só com os campos
que o Android grava. A lista de pedidos deixa de ser pública: só o Coordenador
e o próprio solicitante a leem.

**Efeitos no Android.** A tela "Cadastrar" do app cria a solicitação **sem
estar logada**, então ela já é recusada pelas regras de produção (que exigem
login) e continua sendo. Se o app passar a entrar na conta antes de pedir, a
regra nova aceita o pedido para o e-mail dessa conta.

**Antes de publicar na produção**, confira os pedidos pendentes que já
existem: os criados pela regra antiga podem ter e-mails de terceiros.

## 15. `reservas` — reservas de vários dias

```diff
  allow create: if ehMembro() && … &&
-                  request.resource.data.horaFim > request.resource.data.horaInicio;
+                  request.resource.data.horaFim > request.resource.data.horaInicio &&
+                  grupoValido();
```

**Por quê.** O Android só procura conflito entre reservas que começam no mesmo
dia, então uma reserva da web que atravessasse a meia-noite num documento só
ficaria invisível para ele nos dias seguintes. A web passou a gravar um
documento por dia, ligados por `grupoId`, com o período inteiro em
`grupoInicio`/`grupoFim` (ver [`FIREBASE.md`](FIREBASE.md), seção 9, item 5).
As regras mudam em três pontos:

- **Criação:** se o documento tem campos de grupo, o dia precisa caber no
  período do grupo, e o grupo precisa começar no futuro.
- **Prazo de 2 h (RF-08):** num dia de reserva de vários dias, o dono só
  cancela — não muda o horário. A web altera uma reserva dessas cancelando os
  dias antigos e gravando novos.
- **Encerrar antes da hora (RF-09):** depois que a reserva de vários dias
  começou (`grupoInicio` já passou), o dono cancela os dias que ainda não
  chegaram, mesmo a menos de 2 h do início deles — é o fim antecipado do uso,
  que o RF-09 permite a qualquer momento.

Os dois primeiros pontos fecham uma brecha do terceiro: sem eles, alguém
gravaria uma reserva comum com um `grupoInicio` inventado no passado, ou
mudaria o horário de um dia do grupo, para depois cancelar fora do prazo.

**Efeitos no Android.** Nenhum: o app não grava os campos de grupo. Cada dia
de uma reserva da web aparece no app como uma reserva separada.

## 16. `registros_uso` — um uso encerrado não é reaberto

```diff
  allow update: if ehMembro() &&
-                  resource.data.usuarioId == request.auth.uid;
+                  resource.data.usuarioId == request.auth.uid &&
+                  request.resource.data.usuarioId == request.auth.uid &&
+                  resource.data.status == EM_ANDAMENTO;
```

**Por quê.** A web abre o uso de uma reserva quando o horário dela começa, e
quem faz isso é o navegador do dono — em cada aba aberta. Com id aleatório,
duas abas conferiam "não há uso aberto" ao mesmo tempo e criavam dois
registros; só um era encerrado, e o equipamento podia ficar preso em "Em uso".
Agora o registro tem o **mesmo id da reserva**: a segunda gravação cai no mesmo
documento e vira uma atualização. A regra deixa atualizar só enquanto o uso
está em andamento, para uma aba atrasada não reabrir um uso que o dono acabou
de encerrar. O dono também não pode passar o registro para outra pessoa.

Registros antigos, com id aleatório, continuam valendo: a web procura o uso
aberto pela reserva (`reservaId`), não pelo id.

**Efeitos no Android.** Nenhum: o app só lista registros de uso.

## 17. `equipamentos` e `registros_uso` — uso só com a reserva certa, na hora certa

```diff
  function iniciaUsoProprio() {
    let uso = getAfter(.../registros_uso/$(request.resource.data.usoAtualId)).data;
+   let reserva = get(.../reservas/$(uso.reservaId)).data;
    return ehMembro() && soStatusEUso() &&
           request.resource.data.status == 'EM_USO' &&
           uso.usuarioId == request.auth.uid &&
           uso.equipamentoId == equipamentoId &&
-          uso.status == 'EM_ANDAMENTO';
+          uso.status == 'EM_ANDAMENTO' &&
+          reserva.usuarioId == request.auth.uid &&
+          reserva.equipamentoId == equipamentoId &&
+          reserva.status == 'ATIVA' &&
+          reserva.horaInicio <= request.time + duration.value(5, 'm') &&
+          reserva.horaFim > request.time;
  }

  // registros_uso
  allow create: if ehMembro() &&
                   request.resource.data.usuarioId == request.auth.uid &&
-                  get(.../reservas/$(...reservaId)).data.usuarioId == request.auth.uid;
+                  get(.../reservas/$(...reservaId)).data.usuarioId == request.auth.uid &&
+                  get(.../reservas/$(...reservaId)).data.equipamentoId == request.resource.data.equipamentoId;
```

**Por quê.** A regra do item 6 conferia só o registro de uso, e o registro só
precisava apontar para *alguma* reserva do próprio aluno. Bastava uma reserva
qualquer — cancelada, de semana que vem ou de outro equipamento — para marcar
um equipamento como "Em uso" no próprio nome, tirando-o de quem o estava
usando. Agora a reserva precisa ser do aluno, deste equipamento, estar ativa e
em andamento. Reservas coladas (uma termina quando a outra começa) continuam
funcionando: quem chega assume o equipamento. Os 5 minutos de folga cobrem o
relógio do computador um pouco adiantado, já que a web inicia o uso pelo
relógio local.

**Efeitos no Android.** Nenhum: o app não grava `usoAtualId` nem registros de
uso com reserva.

## 18. `reservas` e `logs_reservas` — ninguém grava em nome de outra pessoa

```diff
  // reservas
  allow create: if ehMembro() &&
-                  (request.resource.data.usuarioId == request.auth.uid || isCoordinator()) &&
+                  (isCoordinator() || (
+                    request.resource.data.usuarioId == request.auth.uid &&
+                    nomeProprioOuAusente()
+                  )) &&
                   ...

  // logs_reservas
- allow create: if ehMembro();
+ allow create: if ehMembro() &&
+                  (isCoordinator() || (
+                    request.resource.data.usuarioId == request.auth.uid &&
+                    nomeProprioOuAusente()
+                  ));
```

`nomeProprioOuAusente()` aceita o documento sem `usuarioNome` ou com o nome
igual ao do perfil de quem grava.

**Por quê.** O calendário e o relatório mostram o nome gravado na reserva e no
log, não o do perfil. Um aluno reservava no próprio id exibindo o nome da
Coordenadora, e qualquer membro escrevia no histórico em nome de outro. O
Coordenador continua livre: ele reserva em nome de membros (Gestão) e
registra as ações que faz nas reservas deles.

**Efeitos no Android.** Nenhum no uso normal: o app grava a reserva e o log com
o id e o nome do perfil de quem está logado. A exceção é o log de cancelamento
de uma reserva feita *antes* de o Coordenador corrigir o nome do aluno: ele
leva o nome antigo e é recusado. A reserva é cancelada mesmo assim; só esse
log não é gravado.
