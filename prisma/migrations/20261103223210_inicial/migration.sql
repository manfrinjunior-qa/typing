-- CreateEnum
CREATE TYPE "Papel" AS ENUM ('ALUNO', 'DONO');

-- CreateEnum
CREATE TYPE "TipoLicao" AS ENUM ('TECLAS', 'PALAVRAS', 'FRASES', 'TEXTO_LIVRE', 'DESAFIO_TEMPO');

-- CreateEnum
CREATE TYPE "StatusLicao" AS ENUM ('RASCUNHO', 'PUBLICADA', 'ARQUIVADA');

-- CreateTable
CREATE TABLE "Usuario" (
    "id" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "papel" "Papel" NOT NULL DEFAULT 'ALUNO',
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ultimoAcesso" TIMESTAMP(3),

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sessao" (
    "id" TEXT NOT NULL,
    "usuarioId" UUID NOT NULL,
    "expiraEm" TIMESTAMP(3) NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Sessao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TokenRecuperacao" (
    "id" UUID NOT NULL,
    "usuarioId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiraEm" TIMESTAMP(3) NOT NULL,
    "usadoEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TokenRecuperacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Nivel" (
    "id" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "ordem" INTEGER NOT NULL,
    "arquivadoEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Nivel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Licao" (
    "id" UUID NOT NULL,
    "nivelId" UUID NOT NULL,
    "titulo" TEXT NOT NULL,
    "tipo" "TipoLicao" NOT NULL,
    "ordem" INTEGER NOT NULL,
    "conteudo" TEXT NOT NULL,
    "teclasFoco" TEXT[],
    "metaPpm" INTEGER NOT NULL,
    "metaPrecisao" INTEGER NOT NULL,
    "tempoLimiteS" INTEGER,
    "exigeAnterior" BOOLEAN NOT NULL DEFAULT true,
    "mostraTeclado" BOOLEAN NOT NULL DEFAULT true,
    "permiteBackspace" BOOLEAN NOT NULL DEFAULT false,
    "status" "StatusLicao" NOT NULL DEFAULT 'RASCUNHO',
    "versao" INTEGER NOT NULL DEFAULT 1,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Licao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tentativa" (
    "id" UUID NOT NULL,
    "usuarioId" UUID NOT NULL,
    "licaoId" UUID NOT NULL,
    "licaoVersao" INTEGER NOT NULL,
    "variacao" INTEGER NOT NULL,
    "textoUsado" TEXT NOT NULL,
    "metaPpm" INTEGER NOT NULL,
    "metaPrecisao" INTEGER NOT NULL,
    "duracaoMs" INTEGER NOT NULL,
    "toquesTotal" INTEGER NOT NULL,
    "toquesCorretos" INTEGER NOT NULL,
    "erros" INTEGER NOT NULL,
    "ppm" DECIMAL(6,2) NOT NULL,
    "precisao" DECIMAL(5,2) NOT NULL,
    "errosPorTecla" JSONB NOT NULL,
    "aprovada" BOOLEAN NOT NULL,
    "estrelas" INTEGER NOT NULL,
    "registroToques" JSONB,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Tentativa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditoriaConteudo" (
    "id" UUID NOT NULL,
    "usuarioId" UUID NOT NULL,
    "entidade" TEXT NOT NULL,
    "entidadeId" UUID NOT NULL,
    "acao" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditoriaConteudo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RateLimit" (
    "chave" TEXT NOT NULL,
    "contagem" INTEGER NOT NULL,
    "janelaFim" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RateLimit_pkey" PRIMARY KEY ("chave")
);

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");

-- CreateIndex
CREATE INDEX "Sessao_usuarioId_idx" ON "Sessao"("usuarioId");

-- CreateIndex
CREATE UNIQUE INDEX "TokenRecuperacao_tokenHash_key" ON "TokenRecuperacao"("tokenHash");

-- CreateIndex
CREATE INDEX "TokenRecuperacao_usuarioId_idx" ON "TokenRecuperacao"("usuarioId");

-- CreateIndex
CREATE INDEX "Licao_nivelId_status_idx" ON "Licao"("nivelId", "status");

-- CreateIndex
CREATE INDEX "Tentativa_usuarioId_licaoId_criadoEm_idx" ON "Tentativa"("usuarioId", "licaoId", "criadoEm");

-- CreateIndex
CREATE INDEX "Tentativa_usuarioId_criadoEm_idx" ON "Tentativa"("usuarioId", "criadoEm");

-- CreateIndex
CREATE INDEX "AuditoriaConteudo_entidade_entidadeId_idx" ON "AuditoriaConteudo"("entidade", "entidadeId");

-- AddForeignKey
ALTER TABLE "Sessao" ADD CONSTRAINT "Sessao_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TokenRecuperacao" ADD CONSTRAINT "TokenRecuperacao_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Licao" ADD CONSTRAINT "Licao_nivelId_fkey" FOREIGN KEY ("nivelId") REFERENCES "Nivel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tentativa" ADD CONSTRAINT "Tentativa_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tentativa" ADD CONSTRAINT "Tentativa_licaoId_fkey" FOREIGN KEY ("licaoId") REFERENCES "Licao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Restrições que o Prisma não expressa (plan.md, seção 6.2)
-- ---------------------------------------------------------------------------

-- Ordem única entre níveis ativos
CREATE UNIQUE INDEX "Nivel_ordem_ativos_key" ON "Nivel"("ordem") WHERE "arquivadoEm" IS NULL;

-- Posição única da lição dentro do nível, entre as não arquivadas
CREATE UNIQUE INDEX "Licao_nivelId_ordem_ativas_key" ON "Licao"("nivelId", "ordem") WHERE "status" <> 'ARQUIVADA';

ALTER TABLE "Nivel" ADD CONSTRAINT "Nivel_ordem_check" CHECK ("ordem" >= 1);
ALTER TABLE "Licao" ADD CONSTRAINT "Licao_ordem_check" CHECK ("ordem" >= 1);
ALTER TABLE "Licao" ADD CONSTRAINT "Licao_metaPpm_check" CHECK ("metaPpm" BETWEEN 0 AND 200);
ALTER TABLE "Licao" ADD CONSTRAINT "Licao_metaPrecisao_check" CHECK ("metaPrecisao" BETWEEN 0 AND 100);
ALTER TABLE "Licao" ADD CONSTRAINT "Licao_tempoLimiteS_check" CHECK ("tempoLimiteS" IS NULL OR "tempoLimiteS" BETWEEN 30 AND 600);
ALTER TABLE "Tentativa" ADD CONSTRAINT "Tentativa_precisao_check" CHECK ("precisao" BETWEEN 0 AND 100);
ALTER TABLE "Tentativa" ADD CONSTRAINT "Tentativa_toques_check" CHECK ("toquesCorretos" <= "toquesTotal");
ALTER TABLE "Tentativa" ADD CONSTRAINT "Tentativa_estrelas_check" CHECK ("estrelas" BETWEEN 0 AND 3);

-- E-mail sempre normalizado em minúsculas
ALTER TABLE "Usuario" ADD CONSTRAINT "Usuario_email_lower_check" CHECK ("email" = lower("email"));
