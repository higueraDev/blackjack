# Blackjack

Blackjack en TypeScript, sin framework: un motor de juego puro y tipado, con tests, y una UI accesible y responsive encima.

**Jugar:** https://higueradev.github.io/blackjack/

## Qué tiene

- **Reglas reales:** reparto inicial de 2 cartas, carta oculta del crupier, As que vale 1 u 11, blackjack natural que paga 3:2, el crupier se planta en 17 (también en 17 suave). Zapato de 4 mazos con barajado Fisher-Yates.
- **Fichas y apuestas:** fichas de $10 a $500, apuesta de $10 a $500, doblar con dos cartas, repetir la última apuesta y recarga de fichas cuando te quedas sin saldo. El saldo y el récord se guardan en el navegador.
- **UI:** mesa de fieltro, cartas animadas al repartir y al voltear, responsive, accesible (lector de pantalla y foco visible), respeta `prefers-reduced-motion`.
- **Teclado:** `Enter` reparte o repite la apuesta, `H` pide, `S` se planta, `D` dobla.

## Stack

TypeScript · Vite · Vitest (unit y jsdom) · Playwright (e2e en escritorio y móvil) · GitHub Actions → GitHub Pages.

```
src/
  game/      motor puro: cartas, puntaje de la mano, estado del juego, guardado
  ui/        render del DOM, mensajes y formato de dinero
  main.ts    conecta el motor con la UI y el teclado
tests/       unit tests del motor y smoke test de la UI
e2e/         ronda completa en Chromium (escritorio y móvil)
```

El motor no toca el DOM: cada acción (`placeBet`, `deal`, `hit`, `stand`, `double`…) recibe un estado y regresa uno nuevo, así que las reglas se prueban con zapatos preparados.

## Desarrollo

```bash
npm install
npm run dev        # servidor local
npm test           # unit tests
npm run e2e        # e2e (requiere: npx playwright install chromium)
npm run build      # typecheck + build en dist/
```

Cada push a `master` corre los tests y publica el build en la rama `gh-pages`, que es la que sirve GitHub Pages.
