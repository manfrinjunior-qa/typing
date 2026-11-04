"use client";

/**
 * Formulário de criar/editar lição (RF-005, RF-006, T041 — protótipo imagem 4).
 * Valida no navegador com o MESMO esquema Zod usado no servidor.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { mensagemValidacaoConteudo, validarConteudo } from "@/keyboard/caracteres";
import { api, FalhaApi } from "@/lib/api";
import { camposDoZod } from "@/lib/zodCampos";
import { DESCRICAO_TIPO, licaoSchema, ROTULO_TIPO, TIPOS_LICAO, type TipoLicaoValor } from "@/server/validation/conteudo";
import { Campo } from "../Campo";

export type NivelOpcao = { id: string; nome: string; ordem: number; totalLicoes: number; proximaOrdem: number };

export type ValoresLicao = {
  titulo: string;
  nivelId: string;
  ordem: number;
  tipo: TipoLicaoValor;
  conteudo: string;
  teclasFoco: string[];
  metaPpm: number;
  metaPrecisao: number;
  tempoLimiteS: number | null;
  exigeAnterior: boolean;
  mostraTeclado: boolean;
  permiteBackspace: boolean;
};

type Props = {
  niveis: NivelOpcao[];
  inicial: ValoresLicao;
  licao?: { id: string; status: "RASCUNHO" | "PUBLICADA" | "ARQUIVADA"; versao: number; tentativas: number };
};

const TEMPOS = [null, 30, 60, 90, 120, 180, 300, 600] as const;
const rotuloTempo = (s: number | null) => (s === null ? "Sem limite" : s < 60 ? `${s} segundos` : `${s / 60} min${s % 60 ? ` ${s % 60} s` : ""}`);

export function FormLicao({ niveis, inicial, licao }: Props) {
  const router = useRouter();
  const [v, setV] = useState<ValoresLicao>(inicial);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [mensagem, setMensagem] = useState<{ tipo: "erro" | "sucesso"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [novaTecla, setNovaTecla] = useState("");

  const set = <K extends keyof ValoresLicao>(k: K, valor: ValoresLicao[K]) => setV((x) => ({ ...x, [k]: valor }));
  const nivelSel = niveis.find((n) => n.id === v.nivelId);

  const analise = useMemo(() => {
    const r = validarConteudo(v.conteudo);
    const texto = r.ok ? r.variacoes.join(" ") : v.conteudo;
    return {
      caracteres: [...texto].length,
      palavras: texto.trim() ? texto.trim().split(/\s+/).length : 0,
      variacoes: r.ok ? r.variacoes.length : null,
      erro: r.ok || r.motivo === "vazio" ? null : mensagemValidacaoConteudo(r),
    };
  }, [v.conteudo]);

  function trocarNivel(id: string) {
    const n = niveis.find((x) => x.id === id);
    setV((x) => ({ ...x, nivelId: id, ordem: licao && id === inicial.nivelId ? inicial.ordem : (n?.proximaOrdem ?? 1) }));
  }

  function adicionarTecla() {
    const c = [...novaTecla.trim()][0];
    if (c && !v.teclasFoco.includes(c.toLowerCase())) set("teclasFoco", [...v.teclasFoco, c.toLowerCase()]);
    setNovaTecla("");
  }

  async function salvar(modo: "rascunho" | "publicar" | "previa") {
    setMensagem(null);
    const r = licaoSchema.safeParse(v);
    if (!r.success) {
      setCampos(camposDoZod(r.error));
      setMensagem({ tipo: "erro", texto: "Revise os campos destacados." });
      return;
    }
    setCampos({});
    setOcupado(true);
    try {
      const publicar = modo === "publicar";
      const resp = licao
        ? await api<{ licao: { id: string } }>(`/api/admin/licoes/${licao.id}`, { method: "PATCH", body: { licao: v, publicar } })
        : await api<{ licao: { id: string } }>("/api/admin/licoes", { body: { licao: v, publicar } });
      if (modo === "previa") {
        window.open(`/licao/${resp.licao.id}`, "_blank", "noopener");
      }
      if (!licao) {
        router.replace(`/admin/licoes/${resp.licao.id}?salvo=${modo}`);
        return;
      }
      setMensagem({ tipo: "sucesso", texto: publicar ? "Lição publicada." : "Alterações salvas." });
      router.refresh();
    } catch (e) {
      if (e instanceof FalhaApi) {
        setCampos(e.erro.campos);
        setMensagem({ tipo: "erro", texto: e.erro.mensagem });
      } else setMensagem({ tipo: "erro", texto: "Falha inesperada." });
    } finally {
      setOcupado(false);
    }
  }

  const arquivada = licao?.status === "ARQUIVADA";
  const publicada = licao?.status === "PUBLICADA";

  return (
    <>
      <div className="pagina-cabecalho" style={{ alignItems: "center" }}>
        <div>
          <div className="migalhas">
            <Link href="/admin/licoes">Lições</Link> › {licao ? "Editar lição" : "Nova lição"}
          </div>
          <h1>{licao ? "Editar lição" : "Criar lição"}</h1>
        </div>
        {!arquivada && (
          <div className="barra-acoes">
            <button className="botao" type="button" onClick={() => salvar("previa")} disabled={ocupado} title="Salva e abre a lição no motor do aluno, sem gravar tentativa">
              Pré-visualizar
            </button>
            {publicada ? (
              <button className="botao botao--primario" type="button" onClick={() => salvar("rascunho")} disabled={ocupado}>
                Salvar alterações
              </button>
            ) : (
              <>
                <button className="botao" type="button" onClick={() => salvar("rascunho")} disabled={ocupado}>
                  Salvar rascunho
                </button>
                <button className="botao botao--primario" type="button" onClick={() => salvar("publicar")} disabled={ocupado}>
                  Publicar lição
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <div aria-live="polite" style={{ marginBottom: mensagem ? 20 : 0 }}>
        {mensagem && <div className={`aviso ${mensagem.tipo === "erro" ? "aviso--erro" : "aviso--sucesso"}`}>{mensagem.texto}</div>}
      </div>
      {arquivada && <div className="aviso aviso--aviso" style={{ marginBottom: 20 }}>Lição arquivada. Volte-a para rascunho na lista de lições para editar.</div>}
      {publicada && licao && licao.tentativas > 0 && (
        <div className="aviso" style={{ marginBottom: 20 }}>
          Esta lição está publicada (versão {licao.versao}) e tem {licao.tentativas} tentativa(s). Ao salvar, as tentativas antigas mantêm o texto e as metas originais.
        </div>
      )}

      <form className="form-admin" onSubmit={(e) => {
          e.preventDefault();
          void salvar("rascunho");
        }} noValidate>
        <fieldset disabled={arquivada || ocupado} className="form-admin__secoes" style={{ border: 0, padding: 0, margin: 0 }}>
          <section className="cartao" aria-labelledby="s1">
            <h2 id="s1">1. Informações básicas</h2>
            <Campo rotulo="Título da lição" erro={campos.titulo}>
              {(p) => <input {...p} className="entrada" value={v.titulo} onChange={(e) => set("titulo", e.target.value)} maxLength={80} required />}
            </Campo>
            <div className="grade-2">
              <Campo rotulo="Nível" erro={campos.nivelId}>
                {(p) => (
                  <select {...p} className="entrada" value={v.nivelId} onChange={(e) => trocarNivel(e.target.value)} required>
                    {!v.nivelId && <option value="">Escolha um nível</option>}
                    {niveis.map((n) => (
                      <option key={n.id} value={n.id}>
                        Nível {n.ordem} — {n.nome}
                      </option>
                    ))}
                  </select>
                )}
              </Campo>
              <Campo rotulo="Posição na trilha" erro={campos.ordem}>
                {(p) => (
                  <input {...p} className="entrada" type="number" min={1} max={1000} value={v.ordem} onChange={(e) => set("ordem", Number(e.target.value))} required />
                )}
              </Campo>
            </div>
          </section>

          <section className="cartao" aria-labelledby="s2">
            <h2 id="s2">2. Tipo de lição</h2>
            <fieldset className="tipos">
              <legend className="sr-only">Tipo de lição</legend>
              {TIPOS_LICAO.map((t) => (
                <label key={t} className="tipo">
                  <input type="radio" name="tipo" value={t} checked={v.tipo === t} onChange={() => set("tipo", t)} />
                  <span>
                    <span className="tipo__nome">{ROTULO_TIPO[t]}</span>
                    <span className="tipo__desc">{DESCRICAO_TIPO[t]}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            {campos.tipo && <span className="campo__erro">{campos.tipo}</span>}
          </section>

          <section className="cartao" aria-labelledby="s3">
            <h2 id="s3">3. Conteúdo</h2>
            <Campo
              rotulo="Texto que o aluno vai digitar"
              erro={campos.conteudo ?? analise.erro ?? undefined}
              ajuda={`${analise.caracteres} caracteres · ${analise.palavras} palavras${analise.variacoes && analise.variacoes > 1 ? ` · ${analise.variacoes} variações` : ""} · Dica: separe variações com uma linha em branco para sortear o texto.`}
            >
              {(p) => <textarea {...p} className="entrada" rows={6} value={v.conteudo} onChange={(e) => set("conteudo", e.target.value)} spellCheck={false} />}
            </Campo>
            <div className="campo">
              <span className="campo__rotulo" id="rotulo-foco">
                Teclas em foco (destacadas no teclado virtual)
              </span>
              <div className="teclas-foco" role="group" aria-labelledby="rotulo-foco">
                {v.teclasFoco.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className="chip-tecla"
                    onClick={() => set("teclasFoco", v.teclasFoco.filter((x) => x !== t))}
                    aria-label={`Remover tecla ${t === " " ? "espaço" : t.toUpperCase()}`}
                    title="Remover"
                  >
                    {t === " " ? "␣" : t.toUpperCase()}
                  </button>
                ))}
                <label className="sr-only" htmlFor="nova-tecla">
                  Nova tecla em foco
                </label>
                <input
                  id="nova-tecla"
                  className="entrada entrada-tecla"
                  value={novaTecla}
                  maxLength={1}
                  placeholder="Tecla"
                  onChange={(e) => setNovaTecla(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      adicionarTecla();
                    }
                  }}
                />
                <button type="button" className="botao botao--pequeno" onClick={adicionarTecla}>
                  + Adicionar tecla
                </button>
              </div>
              {campos.teclasFoco && <span className="campo__erro">{campos.teclasFoco}</span>}
            </div>
          </section>

          <section className="cartao" aria-labelledby="s4">
            <h2 id="s4">4. Metas e regras</h2>
            <div className="grade-3">
              <Campo rotulo="Velocidade mínima (PPM)" erro={campos.metaPpm}>
                {(p) => <input {...p} className="entrada" type="number" min={0} max={200} value={v.metaPpm} onChange={(e) => set("metaPpm", Number(e.target.value))} />}
              </Campo>
              <Campo rotulo="Precisão mínima (%)" erro={campos.metaPrecisao}>
                {(p) => <input {...p} className="entrada" type="number" min={0} max={100} value={v.metaPrecisao} onChange={(e) => set("metaPrecisao", Number(e.target.value))} />}
              </Campo>
              <Campo rotulo="Tempo limite" erro={campos.tempoLimiteS} ajuda={v.tipo === "DESAFIO_TEMPO" ? "Obrigatório no Desafio de tempo." : undefined}>
                {(p) => (
                  <select {...p} className="entrada" value={v.tempoLimiteS ?? ""} onChange={(e) => set("tempoLimiteS", e.target.value ? Number(e.target.value) : null)}>
                    {TEMPOS.map((s) => (
                      <option key={s ?? "sem"} value={s ?? ""}>
                        {rotuloTempo(s)}
                      </option>
                    ))}
                  </select>
                )}
              </Campo>
            </div>
            <label className="caixa-selecao">
              <input type="checkbox" checked={v.exigeAnterior} onChange={(e) => set("exigeAnterior", e.target.checked)} />
              Exigir conclusão da lição anterior para liberar
            </label>
            <label className="caixa-selecao">
              <input type="checkbox" checked={v.mostraTeclado} onChange={(e) => set("mostraTeclado", e.target.checked)} />
              Mostrar teclado virtual com dicas de dedo
            </label>
            <label className="caixa-selecao">
              <input type="checkbox" checked={v.permiteBackspace} onChange={(e) => set("permiteBackspace", e.target.checked)} />
              Permitir apagar (Backspace) durante a lição
            </label>
          </section>
        </fieldset>

        <aside className="lateral-form">
          <section className="cartao" aria-labelledby="titulo-estrutura">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h2 id="titulo-estrutura" style={{ fontSize: "1.2rem" }}>
                Estrutura da trilha
              </h2>
              <Link className="etiqueta etiqueta--primaria" href="/admin/niveis" style={{ textDecoration: "none" }}>
                + Nível
              </Link>
            </div>
            <ul className="estrutura">
              {niveis.map((n) => (
                <li key={n.id} data-atual={n.id === v.nivelId}>
                  <span className="estrutura__ordem">{String(n.ordem).padStart(2, "0")}</span>
                  {n.nome}
                  <span className="estrutura__qtd">{n.totalLicoes} lições</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="cartao" aria-labelledby="titulo-previa">
            <h2 id="titulo-previa" style={{ fontSize: "1.2rem", marginBottom: 14 }}>
              Prévia para o aluno
            </h2>
            <div className="previa-aluno">
              <span className="previa-aluno__ctx">
                {nivelSel ? `Nível ${nivelSel.ordem}` : "Nível"} · Lição {v.ordem || "?"} · {ROTULO_TIPO[v.tipo]}
              </span>
              <span className="previa-aluno__titulo">{v.titulo || "Título da lição"}</span>
              <span>
                Meta: {v.metaPpm || 0} PPM · {v.metaPrecisao || 0}% de precisão
              </span>
            </div>
          </section>
        </aside>
      </form>
    </>
  );
}
