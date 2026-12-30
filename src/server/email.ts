/**
 * E-mail transacional (T050). Fornecedor pendente: "console" em dev/teste,
 * "resend" quando configurado. Falhas são registradas, nunca expostas ao usuário.
 */
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

export type Email = { para: string; assunto: string; texto: string };

/** Caixa de saída em memória, usada pelos testes no modo console. */
export const caixaDeSaida: Email[] = [];

export async function enviarEmail(email: Email): Promise<boolean> {
  const cfg = env();
  if (cfg.EMAIL_PROVIDER === "console") {
    if (cfg.NODE_ENV === "production") {
      // O corpo leva o link de redefinição: nunca vai para o log de produção.
      logger.error("e-mail não enviado: configure EMAIL_PROVIDER em produção", { assunto: email.assunto });
      return false;
    }
    caixaDeSaida.push(email);
    if (cfg.NODE_ENV !== "test") {
      // Somente desenvolvimento: mostra o e-mail no terminal.
      console.log(`\n--- e-mail (dev) para ${email.para}: ${email.assunto}\n${email.texto}\n---\n`);
    }
    return true;
  }
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${cfg.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: cfg.EMAIL_FROM, to: [email.para], subject: email.assunto, text: email.texto }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) {
      logger.error("falha ao enviar e-mail", { status: r.status, assunto: email.assunto });
      return false;
    }
    return true;
  } catch (e) {
    logger.error("falha ao enviar e-mail", { erro: e instanceof Error ? e : String(e), assunto: email.assunto });
    return false;
  }
}
