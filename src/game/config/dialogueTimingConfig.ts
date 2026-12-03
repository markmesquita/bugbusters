/**
 * R03-C4 — Configuração CENTRALIZADA de tempo de diálogo e de permanência de NPCs.
 * Qualquer fala nova (qualquer fase/NPC) deve usar `computeDialogueDurationMs`; não há tempos "mágicos" espalhados.
 *
 * Regra de duração (por mensagem):
 *   duração = clamp( max(MIN, caracteres / CPS * 1000 + MARGEM), MIN, MAX )
 * Quando houver efeito de digitação, o tempo de leitura só é contado APÓS a revelação completa
 * (`revealMs` é somado ao final).
 */
export const DIALOGUE_TIMING = {
  /** Duração mínima de qualquer mensagem. */
  minMessageMs: 5000,
  /** Velocidade de leitura estimada (caracteres por segundo). */
  readingCharsPerSecond: 12,
  /** Margem extra somada ao tempo calculado. */
  extraMarginMs: 1000,
  /** Teto por mensagem (mensagens maiores são segmentadas). */
  maxMessageMs: 12000,
  /** Intervalo entre mensagens consecutivas (nunca sobrepõe nem apaga a anterior prematuramente). */
  gapBetweenMessagesMs: 800
} as const;

/** Permanência mínima dos NPCs de evento (contada a partir de PRESENTING; o tempo de entrada NÃO conta). */
export const NPC_DWELL = {
  renataMinStayMs: 20000,
  joaoMinStayMs: 25000,
  lucianoMinStayMs: 20000,
  /** Permanência mínima após o FIM da última fala. */
  postLastLineMs: 5000,
  /** Duração do aceno/despedida antes de sair caminhando. */
  farewellMs: 1400
} as const;

/** Número máximo de caracteres de um segmento que ainda cabe em `maxMessageMs`. */
export function maxCharsPerSegment(): number {
  const budgetMs = DIALOGUE_TIMING.maxMessageMs - DIALOGUE_TIMING.extraMarginMs;
  return Math.floor((budgetMs / 1000) * DIALOGUE_TIMING.readingCharsPerSecond);
}

/** Tempo de exibição de uma mensagem (ms). `revealMs` = tempo do efeito de digitação (0 se não houver). */
export function computeDialogueDurationMs(text: string, revealMs = 0): number {
  const chars = Array.from(text).length;
  const readMs = (chars / DIALOGUE_TIMING.readingCharsPerSecond) * 1000 + DIALOGUE_TIMING.extraMarginMs;
  const base = Math.min(DIALOGUE_TIMING.maxMessageMs, Math.max(DIALOGUE_TIMING.minMessageMs, readMs));
  return Math.round(base + revealMs);
}

/**
 * Segmenta mensagens longas preservando INTEGRALMENTE o conteúdo (nenhum caractere é descartado;
 * os cortes ocorrem em fronteiras de frase/palavra e apenas espaços de borda são removidos).
 */
export function segmentDialogueText(text: string, maxChars = maxCharsPerSegment()): string[] {
  const chars = Array.from(text);
  if (chars.length <= maxChars) return [text];

  const segments: string[] = [];
  let rest = text.trim();
  while (Array.from(rest).length > maxChars) {
    const window = Array.from(rest).slice(0, maxChars).join('');
    // prefere fim de frase, depois vírgula/ponto-e-vírgula, depois espaço
    let cut = Math.max(window.lastIndexOf('. '), window.lastIndexOf('! '), window.lastIndexOf('? '));
    if (cut < maxChars * 0.4) cut = Math.max(cut, window.lastIndexOf(', '), window.lastIndexOf('; '));
    if (cut < maxChars * 0.4) cut = window.lastIndexOf(' ');
    if (cut <= 0) cut = window.length - 1; // palavra gigante: corta duro (sem perder caracteres)
    const head = window.slice(0, cut + 1).trim();
    segments.push(head);
    rest = rest.slice(cut + 1).trim();
  }
  if (rest.length > 0) segments.push(rest);
  return segments;
}
