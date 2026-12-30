"use client";

/** Partes comuns às telas de prática de lição e de música. */
import { memo } from "react";
import { NOME_DEDO, passosPara } from "@/keyboard/abnt2";
import type { Marca } from "@/typing-engine";

/** Relógio de tempo ativo: desconta pausas. Tudo em ms de performance.now(). */
export type Relogio = { inicio: number | null; pausadoAcumulado: number; pausadoDesde: number | null };

export function ativoAgora(r: Relogio, agora = performance.now()): number {
  if (r.inicio === null) return 0;
  const pausaAtual = r.pausadoDesde === null ? 0 : agora - r.pausadoDesde;
  return Math.max(0, agora - r.inicio - r.pausadoAcumulado - pausaAtual);
}

export const Caractere = memo(function Caractere({ c, marca, cursor }: { c: string; marca: Marca; cursor: boolean }) {
  const classe = cursor
    ? `texto-licao__c texto-licao__c--cursor ${marca === "erro" ? "texto-licao__c--travado" : ""}`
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
export function assinarPonteiro(aviso: () => void) {
  const consultas = [CONSULTA_TOQUE, CONSULTA_PONTEIRO_FINO].map((q) => window.matchMedia(q));
  consultas.forEach((c) => c.addEventListener("change", aviso));
  return () => consultas.forEach((c) => c.removeEventListener("change", aviso));
}
export const ehSoToque = () => window.matchMedia(CONSULTA_TOQUE).matches && !window.matchMedia(CONSULTA_PONTEIRO_FINO).matches;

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

/** Orientação abaixo do texto; numa letra errada, avisa que o cursor espera a certa (P-04). */
export function ProximaTecla({ c, travado }: { c: string | null; travado: boolean }) {
  const dica = dicaProximaTecla(c);
  return (
    <span>
      <span className={travado ? "proxima-tecla--errada" : undefined}>
        {travado ? "Tecla errada. Digite" : "Próxima tecla"}: <strong style={{ fontFamily: "var(--fonte-mono)" }}>{dica}</strong>
      </span>
      <span className="sr-only" role="alert">
        {travado && `Tecla errada. Digite ${dica}`}
      </span>
    </span>
  );
}
