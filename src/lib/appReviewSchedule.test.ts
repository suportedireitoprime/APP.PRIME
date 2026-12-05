import { describe, it, expect } from 'vitest';
import { resolveReviewPromptStage } from './appReviewSchedule';

const HOUR = 60 * 60 * 1000;
const BASE = new Date('2026-12-01T12:00:00.000Z').getTime();
const CREATED = '2026-12-01T12:00:00.000Z';

describe('resolveReviewPromptStage', () => {
  it('nunca exibe se o usuário já avaliou (ratedAt preenchido)', () => {
    expect(
      resolveReviewPromptStage({
        createdAt: CREATED,
        nowMs: BASE + 2 * HOUR,
        openCount: 3,
        shownStages: [],
        ratedAt: '2026-12-01T13:00:00.000Z',
      }),
    ).toBeNull();
  });

  it('no dia 1 só exibe na 3ª entrada em diante e apenas 1x', () => {
    expect(
      resolveReviewPromptStage({
        createdAt: CREATED,
        nowMs: BASE + 1 * HOUR,
        openCount: 2,
        shownStages: [],
      }),
    ).toBeNull();

    expect(
      resolveReviewPromptStage({
        createdAt: CREATED,
        nowMs: BASE + 2 * HOUR,
        openCount: 3,
        shownStages: [],
      }),
    ).toBe('day1_open3');

    expect(
      resolveReviewPromptStage({
        createdAt: CREATED,
        nowMs: BASE + 3 * HOUR,
        openCount: 4,
        shownStages: ['day1_open3'],
      }),
    ).toBeNull();
  });

  it('no dia 2 exibe novamente 1x se ainda não avaliou', () => {
    expect(
      resolveReviewPromptStage({
        createdAt: CREATED,
        nowMs: BASE + 25 * HOUR,
        openCount: 5,
        shownStages: ['day1_open3'],
      }),
    ).toBe('day2');

    expect(
      resolveReviewPromptStage({
        createdAt: CREATED,
        nowMs: BASE + 30 * HOUR,
        openCount: 6,
        shownStages: ['day1_open3', 'day2'],
      }),
    ).toBeNull();
  });

  it('no dia 3 só exibe quando faltarem <= 5h para acabar os 3 dias', () => {
    // 60h decorridas -> faltam 12h (> 5h): não exibe ainda
    expect(
      resolveReviewPromptStage({
        createdAt: CREATED,
        nowMs: BASE + 60 * HOUR,
        openCount: 7,
        shownStages: ['day1_open3', 'day2'],
      }),
    ).toBeNull();

    // 67h30m decorridas -> faltam 4h30m (<= 5h): exibe
    expect(
      resolveReviewPromptStage({
        createdAt: CREATED,
        nowMs: BASE + 67.5 * HOUR,
        openCount: 8,
        shownStages: ['day1_open3', 'day2'],
      }),
    ).toBe('day3_last5h');

    // Após 72h (expirado): não exibe
    expect(
      resolveReviewPromptStage({
        createdAt: CREATED,
        nowMs: BASE + 72.1 * HOUR,
        openCount: 9,
        shownStages: ['day1_open3', 'day2'],
      }),
    ).toBeNull();
  });
});
