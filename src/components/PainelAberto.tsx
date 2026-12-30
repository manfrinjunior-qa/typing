"use client";

/**
 * Página inicial do aluno. A ideia central é o teclado que se acende: cada lição
 * vencida acende as teclas dela, na cor do dedo que deve tocá-las.
 */
import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import { teclaDoCaractere } from "@/keyboard/abnt2";
import { diaSP, formatarDuracao } from "@/lib/datas";
import { apagarProgresso, assinarProgresso, lerProgresso, medias, META_DIARIA_MS, VAZIO } from "@/lib/progressoLocal";
import { Icone, Marca } from "./Icone";
import { LegendaDedos, TeclaCor } from "./TeclaCor";
import { TecladoVirtual } from "./TecladoVirtual";

type LicaoAberta = {
  /** Chave do progresso local */
  id: string;
  href: string;
  titulo: string;
  tipo: string;
  rotuloTipo: string;
  metaPpm: number;
  metaPrecisao: number;
  tempoLimiteS: number | null;
  teclasFoco: string[];
};
export type NivelAberto = { id: string; nome: string; descricao: string | null; licoes: LicaoAberta[] };

const MINUTOS_META = META_DIARIA_MS / 60_000;
const SIMBOLO: Record<string, string> = { PALAVRAS: "abc", FRASES: "Aa.", TEXTO_LIVRE: "¶", MUSICA: "♪" };

const idsDasTeclas = (licoes: LicaoAberta[]) =>
  new Set(licoes.flatMap((l) => l.teclasFoco.map((c) => teclaDoCaractere(c)?.id).filter((x): x is string => !!x)));

/** O que a lição treina: as próprias teclas, ou um símbolo do tipo de texto. */
function Rosto({ licao, acesa }: { licao: LicaoAberta; acesa: boolean }) {
  if (licao.tipo === "TECLAS" && licao.teclasFoco.length > 0) {
    const visiveis = licao.teclasFoco.length > 4 ? licao.teclasFoco.slice(0, 3) : licao.teclasFoco;
    return (
      <span className="al-rosto" aria-hidden="true">
        {visiveis.map((c) => (
          <TeclaCor key={c} c={c} acesa={acesa} />
        ))}
        {visiveis.length < licao.teclasFoco.length && <span className="al-rosto__mais">+{licao.teclasFoco.length - visiveis.length}</span>}
      </span>
    );
  }
  const simbolo = licao.tipo === "DESAFIO_TEMPO" && licao.tempoLimiteS ? `${licao.tempoLimiteS}s` : (SIMBOLO[licao.tipo] ?? "abc");
  return (
    <span className="al-rosto" aria-hidden="true">
      <span className="tecla-cor tecla-cor--larga" data-acesa={acesa || undefined}>
        {simbolo}
      </span>
    </span>
  );
}

export function PainelAberto({ niveis, dono }: { niveis: NivelAberto[]; dono: boolean }) {
  const p = useSyncExternalStore(assinarProgresso, lerProgresso, () => VAZIO);
  const licoes = useMemo(() => niveis.flatMap((n) => n.licoes), [niveis]);
  const total = useMemo(() => idsDasTeclas(licoes).size, [licoes]);
  const acesas = useMemo(() => idsDasTeclas(licoes.filter((l) => p.licoes[l.id]?.aprovada)), [licoes, p]);

  const comecou = p.ultimas.length > 0;
  const daVez = licoes.find((l) => !p.licoes[l.id]?.aprovada);
  const media = medias(p);
  const hojeMs = p.dia && p.dia === diaSP(new Date()) ? p.tempoDiaMs : 0;
  const minutosHoje = Math.min(MINUTOS_META, Math.floor(hojeMs / 60_000));

  const titulo =
    acesas.size === 0
      ? "Acenda seu teclado"
      : acesas.size === total
        ? "Seu teclado está todo aceso"
        : `${acesas.size} de ${total} teclas acesas`;

  return (
    <div className="aluno">
      <div className="al-noite">
        <header className="al-largura al-topo">
          <Link href="/" className="marca" aria-label="Teclar, início">
            <Marca />
          </Link>
          <nav className="al-nav" aria-label="Principal">
            <Link href="/musicas">Músicas</Link>
            <Link href={dono ? "/admin" : "/entrar"}>Área do dono</Link>
          </nav>
        </header>
        <section className="al-largura al-abertura" aria-labelledby="titulo-inicio">
          <div className="al-abertura__texto">
            <h1 id="titulo-inicio">{titulo}</h1>
            <p>Cada lição vencida acende as teclas dela, na cor do dedo certo para tocar cada uma.</p>
            {daVez && (
              <Link className="al-comecar" href={daVez.href}>
                <Icone nome="play" tamanho={18} />
                <span>
                  {comecou ? "Continuar" : "Começar"}: {daVez.titulo}
                </span>
              </Link>
            )}
          </div>
          <div className="al-abertura__teclado">
            <TecladoVirtual teclasFoco={[]} proximo={null} acesas={acesas} />
            <LegendaDedos />
          </div>
        </section>
      </div>

      <main id="conteudo" className="al-largura">
        <section className="al-hoje" aria-label="Seu progresso">
          <div className="al-hoje__meta">
            <div className="al-hoje__linha">
              <strong>Hoje</strong>
              <span>
                {formatarDuracao(hojeMs)} de {formatarDuracao(META_DIARIA_MS)}
              </span>
            </div>
            <div
              className="al-minutos"
              role="progressbar"
              aria-label="Meta de hoje, em minutos"
              aria-valuemin={0}
              aria-valuemax={MINUTOS_META}
              aria-valuenow={minutosHoje}
            >
              {Array.from({ length: MINUTOS_META }, (_, i) => (
                <span key={i} data-feito={i < minutosHoje || undefined} />
              ))}
            </div>
          </div>
          <dl>
            <div>
              <dt>Velocidade média</dt>
              <dd>{media ? `${media.ppm} PPM` : "–"}</dd>
            </div>
            <div>
              <dt>Precisão média</dt>
              <dd>{media ? `${media.precisao}%` : "–"}</dd>
            </div>
            <div>
              <dt>Tempo total</dt>
              <dd>{p.tempoTotalMs > 0 ? formatarDuracao(p.tempoTotalMs) : "–"}</dd>
            </div>
          </dl>
        </section>

        {niveis.length === 0 && (
          <div className="cartao estado-vazio">
            <h2>Ainda não há lições disponíveis</h2>
            <p>Quando novas lições forem publicadas, elas aparecerão aqui.</p>
          </div>
        )}

        {niveis.map((n, i) => {
          const feitas = n.licoes.filter((l) => p.licoes[l.id]?.aprovada).length;
          return (
            <section key={n.id} className="al-nivel" aria-labelledby={`nivel-${n.id}`}>
              <div className="al-nivel__titulo">
                <h2 id={`nivel-${n.id}`}>
                  {i + 1}. {n.nome}
                </h2>
                {n.descricao && <p>{n.descricao}</p>}
                <p className="al-nivel__conta" data-completo={feitas === n.licoes.length || undefined}>
                  {feitas === n.licoes.length ? "Nível completo" : `${feitas} de ${n.licoes.length} vencidas`}
                </p>
              </div>
              <ol>
                {n.licoes.map((l) => {
                  const r = p.licoes[l.id];
                  const atual = l.id === daVez?.id;
                  return (
                    <li key={l.id}>
                      <Link
                        className="al-licao"
                        href={l.href}
                        data-atual={atual || undefined}
                        aria-label={`${r ? "Repetir" : "Iniciar"} ${l.titulo}${r ? `, ${r.estrelas} de 3 estrelas` : ""}`}
                      >
                        <Rosto licao={l} acesa={r?.aprovada === true} />
                        <span className="al-licao__titulo">{l.titulo}</span>
                        <span className="al-licao__info">
                          {r ? `Melhor: ${Math.round(r.ppm)} PPM` : `Meta: ${l.metaPpm} PPM, ${l.metaPrecisao}%`}
                        </span>
                        <span className="al-licao__pe">
                          {r ? (
                            <span className="al-estrelas">
                              {[1, 2, 3].map((e) => (
                                <span key={e} data-cheia={r.estrelas >= e || undefined}>
                                  <Icone nome="estrela" tamanho={18} />
                                </span>
                              ))}
                            </span>
                          ) : (
                            <span>{atual ? "Sua próxima lição" : l.rotuloTipo}</span>
                          )}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}

        <footer className="al-rodape">
          Seu progresso fica salvo só neste navegador.
          {comecou && (
            <button type="button" onClick={() => window.confirm("Apagar todo o progresso salvo neste navegador?") && apagarProgresso()}>
              Apagar progresso
            </button>
          )}
        </footer>
      </main>
    </div>
  );
}
