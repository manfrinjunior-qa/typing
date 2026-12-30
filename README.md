# Teclar

Plataforma web de treino de digitação por níveis. O **aluno** segue uma trilha de níveis e lições, com velocidade (PPM) e precisão medidas a cada toque. O **dono** cria e publica o conteúdo sem mexer em código.

- Requisitos e critérios de aceite: [`docs/spec.md`](docs/spec.md)
- Arquitetura e decisões: [`docs/plan.md`](docs/plan.md)
- Tarefas e estado de cada uma: [`docs/tasks.md`](docs/tasks.md)
- Contratos da API: [`docs/api.md`](docs/api.md)
- Roteiro de homologação: [`docs/homologacao.md`](docs/homologacao.md)

## Stack

Next.js 16 (App Router) · React 19 · TypeScript estrito · PostgreSQL + Prisma 7 · Zod · Argon2id · Vitest · Playwright + axe.

O motor de digitação ([`src/typing-engine`](src/typing-engine)) é um módulo puro usado no navegador (feedback a cada toque, sem rede) e no servidor (recalcula cada tentativa a partir do registro de toques, então números enviados pelo cliente nunca são confiados).

## Rodar localmente

Pré-requisito: **Node.js 20.19+** (testado com 24). Não é preciso Docker: o projeto sobe um PostgreSQL real a partir de binários do npm (`embedded-postgres`).

```bash
npm install
cp .env.example .env          # ajuste SEED_DONO_SENHA

npm run db                    # terminal 1: Postgres local em localhost:54329 (deixe aberto)

npm run db:deploy             # terminal 2: aplica as migrações
npm run seed -- --exemplo     # cria o DONO do .env, 6 níveis e lições de exemplo
npm run dev                   # http://localhost:3000
```

- Entre como dono com `SEED_DONO_EMAIL` / `SEED_DONO_SENHA` → `/admin`.
- Pratique sem conta em `/`: todas as lições publicadas ficam abertas. O progresso do aluno fica só no navegador dele (`src/lib/progressoLocal.ts`).
- Contas de aluno (`/cadastro` → `/painel`) só existem com `CADASTRO_ABERTO=true`.
- Sem `--exemplo`, a seed cria só o dono e os 6 níveis vazios (o conteúdo real vem do dono).
- Em desenvolvimento, o e-mail de recuperação de senha é impresso no terminal (`EMAIL_PROVIDER=console`).

Já tem um Postgres? Aponte `DATABASE_URL` para ele e pule o `npm run db`.

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` / `build` / `start` | Next.js em desenvolvimento / build de produção / servidor de produção |
| `npm run lint` · `npm run typecheck` | ESLint · `tsc --noEmit` |
| `npm test` | Testes de unidade (motor, teclado ABNT2, regras de desbloqueio, fila, datas) |
| `npm run test:integration` | Integração: chama os handlers reais contra um Postgres isolado (porta 54330, sobe sozinho) |
| `npm run test:e2e` | Playwright no Chromium + axe. Requer `CADASTRO_ABERTO=true` no servidor e o banco com `seed -- --exemplo` (os testes criam alunos nele); sobe `npm run start` se não houver servidor |
| `npm run db` · `db:deploy` · `db:migrate` | Postgres local · aplicar migrações · criar migração nova |
| `npm run seed [-- --exemplo]` | Seed idempotente |
| `npm run manutencao` | Limpeza: registro de toques com mais de 90 dias, sessões, tokens e limites vencidos |

Na primeira vez do E2E: `npx playwright install chromium`.

## Variáveis de ambiente

| Variável | Uso |
|---|---|
| `DATABASE_URL` | Conexão PostgreSQL (obrigatória) |
| `APP_URL` | URL pública: link de recuperação de senha e checagem de `Origin` (CSRF) |
| `CADASTRO_ABERTO` | `false` (padrão): lições abertas sem conta, login só do dono. `true`: também permite contas de aluno, com trilha e progresso (D-03) |
| `SEED_DONO_EMAIL`, `SEED_DONO_SENHA`, `SEED_DONO_NOME` | Primeiro DONO, criado pela seed (não existe tela pública para isso) |
| `EMAIL_PROVIDER` | `console` (dev) ou `resend` |
| `RESEND_API_KEY`, `EMAIL_FROM` | Envio real de e-mail (quando `resend`) |
| `LOG_LEVEL` | `debug` · `info` · `warn` · `error` (logs JSON, sem dados sensíveis) |

A aplicação recusa iniciar requisições com variáveis obrigatórias ausentes ou inválidas ([`src/lib/env.ts`](src/lib/env.ts)).

## Estrutura

```
app/                  rotas (App Router)
  (publico)/          entrar, cadastro, recuperar-senha, redefinir-senha
  (aluno)/            painel, resultado/[tentativaId]
  (pratica)/          licao/[id]            (aluno pratica; dono pré-visualiza)
  (dono)/admin/       visão geral, níveis, lições, alunos
  api/                rotas JSON (docs/api.md)
src/
  typing-engine/      motor puro: toques, métricas, reprodução, plausibilidade, estrelas
  keyboard/           mapa ABNT2, dedos, caracteres permitidos, variações
  server/             auth (sessão, Argon2id, RBAC), http (erros, CSRF), services, validation (Zod)
  components/         UI (prática, teclado virtual, formulários)
  lib/                env, logger, datas (fuso SP), fila offline de tentativas
prisma/               schema, migrações (índices parciais, CHECKs) e seed
tests/                unit · integration · e2e
```

## Produção

1. PostgreSQL gerenciado com backup diário; `DATABASE_URL` apontando para ele.
2. `npm ci && npm run db:deploy && npm run build && npm run start` (ou o equivalente na plataforma escolhida).
3. `npm run seed` uma vez para criar o DONO.
4. HTTPS obrigatório: o cookie de sessão sai com `Secure` e o HSTS é enviado quando `NODE_ENV=production`.
5. Atrás de proxy/CDN, garanta que `X-Forwarded-For` seja definido pela infraestrutura (o rate limit usa o IP).
6. Agende `npm run manutencao` uma vez por dia (retenção de 90 dias do registro de toques).
7. Configure `EMAIL_PROVIDER=resend`, `RESEND_API_KEY` e `EMAIL_FROM`: com `console`, nenhum e-mail é enviado em produção.
