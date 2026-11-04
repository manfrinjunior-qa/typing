"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, FalhaApi } from "@/lib/api";
import { Campo } from "../Campo";

type Nivel = { id: string; nome: string; descricao: string | null; ordem: number; arquivado: boolean; totalLicoes: number };

/** Gestão de níveis (RF-004, T040): criar, editar, reordenar e arquivar. */
export function GerenciarNiveis({ niveis, proximaOrdem }: { niveis: Nivel[]; proximaOrdem: number }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState<{ tipo: "erro" | "sucesso"; texto: string } | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [editando, setEditando] = useState<string | null>(null);

  const ativos = niveis.filter((n) => !n.arquivado);
  const arquivados = niveis.filter((n) => n.arquivado);

  async function executar(acao: () => Promise<unknown>, sucesso: string) {
    setOcupado(true);
    setMensagem(null);
    setCampos({});
    try {
      await acao();
      setMensagem({ tipo: "sucesso", texto: sucesso });
      setEditando(null);
      router.refresh();
      return true;
    } catch (e) {
      if (e instanceof FalhaApi) {
        setMensagem({ tipo: "erro", texto: e.erro.mensagem });
        setCampos(e.erro.campos);
      }
      return false;
    } finally {
      setOcupado(false);
    }
  }

  async function criar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const ok = await executar(
      () => api("/api/admin/niveis", { body: { nome: d.nome, descricao: d.descricao, ordem: Number(d.ordem) } }),
      "Nível criado.",
    );
    if (ok) form.reset();
  }

  async function salvar(e: React.FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    await executar(
      () => api(`/api/admin/niveis/${id}`, { method: "PATCH", body: { nome: d.nome, descricao: d.descricao } }),
      "Nível atualizado.",
    );
  }

  const mover = (n: Nivel, ordem: number) =>
    executar(() => api(`/api/admin/niveis/${n.id}`, { method: "PATCH", body: { ordem } }), `Nível "${n.nome}" movido.`);

  const arquivar = (n: Nivel, arquivado: boolean) => {
    if (arquivado && !window.confirm(`Arquivar o nível "${n.nome}"? Ele sairá da trilha dos alunos (o histórico é mantido).`)) return;
    void executar(
      () =>
        api(`/api/admin/niveis/${n.id}`, {
          method: "PATCH",
          body: arquivado ? { arquivado: true } : { arquivado: false, ordem: proximaOrdem },
        }),
      arquivado ? "Nível arquivado." : "Nível restaurado no fim da trilha.",
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div aria-live="polite">
        {mensagem && <div className={`aviso ${mensagem.tipo === "erro" ? "aviso--erro" : "aviso--sucesso"}`}>{mensagem.texto}</div>}
      </div>

      <section className="cartao" aria-labelledby="titulo-trilha-admin" style={{ padding: 0 }}>
        <h2 id="titulo-trilha-admin" style={{ padding: "24px 24px 8px" }}>
          Trilha
        </h2>
        {ativos.length === 0 ? (
          <p style={{ padding: "8px 24px 24px", color: "var(--texto-2)" }}>Nenhum nível ainda. Crie o primeiro abaixo.</p>
        ) : (
          <div className="tabela-rolagem" tabIndex={0} role="region" aria-label="Tabela de níveis">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Ordem</th>
                  <th scope="col">Nome</th>
                  <th scope="col">Descrição</th>
                  <th scope="col">Lições</th>
                  <th scope="col">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {ativos.map((n, i) =>
                  editando === n.id ? (
                    <tr key={n.id}>
                      <td>{n.ordem}</td>
                      <td colSpan={4}>
                        <form onSubmit={(e) => salvar(e, n.id)} className="filtros" style={{ margin: 0 }}>
                          <Campo rotulo="Nome" erro={campos.nome}>
                            {(p) => <input {...p} className="entrada" name="nome" defaultValue={n.nome} required minLength={2} maxLength={60} />}
                          </Campo>
                          <Campo rotulo="Descrição" erro={campos.descricao}>
                            {(p) => <input {...p} className="entrada" name="descricao" defaultValue={n.descricao ?? ""} maxLength={160} />}
                          </Campo>
                          <button className="botao botao--primario" disabled={ocupado}>
                            Salvar
                          </button>
                          <button className="botao" type="button" onClick={() => setEditando(null)}>
                            Cancelar
                          </button>
                        </form>
                      </td>
                    </tr>
                  ) : (
                    <tr key={n.id}>
                      <td style={{ fontFamily: "var(--fonte-mono)" }}>{String(n.ordem).padStart(2, "0")}</td>
                      <td style={{ fontWeight: 600 }}>{n.nome}</td>
                      <td style={{ color: "var(--texto-2)" }}>{n.descricao}</td>
                      <td>{n.totalLicoes}</td>
                      <td>
                        <div className="tabela__acoes">
                          <button
                            className="botao botao--pequeno"
                            disabled={ocupado || i === 0}
                            onClick={() => mover(n, ativos[i - 1]!.ordem)}
                            aria-label={`Subir ${n.nome}`}
                          >
                            ↑
                          </button>
                          <button
                            className="botao botao--pequeno"
                            disabled={ocupado || i === ativos.length - 1}
                            onClick={() => mover(n, ativos[i + 1]!.ordem)}
                            aria-label={`Descer ${n.nome}`}
                          >
                            ↓
                          </button>
                          <button className="botao botao--pequeno" disabled={ocupado} onClick={() => setEditando(n.id)}>
                            Editar
                          </button>
                          <button className="botao botao--pequeno botao--perigo" disabled={ocupado} onClick={() => arquivar(n, true)}>
                            Arquivar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <form className="cartao" onSubmit={criar} style={{ display: "flex", flexDirection: "column", gap: 18 }} noValidate>
        <h2>Novo nível</h2>
        <div className="grade-3">
          <Campo rotulo="Nome" erro={editando ? undefined : campos.nome}>
            {(p) => <input {...p} className="entrada" name="nome" required minLength={2} maxLength={60} placeholder="Ex.: Fileira base" />}
          </Campo>
          <Campo rotulo="Descrição (opcional)" erro={editando ? undefined : campos.descricao} ajuda="Até 160 caracteres.">
            {(p) => <input {...p} className="entrada" name="descricao" maxLength={160} placeholder="Ex.: A S D F G H J K L Ç" />}
          </Campo>
          <Campo rotulo="Posição na trilha" erro={editando ? undefined : campos.ordem}>
            {(p) => <input {...p} className="entrada" name="ordem" type="number" min={1} defaultValue={proximaOrdem} key={proximaOrdem} required />}
          </Campo>
        </div>
        <div>
          <button className="botao botao--primario" disabled={ocupado}>
            Criar nível
          </button>
        </div>
      </form>

      {arquivados.length > 0 && (
        <section className="cartao" aria-labelledby="titulo-arquivados">
          <h2 id="titulo-arquivados" style={{ marginBottom: 12 }}>
            Arquivados
          </h2>
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 10 }}>
            {arquivados.map((n) => (
              <li key={n.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <span>
                  {n.nome} <span className="etiqueta etiqueta--neutra">{n.totalLicoes} lições</span>
                </span>
                <button className="botao botao--pequeno" disabled={ocupado} onClick={() => arquivar(n, false)}>
                  Restaurar
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
