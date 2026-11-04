/** Datas no fuso de São Paulo (RF-008). */
export const FUSO = "America/Sao_Paulo";

const formatoDia = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** "AAAA-MM-DD" do instante no fuso de São Paulo. */
export function diaSP(instante: Date): string {
  return formatoDia.format(instante);
}

function diaAnterior(dia: string): string {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Dias consecutivos com prática, terminando hoje ou ontem (RF-008, AC-028).
 * `instantes` = momentos das tentativas concluídas, em qualquer ordem.
 */
export function sequenciaDeDias(instantes: Date[], agora: Date = new Date()): number {
  const dias = new Set(instantes.map(diaSP));
  const hoje = diaSP(agora);
  let dia = dias.has(hoje) ? hoje : diaAnterior(hoje);
  let n = 0;
  while (dias.has(dia)) {
    n++;
    dia = diaAnterior(dia);
  }
  return n;
}

export function formatarDuracao(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function formatarHorasMinutos(ms: number): { horas: number; minutos: number } {
  const totalMin = Math.floor(ms / 60000);
  return { horas: Math.floor(totalMin / 60), minutos: totalMin % 60 };
}
