"use client";

/**
 * Resultado do visitante e do teste do dono (RF-007, AC-012), calculado no
 * navegador: nenhuma tentativa é enviada ou gravada.
 */
import Link from "next/link";
import { useEffect, useRef } from "react";
import { formatarDuracao } from "@/lib/datas";
import { formatarNumero, formatarPrecisao } from "@/lib/formato";
import { aprovou, estrelas, teclasComMaisErros, type ErrosPorTecla, type Metricas } from "@/typing-engine";
import { Estrelas } from "./Estrelas";
import { Icone } from "./Icone";
import { TeclaCor } from "./TeclaCor";

type Props = {
  licao: { id: string; metaPpm: number; metaPrecisao: number; tempoLimiteS: number | null; teclasFoco: string[] };
  metricas: Metricas;
  errosPorTecla: ErrosPorTecla;
  visitante: boolean;
  proxima: { id: string; titulo: string } | null;
  aoRepetir: () => void;
};

const nomeDaTecla = (c: string) => (c === " " ? "espaço" : c.toUpperCase());

export function ResultadoLocal({ licao, metricas: m, errosPorTecla, visitante, proxima, aoRepetir }: Props) {
  const tituloRef = useRef<HTMLHeadingElement>(null);
  // Foco no título, não num botão: quem ainda está digitando não aciona nada sem querer.
  useEffect(() => {
    tituloRef.current?.focus();
  }, []);

  const ppmOk = m.ppm >= licao.metaPpm;
  const precOk = m.precisao >= licao.metaPrecisao;
  const aprovada = aprovou(m.ppm, m.precisao, licao.metaPpm, licao.metaPrecisao);
  const reforco = teclasComMaisErros(errosPorTecla);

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
          A meta é {licao.metaPpm} PPM com {licao.metaPrecisao}% de precisão.{" "}
          {aprovada ? "Muito bem!" : precOk ? "Mais um pouco de ritmo e você chega lá." : "Vá com calma: precisão primeiro, a velocidade vem com o treino."}
        </p>
        <Estrelas n={estrelas(m.ppm, m.precisao, licao.metaPpm, licao.metaPrecisao)} />
        {visitante && aprovada && licao.teclasFoco.length > 0 && (
          <div className="acendeu">
            <strong>{licao.teclasFoco.length === 1 ? "Tecla acesa" : "Teclas acesas"}</strong>
            <span>
              {licao.teclasFoco.map((c) => (
                <TeclaCor key={c} c={c} acesa />
              ))}
            </span>
          </div>
        )}
        {!visitante && <p className="aviso">Teste do dono: nenhuma tentativa foi gravada.</p>}
      </section>

      <section className="grade-estatisticas" aria-label="Métricas da lição" style={{ marginBottom: 0 }}>
        <div className="cartao cartao--compacto">
          <div className="estatistica__rotulo">Velocidade</div>
          <div className="estatistica__valor">
            {formatarNumero(m.ppm)}
            <span className="estatistica__unidade">PPM</span>
          </div>
          <div className={`estatistica__nota ${ppmOk ? "estatistica__nota--sucesso" : ""}`}>
            Meta {licao.metaPpm} · {ppmOk ? "atingida" : "não atingida"}
          </div>
        </div>
        <div className="cartao cartao--compacto">
          <div className="estatistica__rotulo">Precisão</div>
          <div className="estatistica__valor">
            {formatarPrecisao(m.precisao, licao.metaPrecisao)}
            <span className="estatistica__unidade">%</span>
          </div>
          <div className={`estatistica__nota ${precOk ? "estatistica__nota--sucesso" : ""}`}>
            Meta {licao.metaPrecisao}% · {precOk ? "atingida" : "não atingida"}
          </div>
        </div>
        <div className="cartao cartao--compacto">
          <div className="estatistica__rotulo">Tempo</div>
          <div className="estatistica__valor">{formatarDuracao(m.duracaoMs)}</div>
          <div className="estatistica__nota">
            {licao.tempoLimiteS ? `Limite de ${formatarDuracao(licao.tempoLimiteS * 1000)}` : "Sem limite"}
          </div>
        </div>
        <div className="cartao cartao--compacto">
          <div className="estatistica__rotulo">Erros</div>
          <div className="estatistica__valor">{m.erros}</div>
          <div className="estatistica__nota">em {m.toquesTotal} toques</div>
        </div>
      </section>

      {reforco.length > 0 && (
        <section className="cartao" aria-labelledby="titulo-reforco">
          <h2 id="titulo-reforco">Teclas com mais erros</h2>
          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {reforco.map((r) => (
              <li key={r.tecla} className="reforco">
                <span className="reforco__tecla">{r.tecla === " " ? "␣" : r.tecla.toUpperCase()}</span>
                <span>
                  {r.erros} {r.erros === 1 ? "erro" : "erros"} · trocou por {nomeDaTecla(r.trocouPor)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="acoes-centrais">
        <button className="botao" type="button" onClick={aoRepetir}>
          {visitante ? "Repetir lição" : "Repetir teste"}
        </button>
        {!visitante && (
          <Link className="botao" href={`/admin/licoes/${licao.id}`}>
            Editar lição
          </Link>
        )}
        {proxima ? (
          <Link className="botao botao--primario" href={`/licao/${proxima.id}${visitante ? "" : "?de=lista"}`} title={proxima.titulo}>
            {visitante ? "Próxima lição" : "Testar próxima lição"} <Icone nome="seta" />
          </Link>
        ) : (
          <Link className="botao botao--primario" href={visitante ? "/" : "/admin/licoes"}>
            {visitante ? "Ver todas as lições" : "Voltar às lições"}
          </Link>
        )}
      </div>
    </div>
  );
}
