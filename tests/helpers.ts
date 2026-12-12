import type { Card, Rank, Suit } from '../src/game/cards';

export function card(id: string): Card {
  return { rank: id.slice(0, -1) as Rank, suit: id.slice(-1) as Suit };
}

export function cards(...ids: string[]): Card[] {
  return ids.map(card);
}

/**
 * Zapato preparado: la primera carta que se pasa es la primera que sale.
 * Se rellena por debajo para que el motor no baraje un zapato nuevo.
 */
export function stackedShoe(...ids: string[]): Card[] {
  const filler = Array.from({ length: 60 }, () => card('2C'));
  return [...filler, ...cards(...ids).reverse()];
}
