/**
 * Limpeza diária (P-10). Agende no cron da hospedagem:
 *   npm run manutencao
 */
import "dotenv/config";
import { db } from "../src/server/db";
import { executarManutencao } from "../src/server/services/manutencao";

executarManutencao()
  .then((r) => console.log(JSON.stringify({ msg: "manutencao", ...r })))
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
