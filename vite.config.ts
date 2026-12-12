import { defineConfig } from 'vitest/config';

export default defineConfig(({ command, isPreview }) => ({
  // GitHub Pages sirve el juego en /blackjack/
  base: command === 'build' || isPreview ? '/blackjack/' : '/',
  test: {
    include: ['tests/**/*.spec.ts'],
  },
}));
