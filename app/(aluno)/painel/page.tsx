import Link from "next/link";
import { Icone } from "@/components/Icone";
import { formatarHorasMinutos } from "@/lib/datas";
import { exigirPagina } from "@/server/auth/pagina";
import { resumoDoAluno } from "@/server/services/aluno";
import { carregarTrilha, type LicaoTrilha, type NivelTrilha } from "@/server/services/progresso";
import { ROTULO_TIPO } from "@/server/validation/conteudo";

export const metadata = { title: "Início" };

function CartaoNivel({ nivel, atual }: { nivel: NivelTrilha; atual: boolean }) {
  const classe = ["nivel", atual && "nivel--atual", nivel.estado === "bloqueado" && "nivel--bloqueado"].filter(Boolean).join(" ");
  const estadoTexto = nivel.estado === "concluido" ? "concluído" : nivel.estado === "bloqueado" ? "bloqueado" : "disponível";
  return (
    <li className={classe} aria-label={`Nível ${nivel.numero}: ${nivel.nome}, ${estadoTexto}`}>
      <div className="nivel__topo">
        <span className="nivel__rotulo">Nível {nivel.numero}</span>
        {nivel.estado === "concluido" && (
          <span className="selo-ok">
            <Icone nome="check" tamanho={18} />
          </span>
        )}
        {nivel.estado === "bloqueado" && <Icone nome="cadeado" />}
        {atual && <span className="etiqueta etiqueta--primaria">Você está aqui</span>}
      </div>
      <span className="nivel__nome">{nivel.nome}</span>
      {nivel.descricao && <span className="nivel__teclas">{nivel.descricao}</span>}
      {nivel.estado !== "bloqueado" && (
        <div className="nivel__rodape">
          <div
            className={`barra ${nivel.estado === "concluido" ? "barra--sucesso" : ""}`}
            role="progressbar"
            aria-valuenow={nivel.percentual}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Progresso do nível ${nivel.numero}`}
          >
            <div className="barra__preenchimento" style={{ width: `${nivel.percentual}%` }} />
          </div>
          {nivel.estado !== "concluido" && <span>{nivel.percentual}% concluído</span>}
        </div>
      )}
    </li>
  );
}

function EstadoLicao({ licao }: { licao: LicaoTrilha }) {
  if (licao.estado === "aprovada")
    return (
      <>
        <span className="item-licao__estado item-licao__estado--aprovada">Concluída</span>
        <Link className="botao botao--fantasma botao--pequeno" href={`/licao/${licao.id}`} aria-label={`Refazer: ${licao.titulo}`}>
          Refazer
        </Link>
      </>
    );
  if (licao.estado === "bloqueada") return <span className="item-licao__estado item-licao__estado--bloqueada">Bloqueada</span>;
  return (
    <Link className="botao botao--primario botao--pequeno" href={`/licao/${licao.id}`} aria-label={`Praticar: ${licao.titulo}`}>
      Praticar
    </Link>
  );
}

export default async function Painel() {
  const usuario = await exigirPagina("ALUNO");
  const [trilha, resumo] = await Promise.all([carregarTrilha(usuario.id), resumoDoAluno(usuario.id)]);
  const primeiroNome = usuario.nome.split(/\s+/)[0];

  // AC-027
  if (trilha.niveis.length === 0) {
    return (
      <>
        <div className="pagina-cabecalho">
          <h1>Olá, {primeiroNome}!</h1>
        </div>
        <div className="cartao estado-vazio">
          <h2>Ainda não há lições disponíveis</h2>
          <p>Quando novas lições forem publicadas, elas aparecerão aqui.</p>
        </div>
      </>
    );
  }

  const atual = trilha.nivelAtual;
  const faltam = atual ? atual.licoes.length - atual.aprovadas : 0;
  const proxima = trilha.proximaLicao;
  const tempo = formatarHorasMinutos(resumo.tempoTotalMs);
  const nivelExibido = atual ?? trilha.niveis[0]!;
  const ehUltimo = atual?.numero === trilha.niveis.length;

  return (
    <>
      <div className="pagina-cabecalho">
        <div>
          <h1>Olá, {primeiroNome}! Bora treinar?</h1>
          {atual && (
            <p>
              Você está no Nível {atual.numero} · {atual.nome}.{" "}
              {atual.estado === "concluido"
                ? "Você concluiu todos os níveis disponíveis!"
                : ehUltimo
                  ? `Faltam ${faltam} ${faltam === 1 ? "lição" : "lições"} para concluir a trilha.`
                  : `Faltam ${faltam} ${faltam === 1 ? "lição" : "lições"} para liberar o próximo nível.`}
            </p>
          )}
        </div>
        {proxima && (
          <Link className="botao botao--primario" href={`/licao/${proxima.id}`} style={{ minHeight: 60, fontSize: "1.1rem", padding: "0 28px" }}>
            <Icone nome="play" />
            Continuar lição
          </Link>
        )}
      </div>

      <section aria-label="Suas estatísticas" className="grade-estatisticas">
        <div className="cartao">
          <div className="estatistica__rotulo">Velocidade média</div>
          <div className="estatistica__valor">
            {resumo.ppmMedio ?? "–"}
            <span className="estatistica__unidade">PPM</span>
          </div>
          <div className="estatistica__nota">Últimas 20 tentativas</div>
        </div>
        <div className="cartao">
          <div className="estatistica__rotulo">Precisão</div>
          <div className="estatistica__valor">
            {resumo.precisaoMedia ?? "–"}
            <span className="estatistica__unidade">%</span>
          </div>
          <div className="estatistica__nota">Últimas 20 tentativas</div>
        </div>
        <div className="cartao">
          <div className="estatistica__rotulo">Tempo praticado</div>
          <div className="estatistica__valor">
            {tempo.horas > 0 && (
              <>
                {tempo.horas}h{" "}
              </>
            )}
            {tempo.minutos}
            <span className="estatistica__unidade">min</span>
          </div>
          <div className="estatistica__nota">{resumo.sequenciaDias > 0 ? `${resumo.sequenciaDias} dia(s) seguido(s)` : "Pratique hoje para começar uma sequência"}</div>
        </div>
        <div className="cartao">
          <div className="estatistica__rotulo">Lições concluídas</div>
          <div className="estatistica__valor">
            {resumo.licoesAprovadas}
            <span className="estatistica__unidade">de {resumo.licoesTotal}</span>
          </div>
          <div className="estatistica__nota">
            Nível {nivelExibido.numero} de {trilha.niveis.length}
          </div>
        </div>
      </section>

      <section aria-labelledby="titulo-trilha">
        <div className="secao-titulo">
          <h2 id="titulo-trilha">Sua trilha de níveis</h2>
          <p>Cada nível libera o seguinte quando você atinge a meta.</p>
        </div>
        <ol className="trilha">
          {trilha.niveis.map((n) => (
            <CartaoNivel key={n.id} nivel={n} atual={n.id === atual?.id && n.estado !== "concluido"} />
          ))}
        </ol>
      </section>

      <div className="painel-inferior">
        {proxima ? (
          <section className="proxima" aria-labelledby="titulo-proxima">
            <span className="proxima__rotulo">Próxima lição</span>
            <h2 id="titulo-proxima">{proxima.titulo}</h2>
            <p>
              Nível {proxima.nivel.numero} · {proxima.nivel.nome} · {ROTULO_TIPO[proxima.tipo]}
            </p>
            <div className="proxima__metas">
              <span>Meta: {proxima.metaPpm} PPM</span>
              <span>Precisão {proxima.metaPrecisao}%</span>
              {proxima.tempoLimiteS && <span>{Math.round(proxima.tempoLimiteS / 60) || 1} min</span>}
            </div>
            <div className="proxima__previa">
              {proxima.previa}
            </div>
            <div>
              <Link className="botao botao--claro" href={`/licao/${proxima.id}`}>
                Começar agora
              </Link>
            </div>
          </section>
        ) : (
          <section className="proxima">
            <span className="proxima__rotulo">Parabéns</span>
            <h2>Você concluiu tudo o que está publicado</h2>
            <p>Repita lições para melhorar suas marcas enquanto novas lições não chegam.</p>
          </section>
        )}

        <section className="cartao lista-licoes" aria-labelledby="titulo-licoes">
          <div className="lista-licoes__cabecalho">
            <h2 id="titulo-licoes">Lições do Nível {nivelExibido.numero}</h2>
            <span>
              {nivelExibido.aprovadas} de {nivelExibido.licoes.length} concluídas
            </span>
          </div>
          <ol>
            {nivelExibido.licoes.map((l) => (
              <li key={l.id} className="item-licao">
                <span className="item-licao__numero" aria-hidden="true">
                  {l.numero}
                </span>
                <div className="item-licao__texto">
                  <div className="item-licao__titulo">{l.titulo}</div>
                  <div className="item-licao__sub">
                    {l.melhor
                      ? `Melhor: ${Math.round(l.melhor.ppm)} PPM · ${Math.round(l.melhor.precisao)}%`
                      : `Meta: ${l.metaPpm} PPM · ${l.metaPrecisao}%`}
                  </div>
                </div>
                <span className="etiqueta">{ROTULO_TIPO[l.tipo]}</span>
                <EstadoLicao licao={l} />
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
