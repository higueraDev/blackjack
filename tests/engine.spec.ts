import { describe, expect, it } from 'vitest';
import {
  RULES, bankroll, canDouble, canRebet, clearBet, createGame, deal, double, hit, isBroke,
  payout, placeBet, rebet, refill, resolveOutcome, stand, visibleDealerCards,
} from '../src/game/engine';
import { cards, stackedShoe } from './helpers';

/** Reparto: jugador, crupier, jugador, crupier, y luego las cartas que se pidan. */
function table(ids: string[], bet = 100, balance = 1000) {
  return deal(placeBet(createGame({ balance, shoe: stackedShoe(...ids) }), bet));
}

describe('apuestas', () => {
  it('mueve fichas del saldo a la apuesta y las regresa', () => {
    const game = placeBet(placeBet(createGame({ balance: 100 }), 25), 10);
    expect(game.bet).toBe(35);
    expect(game.balance).toBe(65);
    const cleared = clearBet(game);
    expect(cleared.bet).toBe(0);
    expect(cleared.balance).toBe(100);
  });

  it('no deja apostar más del saldo ni del máximo', () => {
    expect(placeBet(createGame({ balance: 20 }), 25).bet).toBe(0);
    let game = createGame({ balance: 5000 });
    game = placeBet(placeBet(game, 500), 10);
    expect(game.bet).toBe(RULES.maxBet);
  });

  it('no reparte por debajo de la apuesta mínima', () => {
    const game = createGame({ shoe: stackedShoe('2H', '3H', '4H', '5H') });
    expect(deal(game).phase).toBe('betting');
  });
});

describe('reparto', () => {
  it('reparte dos cartas a cada uno con la segunda del crupier oculta', () => {
    const game = table(['10H', '9C', '5D', '7S']);
    expect(game.phase).toBe('player');
    expect(game.player).toEqual(cards('10H', '5D'));
    expect(game.dealer).toEqual(cards('9C', '7S'));
    expect(visibleDealerCards(game)).toEqual(cards('9C'));
  });

  it('paga 3:2 un blackjack natural', () => {
    const game = table(['AH', '9C', 'KD', '7S']);
    expect(game.phase).toBe('settled');
    expect(game.outcome).toBe('blackjack');
    expect(game.net).toBe(150);
    expect(game.balance).toBe(1150);
  });

  it('cierra la ronda si el crupier tiene blackjack', () => {
    const game = table(['10H', 'AC', '9D', 'KS']);
    expect(game.outcome).toBe('lose');
    expect(game.balance).toBe(900);
  });

  it('empata blackjack contra blackjack', () => {
    const game = table(['AH', 'AC', 'KD', 'QS']);
    expect(game.outcome).toBe('push');
    expect(game.balance).toBe(1000);
  });
});

describe('turno del jugador', () => {
  it('pierde al pasarse sin que juegue el crupier', () => {
    const game = hit(table(['10H', '9C', '6D', '7S', 'KH']));
    expect(game.outcome).toBe('lose');
    expect(game.dealer).toHaveLength(2);
    expect(game.balance).toBe(900);
  });

  it('se planta solo al llegar a 21', () => {
    const game = hit(table(['5H', '9C', '6D', '8S', 'KH']));
    expect(game.phase).toBe('settled');
    expect(game.outcome).toBe('win');
  });

  it('el As se ajusta al pedir carta', () => {
    const game = hit(table(['AH', '9C', '6D', '8S', '9H']));
    expect(game.phase).toBe('player');
    expect(game.player).toEqual(cards('AH', '6D', '9H'));
  });
});

describe('turno del crupier', () => {
  it('pide hasta 17 y se planta', () => {
    const game = stand(table(['10H', '6C', '7D', '5S', '3H', '4C']));
    expect(game.dealer).toEqual(cards('6C', '5S', '3H', '4C'));
    expect(game.outcome).toBe('lose');
  });

  it('se planta en 17 suave', () => {
    const game = stand(table(['10H', 'AC', '7D', '6S', '5H']));
    expect(game.dealer).toEqual(cards('AC', '6S'));
    expect(game.outcome).toBe('push');
  });

  it('el crupier con 21 le gana a 18 (antes salía empate)', () => {
    const game = stand(table(['10H', '10C', '8D', '6S', '5H']));
    expect(game.dealer).toEqual(cards('10C', '6S', '5H'));
    expect(game.outcome).toBe('lose');
  });

  it('gana el jugador si el crupier se pasa', () => {
    const game = stand(table(['10H', '10C', '8D', '6S', 'KH']));
    expect(game.outcome).toBe('win');
    expect(game.balance).toBe(1100);
  });
});

describe('doblar', () => {
  it('dobla la apuesta, recibe una carta y se planta', () => {
    const game = double(table(['6H', '10C', '5D', '7S', 'KH']));
    expect(game.doubled).toBe(true);
    expect(game.bet).toBe(200);
    expect(game.player).toHaveLength(3);
    expect(game.outcome).toBe('win');
    expect(game.balance).toBe(1200);
  });

  it('solo se puede con dos cartas y saldo suficiente', () => {
    expect(canDouble(table(['6H', '10C', '5D', '7S'], 100, 150))).toBe(false);
    expect(canDouble(hit(table(['2H', '10C', '3D', '7S', '2C'])))).toBe(false);
  });
});

describe('rondas', () => {
  it('repite la última apuesta', () => {
    const first = stand(table(['10H', '10C', '8D', '6S', 'KH', '10S', '9C', '7D', '8H']));
    expect(canRebet(first)).toBe(true);
    const second = rebet(first);
    expect(second.bet).toBe(100);
    expect(second.player).toEqual(cards('10S', '7D'));
  });

  it('el saldo total cuenta la apuesta en la mesa', () => {
    expect(bankroll(table(['10H', '9C', '5D', '7S']))).toBe(1000);
  });

  it('recarga fichas cuando ya no alcanza para la mínima', () => {
    const broke = hit(table(['10H', '9C', '6D', '7S', 'KH'], 10, 10));
    expect(broke.balance).toBe(0);
    expect(isBroke(broke)).toBe(true);
    expect(refill(broke).balance).toBe(RULES.startingBalance);
  });

  it('baraja un zapato nuevo cuando quedan pocas cartas', () => {
    const game = deal(placeBet(createGame({ shoe: cards('2H', '3H', '4H') }), 10), () => 0.5);
    expect(game.shoe.length).toBe(RULES.decks * 52 - 4);
  });
});

describe('pagos', () => {
  it('calcula lo que regresa al saldo', () => {
    expect(payout('blackjack', 10)).toBe(25);
    expect(payout('win', 10)).toBe(20);
    expect(payout('push', 10)).toBe(10);
    expect(payout('lose', 10)).toBe(0);
  });

  it('resuelve manos sin crupier pasado', () => {
    expect(resolveOutcome(cards('10H', '9C'), cards('10D', '8C'))).toBe('win');
  });
});
