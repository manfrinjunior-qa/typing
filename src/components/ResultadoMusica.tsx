"use client";

/** Resultado da música (spec-musicas RF-028): precisões separadas e vocabulário. */
import Link from "next/link";
import { useEffect, useRef } from "react";
import { formatarDuracao } from "@/lib/datas";
import { formatarNumero, formatarPrecisao } from "@/lib/formato";
import type { InicioMusica } from "@/server/services/praticaMusica";
import { avaliar, type MetricasMusica } from "@/typing-engine";
import { Estrelas } from "./Estrelas";
import { Icone } from "./Icone";

type Props = {
  musica: InicioMusica["musica"];
  metricas: MetricasMusica;
  dono: boolean;
  proxima: { id: string; titulo: string } | null;
  aoRepetir: () => void;
  children?: React.ReactNode;
};

export function ResultadoMusica({ musica, metricas: m, dono, proxima, aoRepetir, children }: Props) {
  const tituloRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    tituloRef.current?.focus();
  }, []);
  const { aprovada, estrelas } = avaliar(m, musica.metaPpm, musica.metaPrecisao);
  const vocabulario = [...new Map(musica.linhas.flatMap((l) => l.vocabulario).map((v) => [v.termo.toLowerCase(), v])).values()];

  const precisao = (rotulo: string, valor: number) => (
    <Cartao rotulo={rotulo} valor={formatarPrecisao(valor, musica.metaPrecisao)} unidade="%" meta={`${musica.metaPrecisao}%`} ok={valor >= musica.metaPrecisao} />
  );

  return (
    <div className="resultado">
      <section className="cartao resultado__topo">
        <div className={`resultado__icone ${aprovada ? "" : "resultado__icone--falhou"}`}>
          <Icone nome={aprovada ? "check" : "alerta"} tamanho={44} />
        </div>
        <h2 ref={tituloRef} tabIndex={-1} style={{ fontSize: "2.25rem", boxShadow: "none" }}>
          {aprovada ? "Meta atingida!" : "Meta não atingida"}
        </h2>
        <p className="resultado__texto">
          A meta é {musica.metaPpm} PPM com {musica.metaPrecisao}% de precisão{m.precisaoTraducao !== null && ", no inglês e na tradução"}.
        </p>
        <Estrelas n={estrelas} />
        {dono && <p className="aviso">Teste do dono: nenhuma tentativa foi gravada.</p>}
        {children}
      </section>

      <section className="grade-estatisticas mu-metricas" aria-label="Métricas da música" style={{ marginBottom: 0 }}>
        <Cartao rotulo="Velocidade" valor={formatarNumero(m.ppm)} unidade="PPM" meta={String(musica.metaPpm)} ok={m.ppm >= musica.metaPpm} />
        {precisao(musica.idioma === "EN" ? "Precisão no inglês" : "Precisão", m.precisao)}
        {m.precisaoTraducao !== null && precisao("Precisão na tradução", m.precisaoTraducao)}
        <Cartao rotulo="Tempo" valor={formatarDuracao(m.duracaoMs)} />
        <Cartao rotulo="Erros" valor={String(m.erros)} nota={`em ${m.toquesTotal} toques`} />
      </section>

      {vocabulario.length > 0 && (
        <section className="cartao" aria-labelledby="titulo-vocabulario">
          <h2 id="titulo-vocabulario">Palavras da música</h2>
          <ul className="mu-vocabulario">
            {vocabulario.map((v) => (
              <li key={v.termo}>
                <strong lang="en">{v.termo}</strong> = {v.significado}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="acoes-centrais">
        <button className="botao" type="button" onClick={aoRepetir}>
          {dono ? "Repetir teste" : "Repetir música"}
        </button>
        {dono && (
          <Link className="botao" href={`/admin/musicas/${musica.id}`}>
            Editar música
          </Link>
        )}
        <Link className={`botao ${proxima ? "" : "botao--primario"}`} href="/musicas">
          Ver músicas
        </Link>
        {proxima && (
          <Link className="botao botao--primario" href={`/licao/${proxima.id}`} title={proxima.titulo}>
            Próxima lição <Icone nome="seta" />
          </Link>
        )}
      </div>
    </div>
  );
}

function Cartao({ rotulo, valor, unidade, meta, ok, nota }: { rotulo: string; valor: string; unidade?: string; meta?: string; ok?: boolean; nota?: string }) {
  return (
    <div className="cartao cartao--compacto">
      <div className="estatistica__rotulo">{rotulo}</div>
      <div className="estatistica__valor">
        {valor}
        {unidade && <span className="estatistica__unidade">{unidade}</span>}
      </div>
      {(meta || nota) && (
        <div className={`estatistica__nota ${ok ? "estatistica__nota--sucesso" : ""}`}>{nota ?? `Meta ${meta} · ${ok ? "atingida" : "não atingida"}`}</div>
      )}
    </div>
  );
}
