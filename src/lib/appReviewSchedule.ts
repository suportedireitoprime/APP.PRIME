export type ReviewPromptStage = 'day1_open3' | 'day2' | 'day3_last5h';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const TRIAL_MS = 3 * DAY_MS;
const LAST_5H_MS = 5 * HOUR_MS;

export interface ReviewScheduleInput {
  createdAt?: string | null;
  nowMs?: number;
  openCount: number;
  shownStages: string[];
  ratedAt?: string | null;
}

/**
 * Resolve se deve exibir o modal de avaliação e qual estágio disparar:
 * - Já avaliou (`ratedAt` preenchido) -> nunca exibe (`null`).
 * - Dia 1 (< 24h): a partir da 3ª entrada (`openCount >= 3`) -> `'day1_open3'`.
 * - Dia 2 (24h <= elapsed < 48h): 1x no 2º dia -> `'day2'`.
 * - Dia 3 (48h <= elapsed < 72h e faltando <= 5h): 1x -> `'day3_last5h'`.
 */
export function resolveReviewPromptStage({
  createdAt,
  nowMs = Date.now(),
  openCount,
  shownStages,
  ratedAt,
}: ReviewScheduleInput): ReviewPromptStage | null {
  if (ratedAt) return null;
  if (!createdAt) return null;

  const createdMs = new Date(createdAt).getTime();
  if (Number.isNaN(createdMs)) return null;

  const elapsedMs = nowMs - createdMs;
  if (elapsedMs < 0 || elapsedMs >= TRIAL_MS) return null;

  const shown = new Set(shownStages);

  if (elapsedMs < DAY_MS) {
    if (openCount >= 3 && !shown.has('day1_open3')) {
      return 'day1_open3';
    }
    return null;
  }

  if (elapsedMs < 2 * DAY_MS) {
    if (!shown.has('day2')) {
      return 'day2';
    }
    return null;
  }

  const remainingMs = TRIAL_MS - elapsedMs;
  if (remainingMs <= LAST_5H_MS && !shown.has('day3_last5h')) {
    return 'day3_last5h';
  }

  return null;
}

/**
 * Calcula quantos ms faltam para entrar na janela das últimas 5h do 3º dia,
 * caso o usuário já esteja no dia 3 com mais de 5h restantes.
 */
export function msUntilDay3Last5h(createdAt?: string | null, nowMs = Date.now()): number | null {
  if (!createdAt) return null;
  const createdMs = new Date(createdAt).getTime();
  if (Number.isNaN(createdMs)) return null;

  const triggerAt = createdMs + (TRIAL_MS - LAST_5H_MS);
  const diff = triggerAt - nowMs;
  if (diff <= 0) return null;
  if (nowMs - createdMs >= 2 * DAY_MS && nowMs - createdMs < TRIAL_MS) {
    return diff;
  }
  return null;
}
