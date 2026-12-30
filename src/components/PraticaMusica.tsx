"use client";

/**
 * Prática de música, linha a linha, no tempo do aluno (spec-musicas RF-021, RF-023,
 * RF-024, RF-026). O modo "Seguir a música" depende do áudio (DM-03).
 */
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { api, FalhaApi } from "@/lib/api";
import { formatarDuracao } from "@/lib/datas";
import { MODOS } from "@/lib/musica";
import { guardarAndamento, guardarModo, lerMusicas } from "@/lib/musicaLocal";
import { registrarLocal } from "@/lib/progressoLocal";
import type { InicioMusica, ResultadoTentativaMusica } from "@/server/services/praticaMusica";
import {
  aplicarNaSessao,
  avaliar,
  criarSessao,
  ehAtalho,
  etapaAtual,
  linhasConcluidas,
  metricasDaSessao,
  normalizarTecla,
  registroConcluido,
  reproduzirSessao,
  type ConfigMusica,
  type ModoIngles,
  type Sessao,
  type ToqueCompacto,
} from "@/typing-engine";
import { Icone } from "./Icone";
import { assinarPonteiro, ativoAgora, Caractere, dicaProximaTecla, ehSoToque, type Relogio } from "./praticaComum";
import { ResultadoMusica } from "./ResultadoMusica";
import { LegendaDedos } from "./TeclaCor";
import { TecladoVirtual } from "./TecladoVirtual";

type Props = { inicio: InicioMusica; voltarPara: string; rotuloVoltar: string };
type Envio = { tipo: "nenhum" } | { tipo: "enviando" } | { tipo: "erro"; mensagem: string } | { tipo: "salvo"; proxima: Props["inicio"]["proxima"] };

const relogioNovo = (): Relogio => ({ inicio: null, pausadoAcumulado: 0, pausadoDesde: null });
const nuncaMuda = () => () => {};

/** O ponto em que o visitante parou está no navegador: só monta a prática depois da hidratação. */
export function PraticaMusica(props: Props) {
  const noNavegador = useSyncExternalStore(nuncaMuda, () => true, () => false);
  const semTeclado = useSyncExternalStore(assinarPonteiro, ehSoToque, () => false);
  if (semTeclado) {
    return (
      <main id="conteudo" className="auth">
        <div className="auth__caixa">
          <div className="cartao" role="alert">
            <h1>Use um teclado físico para praticar</h1>
            <p>A prática de digitação precisa de um teclado. Abra esta música em um computador.</p>
            <Link className="botao" href={props.voltarPara}>
              Voltar
            </Link>
          </div>
        </div>
      </main>
    );
  }
  return noNavegador ? <Praticando {...props} /> : <p className="estado-vazio">Carregando…</p>;
}

function Praticando({ inicio: dados, voltarPara, rotuloVoltar }: Props) {
  const { musica, quem } = dados;
  const configDe = useCallback(
    (m: ModoIngles | null): ConfigMusica => ({ linhas: musica.linhas, digitarTraducao: m === "DIGITAR", semAcento: musica.semAcento }),
    [musica],
  );

  const [partida] = useState(() => {
    const local = lerMusicas();
    const a = local.andamento[musica.id];
    const guardado = quem === "aluno" ? dados.progresso : quem === "visitante" && a?.versao === musica.versao ? a : null;
    if (guardado && (guardado.modo === null ? musica.idioma === "PT" : musica.modos.includes(guardado.modo))) {
      const r = reproduzirSessao(configDe(guardado.modo), guardado.registro, true);
      if (r.ok) return { modo: guardado.modo, registro: guardado.registro, sessao: r.sessao };
    }
    const preferido = [local.modo, "VER" as const].find((m) => m && musica.modos.includes(m));
    const modo = musica.idioma === "EN" ? (preferido ?? musica.modos[0] ?? "INGLES") : null;
    return { modo, registro: [] as ToqueCompacto[], sessao: criarSessao(configDe(modo)) };
  });

  const [modo, setModo] = useState(partida.modo);
  const [sessao, setSessao] = useState<Sessao>(partida.sessao);
  const sessaoRef = useRef(sessao);
  const registro = useRef<ToqueCompacto[]>(partida.registro.slice());
  const relogio = useRef(relogioNovo());
  const [correndo, setCorrendo] = useState(false);
  const [pausado, setPausado] = useState(false);
  const [agora, setAgora] = useState(0);
  const [traducaoAberta, setTraducaoAberta] = useState<number | null>(null);
  const [envio, setEnvio] = useState<Envio>({ tipo: "nenhum" });
  const tentativaId = useRef<string | null>(null);
  /** Gravações do progresso em ordem: a tentativa final espera a última. */
  const gravacoes = useRef<Promise<unknown>>(Promise.resolve());
  const areaRef = useRef<HTMLDivElement>(null);
  const letraRef = useRef<HTMLOListElement>(null);

  const etapa = etapaAtual(sessao);
  const linha = linhasConcluidas(sessao);
  const terminou = sessao.atual === null;

  // a cada linha ou etapa, o foco e a rolagem acompanham o cursor
  useLayoutEffect(() => {
    areaRef.current?.focus({ preventScroll: true });
    const lista = letraRef.current;
    const item = lista?.querySelector<HTMLElement>("[data-atual]");
    if (lista && item) lista.scrollTop = item.offsetTop - (lista.clientHeight - item.clientHeight) / 2;
  }, [linha, etapa?.tipo]);

  const guardar = useCallback(
    (s: Sessao, m: ModoIngles | null) => {
      const feito = registroConcluido(s, registro.current);
      if (quem === "visitante") {
        guardarAndamento(musica.id, feito.length ? { versao: musica.versao, modo: m, registro: feito, linhaAtual: linhasConcluidas(s) + 1, em: Date.now() } : null);
      } else if (quem === "aluno") {
        // falhar aqui não interrompe a prática: a próxima linha tenta de novo
        gravacoes.current = gravacoes.current.then(() =>
          api(`/api/musicas/${musica.id}/progresso`, { method: "PUT", body: { versao: musica.versao, modo: m, registro: feito } }).catch(() => null),
        );
      }
    },
    [musica.id, musica.versao, quem],
  );

  const enviar = useCallback(async () => {
    setEnvio({ tipo: "enviando" });
    tentativaId.current ??= crypto.randomUUID();
    const body = { id: tentativaId.current, musicaId: musica.id, versao: musica.versao, modo, registro: registro.current };
    try {
      await gravacoes.current;
      const r = await api<ResultadoTentativaMusica>("/api/musicas/tentativas", { body });
      setEnvio({ tipo: "salvo", proxima: r.proxima });
    } catch (e) {
      setEnvio({ tipo: "erro", mensagem: e instanceof FalhaApi ? e.erro.mensagem : "Falha inesperada." });
    }
  }, [modo, musica.id, musica.versao]);

  const reiniciar = (novoModo = modo) => {
    registro.current = [];
    relogio.current = relogioNovo();
    tentativaId.current = null;
    const nova = criarSessao(configDe(novoModo));
    sessaoRef.current = nova;
    setSessao(nova);
    setCorrendo(false);
    setPausado(false);
    setAgora(0);
    setTraducaoAberta(null);
    setEnvio({ tipo: "nenhum" });
    guardar(nova, novoModo);
    requestAnimationFrame(() => areaRef.current?.focus());
  };

  function trocarModo(novo: ModoIngles) {
    // só "digitar tradução" muda o que se digita; entre os outros dois a música continua
    const mudaEtapas = (novo === "DIGITAR") !== (modo === "DIGITAR");
    const comecou = registro.current.length > 0;
    if (mudaEtapas && comecou && !window.confirm("Trocar para este modo recomeça a música. Continuar?")) return;
    setModo(novo);
    guardarModo(novo);
    if (mudaEtapas) reiniciar(novo);
    else if (comecou) guardar(sessaoRef.current, novo);
  }

  const pausar = useCallback(() => {
    const r = relogio.current;
    if (r.inicio === null || r.pausadoDesde !== null || !sessaoRef.current.atual) return;
    r.pausadoDesde = performance.now();
    setPausado(true);
  }, []);
  const retomar = () => {
    const r = relogio.current;
    if (r.pausadoDesde !== null) r.pausadoAcumulado += performance.now() - r.pausadoDesde;
    r.pausadoDesde = null;
    setPausado(false);
    areaRef.current?.focus();
  };

  useEffect(() => {
    const aoMudarVisibilidade = () => document.visibilityState === "hidden" && pausar();
    window.addEventListener("blur", pausar);
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    return () => {
      window.removeEventListener("blur", pausar);
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
    };
  }, [pausar]);

  useEffect(() => {
    if (!correndo || terminou) return;
    const id = window.setInterval(() => setAgora(ativoAgora(relogio.current)), 200);
    return () => window.clearInterval(id);
  }, [correndo, terminou]);

  function aoTeclar(e: React.KeyboardEvent<HTMLDivElement>) {
    if (ehAtalho(e.nativeEvent)) return;
    const key = normalizarTecla(e.key);
    if (key === null) {
      if (e.key === "Dead") e.preventDefault();
      return;
    }
    e.preventDefault();
    const antes = sessaoRef.current;
    const r = relogio.current;
    if (!antes.atual || r.pausadoDesde !== null) return;

    const ultimo = registro.current.at(-1)?.[0] ?? 0;
    const t = Math.max(ultimo, Math.round(ativoAgora(r)));
    const nova = aplicarNaSessao(antes, { t, key }, musica.semAcento);
    if (nova === antes) return;
    if (r.inicio === null) {
      // ao continuar uma música, o tempo segue de onde parou
      r.inicio = performance.now() - ultimo;
      setCorrendo(true);
    }
    registro.current.push([t, key]);
    sessaoRef.current = nova;
    setSessao(nova);
    setAgora(t);

    if (!nova.atual) {
      if (quem === "visitante") {
        const m = metricasDaSessao(nova);
        registrarLocal(musica.id, {
          ppm: m.ppm,
          precisao: Math.min(m.precisao, m.precisaoTraducao ?? 100),
          duracaoMs: m.duracaoMs,
          ...avaliar(m, musica.metaPpm, musica.metaPrecisao),
        });
        guardarAndamento(musica.id, null);
      } else if (quem === "aluno") void enviar();
    } else if (linhasConcluidas(nova) > linhasConcluidas(antes)) guardar(nova, modo);
  }

  const m = useMemo(() => metricasDaSessao(sessao, agora), [sessao, agora]);
  const total = musica.linhas.length;
  const ingles = musica.idioma === "EN";
  const lang = ingles ? "en" : undefined;
  const comTraducao = modo === "VER" || modo === "DIGITAR";
  const instrucao = etapa?.tipo === "traducao" ? "2 · Agora digite a tradução" : modo === "DIGITAR" ? "1 · Digite em inglês" : null;
  const proximo = sessao.atual?.caracteres[sessao.atual.pos] ?? null;

  const digitacao = sessao.atual && etapa && (
    <div
      ref={areaRef}
      className={`texto-licao ${pausado ? "texto-licao--oculto" : ""}`}
      tabIndex={0}
      role="textbox"
      aria-readonly="true"
      aria-label={`Área de digitação, linha ${linha + 1} de ${total}${ingles ? (etapa.tipo === "traducao" ? ", tradução" : ", em inglês") : ""}`}
      onKeyDown={aoTeclar}
    >
      <span lang={etapa.tipo === "original" ? lang : undefined}>
        {sessao.atual.caracteres.map((c, i) => (
          <Caractere key={i} c={c} marca={sessao.atual!.marcas[i] ?? null} cursor={i === sessao.atual!.pos} />
        ))}
      </span>
    </div>
  );

  return (
    <div className="aluno">
      <header className="pratica-topo">
        <div className="conteiner pratica-topo__interno">
          <Link href={voltarPara} className="pratica-topo__voltar">
            <Icone nome="voltar" />
            {rotuloVoltar}
          </Link>
          <div className="pratica-topo__centro">
            <div className="pratica-topo__contexto">
              {quem === "dono" && (
                <span className="etiqueta etiqueta--aviso" style={{ marginRight: 8 }}>
                  Pré-visualização
                </span>
              )}
              {musica.artista} · {musica.genero}
            </div>
            <h1 className="pratica-topo__titulo">{musica.titulo}</h1>
          </div>
          <div className="pratica-topo__acoes">
            <button className="botao" type="button" onClick={pausado ? retomar : pausar} disabled={!correndo || terminou}>
              {pausado ? "Continuar" : "Pausar"}
            </button>
            <button className="botao" type="button" onClick={() => reiniciar()} disabled={envio.tipo === "enviando"}>
              Reiniciar
            </button>
          </div>
        </div>
      </header>

      <main id="conteudo" className="principal">
        <div className="conteiner">
          {terminou ? (
            <ResultadoMusica
              musica={musica}
              metricas={m}
              dono={quem === "dono"}
              proxima={envio.tipo === "salvo" ? envio.proxima : dados.proxima}
              aoRepetir={() => reiniciar()}
            >
              <div role="status">
                {envio.tipo === "enviando" && <p className="aviso">Salvando resultado…</p>}
                {envio.tipo === "erro" && (
                  <p className="aviso aviso--erro">
                    O resultado ainda não foi salvo. {envio.mensagem}{" "}
                    <button className="botao botao--pequeno" type="button" onClick={() => void enviar()}>
                      Tentar de novo
                    </button>
                  </p>
                )}
              </div>
            </ResultadoMusica>
          ) : (
            <>
              {ingles && musica.modos.length > 0 && (
                <fieldset className="mu-modos">
                  <legend className="sr-only">Modo de prática</legend>
                  {musica.modos.map((x) => (
                    <label key={x}>
                      <input type="radio" name="modo" checked={modo === x} onChange={() => trocarModo(x)} />
                      {MODOS[x]}
                    </label>
                  ))}
                </fieldset>
              )}

              <section className="grade-estatisticas mu-metricas" aria-label="Métricas em tempo real" style={{ marginBottom: 0 }}>
                <Metrica rotulo="Velocidade" valor={`${Math.round(m.ppm)} PPM`} />
                <Metrica rotulo={ingles ? "Precisão no inglês" : "Precisão"} valor={`${Math.round(m.precisao)}%`} />
                {m.precisaoTraducao !== null && <Metrica rotulo="Precisão na tradução" valor={`${Math.round(m.precisaoTraducao)}%`} />}
                <Metrica rotulo="Tempo" valor={formatarDuracao(m.duracaoMs)} />
              </section>

              <section className="cartao area-texto" style={{ position: "relative" }} aria-label="Letra da música">
                <div className="area-texto__progresso">
                  <span>
                    Linha {linha + 1} de {total}
                  </span>
                  <span>{Math.round((linha / total) * 100)}%</span>
                </div>
                <div className="barra" role="progressbar" aria-valuenow={linha} aria-valuemin={0} aria-valuemax={total} aria-label="Linhas concluídas">
                  <div className="barra__preenchimento" style={{ width: `${(linha / total) * 100}%` }} />
                </div>
                <p className="sr-only" role="status">
                  Linha {linha + 1} de {total}. {etapa?.tipo === "traducao" ? "Digite a tradução" : ingles ? "Digite em inglês" : "Digite a linha"}
                </p>

                <ol className="mu-letra" ref={letraRef}>
                  {musica.linhas.map((l, i) => {
                    if (i !== linha) {
                      const feita = i < linha;
                      return (
                        <li key={i} className="mu-linha" data-feita={feita || undefined}>
                          {feita && (
                            <span className="mu-linha__marca">
                              <Icone nome="check" tamanho={18} />
                              <span className="sr-only">Concluída</span>
                            </span>
                          )}
                          <span lang={lang}>{l.texto}</span>
                          {l.traducao && (modo === "VER" || (feita && modo === "DIGITAR")) && <span className="mu-linha__trad">{l.traducao}</span>}
                        </li>
                      );
                    }
                    const naTraducao = etapa?.tipo === "traducao";
                    return (
                      <li key={i} className="mu-linha" data-atual>
                        {naTraducao && (
                          <span lang={lang} style={{ color: "var(--texto)" }}>
                            {l.texto}
                          </span>
                        )}
                        {instrucao && <p className="mu-etapa">{instrucao}</p>}
                        {digitacao}
                        {l.traducao && (modo === "VER" || (modo === "INGLES" && traducaoAberta === i)) && <span className="mu-linha__trad">{l.traducao}</span>}
                        {l.traducao && !comTraducao && ingles && traducaoAberta !== i && (
                          <button
                            className="botao botao--pequeno"
                            type="button"
                            onClick={() => {
                              setTraducaoAberta(i);
                              areaRef.current?.focus();
                            }}
                          >
                            Mostrar tradução desta linha
                          </button>
                        )}
                        {l.vocabulario.length > 0 && (
                          <div className="mu-palavras">
                            <strong>Palavras desta linha</strong>
                            <ul>
                              {l.vocabulario.map((v) => (
                                <li key={v.termo}>
                                  <span lang="en">{v.termo}</span> = {v.significado}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>

                <div className="area-texto__rodape">
                  <span>
                    Próxima tecla: <strong style={{ fontFamily: "var(--fonte-mono)" }}>{dicaProximaTecla(proximo)}</strong>
                  </span>
                  {musica.semAcento && <span className="legenda">Acentos são opcionais</span>}
                </div>

                {pausado && (
                  <div className="sobreposicao">
                    <div className="sobreposicao__caixa">
                      <h2>Música pausada</h2>
                      <p>O cronômetro está parado.</p>
                      <button className="botao botao--primario" type="button" onClick={retomar}>
                        Continuar
                      </button>
                    </div>
                  </div>
                )}
              </section>

              <section className="cartao teclado" aria-label="Teclado virtual" style={{ marginTop: 20 }}>
                <TecladoVirtual teclasFoco={[]} proximo={proximo} />
                <LegendaDedos />
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

function Metrica({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="cartao cartao--compacto">
      <div className="estatistica__rotulo">{rotulo}</div>
      <div className="estatistica__valor">{valor}</div>
    </div>
  );
}
