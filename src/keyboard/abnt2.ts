/**
 * Mapa do teclado ABNT2 (premissa P-03): posição física, dedo recomendado
 * e como produzir cada caractere permitido (tecla, Shift, tecla morta).
 */

export type Dedo =
  | "mindinho-esq"
  | "anelar-esq"
  | "medio-esq"
  | "indicador-esq"
  | "polegar"
  | "indicador-dir"
  | "medio-dir"
  | "anelar-dir"
  | "mindinho-dir";

export const NOME_DEDO: Record<Dedo, string> = {
  "mindinho-esq": "dedo mínimo esquerdo",
  "anelar-esq": "dedo anelar esquerdo",
  "medio-esq": "dedo médio esquerdo",
  "indicador-esq": "dedo indicador esquerdo",
  polegar: "polegar",
  "indicador-dir": "dedo indicador direito",
  "medio-dir": "dedo médio direito",
  "anelar-dir": "dedo anelar direito",
  "mindinho-dir": "dedo mínimo direito",
};

export type Tecla = {
  /** Identificador estável da tecla física (ex.: "KeyA", "Space") */
  id: string;
  /** Rótulo exibido no teclado virtual */
  rotulo: string;
  /** Caractere sem Shift */
  normal?: string;
  /** Caractere com Shift */
  shift?: string;
  /** true quando a tecla é morta (acentos) */
  morta?: boolean;
  dedo: Dedo;
  /** Largura relativa no teclado virtual (1 = tecla comum) */
  largura?: number;
  /** Tecla de controle, sem caractere */
  controle?: boolean;
  /** Marca de posição base (F e J) */
  marcaBase?: boolean;
};

const t = (
  id: string,
  rotulo: string,
  normal: string | undefined,
  shift: string | undefined,
  dedo: Dedo,
  extra: Partial<Tecla> = {},
): Tecla => ({ id, rotulo, normal, shift, dedo, ...extra });

const ctrl = (id: string, rotulo: string, dedo: Dedo, largura: number): Tecla => ({
  id,
  rotulo,
  dedo,
  largura,
  controle: true,
});

/** Linhas do teclado, de cima para baixo, na ordem física. */
export const LINHAS_ABNT2: Tecla[][] = [
  [
    t("Backquote", "'", "'", '"', "mindinho-esq"),
    t("Digit1", "1", "1", "!", "mindinho-esq"),
    t("Digit2", "2", "2", "@", "anelar-esq"),
    t("Digit3", "3", "3", "#", "medio-esq"),
    t("Digit4", "4", "4", "$", "indicador-esq"),
    t("Digit5", "5", "5", "%", "indicador-esq"),
    t("Digit6", "6", "6", "¨", "indicador-dir", { morta: true }),
    t("Digit7", "7", "7", "&", "indicador-dir"),
    t("Digit8", "8", "8", "*", "medio-dir"),
    t("Digit9", "9", "9", "(", "anelar-dir"),
    t("Digit0", "0", "0", ")", "mindinho-dir"),
    t("Minus", "-", "-", "_", "mindinho-dir"),
    t("Equal", "=", "=", "+", "mindinho-dir"),
    ctrl("Backspace", "Apagar", "mindinho-dir", 2),
  ],
  [
    ctrl("Tab", "Tab", "mindinho-esq", 1.5),
    t("KeyQ", "Q", "q", "Q", "mindinho-esq"),
    t("KeyW", "W", "w", "W", "anelar-esq"),
    t("KeyE", "E", "e", "E", "medio-esq"),
    t("KeyR", "R", "r", "R", "indicador-esq"),
    t("KeyT", "T", "t", "T", "indicador-esq"),
    t("KeyY", "Y", "y", "Y", "indicador-dir"),
    t("KeyU", "U", "u", "U", "indicador-dir"),
    t("KeyI", "I", "i", "I", "medio-dir"),
    t("KeyO", "O", "o", "O", "anelar-dir"),
    t("KeyP", "P", "p", "P", "mindinho-dir"),
    t("BracketLeft", "´", "´", "`", "mindinho-dir", { morta: true }),
    t("BracketRight", "[", "[", "{", "mindinho-dir"),
    ctrl("Enter", "Enter", "mindinho-dir", 1.5),
  ],
  [
    ctrl("CapsLock", "Caps", "mindinho-esq", 1.75),
    t("KeyA", "A", "a", "A", "mindinho-esq"),
    t("KeyS", "S", "s", "S", "anelar-esq"),
    t("KeyD", "D", "d", "D", "medio-esq"),
    t("KeyF", "F", "f", "F", "indicador-esq", { marcaBase: true }),
    t("KeyG", "G", "g", "G", "indicador-esq"),
    t("KeyH", "H", "h", "H", "indicador-dir"),
    t("KeyJ", "J", "j", "J", "indicador-dir", { marcaBase: true }),
    t("KeyK", "K", "k", "K", "medio-dir"),
    t("KeyL", "L", "l", "L", "anelar-dir"),
    t("Semicolon", "Ç", "ç", "Ç", "mindinho-dir"),
    t("Quote", "~", "~", "^", "mindinho-dir", { morta: true }),
    t("Backslash", "]", "]", "}", "mindinho-dir"),
    ctrl("EnterBase", "", "mindinho-dir", 1.25),
  ],
  [
    ctrl("ShiftLeft", "Shift", "mindinho-esq", 1.25),
    t("IntlBackslash", "\\", "\\", "|", "mindinho-esq"),
    t("KeyZ", "Z", "z", "Z", "mindinho-esq"),
    t("KeyX", "X", "x", "X", "anelar-esq"),
    t("KeyC", "C", "c", "C", "medio-esq"),
    t("KeyV", "V", "v", "V", "indicador-esq"),
    t("KeyB", "B", "b", "B", "indicador-esq"),
    t("KeyN", "N", "n", "N", "indicador-dir"),
    t("KeyM", "M", "m", "M", "indicador-dir"),
    t("Comma", ",", ",", "<", "medio-dir"),
    t("Period", ".", ".", ">", "anelar-dir"),
    t("Slash", ";", ";", ":", "mindinho-dir"),
    t("IntlRo", "/", "/", "?", "mindinho-dir"),
    ctrl("ShiftRight", "Shift", "mindinho-dir", 2.1),
  ],
  [
    ctrl("ControlLeft", "Ctrl", "mindinho-esq", 1.5),
    ctrl("AltLeft", "Alt", "polegar", 1.5),
    t("Space", "Espaço", " ", " ", "polegar", { largura: 8 }),
    ctrl("AltRight", "Alt Gr", "polegar", 1.5),
    ctrl("ControlRight", "Ctrl", "mindinho-dir", 1.5),
  ],
];

export const TECLAS_ABNT2: Tecla[] = LINHAS_ABNT2.flat();

/** Um passo físico para produzir um caractere. */
export type Passo = { tecla: Tecla; shift: boolean };

/** Teclas mortas e as vogais que elas compõem. */
const ACENTOS: Record<string, { morta: string; base: string }> = {};
const COMPOSICOES: Array<[morta: string, pares: string]> = [
  ["´", "aáeéiíoóuúAÁEÉIÍOÓUÚ"],
  ["`", "aàAÀ"],
  ["^", "aâeêoôAÂEÊOÔ"],
  ["~", "aãoõAÃOÕ"],
  ["¨", "uüUÜ"],
];
for (const [morta, pares] of COMPOSICOES) {
  for (let i = 0; i < pares.length; i += 2) {
    ACENTOS[pares[i + 1]!] = { morta, base: pares[i]! };
  }
}

const POR_CARACTERE = new Map<string, Passo>();
for (const tecla of TECLAS_ABNT2) {
  if (tecla.normal !== undefined && !POR_CARACTERE.has(tecla.normal)) {
    POR_CARACTERE.set(tecla.normal, { tecla, shift: false });
  }
  if (tecla.shift !== undefined && !POR_CARACTERE.has(tecla.shift)) {
    POR_CARACTERE.set(tecla.shift, { tecla, shift: true });
  }
}

/**
 * Sequência de teclas físicas para produzir `caractere` no ABNT2.
 * Vogais acentuadas exigem a tecla morta antes da vogal (ex.: ´ + a = á).
 * Retorna `null` para caracteres que não estão no layout.
 */
export function passosPara(caractere: string): Passo[] | null {
  const acento = ACENTOS[caractere];
  if (acento) {
    const morta = POR_CARACTERE.get(acento.morta);
    const base = POR_CARACTERE.get(acento.base);
    return morta && base ? [morta, base] : null;
  }
  const passo = POR_CARACTERE.get(caractere);
  return passo ? [passo] : null;
}

/** Tecla física onde fica um caractere de foco (ex.: "c" ou "C" → KeyC). */
export function teclaDoCaractere(caractere: string): Tecla | null {
  const passos = passosPara(caractere);
  return passos ? passos[passos.length - 1]!.tecla : null;
}
