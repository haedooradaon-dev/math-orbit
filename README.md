# Math Orbit — Haedara Daon, Salamiyah

A small, production-derived React component that animates a three-ring skills orbit **without reading layout inside its animation loop**.

Live production version: [haedara-dev.vercel.app](https://haedara-dev.vercel.app)

## The problem

An orbit looks simple: rotate three rings, keep every label upright, and make nearby labels glow. The trap is how the glow is measured.

A common implementation writes new transforms and then calls `getBoundingClientRect()` for every chip. Because layout is dirty after those writes, each read can force the browser to calculate layout synchronously. Repeating that pattern inside `requestAnimationFrame` creates avoidable frame cost and jank, especially on slower phones.

## The solution

The engine separates **measurement** from **animation**:

1. Chip sizes and ring radii are measured only when they can change: engine start, container resize, and web-font arrival.
2. During animation, each chip centre is computed from its known angle and cached radius:

   ```text
   x = r · sin(θ)
   y = −r · cos(θ)
   ```

3. Chip-to-chip and pointer-to-chip distances are calculated from those centres and cached half-sizes.
4. The frame loop writes only transforms and CSS custom properties. It performs **no layout reads**.

The rings use different speeds, a slow phase wobble, and lerped speed changes so acceleration never makes a chip jump. Pointer proximity increases the glow and temporarily speeds the rings up; touch-and-hold provides the same speed-up on touch devices.

## Measured result

Measured on the production portfolio under 4× mobile CPU throttling:

| Version | Animation frame cost |
| --- | ---: |
| Layout-reading implementation | 1.458 ms/frame |
| Mathematical implementation | **0.204 ms/frame** |

That is roughly a **7.1× reduction** in measured frame cost for the orbit update.

## Accessibility

- The animated stage is decorative and hidden from assistive technology.
- The same skills appear immediately below it as a calm, grouped list for screen readers and print.
- A 44px pause/resume button gives visitors direct control.
- `prefers-reduced-motion` disables the animation.
- The loop stops when the orbit leaves the viewport.

## Run locally

```bash
npm install
npm run dev
```

Build and type-check:

```bash
npm run build
npm run typecheck
```

## Structure

```text
src/
  App.tsx          Demo page and measured-result summary
  MathOrbit.tsx    Orbit markup, pause control, accessible list
  useOrbit.ts      Visibility, pointer, touch, and engine lifecycle
  orbitEngine.ts   Layout-free animation and glow mathematics
  styles.css       Responsive orbit geometry and presentation
```

## Design notes

- The engine finds chips through `data-orbit-*` attributes, so markup can be server-rendered or produced by another framework.
- Ring radii are measured geometrically rather than parsed from CSS `calc()` values. This keeps the glow mathematics correct with fluid responsive radii.
- Counter-rotation keeps labels upright, which also means their measured width and height remain their true layout sizes at measurement time.
- Glow is directional: it appears from the side of the approaching chip or pointer.

## License

MIT — see [LICENSE](LICENSE).
