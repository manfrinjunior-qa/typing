/**
 * Postgres local para desenvolvimento e testes, sem Docker.
 *
 * Usa binários oficiais do PostgreSQL distribuídos pelo pacote `embedded-postgres`.
 * Em produção o app aponta para um Postgres gerenciado via DATABASE_URL; este script
 * não é usado lá.
 *
 *   npm run db          → sobe o banco de dev (porta 54329) e fica em primeiro plano
 *   npm run db -- test  → sobe o banco de testes (porta 54330)
 */
import EmbeddedPostgres from "embedded-postgres";
import path from "node:path";
import fs from "node:fs";

const modo = process.argv[2] === "test" ? "test" : "dev";
const porta = modo === "test" ? 54330 : 54329;
const dir = path.resolve(".data", `pg-${modo}`);
const banco = modo === "test" ? "teclar_test" : "teclar";

/** true se já existe um Postgres respondendo nesta porta (ex.: iniciado em outro terminal). */
async function jaRodando(): Promise<boolean> {
  const { Client } = await import("pg");
  const c = new Client({ connectionString: `postgresql://postgres:postgres@localhost:${porta}/postgres` });
  try {
    await c.connect();
    await c.query(`SELECT 1`);
    const r = await c.query(`SELECT 1 FROM pg_database WHERE datname = $1`, [banco]);
    if (r.rowCount === 0) await c.query(`CREATE DATABASE "${banco}"`);
    return true;
  } catch {
    return false;
  } finally {
    await c.end().catch(() => {});
  }
}

async function main() {
  if (await jaRodando()) {
    console.log(`Postgres (${modo}) já estava rodando: postgresql://postgres:postgres@localhost:${porta}/${banco}`);
    return;
  }

  const pg = new EmbeddedPostgres({
    databaseDir: dir,
    user: "postgres",
    password: "postgres",
    port: porta,
    persistent: true,
    autoRehydrateSymlinks: true,
    onLog: () => {},
  });

  const existe = fs.existsSync(path.join(dir, "PG_VERSION"));
  if (!existe) await pg.initialise();
  await pg.start();
  try {
    await pg.createDatabase(banco);
  } catch {
    // banco já existe
  }

  console.log(`Postgres (${modo}) pronto: postgresql://postgres:postgres@localhost:${porta}/${banco}`);

  const parar = async () => {
    await pg.stop();
    process.exit(0);
  };
  process.on("SIGINT", parar);
  process.on("SIGTERM", parar);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
