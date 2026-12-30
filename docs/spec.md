# spec.md — Teclar: plataforma de treino de digitação por níveis

> **Versão:** 0.2 · **Data:** 03/11/2026
> **Estado:** MVP implementado com as decisões pendentes resolvidas por **padrões provisórios** (seção 10.3). Aguarda revisão do dono do produto (T001/T002).
> **Documentos relacionados:** [`plan.md`](plan.md) · [`tasks.md`](tasks.md) · [`api.md`](api.md)
> **Nome "Teclar":** provisório, usado só nos protótipos.

---

## 0. Resumo da análise (Fase 1 — Descoberta)

| Item | Situação |
|---|---|
| Tipo de trabalho | **Sistema novo** (não existe repositório nem código) |
| Fontes analisadas | Descrição da ideia feita pelo dono do produto e 4 protótipos de tela (seção 11) |
| Código inspecionado | Nenhum. Não existe código até agora. |
| Comandos de build/teste existentes | Não se aplica |

**O que se entendeu do produto:** uma plataforma web em que **alunos** melhoram a digitação seguindo uma **trilha de níveis**. Cada nível tem várias **lições**. O **dono da plataforma** define quais lições existem, de que tipo são, qual texto será digitado e quais metas liberam o avanço.

**O que precisa ser respondido antes de decisões de alto impacto** (detalhes na seção 10):
1. Os alunos podem ser menores de idade? Isso muda a parte legal de cadastro e consentimento (LGPD, art. 14).
2. Existe a figura do **professor/turma** (escola) ou apenas o **dono** e os **alunos**?
3. O cadastro do aluno é aberto ou feito por convite do dono?
4. A plataforma será paga? Se sim, por aluno, por escola ou por assinatura?

---

## 1. Contexto

### 1.1 Nome e descrição
**Teclar** (nome provisório). Aplicação web para treinar digitação no teclado, com progressão por níveis, métricas de velocidade e precisão e conteúdo das lições gerenciado pelo dono da plataforma.

### 1.2 Problema
Quem quer aprender a digitar (alunos de escolas/cursos ou pessoas por conta própria) precisa de prática **progressiva** e **medida**. O dono do curso precisa **controlar o conteúdo** (quais lições, em que ordem, com que metas) sem depender de um programador.

### 1.3 Público-alvo e usuários
| Papel | Descrição | Confirmado? |
|---|---|---|
| **Aluno** | Pratica as lições e acompanha a própria evolução | Sim |
| **Dono (administrador)** | Cria níveis e lições, define tipos e metas, acompanha os alunos | Sim |
| Professor / Turma | Gerencia um grupo de alunos | **Pendente** (aparece no protótipo, sem confirmação) |

### 1.4 Contexto técnico conhecido
- Uso principal em **computador com teclado físico**.
- Layout de teclado de referência: **ABNT2** (premissa P-03).
- Idioma da interface e das lições: **português do Brasil**.
- Nenhuma tecnologia foi imposta. A proposta está em `plan.md`.

---

## 2. Objetivos

### 2.1 Resultados esperados
- O aluno consegue praticar lições organizadas em níveis e ver, a cada tentativa, sua velocidade (PPM) e precisão.
- O dono consegue criar, editar, ordenar e publicar níveis e lições **sem mexer em código**.
- O avanço do aluno é liberado automaticamente quando ele atinge as metas da lição.

### 2.2 Benefícios
- **Aluno:** prática guiada, feedback imediato, sensação de progresso (trilha, estrelas, sequência de dias).
- **Dono:** autonomia sobre o conteúdo e visão do progresso dos alunos.

### 2.3 Indicadores de sucesso (a confirmar com o dono)
As metas numéricas **não foram definidas** e não serão inventadas aqui. Indicadores sugeridos para acompanhar:
- Taxa de alunos que concluem o Nível 1.
- Evolução média de PPM e precisão por aluno ao longo de 30 dias.
- Tempo que o dono leva para criar e publicar uma lição.

---

## 3. Escopo

### 3.1 Incluído no MVP
- Cadastro, login e logout do aluno e do dono.
- Gestão de **níveis** e **lições** pelo dono (criar, editar, ordenar, publicar, arquivar).
- 5 tipos de lição: **Teclas isoladas, Palavras, Frases, Texto livre, Desafio de tempo**.
- Trilha do aluno com estados *concluída / disponível / bloqueada*.
- Motor de digitação no navegador, com realce de acertos e erros, cursor, teclado virtual e métricas em tempo real.
- Registro de tentativas e tela de resultado.
- Painel do aluno com estatísticas agregadas.
- Lista de alunos com progresso, para o dono (somente leitura).

### 3.2 Excluído explicitamente do MVP
Ver seção 9.

### 3.3 Limites
- Somente aplicação web. Não haverá aplicativo nativo.
- Celulares e tablets sem teclado físico **não são suportados para praticar** (ver RNF-07).

### 3.4 Dependências externas
- Serviço de e-mail transacional para recuperação de senha (o fornecedor ainda será decidido, ver `plan.md`).
- Hospedagem e banco de dados gerenciado (decisão no `plan.md`).

---

## 4. Requisitos funcionais

> Convenções: **Prioridade** M = obrigatório no MVP · S = desejável no MVP.
> Papéis: `ALUNO`, `DONO`. "Público" = sem login.

### RF-001 — Cadastro de aluno · M
- **Comportamento:** um visitante cria uma conta de aluno com nome, e-mail e senha.
- **Condições:** só se o cadastro aberto estiver habilitado (decisão pendente D-03). Caso contrário, só por convite do dono.
- **Entradas:** nome (2–80 caracteres), e-mail válido e único, senha (mínimo de 8 caracteres).
- **Saídas:** conta criada com papel `ALUNO`, sessão iniciada e redirecionamento para o painel.
- **Regras:** e-mail normalizado (minúsculas, sem espaços); senha guardada apenas como hash.
- **Erros:** e-mail já usado → mensagem genérica "Não foi possível concluir o cadastro" e link para recuperar a senha (para não revelar quais e-mails existem); campos inválidos → erro em cada campo.
- **Permissões:** público.
- **Resultado observável:** o aluno vê o painel com o Nível 1 disponível.

### RF-002 — Login, logout e recuperação de senha · M
- **Comportamento:** login com e-mail e senha; logout; recuperação de senha por link enviado por e-mail.
- **Regras:** link de recuperação de uso único, com validade de 60 minutos (premissa P-07); tentativas de login limitadas por IP e por conta.
- **Erros:** credenciais inválidas → mensagem única "E-mail ou senha incorretos".
- **Permissões:** público.
- **Resultado observável:** o usuário cai na página inicial do seu papel (aluno → painel; dono → administração).

### RF-003 — Papéis e controle de acesso · M
- **Comportamento:** todo usuário tem exatamente um papel: `ALUNO` ou `DONO`.
- **Regras:** as rotas e APIs de administração exigem `DONO`, **verificado no servidor**. Um aluno só lê e grava as próprias tentativas.
- **Erros:** acesso sem permissão → 403 (API) ou página "Sem acesso" (interface); sem sessão → 401 ou tela de login.
- **Criação do primeiro DONO:** por comando de *seed* ou variável de ambiente no deploy. Não existe tela pública para isso.

### RF-004 — Gestão de níveis (dono) · M
- **Comportamento:** criar, editar, reordenar e arquivar níveis.
- **Campos:** nome (obrigatório, 2–60), descrição curta (opcional, ≤160), ordem (inteiro ≥1, única entre os níveis ativos).
- **Regras:** um nível arquivado some da trilha do aluno, mas o histórico de tentativas é mantido. Não existe exclusão física de nível com tentativas (premissa P-08).
- **Resultado observável:** a trilha do aluno mostra os níveis ativos na ordem definida.

### RF-005 — Gestão de lições (dono) · M
- **Comportamento:** criar, editar, duplicar, reordenar, publicar e arquivar lições dentro de um nível (protótipo: imagem 4).
- **Campos:**

| Campo | Regra |
|---|---|
| Título | obrigatório, 2–80 caracteres |
| Nível | obrigatório, nível ativo |
| Posição na trilha | inteiro ≥1, única dentro do nível |
| Tipo | um dos tipos de RF-006 |
| Conteúdo | obrigatório; 1 a 2.000 caracteres por variação; variações separadas por uma linha em branco; até 20 variações |
| Teclas em foco | lista opcional de teclas (usada para destacar o teclado virtual) |
| Velocidade mínima (PPM) | inteiro de 0 a 200 |
| Precisão mínima (%) | inteiro de 0 a 100 |
| Tempo limite | sem limite, ou 30 a 600 segundos (**obrigatório** no tipo Desafio de tempo) |
| Exigir lição anterior | booleano (padrão: sim) |
| Mostrar teclado virtual | booleano (padrão: sim) |
| Permitir Backspace | booleano (padrão: não) |

- **Estados:** `RASCUNHO` → `PUBLICADA` → `ARQUIVADA` (pode voltar de arquivada para rascunho).
- **Regras:**
  - Só lições `PUBLICADA` aparecem para o aluno.
  - Editar uma lição publicada **não altera** as tentativas já registradas, porque cada tentativa guarda uma cópia do texto e das metas usadas (ver seção 7).
  - O conteúdo só pode ter caracteres digitáveis no layout ABNT2. A lista exata está em `plan.md`, seção 8.3.
- **Erros:** validação por campo; posição duplicada → mensagem "Já existe uma lição nesta posição"; caractere inválido → indicar a posição do caractere.
- **Permissões:** `DONO`.

### RF-006 — Tipos de lição · M
| Tipo | Comportamento na prática |
|---|---|
| `TECLAS` (Teclas isoladas) | Sequências de caracteres para fixar a posição dos dedos |
| `PALAVRAS` | Palavras separadas por espaço |
| `FRASES` | Frases com maiúsculas e pontuação |
| `TEXTO_LIVRE` | Parágrafos longos |
| `DESAFIO_TEMPO` | Tempo fixo. O texto é repetido em ciclo até o tempo acabar e o resultado é o PPM alcançado |

- **Regra:** os 4 primeiros tipos terminam quando o aluno digita o texto inteiro (ou quando acaba o tempo limite, se houver). Até a decisão D-05, a diferença entre eles é só de rótulo, ícone e validação do conteúdo.
- O tipo **Ditado** (áudio) aparece no protótipo, mas está **fora do MVP** (seção 9).

### RF-007 — Pré-visualização da lição (dono) · S
- **Comportamento:** o dono abre a lição no mesmo motor do aluno, sem gravar tentativa.
- **Resultado observável:** a tela de prática abre com a etiqueta "Pré-visualização" e nenhum registro é criado.

### RF-008 — Trilha e painel do aluno · M
- **Comportamento:** exibe os níveis em ordem com o estado (concluído, atual, bloqueado), o percentual do nível atual, a próxima lição e a lista de lições do nível com o estado de cada uma (protótipo: imagem 1).
- **Estatísticas exibidas:** velocidade média (PPM), precisão média, tempo total praticado, lições concluídas / total publicado e sequência de dias com prática.
- **Regras de cálculo:**
  - Média de PPM e de precisão das **últimas 20 tentativas concluídas** (premissa P-05).
  - Sequência de dias = número de dias consecutivos (fuso America/Sao_Paulo) com pelo menos uma tentativa concluída, terminando hoje ou ontem.
- **Estados da tela:** carregando, vazio (nenhum nível publicado → mensagem "Ainda não há lições disponíveis") e erro de rede com botão "Tentar de novo".
- **Permissões:** `ALUNO` (vê apenas os próprios dados).

### RF-009 — Regras de desbloqueio · M
- Uma lição é **aprovada** pelo aluno quando existe ao menos uma tentativa concluída com `ppm ≥ meta_ppm` **e** `precisão ≥ meta_precisão`.
- Uma lição fica **disponível** quando é a primeira do nível, quando a lição anterior foi aprovada ou quando ela tem "Exigir lição anterior" desligado. Em qualquer caso, o nível dela precisa estar disponível.
- Um nível fica **disponível** quando é o primeiro ou quando todas as lições publicadas do nível anterior foram aprovadas.
- **O cálculo é feito no servidor.** O cliente apenas exibe.
- Uma lição publicada depois que o aluno já concluiu o nível **não** bloqueia de volta o nível seguinte (premissa P-09).

### RF-010 — Execução da lição (motor de digitação) · M
- **Comportamento** (protótipo: imagem 2):
  - Mostra o texto em fonte monoespaçada, com três estados visuais: digitado corretamente, erro e restante. O cursor marca o próximo caractere.
  - O cronômetro começa no **primeiro toque**, não ao abrir a tela.
  - Tecla errada: o caractere é marcado como erro e o cursor **trava** até a letra certa ser digitada, com o cronômetro correndo (P-04). Cada tecla errada conta um erro; tecla segurada conta uma vez.
  - Backspace: só funciona quando a lição permite. Se permitir, o cursor volta; num erro, só limpa a marca. O erro já contado **não** é descontado.
  - Teclado virtual ABNT2: destaca as teclas em foco e a próxima tecla, e indica o dedo recomendado.
  - Teclas de controle (Tab, setas, atalhos do navegador) não contam como toque.
  - Pausar congela o cronômetro e esconde o texto. Reiniciar descarta a tentativa em andamento.
- **Entradas:** eventos de teclado do navegador.
- **Erros:** se a janela perde o foco, a lição pausa automaticamente.
- **Permissões:** `ALUNO` em lição disponível; `DONO` em pré-visualização.

### RF-011 — Métricas em tempo real · M
- **PPM (palavras por minuto)** = (caracteres digitados corretamente ÷ 5) ÷ minutos decorridos. Esse é o padrão de mercado de "palavra = 5 caracteres" (premissa P-01).
- **Precisão (%)** = toques corretos ÷ toques totais × 100, com uma casa decimal no armazenamento e arredondada na tela.
- **Erros** = total de toques incorretos.
- Atualização visual a cada toque; o PPM é recalculado pelo menos 1 vez por segundo.

### RF-012 — Registro da tentativa · M
- **Comportamento:** ao terminar a lição, o cliente envia ao servidor o **registro de toques** (lista compacta de instantes e teclas).
- **Regras:**
  - O servidor **recalcula** PPM, precisão, erros e erros por tecla a partir do registro e do conteúdo da lição, e não confia nos números enviados pelo cliente.
  - Tentativas implausíveis são rejeitadas: intervalo médio entre toques menor que 20 ms ou registro que não corresponde ao texto (premissa P-06).
  - O envio é idempotente: cada tentativa leva um identificador gerado no cliente, e reenviar não duplica o registro.
- **Saídas:** tentativa gravada e indicação se aprovou e se liberou lição ou nível.
- **Erros:** falha de rede → a tentativa fica guardada no navegador e é reenviada automaticamente; o aluno vê "Resultado salvo localmente, sincronizando…".
- **Permissões:** `ALUNO` (somente para si, em lição disponível).

### RF-013 — Tela de resultado · M
- **Comportamento** (protótipo: imagem 3): mostra PPM, precisão, tempo, erros e total de toques; se a meta foi atingida; estrelas; gráfico das últimas tentativas na lição (até 10); até 3 teclas com mais erros; ações **Repetir lição** e **Próxima lição**.
- **Estrelas** (premissa P-02, a confirmar): 1 estrela se atingiu a meta; 2 se PPM ≥ meta × 1,15; 3 se PPM ≥ meta × 1,3 e precisão ≥ meta de precisão + 2 pontos.
- **Sugestão de reforço:** se houver tecla com 2 ou mais erros, sugerir a primeira lição do tipo `TECLAS` que tenha essa tecla em foco.

### RF-014 — Lista de alunos e progresso (dono) · S
- **Comportamento:** tabela paginada (25 por página) com nome, e-mail, nível atual, lições aprovadas, PPM médio, precisão média e último acesso. Tem busca por nome ou e-mail.
- **Permissões:** `DONO`. Somente leitura no MVP.

### RF-015 — Sorteio de variações · S
- Se a lição tiver mais de uma variação de conteúdo, uma é sorteada em cada tentativa. A tentativa registra qual variação foi usada.

---

## 5. Requisitos não funcionais

| ID | Categoria | Requisito |
|---|---|---|
| RNF-01 | Segurança | Senhas com hash Argon2id (ou bcrypt com custo ≥12); HTTPS obrigatório; cookies de sessão `HttpOnly`, `Secure`, `SameSite=Lax`; proteção CSRF nas mutações; controle de acesso no servidor. |
| RNF-02 | Segurança | Limite de tentativas: login com no máximo 10 por 15 min por IP + e-mail; envio de tentativas com no máximo 60 por hora por aluno (valores iniciais, ajustáveis). |
| RNF-03 | Privacidade / LGPD | Coletar apenas nome, e-mail e dados de uso. O registro de toques guarda as teclas **da lição**, não texto livre do usuário. Política de privacidade e exclusão de conta sob pedido. **Se houver menores, ver D-01.** |
| RNF-04 | Performance | O processamento de cada toque acontece **só no navegador**, sem chamada de rede. Meta: feedback visual dentro do mesmo quadro de animação (~16 ms) em computador comum. **Meta a validar com testes reais.** |
| RNF-05 | Acessibilidade | Seguir WCAG 2.1 nível AA nas telas de navegação e administração: contraste ≥4,5:1, navegação por teclado, rótulos de formulário e foco visível. Na tela de prática, os números também são anunciados a leitores de tela ao final (`aria-live`). |
| RNF-06 | Usabilidade | Interface em pt-BR; mensagens de erro específicas por campo; layout responsivo a partir de 360 px de largura nas telas que não são de prática. |
| RNF-07 | Compatibilidade | Últimas 2 versões de Chrome, Edge, Firefox e Safari no computador. Em dispositivo sem teclado físico, a tela de prática mostra o aviso "Use um teclado físico para praticar". |
| RNF-08 | Observabilidade | Logs estruturados (JSON) com ID de requisição, sem senhas, tokens nem registro de toques completo. Rastreamento de erros no front e no back. |
| RNF-09 | Disponibilidade | **Sem meta de SLA definida.** Backup diário do banco com retenção de 7 dias como base mínima (a confirmar). |
| RNF-10 | Manutenibilidade | TypeScript em modo estrito; o motor de digitação é um módulo puro e testável; lint e testes na CI. |
| RNF-11 | Escalabilidade | Sem meta de usuários simultâneos definida. A arquitetura não deve impedir escalar horizontalmente a aplicação (sessão sem estado no servidor de app). |

---

## 6. Critérios de aceite

**Autenticação e acesso**
- **AC-001** (RF-001) — DADO um visitante com e-mail não cadastrado QUANDO envia nome, e-mail e senha válidos ENTÃO a conta é criada com papel ALUNO e ele vê o painel com o Nível 1 disponível.
- **AC-002** (RF-001) — DADO um e-mail já cadastrado QUANDO alguém tenta se cadastrar com ele ENTÃO a mensagem é genérica e nenhuma conta nova é criada.
- **AC-003** (RF-002) — DADO um usuário QUANDO erra a senha 11 vezes em 15 minutos ENTÃO a 11ª tentativa recebe HTTP 429.
- **AC-004** (RF-003) — DADO um ALUNO autenticado QUANDO chama qualquer endpoint `/api/admin/*` ENTÃO recebe HTTP 403 e nada é alterado.
- **AC-005** (RF-003) — DADO um ALUNO A QUANDO tenta ler as tentativas do aluno B pela API ENTÃO recebe 404 e nenhum dado de B é retornado.

**Conteúdo (dono)**
- **AC-006** (RF-005) — DADO um DONO QUANDO salva uma lição válida como rascunho ENTÃO ela aparece na administração e **não** aparece para os alunos.
- **AC-007** (RF-005) — DADO uma lição em rascunho QUANDO o dono a publica ENTÃO ela aparece na trilha dos alunos na posição definida.
- **AC-008** (RF-005) — DADO um nível com uma lição na posição 4 QUANDO o dono salva outra lição na posição 4 ENTÃO a gravação é recusada com a mensagem de posição duplicada.
- **AC-009** (RF-005, RF-006) — DADO o tipo Desafio de tempo QUANDO o dono tenta salvar sem tempo limite ENTÃO o campo é marcado como obrigatório.
- **AC-010** (RF-005) — DADO um conteúdo com caractere fora do conjunto permitido QUANDO o dono salva ENTÃO a gravação é recusada indicando a posição do caractere.
- **AC-011** (RF-005) — DADO uma lição publicada com tentativas QUANDO o dono altera o texto ENTÃO as tentativas antigas continuam mostrando o texto e as metas originais.
- **AC-012** (RF-007) — DADO um DONO QUANDO conclui uma pré-visualização ENTÃO nenhuma tentativa é gravada.

**Prática**
- **AC-013** (RF-010) — DADO a tela de prática aberta QUANDO nenhuma tecla foi pressionada ENTÃO o cronômetro mostra 00:00.
- **AC-014** (RF-010) — DADO o próximo caractere "m" QUANDO o aluno digita "n" ENTÃO o "m" é marcado como erro, o cursor **fica no "m"** até a tecla certa, o contador de erros sobe em 1 e o tempo continua correndo.
- **AC-015** (RF-010) — DADO uma lição com Backspace desligado QUANDO o aluno pressiona Backspace ENTÃO nada muda no texto nem nos números.
- **AC-016** (RF-010) — DADO uma lição em andamento QUANDO a janela perde o foco ENTÃO a lição pausa e o cronômetro para.
- **AC-017** (RF-011) — DADO 250 caracteres corretos em 60 s QUANDO a lição termina ENTÃO o PPM exibido e gravado é 50.
- **AC-018** (RF-011) — DADO 200 toques com 10 errados QUANDO a lição termina ENTÃO a precisão é 95%.

**Registro e progressão**
- **AC-019** (RF-012) — DADO uma tentativa enviada pelo cliente com PPM alterado manualmente QUANDO o servidor processa ENTÃO grava o PPM recalculado a partir do registro de toques.
- **AC-020** (RF-012) — DADO uma tentativa com intervalo médio entre toques < 20 ms QUANDO é enviada ENTÃO é rejeitada com HTTP 422 e não conta para o desbloqueio.
- **AC-021** (RF-012) — DADO o mesmo identificador de tentativa enviado duas vezes QUANDO o servidor processa ENTÃO existe apenas um registro.
- **AC-022** (RF-012) — DADO uma falha de rede no envio QUANDO a conexão volta ENTÃO a tentativa é reenviada sem ação do aluno.
- **AC-023** (RF-009) — DADO a lição 3 aprovada e a lição 4 com "Exigir lição anterior" QUANDO o aluno abre a trilha ENTÃO a lição 4 está disponível e a 5 está bloqueada.
- **AC-024** (RF-009) — DADO todas as lições publicadas do Nível 3 aprovadas QUANDO o aluno abre a trilha ENTÃO o Nível 4 aparece disponível.
- **AC-025** (RF-009) — DADO uma lição bloqueada QUANDO o aluno tenta enviar uma tentativa dela pela API ENTÃO recebe HTTP 403.
- **AC-026** (RF-013) — DADO meta de 35 PPM / 95% QUANDO o aluno faz 41 PPM / 97% ENTÃO o resultado mostra "meta atingida" e 2 estrelas (pela regra P-02).

**Painel**
- **AC-027** (RF-008) — DADO nenhum nível publicado QUANDO o aluno abre o painel ENTÃO vê a mensagem "Ainda não há lições disponíveis".
- **AC-028** (RF-008) — DADO tentativas concluídas ontem e hoje, mas não anteontem QUANDO o aluno abre o painel ENTÃO a sequência mostra 2 dias.
- **AC-029** (RF-014) — DADO 30 alunos QUANDO o dono abre a lista ENTÃO vê 25 na primeira página e 5 na segunda.

**Acessibilidade e compatibilidade**
- **AC-030** (RNF-05) — DADO a tela "Criar lição" QUANDO percorrida só com Tab e Enter ENTÃO todos os campos e botões são alcançáveis e têm rótulo.
- **AC-031** (RNF-07) — DADO um dispositivo sem teclado físico (toque) QUANDO abre a prática ENTÃO vê o aviso para usar teclado físico.

---

## 7. Dados e integrações

### 7.1 Entidades
| Entidade | Campos principais | Restrições |
|---|---|---|
| **Usuario** | id, nome, email, senha_hash, papel (`ALUNO`/`DONO`), criado_em, ultimo_acesso_em | email único (minúsculas) |
| **Sessao** | id, usuario_id, expira_em | gerenciada pela biblioteca de autenticação |
| **TokenRecuperacao** | id, usuario_id, token_hash, expira_em, usado_em | uso único |
| **Nivel** | id, nome, descricao, ordem, arquivado_em | ordem única entre os ativos |
| **Licao** | id, nivel_id, titulo, tipo, ordem, conteudo (texto com variações), teclas_foco (lista), meta_ppm, meta_precisao, tempo_limite_s, exige_anterior, mostra_teclado, permite_backspace, status, versao, criado_em, atualizado_em | (nivel_id, ordem) única entre as não arquivadas |
| **Tentativa** | id (UUID do cliente), usuario_id, licao_id, licao_versao, texto_usado, meta_ppm, meta_precisao, iniciada_em, duracao_ms, toques_total, toques_corretos, erros, ppm, precisao, erros_por_tecla (JSON), aprovada, estrelas, registro_toques (JSON compactado), criado_em | índice (usuario_id, licao_id, criado_em) |
| **ProgressoLicao** (derivada/cache) | usuario_id, licao_id, aprovada_em, melhor_ppm, melhor_precisao | PK (usuario_id, licao_id) |

**Relacionamentos:** Nivel 1—N Licao · Usuario 1—N Tentativa · Licao 1—N Tentativa.

### 7.2 Retenção
- `registro_toques` fica guardado por 90 dias, para auditoria contra fraudes. Depois disso pode ser apagado, mantendo as métricas (premissa P-10).

### 7.3 Integrações
| Integração | Uso | Situação |
|---|---|---|
| E-mail transacional | Recuperação de senha | Fornecedor a definir |
| Monitoramento de erros | Observabilidade | Opcional, a definir |

Nenhuma outra integração externa foi solicitada.

---

## 8. Segurança

- **Autenticação:** e-mail e senha; sessão em cookie seguro; recuperação de senha com token de uso único guardado como hash.
- **Autorização:** verificação do papel em toda rota de administração, no servidor. Toda consulta de dados do aluno é filtrada pelo `usuario_id` da sessão, nunca por parâmetro vindo do cliente.
- **Validação de entrada:** esquemas de validação na fronteira da API, para todo corpo e parâmetro.
- **XSS:** o conteúdo das lições é **texto puro** e é renderizado sempre como texto, nunca como HTML.
- **Integridade dos resultados:** o servidor recalcula as métricas (RF-012); há regras de plausibilidade e limite de envios.
- **Segredos:** em variáveis de ambiente ou cofre do provedor, nunca no repositório.
- **Auditoria:** registrar quem criou, editou, publicou ou arquivou níveis e lições, e quando.
- **Dependências:** verificação automática de vulnerabilidades na CI.
- **Riscos que permanecem:** bots sofisticados podem imitar a digitação humana. A mitigação no MVP é apenas a plausibilidade; um ranking público, se existir no futuro, exigirá medidas extras.

---

## 9. Fora do escopo (MVP)

| Item | Motivo |
|---|---|
| Tipo de lição **Ditado** (áudio) | Exige upload e armazenamento de áudio e acessibilidade própria. Fica para a fase 2. |
| **Turmas** e papel **Professor** | Não confirmado (D-02) |
| **Ranking** e **Conquistas** (aparecem no menu do protótipo) | Não especificados. Ranking exige antifraude mais forte. |
| **Relatórios** exportáveis para o dono | Não especificado |
| Pagamentos e planos | Não informado (D-04) |
| Aplicativo móvel e prática por tela de toque | Fora do objetivo (teclado físico) |
| Outros layouts de teclado (US, ABNT) e outros idiomas | Premissa P-03 |
| Login social (Google etc.) | Não solicitado |

---

## 10. Dúvidas e premissas

### 10.1 Fatos confirmados (pelo dono do produto)
- F-01 Plataforma para alunos melhorarem a digitação.
- F-02 Organização por **níveis**.
- F-03 O **dono** define o tipo de lição e o conteúdo que o aluno vai fazer.
- F-04 As telas da seção 11 representam a ideia visual do produto.

### 10.2 Premissas provisórias (adotadas para seguir; podem mudar)
| ID | Premissa |
|---|---|
| P-01 | PPM usa a convenção "1 palavra = 5 caracteres" |
| P-02 | Regra das estrelas descrita em RF-013 |
| P-03 | Layout de teclado ABNT2 e idioma pt-BR apenas |
| P-04 | Erro trava o cursor até acertar, com o tempo correndo (decisão do dono, 30/12/2026; antes o erro avançava) |
| P-05 | Médias do painel usam as últimas 20 tentativas |
| P-06 | Limite de plausibilidade: intervalo médio ≥ 20 ms entre toques |
| P-07 | Link de recuperação de senha vale 60 minutos |
| P-08 | Níveis e lições com tentativas são arquivados, nunca apagados |
| P-09 | Lição nova num nível já concluído não bloqueia o aluno de novo |
| P-10 | Registro de toques guardado por 90 dias |

### 10.3 Decisões pendentes (bloqueiam partes específicas)

Para a implementação não parar, cada decisão recebeu um **padrão provisório**, escolhido por ser o mais conservador e o mais barato de mudar depois. **Nenhuma está confirmada pelo dono do produto** (T001).

| ID | Pergunta | O que depende dela | Padrão adotado no MVP | Custo de mudar |
|---|---|---|---|---|
| D-01 | Haverá alunos **menores de 18 anos**? | Fluxo de consentimento dos responsáveis (LGPD art. 14) e campos do cadastro (RF-001) | **Decidido (30/12/2026): lições abertas, sem conta de aluno.** Nenhum dado do visitante é gravado, então não há cadastro a consentir. A versão Kids foi adiada | Médio: novo campo e fluxo de consentimento no cadastro. **Bloqueia o lançamento público se a resposta for "sim".** |
| D-02 | Existe **professor/turma**? | Modelo de dados, papéis e telas extras | **Decidido (30/12/2026): não.** Só `ALUNO` e `DONO`; "Turmas" do protótipo ficou fora | Médio: novo papel e tabela de turmas |
| D-03 | O cadastro é **aberto** ou por **convite**? | RF-001 | **Decidido (30/12/2026): sem cadastro.** Qualquer pessoa pratica qualquer lição publicada, sem login nem bloqueio; só o DONO entra. `CADASTRO_ABERTO=true` reativa as contas de aluno, com trilha e progresso | Baixo para fechar; convite por e-mail ainda não existe |
| D-04 | Haverá **cobrança**? Como? | Integração de pagamento e regras de acesso | Sem cobrança | Alto, mas isolado |
| D-05 | Os tipos de lição precisam de regras diferentes entre si? | RF-006 | Mesma regra para os 4 primeiros tipos (diferença só de rótulo); Desafio de tempo é cíclico | Baixo: regras por tipo ficam em `configDaLicao` |
| D-06 | **Uma** plataforma ou **várias escolas** (multi-inquilino)? | Arquitetura e modelo de dados | **Decidido (30/12/2026): uma plataforma única**, um conjunto de níveis | Médio: migração expansiva com `escolaId` (R-01) |
| D-07 | Existe preferência de **tecnologia ou hospedagem**? | `plan.md` | Stack do `plan.md` (Next.js + PostgreSQL). Hospedagem **provável: Vercel, ainda não confirmada** (30/12/2026) | — |

### 10.4 Informações a confirmar
- Volume esperado de alunos (ordem de grandeza) para dimensionar a hospedagem.
- Nome definitivo do produto e identidade visual.
- Textos das lições iniciais: quem escreve o conteúdo do Nível 1 ao 6?

---

### 10.5 Desvios e esclarecimentos surgidos na implementação
- **P-09 sem tabela extra:** como o servidor só aceita tentativa em lição disponível, ter tentativa numa lição prova que ela já foi liberada. Lições e níveis com tentativa nunca voltam a ficar bloqueados (`plan.md` §6.3).
- **Tempo do registro de toques:** os instantes enviados são de **tempo ativo** (pausas descontadas no navegador). O servidor não precisa conhecer pausas.
- **Nível sem lição publicada** não aparece na trilha do aluno e não bloqueia o nível seguinte.
- **Precisão na tela:** arredondada, exceto quando o arredondamento esconderia que a meta não foi atingida (ex.: 94,6% com meta 95% aparece como "94,6").
- **Backspace** não conta como toque para a precisão; um acerto apagado deixa de contar para o PPM.
- **Ditado, Ranking, Conquistas, Turmas, Relatórios e Configurações** do protótipo não aparecem na interface (seção 9).

## 11. Protótipos de interface

> Protótipos visuais de referência. Os dados mostrados (nomes, números, textos) são **fictícios**. Itens de menu como Ranking e Conquistas **não fazem parte do MVP** (seção 9).

### 11.1 Painel do aluno — RF-008, RF-009
![Painel do aluno](imagens/01-painel-do-aluno.png)

### 11.2 Lição em andamento — RF-010, RF-011
![Lição em andamento](imagens/02-licao-em-andamento.png)

### 11.3 Resultado da lição — RF-013
![Resultado da lição](imagens/03-resultado-da-licao.png)

> O protótipo mostra 3 estrelas para 41 PPM / 97% com meta de 35 PPM. Pela regra provisória P-02, esse resultado vale **2 estrelas**. Ajustar a imagem ou a regra quando P-02 for confirmada.

### 11.4 Dono: criar lição — RF-004, RF-005, RF-006, RF-007
![Criar lição](imagens/04-dono-criar-licao.png)

---

## 12. Matriz de rastreabilidade (resumo)

| Requisito | Critérios de aceite | Tarefas (`tasks.md`) |
|---|---|---|
| RF-001 | AC-001, AC-002 | T010, T011, T030 |
| RF-002 | AC-003 | T010, T011, T012 |
| RF-003 | AC-004, AC-005 | T013, T061 |
| RF-004 | — (coberto por testes de API) | T014, T040 |
| RF-005 | AC-006 – AC-011 | T015, T016, T041, T042 |
| RF-006 | AC-009 | T015, T041 |
| RF-007 | AC-012 | T043 |
| RF-008 | AC-027, AC-028 | T019, T032 |
| RF-009 | AC-023 – AC-025 | T018, T061 |
| RF-010 | AC-013 – AC-016, AC-031 | T020, T021, T033, T034 |
| RF-011 | AC-017, AC-018 | T020 |
| RF-012 | AC-019 – AC-022 | T017, T035 |
| RF-013 | AC-026 | T017, T036 |
| RF-014 | AC-029 | T019, T044 |
| RF-015 | — | T016, T020 |
| RNF-05 | AC-030 | T062 |
