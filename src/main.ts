import './styles.css';
import { createDeck } from './game/cards';
import {
  bankroll, clearBet, createGame, deal, double, hit, newRound, placeBet, rebet, refill, stand, type GameState,
} from './game/engine';
import { loadProgress, saveProgress } from './game/storage';
import { createView, preloadCards, type Action } from './ui/view';

const root = document.querySelector<HTMLElement>('#app');
if (!root) throw new Error('No se encontró #app');

const saved = loadProgress();
let state: GameState = createGame({ balance: saved.balance, lastBet: saved.lastBet });
let best = Math.max(saved.best, saved.balance);

const reducers: Record<Action, (s: GameState) => GameState> = {
  clear: clearBet,
  deal: (s) => deal(s),
  hit,
  stand,
  double,
  rebet: (s) => rebet(s),
  'new-round': newRound,
  refill,
};

function commit(next: GameState): void {
  if (next === state) return;
  state = next;
  best = Math.max(best, bankroll(state));
  saveProgress({ balance: bankroll(state), lastBet: state.lastBet, best });
  view.render(state, best);
}

const view = createView(
  root,
  (action) => {
    if (!view.busy) commit(reducers[action](state));
  },
  (value) => {
    if (!view.busy) commit(placeBet(state, value));
  },
);

const keys: Record<string, Action> = { h: 'hit', s: 'stand', d: 'double' };

document.addEventListener('keydown', (event) => {
  if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || view.busy) return;
  const target = event.target;
  // Enter sobre un botón o enlace ya hace click: no lo dupliquemos.
  if (event.key === 'Enter' && target instanceof Element && target.closest('button, a')) return;
  const key = event.key.toLowerCase();
  let action: Action | undefined = keys[key];
  if (key === 'enter') action = state.phase === 'settled' ? 'rebet' : 'deal';
  if (!action) return;
  event.preventDefault();
  commit(reducers[action](state));
});

// El récord guardado se muestra desde el primer render.
saveProgress({ balance: saved.balance, lastBet: saved.lastBet, best });
view.render(state, best);
preloadCards(createDeck());
