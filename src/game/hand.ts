import { cardValue, type Card } from './cards';

export interface HandScore {
  readonly total: number;
  /** `true` cuando un As está contando como 11. */
  readonly soft: boolean;
}

export function scoreHand(cards: readonly Card[]): HandScore {
  let total = 0;
  let hasAce = false;
  for (const card of cards) {
    total += cardValue(card.rank);
    if (card.rank === 'A') hasAce = true;
  }
  if (hasAce && total + 10 <= 21) return { total: total + 10, soft: true };
  return { total, soft: false };
}

export function isBlackjack(cards: readonly Card[]): boolean {
  return cards.length === 2 && scoreHand(cards).total === 21;
}

export function isBust(cards: readonly Card[]): boolean {
  return scoreHand(cards).total > 21;
}
