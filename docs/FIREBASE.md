# Configuração do Firebase

Guia para conectar o LaProBqi Web ao Firebase. A estrutura documentada aqui foi
extraída **do código Java do app Android** (`repository/impl/*Firestore.java`),
não da documentação — em vários pontos os dois divergem, e o código é a fonte de
verdade sobre o que realmente está gravado no banco. As divergências encontradas
estão listadas na seção final.

> **RNF-10** — a versão web deve conectar-se ao **mesmo projeto Firebase já em
> produção**, reaproveitando coleções e Security Rules, **sem migração de
> dados**. Portanto, no cenário normal você **não cria coleção nenhuma**: apenas
> aponta a aplicação para o projeto existente.

---

## 1. Qual é o seu cenário

### Cenário A — você tem acesso ao projeto Firebase de produção

É o cenário previsto pelo TCC. Nada precisa ser criado: as 9 coleções já existem
e já têm dados reais. Faça só o **passo 2** (credenciais) e o **passo 3**
(usuário de teste). As seções 4 a 7 servem como referência de leitura.

⚠️ Você estará escrevendo em **dados reais do laboratório**. Enquanto a web
estiver em desenvolvimento, prefira testar leitura e usar um equipamento
descartável para testar escrita.

### Cenário B — você não tem acesso e precisa de um projeto próprio

Crie um projeto novo e replique a estrutura das seções 4 a 7. Serve para
desenvolver, mas **não cumpre o RNF-10** — na monografia isso precisa ser
declarado como limitação, ou o acesso à produção precisa ser obtido antes da
avaliação com usuários reais.

### Cenário C — emulador local

`firebase emulators:start` com dados de seed. Não exige projeto real, não toca
produção, mas exige alterar `lib/firebase.ts` para apontar ao emulador em
desenvolvimento. Se quiser esse caminho, me avise que eu configuro.

---

## 2. Credenciais (`.env.local`)

No **Console do Firebase** → ⚙️ *Configurações do projeto* → aba *Geral* → seção
*Seus aplicativos*. Se ainda não existir um app **Web** (ícone `</>`), registre
um — isso **não afeta** o app Android, que tem registro próprio.

Copie os valores do objeto `firebaseConfig` para o `.env.local`:

| Variável de ambiente                       | Campo em `firebaseConfig` |
| ------------------------------------------ | ------------------------- |
| `NEXT_PUBLIC_FIREBASE_API_KEY`             | `apiKey`                  |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`         | `authDomain`              |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID`          | `projectId`               |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`      | `storageBucket`           |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId`       |
| `NEXT_PUBLIC_FIREBASE_APP_ID`              | `appId`                   |

Reinicie o `npm run dev` depois de preencher — o Next.js só lê `.env.local` na
inicialização.

**Sobre o prefixo `NEXT_PUBLIC_`:** ele expõe a variável ao navegador, o que é
obrigatório para o SDK web do Firebase (que roda no cliente). Isso **não é uma
falha de segurança**: essas chaves identificam o projeto, não autorizam acesso.
Quem protege os dados são as Security Rules (seção 6). É o mesmo modelo do
`google-services.json`, que vai embutido no APK do Android.

### Autenticação

*Authentication* → *Sign-in method* → **E-mail/senha** deve estar **ativado**.
No cenário A já está, pois o app Android usa esse método.

### E-mail de senha (convite e "Esqueci minha senha")

O cadastro de membro e o "Esqueci minha senha" mandam um **link de acesso por
e-mail** (login sem senha do Firebase), que abre a tela do próprio sistema,
`/definir-senha`. Lá a pessoa confirma o e-mail e escolhe a senha; o sistema
entra pelo link e grava a senha (`updatePassword`). Depois disso ela entra
normalmente com e-mail e senha, na web e no Android.

**Ativar, uma vez por projeto:** *Authentication* → *Método de login* →
*E-mail/senha* → ligar **Link do e-mail (login sem senha)**. Sem isso, o envio
falha com `auth/operation-not-allowed`. O login com senha continua igual.

**Por que não o e-mail de redefinição de senha.** O link dele sempre abre a
página genérica do Firebase (`<projeto>.firebaseapp.com/__/auth/action`), e
trocá-la pela do sistema exige a "URL de ação personalizada" no modelo de
e-mail. No projeto de teste, editar modelos não é permitido: o console mostra
"Ocorreu um erro ao atualizar o URL acionável", e a API de configuração
responde `EMAIL_TEMPLATE_UPDATE_NOT_ALLOWED`. O link de acesso, ao contrário,
é feito para abrir no app (`handleCodeInApp`) e redireciona para a URL que a
web informa a cada envio.

**Idioma.** A web define o idioma a cada envio (convite em português,
recuperação no idioma da tela). Deixe também o **idioma do modelo** em
**Português (Brasil)** (*Authentication* → *Modelos* → lápis em "Idioma do
modelo") — isso é permitido e vale para os envios sem idioma, como os do
Android. O texto do e-mail é o modelo padrão de login por link ("Fazer login
em %APP_NAME%"), com o nome público do projeto: *Configurações do projeto* →
*Geral* → **Nome público**.

**Conta sem perfil.** Um link pedido para um e-mail sem conta faz o Firebase
criar a conta ao entrar. Sem perfil em `usuarios`, a tela apaga essa conta e
mostra que o e-mail não tem cadastro. Não é brecha nova: com E-mail/senha
ativado, qualquer cliente com a chave do app já consegue criar conta.

O domínio em que o sistema roda precisa estar em *Authentication* →
*Configurações* → *Domínios autorizados* (`localhost` já vem); sem ele, o
envio é recusado com `UNAUTHORIZED_DOMAIN`. O remetente padrão
(`noreply@<projeto>.firebaseapp.com`) pode cair no spam.

---

## 3. Usuário de teste

Um usuário do LaProBqi tem **duas partes**, e as duas precisam existir:

1. a conta no **Firebase Authentication** (e-mail + senha);
2. o documento de perfil em **`usuarios/{uid}`**, onde fica o `nivelAcesso`.

Sem o documento em `usuarios/`, o login falha com *"Dados do usuário não
encontrados no sistema"* — é a checagem em
[`auth.service.ts`](../src/services/auth.service.ts), que espelha o
`UsuarioRepositoryFirebase.autenticar` do Android.

Para criar um **Coordenador** (necessário para testar RF-10, RF-14 e RF-15):

1. *Authentication* → *Users* → *Add user* → informe e-mail e senha.
2. Copie o **UID** gerado.
3. *Firestore Database* → coleção `usuarios` → *Add document* → **ID do
   documento = o UID copiado** (não deixe gerar automático).
4. Campos:

| Campo         | Tipo   | Valor            |
| ------------- | ------ | ---------------- |
| `id`          | string | o mesmo UID      |
| `nome`        | string | seu nome         |
| `email`       | string | o mesmo e-mail   |
| `nivelAcesso` | string | `COORDENADOR`    |

Para um Aluno, idem com `nivelAcesso: "ALUNO"`.

> As Security Rules **impedem** que o próprio usuário altere seu `nivelAcesso`
> (RF-03). Promover alguém a Coordenador só pelo Console ou pelo fluxo de
> aprovação (RF-15).

---

## 4. Coleções e estrutura

Nove coleções. Os nomes já estão centralizados em
[`lib/collections.ts`](../src/lib/collections.ts) e **não devem ser
renomeados** — o app Android em produção depende deles.

### `usuarios/{uid}` — ID do documento = UID do Firebase Auth

| Campo         | Tipo Firestore | Observação                  |
| ------------- | -------------- | --------------------------- |
| `id`          | string         | redundante, repete o UID    |
| `nome`        | string         |                             |
| `email`       | string         |                             |
| `nivelAcesso` | string         | `ALUNO` \| `COORDENADOR`    |

### `equipamentos/{id}`

| Campo          | Tipo Firestore | Observação                                 |
| -------------- | -------------- | ------------------------------------------ |
| `id`           | string         | repete o ID do documento                   |
| `nome`         | string         |                                            |
| `descricao`    | string         |                                            |
| `status`       | string         | `DISPONIVEL` \| `RESERVADO` \| `EM_USO`    |
| `emManutencao` | boolean        |                                            |
| `dataCriacao`  | **Timestamp**  | ⚠️ ver seção 5                              |

### `reservas/{id}`

| Campo             | Tipo Firestore | Observação                                    |
| ----------------- | -------------- | --------------------------------------------- |
| `id`              | string         |                                               |
| `equipamentoId`   | string         |                                               |
| `equipamentoNome` | string         | desnormalizado, evita join na listagem        |
| `usuarioId`       | string         | = UID; as Rules exigem que seja o próprio     |
| `usuarioNome`     | string         | desnormalizado                                |
| `dataReserva`     | **Timestamp**  | só a data (hora zerada)                       |
| `horaInicio`      | **Timestamp**  | ⚠️ data **+** hora combinadas, não só a hora   |
| `horaFim`         | **Timestamp**  | ⚠️ idem                                        |
| `status`          | string         | `ATIVA` \| `CANCELADA` \| `FINALIZADA`        |
| `dataCriacao`     | **Timestamp**  |                                               |
| `dataFim`         | **Timestamp**  | NOVO da web: meia-noite do dia em que o documento termina |
| `grupoId`         | string         | NOVO da web, só em reservas de vários dias: id do primeiro dia (ver seção 9, item 5) |
| `grupoInicio`     | **Timestamp**  | NOVO da web: início da reserva inteira        |
| `grupoFim`        | **Timestamp**  | NOVO da web: fim da reserva inteira           |

### `registros_uso/{id}` — uso efetivo de um equipamento reservado

| Campo             | Tipo Firestore | Observação                          |
| ----------------- | -------------- | ----------------------------------- |
| `id`              | string         |                                     |
| `equipamentoId`   | string         |                                     |
| `equipamentoNome` | string         |                                     |
| `usuarioId`       | string         |                                     |
| `usuarioNome`     | string         |                                     |
| `reservaId`       | string         | liga o uso à reserva que o autorizou |
| `dataInicio`      | **Timestamp**  |                                     |
| `horaInicio`      | **Timestamp**  |                                     |
| `dataFim`         | **Timestamp**  | ausente enquanto em andamento       |
| `horaFim`         | **Timestamp**  | idem                                |
| `status`          | string         | `EM_ANDAMENTO` \| `FINALIZADO`      |
| `observacoes`     | string         |                                     |

### `presencas_lab/{id}` — check-in / check-out

⚠️ **Esta coleção usa strings para datas, não Timestamps** — ao contrário de
todas as outras. Ver seção 5.

| Campo          | Tipo Firestore | Formato                  |
| -------------- | -------------- | ------------------------ |
| `id`           | string         |                          |
| `usuarioId`    | string         |                          |
| `usuarioNome`  | string         |                          |
| `usuarioEmail` | string         |                          |
| `dataEntrada`  | string         | `yyyy-MM-dd`             |
| `horaEntrada`  | string         | `HH:mm`                  |
| `dataSaida`    | string         | `yyyy-MM-dd`, vazio até o check-out |
| `horaSaida`    | string         | `HH:mm`, idem            |
| `status`       | string         | `PRESENTE` \| `SAIU`     |

### `produtos/{id}` — estoque de reagentes

| Campo         | Tipo Firestore   | Observação                                |
| ------------- | ---------------- | ----------------------------------------- |
| `nome`        | string           |                                           |
| `tipo`        | string           | gravado com o valor de `categoria`        |
| `categoria`   | string           |                                           |
| `codigo`      | string           | `COM`, `PAA`, `RGF`, `COR`…               |
| `cor`         | string           | derivado do código                        |
| `hexColor`    | string           | derivado do código                        |
| `quantidade`  | **number**       | `double` — aceita fração                  |
| `unidade`     | string           | texto livre no Android; a web grava só `mg`, `g`, `kg`, `mL`, `L` ou `un` (RF-11) |
| `validade`    | **Timestamp** ou `null` | `null` quando não se aplica        |
| `observacoes` | string           |                                           |
| `quantidadeMinima` | number (opcional) | campo novo da web (RF-12); ausente = sem mínimo |

> O campo `id` do `Produto` Java é `int` e serve só ao SQLite legado — **não vai
> para o Firestore**.

### `solicitacoes_coordenador/{id}` — RF-02, RF-15

| Campo                      | Tipo Firestore | Observação                            |
| -------------------------- | -------------- | ------------------------------------- |
| `id`                       | string         |                                       |
| `nome`                     | string         |                                       |
| `email`                    | string         |                                       |
| `status`                   | string         | `PENDENTE` \| `APROVADA` \| `REJEITADA` |
| `dataSolicitacao`          | string         | ⚠️ string, não Timestamp               |
| `coordenadorAprovadorId`   | string         | preenchido na aprovação               |
| `coordenadorAprovadorNome` | string         |                                       |
| `dataAprovacao`            | string         |                                       |
| `motivoRejeicao`           | string         | RF-15                                 |

### `logs_reservas/{id}` — auditoria de reservas, não editável pelo usuário

| Campo                  | Tipo Firestore | Observação                          |
| ---------------------- | -------------- | ----------------------------------- |
| `id`                   | string         |                                     |
| `equipamentoId`        | string         |                                     |
| `equipamentoNome`      | string         |                                     |
| `usuarioId`            | string         |                                     |
| `usuarioNome`          | string         |                                     |
| `usuarioEmail`         | string         |                                     |
| `dataHoraInicio`       | **Timestamp**  |                                     |
| `dataHoraFim`          | **Timestamp**  |                                     |
| `dataHoraReserva`      | **Timestamp**  | quando a reserva foi criada         |
| `status`               | string         | `ATIVA` \| `CONCLUIDA` \| `CANCELADA` — ⚠️ vocabulário diferente do de `reservas` |
| `observacao`           | string         |                                     |
| `dataHoraCancelamento` | **Timestamp**  |                                     |
| `motivoCancelamento`   | string         |                                     |

### `movimentacoes_estoque/{id}` — histórico do estoque (NOVA, só web)

Uma entrada por mudança de quantidade feita pela web: cadastro, entrada,
saída, ajuste de inventário (Gestão) e exclusão. O app Android não grava aqui.
Qualquer membro cria (em nome próprio, com o horário do servidor); só o
Coordenador lê, no relatório; ninguém edita nem apaga.

| Campo                | Tipo Firestore | Observação                                             |
| -------------------- | -------------- | ------------------------------------------------------ |
| `produtoId`          | string         |                                                        |
| `produtoNome`        | string         | nome no momento da movimentação                        |
| `unidade`            | string         |                                                        |
| `tipo`               | string         | `CADASTRO` \| `ENTRADA` \| `SAIDA` \| `AJUSTE` \| `EXCLUSAO` |
| `quantidadeAnterior` | number \| null | `null` no cadastro                                     |
| `quantidadeNova`     | number \| null | `null` na exclusão                                     |
| `usuarioId`          | string         | = `request.auth.uid`                                   |
| `usuarioNome`        | string         | = nome do perfil                                       |
| `dataHora`           | **Timestamp**  | `serverTimestamp()`                                    |

### `avisos/{id}` — mural de avisos (NOVA, só web)

O Coordenador publica, edita, fixa e apaga avisos; os outros membros leem.
Texto em markdown, exibido sem HTML cru e com links e imagens filtrados (só
`https` em imagens).

| Campo       | Tipo Firestore | Observação                             |
| ----------- | -------------- | -------------------------------------- |
| `titulo`    | string         | até 150 caracteres                     |
| `conteudo`  | string         | markdown, até 20.000 caracteres        |
| `fixado`    | boolean        | fixados ficam no topo                  |
| `autorId`   | string         | = `request.auth.uid` (Coordenador)     |
| `autorNome` | string         | = nome do perfil                       |
| `criadoEm`  | **Timestamp**  | `serverTimestamp()`                    |
| `editadoEm` | **Timestamp**  | presente depois da primeira edição     |

### `configuracoes/documentos` — documento único, ID fixo `documentos`

| Campo                 | Tipo Firestore | Observação                       |
| --------------------- | -------------- | -------------------------------- |
| `urlPastaGoogleDrive` | string         | RF-16                            |
| `instrucoes`          | string         | texto livre exibido ao usuário   |
| `ultimaAtualizacao`   | string         | formato `dd/MM/yyyy HH:mm`       |
| `atualizadoPor`       | string         | e-mail do coordenador            |

---

## 5. Convenções de data — a maior armadilha da portabilidade

O schema **não é uniforme**, e o Android esconde isso: os modelos Java declaram
datas como `String`, mas os repositórios convertem para `Timestamp` na fronteira
com o Firestore, via `utils/DateConverter.java`. Quem lê o modelo Java conclui o
tipo errado.

O que está de fato gravado:

| Coleção                    | Datas gravadas como                                  |
| -------------------------- | ---------------------------------------------------- |
| `equipamentos`             | **Timestamp**                                        |
| `reservas`                 | **Timestamp** (inclusive `horaInicio` / `horaFim`)   |
| `registros_uso`            | **Timestamp**                                        |
| `logs_reservas`            | **Timestamp**                                        |
| `produtos.validade`        | **Timestamp** ou `null`                              |
| `presencas_lab`            | **string** `yyyy-MM-dd` + `HH:mm`                    |
| `solicitacoes_coordenador` | **string**                                           |
| `configuracoes/documentos` | **string** `dd/MM/yyyy HH:mm`                        |

Formatos de string usados pelo `DateConverter`: data `dd/MM/yyyy`, hora
`HH:mm:ss`, data-hora `dd/MM/yyyy HH:mm:ss` — mas `presencas_lab` foge disso e
usa `yyyy-MM-dd` + `HH:mm`.

**Consequências para a web:**

- `horaInicio` e `horaFim` de `reservas` **não são horários isolados**: são
  instantes completos (data + hora). A validação de conflito (RF-07) pode
  compará-los diretamente, sem remontar data + hora. Mesmo assim, uma reserva
  de vários dias é gravada como um documento por dia — ver seção 9, item 5.
- O filtro por período do relatório de presenças (RF-14) **não pode** usar
  `where` com Timestamp em `presencas_lab` — as datas são strings. Como o
  formato é `yyyy-MM-dd`, a ordem lexicográfica coincide com a cronológica, então
  comparação de strings funciona.
- **Escrever `serverTimestamp()` onde o Android espera string (ou vice-versa)
  quebra o app Android em produção.** É o risco mais concreto do RNF-10. Toda
  escrita nova pela web deve respeitar a tabela acima.

---

## 6. Security Rules

As regras vigentes estão em
`../LaProBqi - Android/firestore_security_rules_documentos.txt` e **já estão
publicadas** no projeto de produção. No cenário B, copie o arquivo inteiro para
*Firestore Database* → *Regras*.

> A web precisa de regras além das de produção — perfis criados só pelo
> Coordenador, leitura de todos os perfis por ele, checklist de limpeza. A versão
> esperada está em [`firestore.rules`](firestore.rules), e cada diferença,
> com o motivo e o efeito no Android, em
> [`REGRAS_PENDENTES.md`](REGRAS_PENDENTES.md). No cenário B, publique
> `firestore.rules` no projeto de teste.

Resumo do que as regras de produção garantem (RNF-03):

| Coleção                    | Aluno                              | Coordenador          |
| -------------------------- | ---------------------------------- | -------------------- |
| `usuarios`                 | lê/cria/edita só o próprio, sem mudar `nivelAcesso` | idem |
| `equipamentos`             | só leitura                         | criar/editar/excluir |
| `produtos`                 | leitura e escrita                  | idem                 |
| `reservas`                 | lê todas; cria/edita as próprias   | edita/exclui qualquer |
| `registros_uso`            | lê/cria/edita os próprios          | lê todos, exclui     |
| `presencas_lab`            | lê todas; cria/edita as próprias   | edita/exclui qualquer |
| `solicitacoes_coordenador` | lê todas; cria                     | aprova/rejeita       |
| `logs_reservas`            | lê e cria                          | atualiza/exclui      |
| `configuracoes/documentos` | lê **e escreve** ⚠️                 | idem                 |

**Duas observações que afetam o desenvolvimento web:**

1. **Nada é legível sem login.** Toda regra começa com `request.auth != null`.
   A tela `/equipamentos` hoje carrega sem autenticação e vai receber
   `permission-denied` assim que as credenciais forem preenchidas — o que reforça
   que a proteção de rota (RNF-02) precisa ser resolvida.

2. **`configuracoes/documentos` permite escrita por qualquer autenticado**, o
   que **viola o RF-16** ("o Coordenador configura o link da pasta"). É
   um bug das regras atuais, herdado do Android. Corrigir trocando
   `allow write: if request.auth != null;` por `allow write: if isCoordinator();`
   — mas isso altera produção e afeta o app Android, então é decisão sua.

---

## 7. Índices compostos

O Firestore cria índices de campo único sozinho, mas exige índice **composto**
para consultas que filtram por um campo e ordenam por outro.

| Consulta                                              | Índice necessário            | Onde |
| ----------------------------------------------------- | ---------------------------- | ---- |
| reservas ativas que ainda não terminaram               | `reservas`: `status` ASC + `horaFim` ASC | [`reserva.firestore.ts`](../src/repositories/firestore/reserva.firestore.ts) `escutarAtivasAPartirDe` |
| reservas do usuário dos últimos 30 dias em diante      | `reservas`: `usuarioId` ASC + `horaFim` ASC | [`reserva.firestore.ts`](../src/repositories/firestore/reserva.firestore.ts) `escutarDoUsuarioAPartirDe` |
| envios de checklist do próprio membro, últimos 30 dias | `checklists_limpeza`: `usuarioId` ASC + `enviadoEm` DESC | [`envio-checklist.firestore.ts`](../src/repositories/firestore/envio-checklist.firestore.ts) `escutarDoUsuario` |

Os índices de `reservas` **provavelmente não existem na produção** — as
consultas são novas. Sem eles a chamada falha com *"The query requires an
index"*, e a mensagem de erro traz um **link direto** que cria o índice com um
clique. As demais consultas da web usam só igualdades ou um único campo e não
precisam de índice composto.

Cada módulo novo pode exigir índices próprios; o mesmo procedimento vale. Os
índices que a web usa ficam declarados em
[`firestore.indexes.json`](firestore.indexes.json); no projeto de teste,
`npm run indices:publicar-teste` cria todos de uma vez. Não use esse comando
na produção: ele oferece apagar os índices que não estão no arquivo, como os
do app Android.

---

## 8. Divergências encontradas entre código e documentação

Levantadas ao confrontar `DOCUMENTACAO_APP.md` com os repositórios Java. **O
código vence** — é ele que produziu os dados em produção.

| Ponto | Documentação diz | Código faz |
| ----- | ---------------- | ---------- |
| Coleção de presenças | `presencas` | **`presencas_lab`** — confirmado na constante `PresencaLabRepositoryFirestore.COLLECTION` |
| `reservas.dataFim` | listado como campo | **nunca é gravado** — existe no modelo Java, mas o repositório não o persiste |
| Tipos de data | modelos Java declaram `String` | convertidos para **Timestamp** na fronteira do repositório |
| `equipamentos.linkPop` | — | **não existe no Android**. É extensão deliberada da versão web, exigida pelo **RF-10** — ver seção 9. |

`lib/collections.ts` já usa `presencas_lab`, ou seja, está correto.

---

## 9. Mudanças de schema previstas pelo TCC web

As seções 4 e 5 descrevem o schema **como está em produção hoje**, gravado pelo
app Android. O TCC web (`Texto Parcial/UFV-modelo-TCC.tex`) especifica
funcionalidades que o Android não tem, e algumas exigem campos ou coleções
novas. Esta seção é a diferença entre os dois.

> ⚠️ Toda mudança aqui esbarra na **RNF-10** (mesmo Firebase de produção, sem
> migração de dados). A regra prática: **adicionar** campos é seguro — o Android
> ignora o que não conhece; **alterar o tipo** de um campo existente quebra o
> Android, que lê com `getString`/`getTimestamp` tipados e recebe `null`.

| # | Mudança | Origem | Tipo | Situação |
| - | ------- | ------ | ---- | -------- |
| 1 | `equipamentos.linkPop` | RF-10 | string (URL) | ✅ implementado no modelo e no seed |
| 2 | `presencas_lab` com horários precisos | RF-04 | — | ❌ fora do escopo da web: o registro de presença fica no Android — ver abaixo |
| 3 | Checklist de limpeza: `configuracoes/checklist` e coleção `checklists_limpeza` | Caso de uso *Registrar presença* | ver abaixo | ✅ tela própria com registro, desvinculada do check-out |
| 4 | `produtos.quantidadeMinima` | RF-12 | number | ✅ implementado — ver abaixo (o Android apaga ao movimentar) |
| 5 | `reservas` abrangendo vários dias | RF-07 | um documento por dia + `grupoId`, `grupoInicio`, `grupoFim` | ✅ ver abaixo |
| 6 | `usuarios.idioma` | RF-17, RNF-09 | string (`"pt-BR"` \| `"en"`) | ✅ implementado — ver abaixo |
| 7 | `usuarios.status`, `dataCriacao`, `criadoPorId` | RF-02 | string, Timestamp, string | ✅ gravados pela web no cadastro feito pelo Coordenador |
| 8 | `equipamentos.usoAtualId` | RF-09 | string | ✅ registro de uso que colocou o equipamento EM_USO; conferido pelas regras |
| 9 | `reservas.dataFim` e `registros_uso` gravados pela web | RF-07, RF-09 | Timestamp | ✅ ver abaixo |

### 1. `equipamentos.linkPop` — campo novo, seguro

RF-10 exige que o Coordenador cadastre "o link para o POP específico de cada
equipamento". Não existe no Android. Como é aditivo, o app Android continua
funcionando: ele simplesmente não lê esse campo.

### 2 e 3. `presencas_lab` — o registro de presença fica no Android

A web **não registra presença**. Check-in e check-out continuam só no app
Android, que confirma a proximidade pelo GPS do celular. Num navegador, a
posição de um computador vem da rede, com centenas de metros de erro, e não
comprova que a pessoa esteve no laboratório; um registro que não comprova
presença não tem valor para o laboratório. Com isso saem também os campos
novos que a web gravaria (`dataHoraEntrada`, `dataHoraSaida`,
`localizacaoEntrada`, `checklistLimpeza`).

O **checklist de limpeza permanece**, desvinculado do check-out: é uma
autodeclaração de quem usou o laboratório e não depende de localização. Os
itens ficam em `configuracoes/checklist` (`itens: string[]`, `atualizadoEm`,
`atualizadoPorId`), editados pelo Coordenador em Configurações; enquanto o
documento não existe, vale a lista provisória `CHECKLIST_PADRAO`, em
`src/models/checklist.ts`.

Cada envio vai para a coleção **nova** `checklists_limpeza`, que o Android não
conhece:

| Campo          | Tipo Firestore | Observação |
| -------------- | -------------- | ---------- |
| `id`           | string         | repete o ID do documento |
| `usuarioId`    | string         | quem enviou; as regras exigem que seja o próprio autor |
| `usuarioNome`  | string         | desnormalizado, como nas outras coleções |
| `usuarioEmail` | string         | |
| `itens`        | array          | `[{ item: string, feito: boolean }]` — a lista em vigor no envio, toda marcada |
| `enviadoEm`    | Timestamp      | horário do servidor; as regras recusam outro valor |

O envio é imutável. O membro lê os próprios envios dos últimos 30 dias
(`usuarioId` + intervalo de `enviadoEm`, com índice composto — seção 7); o
Coordenador consulta por intervalo de `enviadoEm`, sem índice. Nome e e-mail
gravados no envio são conferidos pelas regras, e a tela do Coordenador exibe o
nome do perfil.

A web **lê** `presencas_lab` para o relatório de presenças do Coordenador
(RF-14). As strings do Android (`yyyy-MM-dd` + `HH:mm`) são interpretadas no
horário de Brasília (`America/Sao_Paulo`), e as datas são exibidas nesse fuso,
qualquer que seja o do computador — ver `src/models/presenca.ts`.

### 4. `produtos` — estoque mínimo

RF-12 fala em "produtos com estoque **abaixo do mínimo**". O `Produto` do Android
não tem esse campo; hoje o alerta é só por validade. Campo novo,
`quantidadeMinima` (number), por produto; ausente significa "sem mínimo".

⚠️ **O Android apaga o campo ao movimentar o produto.** Ao registrar entrada
ou saída, `ProdutoRepositoryFirestore.atualizarProduto` grava o documento
inteiro com `set()` sem `merge`, e o mapa dele não tem `quantidadeMinima`.
Depois de uma movimentação pelo celular, o produto fica sem mínimo até alguém
editá-lo pela web. Não quebra nada, só some o alerta de estoque baixo
daquele produto. Corrigir exige trocar o `set()` por `set(..., merge)` no app.

A web, por sua vez, só muda a quantidade numa transação que lê o total do
banco antes de gravar: duas saídas simultâneas não se sobrescrevem, e a saída
maior que o disponível é recusada com o valor atual, não o da tela.

### 5. Reservas de múltiplos dias — um documento por dia

RF-07 permite reservas que "abrangem dias diferentes". Um documento só, com
`horaInicio` no dia 1 e `horaFim` no dia 3, seria o caminho natural — e
**quebraria o Android**: ele procura conflito só entre reservas com o mesmo
`dataReserva` (o dia de início), então nos dias 2 e 3 a reserva ficaria
invisível para ele, e o app deixaria outra pessoa reservar o mesmo horário.

Por isso a web grava **um documento por dia do laboratório** (Brasília). Cada
um tem o formato de sempre — `dataReserva` à meia-noite do seu dia, e
`horaInicio`/`horaFim` limitados a esse dia (o primeiro termina à meia-noite
seguinte; os do meio vão de meia-noite a meia-noite) — mais três campos novos,
iguais em todos os dias: `grupoId` (o id do primeiro dia), `grupoInicio` e
`grupoFim` (o período inteiro). Reservas de um dia só continuam sem esses
campos. Ver `dividirPorDia` e `agruparReservas` em `src/models/reserva.ts`.

- **Na web**, a tela reagrupa os dias e mostra a reserva inteira; conflitos e o
  status do equipamento são conferidos dia a dia. Alterar uma reserva dessas
  cancela os dias antigos e grava os novos numa escrita única; cancelar
  cancela todos os dias; encerrar antes da hora finaliza o dia atual e
  cancela os seguintes. Cada dia ganha o próprio registro de uso. O limite é
  de 180 dias, para a alteração caber no lote de 500 escritas do Firestore.
- **No Android**, cada dia aparece como uma reserva separada, com o horário
  daquele dia — o primeiro termina às 00:00. Cancelar um dia pelo app cancela
  só aquele dia; a web passa a mostrar a reserva sem ele nos conflitos.
- **As regras** conferem os campos do grupo (item 15 de
  [`REGRAS_PENDENTES.md`](REGRAS_PENDENTES.md)).

### 6. `usuarios.idioma` — campo novo, seguro

A tela de Configurações guarda aqui o idioma escolhido, para que ele acompanhe
o usuário em outro navegador. Quem decide o idioma de cada requisição é o
cookie `NEXT_LOCALE`; o campo só serve para restaurar o cookie depois do login.
As regras atuais já permitem que o próprio usuário altere o campo, porque a
alteração não mexe em `nivelAcesso` nem em `status`. O Android ignora o campo.

### 8 e 9. Reservas e uso de equipamentos

A web grava `reservas` no formato do Android: `dataReserva` à meia-noite de
Brasília (o Android procura conflitos por igualdade nesse campo),
`horaInicio`/`horaFim` como instantes completos e `dataCriacao` em Timestamp.
Reservas de vários dias viram um documento por dia (item 5 acima).

**O status gravado do equipamento não muda ao reservar.** O Android só deixa
reservar equipamentos `DISPONIVEL`; se a web gravasse `RESERVADO`, outros
horários do mesmo equipamento ficariam bloqueados no app. Na web, "Reservado"
e "Em uso" são calculados a partir das reservas (`statusExibido`, em
`src/models/equipamento.ts`).

O Android nunca criou `registros_uso`. A web cria quando o horário da reserva
começa e encerra ao fim dele ou quando o usuário finaliza, sempre numa escrita
única com a reserva e o equipamento (`status` + `usoAtualId`). Sem servidor
próprio, quem faz isso é o navegador do dono da reserva enquanto ele está com
o sistema aberto; se ele não abrir no período, o registro é gravado já
encerrado na próxima vez. Logs de `logs_reservas` são gravados a cada criação,
alteração, cancelamento e encerramento.
