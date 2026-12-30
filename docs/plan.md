# plan.md — Teclar: plano técnico

> **Versão:** 0.2 · **Data:** 03/11/2026
> **Base:** [`spec.md`](spec.md) v0.1 · **Tarefas:** [`tasks.md`](tasks.md)
> **Estado:** implementado (MVP). A seção 17 lista o que mudou em relação à proposta e o que foi medido. Hospedagem ainda não escolhida (D-07).

---

## 1. Resumo da solução

Uma **aplicação web monolítica** em TypeScript, com front-end e back-end no mesmo projeto, e banco **PostgreSQL**.

A parte mais sensível do produto é o **motor de digitação**. Ele será um **módulo puro em TypeScript**, sem dependência de interface, usado em dois lugares:
1. **No navegador**, para dar feedback a cada toque sem ida ao servidor (RNF-04).
2. **No servidor**, para **recalcular** o resultado a partir do registro de toques e impedir resultados forjados (RF-012).

Assim, uma única implementação, coberta por testes, define a regra de PPM, de precisão e de erros nos dois lados.

---

## 2. Arquitetura

### 2.1 Arquitetura atual
Não existe. É um projeto novo.

### 2.2 Arquitetura pretendida

```
┌──────────────────────── Navegador ────────────────────────┐
│  Páginas (aluno / dono)   ──►  Componentes de UI          │
│  Tela de prática          ──►  typing-engine (puro)       │
│  Fila local de envio (IndexedDB/localStorage)             │
└───────────────┬───────────────────────────────────────────┘
                │ HTTPS (JSON) + cookie de sessão
┌───────────────▼──────────── Servidor (Next.js) ───────────┐
│  Rotas de API  ─►  Validação (Zod)  ─►  Serviços          │
│                                         ├─ auth           │
│                                         ├─ conteudo       │
│                                         ├─ tentativas ─► typing-engine (mesmo código)
│                                         └─ progresso      │
│  Middleware: sessão, papel, rate limit, ID de requisição  │
└───────────────┬───────────────────────────────────────────┘
                │ Prisma
        ┌───────▼────────┐        ┌──────────────────────┐
        │  PostgreSQL    │        │ E-mail transacional  │
        └────────────────┘        └──────────────────────┘
```

### 2.3 Estrutura de pastas proposta

```
/
├─ app/                      # rotas (App Router)
│  ├─ (publico)/entrar, cadastro, recuperar-senha
│  ├─ (aluno)/painel, licao/[id], resultado/[tentativaId]
│  ├─ (dono)/admin/niveis, admin/licoes, admin/licoes/[id], admin/alunos
│  └─ api/...                # rotas de API (seção 7)
├─ src/
│  ├─ typing-engine/         # módulo puro, sem React (RF-010, RF-011, RF-012)
│  ├─ keyboard/              # mapa ABNT2, dedos, conjunto de caracteres permitido
│  ├─ server/
│  │  ├─ auth/               # sessão, hash, RBAC
│  │  ├─ services/           # conteudo, tentativas, progresso, alunos
│  │  ├─ validation/         # esquemas Zod
│  │  └─ db.ts               # cliente Prisma
│  ├─ components/            # UI reutilizável (botão, cartão, campo, teclado virtual)
│  └─ lib/                   # utilidades (datas no fuso SP, logger)
├─ prisma/schema.prisma, migrations/, seed.ts
├─ tests/ (unit, integration, e2e)
└─ docs/ spec.md, plan.md, tasks.md, imagens/
```

---

## 3. Decisões técnicas (com alternativas)

### ADR-01 — Monólito Next.js (TypeScript) em vez de SPA + API separada
| | Monólito Next.js | SPA React + API (NestJS/Express) | Laravel / Django |
|---|---|---|---|
| Complexidade de deploy | **1 serviço** | 2 serviços, CORS | 1 serviço |
| Compartilhar o motor entre cliente e servidor | **Direto (mesmo TS)** | Exige pacote compartilhado | **Impossível** sem reescrever em outra linguagem |
| Curva para equipe pequena | Baixa | Média | Depende da equipe |

**Escolha:** monólito Next.js. O motivo decisivo é usar **o mesmo código do motor** no cliente e no servidor (RF-012).
**Custo:** acoplamento entre front e back. Aceitável no tamanho atual.
**Reavaliar se:** surgir um app móvel nativo ou houver uma equipe de back-end separada.

### ADR-02 — PostgreSQL + Prisma
- Dados relacionais claros (níveis → lições → tentativas) e consultas agregadas no painel.
- Prisma dá migrações versionadas e tipos gerados.
- **Alternativa considerada:** MongoDB. Foi descartada porque o modelo é relacional e as regras de unicidade (ordem por nível) ficam mais simples com restrições SQL.

### ADR-03 — Autenticação com sessão em banco (Auth.js ou Lucia) em vez de JWT sem estado
- Permite encerrar sessões no servidor (logout real, troca de senha).
- Cookie `HttpOnly` evita o acesso via JavaScript.
- **Alternativa:** JWT em `localStorage`. Foi descartada porque fica exposto a XSS e não pode ser revogado.

### ADR-04 — Recalcular o resultado no servidor a partir do registro de toques
- **Alternativa:** confiar nos números enviados pelo cliente. Foi descartada porque basta editar a requisição para "passar de nível".
- **Custo:** o envio fica um pouco maior (estimativa: 2 a 8 KB por tentativa) e há processamento no servidor (linear no tamanho do texto, desprezível).

### ADR-05 — Sem filas, cache distribuído nem microserviços
Nada nos requisitos justifica isso. O rate limit começa **em memória ou em tabela do banco**. Se houver mais de uma instância, passa para um Redis gerenciado (decisão adiada, registrada como risco R-04).

### 3.1 Tecnologias e dependências
| Função | Escolha | Observação |
|---|---|---|
| Linguagem | TypeScript (strict) | RNF-10 |
| Framework web | Next.js (App Router) | ADR-01 |
| UI | React + CSS Modules ou Tailwind | Seguir os tokens visuais dos protótipos (seção 10) |
| Validação | Zod | Compartilhada entre cliente e servidor |
| ORM / BD | Prisma + PostgreSQL | ADR-02 |
| Autenticação | Auth.js (Credentials) ou Lucia | ADR-03 |
| Hash de senha | Argon2id (`@node-rs/argon2`) | RNF-01 |
| Testes | Vitest (unidade/integração), Playwright (E2E), axe-core (acessibilidade) | Seção 11 |
| E-mail | Resend, SES ou similar | Decisão na T050 |
| Hospedagem | Vercel, Render ou Railway + Postgres gerenciado | **Pendente (D-07)** |

---

## 4. Componentes e responsabilidades

| Módulo | Responsabilidade | Requisitos |
|---|---|---|
| `typing-engine` | Estado da digitação: aplicar toque, erros, backspace, métricas, pausa e fim; reproduzir um registro de toques | RF-010, RF-011, RF-012 |
| `keyboard` | Mapa ABNT2 (tecla → posição, dedo), conjunto de caracteres permitido e normalização | RF-005, RF-010 |
| `server/auth` | Cadastro, login, sessão, recuperação de senha, `requireRole()` | RF-001 – RF-003 |
| `server/services/conteudo` | CRUD de níveis e lições, publicação, versões, auditoria | RF-004 – RF-007, RF-015 |
| `server/services/tentativas` | Receber o registro, recalcular, aplicar plausibilidade, idempotência, estrelas | RF-012, RF-013 |
| `server/services/progresso` | Calcular disponibilidade de lições e níveis, estatísticas do painel e sequência de dias | RF-008, RF-009 |
| `server/services/alunos` | Listagem paginada para o dono | RF-014 |
| UI aluno | Painel, prática, resultado | RF-008, RF-010, RF-013 |
| UI dono | Níveis, lições (formulário da imagem 4), pré-visualização, alunos | RF-004 – RF-007, RF-014 |

---

## 5. Fluxos principais

### 5.1 Praticar uma lição
1. O aluno abre `/licao/[id]`. O servidor checa se a lição está disponível (RF-009) e devolve o texto (variação sorteada), as metas e as configurações.
2. O cliente cria o estado do motor e o cronômetro começa no primeiro toque.
3. Cada `keydown` vira `engine.apply(state, {t, key})` → a UI re-renderiza. Não há rede nessa etapa.
4. No fim (texto completo ou tempo esgotado), o cliente monta `{tentativaId (UUID), licaoId, variacao, registro[]}` e guarda na fila local.
5. O cliente faz `POST /api/tentativas`. O servidor valida a sessão, a disponibilidade e o rate limit, executa `engine.replay(texto, registro)`, aplica a plausibilidade e grava com `ON CONFLICT (id) DO NOTHING`.
6. A resposta traz as métricas oficiais, se aprovou, as estrelas e o que foi liberado. O cliente remove o item da fila e navega para o resultado.
7. Se houver falha de rede, a fila tenta de novo com espera crescente (1 s, 2 s, 4 s… até 60 s) e também quando a página é aberta novamente.

### 5.2 Dono publica uma lição
1. Formulário (imagem 4) → validação Zod no cliente.
2. `POST /api/admin/licoes` (rascunho) → validação Zod no servidor + conjunto de caracteres + ordem única → grava com `versao = 1` e registra auditoria.
3. `POST /api/admin/licoes/:id/publicar` → `status = PUBLICADA`.
4. Editar uma lição publicada incrementa `versao`. As tentativas guardam `licao_versao`, `texto_usado` e as metas (AC-011).

---

## 6. Modelagem de dados

### 6.1 Esquema (Prisma, resumido)

```prisma
enum Papel { ALUNO DONO }
enum TipoLicao { TECLAS PALAVRAS FRASES TEXTO_LIVRE DESAFIO_TEMPO }
enum StatusLicao { RASCUNHO PUBLICADA ARQUIVADA }

model Usuario {
  id            String   @id @default(uuid())
  nome          String
  email         String   @unique
  senhaHash     String
  papel         Papel    @default(ALUNO)
  criadoEm      DateTime @default(now())
  ultimoAcesso  DateTime?
  tentativas    Tentativa[]
}

model Nivel {
  id         String   @id @default(uuid())
  nome       String
  descricao  String?
  ordem      Int
  arquivadoEm DateTime?
  licoes     Licao[]
  // unicidade de ordem entre ativos: índice parcial via migração SQL
}

model Licao {
  id               String      @id @default(uuid())
  nivelId          String
  nivel            Nivel       @relation(fields: [nivelId], references: [id])
  titulo           String
  tipo             TipoLicao
  ordem            Int
  conteudo         String      // variações separadas por linha em branco
  teclasFoco       String[]
  metaPpm          Int
  metaPrecisao     Int
  tempoLimiteS     Int?
  exigeAnterior    Boolean     @default(true)
  mostraTeclado    Boolean     @default(true)
  permiteBackspace Boolean     @default(false)
  status           StatusLicao @default(RASCUNHO)
  versao           Int         @default(1)
  criadoEm         DateTime    @default(now())
  atualizadoEm     DateTime    @updatedAt
  tentativas       Tentativa[]
}

model Tentativa {
  id             String   @id            // UUID gerado no cliente (idempotência)
  usuarioId      String
  licaoId        String
  licaoVersao    Int
  textoUsado     String
  metaPpm        Int
  metaPrecisao   Int
  duracaoMs      Int
  toquesTotal    Int
  toquesCorretos Int
  erros          Int
  ppm            Decimal  @db.Decimal(6,2)
  precisao       Decimal  @db.Decimal(5,2)
  errosPorTecla  Json
  aprovada       Boolean
  estrelas       Int
  registroToques Json?    // apagável após 90 dias (P-10)
  criadoEm       DateTime @default(now())
  @@index([usuarioId, licaoId, criadoEm])
  @@index([usuarioId, criadoEm])
}

model AuditoriaConteudo {
  id        String   @id @default(uuid())
  usuarioId String
  entidade  String   // "Nivel" | "Licao"
  entidadeId String
  acao      String   // criar | editar | publicar | arquivar
  criadoEm  DateTime @default(now())
}
```

### 6.2 Índices e restrições adicionais (migração SQL)
- `CREATE UNIQUE INDEX ... ON "Nivel"(ordem) WHERE "arquivadoEm" IS NULL;`
- `CREATE UNIQUE INDEX ... ON "Licao"("nivelId", ordem) WHERE status <> 'ARQUIVADA';`
- `CHECK (metaPrecisao BETWEEN 0 AND 100)`, `CHECK (metaPpm BETWEEN 0 AND 200)`.

### 6.3 Progresso
No MVP, o progresso é **calculado por consulta** (`EXISTS` de tentativa aprovada por lição). A tabela `ProgressoLicao` só será criada se a medição mostrar lentidão (risco R-03). Isso evita inconsistência de cache.

### 6.4 Estratégia de migração
- Migrações versionadas pelo Prisma. Cada migração é revisada no PR e aplicada primeiro em homologação.
- Banco novo, sem dados legados. A **seed** cria o primeiro DONO (via variável de ambiente) e, opcionalmente, os 6 níveis de exemplo **sem conteúdo**. O conteúdo das lições virá do dono (spec 10.4).

---

## 7. Contratos de API

Todas as rotas recebem e retornam JSON e usam cookie de sessão. Os erros seguem um formato único:
`{ "erro": { "codigo": "VALIDACAO", "mensagem": "…", "campos": { "titulo": "…" } } }` — sem stack trace.

| Método e rota | Papel | Descrição | Respostas |
|---|---|---|---|
| `POST /api/auth/cadastro` | público | RF-001 | 201, 400, 429 |
| `POST /api/auth/entrar` | público | RF-002 | 200, 401, 429 |
| `POST /api/auth/sair` | autenticado | RF-002 | 204 |
| `POST /api/auth/recuperar` | público | Envia o link (sempre 202) | 202, 429 |
| `POST /api/auth/redefinir` | público | Token + nova senha | 204, 400 |
| `GET /api/aluno/trilha` | ALUNO | Níveis, lições e estados | 200 |
| `GET /api/aluno/resumo` | ALUNO | Estatísticas do painel | 200 |
| `GET /api/licoes/:id/iniciar` | ALUNO / DONO | Texto sorteado, metas e configurações (somente se disponível) | 200, 403, 404 |
| `POST /api/tentativas` | ALUNO | RF-012 | 201, 200 (repetida), 403, 422, 429 |
| `GET /api/tentativas/:id` | ALUNO (dono da tentativa) | Dados do resultado | 200, 404 |
| `GET /api/licoes/:id/historico` | ALUNO | Últimas 10 tentativas na lição | 200 |
| `GET/POST /api/admin/niveis` | DONO | Listar e criar | 200, 201, 400 |
| `PATCH /api/admin/niveis/:id` | DONO | Editar, reordenar, arquivar | 200, 400, 404 |
| `GET/POST /api/admin/licoes` | DONO | Listar (filtro por nível/status) e criar | 200, 201, 400, 409 |
| `GET/PATCH /api/admin/licoes/:id` | DONO | Ler e editar | 200, 400, 404, 409 |
| `POST /api/admin/licoes/:id/publicar` · `/arquivar` · `/duplicar` | DONO | Mudar estado | 200, 404 |
| `GET /api/admin/alunos?busca=&pagina=` | DONO | RF-014 | 200 |

**Corpo de `POST /api/tentativas`:**
```json
{
  "id": "2f0c…-uuid",
  "licaoId": "…",
  "variacao": 0,
  "registro": [[0,"a"],[142," "],[301,"v"],[455,"a"]]
}
```
Cada item do registro é `[ms desde o primeiro toque, tecla]`. Teclas especiais usam nomes curtos (`"Backspace"`). Limite de tamanho: 64 KB.

---

## 8. Motor de digitação (`typing-engine`)

### 8.1 Interface
```ts
type Config = { texto: string; permiteBackspace: boolean; tempoLimiteMs?: number; ciclico?: boolean };
type Toque  = { t: number; key: string };
type Estado = { pos: number; marcas: ('ok'|'erro'|null)[]; toquesTotal: number;
                toquesCorretos: number; erros: number; errosPorTecla: Record<string, number>;
                inicio?: number; fim?: number; pausadoMs: number };

criar(config): Estado
aplicar(estado, toque, config): Estado          // puro, sem efeitos colaterais
metricas(estado, agoraMs): { ppm, precisao, erros, duracaoMs }
reproduzir(config, registro: Toque[]): Estado    // usado no servidor
plausivel(registro): { ok: boolean; motivo?: string }
estrelas(ppm, precisao, metaPpm, metaPrecisao): 0|1|2|3
```

### 8.2 Regras implementadas
As fórmulas e regras P-01, P-02, P-04 e P-06 de `spec.md` ficam **num só lugar**, com constantes nomeadas. Assim, uma premissa que mudar exige alterar apenas uma linha.

### 8.3 Conjunto de caracteres permitido
Letras `a–z`, `A–Z`, `ç`, `Ç`, vogais acentuadas do português (á à â ã é ê í ó ô õ ú ü e suas maiúsculas), dígitos, espaço e `.,;:!?-'"()/@#$%&*+=_[]{}<>\|~^´`\``. A quebra de linha dentro de uma variação é convertida em espaço.

> Acentos exigem tecla morta no ABNT2 (´ + a = á). O motor trata o **caractere composto final** recebido em `KeyboardEvent.key` e ignora os eventos `Dead`. **Risco R-02:** o comportamento varia entre sistemas operacionais. Isso precisa de teste manual em Windows, macOS e Linux.

---

## 9. Segurança

| Ameaça (OWASP) | Medida |
|---|---|
| A01 Controle de acesso quebrado | `requireRole()` em toda rota de administração; consultas filtradas por `session.userId`; testes de autorização dedicados (T061) |
| A02 Falhas criptográficas | Argon2id; HTTPS; tokens de recuperação guardados como hash |
| A03 Injeção | Prisma com consultas parametrizadas; Zod em toda entrada |
| A03 XSS | Conteúdo de lição sempre renderizado como texto; sem `dangerouslySetInnerHTML`; cabeçalho CSP |
| A04 Design inseguro | Recálculo no servidor (ADR-04); plausibilidade; idempotência |
| A05 Configuração | Cabeçalhos de segurança (CSP, HSTS, X-Content-Type-Options); segredos em variáveis de ambiente |
| A06 Componentes vulneráveis | `npm audit` / Dependabot na CI |
| A07 Autenticação | Rate limit no login e na recuperação; mensagens genéricas; sessão revogada ao trocar a senha |
| A09 Logs | Auditoria de conteúdo; logs sem dados sensíveis |
| CSRF | Cookie `SameSite=Lax` + verificação de `Origin` nas mutações |

---

## 10. Front-end

- **Identidade visual:** usar os protótipos (spec, seção 11) como referência. Tokens iniciais: fundo `#F4F6FA`, superfície `#FFFFFF`, texto `#111827`, texto secundário `#4B5563`, primária `#2B50E8`, sucesso `#137A4B`, erro `#B23A0B` / `#FFE1D2`, foco da lição `#F1EDFF`. Fontes: Space Grotesk (títulos), Inter (texto), JetBrains Mono (texto da lição). **Fica aberto para substituição por identidade definitiva** (spec 10.4).
- **Componentes base:** Botao, Campo, Selecao, Cartao, Etiqueta, BarraProgresso, TecladoVirtual, TextoLicao, CartaoNivel.
- **Estados obrigatórios** em todas as telas com dados: carregando, vazio, erro e sucesso.
- **Prática:** a captura de teclado fica restrita à área da lição, que tem foco ao abrir a tela (não é um ouvinte global sem controle). `preventDefault` só para as teclas tratadas; os atalhos do navegador continuam funcionando.
- **Acessibilidade:** rótulos, foco visível, contraste já verificado nos protótipos, região `aria-live="polite"` para o resultado.

---

## 11. Estratégia de testes

| Nível | Ferramenta | Cobertura alvo (comportamentos) |
|---|---|---|
| Unidade | Vitest | `typing-engine` inteiro (AC-013 a AC-018, AC-026), validações Zod, cálculo de sequência de dias (AC-028), regras de desbloqueio (AC-023, AC-024) |
| Integração | Vitest + Postgres de teste (Docker) | Serviços com banco real: tentativas (AC-019 a AC-021), conteúdo (AC-006 a AC-011), paginação (AC-029) |
| Autorização | Vitest (API) | Matriz papel × rota (AC-004, AC-005, AC-025) |
| E2E | Playwright | Cadastro → praticar → resultado → desbloqueio; dono cria e publica uma lição e o aluno a vê; rede cai durante o envio (AC-022) |
| Acessibilidade | axe-core no Playwright + checagem manual com teclado | AC-030 |
| Manual | Roteiro | Teclas mortas e acentos em 3 sistemas (R-02); dispositivo de toque (AC-031) |

**Regressão:** toda a suíte roda na CI a cada PR; o merge fica bloqueado se algo falhar.
**Testes de propriedade** no motor: para qualquer texto e sequência de toques, `0 ≤ precisão ≤ 100` e `toquesCorretos ≤ toquesTotal`.

---

## 12. Erros e logs
- Tratador central de erros nas rotas de API: mapeia erros de domínio para códigos HTTP e registra o erro com o ID da requisição. Ao cliente vai só a mensagem pública.
- Logs em JSON (pino). Campos: `reqId`, `rota`, `status`, `duracaoMs` e `usuarioId` quando houver. Nunca senha, token nem registro de toques.
- Rastreamento de erros (ex.: Sentry) no front e no back, a confirmar.

---

## 13. Build, deploy e rollback
- **CI (GitHub Actions):** instalar → lint → checagem de tipos → testes de unidade e integração (Postgres em serviço) → build → E2E.
- **Ambientes:** `homologação` (cada merge na `main`) e `produção` (tag de release, com aprovação manual).
- **Migrações:** `prisma migrate deploy` antes de subir a nova versão. Migrações destrutivas exigem aprovação explícita e backup prévio.
- **Rollback:** voltar a versão da aplicação pela plataforma. As migrações são escritas de forma **compatível com a versão anterior** (expandir → migrar → contrair) para que o rollback da aplicação não exija rollback do banco.
- **Backups:** diários, pelo provedor do Postgres (RNF-09).

---

## 14. Riscos e mitigação

| ID | Risco | Impacto | Mitigação |
|---|---|---|---|
| R-01 | Decisões D-01 (menores) e D-06 (multi-escola) mudarem o modelo | Alto | Resolver antes da T014; o modelo atual permite adicionar `escolaId` com uma migração expansiva |
| R-02 | Acentos e teclas mortas se comportarem diferente por sistema e navegador | Médio | Usar o caractere final de `KeyboardEvent.key`; teste manual em 3 sistemas (T064) |
| R-03 | Consulta de progresso ficar lenta com muitas tentativas | Baixo/Médio | Índices da seção 6.1; medir; criar `ProgressoLicao` só se necessário |
| R-04 | Rate limit em memória não funcionar com várias instâncias | Médio | Começar com tabela no Postgres; Redis gerenciado se escalar |
| R-05 | Fraude por bot que imita intervalos humanos | Baixo no MVP (sem ranking) | Plausibilidade + limite de envios; reavaliar antes de qualquer ranking |
| R-06 | Conteúdo das lições não estar pronto no lançamento | Alto para o negócio | Tela do dono pronta cedo (fase 4) para o conteúdo ser escrito em paralelo |

---

## 15. Compatibilidade
É um sistema novo, então não há funcionalidades existentes a preservar. As tentativas antigas ficam estáveis porque cada uma guarda uma cópia do texto e das metas (AC-011).

---

## 16. Critérios para considerar o MVP concluído
1. Todos os RF com prioridade **M** implementados e seus AC verificados com teste automatizado ou roteiro manual registrado.
2. Suíte da CI verde na versão candidata.
3. Teste de autorização cobrindo todas as rotas `/api/admin/*` e `/api/tentativas`.
4. Verificação axe sem violações sérias ou críticas nas telas principais.
5. Roteiro manual de acentos executado nos 3 sistemas, com resultado registrado.
6. `spec.md`, `plan.md` e `tasks.md` refletindo o estado real.
7. Decisões D-01, D-03 e D-07 resolvidas, ou registradas como aceitas para o lançamento.

---

## 17. Registro da implementação (v0.2)

### 17.1 Versões
Next.js 16.4 · React 19.3 · TypeScript 6 (strict + `noUncheckedIndexedAccess`) · Prisma 7.10 com `@prisma/adapter-pg` · PostgreSQL 18 · Zod 4 · Vitest 5 · Playwright + axe-core.

### 17.2 Mudanças em relação à proposta
| Item | Proposta | Implementado | Motivo |
|---|---|---|---|
| ADR-03 Autenticação | Auth.js ou Lucia | Sessão própria: token aleatório de 256 bits no cookie, **SHA-256 do token** na tabela `Sessao`, validade deslizante de 30 dias | Lucia foi descontinuado; Auth.js Credentials não usa sessão em banco. A solução tem ~100 linhas, revogação real e é coberta por testes |
| Middleware | `middleware.ts` com CSRF e cabeçalhos | `proxy.ts` (nome novo no Next 16) só redireciona quem não tem cookie. CSRF (checagem de `Origin`) fica no envoltório `rota()` de cada handler; cabeçalhos em `next.config.ts` | A proteção fica junto do handler e é testada chamando o handler direto |
| Rate limit | memória ou tabela | Tabela `RateLimit` com upsert atômico (janela fixa) | Funciona com várias instâncias desde o início (mitiga R-04) |
| Logger | pino | Logger JSON próprio (`src/lib/logger.ts`) que mascara chaves sensíveis | Sem dependência extra para ~30 linhas |
| Banco local | Docker | `embedded-postgres` (binários oficiais via npm), portas 54329 (dev) e 54330 (testes) | Ambiente sem Docker; mantém paridade com produção (Postgres real, não SQLite) |
| Reordenação | PATCH com ordem | Mover para posição ocupada **troca** os dois itens em transação | Evita estado intermediário inválido com o índice parcial único |
| Interface de `Estado` do motor | `pausadoMs` no estado | O registro já vem em tempo ativo; o motor não conhece pausas | Replay idêntico no servidor, sem informação extra |
| Envio da tentativa | — | Campo opcional `versao`; 409 se a lição mudou durante a prática | Evita replay contra texto diferente do praticado |

### 17.3 Verificação
| Suíte | Resultado |
|---|---|
| Unidade (`npm test`) | 76 testes: motor (incl. propriedades com fast-check), teclado ABNT2, desbloqueio, sequência de dias, fila offline, e-mail |
| Integração (`npm run test:integration`) | 95 testes contra Postgres real, incluindo a matriz papel × rota (T061) com 49 casos e a retenção de 90 dias |
| E2E (`npm run test:e2e`) | 13 testes no Chromium: fluxo principal, AC-013–016, AC-022 (rede derrubada), AC-031, pré-visualização e teste do dono, CSP com nonce, axe sem violações sérias/críticas, AC-030, desempenho |
| `npm audit --omit=dev` | 0 vulnerabilidades (30/12/2026), também sem `--omit=dev`. `overrides` no `package.json` força `effect` e `mysql2` corrigidos, trazidos pelo Prisma 7; remover quando o Prisma os atualizar |

### 17.4 Desempenho medido (T065, RNF-04)
Texto de 2.000 caracteres, 300 toques reais no Chromium headless, medidos pela Event Timing API:
- **Processamento por toque** (handlers + render do React): p50 1,3 ms · p95 2,0 ms · máx 3,5 ms.
- **Do toque até o quadro pintado:** p50 24 ms · p95 32 ms · máx 40 ms, ou seja, 1 a 2 quadros a 60 Hz.

O trabalho por toque cabe com folga em um quadro, mas a meta "feedback no mesmo quadro" **não foi demonstrada** no headless, onde a apresentação fica alinhada ao vsync. Próximo passo: medir em hardware real (T065 continua no roteiro manual). Se confirmar, a otimização candidata é renderizar só as linhas visíveis do texto em vez dos 2.000 `<span>`.

### 17.5 Pendências técnicas conhecidas
- **CSP:** `script-src` usa nonce por requisição (`proxy.ts`), por isso todas as páginas são dinâmicas. `style-src` mantém `'unsafe-inline'` por causa dos atributos `style` do React.
- **IP do rate limit** vem de `X-Forwarded-For`: a hospedagem precisa sobrescrever esse cabeçalho, ou ele pode ser forjado.
- **Retenção de `registroToques` (P-10, 90 dias)** e limpeza de `RateLimit`/sessões vencidas: `npm run manutencao` faz tudo; falta agendar uma execução diária na hospedagem escolhida.
- **E-mail:** Resend implementado atrás de `EMAIL_PROVIDER`; fornecedor ainda não escolhido (T050).
- **Acentos com tecla morta:** testados por simulação de `KeyboardEvent.key`; o roteiro manual em Windows/macOS/Linux (T064) continua pendente.

## 18. Módulo de Músicas

Especificação: [`spec-musicas.md`](spec-musicas.md) (RF-016 a RF-029, AC-032 a AC-055).

### 18.1 Escopo desta entrega
Entra tudo o que não depende de arquivos de mídia. Áudio, capa, sincronização e o modo "Seguir a música" (RF-019, RF-027, RNF-M1, M2, M3 e M5) **aguardam a DM-03** e a escolha do armazenamento. Enquanto isso, toda música se comporta como "sem áudio": só "No meu tempo" (AC-038).

A especificação supõe alunos com conta, e a plataforma está aberta, sem contas (`CADASTRO_ABERTO=false`). Os dois casos são atendidos:

| | Visitante (padrão atual) | Conta de aluno (`CADASTRO_ABERTO=true`) |
|---|---|---|
| Resultado | calculado e guardado no navegador | recalculado e gravado no servidor (ADR-04) |
| Continuar de onde parou | navegador | tabela `ProgressoMusica` |
| "Liberar a partir de" | aplicado no cartão do menu, pelo progresso local | aplicado também no servidor (403) |

### 18.2 Componentes
| Componente | Responsabilidade |
|---|---|
| `src/typing-engine/sessao-musica.ts` | Módulo puro: linhas, etapas (original, tradução), modos, refrão, sem acento, métricas por etapa e replay. Usa `aplicar`, `calcularPpm`, `calcularPrecisao`, `aprovou` e `estrelas` do motor; não tem fórmula própria |
| `src/lib/musica.ts` | Gêneros, rótulos e limites usados no navegador e no servidor |
| `src/server/validation/musica.ts` | Esquema Zod do cadastro, regras de publicação e corpo da tentativa |
| `src/server/services/musicas.ts` | Cadastro, posicionamento, estados, direitos e auditoria |
| `src/server/services/praticaMusica.ts` | Menu, acesso, progresso e tentativa |
| `FormMusica`, `MenuMusicas`, `PraticaMusica`, `ResultadoMusica` | Telas |
| `server/storage`, `PlayerSincronizado` | Não criados: aguardam a DM-03 |

### 18.3 Decisões
- **Uma música, um cadastro (RF-017).** Na trilha, a música é uma `Licao` do tipo `MUSICA` com `musicaId`, criada e mantida pelo cadastro da música: título, metas e status são copiados dela. Tirar a música da trilha arquiva a lição, para não perder histórico. As ações de conteúdo na lista de lições levam ao cadastro da música.
- **Progresso compartilhado (PM-01).** A tentativa guarda `musicaId` e, se a música estiver na trilha, também `licaoId`. Quando uma música entra na trilha depois, as tentativas antigas são ligadas à lição. `Tentativa.licaoId` passou a aceitar nulo por isso.
- **Continuar guarda os toques das linhas concluídas**, não só o número da linha. Assim o resultado cobre a música inteira, e ninguém é aprovado digitando só a última linha.
- **Sem acento (RF-018)** é resolvido antes do motor: a tecla sem acento vira a esperada. Vale para a letra e para a tradução.
- **Metas em duas precisões (PM-03):** aprovação e estrelas usam a menor das duas.
- **O modo bilíngue escolhido** fica no navegador, também para quem tem conta.

### 18.4 API
Rotas em [`api.md`](api.md), seções "Músicas".

### 18.5 Dados
Migração `20261230200000_musicas`: tabelas `Musica`, `MusicaLinha`, `MusicaVocabulo` e `ProgressoMusica`; tipo `MUSICA`; colunas opcionais em `Licao` e `Tentativa`; `Tentativa.licaoId` aceita nulo. Não apaga nem converte dados. Os campos de áudio, capa e tempo por linha entram numa segunda migração, com a DM-03.

### 18.6 Riscos
| Risco | Situação |
|---|---|
| Direitos autorais das letras (DM-02) | Publicar exige a confirmação do dono, registrada com autor e data. A confirmação não substitui a licença |
| Custo e licença do áudio (DM-03) | Em aberto; por isso o áudio não foi implementado |
| Progresso só no navegador | Trocar de computador ou limpar os dados zera o progresso do visitante |

### 18.7 Verificação (30/12/2026)
| Critérios | Onde são testados | Situação |
|---|---|---|
| AC-032, 034, 035, 036, 039, 040, 041 (menu e trilha), 051, 052 | `tests/integration/musicas.test.ts` | passam |
| AC-033, 045, 046, 047 | `tests/unit/musica.test.ts` | passam |
| AC-038, 042, 043, 048, 049, 050, 054, 055 (`lang="en"`) | `tests/e2e/musicas.spec.ts` | passam |
| AC-037, 044, 053 e o link do áudio na AC-041 | — | não implementados: dependem do áudio (DM-03) |
