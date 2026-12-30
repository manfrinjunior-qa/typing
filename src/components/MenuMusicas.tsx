"use client";

/** Menu Músicas do aluno (spec-musicas RF-020). */
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { DIFICULDADES, GENEROS, IDIOMAS } from "@/lib/musica";
import { lerMusicas, SEM_MUSICAS } from "@/lib/musicaLocal";
import { assinarProgresso, lerProgresso, VAZIO } from "@/lib/progressoLocal";
import type { CartaoMusica } from "@/server/services/praticaMusica";
import { Icone, Marca } from "./Icone";

type Props = { musicas: CartaoMusica[]; inicio: string; dono: boolean };

const semAcentos = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function MenuMusicas({ musicas, inicio, dono }: Props) {
  const progresso = useSyncExternalStore(assinarProgresso, lerProgresso, () => VAZIO);
  const local = useSyncExternalStore(assinarProgresso, lerMusicas, () => SEM_MUSICAS);
  const [busca, setBusca] = useState("");
  const [genero, setGenero] = useState("");
  const [dificuldade, setDificuldade] = useState("");
  const [idioma, setIdioma] = useState("");

  const cartoes = musicas.map((m) => {
    if (m.conta) return { ...m, ...m.conta };
    const a = local.andamento[m.id];
    const valido = a?.versao === m.versao ? a : undefined;
    return {
      ...m,
      // o dono testa qualquer música; para o visitante vale o progresso deste navegador
      bloqueada: !dono && !!m.libera?.licoes.some((id) => !progresso.licoes[id]?.aprovada),
      melhorPpm: progresso.licoes[m.id]?.ppm ?? null,
      linhaAtual: valido?.linhaAtual ?? null,
      atualizadoEm: valido?.em ?? 0,
    };
  });
  const parada = cartoes.filter((m) => m.linhaAtual !== null && !m.bloqueada).sort((a, b) => b.atualizadoEm - a.atualizadoEm)[0];
  const termo = semAcentos(busca.trim());
  const visiveis = cartoes.filter(
    (m) =>
      (!termo || semAcentos(`${m.titulo} ${m.artista}`).includes(termo)) &&
      (!genero || m.genero === genero) &&
      (!dificuldade || m.dificuldade === dificuldade) &&
      (!idioma || m.idioma === idioma),
  );

  return (
    <div className="aluno">
      <div className="al-noite mu-topo">
        <header className="al-largura al-topo">
          <Link href={inicio} className="marca" aria-label="Teclar, início">
            <Marca />
          </Link>
          <nav className="al-nav" aria-label="Principal">
            <Link href={inicio}>Lições</Link>
            <Link href="/musicas" aria-current="page">
              Músicas
            </Link>
          </nav>
        </header>
        <div className="al-largura">
          <h1>Músicas</h1>
          {parada && (
            <section className="mu-continuar" aria-labelledby="titulo-continuar">
              <div>
                <h2 id="titulo-continuar">Continue de onde parou</h2>
                <p>
                  {parada.titulo}, {parada.artista}. Linha {parada.linhaAtual} de {parada.linhas}
                </p>
              </div>
              <Link className="al-comecar" href={`/musicas/${parada.id}`}>
                <Icone nome="play" tamanho={18} /> Continuar
              </Link>
            </section>
          )}
        </div>
      </div>

      <main id="conteudo" className="al-largura" style={{ paddingBottom: 56 }}>
        {musicas.length === 0 ? (
          <div className="cartao estado-vazio" style={{ marginTop: 32 }}>
            <h2>Ainda não há músicas</h2>
            <p>Quando novas músicas forem publicadas, elas aparecerão aqui.</p>
          </div>
        ) : (
          <>
            <div className="mu-filtros" role="search" aria-label="Filtrar músicas">
              <label className="campo">
                <span className="campo__rotulo">Título ou artista</span>
                <input className="entrada" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} />
              </label>
              <Filtro rotulo="Gênero" valor={genero} mudar={setGenero} opcoes={GENEROS.map((g) => [g, g])} />
              <Filtro rotulo="Dificuldade" valor={dificuldade} mudar={setDificuldade} opcoes={Object.entries(DIFICULDADES)} />
              <Filtro rotulo="Idioma" valor={idioma} mudar={setIdioma} opcoes={Object.entries(IDIOMAS)} />
            </div>
            <p className="sr-only" role="status">
              {visiveis.length} {visiveis.length === 1 ? "música encontrada" : "músicas encontradas"}
            </p>
            {visiveis.length === 0 && (
              <div className="cartao estado-vazio" style={{ marginTop: 26 }}>
                <h2>Nenhuma música encontrada</h2>
                <p>Tente outra busca ou outros filtros.</p>
              </div>
            )}
            <ul className="mu-grade" aria-label="Lista de músicas">
              {visiveis.map((m) => {
                const estado = m.bloqueada
                  ? `Libera no Nível ${m.libera?.numero ?? ""}`
                  : m.linhaAtual !== null
                    ? "Em andamento"
                    : m.melhorPpm !== null
                      ? `Melhor: ${Math.round(m.melhorPpm)} PPM`
                      : "Nova";
                const conteudo = (
                  <>
                    <span className="mu-capa" aria-hidden="true">
                      ♪
                    </span>
                    <span className="al-licao__titulo">{m.titulo}</span>
                    <span className="al-licao__info">{m.artista}</span>
                    <span className="mu-selos">
                      <span>{m.genero}</span>
                      <span>{DIFICULDADES[m.dificuldade]}</span>
                      <span>{IDIOMAS[m.idioma]}</span>
                      <span>
                        {m.linhas} {m.linhas === 1 ? "linha" : "linhas"}
                      </span>
                    </span>
                    <span className="al-licao__pe">{estado}</span>
                  </>
                );
                return (
                  <li key={m.id}>
                    {m.bloqueada ? (
                      <div className="al-licao mu-cartao" data-bloqueada>
                        {conteudo}
                      </div>
                    ) : (
                      <Link className="al-licao mu-cartao" href={`/musicas/${m.id}`}>
                        {conteudo}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </main>
    </div>
  );
}

function Filtro({ rotulo, valor, mudar, opcoes }: { rotulo: string; valor: string; mudar: (v: string) => void; opcoes: ReadonlyArray<readonly [string, string]> }) {
  return (
    <label className="campo">
      <span className="campo__rotulo">{rotulo}</span>
      <select className="entrada" value={valor} onChange={(e) => mudar(e.target.value)}>
        <option value="">Todos</option>
        {opcoes.map(([v, r]) => (
          <option key={v} value={v}>
            {r}
          </option>
        ))}
      </select>
    </label>
  );
}
