import { cardId, cardLabel, type Card } from '../game/cards';
import {
  CHIPS, canDeal, canDouble, canPlaceBet, canRebet, isBroke, visibleDealerCards, type GameState,
} from '../game/engine';
import { scoreHand } from '../game/hand';
import { money } from './format';
import { messageFor, toneFor } from './messages';

export type Action = 'clear' | 'deal' | 'hit' | 'stand' | 'double' | 'rebet' | 'new-round' | 'refill';

const STAGGER_MS = 320;
const FLIP_MS = 450;
const CARD_BACK = 'red_back';

function asset(name: string): string {
  return `${import.meta.env.BASE_URL}cards/${name}.webp`;
}

function ref<T extends HTMLElement>(root: ParentNode, name: string): T {
  const el = root.querySelector<T>(`[data-ref="${name}"]`);
  if (!el) throw new Error(`Falta el elemento ${name}`);
  return el;
}

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function createCardEl(card: Card, faceDown: boolean, delay: number): HTMLElement {
  const el = document.createElement('div');
  el.className = 'card is-dealt';
  el.setAttribute('role', 'img');
  el.style.setProperty('--delay', `${delay}ms`);

  const inner = document.createElement('div');
  inner.className = 'card__inner';

  const front = document.createElement('img');
  front.className = 'card__face card__front';
  front.src = asset(cardId(card));
  front.alt = '';
  front.draggable = false;

  const back = document.createElement('img');
  back.className = 'card__face card__back';
  back.src = asset(CARD_BACK);
  back.alt = '';
  back.draggable = false;

  inner.append(front, back);
  el.append(inner);
  setFace(el, card, faceDown);
  return el;
}

function setFace(el: HTMLElement, card: Card, faceDown: boolean): void {
  el.classList.toggle('is-facedown', faceDown);
  el.setAttribute('aria-label', faceDown ? 'Carta boca abajo' : cardLabel(card));
}

function scoreText(cards: readonly Card[]): string {
  if (cards.length === 0) return '';
  const { total, soft } = scoreHand(cards);
  return soft && total !== 21 ? `${total - 10} / ${total}` : String(total);
}

export interface View {
  render(state: GameState, best: number): void;
  /** `true` mientras se reparten cartas; los controles esperan a que termine. */
  readonly busy: boolean;
}

export function createView(root: HTMLElement, onAction: (action: Action) => void, onChip: (value: number) => void): View {
  const el = {
    balance: ref(root, 'balance'),
    best: ref(root, 'best'),
    message: ref(root, 'message'),
    bet: ref(root, 'bet'),
    betZone: ref(root, 'bet-zone'),
    chips: ref(root, 'chips'),
    dealerHand: ref(root, 'dealer-hand'),
    playerHand: ref(root, 'player-hand'),
    dealerScore: ref(root, 'dealer-score'),
    playerScore: ref(root, 'player-score'),
  };

  const buttons = new Map<Action, HTMLButtonElement>();
  root.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((button) => {
    const action = button.dataset.action as Action;
    buttons.set(action, button);
    button.addEventListener('click', () => onAction(action));
  });

  const chipButtons = CHIPS.map((value) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `chip chip--${value}`;
    button.textContent = String(value);
    button.setAttribute('aria-label', `Apostar ${money(value)}`);
    button.addEventListener('click', () => onChip(value));
    el.chips.append(button);
    return { value, button };
  });

  let rendered: { player: Card[]; dealer: Card[]; holeHidden: boolean } = { player: [], dealer: [], holeHidden: false };
  let busyUntil = 0;
  // Durante una animación se muestran los controles de la jugada anterior, deshabilitados,
  // para no adelantar el resultado antes de que caigan las cartas.
  let shownControls: GameState | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function updateControls(state: GameState, busy: boolean): void {
    const broke = isBroke(state);
    const show: Record<Action, boolean> = {
      clear: state.phase === 'betting' && state.bet > 0,
      deal: state.phase === 'betting' && !broke,
      hit: state.phase === 'player',
      stand: state.phase === 'player',
      double: state.phase === 'player' && canDouble(state),
      rebet: state.phase === 'settled' && canRebet(state),
      'new-round': state.phase === 'settled' && !broke,
      refill: broke,
    };
    const enabled: Partial<Record<Action, boolean>> = { deal: canDeal(state) };
    for (const [action, button] of buttons) {
      button.hidden = !show[action];
      button.disabled = busy || enabled[action] === false;
    }
    const rebetButton = buttons.get('rebet');
    if (rebetButton) rebetButton.firstChild!.textContent = `Repetir ${money(state.lastBet)} `;

    for (const { value, button } of chipButtons) button.disabled = busy || !canPlaceBet(state, value);
    el.chips.hidden = state.phase === 'player';
  }

  function updateStatus(state: GameState, best: number): void {
    const tone = toneFor(state);
    el.message.textContent = messageFor(state);
    el.message.dataset.tone = tone;

    el.playerScore.textContent = scoreText(state.player);
    el.playerScore.hidden = state.player.length === 0;
    el.dealerScore.textContent = scoreText(visibleDealerCards(state));
    el.dealerScore.hidden = state.dealer.length === 0;

    el.balance.textContent = money(state.balance);
    el.best.textContent = money(best);
    el.bet.textContent = money(state.bet);
    el.betZone.dataset.active = String(state.bet > 0);
    el.betZone.dataset.doubled = String(state.doubled);
  }

  function syncHands(state: GameState, stagger: number): number {
    const holeHidden = state.phase === 'player';
    const freshRound = state.player.length < rendered.player.length || state.dealer.length < rendered.dealer.length;
    if (freshRound) {
      el.playerHand.replaceChildren();
      el.dealerHand.replaceChildren();
      rendered = { player: [], dealer: [], holeHidden: false };
    }

    const newPlayer = state.player.slice(rendered.player.length);
    const newDealer = state.dealer.slice(rendered.dealer.length);
    let step = 0;
    const deal = (hand: HTMLElement, card: Card, faceDown: boolean) => {
      hand.append(createCardEl(card, faceDown, step * stagger));
      step++;
    };

    if (rendered.player.length === 0 && rendered.dealer.length === 0) {
      // Reparto inicial intercalado: jugador, crupier, jugador, crupier.
      const max = Math.max(newPlayer.length, newDealer.length);
      for (let i = 0; i < max; i++) {
        const p = newPlayer[i];
        const d = newDealer[i];
        if (p) deal(el.playerHand, p, false);
        if (d) deal(el.dealerHand, d, holeHidden && i === 1);
      }
    } else {
      for (const card of newPlayer) deal(el.playerHand, card, false);
      const hole = el.dealerHand.children[1] as HTMLElement | undefined;
      const holeCard = state.dealer[1];
      if (rendered.holeHidden && !holeHidden && hole && holeCard) {
        hole.style.setProperty('--delay', `${step * stagger}ms`);
        setFace(hole, holeCard, false);
        step += stagger ? FLIP_MS / stagger : 0;
      }
      for (const card of newDealer) deal(el.dealerHand, card, false);
    }

    rendered = { player: [...state.player], dealer: [...state.dealer], holeHidden };
    return step * stagger;
  }

  return {
    get busy() {
      return Date.now() < busyUntil;
    },
    render(state, best) {
      const stagger = prefersReducedMotion() ? 0 : STAGGER_MS;
      const duration = syncHands(state, stagger);
      if (timer) clearTimeout(timer);
      if (duration > 0) {
        busyUntil = Date.now() + duration;
        updateControls(shownControls ?? state, true);
        timer = setTimeout(() => {
          updateStatus(state, best);
          updateControls(state, false);
          shownControls = state;
        }, duration);
      } else {
        busyUntil = 0;
        updateStatus(state, best);
        updateControls(state, false);
        shownControls = state;
      }
    },
  };
}

export function preloadCards(cards: readonly Card[]): void {
  const load = () => {
    for (const name of [CARD_BACK, ...cards.map(cardId)]) {
      const img = new Image();
      img.src = asset(name);
    }
  };
  if ('requestIdleCallback' in globalThis) requestIdleCallback(load);
  else setTimeout(load, 500);
}
