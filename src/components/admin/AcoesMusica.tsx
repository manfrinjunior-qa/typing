"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, FalhaApi } from "@/lib/api";

type Props = { id: string; titulo: string; status: "RASCUNHO" | "PUBLICADA" | "ARQUIVADA" };

export function AcoesMusica({ id, titulo, status }: Props) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function acao(nome: "publicar" | "arquivar" | "desarquivar") {
    if (nome === "arquivar" && !window.confirm(`Arquivar "${titulo}"? Ela sai do menu e da trilha.`)) return;
    setOcupado(true);
    setErro(null);
    try {
      await api(`/api/admin/musicas/${id}/${nome}`, { method: "POST", body: {} });
      router.refresh();
    } catch (e) {
      setErro(e instanceof FalhaApi ? e.erro.mensagem : "Falha inesperada.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="tabela__acoes" style={{ minWidth: 235 }}>
      <Link className="botao botao--pequeno botao--primario" href={`/musicas/${id}`} aria-label={`Testar ${titulo}`}>
        Testar
      </Link>
      {status !== "ARQUIVADA" && (
        <Link className="botao botao--pequeno" href={`/admin/musicas/${id}`} aria-label={`Editar ${titulo}`}>
          Editar
        </Link>
      )}
      {status === "RASCUNHO" && (
        <button className="botao botao--pequeno" disabled={ocupado} onClick={() => acao("publicar")} aria-label={`Publicar ${titulo}`}>
          Publicar
        </button>
      )}
      {status === "ARQUIVADA" ? (
        <button className="botao botao--pequeno" disabled={ocupado} onClick={() => acao("desarquivar")} aria-label={`Voltar ${titulo} a rascunho`}>
          Voltar a rascunho
        </button>
      ) : (
        <button className="botao botao--pequeno botao--perigo" disabled={ocupado} onClick={() => acao("arquivar")} aria-label={`Arquivar ${titulo}`}>
          Arquivar
        </button>
      )}
      {erro && (
        <span role="alert" className="campo__erro" style={{ width: "100%", textAlign: "right" }}>
          {erro}
        </span>
      )}
    </div>
  );
}
