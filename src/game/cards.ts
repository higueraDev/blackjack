export type Suit = 'C' | 'D' | 'H' | 'S';
export type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';

export interface Card {
  readonly rank: Rank;
  readonly suit: Suit;
}

/** Devuelve un número en [0, 1). Inyectable para que los tests sean deterministas. */
export type Rng = () => number;

export const SUITS: readonly Suit[] = ['C', 'D', 'H', 'S'];
export const RANKS: readonly Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

const RANK_NAMES: Record<Rank, string> = {
  A: 'As', '2': 'Dos', '3': 'Tres', '4': 'Cuatro', '5': 'Cinco', '6': 'Seis', '7': 'Siete',
  '8': 'Ocho', '9': 'Nueve', '10': 'Diez', J: 'Jota', Q: 'Reina', K: 'Rey',
};

const SUIT_NAMES: Record<Suit, string> = {
  C: 'tréboles', D: 'diamantes', H: 'corazones', S: 'picas',
};

export function createDeck(): Card[] {
  return SUITS.flatMap((suit) => RANKS.map((rank) => ({ rank, suit })));
}

/** Fisher-Yates sobre una copia: no muta la entrada. */
export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j] as T, result[i] as T];
  }
  return result;
}

export function createShoe(decks: number, rng: Rng = Math.random): Card[] {
  const cards = Array.from({ length: decks }, createDeck).flat();
  return shuffle(cards, rng);
}

/** Valor base de una carta; el As cuenta 1 aquí y `scoreHand` decide si vale 11. */
export function cardValue(rank: Rank): number {
  if (rank === 'A') return 1;
  if (rank === 'J' || rank === 'Q' || rank === 'K') return 10;
  return Number(rank);
}

/** Identificador que coincide con el nombre de la imagen (p. ej. `10H`). */
export function cardId(card: Card): string {
  return `${card.rank}${card.suit}`;
}

export function cardLabel(card: Card): string {
  return `${RANK_NAMES[card.rank]} de ${SUIT_NAMES[card.suit]}`;
}
