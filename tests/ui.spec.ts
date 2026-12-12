// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import html from '../index.html?raw';

function mount() {
  const body = html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>'));
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/, '');
}

const $ = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const button = (action: string) => $<HTMLButtonElement>(`[data-action="${action}"]`);

describe('UI', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.resetModules();
    localStorage.clear();
    mount();
    await import('../src/main');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('empieza en apuestas con $1,000 y Repartir deshabilitado', () => {
    expect($('[data-ref="balance"]').textContent).toBe('$1,000');
    expect(button('deal').hidden).toBe(false);
    expect(button('deal').disabled).toBe(true);
    expect(button('hit').hidden).toBe(true);
    expect(document.querySelectorAll('.chip')).toHaveLength(5);
  });

  it('apuesta con fichas, reparte y guarda el saldo', () => {
    $<HTMLButtonElement>('.chip--25').click();
    $<HTMLButtonElement>('.chip--25').click();
    expect($('[data-ref="bet"]').textContent).toBe('$50');
    expect($('[data-ref="balance"]').textContent).toBe('$950');

    button('deal').click();
    vi.runAllTimers();

    expect($('[data-ref="player-hand"]').children).toHaveLength(2);
    expect($('[data-ref="dealer-hand"]').children).toHaveLength(2);
    expect($('[data-ref="message"]').textContent).not.toBe('');
    const saved = JSON.parse(localStorage.getItem('higueradev.blackjack.v1')!);
    expect(saved.lastBet).toBe(50);
  });

  it('juega con el teclado', () => {
    $<HTMLButtonElement>('.chip--100').click();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    vi.runAllTimers();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 's', bubbles: true }));
    vi.runAllTimers();
    expect(button('rebet').hidden).toBe(false);
    expect(document.querySelector('.card.is-facedown')).toBeNull();
  });
});
