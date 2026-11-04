"use client";

/**
 * Tela de prática (RF-010, RF-011, T033). Todo o processamento do toque é local
 * (RNF-04); a rede só é usada ao final, pela fila de envio (RF-012).
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { NOME_DEDO, passosPara } from "@/keyboard/abnt2";
import { formatarDuracao } from "@/lib/datas";
import { enfileirar, enviarComReenvio, type ItemFila } from "@/lib/filaTentativas";
import {
  aplicar,
  aprovou,
  criar,
  ehAtalho,
  encerrarPorTempo,
  estrelas,
  metricas,
  normalizarTecla,
  type Config,
  type Estado,
  type Marca,
  type ToqueCompacto,
} from "@/typing-engine";
import { Icone } from "./Icone";
import { TecladoVirtual } from "./TecladoVirtual";

export type DadosPratica = {
  licao: {
    id: string;
    titulo: string;
    tipo: string;
    versao: number;
    metaPpm: number;
    metaPrecisao: number;
    tempoLimiteS: number | null;
    mostraTeclado: boolean;
    permiteBackspace: boolean;
    teclasFoco: string[];
    numero: number | null;
    nivel: { nome: string; numero: number | null };
  };
  rotuloTipo: string;
  variacao: number;
  texto: string;
  previa: boolean;
  voltarPara: string;
};

type Fase =
  | { tipo: "praticando" }
  | { tipo: "enviando"; offline: boolean }
  | { tipo: "erro"; mensagem: string }
  | { tipo: "previa-fim" };

/** Relógio de tempo ativo: desconta pausas. Tudo em ms de performance.now(). */
type Relogio = { inicio: number | null; pausadoAcumulado: number; pausadoDesde: number | null };

function ativoAgora(r: Relogio, agora = performance.now()): number {
  if (r.inicio === null) return 0;
  const pausaAtual = r.pausadoDesde === null ? 0 : agora - r.pausadoDesde;
  return Math.max(0, agora - r.inicio - r.pausadoAcumulado - pausaAtual);
}

const Caractere = memo(function Caractere({ c, marca, cursor }: { c: string; marca: Marca; cursor: boolean }) {
  const classe = cursor
    ? "texto-licao__c texto-licao__c--cursor"
    : marca === "ok"
      ? "texto-licao__c texto-licao__c--ok"
      : marca === "erro"
        ? "texto-licao__c texto-licao__c--erro"
        : "texto-licao__c";
  return <span className={classe}>{c}</span>;
});

/** AC-031: dispositivo só de toque (sem teclado físico). Lido como "store" externo do navegador. */
const CONSULTA_TOQUE = "(pointer: coarse)";
const CONSULTA_PONTEIRO_FINO = "(any-pointer: fine)";
function assinarPonteiro(aviso: () => void) {
  const consultas = [CONSULTA_TOQUE, CONSULTA_PONTEIRO_FINO].map((q) => window.matchMedia(q));
  consultas.forEach((c) => c.addEventListener("change", aviso));
  return () => consultas.forEach((c) => c.removeEventListener("change", aviso));
}
const ehSoToque = () => window.matchMedia(CONSULTA_TOQUE).matches && !window.matchMedia(CONSULTA_PONTEIRO_FINO).matches;

function nomeTecla(c: string): string {
  if (c === " ") return "Espaço";
  return c.toUpperCase() === c && c.toLowerCase() !== c ? `${c} (com Shift)` : c.toUpperCase();
}

function dicaProximaTecla(c: string | null): string {
  if (c === null) return "";
  const passos = passosPara(c);
  if (!passos) return nomeTecla(c);
  const ultimo = passos[passos.length - 1]!;
  const morta = passos.length > 1 ? passos[0]! : null;
  const acento = morta ? `acento ${morta.shift ? morta.tecla.shift : morta.tecla.normal} e depois ` : "";
  return `${acento}${nomeTecla(c)} — ${NOME_DEDO[ultimo.tecla.dedo]}`;
}

export function Pratica({ dados }: { dados: DadosPratica }) {
  const router = useRouter();
  const { licao } = dados;
  const config: Config = useMemo(
    () => ({
      texto: dados.texto,
      permiteBackspace: licao.permiteBackspace,
      tempoLimiteMs: licao.tempoLimiteS ? licao.tempoLimiteS * 1000 : null,
      ciclico: licao.tipo === "DESAFIO_TEMPO",
    }),
    [dados.texto, licao.permiteBackspace, licao.tempoLimiteS, licao.tipo],
  );

  const [estado, setEstado] = useState<Estado>(() => criar(config));
  const estadoRef = useRef(estado);
  const relogio = useRef<Relogio>({ inicio: null, pausadoAcumulado: 0, pausadoDesde: null });
  const registro = useRef<ToqueCompacto[]>([]);
  const [pausado, setPausado] = useState(false);
  const [agora, setAgora] = useState(0);
  const [fase, setFase] = useState<Fase>({ tipo: "praticando" });
  const semTeclado = useSyncExternalStore(assinarPonteiro, ehSoToque, () => false);
  const areaRef = useRef<HTMLDivElement>(null);
  const desmontado = useRef(false);
  const concluida = useRef(false);

  useEffect(() => {
    desmontado.current = false;
    return () => {
      desmontado.current = true;
    };
  }, []);

  // A área da lição recebe o foco ao abrir a tela (plan §10)
  useEffect(() => {
    areaRef.current?.focus();
  }, []);

  const atualizar = useCallback((novo: Estado) => {
    estadoRef.current = novo;
    setEstado(novo);
  }, []);

  const iniciou = estado.inicio !== null;
  const terminou = estado.fim !== null;

  const pausar = useCallback(() => {
    const r = relogio.current;
    if (r.inicio === null || r.pausadoDesde !== null || estadoRef.current.fim !== null) return;
    r.pausadoDesde = performance.now();
    setPausado(true);
  }, []);

  const retomar = useCallback(() => {
    const r = relogio.current;
    if (r.pausadoDesde !== null) {
      r.pausadoAcumulado += performance.now() - r.pausadoDesde;
      r.pausadoDesde = null;
    }
    setPausado(false);
    areaRef.current?.focus();
  }, []);

  const reiniciar = useCallback(() => {
    relogio.current = { inicio: null, pausadoAcumulado: 0, pausadoDesde: null };
    registro.current = [];
    concluida.current = false;
    atualizar(criar(config));
    setPausado(false);
    setAgora(0);
    setFase({ tipo: "praticando" });
    requestAnimationFrame(() => areaRef.current?.focus());
  }, [atualizar, config]);

  /** Fim da lição (texto completo ou tempo esgotado): grava localmente, envia e vai para o resultado. */
  const concluir = useCallback(() => {
    if (concluida.current) return;
    concluida.current = true;
    if (dados.previa) {
      setFase({ tipo: "previa-fim" }); // RF-007: nada é gravado
      return;
    }
    const item: ItemFila = {
      id: crypto.randomUUID(),
      licaoId: licao.id,
      variacao: dados.variacao,
      versao: licao.versao,
      registro: registro.current.slice(),
      criadoEm: Date.now(),
    };
    enfileirar(item);
    setFase({ tipo: "enviando", offline: false });
    void enviarComReenvio(item, {
      cancelado: () => desmontado.current,
      aoFalharTemporariamente: () => setFase({ tipo: "enviando", offline: true }),
    }).then((r) => {
      if (desmontado.current) return;
      if (r.ok) router.push(`/resultado/${item.id}`);
      else if (r.definitivo) setFase({ tipo: "erro", mensagem: r.mensagem });
    });
  }, [dados.previa, dados.variacao, licao.id, licao.versao, router]);

  // AC-016: perder o foco da janela pausa a lição
  useEffect(() => {
    const aoSair = () => pausar();
    const aoMudarVisibilidade = () => document.visibilityState === "hidden" && pausar();
    window.addEventListener("blur", aoSair);
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    return () => {
      window.removeEventListener("blur", aoSair);
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
    };
  }, [pausar]);

  // Cronômetro: atualiza a tela e encerra no tempo limite (RF-011: PPM ao menos 1x/s)
  useEffect(() => {
    if (!iniciou || terminou) return;
    const id = window.setInterval(() => {
      const t = ativoAgora(relogio.current);
      setAgora(t);
      if (config.tempoLimiteMs && t >= config.tempoLimiteMs) {
        atualizar(encerrarPorTempo(estadoRef.current, config));
        concluir();
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [iniciou, terminou, config, atualizar, concluir]);

  const aoTeclar = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (ehAtalho(e.nativeEvent)) return; // atalhos do navegador continuam funcionando
      const key = normalizarTecla(e.key);
      if (key === null) {
        if (e.key === "Dead") e.preventDefault();
        return;
      }
      e.preventDefault(); // evita rolar com espaço e a busca rápida do Firefox com ' e /
      const atual = estadoRef.current;
      if (atual.fim !== null || relogio.current.pausadoDesde !== null) return;

      if (relogio.current.inicio === null) relogio.current.inicio = performance.now(); // AC-013: começa no 1º toque
      const ultimo = registro.current[registro.current.length - 1]?.[0] ?? 0;
      const t = Math.max(ultimo, Math.round(ativoAgora(relogio.current)));

      const novo = aplicar(atual, { t, key }, config);
      if (novo === atual) return;
      if (!(novo.fim !== null && novo.encerradoPor === "tempo")) registro.current.push([t, key]);
      atualizar(novo);
      setAgora(t);
      if (novo.fim !== null) concluir();
    },
    [config, atualizar, concluir],
  );


  const m = metricas(estado, terminou ? undefined : agora);
  const restanteMs = config.tempoLimiteMs ? Math.max(0, config.tempoLimiteMs - m.duracaoMs) : null;
  const proximo = terminou ? null : (estado.caracteres[estado.pos] ?? null);
  const progresso = Math.round(m.progresso * 100);
  const contexto = [
    licao.nivel.numero !== null ? `Nível ${licao.nivel.numero}` : licao.nivel.nome,
    licao.numero !== null ? `Lição ${licao.numero}` : null,
    dados.rotuloTipo,
  ]
    .filter(Boolean)
    .join(" · ");

  if (semTeclado) {
    return (
      <main id="conteudo" className="auth">
        <div className="auth__caixa">
          <div className="cartao" role="alert">
            <h1>Use um teclado físico para praticar</h1>
            <p>A prática de digitação precisa de um teclado. Abra esta lição em um computador.</p>
            <Link className="botao" href={dados.voltarPara}>
              Voltar
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <>
      <header className="pratica-topo">
        <div className="conteiner pratica-topo__interno">
          <Link href={dados.voltarPara} className="pratica-topo__voltar">
            <Icone nome="voltar" />
            {dados.previa ? "Voltar à lição" : "Voltar ao painel"}
          </Link>
          <div className="pratica-topo__centro">
            <div className="pratica-topo__contexto">
              {dados.previa && <span className="etiqueta etiqueta--aviso" style={{ marginRight: 8 }}>Pré-visualização</span>}
              {contexto}
            </div>
            <h1 className="pratica-topo__titulo">{licao.titulo}</h1>
          </div>
          <div className="pratica-topo__acoes">
            <button className="botao" type="button" onClick={pausado ? retomar : pausar} disabled={!iniciou || terminou}>
              {pausado ? "Continuar" : "Pausar"}
            </button>
            <button className="botao" type="button" onClick={reiniciar} disabled={fase.tipo === "enviando"}>
              Reiniciar
            </button>
          </div>
        </div>
      </header>

      <main id="conteudo" className="principal" style={{ paddingTop: 32 }}>
        <div className="conteiner">
          <section className="grade-estatisticas" aria-label="Métricas em tempo real" style={{ marginBottom: 0 }}>
            <div className="cartao cartao--compacto">
              <div className="estatistica__rotulo">Velocidade</div>
              <div className="estatistica__valor">
                {Math.round(m.ppm)}
                <span className="estatistica__unidade">PPM</span>
              </div>
            </div>
            <div className="cartao cartao--compacto">
              <div className="estatistica__rotulo">Precisão</div>
              <div className="estatistica__valor">
                {Math.round(m.precisao)}
                <span className="estatistica__unidade">%</span>
              </div>
            </div>
            <div className="cartao cartao--compacto">
              <div className="estatistica__rotulo">{restanteMs !== null ? "Tempo restante" : "Tempo"}</div>
              <div className="estatistica__valor" role="timer" aria-live="off">
                {formatarDuracao(restanteMs ?? m.duracaoMs)}
              </div>
            </div>
            <div className="cartao cartao--compacto">
              <div className="estatistica__rotulo">Erros</div>
              <div className={`estatistica__valor ${m.erros > 0 ? "estatistica__valor--erro" : ""}`}>{m.erros}</div>
            </div>
          </section>

          <section className="cartao area-texto" style={{ position: "relative" }} aria-label="Texto da lição">
            <div className="area-texto__progresso">
              <span>{config.ciclico ? `Progresso do ciclo ${estado.ciclo + 1}` : "Progresso da lição"}</span>
              <span>{progresso}%</span>
            </div>
            <div className="barra" role="progressbar" aria-valuenow={progresso} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso">
              <div className="barra__preenchimento" style={{ width: `${progresso}%` }} />
            </div>

            <div
              ref={areaRef}
              className={`texto-licao ${pausado ? "texto-licao--oculto" : ""}`}
              tabIndex={0}
              role="textbox"
              aria-readonly="true"
              aria-label={`Área de digitação. ${iniciou ? "" : "Comece a digitar para iniciar o cronômetro."}`}
              onKeyDown={aoTeclar}
              onClick={() => areaRef.current?.focus()}
            >
              {estado.caracteres.map((c, i) => (
                <Caractere key={i} c={c} marca={estado.marcas[i] ?? null} cursor={i === estado.pos && !terminou} />
              ))}
            </div>

            <div className="area-texto__rodape">
              <span>
                {proximo !== null ? (
                  <>
                    Próxima tecla: <strong style={{ fontFamily: "var(--fonte-mono)" }}>{dicaProximaTecla(proximo)}</strong>
                  </>
                ) : (
                  "Lição concluída"
                )}
              </span>
              <span className="legenda">
                <span className="legenda__amostra" style={{ background: "var(--erro-suave)", borderColor: "#f3b597" }} />
                Erro
              </span>
              <span className="legenda">
                <span className="legenda__amostra" style={{ background: "var(--primaria-suave)", borderColor: "var(--primaria)" }} />
                Posição atual
              </span>
              {!licao.permiteBackspace && <span className="legenda">Backspace desativado nesta lição</span>}
            </div>

            {pausado && (
              <div className="sobreposicao">
                <div className="sobreposicao__caixa">
                  <h2>Lição pausada</h2>
                  <p>O cronômetro está parado.</p>
                  <button className="botao botao--primario" type="button" onClick={retomar}>
                    Continuar
                  </button>
                </div>
              </div>
            )}
            {!iniciou && !pausado && (
              <p className="sr-only" aria-live="polite">
                Comece a digitar quando estiver pronto. O cronômetro começa no primeiro toque.
              </p>
            )}
          </section>

          <div aria-live="polite" role="status" style={{ marginTop: 20 }}>
            {fase.tipo === "enviando" && (
              <div className={`aviso ${fase.offline ? "aviso--aviso" : ""}`}>
                {fase.offline ? "Resultado salvo localmente, sincronizando…" : "Salvando resultado…"}
              </div>
            )}
            {fase.tipo === "erro" && (
              <div className="aviso aviso--erro">
                {fase.mensagem}{" "}
                <button className="botao botao--pequeno" type="button" onClick={reiniciar}>
                  Tentar de novo
                </button>
              </div>
            )}
            {fase.tipo === "previa-fim" && (
              <div className="aviso aviso--sucesso">
                Pré-visualização concluída: {Math.round(m.ppm)} PPM, {Math.round(m.precisao)}% de precisão, {m.erros} erro(s).{" "}
                {aprovou(m.ppm, m.precisao, licao.metaPpm, licao.metaPrecisao)
                  ? `Meta atingida (${estrelas(m.ppm, m.precisao, licao.metaPpm, licao.metaPrecisao)} estrela(s)).`
                  : "Meta não atingida."}{" "}
                Nenhuma tentativa foi gravada.{" "}
                <button className="botao botao--pequeno" type="button" onClick={reiniciar}>
                  Repetir
                </button>
              </div>
            )}
          </div>

          {licao.mostraTeclado && (
            <section className="cartao teclado" aria-label="Teclado virtual">
              <div className="teclado__cabecalho">
                <h2 style={{ fontSize: "1.2rem" }}>Teclado (ABNT2)</h2>
                <div className="teclado__legendas" aria-hidden="true">
                  <span className="legenda">
                    <span className="legenda__amostra" style={{ background: "var(--foco-licao)", borderColor: "#c8bbf5" }} />
                    Teclas desta lição
                  </span>
                  <span className="legenda">
                    <span className="legenda__amostra" style={{ background: "var(--primaria)", borderColor: "var(--primaria)" }} />
                    Próxima tecla
                  </span>
                </div>
              </div>
              <TecladoVirtual teclasFoco={licao.teclasFoco} proximo={proximo} />
            </section>
          )}
        </div>
      </main>
    </>
  );
}
