import { expect, it } from "vitest";
import { db } from "@/server/db";
import { executarManutencao } from "@/server/services/manutencao";
import { aprovarDireto, criarLicao, criarNivel, criarUsuario } from "./helpers";

const DIA = 24 * 60 * 60 * 1000;

it("P-10: apaga só o registro de toques com mais de 90 dias e os acessos vencidos", async () => {
  const agora = new Date();
  const passado = new Date(agora.getTime() - DIA);
  const futuro = new Date(agora.getTime() + DIA);
  const aluno = await criarUsuario("ALUNO");
  const licao = await criarLicao((await criarNivel(1)).id, 1);
  const antiga = await aprovarDireto(aluno.id, licao.id, new Date(agora.getTime() - 91 * DIA));
  const recente = await aprovarDireto(aluno.id, licao.id, new Date(agora.getTime() - 89 * DIA));
  await db.tentativa.updateMany({ data: { registroToques: [[0, "a"]] } });
  await db.sessao.create({ data: { id: "vencida", usuarioId: aluno.id, expiraEm: passado } });
  await db.tokenRecuperacao.createMany({
    data: [
      { usuarioId: aluno.id, tokenHash: "vencido", expiraEm: passado },
      { usuarioId: aluno.id, tokenHash: "valido", expiraEm: futuro },
    ],
  });
  await db.rateLimit.createMany({
    data: [
      { chave: "vencida", contagem: 1, janelaFim: passado },
      { chave: "valida", contagem: 1, janelaFim: futuro },
    ],
  });

  expect(await executarManutencao(agora)).toEqual({ registros: 1, musicasParadas: 0, sessoes: 1, tokens: 1, limites: 1 });

  const depois = await db.tentativa.findUniqueOrThrow({ where: { id: antiga.id } });
  expect(depois.registroToques).toBeNull();
  expect(Number(depois.ppm)).toBe(36); // métricas mantidas
  expect((await db.tentativa.findUniqueOrThrow({ where: { id: recente.id } })).registroToques).not.toBeNull();
  expect(await db.sessao.count()).toBe(1); // a sessão ativa do aluno continua
  // segunda execução não encontra mais nada
  expect(await executarManutencao(agora)).toEqual({ registros: 0, musicasParadas: 0, sessoes: 0, tokens: 0, limites: 0 });
});
