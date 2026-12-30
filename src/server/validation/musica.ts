import { z } from "zod";
import { CARACTERES_PERMITIDOS } from "@/keyboard/caracteres";
import { DIFICULDADES, GENEROS, IDIOMAS, LIMITES_MUSICA, limparTexto, MAX_TOQUES_MUSICA, type Dificuldade, type Idioma } from "@/lib/musica";
import { MODOS_INGLES } from "@/typing-engine";
import { inteiro } from "./conteudo";

const curto = (nome: string, max: number) =>
  z.string().transform(limparTexto).pipe(z.string().min(1, `Informe ${nome}.`).max(max, `Máximo de ${max} caracteres.`));

const vocabulo = z.object({ termo: z.string().transform(limparTexto), significado: z.string().transform(limparTexto) });
const linha = z.object({
  texto: z.string().transform(limparTexto),
  traducao: z
    .string()
    .nullish()
    .transform((t) => limparTexto(t ?? "") || null),
  vocabulario: z.array(vocabulo).default([]),
});

function problemaDoTexto(texto: string, onde: string): string | null {
  const tamanho = [...texto].length;
  if (tamanho > LIMITES_MUSICA.porLinha) return `${onde} tem ${tamanho} caracteres; o máximo é ${LIMITES_MUSICA.porLinha}.`;
  const invalido = [...texto].find((c) => !CARACTERES_PERMITIDOS.has(c));
  return invalido ? `${onde} tem um caractere não permitido ("${invalido}").` : null;
}

/** RF-016, RF-017, RF-018, RF-022, RF-023 e RF-026: vale para rascunho e publicação. */
export const musicaSchema = z
  .object({
    titulo: curto("o título", 100),
    artista: curto("o artista", 100),
    genero: z.enum(GENEROS, { error: "Escolha um gênero." }),
    dificuldade: z.enum(Object.keys(DIFICULDADES) as [Dificuldade], { error: "Escolha a dificuldade." }),
    idioma: z.enum(Object.keys(IDIOMAS) as [Idioma], { error: "Escolha o idioma." }),
    linhas: z.array(linha).max(2000, "Letra longa demais."),
    semAcento: z.boolean().default(false),
    pularRefrao: z.boolean().default(false),
    modos: z.array(z.enum(MODOS_INGLES)).default([...MODOS_INGLES]),
    metaPpm: inteiro(0, 200, "a velocidade mínima"),
    metaPrecisao: inteiro(0, 100, "a precisão mínima"),
    noMenu: z.boolean(),
    menuLiberaAposNivelId: z.uuid().nullable().default(null),
    /** Nível da trilha; nulo quando a música aparece só no menu. */
    nivelId: z.uuid({ error: "Escolha um nível." }).nullable(),
    ordem: inteiro(1, 1000, "a posição"),
    direitos: z.boolean().default(false),
  })
  .transform((m) => {
    const ingles = m.idioma === "EN";
    return {
      ...m,
      linhas: m.linhas.filter((l) => l.texto).map((l) => (ingles ? l : { ...l, traducao: null, vocabulario: [] })),
      modos: ingles ? MODOS_INGLES.filter((x) => m.modos.includes(x)) : [],
      menuLiberaAposNivelId: m.noMenu ? m.menuLiberaAposNivelId : null,
    };
  })
  .superRefine((m, ctx) => {
    const erro = (campo: string, message: string) => ctx.addIssue({ code: "custom", path: [campo], message });
    if (m.linhas.length === 0) erro("linhas", "Informe a letra.");
    if (m.linhas.length > LIMITES_MUSICA.linhas) erro("linhas", `A letra tem ${m.linhas.length} linhas; o máximo é ${LIMITES_MUSICA.linhas}.`);
    if (m.idioma === "EN" && m.modos.length === 0) erro("modos", "Deixe pelo menos um modo ligado.");
    if (!m.noMenu && !m.nivelId) erro("onde", "Escolha onde a música aparece.");
    m.linhas.forEach((l, i) => {
      const n = i + 1;
      const daLetra = problemaDoTexto(l.texto, `A linha ${n}`);
      if (daLetra) erro("linhas", daLetra);
      const daTraducao = l.traducao && problemaDoTexto(l.traducao, `A tradução da linha ${n}`);
      if (daTraducao) erro("traducao", daTraducao);
      if (l.vocabulario.length > LIMITES_MUSICA.vocabulario) erro("traducao", `A linha ${n} tem mais de ${LIMITES_MUSICA.vocabulario} palavras de vocabulário.`);
      for (const v of l.vocabulario) {
        if (!v.termo || !v.significado) erro("traducao", `Vocabulário da linha ${n}: use "termo = significado".`);
        if (Math.max(v.termo.length, v.significado.length) > LIMITES_MUSICA.vocabulo) erro("traducao", `Vocabulário da linha ${n}: até ${LIMITES_MUSICA.vocabulo} caracteres em cada parte.`);
      }
    });
  });
export type MusicaEntrada = z.infer<typeof musicaSchema>;

/** O que falta para publicar (RF-022, RF-029). Vazio quando está tudo certo. */
export function faltaParaPublicar(m: { idioma: Idioma; modos: readonly string[]; linhas: ReadonlyArray<{ traducao: string | null }>; direitos: boolean }): Record<string, string> {
  const campos: Record<string, string> = {};
  const semTraducao = m.linhas.findIndex((l) => !l.traducao);
  if (m.idioma === "EN" && m.modos.some((x) => x !== "INGLES") && semTraducao >= 0) campos.traducao = `Falta a tradução da linha ${semTraducao + 1}.`;
  if (!m.direitos) campos.direitos = "Confirme a autorização de uso para publicar.";
  return campos;
}

const registro = z.array(z.tuple([z.number().int().min(0).max(24 * 60 * 60 * 1000), z.string().min(1).max(16)])).max(MAX_TOQUES_MUSICA);

export const progressoMusicaSchema = z.object({ versao: z.number().int().min(1), modo: z.enum(MODOS_INGLES).nullable(), registro });
export const tentativaMusicaSchema = progressoMusicaSchema.extend({ id: z.uuid(), musicaId: z.uuid(), registro: registro.min(1) });
export type ProgressoMusicaEntrada = z.infer<typeof progressoMusicaSchema>;
export type TentativaMusicaEntrada = z.infer<typeof tentativaMusicaSchema>;
/** ~20 bytes por toque no pior caso. */
export const LIMITE_CORPO_MUSICA = 1024 * 1024;
