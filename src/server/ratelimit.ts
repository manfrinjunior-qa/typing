/**
 * Rate limit de janela fixa guardado no Postgres (RNF-02, ADR-05, risco R-04).
 * O upsert é atômico, então vale para várias instâncias da aplicação.
 */
import { db } from "@/server/db";
import { erros } from "@/server/http/erros";

export type Regra = { limite: number; janelaS: number };

export const REGRAS = {
  /** 10 tentativas por 15 min por IP + e-mail (RNF-02, AC-003) */
  loginPorConta: { limite: 10, janelaS: 15 * 60 },
  /** teto por IP contra tentativas espalhadas entre vários e-mails */
  loginPorIp: { limite: 50, janelaS: 15 * 60 },
  cadastroPorIp: { limite: 10, janelaS: 60 * 60 },
  recuperacaoPorIp: { limite: 5, janelaS: 15 * 60 },
  /** 60 envios de tentativa por hora por aluno (RNF-02) */
  tentativasPorAluno: { limite: 60, janelaS: 60 * 60 },
  /** uma gravação por linha de música concluída */
  progressoMusicaPorAluno: { limite: 1000, janelaS: 60 * 60 },
} satisfies Record<string, Regra>;

/** Conta um evento e lança 429 se a regra for excedida. */
export async function consumir(chave: string, regra: Regra): Promise<void> {
  const linhas = await db.$queryRaw<Array<{ contagem: number; janelaFim: Date }>>`
    INSERT INTO "RateLimit" ("chave", "contagem", "janelaFim")
    VALUES (${chave}, 1, now() + make_interval(secs => ${regra.janelaS}))
    ON CONFLICT ("chave") DO UPDATE SET
      "contagem" = CASE WHEN "RateLimit"."janelaFim" <= now() THEN 1 ELSE "RateLimit"."contagem" + 1 END,
      "janelaFim" = CASE WHEN "RateLimit"."janelaFim" <= now()
                         THEN now() + make_interval(secs => ${regra.janelaS})
                         ELSE "RateLimit"."janelaFim" END
    RETURNING "contagem", "janelaFim"`;
  const linha = linhas[0];
  if (linha && linha.contagem > regra.limite) {
    const restanteS = Math.max(1, Math.ceil((linha.janelaFim.getTime() - Date.now()) / 1000));
    throw erros.limite(restanteS);
  }
}

/** Remove janelas vencidas. Pode rodar em um job periódico. */
export async function limparVencidos(): Promise<number> {
  const r = await db.rateLimit.deleteMany({ where: { janelaFim: { lt: new Date() } } });
  return r.count;
}

/**
 * IP do cliente. Atrás de proxy/CDN confiável, o primeiro item de X-Forwarded-For.
 * Se a aplicação for exposta diretamente, este cabeçalho pode ser forjado:
 * a hospedagem escolhida (D-07) deve sobrescrevê-lo.
 */
export function ipDaRequisicao(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]!.trim();
  return req.headers.get("x-real-ip") ?? "desconhecido";
}
