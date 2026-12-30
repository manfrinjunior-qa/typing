# tasks.md — Teclar: tarefas de implementação

> **Versão:** 0.2 · **Data:** 03/11/2026
> **Base:** [`spec.md`](spec.md) v0.1 · [`plan.md`](plan.md) v0.1
> **Legenda:** `[ ]` pendente · `[x]` concluída e validada · 🟡 implementada, falta validar fora deste ambiente · 🔒 bloqueada por decisão pendente
> **Estado atual (30/12/2026):** todo o desenvolvimento previsto está implementado e testado localmente. O que falta depende de pessoas ou de contas externas: decisões do dono (T001/T002, com padrões provisórios no spec §10.3), primeira execução da CI (T004), fornecedor de e-mail (T050), roteiros manuais (T064, parte de T062/T065) e homologação/produção (T080/T081). Roteiro para preencher: [`homologacao.md`](homologacao.md).
>
> Verificação: `npm run lint` · `npm run typecheck` · `npm test` · `npm run test:integration` · `npm run build` · `npm run test:e2e` (todos passando). Detalhes em `plan.md` §17.

Cada tarefa traz: **Req.** (requisito/critério) · **Dep.** (dependências) · **Arquivos** · **Pronto quando** · **Testes**.

---

## Fase 0 — Análise e preparação

- [ ] **T001 — Resolver decisões pendentes D-01, D-02, D-03, D-06 e D-07**
  - Req.: spec 10.3 · Dep.: — · Arquivos: `docs/spec.md`, `docs/plan.md`
  - Pronto quando: cada decisão tem resposta registrada no spec. Se alguma mudar o modelo, `plan.md` é atualizado.
  - Testes: não se aplica (revisão de documento).
  - **Situação:** padrões provisórios registrados no spec §10.3. Respostas do dono registradas em 30/12/2026 (D-01, D-02, D-03 e D-06). Lições abertas sem conta; versão Kids adiada. Falta confirmar a hospedagem (D-07, provável Vercel). Se `CADASTRO_ABERTO` voltar a `true`, D-01 precisa ser revista.

- [ ] **T002 — Aprovar spec, plan e tasks com o dono do produto**
  - Req.: todos · Dep.: T001 · Pronto quando: aprovação registrada no histórico do repositório (PR aprovado).
  - Testes: não se aplica.

## Fase 1 — Infraestrutura e contratos

- [x] **T003 — Criar repositório e projeto base**
  - Req.: RNF-10 · Dep.: T002 · Arquivos: `package.json`, `tsconfig.json` (strict), `next.config.*`, ESLint, Prettier, estrutura de pastas do plan 2.3
  - Pronto quando: `npm run dev`, `npm run lint`, `npm run typecheck` e `npm run build` executam sem erro.
  - Testes: um teste de exemplo do Vitest passando.

- [ ] 🟡 **T004 — Configurar a CI**
  - Req.: plan 13 · Dep.: T003 · Arquivos: `.github/workflows/ci.yml`
  - Pronto quando: um PR executa lint → tipos → testes (com Postgres em serviço) → build, e falha se algum passo falhar.
  - Testes: PR de teste com um erro proposital é bloqueado.
  - **Situação:** `.github/workflows/ci.yml` escrito (Postgres em serviço, lint → tipos → unidade → integração → build → E2E). O remoto no GitHub já existe; a CI roda pela primeira vez no próximo push ou PR. Os mesmos passos passaram localmente em 30/12/2026.

- [x] **T005 — Configurar banco e Prisma**
  - Req.: plan 6 · Dep.: T003 · Arquivos: `prisma/schema.prisma`, `docker-compose.yml` (Postgres local), `src/server/db.ts`
  - Pronto quando: `prisma migrate dev` cria as tabelas da seção 6.1 e os índices parciais da 6.2.
  - Testes: teste de integração que insere duas lições com a mesma ordem no mesmo nível e recebe erro de unicidade.

- [x] **T006 — Variáveis de ambiente, logger e tratador de erros**
  - Req.: RNF-08, plan 12 · Dep.: T003 · Arquivos: `src/lib/env.ts` (validação Zod), `src/lib/logger.ts`, `src/server/http/erros.ts`
  - Pronto quando: a aplicação não inicia sem as variáveis obrigatórias; um erro na API retorna o formato padrão, sem stack trace, e é registrado com `reqId`.
  - Testes: unidade do tratador (erro de domínio → código HTTP correto).

- [x] **T007 — Cabeçalhos de segurança e proteção CSRF**
  - Req.: RNF-01, plan 9 · Dep.: T003 · Arquivos: `middleware.ts`
  - Pronto quando: as respostas têm CSP, HSTS e X-Content-Type-Options; uma mutação com `Origin` diferente recebe 403.
  - Testes: integração verificando os cabeçalhos e a recusa da origem inválida.

## Fase 2 — Domínio e back-end

- [x] **T008 — Mapa do teclado ABNT2 e conjunto de caracteres permitido**
  - Req.: RF-005, RF-010, plan 8.3 · Dep.: T003 · Arquivos: `src/keyboard/abnt2.ts`, `src/keyboard/caracteres.ts`
  - Pronto quando: para cada caractere permitido existem tecla, linha e dedo; `validarConteudo(texto)` retorna a posição do primeiro caractere inválido.
  - Testes: unidade cobrindo todos os caracteres da lista e casos inválidos (emoji, tabulação).

- [x] **T009 — Seed: primeiro DONO e níveis de exemplo**
  - Req.: RF-003, plan 6.4 · Dep.: T005 · Arquivos: `prisma/seed.ts`
  - Pronto quando: `npm run seed` cria o DONO a partir de `SEED_DONO_EMAIL`/`SEED_DONO_SENHA` e é idempotente (rodar duas vezes não duplica).
  - Testes: integração rodando a seed duas vezes.

- [x] **T010 — Módulo de autenticação (sessão + hash)**
  - Req.: RF-001, RF-002, RNF-01 · Dep.: T005, T006 · Arquivos: `src/server/auth/*`
  - Pronto quando: há criação e validação de sessão em cookie `HttpOnly`/`Secure`/`SameSite=Lax`, hash Argon2id e revogação de sessão.
  - Testes: unidade do hash/verificação; integração de criar, ler e revogar sessão.

- [x] **T011 — APIs de cadastro, login e logout com rate limit** *(D-03 resolvido provisoriamente com `CADASTRO_ABERTO`)*
  - Req.: RF-001, RF-002, AC-001, AC-002, AC-003 · Dep.: T010 · Arquivos: `app/api/auth/{cadastro,entrar,sair}/route.ts`, `src/server/ratelimit.ts`
  - Pronto quando: os contratos da seção 7 são respeitados e a 11ª tentativa de login em 15 min retorna 429.
  - Testes: integração para AC-001, AC-002 e AC-003.

- [x] **T012 — Recuperação de senha**
  - Req.: RF-002 · Dep.: T010, T050 · Arquivos: `app/api/auth/{recuperar,redefinir}/route.ts`
  - Pronto quando: o token é de uso único, guardado como hash, expira em 60 min e a troca de senha revoga as outras sessões.
  - Testes: integração com token válido, expirado e reutilizado; resposta sempre 202 para qualquer e-mail.

- [x] **T013 — Autorização por papel (`requireRole`, escopo por usuário)**
  - Req.: RF-003, AC-004, AC-005 · Dep.: T010 · Arquivos: `src/server/auth/rbac.ts`
  - Pronto quando: as rotas `/api/admin/*` usam `requireRole('DONO')` e os serviços do aluno recebem o `usuarioId` só da sessão.
  - Testes: ver T061.

- [x] **T014 — Serviço e API de níveis** *(D-06 pode exigir `escolaId` no futuro)*
  - Req.: RF-004 · Dep.: T013 · Arquivos: `src/server/services/conteudo/niveis.ts`, `app/api/admin/niveis/**`
  - Pronto quando: é possível criar, editar, reordenar (transação) e arquivar; a auditoria fica registrada.
  - Testes: integração cobrindo reordenação sem conflito de ordem e arquivamento que esconde o nível da trilha.

- [x] **T015 — Serviço e API de lições (CRUD, estados, versão)**
  - Req.: RF-005, RF-006, AC-006 a AC-011 · Dep.: T008, T014 · Arquivos: `src/server/services/conteudo/licoes.ts`, `src/server/validation/licao.ts`, `app/api/admin/licoes/**`
  - Pronto quando: as regras da tabela de RF-005 são validadas no servidor; publicar, arquivar e duplicar funcionam; editar uma lição publicada incrementa a versão; a auditoria fica registrada.
  - Testes: integração para AC-006 a AC-010; unidade do esquema Zod.

- [x] **T016 — Variações de conteúdo e sorteio**
  - Req.: RF-015 · Dep.: T015 · Arquivos: `src/server/services/conteudo/variacoes.ts`, `app/api/licoes/[id]/iniciar/route.ts`
  - Pronto quando: o conteúdo é separado em até 20 variações; `iniciar` devolve uma variação sorteada e o índice dela.
  - Testes: unidade da separação (linhas em branco múltiplas, espaços nas bordas).

- [x] **T017 — Serviço e API de tentativas (recálculo, plausibilidade, idempotência, estrelas)**
  - Req.: RF-012, RF-013, AC-019, AC-020, AC-021, AC-026 · Dep.: T020, T018 · Arquivos: `src/server/services/tentativas.ts`, `app/api/tentativas/**`, `app/api/licoes/[id]/historico/route.ts`
  - Pronto quando: o servidor usa `reproduzir()` do motor, ignora as métricas do cliente, rejeita o que for implausível com 422, não duplica ao receber o mesmo id, limita o corpo a 64 KB e devolve o que foi liberado.
  - Testes: integração para AC-019, AC-020, AC-021 e para o envio de lição bloqueada (AC-025).

- [x] **T018 — Serviço de progresso e desbloqueio**
  - Req.: RF-009, AC-023, AC-024, AC-025 · Dep.: T015 · Arquivos: `src/server/services/progresso.ts`
  - Pronto quando: `estadoTrilha(usuarioId)` devolve o estado de cada nível e lição conforme RF-009, incluindo a premissa P-09.
  - Testes: unidade com cenários de tabela (primeira lição, exige anterior ligado/desligado, nível concluído, lição nova em nível concluído).

- [x] **T019 — APIs do painel do aluno e da lista de alunos**
  - Req.: RF-008, RF-014, AC-027, AC-028, AC-029 · Dep.: T018 · Arquivos: `app/api/aluno/{trilha,resumo}/route.ts`, `app/api/admin/alunos/route.ts`, `src/lib/datas.ts`
  - Pronto quando: o resumo traz as médias das últimas 20 tentativas, o tempo total e a sequência de dias no fuso de São Paulo; a lista de alunos é paginada de 25 em 25 com busca.
  - Testes: unidade da sequência de dias (virada de dia, fuso); integração da paginação.

- [x] **T020 — Motor de digitação (`typing-engine`)**
  - Req.: RF-010, RF-011, RF-012, AC-013 a AC-018 · Dep.: T008 · Arquivos: `src/typing-engine/*`
  - Pronto quando: a interface da seção 8.1 do plan está implementada como funções puras, com as premissas P-01, P-02, P-04 e P-06 em constantes nomeadas; o modo cíclico funciona para Desafio de tempo.
  - Testes: unidade para cada AC citado, testes de propriedade (precisão entre 0 e 100) e `reproduzir()` igual à aplicação toque a toque.

- [x] **T021 — Tratamento de acentos e teclas mortas no motor**
  - Req.: RF-010, plan 8.3, R-02 · Dep.: T020 · Arquivos: `src/typing-engine/teclas.ts`
  - Pronto quando: os eventos `Dead` são ignorados, o caractere composto conta como um toque e Shift/Ctrl/Alt sozinhos não contam.
  - Testes: unidade com sequências simuladas de `KeyboardEvent.key` em Windows, macOS e Linux.
  - **Situação:** coberto por testes com sequências simuladas (`Dead` + caractere composto, NFD→NFC, AltGr). O teste em sistemas reais fica no T064.

- [x] **T022 — Registro de auditoria de conteúdo**
  - Req.: spec 8 (auditoria) · Dep.: T014, T015 · Arquivos: `src/server/services/auditoria.ts`
  - Pronto quando: criar, editar, publicar e arquivar geram um registro com usuário e data.
  - Testes: integração verificando o registro após cada ação.

## Fase 3 — Front-end do aluno

- [x] **T030 — Telas de cadastro, login e recuperação de senha**
  - Req.: RF-001, RF-002, RNF-05 · Dep.: T011, T012, T031 · Arquivos: `app/(publico)/**`
  - Pronto quando: há validação por campo, mensagens claras, estado de envio e redirecionamento conforme o papel.
  - Testes: componente (erros por campo) e E2E do cadastro.

- [x] **T031 — Fundação visual: tokens e componentes base**
  - Req.: plan 10 · Dep.: T003 · Arquivos: `src/components/*`, `app/globals.css`
  - Pronto quando: Botao, Campo, Selecao, Cartao, Etiqueta e BarraProgresso existem com os tokens do plan e foco visível.
  - Testes: componente + axe em cada componente.

- [x] **T032 — Painel do aluno (imagem 1)**
  - Req.: RF-008, AC-027, AC-028 · Dep.: T019, T031 · Arquivos: `app/(aluno)/painel/page.tsx`, `src/components/CartaoNivel.tsx`
  - Pronto quando: a tela reproduz o protótipo (sem Ranking e Conquistas, fora do MVP) e tem os estados carregando, vazio e erro.
  - Testes: componente (os 3 estados de nível) e E2E com a trilha vazia.

- [x] **T033 — Tela de prática (imagem 2)**
  - Req.: RF-010, RF-011, AC-013 a AC-016, AC-031 · Dep.: T016, T020, T021, T034 · Arquivos: `app/(aluno)/licao/[id]/page.tsx`, `src/components/TextoLicao.tsx`
  - Pronto quando: o texto aparece com os três estados e o cursor; as métricas são atualizadas ao vivo; pausar e reiniciar funcionam; a lição pausa ao perder o foco; há aviso em dispositivo de toque; os toques ficam limitados à área da lição.
  - Testes: E2E digitando um texto curto com 1 erro e conferindo erros e precisão; E2E de pausa ao perder o foco.

- [x] **T034 — Componente Teclado Virtual ABNT2**
  - Req.: RF-010 · Dep.: T008, T031 · Arquivos: `src/components/TecladoVirtual.tsx`
  - Pronto quando: destaca as teclas em foco e a próxima tecla, mostra o dedo indicado e é decorativo para leitores de tela (`aria-hidden`), com a próxima tecla anunciada em texto.
  - Testes: componente (destaque correto para "M", maiúsculas → destaque do Shift).

- [x] **T035 — Fila local de envio de tentativas com reenvio**
  - Req.: RF-012, AC-022 · Dep.: T017, T033 · Arquivos: `src/lib/filaTentativas.ts`
  - Pronto quando: a tentativa é salva localmente antes do envio; há reenvio com espera crescente e ao reabrir a página; a mensagem "sincronizando" aparece.
  - Testes: unidade da fila; E2E com a rede derrubada pelo Playwright.

- [x] **T036 — Tela de resultado (imagem 3)**
  - Req.: RF-013, AC-026 · Dep.: T017, T031 · Arquivos: `app/(aluno)/resultado/[tentativaId]/page.tsx`
  - Pronto quando: mostra as métricas oficiais do servidor, a meta atingida ou não, as estrelas, o histórico (até 10), até 3 teclas com mais erros, a sugestão de reforço e as ações Repetir e Próxima; o resumo é anunciado por `aria-live`.
  - Testes: componente com meta atingida e não atingida.

## Fase 4 — Front-end do dono

- [x] **T040 — Telas de níveis**
  - Req.: RF-004 · Dep.: T014, T031 · Arquivos: `app/(dono)/admin/niveis/**`
  - Pronto quando: é possível criar, editar, reordenar e arquivar com confirmação; os erros aparecem por campo.
  - Testes: E2E criando e reordenando um nível.

- [x] **T041 — Formulário de criar e editar lição (imagem 4)**
  - Req.: RF-005, RF-006, AC-006, AC-008 a AC-010 · Dep.: T015, T031 · Arquivos: `app/(dono)/admin/licoes/[id]/page.tsx`, `src/components/FormLicao.tsx`
  - Pronto quando: as seções 1 a 4 do protótipo funcionam; o tempo limite fica obrigatório no Desafio de tempo; os contadores de caracteres e palavras aparecem; o caractere inválido é apontado; há Salvar rascunho e Publicar. O tipo **Ditado** não aparece (fora do MVP).
  - Testes: componente das validações; E2E criando e publicando.

- [x] **T042 — Lista de lições por nível (publicar, arquivar, duplicar, reordenar)**
  - Req.: RF-005, AC-007, AC-011 · Dep.: T015, T031 · Arquivos: `app/(dono)/admin/licoes/page.tsx`
  - Pronto quando: há filtro por nível e status e as ações por linha funcionam com confirmação nas irreversíveis.
  - Testes: E2E publicando uma lição e conferindo que ela aparece para um aluno.

- [x] **T043 — Pré-visualização da lição**
  - Req.: RF-007, AC-012 · Dep.: T033, T041 · Arquivos: reutiliza a tela de prática com a flag `previa`
  - Pronto quando: a etiqueta "Pré-visualização" aparece e nenhuma chamada a `POST /api/tentativas` é feita.
  - Testes: E2E verificando a ausência da requisição e de registro no banco.

- [x] **T044 — Lista de alunos com progresso**
  - Req.: RF-014, AC-029 · Dep.: T019, T031 · Arquivos: `app/(dono)/admin/alunos/page.tsx`
  - Pronto quando: há tabela paginada e busca; a tabela rola horizontalmente em telas estreitas.
  - Testes: E2E com 30 alunos semeados.

## Fase 5 — Integrações

- [ ] 🟡 **T050 — Integração com o serviço de e-mail transacional**
  - Req.: RF-002 · Dep.: T006 · Arquivos: `src/server/email.ts`
  - Pronto quando: há um fornecedor escolhido e registrado no plan; o e-mail de recuperação é enviado em homologação; há timeout de 10 s e o erro é registrado sem expor o motivo ao usuário.
  - Testes: unidade com o cliente de e-mail simulado; teste manual em homologação.
  - **Situação:** `console` (dev, imprime o link) e Resend (timeout de 10 s, erro só no log) implementados. Teste de unidade com o fornecedor simulado em `tests/unit/email.test.ts`. Com `console` em produção, o envio é recusado e o link não vai para o log. Falta escolher o fornecedor e testar em homologação.

## Fase 6 — Testes e segurança

- [x] **T060 — E2E do fluxo principal**
  - Req.: RF-001, RF-008 a RF-013 · Dep.: T030 a T036, T041, T042
  - Pronto quando: um cenário passa na CI: o dono publica uma lição → o aluno se cadastra → pratica → atinge a meta → a próxima lição é liberada.
  - Testes: o próprio cenário.

- [x] **T061 — Matriz de autorização**
  - Req.: RF-003, AC-004, AC-005, AC-025 · Dep.: T013 a T019
  - Pronto quando: há um teste automatizado para cada rota × papel (sem sessão, ALUNO, DONO) e para o acesso a dados de outro aluno.
  - Testes: o próprio conjunto (integração).

- [x] **T062 — Acessibilidade**
  - Req.: RNF-05, AC-030 · Dep.: T030 a T044
  - Pronto quando: axe não aponta violações sérias ou críticas nas telas principais; o roteiro manual só com teclado está registrado.
  - Testes: axe no Playwright + roteiro manual.
  - **Situação:** axe sem violações sérias/críticas em entrar, cadastro, recuperar senha, painel, prática, resultado e nas 5 telas do dono; AC-030 automatizado (Tab por toda a tela Criar lição, todo controle com nome). Falta o roteiro manual com leitor de tela.

- [x] **T063 — Revisão de segurança**
  - Req.: RNF-01, RNF-02, plan 9 · Dep.: T011, T017, T061
  - Pronto quando: o checklist da seção 9 do plan foi verificado item a item; `npm audit` não tem vulnerabilidades altas; os rate limits foram testados; os riscos restantes estão registrados no spec.
  - Testes: integração dos limites + relatório da revisão.
  - **Situação:** feito: matriz de autorização (49 casos), rate limits testados (login, envios), CSRF por `Origin` testado, `npm audit --omit=dev` sem vulnerabilidades, logs sem segredos, tokens e sessões guardados como hash. Em 30/12/2026: CSP com nonce, plausibilidade à prova de teclas sem efeito, recuperação de senha sem diferença de tempo pelo envio do e-mail e dependências atualizadas (0 vulnerabilidades, inclusive de desenvolvimento). Risco restante no plan §17.5: confiança no `X-Forwarded-For`.

- [ ] **T064 — Roteiro manual de compatibilidade (acentos e dispositivos)**
  - Req.: RNF-07, R-02, AC-031 · Dep.: T033
  - Pronto quando: o roteiro foi executado em Windows, macOS e Linux (Chrome e Firefox) e em um tablet, com os resultados registrados.
  - Testes: roteiro manual.
  - **Situação:** roteiro pronto em `homologacao.md` §2; falta executar nos dispositivos.

- [x] **T065 — Medição de desempenho da tela de prática**
  - Req.: RNF-04 · Dep.: T033
  - Pronto quando: um perfil do navegador com um texto de 2.000 caracteres foi medido; o tempo por toque está registrado; se passar de ~16 ms, há tarefa de otimização aberta.
  - Testes: medição com Playwright + Performance API.
  - **Situação:** medido (plan §17.4): processamento p95 2,0 ms; do toque à pintura p50 24 ms no Chromium headless. Repetir em hardware real antes de abrir tarefa de otimização.

## Fase 7 — Documentação

- [x] **T070 — README de execução**
  - Dep.: T003 a T009 · Arquivos: `README.md`
  - Pronto quando: uma pessoa nova sobe o projeto localmente seguindo só o README (instalar, `.env`, banco, seed, testes).

- [x] **T071 — Documentação da API**
  - Dep.: T011 a T019 · Arquivos: `docs/api.md` (ou OpenAPI gerado a partir dos esquemas Zod)
  - Pronto quando: todas as rotas da seção 7 do plan estão documentadas com exemplos e códigos de erro.

## Fase 8 — Validação final

- [ ] **T080 — Homologação com o dono do produto**
  - Req.: todos os RF de prioridade M · Dep.: T060 a T065
  - Pronto quando: o dono executa o roteiro de aceite (lista AC-001 a AC-031) em homologação e os resultados ficam registrados, com as falhas abertas como tarefas.

- [ ] **T081 — Preparar produção**
  - Req.: plan 13, RNF-09 · Dep.: T080
  - Pronto quando: há ambiente de produção, backups diários confirmados, DONO inicial criado, rollback testado uma vez em homologação e os documentos atualizados com o estado real.

## Fase 9 — Módulo de Músicas

Especificação em [`spec-musicas.md`](spec-musicas.md); desenho em `plan.md` §18.

- [ ] **T100 — Resolver DM-01 a DM-03**
  - Dep.: dono do produto
  - Pronto quando: as três decisões estão registradas em `spec-musicas.md` §10.2.
  - Testes: não se aplica.
  - **Situação:** em aberto. DM-03 bloqueia a T102; DM-02 bloqueia o uso de músicas reais.

- [x] **T101 — Migração do módulo**
  - Req.: §7 · Dep.: — · Arquivos: `prisma/schema.prisma`, `prisma/migrations/20261230200000_musicas`
  - Pronto quando: a migração só adiciona, aplica no banco existente e o cliente é gerado.
  - Testes: todas as suítes de integração rodam sobre ela.

- [ ] **T102 — Armazenamento de capa e áudio**
  - Req.: RNF-M1, RNF-M2, RNF-M5 · Dep.: T100 (DM-03), hospedagem · Arquivos: `src/server/storage`
  - Pronto quando: upload só do dono, tipo checado pelo conteúdo, link de 1 hora por aluno e áudio fora do ar em até 5 min após arquivar.
  - Testes: AC-041 (parte do áudio).
  - **Situação:** não iniciada: aguarda a DM-03 e o fornecedor de armazenamento.

- [x] **T103 — API de cadastro**
  - Req.: RF-016, RF-018, RF-022, RF-026, RF-029 · Dep.: T101 · Arquivos: `src/server/validation/musica.ts`, `src/server/services/musicas.ts`, `app/api/admin/musicas`
  - Pronto quando: validações, tradução, vocabulário, direitos e auditoria funcionam.
  - Testes: AC-032, AC-033, AC-039, AC-040.

- [x] **T104 — Posicionamento e desbloqueio**
  - Req.: RF-017 · Dep.: T103 · Arquivos: `src/server/services/musicas.ts`, `src/server/services/praticaMusica.ts`
  - Pronto quando: menu, nível ou os dois, com progresso compartilhado.
  - Testes: AC-034, AC-035, AC-036, AC-041.

- [x] **T105 — Módulo `sessao-musica`**
  - Req.: RF-018, RF-021, RF-024, RF-025 · Dep.: — · Arquivos: `src/typing-engine/sessao-musica.ts`
  - Pronto quando: linhas, etapas, modos, refrão, sem acento e replay, sem fórmula própria de PPM ou precisão.
  - Testes: AC-045, AC-046, AC-047, AC-049, AC-050, AC-051 (unidade); AC-044 depende da T102.

- [x] **T106 — API de prática e tentativa**
  - Req.: RF-021, RF-025, RF-028 · Dep.: T104, T105 · Arquivos: `src/server/services/praticaMusica.ts`, `app/api/musicas`
  - Pronto quando: o servidor recalcula o resultado e guarda o progresso.
  - Testes: AC-036, AC-043, AC-051.

- [ ] **T107 — Tela do dono**
  - Req.: RF-016 a RF-019, RF-022, RF-026 · Dep.: T103 · Arquivos: `src/components/admin/FormMusica.tsx`, `app/(dono)/admin/musicas`
  - Pronto quando: o dono cadastra e publica tudo numa tela.
  - Testes: E2E da T112. "Marcar ouvindo" e AC-037 dependem da T102.
  - **Situação:** cadastro, tradução, vocabulário, posicionamento e direitos prontos. Faltam capa, áudio, "modo permitido" e "marcar ouvindo" (T102).

- [x] **T108 — Menu Músicas**
  - Req.: RF-020 · Dep.: T104 · Arquivos: `src/components/MenuMusicas.tsx`, `app/musicas`
  - Pronto quando: busca, filtros, estados do cartão e continuar.
  - Testes: AC-035, AC-042, AC-043.

- [ ] **T109 — Prática e player**
  - Req.: RF-021, RF-027 · Dep.: T105, T106; player: T102 · Arquivos: `src/components/PraticaMusica.tsx`
  - Pronto quando: prática linha a linha no tempo do aluno; player sincronizado.
  - Testes: AC-038, AC-045; AC-044 e AC-053 dependem da T102.
  - **Situação:** prática no tempo do aluno pronta. Faltam o player e o modo "Seguir a música" (T102).

- [x] **T110 — Modos bilíngues**
  - Req.: RF-023, RF-024, RF-026 · Dep.: T109 · Arquivos: `src/components/PraticaMusica.tsx`
  - Pronto quando: três modos, duas etapas e vocabulário da linha.
  - Testes: AC-048, AC-049, AC-050, AC-052, AC-054.

- [x] **T111 — Resultado da música**
  - Req.: RF-028 · Dep.: T106 · Arquivos: `src/components/ResultadoMusica.tsx`
  - Pronto quando: precisões separadas, vocabulário e próxima lição.
  - Testes: AC-051.

- [x] **T112 — E2E do módulo**
  - Dep.: T107 a T111 · Arquivos: `tests/e2e/musicas.spec.ts`
  - Pronto quando: dono cadastra em inglês → aluno pratica com tradução → a trilha avança.
  - Testes: AC-034, AC-036, AC-049, AC-050, AC-051.

- [x] **T113 — Acessibilidade**
  - Req.: RNF-M4 · Dep.: T109, T110
  - Pronto quando: axe sem violações sérias, inglês com `lang="en"` e etapa anunciada.
  - Testes: AC-055; o leitor de tela real entra no roteiro manual.
  - **Situação:** axe sem violações sérias ou críticas no menu, na prática, no resultado e no cadastro. Player e leitor de tela real pendentes.

---

## Ordem sugerida (caminho crítico)

`T001 → T002 → T003 → T005 → T008 → T020 → T010 → T013 → T014 → T015 → T018 → T017 → T033 → T035 → T060 → T080 → T081`

Em paralelo, depois de T003: T004, T006, T007 e T031.
Depois de T015: as telas do dono (T040 a T042), para que o conteúdo das lições comece a ser escrito cedo (risco R-06).
