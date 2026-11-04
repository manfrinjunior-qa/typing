import Link from "next/link";
import { Marca } from "@/components/Icone";

export default function LayoutPublico({ children }: { children: React.ReactNode }) {
  return (
    <main id="conteudo" className="auth">
      <div className="auth__caixa">
        <Link href="/" className="marca" aria-label="Teclar, início">
          <Marca />
        </Link>
        {children}
      </div>
    </main>
  );
}
