/**
 * Sobe um Postgres real e isolado para os testes de integração (porta 54330)
 * e aplica as migrações do projeto. Na CI, se TEST_DATABASE_URL vier definida
 * (ex.: serviço Postgres do GitHub Actions), ela é usada no lugar.
 */
import { execSync } from "node:child_process";
import path from "node:path";
import fs from "node:fs";
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";

const PORTA = 54330;
const URL_PADRAO = `postgresql://postgres:postgres@localhost:${PORTA}/teclar_test`;

async function conecta(url: string): Promise<boolean> {
  const c = new pg.Client({ connectionString: url });
  try {
    await c.connect();
    return true;
  } catch {
    return false;
  } finally {
    await c.end().catch(() => {});
  }
}

export default async function setup() {
  let servidor: EmbeddedPostgres | undefined;
  const url = process.env.TEST_DATABASE_URL ?? URL_PADRAO;

  if (!process.env.TEST_DATABASE_URL) {
    const raiz = `postgresql://postgres:postgres@localhost:${PORTA}/postgres`;
    if (!(await conecta(raiz))) {
      const dir = path.resolve(".data", "pg-test");
      servidor = new EmbeddedPostgres({
        databaseDir: dir,
        user: "postgres",
        password: "postgres",
        port: PORTA,
        persistent: true,
        autoRehydrateSymlinks: true,
        onLog: () => {},
      });
      if (!fs.existsSync(path.join(dir, "PG_VERSION"))) await servidor.initialise();
      await servidor.start();
    }
    const c = new pg.Client({ connectionString: raiz });
    await c.connect();
    const r = await c.query(`SELECT 1 FROM pg_database WHERE datname = 'teclar_test'`);
    if (r.rowCount === 0) await c.query(`CREATE DATABASE teclar_test`);
    await c.end();
  }

  execSync("npx prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: url },
    stdio: "pipe",
  });

  return async () => {
    if (servidor) await servidor.stop();
  };
}
