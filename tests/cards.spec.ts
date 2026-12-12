import { describe, expect, it } from 'vitest';
import { cardId, cardLabel, createDeck, createShoe, shuffle } from '../src/game/cards';

describe('cards', () => {
  it('crea un mazo de 52 cartas únicas', () => {
    const deck = createDeck();
    expect(deck).toHaveLength(52);
    expect(new Set(deck.map(cardId)).size).toBe(52);
  });

  it('crea un zapato con varios mazos', () => {
    expect(createShoe(4)).toHaveLength(208);
  });

  it('baraja sin mutar ni perder elementos', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const copy = [...items];
    const result = shuffle(items, () => 0.3);
    expect(items).toEqual(copy);
    expect([...result].sort((a, b) => a - b)).toEqual(items);
    expect(result).not.toEqual(items);
  });

  it('nombra las cartas en español', () => {
    expect(cardLabel({ rank: 'A', suit: 'H' })).toBe('As de corazones');
    expect(cardLabel({ rank: '10', suit: 'S' })).toBe('Diez de picas');
  });
});
