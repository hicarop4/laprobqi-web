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
| 4 | `projetos` | coleção nova: todos leem, Coordenador escreve | 7 | o módulo Projetos não funciona |
| 5 | `configuracoes/checklist` | documento novo: todos leem, Coordenador escreve | 2 | o checklist não carrega e o Coordenador não consegue editá-lo |
| 6 | `checklists_limpeza` | coleção nova: membro cria e lê os próprios, Coordenador lê todos | 2 | o envio do checklist dá "sem permissão" |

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

## 4. `projetos` — coleção nova

```diff
+ match /projetos/{projetoId} {
+   allow read: if request.auth != null;
+   allow create, update, delete: if isCoordinator();
+ }
```

Coleção que só a web usa (caso de uso Gerenciar projetos). O Android a ignora.

## 5. `configuracoes/checklist` — documento novo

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

## 6. `checklists_limpeza` — coleção nova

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

