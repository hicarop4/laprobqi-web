# Configuração do Firebase

Guia para conectar o LaProBqi Web ao Firebase. A estrutura documentada aqui foi
extraída **do código Java do app Android** (`repository/impl/*Firestore.java`),
não da documentação — em vários pontos os dois divergem, e o código é a fonte de
verdade sobre o que realmente está gravado no banco. As divergências encontradas
estão listadas na seção final.

> **RNF-14** — a versão web deve conectar-se ao **mesmo projeto Firebase já em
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
desenvolver, mas **não cumpre o RNF-14** — na monografia isso precisa ser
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

---

## 3. Usuário de teste

Um usuário do LaProBqi tem **duas partes**, e as duas precisam existir:

1. a conta no **Firebase Authentication** (e-mail + senha);
2. o documento de perfil em **`usuarios/{uid}`**, onde fica o `nivelAcesso`.

Sem o documento em `usuarios/`, o login falha com *"Dados do usuário não
encontrados no sistema"* — é a checagem em
[`auth.service.ts`](../src/services/auth.service.ts), que espelha o
`UsuarioRepositoryFirebase.autenticar` do Android.

Para criar um **Coordenador** (necessário para testar RF-21..23, RF-36..42):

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
> (RN-02). Promover alguém a Coordenador só pelo Console ou pelo fluxo de
> aprovação (RF-40..42).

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
| `unidade`     | string           |                                           |
| `validade`    | **Timestamp** ou `null` | `null` quando não se aplica        |
| `observacoes` | string           |                                           |

> O campo `id` do `Produto` Java é `int` e serve só ao SQLite legado — **não vai
> para o Firestore**.

### `solicitacoes_coordenador/{id}` — RF-04, RF-40..42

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
| `motivoRejeicao`           | string         | RF-42                                 |

### `logs_reservas/{id}` — auditoria (RN-14, não editável pelo usuário)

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

### `configuracoes/documentos` — documento único, ID fixo `documentos`

| Campo                 | Tipo Firestore | Observação                       |
| --------------------- | -------------- | -------------------------------- |
| `urlPastaGoogleDrive` | string         | RF-33, RF-34                     |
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
  instantes completos (data + hora). A validação de conflito (RN-08, RF-18) pode
  compará-los diretamente, sem remontar data + hora.
- O filtro por período do relatório de presenças (RF-37) **não pode** usar
  `where` com Timestamp em `presencas_lab` — as datas são strings. Como o
  formato é `yyyy-MM-dd`, a ordem lexicográfica coincide com a cronológica, então
  comparação de strings funciona.
- **Escrever `serverTimestamp()` onde o Android espera string (ou vice-versa)
  quebra o app Android em produção.** É o risco mais concreto do RNF-14. Toda
  escrita nova pela web deve respeitar a tabela acima.

---

## 6. Security Rules

As regras vigentes estão em
`../LaProBqi - Android/firestore_security_rules_documentos.txt` e **já estão
publicadas** no projeto de produção. No cenário B, copie o arquivo inteiro para
*Firestore Database* → *Regras*.

Resumo do que elas garantem (RNF-04):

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
   que a proteção de rota (RNF-03) precisa ser resolvida.

2. **`configuracoes/documentos` permite escrita por qualquer autenticado**, o
   que **viola a RN-15** ("só Coordenadores configuram a URL de documentos"). É
   um bug das regras atuais, herdado do Android. Corrigir trocando
   `allow write: if request.auth != null;` por `allow write: if isCoordinator();`
   — mas isso altera produção e afeta o app Android, então é decisão sua.

---

## 7. Índices compostos

O Firestore cria índices de campo único sozinho, mas exige índice **composto**
para consultas que filtram por um campo e ordenam por outro.

| Consulta                                              | Índice necessário            | Onde |
| ----------------------------------------------------- | ---------------------------- | ---- |
| equipamentos disponíveis, ordenados por nome           | `equipamentos`: `status` ASC + `nome` ASC | [`equipamento.firestore.ts`](../src/repositories/firestore/equipamento.firestore.ts) `obterEquipamentosDisponiveis` |

Esse índice **provavelmente não existe** — a consulta é nova, o app Android não
faz nada equivalente. A chamada vai falhar com *"The query requires an index"*, e
a mensagem de erro traz um **link direto** que cria o índice com um clique. Mais
simples esperar o erro do que criar à mão.

Cada módulo novo pode exigir índices próprios; o mesmo procedimento vale.

---

## 8. Divergências encontradas entre código e documentação

Levantadas ao confrontar `DOCUMENTACAO_APP.md` com os repositórios Java. **O
código vence** — é ele que produziu os dados em produção.

| Ponto | Documentação diz | Código faz |
| ----- | ---------------- | ---------- |
| Coleção de presenças | `presencas` | **`presencas_lab`** — confirmado na constante `PresencaLabRepositoryFirestore.COLLECTION` |
| `reservas.dataFim` | listado como campo | **nunca é gravado** — existe no modelo Java, mas o repositório não o persiste |
| Tipos de data | modelos Java declaram `String` | convertidos para **Timestamp** na fronteira do repositório |
| `equipamentos.linkPop` | — | **não existe no Android**; o campo foi introduzido só no modelo web ([`models/equipamento.ts`](../src/models/equipamento.ts)). Ou é uma extensão deliberada da versão web — e precisa entrar no capítulo comparativo — ou deve ser removido. **Decisão pendente.** |

`lib/collections.ts` já usa `presencas_lab`, ou seja, está correto.
