"use client";

export default function ErroMusicas({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="cartao estado-vazio" role="alert">
      <h2>Não foi possível carregar</h2>
      <p>Verifique sua conexão e tente de novo.</p>
      <button className="botao botao--primario" onClick={reset}>
        Tentar de novo
      </button>
    </div>
  );
}
