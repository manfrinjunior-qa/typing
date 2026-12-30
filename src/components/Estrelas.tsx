import { Icone } from "./Icone";

export function Estrelas({ n }: { n: number }) {
  return (
    <div className="estrelas" role="img" aria-label={`${n} de 3 estrelas`}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={`estrela ${i <= n ? "estrela--cheia" : ""}`}>
          <Icone nome="estrela" tamanho={44} />
        </span>
      ))}
    </div>
  );
}
