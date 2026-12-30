import { teclaDoCaractere } from "@/keyboard/abnt2";

/** Uma tecla na cor do dedo que deve tocá-la. */
export function TeclaCor({ c, acesa }: { c: string; acesa: boolean }) {
  return (
    <span className="tecla-cor" data-dedo={teclaDoCaractere(c)?.dedo} data-acesa={acesa || undefined}>
      {c.toUpperCase()}
    </span>
  );
}

const DEDOS = [
  ["mindinho-esq", "Mínimo"],
  ["anelar-esq", "Anelar"],
  ["medio-esq", "Médio"],
  ["indicador-esq", "Indicador esquerdo"],
  ["indicador-dir", "Indicador direito"],
] as const;

export function LegendaDedos() {
  return (
    <ul className="legenda-dedos" aria-label="Cor de cada dedo">
      {DEDOS.map(([dedo, nome]) => (
        <li key={dedo}>
          <span data-dedo={dedo} aria-hidden="true" />
          {nome}
        </li>
      ))}
    </ul>
  );
}
