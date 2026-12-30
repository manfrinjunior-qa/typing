"use client";

/**
 * Cadastro de música (spec-musicas RF-016 a RF-018, RF-022, RF-023, RF-026, RF-029).
 * Valida no navegador com o mesmo esquema do servidor. Áudio, capa e tempos por
 * linha aguardam a decisão DM-03.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, FalhaApi } from "@/lib/api";
import {
  DIFICULDADES,
  distribuirTraducao,
  escreverVocabulario,
  GENEROS,
  IDIOMAS,
  lerVocabulario,
  MODOS,
  realinhar,
  separarLinhas,
  type Dificuldade,
  type Idioma,
  type LinhaCadastro,
} from "@/lib/musica";
import { camposDoZod } from "@/lib/zodCampos";
import { faltaParaPublicar, musicaSchema } from "@/server/validation/musica";
import { MODOS_INGLES, type ModoIngles } from "@/typing-engine";
import { Campo } from "../Campo";
import type { NivelOpcao } from "./FormLicao";

export type ValoresMusica = {
  titulo: string;
  artista: string;
  genero: string;
  dificuldade: Dificuldade;
  idioma: Idioma;
  linhas: LinhaCadastro[];
  semAcento: boolean;
  pularRefrao: boolean;
  modos: ModoIngles[];
  metaPpm: number;
  metaPrecisao: number;
  noMenu: boolean;
  menuLiberaAposNivelId: string | null;
  nivelId: string | null;
  ordem: number;
  direitos: boolean;
};
type Props = { niveis: NivelOpcao[]; inicial: ValoresMusica; musica?: { id: string; status: "RASCUNHO" | "PUBLICADA" | "ARQUIVADA" } };

const ONDE = {
  menu: ["Menu Músicas", "Aparece só no menu Músicas."],
  nivel: ["Lição de um nível", "Entra na trilha, na posição que você escolher."],
  ambos: ["Nos dois lugares", "O progresso feito em um lugar vale no outro."],
} as const;
type Onde = keyof typeof ONDE;

export function FormMusica({ niveis, inicial, musica }: Props) {
  const router = useRouter();
  const [v, setV] = useState(inicial);
  const [letra, setLetra] = useState(() => inicial.linhas.map((l) => l.texto).join("\n"));
  const [colada, setColada] = useState("");
  const [erroColada, setErroColada] = useState<string | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [mensagem, setMensagem] = useState<{ tipo: "erro" | "sucesso"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const set = <K extends keyof ValoresMusica>(k: K, valor: ValoresMusica[K]) => setV((x) => ({ ...x, [k]: valor }));
  const mudarLinha = (i: number, parte: Partial<LinhaCadastro>) =>
    setV((x) => ({ ...x, linhas: x.linhas.map((l, j) => (j === i ? { ...l, ...parte } : l)) }));

  const ingles = v.idioma === "EN";
  const onde: Onde = v.nivelId ? (v.noMenu ? "ambos" : "nivel") : "menu";
  const nivel = niveis.find((n) => n.id === v.nivelId);
  const libera = niveis.find((n) => n.id === v.menuLiberaAposNivelId);
  const arquivada = musica?.status === "ARQUIVADA";
  const publicada = musica?.status === "PUBLICADA";

  function escolherNivel(id: string) {
    const n = niveis.find((x) => x.id === id);
    if (n) setV((x) => ({ ...x, nivelId: id, ordem: id === inicial.nivelId ? inicial.ordem : n.proximaOrdem }));
  }
  function escolherOnde(o: Onde) {
    set("noMenu", o !== "nivel");
    if (o === "menu") set("nivelId", null);
    else if (!v.nivelId) escolherNivel(inicial.nivelId ?? niveis[0]?.id ?? "");
  }

  function falhar(erros: Record<string, string>, texto = "Revise os campos destacados.") {
    setCampos(erros);
    setMensagem({ tipo: "erro", texto });
  }

  async function salvar(publicar: boolean) {
    setMensagem(null);
    const r = musicaSchema.safeParse(v);
    if (!r.success) return falhar(camposDoZod(r.error));
    const falta = publicar || publicada ? faltaParaPublicar(r.data) : {};
    if (Object.keys(falta).length) return falhar(falta);
    setCampos({});
    setOcupado(true);
    try {
      const body = { musica: v, publicar };
      const resp = await api<{ musica: { id: string } }>(musica ? `/api/admin/musicas/${musica.id}` : "/api/admin/musicas", {
        method: musica ? "PATCH" : "POST",
        body,
      });
      if (!musica) return router.replace(`/admin/musicas/${resp.musica.id}?salvo=${publicar ? "publicar" : "rascunho"}`);
      setMensagem({ tipo: "sucesso", texto: publicar ? "Música publicada." : "Alterações salvas." });
      router.refresh();
    } catch (e) {
      if (e instanceof FalhaApi) falhar(e.erro.campos, e.erro.mensagem);
      else falhar({}, "Falha inesperada.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <>
      <div className="pagina-cabecalho" style={{ alignItems: "center" }}>
        <div>
          <div className="migalhas">
            <Link href="/admin/musicas">Músicas</Link> › {musica ? "Editar música" : "Nova música"}
          </div>
          <h1>{musica ? "Editar música" : "Cadastrar música"}</h1>
        </div>
        {!arquivada && (
          <div className="barra-acoes">
            {musica && (
              <Link className="botao" href={`/musicas/${musica.id}`} title="Abre a versão salva, como o aluno vê">
                Testar versão salva
              </Link>
            )}
            <button className={`botao ${publicada ? "botao--primario" : ""}`} type="button" onClick={() => salvar(false)} disabled={ocupado}>
              {publicada ? "Salvar alterações" : "Salvar rascunho"}
            </button>
            {!publicada && (
              <button className="botao botao--primario" type="button" onClick={() => salvar(true)} disabled={ocupado}>
                Publicar música
              </button>
            )}
          </div>
        )}
      </div>

      <div aria-live="polite" style={{ marginBottom: mensagem ? 20 : 0 }}>
        {mensagem && <div className={`aviso ${mensagem.tipo === "erro" ? "aviso--erro" : "aviso--sucesso"}`}>{mensagem.texto}</div>}
      </div>
      {arquivada && (
        <div className="aviso aviso--aviso" style={{ marginBottom: 20 }}>
          Música arquivada. Volte-a para rascunho na lista de músicas para editar.
        </div>
      )}

      <form
        className="form-admin"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void salvar(false);
        }}
      >
        <fieldset disabled={arquivada || ocupado} className="form-admin__secoes" style={{ border: 0, padding: 0, margin: 0 }}>
          <section className="cartao" aria-labelledby="m1">
            <h2 id="m1">1. Informações básicas</h2>
            <div className="grade-2">
              <Campo rotulo="Título" erro={campos.titulo}>
                {(p) => <input {...p} className="entrada" value={v.titulo} maxLength={100} onChange={(e) => set("titulo", e.target.value)} />}
              </Campo>
              <Campo rotulo="Artista" erro={campos.artista}>
                {(p) => <input {...p} className="entrada" value={v.artista} maxLength={100} onChange={(e) => set("artista", e.target.value)} />}
              </Campo>
            </div>
            <div className="grade-3">
              <Campo rotulo="Gênero" erro={campos.genero}>
                {(p) => (
                  <select {...p} className="entrada" value={v.genero} onChange={(e) => set("genero", e.target.value)}>
                    {GENEROS.map((g) => (
                      <option key={g}>{g}</option>
                    ))}
                  </select>
                )}
              </Campo>
              <Campo rotulo="Dificuldade" erro={campos.dificuldade}>
                {(p) => (
                  <select {...p} className="entrada" value={v.dificuldade} onChange={(e) => set("dificuldade", e.target.value as Dificuldade)}>
                    {Object.entries(DIFICULDADES).map(([k, r]) => (
                      <option key={k} value={k}>
                        {r}
                      </option>
                    ))}
                  </select>
                )}
              </Campo>
              <Campo rotulo="Idioma da letra" erro={campos.idioma}>
                {(p) => (
                  <select {...p} className="entrada" value={v.idioma} onChange={(e) => set("idioma", e.target.value as Idioma)}>
                    {Object.entries(IDIOMAS).map(([k, r]) => (
                      <option key={k} value={k}>
                        {r}
                      </option>
                    ))}
                  </select>
                )}
              </Campo>
            </div>
          </section>

          <section className="cartao" aria-labelledby="m2">
            <h2 id="m2">2. Onde a música aparece</h2>
            <fieldset className="tipos">
              <legend className="sr-only">Onde a música aparece</legend>
              {(Object.keys(ONDE) as Onde[]).map((o) => (
                <label key={o} className="tipo">
                  <input type="radio" name="onde" checked={onde === o} disabled={o !== "menu" && niveis.length === 0} onChange={() => escolherOnde(o)} />
                  <span>
                    <span className="tipo__nome">{ONDE[o][0]}</span>
                    <span className="tipo__desc">{ONDE[o][1]}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            {campos.onde && <span className="campo__erro">{campos.onde}</span>}
            {v.nivelId && (
              <div className="grade-2">
                <Campo rotulo="Nível" erro={campos.nivelId}>
                  {(p) => (
                    <select {...p} className="entrada" value={v.nivelId ?? ""} onChange={(e) => escolherNivel(e.target.value)}>
                      {niveis.map((n) => (
                        <option key={n.id} value={n.id}>
                          Nível {n.ordem} — {n.nome}
                        </option>
                      ))}
                    </select>
                  )}
                </Campo>
                <Campo rotulo="Posição na trilha" erro={campos.ordem}>
                  {(p) => <input {...p} className="entrada" type="number" min={1} max={1000} value={v.ordem} onChange={(e) => set("ordem", Number(e.target.value))} />}
                </Campo>
              </div>
            )}
            {v.noMenu && (
              <Campo rotulo="Liberar no menu a partir de" erro={campos.menuLiberaAposNivelId}>
                {(p) => (
                  <select {...p} className="entrada" value={v.menuLiberaAposNivelId ?? ""} onChange={(e) => set("menuLiberaAposNivelId", e.target.value || null)}>
                    <option value="">Sempre liberada</option>
                    {niveis.map((n) => (
                      <option key={n.id} value={n.id}>
                        Depois de concluir o Nível {n.ordem} — {n.nome}
                      </option>
                    ))}
                  </select>
                )}
              </Campo>
            )}
          </section>

          <section className="cartao" aria-labelledby="m3">
            <h2 id="m3">3. Letra</h2>
            <Campo
              rotulo="Letra, uma frase por linha"
              erro={campos.linhas}
              ajuda={`${v.linhas.length} ${v.linhas.length === 1 ? "linha" : "linhas"} · até 200 linhas de 120 caracteres · linhas vazias são ignoradas`}
            >
              {(p) => (
                <textarea
                  {...p}
                  className="entrada"
                  rows={10}
                  spellCheck={false}
                  value={letra}
                  onChange={(e) => {
                    const texto = e.target.value;
                    setLetra(texto);
                    setV((x) => ({ ...x, linhas: realinhar(x.linhas, separarLinhas(texto)) }));
                  }}
                />
              )}
            </Campo>
            <label className="caixa-selecao">
              <input type="checkbox" checked={v.semAcento} onChange={(e) => set("semAcento", e.target.checked)} />
              Aceitar letra sem acento
            </label>
            <label className="caixa-selecao">
              <input type="checkbox" checked={v.pularRefrao} onChange={(e) => set("pularRefrao", e.target.checked)} />
              Pular refrão repetido
            </label>
          </section>

          {ingles && (
            <section className="cartao" aria-labelledby="m4">
              <h2 id="m4">4. Tradução e vocabulário</h2>
              <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
                <legend className="campo__rotulo" style={{ marginBottom: 8 }}>
                  Modos que o aluno pode escolher
                </legend>
                {MODOS_INGLES.map((m) => (
                  <label key={m} className="caixa-selecao">
                    <input
                      type="checkbox"
                      checked={v.modos.includes(m)}
                      onChange={(e) => set("modos", e.target.checked ? [...v.modos, m] : v.modos.filter((x) => x !== m))}
                    />
                    {MODOS[m]}
                  </label>
                ))}
                {campos.modos && <span className="campo__erro">{campos.modos}</span>}
              </fieldset>
              {v.linhas.length === 0 ? (
                <p className="campo__ajuda">Escreva a letra primeiro. Cada linha dela ganha aqui um campo de tradução.</p>
              ) : (
                <>
                  <Campo rotulo="Colar a tradução inteira" erro={erroColada ?? undefined} ajuda="Precisa ter o mesmo número de linhas da letra.">
                    {(p) => <textarea {...p} className="entrada" rows={4} value={colada} onChange={(e) => setColada(e.target.value)} />}
                  </Campo>
                  <div>
                    <button
                      className="botao botao--pequeno"
                      type="button"
                      disabled={!colada.trim()}
                      onClick={() => {
                        const r = distribuirTraducao(v.linhas, colada);
                        if ("erro" in r) return setErroColada(r.erro);
                        set("linhas", r.linhas);
                        setErroColada(null);
                        setColada("");
                      }}
                    >
                      Distribuir pelas linhas
                    </button>
                  </div>
                  {campos.traducao && (
                    <span className="campo__erro" role="alert">
                      {campos.traducao}
                    </span>
                  )}
                  <ol className="linhas-musica">
                    {v.linhas.map((l, i) => (
                      <li key={i}>
                        <span className="linhas-musica__n">{i + 1}</span>
                        <span className="linhas-musica__texto" lang="en">
                          {l.texto}
                        </span>
                        <input
                          className="entrada"
                          aria-label={`Tradução da linha ${i + 1}`}
                          placeholder="Tradução"
                          value={l.traducao}
                          onChange={(e) => mudarLinha(i, { traducao: e.target.value })}
                        />
                        <input
                          // só vira lista ao sair do campo, para não atrapalhar a digitação
                          key={escreverVocabulario(l.vocabulario)}
                          className="entrada"
                          aria-label={`Vocabulário da linha ${i + 1}`}
                          placeholder="sky = céu; rain = chuva"
                          defaultValue={escreverVocabulario(l.vocabulario)}
                          onBlur={(e) => mudarLinha(i, { vocabulario: lerVocabulario(e.target.value) })}
                        />
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </section>
          )}

          <section className="cartao" aria-labelledby="m5">
            <h2 id="m5">{ingles ? 5 : 4}. Metas e direitos</h2>
            <div className="grade-2">
              <Campo rotulo="Velocidade mínima (PPM)" erro={campos.metaPpm}>
                {(p) => <input {...p} className="entrada" type="number" min={0} max={200} value={v.metaPpm} onChange={(e) => set("metaPpm", Number(e.target.value))} />}
              </Campo>
              <Campo rotulo="Precisão mínima (%)" erro={campos.metaPrecisao}>
                {(p) => <input {...p} className="entrada" type="number" min={0} max={100} value={v.metaPrecisao} onChange={(e) => set("metaPrecisao", Number(e.target.value))} />}
              </Campo>
            </div>
            <label className="caixa-selecao">
              <input type="checkbox" checked={v.direitos} onChange={(e) => set("direitos", e.target.checked)} />
              Confirmo que tenho autorização para usar esta letra e este áudio na plataforma
            </label>
            {campos.direitos && (
              <span className="campo__erro" role="alert">
                {campos.direitos}
              </span>
            )}
          </section>
        </fieldset>

        <aside className="lateral-form">
          <section className="cartao" aria-labelledby="titulo-previa">
            <h2 id="titulo-previa" style={{ fontSize: "1.2rem", marginBottom: 14 }}>
              Como o aluno vai ver
            </h2>
            {v.noMenu && (
              <div className="previa-aluno" style={{ marginBottom: 12 }}>
                <span className="previa-aluno__ctx">Menu Músicas</span>
                <span className="previa-aluno__titulo">{v.titulo || "Título da música"}</span>
                <span>
                  {v.artista || "Artista"} · {v.genero} · {IDIOMAS[v.idioma]}
                </span>
                <span>{libera ? `Libera no Nível ${libera.ordem}` : "Sempre liberada"}</span>
              </div>
            )}
            {nivel && (
              <div className="previa-aluno">
                <span className="previa-aluno__ctx">
                  Nível {nivel.ordem} · Lição {v.ordem || "?"} · Música
                </span>
                <span className="previa-aluno__titulo">{v.titulo || "Título da música"}</span>
                <span>
                  Meta: {v.metaPpm || 0} PPM · {v.metaPrecisao || 0}% de precisão
                </span>
              </div>
            )}
          </section>
        </aside>
      </form>
    </>
  );
}
