import { afterAll, beforeEach } from "vitest";

Object.assign(process.env, {
  DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:54330/teclar_test",
  APP_URL: "http://localhost:3000",
  CADASTRO_ABERTO: "true",
  EMAIL_PROVIDER: "console",
  NODE_ENV: "test",
});

const { db } = await import("@/server/db");
const { caixaDeSaida } = await import("@/server/email");

beforeEach(async () => {
  await db.$executeRawUnsafe(
    `TRUNCATE "Tentativa", "Licao", "Nivel", "AuditoriaConteudo", "Sessao", "TokenRecuperacao", "Usuario", "RateLimit" CASCADE`,
  );
  caixaDeSaida.length = 0;
});

afterAll(async () => {
  await db.$disconnect();
});
