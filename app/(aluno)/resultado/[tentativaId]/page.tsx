import Link from "next/link";
import { notFound } from "next/navigation";
import { Icone } from "@/components/Icone";
import { formatarDuracao } from "@/lib/datas";
import { exigirPagina } from "@/server/auth/pagina";
import { ErroDominio } from "@/server/http/erros";
import { detalheResultado, type DetalheResultado } from "@/server/services/aluno";

export const metadata = { title: "Resultado" };

const fmt = (n: number, casas = 0) => n.toLocaleString("pt-BR", { maximumFractionDigits: casas });

/** Precisão: arredonda na tela, mas mostra uma casa se o arredondamento esconderia que a meta não foi batida. */
function fmtPrecisao(p: number, meta: number) {
  return Math.round(p) >= meta && p < meta ? fmt(p, 1) : fmt(Math.round(p));
}

function Estrelas({ n }: { n: number }) {
  return (
    <div className="estrelas" role="img" aria-label={`${n} de 3 estrelas`}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={`estrela ${i <= n ? "estrela--cheia" : ""}`}>
          <Icone nome="estrela" tamanho={44} />
        </span>
      ))}
    </div>
  );
}

function Grafico({ historico, atualId }: { historico: DetalheResultado["historico"]; atualId: string }) {
  const max = Math.max(...historico.map((t) => t.ppm), 1);
  return (
    <figure style={{ margin: 0 }}>
      <div className="grafico">
        {historico.map((t) => (
          <div key={t.id} className="grafico__coluna">
            <span className="grafico__valor">{fmt(t.ppm)} PPM</span>
            <div
              className={`grafico__barra ${t.id === atualId ? "grafico__barra--atual" : ""}`}
              style={{ height: `${Math.max(4, (t.ppm / max) * 78)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="grafico__rotulos" aria-hidden="true">
        {historico.map((t, i) => (
          <span key={t.id}>{t.id === atualId ? "Agora" : `${i + 1}ª tentativa`}</span>
        ))}
      </div>
      <figcaption className="sr-only">
        Velocidade nas últimas tentativas: {historico.map((t) => `${fmt(t.ppm)} PPM`).join(", ")}.
      </figcaption>
    </figure>
  );
}

export default async function Resultado({ params }: { params: Promise<{ tentativaId: string }> }) {
  const usuario = await exigirPagina("ALUNO");
  const { tentativaId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(tentativaId)) notFound();

  let d: DetalheResultado;
  try {
    d = await detalheResultado(usuario.id, tentativaId);
  } catch (e) {
    if (e instanceof ErroDominio && e.codigo === "NAO_ENCONTRADO") notFound();
    throw e;
  }
  const t = d.tentativa;
  const ppmOk = t.ppm >= t.metaPpm;
  const precOk = t.precisao >= t.metaPrecisao;
  const contexto = [d.nivel.numero ? `Nível ${d.nivel.numero}` : d.nivel.nome, d.licao.numero ? `Lição ${d.licao.numero}` : null]
    .filter(Boolean)
    .join(" · ");

  const resumoFala = `${t.aprovada ? "Lição concluída, meta atingida." : "Meta ainda não atingida."} ${fmt(t.ppm)} palavras por minuto, ${fmtPrecisao(t.precisao, t.metaPrecisao)}% de precisão, ${t.erros} erros.`;

  return (
    <div className="resultado">
      <section className="cartao resultado__topo">
        <div className={`resultado__icone ${t.aprovada ? "" : "resultado__icone--falhou"}`}>
          <Icone nome={t.aprovada ? "check" : "alerta"} tamanho={44} />
        </div>
        <span className="resultado__contexto">{contexto}</span>
        <h1>{t.aprovada ? "Lição concluída!" : "Quase lá!"}</h1>
        <p className="resultado__texto">
          {t.aprovada
            ? `Você bateu a meta de ${t.metaPpm} PPM com ${t.metaPrecisao}% de precisão.${d.proxima ? ` A lição ${d.proxima.numero} · ${d.proxima.titulo} está liberada.` : ""}`
            : `A meta é ${t.metaPpm} PPM com ${t.metaPrecisao}% de precisão. ${!precOk ? "Vá com calma: precisão primeiro, a velocidade vem com o treino." : "Mais um pouco de ritmo e você chega lá."}`}
        </p>
        <Estrelas n={t.estrelas} />
        <p className="sr-only" aria-live="polite">
          {resumoFala}
        </p>
      </section>

      <section className="grade-estatisticas" aria-label="Métricas da tentativa" style={{ marginBottom: 0 }}>
        <div className="cartao cartao--compacto">
          <div className="estatistica__rotulo">Velocidade</div>
          <div className="estatistica__valor">
            {fmt(t.ppm)}
            <span className="estatistica__unidade">PPM</span>
          </div>
          <div className={`estatistica__nota ${ppmOk ? "estatistica__nota--sucesso" : ""}`}>
            Meta {t.metaPpm} · {ppmOk ? "atingida" : "não atingida"}
          </div>
        </div>
        <div className="cartao cartao--compacto">
          <div className="estatistica__rotulo">Precisão</div>
          <div className="estatistica__valor">
            {fmtPrecisao(t.precisao, t.metaPrecisao)}
            <span className="estatistica__unidade">%</span>
          </div>
          <div className={`estatistica__nota ${precOk ? "estatistica__nota--sucesso" : ""}`}>
            Meta {t.metaPrecisao}% · {precOk ? "atingida" : "não atingida"}
          </div>
        </div>
        <div className="cartao cartao--compacto">
          <div className="estatistica__rotulo">Tempo</div>
          <div className="estatistica__valor">{formatarDuracao(t.duracaoMs)}</div>
          <div className="estatistica__nota">{d.licao.tempoLimiteS ? `Limite de ${formatarDuracao(d.licao.tempoLimiteS * 1000)}` : "Sem limite"}</div>
        </div>
        <div className="cartao cartao--compacto">
          <div className="estatistica__rotulo">Erros</div>
          <div className="estatistica__valor">{t.erros}</div>
          <div className="estatistica__nota">em {t.toquesTotal} toques</div>
        </div>
      </section>

      <div className="resultado__inferior">
        <section className="cartao" aria-labelledby="titulo-historico">
          <h2 id="titulo-historico">Suas tentativas nesta lição</h2>
          <Grafico historico={d.historico} atualId={t.id} />
        </section>
        <section className="cartao" aria-labelledby="titulo-reforco">
          <h2 id="titulo-reforco">Teclas para reforçar</h2>
          {d.teclasReforco.length === 0 ? (
            <p style={{ marginTop: 14, color: "var(--texto-2)" }}>Nenhum erro nesta tentativa. Excelente!</p>
          ) : (
            <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {d.teclasReforco.map((r) => (
                <li key={r.tecla} className="reforco">
                  <span className="reforco__tecla">{r.tecla === " " ? "␣" : r.tecla.toUpperCase()}</span>
                  <span>
                    {r.erros} {r.erros === 1 ? "erro" : "erros"} · trocou por {r.trocouPor === " " ? "espaço" : r.trocouPor.toUpperCase()}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {d.sugestao && (
            <p style={{ marginTop: 18, color: "var(--texto-2)" }}>
              Sugestão: refaça a{" "}
              <Link href={`/licao/${d.sugestao.licaoId}`}>
                lição {d.sugestao.numero} · {d.sugestao.titulo}
              </Link>{" "}
              para fixar a tecla {d.sugestao.tecla.toUpperCase()}.
            </p>
          )}
        </section>
      </div>

      <div className="acoes-centrais">
        <Link className="botao" href={`/licao/${d.licao.id}`} style={{ minHeight: 56, padding: "0 28px" }}>
          Repetir lição
        </Link>
        {d.proxima ? (
          <Link className="botao botao--primario" href={`/licao/${d.proxima.id}`} style={{ minHeight: 56, padding: "0 28px" }}>
            Próxima lição <Icone nome="seta" />
          </Link>
        ) : (
          <Link className="botao botao--primario" href="/painel" style={{ minHeight: 56, padding: "0 28px" }}>
            Voltar ao painel
          </Link>
        )}
      </div>
    </div>
  );
}
