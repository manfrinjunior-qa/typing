/**
 * Premissas do spec concentradas em um só lugar (plan.md, seção 8.2).
 * Mudar uma premissa = mudar uma linha aqui.
 */

/** P-01: uma "palavra" equivale a 5 caracteres. */
export const CARACTERES_POR_PALAVRA = 5;

/** P-02: multiplicadores de PPM sobre a meta para 2 e 3 estrelas. */
export const ESTRELA_2_FATOR_PPM = 1.15;
export const ESTRELA_3_FATOR_PPM = 1.3;
/** P-02: pontos de precisão acima da meta exigidos para 3 estrelas. */
export const ESTRELA_3_BONUS_PRECISAO = 2;

/** P-06: intervalo médio mínimo entre toques para uma tentativa ser plausível. */
export const INTERVALO_MEDIO_MINIMO_MS = 20;

/** Folga aceita após o tempo limite (latência do cronômetro do navegador). */
export const FOLGA_TEMPO_LIMITE_MS = 2000;

/** Tamanho máximo do registro de toques (o corpo HTTP também é limitado a 64 KB). */
export const MAX_TOQUES_REGISTRO = 6000;

export function arredondar(valor: number, casas: number): number {
  const f = 10 ** casas;
  return Math.round(valor * f) / f;
}

/** RF-011: PPM = (caracteres corretos ÷ 5) ÷ minutos. */
export function calcularPpm(caracteresCorretos: number, duracaoMs: number): number {
  if (duracaoMs <= 0) return 0;
  return arredondar(caracteresCorretos / CARACTERES_POR_PALAVRA / (duracaoMs / 60000), 2);
}

/** RF-011: precisão = toques corretos ÷ toques totais × 100, com uma casa decimal. */
export function calcularPrecisao(toquesCorretos: number, toquesTotal: number): number {
  if (toquesTotal <= 0) return 100;
  return arredondar((toquesCorretos / toquesTotal) * 100, 1);
}

/** RF-009: aprovada quando atinge as duas metas. */
export function aprovou(ppm: number, precisao: number, metaPpm: number, metaPrecisao: number): boolean {
  return ppm >= metaPpm && precisao >= metaPrecisao;
}

/** RF-013 / P-02: estrelas de 0 a 3. */
export function estrelas(ppm: number, precisao: number, metaPpm: number, metaPrecisao: number): 0 | 1 | 2 | 3 {
  if (!aprovou(ppm, precisao, metaPpm, metaPrecisao)) return 0;
  if (ppm >= metaPpm * ESTRELA_3_FATOR_PPM && precisao >= metaPrecisao + ESTRELA_3_BONUS_PRECISAO) return 3;
  if (ppm >= metaPpm * ESTRELA_2_FATOR_PPM) return 2;
  return 1;
}
