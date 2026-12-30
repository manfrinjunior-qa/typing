spec-musicas.md — Módulo de Músicas (com músicas em inglês e tradução)

Versão: 0.1 (rascunho para revisão) · Data: 30/12/2026
Tipo: adendo ao spec.md v0.1. Segue a mesma numeração: começa em RF-016 e AC-032.
Estado: em revisão. Nenhuma implementação foi iniciada.
Exemplos: todas as músicas, artistas e letras deste documento e das imagens são fictícios.

0. Resumo da análise
Item	Situação
Tipo de trabalho	Evolução do sistema especificado em spec.md (ainda não implementado)
Fontes	Pedidos do dono do produto + protótipos das telas 5 a 8 (seção 11)
O que muda	Novo conteúdo "Música", novo menu do aluno, nova tela de prática e cadastro pelo dono
O que não muda	Motor de digitação, métricas (PPM e precisão), regras de desbloqueio e autenticação do spec.md são reaproveitados

Pedidos do dono do produto (fatos):

Ter um menu para digitar músicas, que o dono cadastra como lição.
O dono escolhe se a música aparece em outro menu ou como lição de um nível.
Ter uma versão em inglês: o aluno digita a letra em inglês e, abaixo de cada linha, digita a tradução.
1. Contexto
1.1 Problema

Treinar digitação só com frases soltas é cansativo. Com letras de música, a prática fica mais envolvente. Com músicas em inglês, o aluno treina digitação e vocabulário ao mesmo tempo.

1.2 Usuários
Papel	O que faz neste módulo
Aluno	Escolhe músicas no menu, pratica, digita a tradução nas músicas em inglês
Dono	Cadastra a música, a letra, o áudio, a tradução e o vocabulário e decide onde ela aparece
2. Objetivos
O aluno pratica com músicas tanto num menu próprio quanto dentro da trilha.
O aluno de inglês pratica a letra original e a tradução, linha por linha.
O dono cadastra tudo sem programação, numa tela só (imagem 7).

Indicadores sugeridos (metas a definir com o dono): quantas músicas cada aluno pratica por semana; quantos alunos concluem as músicas em inglês no modo "digitar tradução"; precisão média na tradução.

3. Escopo
3.1 Incluído
Cadastro de músicas pelo dono, em português ou inglês.
Posicionamento no menu Músicas, num nível da trilha ou nos dois.
Letra por linhas, áudio opcional e sincronização dos tempos de cada linha.
Menu Músicas do aluno, com busca, filtros e "continuar de onde parou".
Prática linha a linha com os modos Seguir a música e No meu tempo.
Músicas em inglês: tradução cadastrada por linha, modos bilíngues, digitação da tradução, vocabulário por linha e métricas separadas.
Confirmação de direitos autorais no cadastro.
3.2 Excluído (seção 9)
Tradução livre (escrita pelo aluno sem modelo) com correção automática.
Outros idiomas além de português e inglês.
Busca de letras ou áudios em serviços externos.
4. Requisitos funcionais

Prioridade: M = obrigatório · S = desejável. Papéis como no spec.md.

RF-016 — Cadastrar música (dono) · M
Campos:
Campo	Regra
Título	obrigatório, 1–100 caracteres
Artista	obrigatório, 1–100 caracteres
Gênero	lista configurável (inicial: Pop, Sertanejo, MPB, Rock, Gospel, Infantil)
Dificuldade	Fácil, Média ou Difícil
Idioma da letra	Português ou Inglês
Capa	imagem opcional, JPG/PNG/WebP, até 2 MB, recortada em formato quadrado
Letra	obrigatória; de 1 a 200 linhas; até 120 caracteres por linha; linhas vazias são ignoradas
Metas	PPM mínimo (0–200) e precisão mínima (0–100%)
Modo permitido	Aluno escolhe / Só seguindo a música / Só no tempo do aluno
Status	RASCUNHO, PUBLICADA ou ARQUIVADA (igual às lições, RF-005)
Regras: os caracteres válidos são os do spec.md (RF-005). Para letra em inglês vale o mesmo conjunto, já que o inglês não precisa de caracteres extras.
Erros: validação por campo; linha longa demais → indicar o número da linha.
Permissões: DONO.
RF-017 — Onde a música aparece · M
Opções (imagem 7, seção 2):
Menu Músicas: aparece só no menu. Campo extra: "liberar a partir de" (sempre liberada, ou depois de concluir o nível X).
Lição de um nível: entra na trilha como uma lição do tipo MUSICA. Campos: nível e posição. Segue as regras de desbloqueio do RF-009.
Nos dois lugares: as duas coisas ao mesmo tempo.
Regras:
Uma música tem um único cadastro, mesmo aparecendo nos dois lugares. Editar a música reflete nos dois lugares.
Concluir a música pelo menu também conta para a lição da trilha, e vice-versa (premissa PM-01).
O dono pode criar um nível novo só de músicas (ex.: "Nível 7 — Músicas") pela tela de níveis existente (RF-004).
Resultado observável: a prévia "Como o aluno vai ver" mostra onde a música vai aparecer.
RF-018 — Opções da letra · S
Aceitar letra sem acento: se ligado, digitar "a" no lugar de "á" (e assim por diante) conta como acerto.
Pular refrão repetido: se ligado, uma linha idêntica a uma anterior (ignorando maiúsculas e espaços nas pontas) aparece só na primeira vez.
RF-019 — Áudio e sincronização (dono) · S
Áudio: MP3 ou M4A, até 15 MB e 10 minutos. É opcional; sem áudio, só o modo "No meu tempo" fica disponível.
Sincronização: cada linha tem um tempo de início (mm:ss). Há duas formas de preencher:
Digitando o tempo em cada linha.
"Marcar ouvindo a música": o áudio toca e o dono aperta Espaço no começo de cada linha; o tempo é gravado na linha atual.
Regras: os tempos precisam ser crescentes; o último tempo deve ser menor que a duração do áudio. Sem todos os tempos preenchidos, o modo "Seguir a música" fica indisponível.
RF-020 — Menu Músicas (aluno) · M
Comportamento (imagem 5): item "Músicas" no menu principal; grade de cartões (capa, título, artista, gênero, dificuldade, nº de linhas, selo "Com áudio", estado).
Filtros: busca por título ou artista, gênero, dificuldade e idioma (Português / Inglês).
Estados do cartão: Nova · Em andamento · Melhor: X PPM · Bloqueada ("Libera no Nível X").
Continuar de onde parou: destaque com a última música não concluída e a linha em que o aluno parou.
Estados da tela: carregando; vazio ("Ainda não há músicas"); filtro sem resultado; erro com "Tentar de novo".
RF-021 — Praticar música (aluno) · M
Comportamento (imagem 6): a letra aparece linha por linha. As linhas concluídas ficam marcadas, a linha atual fica em destaque e as próximas aparecem esmaecidas.
Modos:
Seguir a música: o áudio toca e a letra avança no tempo de cada linha. A barra da linha atual mostra quanto falta para a próxima.
No meu tempo: a letra só avança quando o aluno termina a linha. O áudio, se houver, fica de fundo e pode ser pausado.
Regras:
Erros, PPM e precisão seguem o RF-010 e o RF-011.
No modo "Seguir a música", se a música chega à próxima linha antes de o aluno terminar a atual, o aluno continua na linha dele e a linha não conta como "no ritmo" (premissa PM-02).
O indicador "No ritmo" conta as linhas terminadas antes do início da linha seguinte.
O progresso (linha atual) é salvo ao sair, para o "continuar".
RF-022 — Tradução por linha (dono, músicas em inglês) · M
Comportamento: quando o idioma da letra é Inglês, o cadastro ganha uma coluna Tradução ao lado de cada linha.
Regras:
A tradução é obrigatória para publicar se o dono ativar os modos com tradução (padrão: ativados).
Mesmo limite de caracteres e mesmo conjunto válido da letra.
Pode ser colada de uma vez: o número de linhas da tradução tem que ser igual ao da letra. Se for diferente, o sistema mostra qual linha está sobrando ou faltando.
Permissões: DONO.
RF-023 — Modos bilíngues (aluno) · M

O aluno escolhe o modo no topo da tela (imagem 8):

Modo	O que o aluno digita	O que ele vê
Só inglês	A letra em inglês	A tradução fica escondida; há um botão "Mostrar tradução desta linha"
Inglês + ver tradução	A letra em inglês	A tradução aparece abaixo de cada linha, só para leitura
Inglês + digitar tradução	A letra em inglês e depois a tradução	A tradução cadastrada aparece esmaecida e é preenchida conforme ele digita
O dono pode desligar modos na música (ex.: obrigar "digitar tradução" numa aula de inglês).
A escolha do modo fica salva por aluno e é reaproveitada na próxima música em inglês.
RF-024 — Fluxo de duas etapas por linha · M
No modo Inglês + digitar tradução, cada linha tem duas etapas:
"1 · Digite em inglês": digitar a linha original.
"2 · Agora digite a tradução": aparece logo abaixo, só depois que a etapa 1 termina.
A linha só é concluída depois das duas etapas.
As linhas concluídas mostram o inglês em cima e a tradução embaixo (letra bilíngue).
RF-025 — Métricas separadas · M
Precisão no inglês e precisão na tradução são calculadas separadamente (fórmula do RF-011).
O PPM usa todos os caracteres corretos das duas etapas.
O resultado mostra os dois números. A aprovação exige a meta de precisão nas duas (premissa PM-03).
RF-026 — Vocabulário da linha · S
O dono cadastra até 5 pares "termo em inglês = significado" por linha.
O aluno vê esses pares como etiquetas abaixo da linha atual ("Palavras desta linha").
No resultado da música aparece a lista de palavras da música, para revisar.
RF-027 — Player na prática · M (quando há áudio)
Tocar/pausar, barra de tempo e volume.
Pausar enquanto traduz: no modo "digitar tradução", o áudio pausa ao final da linha em inglês e volta na linha seguinte.
Ouvir esta linha de novo: toca o trecho da linha atual (do tempo dela até o início da próxima).
O áudio só começa depois de uma ação do aluno (regra dos navegadores para áudio automático).
RF-028 — Resultado da música · M
Igual ao RF-013, mais: linhas no ritmo (se houver áudio), precisão no inglês e na tradução (músicas em inglês) e lista de vocabulário.
Aprovação: PPM ≥ meta e precisão ≥ meta (nas duas, quando houver tradução). Se a música for lição da trilha, a aprovação libera a próxima lição (RF-009).
RF-029 — Direitos autorais da letra e do áudio · M
Publicar só é possível com a caixa marcada: "Confirmo que tenho autorização para usar esta letra e este áudio na plataforma".
O sistema registra quem confirmou e quando.
O dono pode retirar uma música rapidamente (arquivar). O áudio deixa de ser servido em até 5 minutos.
5. Requisitos não funcionais (complementam o spec.md)
ID	Requisito
RNF-M1	Armazenamento de mídia: capas e áudios num armazenamento de arquivos (bucket), não no banco. O áudio é entregue por links temporários (expiram em 1 hora) só para alunos com acesso à música.
RNF-M2	Desempenho do áudio: o áudio começa a tocar sem baixar o arquivo inteiro (streaming / requisições por faixa).
RNF-M3	Sincronia: a troca de linha no modo "Seguir a música" usa o tempo do próprio player de áudio, não um cronômetro separado. Assim, pausar ou travar o áudio não descompassa a letra.
RNF-M4	Acessibilidade: o texto em inglês é marcado com lang="en" para leitores de tela; o player funciona pelo teclado; a etapa atual ("Digite em inglês" / "Digite a tradução") é anunciada.
RNF-M5	Validação de uploads: o tipo do arquivo é checado pelo conteúdo, não só pela extensão; limites de tamanho do RF-016 e do RF-019.
6. Critérios de aceite

Cadastro (dono)

AC-032 (RF-016) — DADO um dono QUANDO salva uma música com título, artista e letra válidos ENTÃO ela fica como rascunho e não aparece para os alunos.
AC-033 (RF-016) — DADO uma letra com uma linha de 130 caracteres QUANDO o dono salva ENTÃO recebe erro indicando o número dessa linha.
AC-034 (RF-017) — DADO uma música publicada com "Nos dois lugares" no Nível 7, posição 1 QUANDO o aluno abre o menu Músicas e a trilha ENTÃO vê a música nos dois lugares.
AC-035 (RF-017) — DADO uma música só no menu, com "liberar após o Nível 3" QUANDO um aluno no Nível 2 abre o menu ENTÃO vê o cartão bloqueado com "Libera no Nível 3".
AC-036 (RF-017) — DADO uma música nos dois lugares QUANDO o aluno a conclui pelo menu ENTÃO a lição correspondente aparece como concluída na trilha.
AC-037 (RF-019) — DADO tempos fora de ordem (0:25 antes de 0:18) QUANDO o dono salva ENTÃO recebe erro indicando a linha.
AC-038 (RF-019) — DADO uma música sem áudio QUANDO o aluno abre a prática ENTÃO só o modo "No meu tempo" está disponível.
AC-039 (RF-022) — DADO uma música em inglês com 14 linhas e tradução com 13 QUANDO o dono tenta publicar ENTÃO a publicação é recusada e a linha sem tradução é indicada.
AC-040 (RF-029) — DADO a caixa de direitos autorais desmarcada QUANDO o dono clica em Publicar ENTÃO a publicação é recusada.
AC-041 (RF-029) — DADO uma música publicada QUANDO o dono a arquiva ENTÃO ela some do menu e da trilha, e o link do áudio para de funcionar em até 5 minutos.

Menu e prática

AC-042 (RF-020) — DADO músicas de vários gêneros QUANDO o aluno filtra por "Inglês" e "Pop" ENTÃO só aparecem músicas que têm os dois.
AC-043 (RF-020, RF-021) — DADO um aluno que saiu na linha 3 QUANDO volta ao menu ENTÃO o destaque "Continue de onde parou" mostra a música e "Linha 3 de 16", e ao continuar a prática começa na linha 3.
AC-044 (RF-021) — DADO o modo "Seguir a música" QUANDO o áudio chega ao tempo da linha 4 com o aluno ainda na linha 3 ENTÃO o aluno continua na linha 3 e ela não conta como "no ritmo".
AC-045 (RF-021) — DADO o modo "No meu tempo" QUANDO o aluno termina a linha ENTÃO a próxima linha fica ativa, independente do áudio.
AC-046 (RF-018) — DADO "aceitar sem acento" ligado QUANDO o aluno digita "a" onde a letra tem "á" ENTÃO conta como acerto.
AC-047 (RF-018) — DADO "pular refrão repetido" ligado e um refrão de 4 linhas que aparece 3 vezes QUANDO o aluno pratica ENTÃO digita essas 4 linhas uma vez só.

Inglês e tradução

AC-048 (RF-023) — DADO o modo "Só inglês" QUANDO a linha aparece ENTÃO a tradução não é exibida até o aluno clicar em "Mostrar tradução desta linha".
AC-049 (RF-024) — DADO o modo "digitar tradução" QUANDO o aluno termina a linha em inglês ENTÃO aparece "2 · Agora digite a tradução" abaixo dela e o cursor vai para o início da tradução.
AC-050 (RF-024) — DADO o modo "digitar tradução" QUANDO o aluno terminou o inglês, mas não a tradução ENTÃO a linha não é marcada como concluída.
AC-051 (RF-025) — DADO 96% no inglês e 90% na tradução, com meta de 92% QUANDO a música termina ENTÃO o resultado mostra as duas precisões e "meta não atingida".
AC-052 (RF-023) — DADO um dono que desligou o modo "Só inglês" numa música QUANDO o aluno abre a prática ENTÃO esse modo não aparece.
AC-053 (RF-027) — DADO o modo "digitar tradução" com áudio QUANDO o aluno termina a linha em inglês ENTÃO o áudio pausa e volta a tocar quando a próxima linha começa.
AC-054 (RF-026) — DADO uma linha com 3 pares de vocabulário QUANDO ela é a linha atual ENTÃO os 3 pares aparecem abaixo dela.
AC-055 (RNF-M4) — DADO um leitor de tela QUANDO a linha em inglês é lida ENTÃO ela é lida com pronúncia em inglês (lang="en").
7. Dados
7.1 Novas entidades
Entidade	Campos principais	Restrições
Musica	id, titulo, artista, genero, dificuldade, idioma (PT/EN), capa_url, audio_url, audio_duracao_ms, opcoes (sem_acento, pular_refrao), modos_permitidos, meta_ppm, meta_precisao, no_menu (bool), menu_libera_apos_nivel_id, status, direitos_confirmados_por, direitos_confirmados_em, versao	—
MusicaLinha	id, musica_id, ordem, texto, traducao (só EN), inicio_ms	(musica_id, ordem) única; inicio_ms crescente
MusicaVocabulo	id, linha_id, termo, significado	até 5 por linha
ProgressoMusica	usuario_id, musica_id, linha_atual, modo, atualizado_em	PK (usuario_id, musica_id)
7.2 Mudanças em entidades existentes
Licao: novo tipo MUSICA e campo musica_id (obrigatório quando o tipo é MUSICA). O conteúdo vem da música, não do campo conteudo.
Tentativa: novos campos opcionais: musica_id, modo, precisao_traducao, linhas_no_ritmo, linhas_total.
Como na regra original, a tentativa guarda uma cópia do texto e da tradução usados (AC-011 do spec.md).
7.3 Arquivos
Capas e áudios num bucket privado; o banco guarda só o caminho.
8. Segurança
Upload de capa e áudio só para DONO; tipo validado pelo conteúdo; nome do arquivo gerado pelo servidor.
Links de áudio temporários e verificados por aluno, para não virar um "baixador de músicas" aberto.
Letra e tradução são exibidas como texto puro (sem HTML).
Registro de auditoria: cadastro, publicação, arquivamento e confirmação de direitos.
9. Fora do escopo
Item	Motivo
Tradução livre do aluno com correção automática (ex.: por IA)	Uma tradução livre não pode ser corrigida letra por letra; exige outra forma de avaliação (decisão DM-01)
Idiomas além de PT e EN	Não pedido
Buscar letras ou áudios na internet automaticamente	Risco de direitos autorais; o conteúdo vem só do dono
Karaokê com voz / gravação do aluno	Não pedido
10. Dúvidas e premissas
10.1 Premissas provisórias
ID	Premissa
PM-01	Concluir a música pelo menu conta para a lição da trilha e vice-versa
PM-02	No modo "Seguir a música", o aluno nunca é empurrado para a próxima linha; ele só perde o "no ritmo"
PM-03	Nas músicas com tradução, a meta de precisão vale para o inglês e para a tradução
PM-04	A tradução que o aluno digita é a do dono (cópia), para ser corrigida letra por letra
PM-05	Interface sempre em português; só a letra pode estar em inglês
10.2 Decisões pendentes
ID	Pergunta	O que depende
DM-01	Vamos querer, no futuro, que o aluno traduza sozinho (sem modelo)? Se sim, a correção será pelo professor ou por IA?	Fase 2
DM-02	Como a plataforma vai obter licença das letras e dos áudios das músicas reais (editoras, gravadoras; no Brasil, a execução de áudio também envolve o ECAD)?	Lançamento com músicas reais. Recomendado confirmar com um advogado
DM-03	O áudio pode ser hospedado pela plataforma, ou só a letra (com o aluno ouvindo em outro app)?	RF-019, RF-027 e custos de armazenamento
DM-04	Haverá lista de vocabulário por música para estudar fora da prática?	RF-026
11. Protótipos

Músicas e letras fictícias.

11.1 Menu de músicas (aluno) — RF-020

Menu de músicas

11.2 Digitando a música — RF-021, RF-027

Digitando a música

11.3 Dono: cadastrar música — RF-016 a RF-019, RF-029

Cadastrar música

Para músicas em inglês, esta tela ganha a coluna Tradução e o vocabulário por linha (RF-022 e RF-026). Essas partes ainda não estão desenhadas.

11.4 Música em inglês com tradução — RF-023 a RF-026

Música em inglês com tradução

12. Impacto no plan.md (resumo para atualização)
Componentes novos: server/services/musicas (cadastro, posicionamento, sincronia, tradução), server/storage (bucket + links temporários), UI MenuMusicas, PraticaMusica, FormMusica, PlayerSincronizado.
Motor de digitação: reaproveitado. Cada etapa de cada linha (inglês, tradução) é uma sequência separada; um novo módulo sessao-musica controla linha, etapa, modo e "no ritmo".
Dependência nova: armazenamento de arquivos compatível com S3 (ex.: o do provedor de hospedagem).
Migração: só adiciona tabelas e colunas (sem risco para os dados existentes).
Riscos: licenciamento (DM-02); sincronia em conexões lentas (mitigada pelo RNF-M3); custo de banda do áudio (DM-03).
13. Tarefas sugeridas (para entrar no tasks.md)
ID	Tarefa	Requisitos
T100	Resolver DM-01 a DM-03	10.2
T101	Migração: Musica, MusicaLinha, MusicaVocabulo, ProgressoMusica; tipo MUSICA em Licao; campos novos em Tentativa	7
T102	Armazenamento de capa e áudio + links temporários	RNF-M1, RNF-M5
T103	API de cadastro de música (validações, tradução, vocabulário, direitos)	RF-016, RF-018, RF-022, RF-026, RF-029
T104	Posicionamento menu/nível e integração com desbloqueio	RF-017
T105	Módulo sessao-musica (linhas, etapas, modos, no ritmo, refrão, sem acento) com testes de unidade	RF-018, RF-021, RF-024, RF-025
T106	API de prática e tentativa de música (recálculo no servidor, progresso)	RF-021, RF-025, RF-028
T107	Tela do dono: cadastrar música + sincronização "marcar ouvindo"	RF-016 a RF-019, RF-022, RF-026
T108	Tela do aluno: menu Músicas	RF-020
T109	Tela do aluno: prática + player sincronizado	RF-021, RF-027
T110	Modos bilíngues e fluxo de duas etapas	RF-023, RF-024, RF-026
T111	Resultado da música	RF-028
T112	E2E: dono cadastra música em inglês → aluno pratica com tradução → aprovação libera a próxima lição	AC-034, AC-036, AC-049 a AC-051
T113	Acessibilidade do player e do texto em inglês	RNF-M4, AC-055
14. Prompt para implementação

Copie o texto abaixo para a IA ou a equipe que vai desenvolver. Ele foi feito para ser usado junto com o Prompt Mestre (Spec-Driven Development) e os arquivos spec.md, plan.md, tasks.md e spec-musicas.md.

text
Contexto: você vai evoluir a plataforma de digitação "Teclar" seguindo o processo
orientado a especificações do Prompt Mestre. Os documentos de base são spec.md,
plan.md e tasks.md. O novo módulo está descrito em spec-musicas.md (RF-016 a RF-029,
AC-032 a AC-055), com protótipos nas imagens 05 a 08.

Objetivo: implementar o Módulo de Músicas:
1. O dono cadastra músicas (PT ou EN) com letra por linhas, capa, áudio opcional,
   tempos de cada linha, metas e confirmação de direitos autorais.
2. O dono decide onde a música aparece: menu "Músicas", lição de um nível da trilha,
   ou os dois. É um único cadastro, e o progresso é compartilhado.
3. O aluno pratica linha por linha, nos modos "Seguir a música" (sincronizado com o
   áudio) ou "No meu tempo".
4. Músicas em inglês: o dono cadastra a tradução e até 5 itens de vocabulário por
   linha. O aluno escolhe "Só inglês", "Inglês + ver tradução" ou "Inglês + digitar
   tradução". No último modo, cada linha tem duas etapas: digitar o inglês e depois
   digitar a tradução logo abaixo. Precisão do inglês e da tradução são medidas
   separadamente, e a aprovação exige as duas.

Regras obrigatórias:
- Reaproveite o typing-engine existente. Não crie um segundo cálculo de PPM ou de
  precisão. Crie um módulo puro "sessao-musica" para linhas, etapas e modos.
- O servidor recalcula o resultado a partir do registro de toques (ADR-04 do plan.md).
- Áudio e capa ficam em armazenamento de arquivos privado, com links temporários.
  Nunca grave mídia no banco.
- A troca de linha no modo "Seguir a música" usa o tempo do player de áudio.
- Letra e tradução são sempre texto puro.
- Não inclua letras de músicas reais em seeds, testes ou exemplos. Use apenas textos
  fictícios.
- Respeite as premissas PM-01 a PM-05. Não decida as pendências DM-01 a DM-04: liste-as
  e pergunte.

Entregas, nesta ordem:
1. Atualize plan.md com a seção do módulo de músicas (componentes, dados, API,
   armazenamento, riscos) usando a seção 12 de spec-musicas.md.
2. Atualize tasks.md com as tarefas T100 a T113, cada uma com dependências, arquivos,
   critério de conclusão e testes.
3. Só então implemente, tarefa por tarefa, rodando os testes de cada AC citado.
4. Ao final, entregue o relatório no formato da seção 17 do Prompt Mestre, sem
   inventar resultados de testes.
