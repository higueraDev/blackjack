import { createShoe, type Card, type Rng } from './cards';
import { isBlackjack, isBust, scoreHand } from './hand';

export const RULES = {
  decks: 4,
  minBet: 10,
  maxBet: 500,
  /** Pago del blackjack natural (3:2). */
  blackjackPayout: 1.5,
  /** El crupier se planta en todos los 17, también en 17 suave. */
  dealerHitsSoft17: false,
  /** Se baraja un zapato nuevo cuando quedan menos cartas que esto. */
  reshuffleBelow: 52,
  startingBalance: 1000,
} as const;

export const CHIPS = [10, 25, 50, 100, 500] as const;

export type Phase = 'betting' | 'player' | 'settled';
export type Outcome = 'blackjack' | 'win' | 'push' | 'lose';

export interface GameState {
  readonly phase: Phase;
  /** Fichas fuera de la mesa. La apuesta en juego ya está descontada. */
  readonly balance: number;
  readonly bet: number;
  /** Apuesta de la última ronda (antes de doblar), para "Repetir apuesta". */
  readonly lastBet: number;
  readonly shoe: readonly Card[];
  readonly player: readonly Card[];
  readonly dealer: readonly Card[];
  readonly doubled: boolean;
  readonly outcome: Outcome | null;
  /** Ganancia o pérdida neta de la ronda ya cerrada. */
  readonly net: number;
}

export function createGame(options: { balance?: number; lastBet?: number; shoe?: readonly Card[]; rng?: Rng } = {}): GameState {
  return {
    phase: 'betting',
    balance: options.balance ?? RULES.startingBalance,
    bet: 0,
    lastBet: options.lastBet ?? 0,
    shoe: options.shoe ?? createShoe(RULES.decks, options.rng),
    player: [],
    dealer: [],
    doubled: false,
    outcome: null,
    net: 0,
  };
}

/** Cierra la ronda anterior y deja la mesa lista para apostar. */
export function newRound(state: GameState): GameState {
  if (state.phase !== 'settled') return state;
  return { ...state, phase: 'betting', bet: 0, player: [], dealer: [], doubled: false, outcome: null, net: 0 };
}

export function canPlaceBet(state: GameState, amount: number): boolean {
  const open = state.phase === 'betting' || state.phase === 'settled';
  const bet = state.phase === 'settled' ? 0 : state.bet;
  return open && amount > 0 && amount <= state.balance && bet + amount <= RULES.maxBet;
}

export function placeBet(state: GameState, amount: number): GameState {
  if (!canPlaceBet(state, amount)) return state;
  const table = newRound(state);
  return { ...table, balance: table.balance - amount, bet: table.bet + amount };
}

export function clearBet(state: GameState): GameState {
  if (state.phase !== 'betting' || state.bet === 0) return state;
  return { ...state, balance: state.balance + state.bet, bet: 0 };
}

export function canDeal(state: GameState): boolean {
  return state.phase === 'betting' && state.bet >= RULES.minBet;
}

function draw(shoe: readonly Card[]): [Card, Card[]] {
  const card = shoe[shoe.length - 1];
  if (!card) throw new Error('El zapato está vacío');
  return [card, shoe.slice(0, -1)];
}

export function deal(state: GameState, rng: Rng = Math.random): GameState {
  if (!canDeal(state)) return state;
  let shoe = state.shoe.length < RULES.reshuffleBelow ? createShoe(RULES.decks, rng) : [...state.shoe];
  const player: Card[] = [];
  const dealer: Card[] = [];
  // Orden real de reparto: jugador, crupier, jugador, crupier (la segunda del crupier va boca abajo).
  for (const hand of [player, dealer, player, dealer]) {
    const [card, rest] = draw(shoe);
    hand.push(card);
    shoe = rest;
  }
  const next: GameState = { ...state, phase: 'player', shoe, player, dealer, lastBet: state.bet };
  // El crupier revisa su carta oculta: con un natural de cualquiera de los dos, la ronda termina.
  if (isBlackjack(player) || isBlackjack(dealer)) return settle(next);
  return next;
}

export function hit(state: GameState): GameState {
  if (state.phase !== 'player') return state;
  const [card, shoe] = draw(state.shoe);
  const next = { ...state, shoe, player: [...state.player, card] };
  if (isBust(next.player)) return settle(next);
  if (scoreHand(next.player).total === 21) return playDealer(next);
  return next;
}

export function stand(state: GameState): GameState {
  if (state.phase !== 'player') return state;
  return playDealer(state);
}

export function canDouble(state: GameState): boolean {
  return state.phase === 'player' && state.player.length === 2 && state.balance >= state.bet;
}

/** Dobla la apuesta, recibe exactamente una carta más y se planta. */
export function double(state: GameState): GameState {
  if (!canDouble(state)) return state;
  const [card, shoe] = draw(state.shoe);
  const next: GameState = {
    ...state,
    shoe,
    balance: state.balance - state.bet,
    bet: state.bet * 2,
    doubled: true,
    player: [...state.player, card],
  };
  return isBust(next.player) ? settle(next) : playDealer(next);
}

export function dealerShouldHit(cards: readonly Card[]): boolean {
  const { total, soft } = scoreHand(cards);
  return total < 17 || (RULES.dealerHitsSoft17 && total === 17 && soft);
}

function playDealer(state: GameState): GameState {
  let shoe = [...state.shoe];
  const dealer = [...state.dealer];
  while (dealerShouldHit(dealer)) {
    const [card, rest] = draw(shoe);
    dealer.push(card);
    shoe = rest;
  }
  return settle({ ...state, shoe, dealer });
}

export function resolveOutcome(player: readonly Card[], dealer: readonly Card[]): Outcome {
  const playerBJ = isBlackjack(player);
  const dealerBJ = isBlackjack(dealer);
  if (playerBJ && dealerBJ) return 'push';
  if (playerBJ) return 'blackjack';
  if (dealerBJ) return 'lose';
  if (isBust(player)) return 'lose';
  if (isBust(dealer)) return 'win';
  const p = scoreHand(player).total;
  const d = scoreHand(dealer).total;
  if (p > d) return 'win';
  if (p < d) return 'lose';
  return 'push';
}

/** Cuánto regresa al saldo (apuesta incluida) según el resultado. */
export function payout(outcome: Outcome, bet: number): number {
  switch (outcome) {
    case 'blackjack': return bet + bet * RULES.blackjackPayout;
    case 'win': return bet * 2;
    case 'push': return bet;
    case 'lose': return 0;
  }
}

function settle(state: GameState): GameState {
  const outcome = resolveOutcome(state.player, state.dealer);
  const returned = payout(outcome, state.bet);
  return { ...state, phase: 'settled', outcome, balance: state.balance + returned, net: returned - state.bet };
}

export function canRebet(state: GameState): boolean {
  return state.phase === 'settled' && state.lastBet >= RULES.minBet && state.lastBet <= state.balance;
}

export function rebet(state: GameState, rng: Rng = Math.random): GameState {
  if (!canRebet(state)) return state;
  return deal(placeBet(state, state.lastBet), rng);
}

/** Sin fichas suficientes para la apuesta mínima: se recarga el saldo inicial. */
export function isBroke(state: GameState): boolean {
  const atTable = state.phase === 'betting' ? state.bet : 0;
  return state.phase !== 'player' && state.balance + atTable < RULES.minBet;
}

export function refill(state: GameState): GameState {
  if (!isBroke(state)) return state;
  return { ...newRound(state), balance: RULES.startingBalance, bet: 0, lastBet: 0 };
}

/** Lo que el jugador puede ver del crupier: la carta oculta no cuenta hasta que se revela. */
export function visibleDealerCards(state: GameState): readonly Card[] {
  return state.phase === 'player' ? state.dealer.slice(0, 1) : state.dealer;
}

/** Fichas que el jugador tiene en total, contando la apuesta que sigue en la mesa. */
export function bankroll(state: GameState): number {
  return state.phase === 'settled' ? state.balance : state.balance + state.bet;
}

