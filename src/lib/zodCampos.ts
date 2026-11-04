import type { ZodError } from "zod";

/** Primeiro erro de cada campo, por caminho ("conteudo", "licao.titulo"…). Usado no cliente e no servidor. */
export function camposDoZod(e: ZodError): Record<string, string> {
  const campos: Record<string, string> = {};
  for (const issue of e.issues) {
    const chave = issue.path.join(".") || "_";
    campos[chave] ??= issue.message;
  }
  return campos;
}
