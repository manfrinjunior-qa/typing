/** Ícones SVG inline (decorativos; o texto ao lado carrega o significado). */
type Props = { nome: "teclado" | "check" | "cadeado" | "play" | "voltar" | "seta" | "chama" | "estrela" | "mais" | "alerta"; tamanho?: number };

const CAMINHOS: Record<Props["nome"], React.ReactNode> = {
  teclado: (
    <>
      <rect x="2.5" y="6" width="19" height="12" rx="2.5" />
      <path d="M6 10h.01M9 10h.01M12 10h.01M15 10h.01M18 10h.01M7 14h10" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  cadeado: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  play: <path d="M7 5v14l11-7z" />,
  voltar: <path d="m15 18-6-6 6-6" />,
  seta: <path d="M5 12h14m-6-6 6 6-6 6" />,
  chama: <path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-8.5z" />,
  estrela: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z" />,
  mais: <path d="M12 5v14M5 12h14" />,
  alerta: <path d="M12 8v5m0 3h.01M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 20.6h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />,
};

export function Icone({ nome, tamanho = 20 }: Props) {
  const cheio = nome === "estrela" || nome === "play";
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill={cheio ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={cheio ? 1.2 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {CAMINHOS[nome]}
    </svg>
  );
}

export function Marca({ sub }: { sub?: string }) {
  return (
    <>
      <span className="marca__icone">
        <Icone nome="teclado" tamanho={24} />
      </span>
      <span className="marca__nome">
        Teclar
        {sub && <span className="marca__sub">{sub}</span>}
      </span>
    </>
  );
}
