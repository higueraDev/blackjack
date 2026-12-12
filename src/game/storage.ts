import { RULES } from './engine';

const KEY = 'higueradev.blackjack.v1';

export interface SavedProgress {
  balance: number;
  lastBet: number;
  best: number;
}

export function loadProgress(storage: Storage | undefined = globalThis.localStorage): SavedProgress {
  const fallback = { balance: RULES.startingBalance, lastBet: 0, best: RULES.startingBalance };
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return fallback;
    const data = JSON.parse(raw) as Partial<SavedProgress>;
    const valid = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;
    return {
      balance: valid(data.balance) ? data.balance : fallback.balance,
      lastBet: valid(data.lastBet) ? data.lastBet : 0,
      best: valid(data.best) ? data.best : fallback.best,
    };
  } catch {
    return fallback;
  }
}

export function saveProgress(progress: SavedProgress, storage: Storage | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(KEY, JSON.stringify(progress));
  } catch {
    // Modo privado o almacenamiento lleno: el juego sigue sin guardar.
  }
}
