import { memo } from "react";
import { LINHAS_ABNT2, passosPara, teclaDoCaractere, type Tecla } from "@/keyboard/abnt2";

type Props = {
  /** Caracteres em foco na lição (ex.: ["z", "x"]) */
  teclasFoco: string[];
  /** Próximo caractere esperado, ou null */
  proximo: string | null;
  /** Ids das teclas já conquistadas (página inicial do aluno) */
  acesas?: ReadonlySet<string>;
};

const MAO_ESQUERDA = new Set(["mindinho-esq", "anelar-esq", "medio-esq", "indicador-esq"]);

/** Ids das teclas que o aluno deve pressionar a seguir (inclui Shift do lado oposto e tecla morta). */
export function teclasDestacadas(proximo: string | null): Set<string> {
  const ids = new Set<string>();
  if (proximo === null) return ids;
  const passos = passosPara(proximo);
  // Para acentos, o primeiro passo é a tecla morta.
  const passo = passos?.[0];
  if (!passo) return ids;
  ids.add(passo.tecla.id);
  if (passo.shift) ids.add(MAO_ESQUERDA.has(passo.tecla.dedo) ? "ShiftRight" : "ShiftLeft");
  return ids;
}

function TecladoBase({ teclasFoco, proximo, acesas }: Props) {
  const foco = new Set(teclasFoco.map((c) => teclaDoCaractere(c)?.id).filter((x): x is string => !!x));
  const proximas = teclasDestacadas(proximo);
  const classe = (t: Tecla) =>
    ["tecla", t.controle && "tecla--controle", proximas.has(t.id) ? "tecla--proxima" : foco.has(t.id) && "tecla--foco", acesas?.has(t.id) && "tecla--acesa"]
      .filter(Boolean)
      .join(" ");

  // Decorativo para leitores de tela (T034); a próxima tecla é anunciada em texto pela tela de prática.
  return (
    <div className="teclado__linhas" aria-hidden="true">
      {LINHAS_ABNT2.map((linha, i) => (
        <div className="teclado__linha" key={i}>
          {linha.map((t) => (
            <div
              key={t.id}
              className={classe(t)}
              style={{ "--largura": t.largura ?? 1 } as React.CSSProperties}
              data-tecla={t.id}
              data-dedo={t.dedo}
            >
              {t.rotulo}
              {t.marcaBase && <span className="tecla__marca" />}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export const TecladoVirtual = memo(TecladoBase);
