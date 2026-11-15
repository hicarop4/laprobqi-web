# LaProBqi Web

Versão web do aplicativo Android **LaProBqi** — sistema de gestão do Laboratório
de Processos Bioquímicos e Fermentativos (DTA/UFV). Portabilidade desenvolvida
como TCC (UFV, Ciência da Computação), conectada ao **mesmo projeto Firebase em
produção** usado pelo app Android (RNF-10), sem migração de dados.

## Stack

| Camada      | Tecnologia                                   |
| ----------- | -------------------------------------------- |
| Framework   | Next.js 15 (App Router) + React 19           |
| Linguagem   | TypeScript 5                                 |
| Auth + BD   | Firebase Authentication + Cloud Firestore    |
| UI          | Tailwind CSS (base para shadcn/ui)           |
| Estado      | Zustand                                      |
| Formulários | React Hook Form + Zod                        |
| i18n        | next-intl                                    |
| Gráficos    | Recharts                                     |

## Arquitetura

O projeto segue uma **arquitetura em camadas** com o **padrão Repository**,
usando a organização convencional de projetos Next.js (cada camada é uma pasta
de topo). Assim, abrir `src/` já revela as três camadas descritas na
metodologia do TCC. A separação espelha a organização do app Android
(Moura, 2025).

```
src/
├── app/                  → CAMADA DE APRESENTAÇÃO (roteamento, App Router)
│   ├── (auth)/login/         Páginas finas. Server Components por padrão;
│   └── (app)/equipamentos/   Client Components ("use client") p/ interação.
│
├── components/           → CAMADA DE APRESENTAÇÃO (componentes React)
│   └── equipamentos/
│
├── services/             → CAMADA DE LÓGICA DE NEGÓCIO (regras do laboratório)
│   └── equipamento.service.ts
│
├── repositories/         → CAMADA DE ACESSO A DADOS (padrão Repository)
│   ├── equipamento.repository.ts       interface (o QUE)
│   ├── firestore/equipamento.firestore.ts  implementação Firestore (o COMO)
│   └── index.ts                        provedor de repositórios (injeção)
│
├── models/               → entidades e tipos do domínio (TypeScript)
│   ├── equipamento.ts  ·  usuario.ts  ·  reserva.ts
│
├── lib/                  → infraestrutura e utilitários
│   ├── firebase.ts           inicialização do Firebase
│   ├── collections.ts        nomes das coleções do Firestore
│   └── utils.ts
│
├── stores/               → estado global (Zustand)
├── i18n/                 → configuração next-intl (RNF-09)
└── middleware.ts         → proteção de rotas no servidor (RNF-02)
```

**Fluxo de uma operação:** `Apresentação (página/componente)` → `Service`
(regras) → `Repository` (interface) → `Implementação Firestore` → `Firestore`.
A apresentação nunca acessa o Firestore diretamente, e a lógica de negócio
depende apenas das interfaces de repositório — o que permite trocar o banco no
futuro alterando somente a camada de acesso a dados (RNF-07).

O domínio **Equipamentos** está implementado de ponta a ponta como referência.
Cada novo domínio (reservas, estoque, presenças, documentos,
coordenador) adiciona seus arquivos nas respectivas camadas e registra a
implementação do repositório em `repositories/index.ts`.

## Como rodar

```bash
npm install
cp .env.example .env.local   # preencha com as credenciais do Firebase
npm run dev                  # http://localhost:3000
```

As credenciais do Firebase são lidas de variáveis de ambiente (RNF-04);
ver `.env.example`. O arquivo `.env.local` não é versionado.

Onde encontrar cada credencial, a estrutura das coleções do Firestore, as
convenções de data e as Security Rules estão em **[docs/FIREBASE.md](docs/FIREBASE.md)**.

## Scripts

- `npm run dev` — servidor de desenvolvimento
- `npm run build` / `npm run start` — build e execução de produção
- `npm run lint` — ESLint
- `npm run typecheck` — checagem de tipos do TypeScript
- `npm run test` / `npm run test:watch` — testes unitários (Vitest) dos modelos, services e da validação de sessão
- `npm run test:regras` — testes das Security Rules do Firestore no emulador (precisa de Java 21+, como o Temurin; o script também acha o do Android Studio)
