# Roteiro de homologação do Teclar

Para quem vai validar a plataforma antes do lançamento (T064, T080 e T081 de [`tasks.md`](tasks.md)).
Preencha **OK** ou **Falhou** e descreva o que aconteceu. Todos os critérios da seção 1 também têm teste automatizado; aqui a conferência é humana.

- Ambiente (URL): ____  ·  Versão (commit): ____  ·  Data: ____  ·  Responsável: ____

## 1. Critérios de aceite

| Critério | O que conferir | Resultado | Observação |
|---|---|---|---|
| AC-001 | DADO um visitante com e-mail não cadastrado QUANDO envia nome, e-mail e senha válidos ENTÃO a conta é criada com papel ALUNO e ele vê o painel com o Nível 1 disponível. |  |  |
| AC-002 | DADO um e-mail já cadastrado QUANDO alguém tenta se cadastrar com ele ENTÃO a mensagem é genérica e nenhuma conta nova é criada. |  |  |
| AC-003 | DADO um usuário QUANDO erra a senha 11 vezes em 15 minutos ENTÃO a 11ª tentativa recebe HTTP 429. |  |  |
| AC-004 | DADO um ALUNO autenticado QUANDO chama qualquer endpoint `/api/admin/*` ENTÃO recebe HTTP 403 e nada é alterado. |  |  |
| AC-005 | DADO um ALUNO A QUANDO tenta ler as tentativas do aluno B pela API ENTÃO recebe 404 e nenhum dado de B é retornado. |  |  |
| AC-006 | DADO um DONO QUANDO salva uma lição válida como rascunho ENTÃO ela aparece na administração e não aparece para os alunos. |  |  |
| AC-007 | DADO uma lição em rascunho QUANDO o dono a publica ENTÃO ela aparece na trilha dos alunos na posição definida. |  |  |
| AC-008 | DADO um nível com uma lição na posição 4 QUANDO o dono salva outra lição na posição 4 ENTÃO a gravação é recusada com a mensagem de posição duplicada. |  |  |
| AC-009 | DADO o tipo Desafio de tempo QUANDO o dono tenta salvar sem tempo limite ENTÃO o campo é marcado como obrigatório. |  |  |
| AC-010 | DADO um conteúdo com caractere fora do conjunto permitido QUANDO o dono salva ENTÃO a gravação é recusada indicando a posição do caractere. |  |  |
| AC-011 | DADO uma lição publicada com tentativas QUANDO o dono altera o texto ENTÃO as tentativas antigas continuam mostrando o texto e as metas originais. |  |  |
| AC-012 | DADO um DONO QUANDO conclui uma pré-visualização ENTÃO nenhuma tentativa é gravada. |  |  |
| AC-013 | DADO a tela de prática aberta QUANDO nenhuma tecla foi pressionada ENTÃO o cronômetro mostra 00:00. |  |  |
| AC-014 | DADO o próximo caractere "m" QUANDO o aluno digita "n" ENTÃO o "m" é marcado como erro, o cursor **fica no "m"** até a tecla certa, o contador de erros sobe em 1 e o tempo continua correndo. |  |  |
| AC-015 | DADO uma lição com Backspace desligado QUANDO o aluno pressiona Backspace ENTÃO nada muda no texto nem nos números. |  |  |
| AC-016 | DADO uma lição em andamento QUANDO a janela perde o foco ENTÃO a lição pausa e o cronômetro para. |  |  |
| AC-017 | DADO 250 caracteres corretos em 60 s QUANDO a lição termina ENTÃO o PPM exibido e gravado é 50. |  |  |
| AC-018 | DADO 200 toques com 10 errados QUANDO a lição termina ENTÃO a precisão é 95%. |  |  |
| AC-019 | DADO uma tentativa enviada pelo cliente com PPM alterado manualmente QUANDO o servidor processa ENTÃO grava o PPM recalculado a partir do registro de toques. |  |  |
| AC-020 | DADO uma tentativa com intervalo médio entre toques < 20 ms QUANDO é enviada ENTÃO é rejeitada com HTTP 422 e não conta para o desbloqueio. |  |  |
| AC-021 | DADO o mesmo identificador de tentativa enviado duas vezes QUANDO o servidor processa ENTÃO existe apenas um registro. |  |  |
| AC-022 | DADO uma falha de rede no envio QUANDO a conexão volta ENTÃO a tentativa é reenviada sem ação do aluno. |  |  |
| AC-023 | DADO a lição 3 aprovada e a lição 4 com "Exigir lição anterior" QUANDO o aluno abre a trilha ENTÃO a lição 4 está disponível e a 5 está bloqueada. |  |  |
| AC-024 | DADO todas as lições publicadas do Nível 3 aprovadas QUANDO o aluno abre a trilha ENTÃO o Nível 4 aparece disponível. |  |  |
| AC-025 | DADO uma lição bloqueada QUANDO o aluno tenta enviar uma tentativa dela pela API ENTÃO recebe HTTP 403. |  |  |
| AC-026 | DADO meta de 35 PPM / 95% QUANDO o aluno faz 41 PPM / 97% ENTÃO o resultado mostra "meta atingida" e 2 estrelas (pela regra P-02). |  |  |
| AC-027 | DADO nenhum nível publicado QUANDO o aluno abre o painel ENTÃO vê a mensagem "Ainda não há lições disponíveis". |  |  |
| AC-028 | DADO tentativas concluídas ontem e hoje, mas não anteontem QUANDO o aluno abre o painel ENTÃO a sequência mostra 2 dias. |  |  |
| AC-029 | DADO 30 alunos QUANDO o dono abre a lista ENTÃO vê 25 na primeira página e 5 na segunda. |  |  |
| AC-030 | DADO a tela "Criar lição" QUANDO percorrida só com Tab e Enter ENTÃO todos os campos e botões são alcançáveis e têm rótulo. |  |  |
| AC-031 | DADO um dispositivo sem teclado físico (toque) QUANDO abre a prática ENTÃO vê o aviso para usar teclado físico. |  |  |

## 2. Teclados e dispositivos

Em cada ambiente, com teclado ABNT2: faça a lição "Acentos" (`café pão maçã você avó também é está ação lição`) e a lição "Pontuação". Confira se cada acento conta como **um** caractere, se `´` + `a` não gera erro e se o espaço não rola a página.

| Ambiente | Acentos | Pontuação | Pausa ao trocar de janela | Observação |
|---|---|---|---|---|
| Windows · Chrome |  |  |  |  |
| Windows · Firefox |  |  |  |  |
| macOS · Chrome |  |  |  |  |
| macOS · Firefox |  |  |  |  |
| Linux · Chrome |  |  |  |  |
| Linux · Firefox |  |  |  |  |

| Tablet sem teclado físico | Resultado |
|---|---|
| Abrir uma lição mostra "Use um teclado físico para praticar" |  |

## 3. Leitor de tela

Com NVDA (Windows) ou VoiceOver (macOS), só com o teclado:

| Passo | Resultado |
|---|---|
| Entrar na conta e ouvir os erros do formulário |  |
| No painel, encontrar e abrir a próxima lição |  |
| Concluir a lição e ouvir o resultado |  |
| Como dono, criar uma lição e salvar como rascunho |  |

## 4. Antes de publicar

| Item | Feito |
|---|---|
| Decisões D-01, D-02, D-03, D-06 e D-07 respondidas em `spec.md` §10.3 |  |
| Política de privacidade publicada e procedimento de exclusão de conta definido (RNF-03) |  |
| CI verde no GitHub |  |
| HTTPS ativo e `APP_URL` com o endereço público |  |
| `SEED_DONO_SENHA` forte e exclusiva; dono criado com `npm run seed` |  |
| E-mail de recuperação recebido de verdade |  |
| A hospedagem sobrescreve `X-Forwarded-For` |  |
| Backup diário ativo e **uma restauração testada** |  |
| `npm run manutencao` agendado uma vez por dia |  |
| Rollback para a versão anterior testado uma vez |  |
