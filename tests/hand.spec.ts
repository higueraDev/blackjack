import { describe, expect, it } from 'vitest';
import { isBlackjack, isBust, scoreHand } from '../src/game/hand';
import { cards } from './helpers';

describe('scoreHand', () => {
  it('suma figuras como 10', () => {
    expect(scoreHand(cards('KH', 'QS'))).toEqual({ total: 20, soft: false });
  });

  it('cuenta el As como 11 cuando no se pasa (mano suave)', () => {
    expect(scoreHand(cards('AH', '6C'))).toEqual({ total: 17, soft: true });
  });

  it('cuenta el As como 1 cuando 11 lo pasaría', () => {
    expect(scoreHand(cards('AH', '6C', '9D'))).toEqual({ total: 16, soft: false });
  });

  it('maneja varios Ases', () => {
    expect(scoreHand(cards('AH', 'AC'))).toEqual({ total: 12, soft: true });
    expect(scoreHand(cards('AH', 'AC', 'AD', 'AS', '7H'))).toEqual({ total: 21, soft: true });
  });

  it('detecta blackjack solo con dos cartas', () => {
    expect(isBlackjack(cards('AS', 'KD'))).toBe(true);
    expect(isBlackjack(cards('7S', '7D', '7H'))).toBe(false);
  });

  it('detecta cuando se pasa de 21', () => {
    expect(isBust(cards('KS', 'QD', '2H'))).toBe(true);
    expect(isBust(cards('KS', 'AD'))).toBe(false);
  });
});
