import Link from "next/link";

export const metadata = { title: "Sem acesso" };

export default function SemAcesso() {
  return (
    <main id="conteudo" className="auth">
      <div className="auth__caixa">
        <div className="cartao">
          <h1>Sem acesso</h1>
          <p>Você não tem permissão para abrir esta página.</p>
          <Link className="botao botao--primario" href="/">
            Ir para a minha página inicial
          </Link>
        </div>
      </div>
    </main>
  );
}
