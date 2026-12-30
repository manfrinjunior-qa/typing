"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, FalhaApi } from "@/lib/api";

type Props = {
  id: string;
  titulo: string;
  status: "RASCUNHO" | "PUBLICADA" | "ARQUIVADA";
  /** Lição de música: o conteúdo e o estado mudam no cadastro da música. */
  musicaId: string | null;
  ordemAnterior: number | null;
  ordemSeguinte: number | null;
};

/** Ações por linha da lista de lições (T042), com confirmação nas que tiram conteúdo do aluno. */
export function AcoesLicao({ id, titulo, status, musicaId, ordemAnterior, ordemSeguinte }: Props) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function acao(nome: string, body?: unknown, confirmar?: string) {
    if (confirmar && !window.confirm(confirmar)) return;
    setOcupado(true);
    setErro(null);
    try {
      const r = await api<{ licao: { id: string } }>(`/api/admin/licoes/${id}/${nome}`, { method: "POST", body: body ?? {} });
      if (nome === "duplicar") router.push(`/admin/licoes/${r.licao.id}`);
      else router.refresh();
    } catch (e) {
      setErro(e instanceof FalhaApi ? e.erro.mensagem : "Falha inesperada.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="tabela__acoes" style={{ minWidth: 235 }}>
      <Link className="botao botao--pequeno botao--primario" href={`/licao/${id}?de=lista`} aria-label={`Testar ${titulo}`} title="Faz a lição como o aluno, sem gravar tentativa">
        Testar
      </Link>
      {status !== "ARQUIVADA" && (
        <>
          <button className="botao botao--pequeno" disabled={ocupado || ordemAnterior === null} onClick={() => acao("mover", { ordem: ordemAnterior })} aria-label={`Subir ${titulo}`}>
            ↑
          </button>
          <button className="botao botao--pequeno" disabled={ocupado || ordemSeguinte === null} onClick={() => acao("mover", { ordem: ordemSeguinte })} aria-label={`Descer ${titulo}`}>
            ↓
          </button>
          <Link className="botao botao--pequeno" href={musicaId ? `/admin/musicas/${musicaId}` : `/admin/licoes/${id}`} aria-label={`Editar ${titulo}`}>
            Editar
          </Link>
        </>
      )}
      {status === "RASCUNHO" && !musicaId && (
        <button className="botao botao--pequeno" disabled={ocupado} onClick={() => acao("publicar")}>
          Publicar
        </button>
      )}
      {!musicaId && (
        <button className="botao botao--pequeno" disabled={ocupado} onClick={() => acao("duplicar")} aria-label={`Duplicar ${titulo}`}>
          Duplicar
        </button>
      )}
      {musicaId ? null : status === "ARQUIVADA" ? (
        <button className="botao botao--pequeno" disabled={ocupado} onClick={() => acao("desarquivar")}>
          Voltar a rascunho
        </button>
      ) : (
        <button
          className="botao botao--pequeno botao--perigo"
          disabled={ocupado}
          onClick={() => acao("arquivar", undefined, `Arquivar "${titulo}"? Ela sairá da trilha dos alunos (o histórico é mantido).`)}
        >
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
