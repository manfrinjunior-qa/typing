import { useId } from "react";

type Props = {
  rotulo: string;
  erro?: string;
  ajuda?: string;
  children: (props: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => React.ReactNode;
};

/** Campo de formulário com rótulo, ajuda e erro associados (RNF-05). */
export function Campo({ rotulo, erro, ajuda, children }: Props) {
  const id = useId();
  const descr = [ajuda && `${id}-ajuda`, erro && `${id}-erro`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="campo">
      <label className="campo__rotulo" htmlFor={id}>
        {rotulo}
      </label>
      {children({ id, "aria-invalid": erro ? true : undefined, "aria-describedby": descr })}
      {ajuda && (
        <span className="campo__ajuda" id={`${id}-ajuda`}>
          {ajuda}
        </span>
      )}
      {erro && (
        <span className="campo__erro" id={`${id}-erro`} role="alert">
          {erro}
        </span>
      )}
    </div>
  );
}
