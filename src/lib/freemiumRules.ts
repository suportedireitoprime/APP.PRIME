/**
 * Regras centralizadas do modelo Freemium (Plano Gratuito vs Prime).
 * Assinantes (isPremium) ou Admins têm acesso irrestrito.
 */

export function normalizeText(str?: string | null): string {
  return (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Em Clássicos e Audiobooks, apenas "O Caso dos Exploradores de Cavernas" é gratuito.
 */
export function isExploradoresDeCavernas(title?: string | null): boolean {
  const norm = normalizeText(title);
  return norm.includes('explorador') && norm.includes('caverna');
}

/**
 * Helper genérico para listas por índice (ex: 1 por área, 2 por matéria, 2 animações).
 */
export function isItemLockedByIndex(
  index: number,
  freeLimit: number,
  isPremium: boolean,
): boolean {
  if (isPremium) return false;
  return index >= freeLimit;
}

/**
 * Em Animações: 2 interativas e 2 conceituais são gratuitas.
 */
export function getFreeAnimacaoSlugs<T extends { slug: string }>(
  catalog: T[],
  isInterativa: (item: T) => boolean,
): Set<string> {
  const free = new Set<string>();
  let countInter = 0;
  let countConc = 0;
  for (const item of catalog) {
    if (isInterativa(item)) {
      if (countInter < 2) {
        free.add(item.slug);
        countInter++;
      }
    } else {
      if (countConc < 2) {
        free.add(item.slug);
        countConc++;
      }
    }
    if (countInter >= 2 && countConc >= 2) break;
  }
  return free;
}

/**
 * Em Aulas Interativas: apenas as 2 primeiras aulas de cada matéria/módulo são gratuitas.
 * Funciona tanto em listas por matéria quanto em listas globais (Em Alta, Recentes, Favoritos).
 */
export function isAulaInterativaLocked(
  aula: { numeroAula?: string | null; aulaNumeroOuTitulo?: string | null } | null | undefined,
  indexInSubject: number | undefined,
  isPremium: boolean,
): boolean {
  if (isPremium) return false;
  const raw = aula?.numeroAula || aula?.aulaNumeroOuTitulo || '';
  const match = String(raw).match(/\d+/);
  if (match) {
    const num = parseInt(match[0], 10);
    if (Number.isFinite(num) && num >= 1) {
      return num > 2;
    }
  }
  if (typeof indexInSubject === 'number') {
    return indexInSubject >= 2;
  }
  return false;
}
