# TCC — Proposta de Trabalho de Conclusão de Curso

## DESENVOLVIMENTO DE APLICAÇÃO WEB PARA ATIVIDADES LABORATORIAIS

**Universidade Federal de Viçosa (UFV)**
**Departamento:** *(inserir departamento)*
**Autor:** Hícaro Vitor
**Data de elaboração:** Abril / 2026

---

## Preâmbulo Reflexivo

> *Antes de apresentar a proposta formal, este preâmbulo responde às perguntas fundamentais que todo trabalho acadêmico-científico deve enfrentar.*

**a. Que problema vou estudar?**
O aplicativo Android LaProBqi concentra funcionalidades críticas de gestão do laboratório, mas sua exclusividade à plataforma Android impede que coordenadores em desktops, usuários de iOS e membros sem dispositivo compatível o utilizem. O problema é: *como portar esse sistema para a web sem regressão funcional, reaproveitando a infraestrutura Firebase existente e preservando os controles de acesso por perfil?*

**b. Por que é importante?**
O LaProBqi é um laboratório de pesquisa ativo da UFV. A exclusão de parte dos seus membros do sistema de gestão compromete o controle de presenças, o rastreamento do estoque de reagentes e a organização das reservas de equipamentos. A solução tem impacto direto e imediato na operação real do laboratório.

**c. É novo? Em quais aspectos?**
A portabilidade de sistemas mobile para web é um problema estudado, mas sua aplicação ao contexto específico de gestão laboratorial acadêmica — com reaproveitamento integral de um projeto Firebase em produção, migração de persistência local (SQLite) para Firestore e adaptação de funcionalidades nativas (GPS, FileProvider, Auth Admin) para equivalentes web — apresenta um conjunto de decisões técnicas e trade-offs originais que podem servir de referência para outros projetos institucionais similares.

**d. Quem já estudou? Quem já estudou algo parecido?**
A literatura de LIMS (*Laboratory Information Management Systems*) acadêmicos e comerciais (LabArchives, OpenLab) aborda o problema de gestão laboratorial em plataformas web. Pesquisas sobre PWA (*Progressive Web Apps*) e portabilidade mobile-para-web (Ionic, Capacitor) endereçam a dimensão técnica. Nielsen e Brooke fundamentam a avaliação de usabilidade; Fowler fornece os padrões arquiteturais de repositório adotados; Pressman sustenta a metodologia de desenvolvimento iterativo aplicada.

**e. Quais seus objetivos?**
Portar integralmente o aplicativo Android LaProBqi para uma aplicação web responsiva em Next.js 14+/TypeScript/Firebase, conectada ao mesmo projeto Firebase em produção, preservando todas as funcionalidades e os controles de acesso por perfil (Aluno / Coordenador) — detalhados na Seção 4.

**f. O que pretendo aprender?**
Desenvolvimento web moderno com Next.js App Router e React Server Components; integração do Firebase SDK web com Next.js (autenticação via session cookies, listeners Firestore); padrões de arquitetura para aplicações TypeScript de médio porte; e os desafios concretos e recorrentes da portabilidade mobile-para-web.

**g. Como vou resolver o problema?**
Por meio de desenvolvimento iterativo em quatro fases: (1) levantamento e análise completa do app Android como especificação-base; (2) implementação dos módulos core (autenticação, equipamentos, check-in/check-out, estoque); (3) módulos secundários, internacionalização e refinamento visual; (4) avaliação com usuários reais e escrita do TCC.

**h. O que estudar?**
Documentação e padrões do Next.js App Router; Firebase SDK JS v9+ (Auth, Firestore, Hosting); Tailwind CSS e shadcn/ui para construção de interfaces acessíveis e responsivas; React Hook Form + Zod para validação tipada; next-intl para i18n; e o código-fonte Android existente como fonte primária de requisitos.

**i. Como testar, comparar, avaliar, validar ou comprovar?**
A validade funcional será verificada por paridade de funcionalidades entre a versão web e o app Android, documentada em uma tabela comparativa. A qualidade da experiência do usuário será medida com a escala SUS (*System Usability Scale*) aplicada a usuários reais do laboratório (alunos e coordenadores), gerando dados quantitativos que embasarão as conclusões.

**j. Como documentar?**
O próprio TCC constitui a documentação principal: descrição da arquitetura, decisões de portabilidade justificadas, tabela comparativa web vs. Android e resultados dos testes de usabilidade. O código-fonte será documentado via comentários JSDoc e um README técnico no repositório.

**k. Deu certo? Foi válido? Por que?**
*(A ser respondido após a fase de avaliação.)* O critério de sucesso será a cobertura funcional completa em relação ao app Android, um escore SUS ≥ 68 (considerado "acima da média") e a aprovação prática pelos coordenadores do laboratório no fluxo de trabalho diário.

**l. O que aprendi?**
*(A ser respondido ao final do trabalho.)* Espera-se documentar as lições sobre as decisões de portabilidade que não têm resposta direta na literatura — em especial a adaptação do GPS nativo, a substituição do SQLite e o fluxo de criação de usuários coordenadores via Cloud Function.

**m. Como evoluir?**
Trabalhos futuros podem estender o sistema com notificações push (Firebase Cloud Messaging), integração com os sistemas acadêmicos da UFV (SIGA/Sigaa), módulo de inventário de vidraria e reagentes perigosos com QR Code, e abertura do código como referência open-source para outros laboratórios institucionais.

---

## 1. Tema

Desenvolvimento de sistema web multiplataforma para gestão interna do Laboratório de Processos Bioquímicos e Fermentativos (LaProBqi/UFV), por meio da portabilidade do aplicativo Android existente para uma aplicação web moderna baseada em **Next.js**, **TypeScript** e **Firebase**.

---

## 2. Problema de Pesquisa

O aplicativo Android LaProBqi centraliza funcionalidades críticas de gestão laboratorial — controle de presença, estoque de reagentes, reserva de equipamentos e acesso a documentos técnicos. No entanto, sua dependência exclusiva à plataforma Android impõe barreiras de acesso: coordenadores que trabalham em desktops, usuários com dispositivos iOS e membros sem smartphone compatível ficam excluídos do sistema.

Nesse contexto, surge o seguinte problema:

> **Como portar as funcionalidades do aplicativo Android LaProBqi para uma plataforma web acessível e responsiva, reaproveitando a infraestrutura Firebase existente, sem regressão funcional e mantendo a segurança e os controles de acesso definidos?**

---

## 3. Justificativa

A modernização de ferramentas de gestão em ambientes acadêmicos é essencial para a produtividade e rastreabilidade das atividades laboratoriais. O LaProBqi já possui um backend robusto — Firebase Authentication e Cloud Firestore — que representa um investimento técnico reutilizável.

A construção de uma versão web traz os seguintes benefícios concretos:

- **Acesso universal**: qualquer dispositivo com navegador moderno pode utilizar o sistema, eliminando a barreira da plataforma Android.
- **Maior adoção por coordenadores**: funções administrativas (relatórios, aprovações) são mais naturalmente executadas em desktops.
- **Reaproveitamento do backend**: o mesmo projeto Firebase, as mesmas coleções Firestore e as mesmas Security Rules são reaproveitados, minimizando reescrita e risco de inconsistência de dados.
- **Manutenibilidade a longo prazo**: uma codebase TypeScript tipada, com separação clara de camadas, é mais fácil de evoluir e manter do que código Java Android sem ViewModel.
- **Contribuição científica e prática**: documenta e formaliza um processo de portabilidade mobile-para-web que pode servir de referência para outros projetos institucionais similares.

---

## 4. Objetivos

### 4.1 Objetivo Geral

Portar o aplicativo Android LaProBqi para uma aplicação web responsiva, utilizando **Next.js 14+** com **App Router**, **TypeScript** e **Firebase SDK para web**, conectada ao mesmo projeto Firebase em produção, preservando todas as funcionalidades existentes e os controles de acesso por perfil (Aluno / Coordenador).

### 4.2 Objetivos Específicos

1. **Levantar e documentar** todas as funcionalidades, regras de negócio e fluxos de navegação do aplicativo Android existente, servindo como especificação-base para a versão web.

2. **Definir e justificar a arquitetura web** — stack tecnológica, estrutura de pastas, padrão de camadas (Server Components, Client Components, Repository Layer) — adequada à escala e complexidade do sistema.

3. **Implementar o módulo de autenticação e controle de acesso**, incluindo login, cadastro com perfil Aluno/Coordenador, recuperação de senha e fluxo de aprovação de solicitações de coordenador.

4. **Implementar o módulo de gestão de equipamentos**, incluindo listagem com status em tempo real, reserva de equipamentos com validação de conflito de horário, controle de manutenção e histórico de reservas.

5. **Implementar o módulo de Check-In / Check-Out** com validação de geolocalização via `navigator.geolocation`, adaptando o raio de proximidade para as limitações de acurácia do browser em relação ao GPS nativo.

6. **Implementar o módulo de estoque de reagentes**, incluindo operações de entrada e saída, catálogo por categorias, alertas de validade e migração dos dados de alertas do SQLite local para o Firestore.

7. **Implementar o módulo de documentos técnicos** (POPs e Manuais), com configuração da URL da pasta Google Drive e exibição para os usuários.

8. **Implementar as funcionalidades exclusivas de Coordenador**: relatório de presenças com exportação CSV (via `Blob` no browser), aprovação/rejeição de solicitações de nível de acesso e painel de configurações do sistema.

9. **Garantir responsividade e fidelidade visual**, aplicando a identidade visual do LaProBqi (paleta de cores, tipografia, componentes) em uma interface adaptada para desktop, tablet e mobile.

10. **Implementar internacionalização (i18n)** em Português (Brasil) e Inglês, reaproveitando os strings já definidos no aplicativo Android.

11. **Avaliar a qualidade e usabilidade** da solução web por meio de testes com usuários reais do laboratório (alunos e coordenadores), utilizando métricas de usabilidade.

12. **Comparar sistematicamente** a versão web desenvolvida com a versão Android original, em termos de funcionalidades implementadas, decisões de portabilidade e limitações encontradas.

---

## 5. Stack Tecnológica Proposta

### 5.1 Visão Geral

| Camada | Tecnologia | Justificativa |
|---|---|---|
| Framework web | **Next.js 14+ (App Router)** | SSR/SSG/RSC nativos, roteamento por sistema de arquivos, suporte a Server Actions |
| Linguagem | **TypeScript 5+** | Tipagem estática elimina classes inteiras de bugs comuns em JS puro; melhora manutenibilidade |
| Autenticação | **Firebase Auth** (JS SDK v9+) | Mesmo projeto já em produção; suporte nativo a e-mail/senha e session cookies via Next.js |
| Banco de dados | **Cloud Firestore** (JS SDK v9+) | Mesmo projeto; listeners em tempo real substituem polling |
| Estilização | **Tailwind CSS 3+** | Utility-first agiliza consistência com a paleta definida; zero runtime CSS |
| Componentes UI | **shadcn/ui** | Componentes acessíveis (Radix UI) sem lock-in de biblioteca; completamente customizáveis |
| Gerenciamento de estado | **Zustand** | Leve, sem boilerplate; armazena sessão do usuário sem chamadas repetidas ao Firestore |
| Formulários | **React Hook Form + Zod** | Validação tipada e performática |
| i18n | **next-intl** | Integração nativa com App Router; importa strings estáticos como os do Android |
| Gráficos / Relatórios | **Recharts** | Componentes React nativos; suficiente para estatísticas de presença |
| Ícones | **Lucide React** | Biblioteca leve e bem mantida; ícones equivalentes aos usados no Android |
| Hosting | **Firebase Hosting** ou **Vercel** | Firebase Hosting reaproveita o projeto existente; Vercel oferece integração mais profunda com Next.js |
| Linting / Formatação | **ESLint + Prettier** | Padrão da indústria para projetos TS/React |

### 5.2 Arquitetura de Pastas (Next.js App Router)

```
src/
├── app/                        # Rotas (App Router)
│   ├── (auth)/                 # Grupo: Login, Cadastro
│   │   ├── login/page.tsx
│   │   └── register/page.tsx
│   ├── (dashboard)/            # Grupo protegido: requer autenticação
│   │   ├── layout.tsx          # Layout com sidebar/header
│   │   ├── page.tsx            # Menu inicial
│   │   ├── checkin/page.tsx
│   │   ├── documentos/page.tsx
│   │   ├── estoque/
│   │   ├── equipamentos/
│   │   ├── reservas/page.tsx
│   │   ├── relatorio/page.tsx  # [coord. only]
│   │   ├── solicitacoes/page.tsx# [coord. only]
│   │   └── configuracoes/page.tsx
│   ├── api/                    # Route Handlers (ex: geração de CSV)
│   └── layout.tsx              # Root layout (Providers, i18n)
│
├── components/
│   ├── ui/                     # shadcn/ui primitivos
│   ├── layout/                 # Header, Sidebar, PageWrapper
│   └── [feature]/              # Componentes por domínio
│
├── lib/
│   ├── firebase/
│   │   ├── config.ts           # initializeApp
│   │   ├── auth.ts             # helpers de autenticação
│   │   └── firestore.ts        # helpers de Firestore
│   ├── repositories/           # Mesma abstração do Android, em TS
│   │   ├── equipamentoRepository.ts
│   │   ├── reservaRepository.ts
│   │   ├── presencaRepository.ts
│   │   ├── produtoRepository.ts
│   │   ├── usuarioRepository.ts
│   │   └── documentosRepository.ts
│   └── utils/
│       ├── dateUtils.ts
│       ├── geolocation.ts      # navigator.geolocation wrapper
│       └── csvExport.ts        # Blob + URL.createObjectURL
│
├── store/
│   └── authStore.ts            # Zustand: usuário atual, nivelAcesso
│
├── hooks/
│   ├── useAuth.ts
│   ├── useEquipamentos.ts      # Firestore onSnapshot
│   └── useGeolocation.ts
│
├── types/
│   ├── models.ts               # Interfaces: Usuario, Equipamento, Reserva…
│   └── enums.ts                # StatusEquipamento, StatusReserva…
│
└── i18n/
    ├── pt-BR.json
    └── en.json
```

### 5.3 Padrão de Acesso a Dados

O padrão de repositório do Android é preservado, mas com `async/await` e tipos explícitos:

```typescript
// lib/repositories/reservaRepository.ts
export async function salvarReserva(reserva: NovaReserva): Promise<void> {
  const ref = doc(collection(db, "reservas"));
  await setDoc(ref, { ...reserva, id: ref.id, dataCriacao: serverTimestamp() });
}

export function observarEquipamentos(
  callback: (equipamentos: Equipamento[]) => void
): Unsubscribe {
  return onSnapshot(collection(db, "equipamentos"), (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Equipamento)));
  });
}
```

### 5.4 Controle de Acesso (Middleware Next.js)

A proteção de rotas é feita via `middleware.ts` na raiz do projeto, que verifica o cookie de sessão do Firebase Auth antes de renderizar qualquer página do grupo `(dashboard)`. As verificações de perfil `COORDENADOR` são feitas no servidor via Server Components, espelhando o `PermissionHelper` do Android.

### 5.5 Desafios de Portabilidade e Decisões

| Funcionalidade Android | Desafio na Web | Decisão |
|---|---|---|
| GPS nativo (FusedLocationProvider) | `navigator.geolocation` tem acurácia menor em desktops | Manter validação, mas exibir aviso informativo em desktops; não bloquear a ação |
| Criação de usuário Coordenador via Auth Admin | Client-side não pode criar usuários Firebase | Usar **Firebase Cloud Function** HTTP trigger acionada via Server Action do Next.js |
| SQLite local (alertas de validade, registros de uso) | Sem SQLite no browser | Migrar dados para Firestore; reescrever repositórios |
| Exportação CSV via FileProvider | FileProvider é Android-only | `Blob` + `URL.createObjectURL` + `<a download>` |
| SharedPreferences (idioma) | Sem SharedPreferences | `localStorage` ou cookie HTTP-only via Next.js |
| BackStack Android (botão voltar) | Browser tem histórico nativo | Roteamento Next.js com `router.back()` / links semânticos |

---

## 6. Metodologia

O trabalho adota uma abordagem de **desenvolvimento iterativo e incremental** organizada em quatro fases:

### Fase 1 — Levantamento e Análise (Mês 1–2)
- Análise completa do código-fonte Android.
- Documentação de todos os fluxos, regras de negócio e modelos de dados.
- Mapeamento das funcionalidades por perfil (Aluno / Coordenador).
- Definição final da arquitetura web e stack tecnológica.
- Configuração do ambiente de desenvolvimento e projeto Next.js base.

### Fase 2 — Desenvolvimento dos Módulos Core (Mês 2–4)
- Implementação da autenticação (login, cadastro, recuperação de senha, aprovação de coordenador).
- Implementação dos módulos de Equipamentos (listagem, detalhes, reserva, check-in/check-out de uso).
- Implementação do módulo de Estoque (entrada, saída, catálogo, alertas de validade).
- Implementação do módulo de Check-In / Check-Out no laboratório.

### Fase 3 — Módulos Secundários e Qualidade (Mês 4–5)
- Implementação de Documentos/POPs, Histórico de Reservas e Configurações.
- Implementação das funcionalidades exclusivas de Coordenador (relatório, aprovações).
- Internacionalização (PT-BR e EN).
- Responsividade e refinamento visual.
- Testes de funcionalidade por módulo.

### Fase 4 — Avaliação e Escrita (Mês 5–6)
- Testes de usabilidade com usuários reais do LaProBqi.
- Coleta e análise de métricas (SUS — System Usability Scale).
- Comparação sistematizada: web vs. Android (funcionalidades, limitações, decisões arquiteturais).
- Escrita e revisão do texto final do TCC.

---

## 7. Cronograma Previsto

| Mês | Atividade Principal |
|---|---|
| Maio / 2026 | Análise do app Android; documentação de requisitos; setup do projeto Next.js |
| Junho / 2026 | Autenticação, perfis de usuário, Cloud Function para aprovação de coordenador |
| Julho / 2026 | Módulo de Equipamentos (listagem, reserva, uso) e Histórico de Reservas |
| Agosto / 2026 | Módulo de Estoque e Check-In/Check-Out com geolocalização |
| Setembro / 2026 | Documentos/POPs, Relatório de Presenças, Aprovação de Solicitações, i18n |
| Outubro / 2026 | Testes de usabilidade, ajustes finais, comparação web vs. Android |
| Novembro / 2026 | Escrita e revisão do TCC; entrega |

---

## 8. Resultados Esperados

- Uma aplicação web funcional e acessível pelo browser, disponível em todos os dispositivos, que replique integralmente as funcionalidades do aplicativo Android LaProBqi.
- Um relatório comparativo formal entre as duas implementações (Android / Web), identificando ganhos, perdas e decisões técnicas necessárias no processo de portabilidade.
- Documentação técnica da arquitetura web, servindo como referência para portabilidade de outros aplicativos internos da UFV.
- Avaliação de usabilidade com dados quantitativos (SUS) que embasem conclusões sobre a experiência do usuário na versão web em comparação à mobile.

---

## 9. Referências Preliminares

- FIREBASE. *Firebase Documentation*. Google, 2024. Disponível em: https://firebase.google.com/docs
- NEXT.JS. *Next.js Documentation*. Vercel, 2024. Disponível em: https://nextjs.org/docs
- NIELSEN, J. *Usability Engineering*. Academic Press, 1993.
- BROOKE, J. SUS — A quick and dirty usability scale. *Usability Evaluation in Industry*, Taylor & Francis, 1996.
- FOWLER, M. *Patterns of Enterprise Application Architecture*. Addison-Wesley, 2002.
- OSMANI, A. *Learning JavaScript Design Patterns*. O'Reilly Media, 2023.
- PRESSMAN, R. S.; MAXIM, B. R. *Engenharia de Software: uma abordagem profissional*. 8. ed. McGraw-Hill, 2016.
- REACT. *React Documentation*. Meta Open Source, 2024. Disponível em: https://react.dev
- SHADCN. *shadcn/ui Documentation*. 2024. Disponível em: https://ui.shadcn.com
- TAILWIND CSS. *Tailwind CSS Documentation*. 2024. Disponível em: https://tailwindcss.com/docs

---

*Este documento é parte integrante do Trabalho de Conclusão de Curso submetido à Universidade Federal de Viçosa como requisito parcial para a obtenção do grau de Bacharel.*
