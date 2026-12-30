import { z } from "zod";
import { mensagemValidacaoConteudo, validarConteudo } from "@/keyboard/caracteres";

export const TIPOS_LICAO = ["TECLAS", "PALAVRAS", "FRASES", "TEXTO_LIVRE", "DESAFIO_TEMPO"] as const;
export type TipoLicaoValor = (typeof TIPOS_LICAO)[number];

/** MUSICA fica fora de TIPOS_LICAO: essa lição nasce do cadastro de músicas. */
export const ROTULO_TIPO: Record<TipoLicaoValor | "MUSICA", string> = {
  TECLAS: "Teclas isoladas",
  PALAVRAS: "Palavras",
  FRASES: "Frases",
  TEXTO_LIVRE: "Texto livre",
  DESAFIO_TEMPO: "Desafio de tempo",
  MUSICA: "Música",
};

export const DESCRICAO_TIPO: Record<TipoLicaoValor, string> = {
  TECLAS: "Sequências de letras para fixar a posição dos dedos.",
  PALAVRAS: "Palavras soltas que usam as teclas em foco.",
  FRASES: "Frases curtas com pontuação e maiúsculas.",
  TEXTO_LIVRE: "Parágrafos completos escritos por você.",
  DESAFIO_TEMPO: "Digitar o máximo possível em um tempo fixo.",
};

export const inteiro = (min: number, max: number, nome: string) =>
  z.coerce
    .number({ error: `Informe ${nome}.` })
    .int(`${nome[0]!.toUpperCase()}${nome.slice(1)} precisa ser um número inteiro.`)
    .min(min, `Use um valor entre ${min} e ${max}.`)
    .max(max, `Use um valor entre ${min} e ${max}.`);

export const nivelSchema = z.object({
  nome: z.string().trim().min(2, "O nome precisa ter pelo menos 2 caracteres.").max(60, "Máximo de 60 caracteres."),
  descricao: z
    .string()
    .trim()
    .max(160, "Máximo de 160 caracteres.")
    .optional()
    .transform((v) => (v ? v : null)),
  ordem: inteiro(1, 1000, "a ordem"),
});
export type NivelEntrada = z.infer<typeof nivelSchema>;

export const nivelPatchSchema = z.object({
  nome: nivelSchema.shape.nome.optional(),
  descricao: nivelSchema.shape.descricao.optional(),
  ordem: nivelSchema.shape.ordem.optional(),
  arquivado: z.boolean().optional(),
});

const teclaFoco = z
  .string()
  .trim()
  .refine((t) => [...t].length === 1, "Cada tecla em foco deve ser um único caractere.");

/** RF-005: regras da tabela de campos da lição. */
export const licaoSchema = z
  .object({
    titulo: z.string().trim().min(2, "O título precisa ter pelo menos 2 caracteres.").max(80, "Máximo de 80 caracteres."),
    nivelId: z.uuid({ error: "Escolha um nível." }),
    ordem: inteiro(1, 1000, "a posição"),
    tipo: z.enum(TIPOS_LICAO, { error: "Escolha um tipo de lição." }),
    conteudo: z.string().max(60000, "Conteúdo longo demais."),
    teclasFoco: z.array(teclaFoco).max(40, "No máximo 40 teclas em foco.").default([]),
    metaPpm: inteiro(0, 200, "a velocidade mínima"),
    metaPrecisao: inteiro(0, 100, "a precisão mínima"),
    tempoLimiteS: z
      .union([z.null(), z.literal(""), z.coerce.number().int().min(30, "Use de 30 a 600 segundos.").max(600, "Use de 30 a 600 segundos.")])
      .optional()
      .transform((v) => (v === "" || v === undefined ? null : v)),
    exigeAnterior: z.boolean().default(true),
    mostraTeclado: z.boolean().default(true),
    permiteBackspace: z.boolean().default(false),
  })
  .superRefine((v, ctx) => {
    const r = validarConteudo(v.conteudo);
    if (!r.ok) ctx.addIssue({ code: "custom", path: ["conteudo"], message: mensagemValidacaoConteudo(r) });
    // AC-009: Desafio de tempo exige tempo limite.
    if (v.tipo === "DESAFIO_TEMPO" && v.tempoLimiteS === null) {
      ctx.addIssue({ code: "custom", path: ["tempoLimiteS"], message: "Obrigatório no Desafio de tempo." });
    }
  })
  .transform((v) => ({
    ...v,
    teclasFoco: [...new Set(v.teclasFoco.map((t) => t.toLowerCase()))],
  }));
export type LicaoEntrada = z.infer<typeof licaoSchema>;
