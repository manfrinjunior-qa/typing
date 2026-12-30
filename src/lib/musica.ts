/** Regras e rótulos do módulo de Músicas usados no navegador e no servidor. */
import type { ModoIngles } from "@/typing-engine";

/** RF-016: lista configurável. Um gênero retirado daqui deixa de ser aceito ao salvar. */
export const GENEROS = ["Pop", "Sertanejo", "MPB", "Rock", "Gospel", "Infantil"] as const;
export const DIFICULDADES = { FACIL: "Fácil", MEDIA: "Média", DIFICIL: "Difícil" } as const;
export const IDIOMAS = { PT: "Português", EN: "Inglês" } as const;
export const MODOS: Record<ModoIngles, string> = {
  INGLES: "Só inglês",
  VER: "Inglês + ver tradução",
  DIGITAR: "Inglês + digitar tradução",
};
export const LIMITES_MUSICA = { linhas: 200, porLinha: 120, vocabulario: 5, vocabulo: 60 } as const;
/** Todas as linhas cheias, com tradução, e uma folga para os toques errados. */
export const MAX_TOQUES_MUSICA = LIMITES_MUSICA.linhas * LIMITES_MUSICA.porLinha * 2.5;

export type Dificuldade = keyof typeof DIFICULDADES;
export type Idioma = keyof typeof IDIOMAS;
export type Vocabulo = { termo: string; significado: string };
export type LinhaCadastro = { texto: string; traducao: string; vocabulario: Vocabulo[] };

/** Aspas curvas, travessões e reticências de textos colados viram os caracteres do teclado. */
export function limparTexto(s: string): string {
  return s
    .normalize("NFC")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/\s+/g, " ")
    .trim();
}

export const separarLinhas = (texto: string): string[] => texto.split(/\r\n?|\n/).map(limparTexto).filter(Boolean);

/** Ao editar a letra, cada linha que não mudou leva junto a tradução e o vocabulário dela. */
export function realinhar(antigas: readonly LinhaCadastro[], textos: readonly string[]): LinhaCadastro[] {
  let inicio = 0;
  while (inicio < antigas.length && inicio < textos.length && antigas[inicio]!.texto === textos[inicio]) inicio++;
  let fim = 0;
  while (
    fim < antigas.length - inicio &&
    fim < textos.length - inicio &&
    antigas[antigas.length - 1 - fim]!.texto === textos[textos.length - 1 - fim]
  )
    fim++;
  const mesmaQuantidade = antigas.length === textos.length;
  return textos.map((texto, i) => {
    const doFim = textos.length - i <= fim;
    const origem = doFim ? antigas[antigas.length - (textos.length - i)] : i < inicio || mesmaQuantidade ? antigas[i] : undefined;
    return { texto, traducao: origem?.traducao ?? "", vocabulario: origem?.vocabulario ?? [] };
  });
}

/** RF-022: distribui a tradução colada; se as quantidades diferem, diz qual linha sobra ou falta. */
export function distribuirTraducao(linhas: readonly LinhaCadastro[], colado: string): { linhas: LinhaCadastro[] } | { erro: string } {
  const t = separarLinhas(colado);
  if (t.length < linhas.length) {
    return { erro: `A tradução tem ${t.length} linhas e a letra tem ${linhas.length}. Falta a partir da linha ${t.length + 1}: "${linhas[t.length]!.texto}".` };
  }
  if (t.length > linhas.length) {
    return { erro: `A tradução tem ${t.length} linhas e a letra tem ${linhas.length}. Sobra a partir da linha ${linhas.length + 1}: "${t[linhas.length]}".` };
  }
  return { linhas: linhas.map((l, i) => ({ ...l, traducao: t[i]! })) };
}

/** "bright = brilhante; sky = céu" */
export const escreverVocabulario = (v: readonly Vocabulo[]) => v.map((x) => `${x.termo} = ${x.significado}`).join("; ");
export const lerVocabulario = (s: string): Vocabulo[] =>
  s
    .split(";")
    .filter((par) => par.trim())
    .map((par) => {
      const [termo = "", ...resto] = par.split("=");
      return { termo: limparTexto(termo), significado: limparTexto(resto.join("=")) };
    });
