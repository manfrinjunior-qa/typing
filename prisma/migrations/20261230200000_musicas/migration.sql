-- CreateEnum
CREATE TYPE "IdiomaMusica" AS ENUM ('PT', 'EN');

-- CreateEnum
CREATE TYPE "DificuldadeMusica" AS ENUM ('FACIL', 'MEDIA', 'DIFICIL');

-- AlterEnum
ALTER TYPE "TipoLicao" ADD VALUE 'MUSICA';

-- AlterTable
ALTER TABLE "Licao" ADD COLUMN     "musicaId" UUID;

-- AlterTable
ALTER TABLE "Tentativa" ADD COLUMN     "linhasTotal" INTEGER,
ADD COLUMN     "modo" TEXT,
ADD COLUMN     "musicaId" UUID,
ADD COLUMN     "precisaoTraducao" DECIMAL(5,2),
ADD COLUMN     "traducaoUsada" TEXT,
ALTER COLUMN "licaoId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "Musica" (
    "id" UUID NOT NULL,
    "titulo" TEXT NOT NULL,
    "artista" TEXT NOT NULL,
    "genero" TEXT NOT NULL,
    "dificuldade" "DificuldadeMusica" NOT NULL,
    "idioma" "IdiomaMusica" NOT NULL,
    "semAcento" BOOLEAN NOT NULL DEFAULT false,
    "pularRefrao" BOOLEAN NOT NULL DEFAULT false,
    "modos" TEXT[],
    "metaPpm" INTEGER NOT NULL,
    "metaPrecisao" INTEGER NOT NULL,
    "noMenu" BOOLEAN NOT NULL DEFAULT true,
    "naTrilha" BOOLEAN NOT NULL DEFAULT false,
    "menuLiberaAposNivelId" UUID,
    "status" "StatusLicao" NOT NULL DEFAULT 'RASCUNHO',
    "direitosConfirmadosPor" UUID,
    "direitosConfirmadosEm" TIMESTAMP(3),
    "versao" INTEGER NOT NULL DEFAULT 1,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Musica_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MusicaLinha" (
    "id" UUID NOT NULL,
    "musicaId" UUID NOT NULL,
    "ordem" INTEGER NOT NULL,
    "texto" TEXT NOT NULL,
    "traducao" TEXT,

    CONSTRAINT "MusicaLinha_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MusicaVocabulo" (
    "id" UUID NOT NULL,
    "linhaId" UUID NOT NULL,
    "ordem" INTEGER NOT NULL,
    "termo" TEXT NOT NULL,
    "significado" TEXT NOT NULL,

    CONSTRAINT "MusicaVocabulo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgressoMusica" (
    "usuarioId" UUID NOT NULL,
    "musicaId" UUID NOT NULL,
    "versao" INTEGER NOT NULL,
    "modo" TEXT,
    "linhaAtual" INTEGER NOT NULL,
    "registro" JSONB NOT NULL,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProgressoMusica_pkey" PRIMARY KEY ("usuarioId","musicaId")
);

-- CreateIndex
CREATE INDEX "Musica_status_noMenu_idx" ON "Musica"("status", "noMenu");

-- CreateIndex
CREATE UNIQUE INDEX "MusicaLinha_musicaId_ordem_key" ON "MusicaLinha"("musicaId", "ordem");

-- CreateIndex
CREATE UNIQUE INDEX "MusicaVocabulo_linhaId_ordem_key" ON "MusicaVocabulo"("linhaId", "ordem");

-- CreateIndex
CREATE UNIQUE INDEX "Licao_musicaId_key" ON "Licao"("musicaId");

-- CreateIndex
CREATE INDEX "Tentativa_usuarioId_musicaId_idx" ON "Tentativa"("usuarioId", "musicaId");

-- AddForeignKey
ALTER TABLE "Licao" ADD CONSTRAINT "Licao_musicaId_fkey" FOREIGN KEY ("musicaId") REFERENCES "Musica"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tentativa" ADD CONSTRAINT "Tentativa_musicaId_fkey" FOREIGN KEY ("musicaId") REFERENCES "Musica"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Musica" ADD CONSTRAINT "Musica_menuLiberaAposNivelId_fkey" FOREIGN KEY ("menuLiberaAposNivelId") REFERENCES "Nivel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MusicaLinha" ADD CONSTRAINT "MusicaLinha_musicaId_fkey" FOREIGN KEY ("musicaId") REFERENCES "Musica"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MusicaVocabulo" ADD CONSTRAINT "MusicaVocabulo_linhaId_fkey" FOREIGN KEY ("linhaId") REFERENCES "MusicaLinha"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgressoMusica" ADD CONSTRAINT "ProgressoMusica_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgressoMusica" ADD CONSTRAINT "ProgressoMusica_musicaId_fkey" FOREIGN KEY ("musicaId") REFERENCES "Musica"("id") ON DELETE CASCADE ON UPDATE CASCADE;



-- Restrições que o Prisma não expressa. "::text" porque um valor novo de enum
-- não pode ser usado como enum na mesma transação que o cria.
ALTER TABLE "Licao" ADD CONSTRAINT "Licao_musica_check" CHECK (("tipo"::text = 'MUSICA') = ("musicaId" IS NOT NULL));
ALTER TABLE "Tentativa" ADD CONSTRAINT "Tentativa_alvo_check" CHECK ("licaoId" IS NOT NULL OR "musicaId" IS NOT NULL);
ALTER TABLE "Musica" ADD CONSTRAINT "Musica_metaPpm_check" CHECK ("metaPpm" BETWEEN 0 AND 200);
ALTER TABLE "Musica" ADD CONSTRAINT "Musica_metaPrecisao_check" CHECK ("metaPrecisao" BETWEEN 0 AND 100);
ALTER TABLE "Musica" ADD CONSTRAINT "Musica_direitos_check" CHECK ("status" <> 'PUBLICADA' OR "direitosConfirmadosEm" IS NOT NULL);
