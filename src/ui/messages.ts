import { RULES, isBroke, type GameState } from '../game/engine';
import { isBlackjack, isBust, scoreHand } from '../game/hand';
import { money } from './format';

export function messageFor(state: GameState): string {
  if (isBroke(state)) return 'Te quedaste sin fichas. Recarga para seguir jugando.';

  switch (state.phase) {
    case 'betting':
      if (state.bet === 0) return `Elige tus fichas para apostar (mínimo ${money(RULES.minBet)}).`;
      if (state.bet < RULES.minBet) return `La apuesta mínima es ${money(RULES.minBet)}.`;
      return 'Listo. Pulsa Repartir.';

    case 'player': {
      const { total, soft } = scoreHand(state.player);
      return soft ? `Tienes ${total} suave. ¿Pides carta o te plantas?` : `Tienes ${total}. ¿Pides carta o te plantas?`;
    }

    case 'settled': {
      const gain = money(Math.abs(state.net));
      switch (state.outcome) {
        case 'blackjack': return `¡Blackjack! Ganas ${gain}.`;
        case 'win':
          return isBust(state.dealer) ? `El crupier se pasó. ¡Ganas ${gain}!` : `¡Ganaste! +${gain}`;
        case 'push':
          return 'Empate. Recuperas tu apuesta.';
        case 'lose':
          if (isBust(state.player)) return `Te pasaste de 21. Pierdes ${gain}.`;
          if (isBlackjack(state.dealer)) return `El crupier tiene blackjack. Pierdes ${gain}.`;
          return `Gana el crupier. Pierdes ${gain}.`;
        default:
          return '';
      }
    }
  }
}

export function toneFor(state: GameState): 'neutral' | 'win' | 'lose' | 'push' {
  if (state.phase !== 'settled') return 'neutral';
  if (state.outcome === 'win' || state.outcome === 'blackjack') return 'win';
  if (state.outcome === 'push') return 'push';
  return 'lose';
}
