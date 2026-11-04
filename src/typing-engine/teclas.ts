/**
 * Normalização de `KeyboardEvent.key` (T021, risco R-02).
 *
 * - Eventos "Dead" (início de acento) são ignorados: o motor recebe só o caractere
 *   composto final (´ + a → "á"), que conta como um único toque.
 * - Modificadores sozinhos, setas, Tab, Enter etc. não contam como toque.
 * - Backspace é repassado; o motor decide se a lição permite.
 */

export const BACKSPACE = "Backspace";

export function normalizarTecla(key: string): string | null {
  if (key === BACKSPACE) return BACKSPACE;
  if (key === "Dead" || key === "Unidentified" || key === "Process") return null;
  const nfc = key.normalize("NFC");
  // Nomes de teclas (Shift, ArrowLeft, Enter…) têm mais de um code point.
  if ([...nfc].length !== 1) return null;
  // Caracteres de controle (ex.: \t) não são toques válidos.
  if (/[\u0000-\u001f\u007f]/.test(nfc)) return null;
  return nfc;
}

/** Atalhos do navegador (Ctrl/Meta/Alt sem AltGr) não devem ser capturados. */
export function ehAtalho(e: { ctrlKey: boolean; metaKey: boolean; altKey: boolean; key: string }): boolean {
  if (e.metaKey) return true;
  // AltGr no Windows chega como Ctrl+Alt; não é atalho.
  if (e.ctrlKey && e.altKey) return false;
  return e.ctrlKey || e.altKey;
}
