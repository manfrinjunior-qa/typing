# api.md — Teclar: contratos da API

> Base: [`plan.md`](plan.md) §7. Implementação em [`app/api`](../app/api). Testes: [`tests/integration`](../tests/integration).

## Convenções

- JSON em requisição e resposta. Autenticação por cookie `teclar_sessao` (`HttpOnly`, `SameSite=Lax`, `Secure` em produção).
- Mutações (`POST`/`PATCH`) com cabeçalho `Origin` de outro site recebem **403** (CSRF).
- Toda resposta traz `x-request-id`, também presente nos logs.
- Corpo limitado a 16 KB (128 KB nas lições do dono; 64 KB em `POST /api/tentativas`). Acima disso: **413**.
- Erro, sempre neste formato (sem stack trace):

```json
{ "erro": { "codigo": "VALIDACAO", "mensagem": "Revise os campos destacados.", "campos": { "titulo": "Máximo de 80 caracteres." } } }
```

| `codigo` | HTTP | Quando |
|---|---|---|
| `VALIDACAO` | 400 | Corpo/parâmetro inválido; `campos` traz o erro de cada campo |
| `NAO_AUTENTICADO` | 401 | Sem sessão válida; login com credenciais erradas |
| `SEM_PERMISSAO` | 403 | Papel errado, lição bloqueada, `Origin` estranho, cadastro fechado |
| `NAO_ENCONTRADO` | 404 | Recurso inexistente **ou de outro aluno** (não revela existência) |
| `CONFLITO` | 409 | Posição ocupada, transição de status inválida, versão da lição mudou |
| `CORPO_GRANDE` | 413 | Corpo acima do limite |
| `IMPLAUSIVEL` | 422 | Registro de toques implausível ou que não corresponde ao texto |
| `LIMITE_EXCEDIDO` | 429 | Rate limit; cabeçalho `Retry-After` em segundos |

## Autenticação (público)

| Rota | Corpo | Sucesso | Erros |
|---|---|---|---|
| `POST /api/auth/cadastro` | `{ nome, email, senha }` | **201** `{ usuario, destino }` + cookie | 400 (inclusive e-mail já usado, com mensagem genérica), 403 (cadastro fechado), 429 (10/h por IP) |
| `POST /api/auth/entrar` | `{ email, senha }` | **200** `{ usuario, destino }` + cookie | 401 "E-mail ou senha incorretos.", 429 (10 por 15 min por IP+e-mail; 50 por IP) |
| `POST /api/auth/sair` | — | **204**, sessão revogada no servidor | — |
| `POST /api/auth/recuperar` | `{ email }` | **202** sempre, exista o e-mail ou não | 429 (5 por 15 min por IP) |
| `POST /api/auth/redefinir` | `{ token, senha }` | **204**; revoga todas as sessões | 400 (token inválido, usado ou expirado — 60 min) |

`destino` é `/painel` para ALUNO e `/admin` para DONO.

## Aluno

| Rota | Papel | Resposta |
|---|---|---|
| `GET /api/aluno/trilha` | ALUNO | Níveis e lições publicadas com estado (`aprovada`/`disponivel`/`bloqueada`), `nivelAtual`, `proximaLicao`, totais |
| `GET /api/aluno/resumo` | ALUNO | `{ ppmMedio, precisaoMedia, tempoTotalMs, licoesAprovadas, licoesTotal, sequenciaDias }` (médias das últimas 20 tentativas; dias no fuso de São Paulo) |
| `GET /api/licoes/:id/iniciar` | ALUNO, DONO | `{ licao, variacao, texto, previa }`. ALUNO: 403 se bloqueada. DONO: qualquer status, `previa: true` |
| `GET /api/licoes/:id/historico` | ALUNO | `{ tentativas }`: até 10 últimas do aluno na lição |
| `POST /api/tentativas` | ALUNO | Ver abaixo |
| `GET /api/tentativas/:id` | ALUNO | Resultado completo: métricas oficiais, histórico, teclas a reforçar, sugestão, próxima lição. 404 se for de outro aluno |

### `POST /api/tentativas`

```json
{
  "id": "2f0c7b0e-5d1a-4a53-9a39-8f8d6c0f3a11",
  "licaoId": "…uuid…",
  "variacao": 0,
  "versao": 3,
  "registro": [[0, "a"], [142, " "], [301, "v"], [455, "a"]]
}
```

- `id`: UUID gerado no cliente. Reenviar o mesmo `id` devolve **200** com a tentativa já gravada (idempotente); a primeira gravação devolve **201**.
- `registro`: `[ms de tempo ativo desde o 1º toque, tecla]`. O primeiro item tem `t = 0`; pausas já vêm descontadas. Teclas especiais por nome (`"Backspace"`).
- `versao` (opcional): versão da lição recebida em `iniciar`. Se a lição mudou: **409**.
- O servidor **ignora** qualquer métrica enviada e reproduz o registro com o mesmo motor do navegador. Recusa com **422** se o intervalo médio entre toques for < 20 ms, se o texto não foi completado (sem tempo limite), se houver toques depois do fim ou depois do tempo limite + 2 s.
- Lição bloqueada: **403**. Limite: 60 envios por hora por aluno (**429**).

Resposta:

```json
{
  "repetida": false,
  "tentativa": { "id": "…", "ppm": 41.2, "precisao": 97, "erros": 3, "toquesTotal": 312, "duracaoMs": 108000,
                 "aprovada": true, "estrelas": 2, "metaPpm": 35, "metaPrecisao": 95, "errosPorTecla": { "c": { "v": 2 } } },
  "liberou": { "licoes": [{ "id": "…", "titulo": "Frases curtas" }], "niveis": [] },
  "proximaLicaoId": "…"
}
```

## Dono (`/api/admin/*`, papel DONO — ALUNO recebe 403)

| Rota | Corpo / query | Resposta |
|---|---|---|
| `GET /api/admin/niveis` | — | `{ niveis }` (ativos primeiro, com `totalLicoes`) |
| `POST /api/admin/niveis` | `{ nome, descricao?, ordem }` | **201** `{ nivel }`; 409 se a posição estiver ocupada |
| `PATCH /api/admin/niveis/:id` | `{ nome?, descricao?, ordem?, arquivado? }` | `{ nivel }`. Mover para posição ocupada **troca** os dois níveis |
| `GET /api/admin/licoes?nivelId=&status=` | filtros opcionais | `{ licoes }` |
| `POST /api/admin/licoes` | `{ licao: {…}, publicar?: boolean }` | **201** `{ licao }` como rascunho (ou publicada) |
| `GET /api/admin/licoes/:id` | — | `{ licao }` |
| `PATCH /api/admin/licoes/:id` | `{ licao: {…}, publicar?: boolean }` | `{ licao }`. Lição publicada: `versao + 1` |
| `POST /api/admin/licoes/:id/publicar` | — | `RASCUNHO → PUBLICADA` |
| `POST /api/admin/licoes/:id/arquivar` | — | `RASCUNHO/PUBLICADA → ARQUIVADA` |
| `POST /api/admin/licoes/:id/desarquivar` | — | `ARQUIVADA → RASCUNHO` (409 se a posição foi ocupada) |
| `POST /api/admin/licoes/:id/duplicar` | — | **201** cópia em rascunho, na última posição do nível |
| `POST /api/admin/licoes/:id/mover` | `{ ordem }` | Troca de posição com a lição ocupante |
| `GET /api/admin/alunos?busca=&pagina=` | busca por nome/e-mail | `{ alunos, pagina, porPagina: 25, total, totalPaginas }` |

Objeto `licao` (validação em [`src/server/validation/conteudo.ts`](../src/server/validation/conteudo.ts), a mesma usada no formulário):

| Campo | Regra |
|---|---|
| `titulo` | 2–80 caracteres |
| `nivelId` | UUID de nível ativo |
| `ordem` | inteiro ≥ 1, única entre as não arquivadas do nível (409 "Já existe uma lição nesta posição.") |
| `tipo` | `TECLAS` · `PALAVRAS` · `FRASES` · `TEXTO_LIVRE` · `DESAFIO_TEMPO` |
| `conteudo` | Só caracteres do ABNT2 (erro indica a posição); variações separadas por linha em branco; até 20 variações de até 2.000 caracteres |
| `teclasFoco` | lista de caracteres únicos (normalizados em minúsculas) |
| `metaPpm` · `metaPrecisao` | 0–200 · 0–100 |
| `tempoLimiteS` | `null` ou 30–600; **obrigatório** em `DESAFIO_TEMPO` |
| `exigeAnterior` · `mostraTeclado` · `permiteBackspace` | booleanos (padrão `true` · `true` · `false`) |

Todas as ações de conteúdo ficam registradas em `AuditoriaConteudo` (quem, o quê, quando).

## Músicas (dono, `/api/admin/musicas`)

| Rota | Corpo | Resposta |
|---|---|---|
| `GET /api/admin/musicas` | — | `{ musicas }` |
| `POST /api/admin/musicas` | `{ musica: {…}, publicar?: boolean }` | **201** `{ musica }`; 400 com a linha do problema; 409 se a posição na trilha estiver ocupada |
| `GET /api/admin/musicas/:id` | — | `{ musica }` com linhas e vocabulário |
| `PATCH /api/admin/musicas/:id` | `{ musica: {…}, publicar?: boolean }` | `{ musica }`. Publicada: `versao + 1` |
| `POST /api/admin/musicas/:id/{publicar,arquivar,desarquivar}` | — | Muda também a lição da trilha. Publicar exige direitos confirmados e, conforme os modos, a tradução completa |

Campos de `musica` em [`src/server/validation/musica.ts`](../src/server/validation/musica.ts). Uma lição do tipo `MUSICA` responde 409 às rotas de editar, publicar, arquivar e duplicar lições.

## Músicas (aluno com conta)

| Rota | Corpo | Resposta |
|---|---|---|
| `PUT /api/musicas/:id/progresso` | `{ versao, modo, registro }` com os toques das linhas concluídas (vazio apaga) | `{ linhaAtual }`; 422 se parar no meio de uma linha |
| `POST /api/musicas/tentativas` | `{ id, musicaId, versao, modo, registro }` | **201** `{ ppm, precisao, precisaoTraducao, aprovada, estrelas, proxima }`, recalculado no servidor; **200** se o `id` já foi gravado |

`modo`: `INGLES`, `VER` ou `DIGITAR` para letra em inglês; `null` para português. O visitante não usa estas rotas: o progresso dele fica no navegador.
