# Observable Plot

Verified 2026-12-20: `@observablehq/plot@0.6.19` renders headless (SVG). It brings d3 modules
with it (about 92 kB gzip in total).

```bash
docker compose run --rm web npm install -E @observablehq/plot@0.6.19
```

## Setup

```ts
import * as Plot from "@observablehq/plot";

const chart = Plot.plot({
  width, height,
  style: { background: "transparent", color: theme.text },
  marks: [Plot.lineY(series, { x: "year", y: "value", stroke: theme.accent }), Plot.ruleY([0])],
});
el.replaceChildren(chart);
```

## Gotchas (from hydroviewer)

- **Redraws are whole charts.** For anything that changes on pointer move (a hover highlight,
  a needle, a nearest-line label), draw it in your own SVG overlay on top of the chart and redraw
  only that (`mark()`), using the chart's scales (`chart.scale("x")`). Redraw the chart itself
  only when the data or size changes.
- **Plumes** (many faint member lines plus one highlighted): one `lineY` with `z` for the faint
  lines and a separate mark for the selected one.
- **Colours** from `theme.ts`; Plot's defaults otherwise leak in.
- **Interactive controls on a chart** (a draggable year needle) are ordinary DOM or SVG elements
  with `data-app` entities and keyboard support (`role="slider"`, arrow keys).
- Width: measure the container (`ResizeObserver`) and redraw on change; Plot does not resize itself.
