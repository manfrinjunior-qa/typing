import { z } from "zod";
import { MAX_TOQUES_REGISTRO } from "@/typing-engine/regras";

/** Corpo de POST /api/tentativas (plan.md, seção 7). */
export const tentativaSchema = z.object({
  id: z.uuid(),
  licaoId: z.uuid(),
  variacao: z.number().int().min(0).max(19),
  registro: z
    .array(z.tuple([z.number().int().min(0).max(24 * 60 * 60 * 1000), z.string().min(1).max(16)]))
    .min(1)
    .max(MAX_TOQUES_REGISTRO),
});
export type TentativaEntrada = z.infer<typeof tentativaSchema>;

/** Limite do corpo (plan.md, seção 7). */
export const LIMITE_CORPO_TENTATIVA = 64 * 1024;
