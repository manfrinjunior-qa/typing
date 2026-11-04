/**
 * A suíte cria vários alunos a partir do mesmo IP, o que esbarraria no limite de
 * cadastros (RNF-02) de propósito. Antes de rodar, zera as janelas de rate limit.
 */
import "dotenv/config";
import pg from "pg";

export default async function setup() {
  const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  try {
    await c.query(`DELETE FROM "RateLimit"`);
  } finally {
    await c.end();
  }
}
