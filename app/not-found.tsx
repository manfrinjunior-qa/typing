import Link from "next/link";

export default function NaoEncontrado() {
  return (
    <main id="conteudo" className="auth">
      <div className="auth__caixa">
        <div className="cartao">
          <h1>Página não encontrada</h1>
          <p>O endereço pode estar errado ou o conteúdo não existe mais.</p>
          <Link className="botao botao--primario" href="/">
            Voltar ao início
          </Link>
        </div>
      </div>
    </main>
  );
}
