/**
 * A small orbit engine whose animation loop performs no layout reads.
 *
 * The expensive pattern this replaces is:
 *
 *   write transforms -> getBoundingClientRect() for every chip -> repeat
 *
 * Reading geometry after writing transforms forces the browser to perform
 * synchronous layout. This engine measures chip sizes and ring radii only
 * when they can change (start, resize, and font arrival), then computes
 * every chip centre from the angle and radius it already knows:
 *
 *   x = r * sin(theta)
 *   y = -r * cos(theta)
 *
 * The requestAnimationFrame loop therefore writes transforms and CSS
 * custom properties only. It never asks the browser where anything is.
 */

export interface OrbitRingMotion {
  /** Base angular speed in degrees per second. Negative means reverse. */
  speed: number;
  /** Starting phase offset in degrees. */
  offset: number;
  /** Slow phase wobble amplitude in degrees. */
  wobble?: number;
}

export interface OrbitPointer {
  /** Pointer position relative to the orbit centre, in CSS pixels. */
  x: number;
  y: number;
}

export interface OrbitEngineOptions {
  rings: OrbitRingMotion[];
  /** Whether the rings should temporarily move at the fast speed. */
  isFast?: () => boolean;
  /** Current pointer position, or null when the pointer is away. */
  getPointer?: () => OrbitPointer | null;
  /** Edge-to-edge distance at which chip-to-chip glow reaches zero. */
  glowThresholdPx?: number;
  /** Edge-to-pointer distance at which pointer glow reaches zero. */
  pointerGlowRadiusPx?: number;
  /** Shared fast-mode speed in degrees per second. */
  fastSpeed?: number;
}

export interface OrbitEngine {
  start: () => void;
  stop: () => void;
  destroy: () => void;
}

interface ChipGeometry {
  halfWidth: number;
  halfHeight: number;
}

interface Glow {
  x: number;
  y: number;
  strength: number;
}

const DEFAULT_GLOW_THRESHOLD_PX = 28;
const DEFAULT_POINTER_GLOW_RADIUS_PX = 120;
const DEFAULT_FAST_SPEED = 30;

function speedAt(base: number, elapsed: number, ring: number): number {
  // Two incommensurate sine waves give each ring a slow, non-repeating
  // breathing rhythm. The amplitude is deliberately smaller than every
  // base speed, so no ring changes direction or stalls.
  const phase = ring * 1.37;
  return (
    base +
    0.9 * Math.sin((2 * Math.PI * elapsed) / (43 + ring * 7) + phase) +
    0.55 * Math.sin((2 * Math.PI * elapsed) / (27 + ring * 5) + phase * 2.1)
  );
}

function edgeGap(
  a: { x: number; y: number },
  aHalf: ChipGeometry,
  b: { x: number; y: number },
  bHalf: ChipGeometry,
): number {
  const gapX = Math.max(
    0,
    Math.abs(a.x - b.x) - (aHalf.halfWidth + bHalf.halfWidth),
  );
  const gapY = Math.max(
    0,
    Math.abs(a.y - b.y) - (aHalf.halfHeight + bHalf.halfHeight),
  );
  return Math.hypot(gapX, gapY);
}

export function createOrbitEngine(
  container: HTMLElement,
  options: OrbitEngineOptions,
): OrbitEngine {
  const ringElements = [
    ...container.querySelectorAll<HTMLElement>("[data-orbit-ring]"),
  ];
  const wraps = ringElements.map((ring) => [
    ...ring.querySelectorAll<HTMLElement>("[data-orbit-wrap]"),
  ]);
  const counters = ringElements.map((ring) => [
    ...ring.querySelectorAll<HTMLElement>("[data-orbit-counter]"),
  ]);
  const labels = ringElements.map((ring) => [
    ...ring.querySelectorAll<HTMLElement>("[data-orbit-label]"),
  ]);

  const glowThreshold =
    options.glowThresholdPx ?? DEFAULT_GLOW_THRESHOLD_PX;
  const pointerGlowRadius =
    options.pointerGlowRadiusPx ?? DEFAULT_POINTER_GLOW_RADIUS_PX;
  const fastSpeed = options.fastSpeed ?? DEFAULT_FAST_SPEED;

  const state = {
    angles: options.rings.map(() => 0),
    speeds: options.rings.map((ring) => ring.speed),
    elapsed: 0,
    wobblePhase: 0,
    lastFrame: 0,
    raf: 0,
    running: false,
  };

  // Geometry cache. This is the only geometry the frame loop uses.
  // It is refreshed outside the loop, when sizes can actually change.
  const geometry = {
    radii: options.rings.map(() => 0),
    chips: [] as ChipGeometry[],
  };

  const measure = () => {
    const stage = container.getBoundingClientRect();
    const centreX = stage.left + stage.width / 2;
    const centreY = stage.top + stage.height / 2;
    const chips: ChipGeometry[] = [];
    const radii: number[] = [];

    labels.forEach((ringLabels) => {
      ringLabels.forEach((label) => {
        const rect = label.getBoundingClientRect();
        chips.push({ halfWidth: rect.width / 2, halfHeight: rect.height / 2 });
      });

      const first = ringLabels[0];
      if (!first) {
        radii.push(0);
        return;
      }
      const rect = first.getBoundingClientRect();
      radii.push(
        Math.hypot(
          rect.left + rect.width / 2 - centreX,
          rect.top + rect.height / 2 - centreY,
        ),
      );
    });

    geometry.radii = radii;
    geometry.chips = chips;
  };

  const resizeObserver =
    typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(() => measure());
  resizeObserver?.observe(container);

  let fontsCancelled = false;
  void document.fonts?.ready.then(() => {
    if (!fontsCancelled) measure();
  });

  const ringAngles = (): number[] => {
    return options.rings.map((ring, index) => {
      const amplitude = ring.wobble ?? 0;
      const direction = index % 2 === 0 ? 1 : -1;
      return state.angles[index] + amplitude * direction * Math.sin(state.wobblePhase);
    });
  };

  const applyTransforms = (angles: number[]) => {
    wraps.forEach((ringWraps, ringIndex) => {
      const count = ringWraps.length;
      ringWraps.forEach((wrap, chipIndex) => {
        const angle =
          options.rings[ringIndex].offset +
          (chipIndex * 360) / count +
          angles[ringIndex];
        wrap.style.transform = `rotate(${angle}deg)`;
        const counter = counters[ringIndex][chipIndex];
        if (counter) counter.style.transform = `rotate(${-angle}deg)`;
      });
    });
  };

  const chipCentres = (angles: number[]) => {
    const centres: { x: number; y: number; ring: number }[] = [];
    wraps.forEach((ringWraps, ringIndex) => {
      const count = ringWraps.length;
      ringWraps.forEach((_, chipIndex) => {
        const degrees =
          options.rings[ringIndex].offset +
          (chipIndex * 360) / count +
          angles[ringIndex];
        const radians = (degrees * Math.PI) / 180;
        centres.push({
          x: geometry.radii[ringIndex] * Math.sin(radians),
          y: -geometry.radii[ringIndex] * Math.cos(radians),
          ring: ringIndex,
        });
      });
    });
    return centres;
  };

  const keepStrongest = (map: Map<number, Glow>, index: number, glow: Glow) => {
    const previous = map.get(index);
    if (!previous || glow.strength > previous.strength) map.set(index, glow);
  };

  const updateGlow = (angles: number[]) => {
    const centres = chipCentres(angles);
    const glows = new Map<number, Glow>();

    // Chip-to-chip proximity: only a chip on a higher ring receives the
    // glow, preserving the layered look of the production orbit.
    centres.forEach((lower, lowerIndex) => {
      centres.forEach((upper, upperIndex) => {
        if (upper.ring <= lower.ring) return;
        const gap = edgeGap(
          lower,
          geometry.chips[lowerIndex],
          upper,
          geometry.chips[upperIndex],
        );
        if (gap >= glowThreshold) return;
        const strength = 0.85 * Math.sqrt(1 - gap / glowThreshold);
        const dx = lower.x - upper.x;
        const dy = lower.y - upper.y;
        const horizontal = Math.abs(dx) > Math.abs(dy);
        keepStrongest(glows, upperIndex, {
          x: horizontal ? (dx < 0 ? 28 : -28) : 0,
          y: horizontal ? 0 : dy < 0 ? 28 : -28,
          strength,
        });
      });
    });

    // Pointer proximity uses the same cached chip sizes and computed
    // centres. The pointer coordinates arrive through an event handler;
    // the frame loop still performs no layout reads.
    const pointer = options.getPointer?.() ?? null;
    if (pointer) {
      centres.forEach((centre, index) => {
        const half = geometry.chips[index];
        const gapX = Math.max(0, Math.abs(pointer.x - centre.x) - half.halfWidth);
        const gapY = Math.max(0, Math.abs(pointer.y - centre.y) - half.halfHeight);
        const gap = Math.hypot(gapX, gapY);
        if (gap >= pointerGlowRadius) return;
        const strength = 0.9 * Math.sqrt(1 - gap / pointerGlowRadius);
        const dx = pointer.x - centre.x;
        const dy = pointer.y - centre.y;
        const horizontal = Math.abs(dx) > Math.abs(dy);
        keepStrongest(glows, index, {
          x: horizontal ? (dx < 0 ? 24 : -24) : 0,
          y: horizontal ? 0 : dy < 0 ? 24 : -24,
          strength,
        });
      });
    }

    let flatIndex = 0;
    labels.forEach((ringLabels) => {
      ringLabels.forEach((label) => {
        const glow = glows.get(flatIndex);
        label.style.setProperty("--glow-x", `${glow?.x ?? 0}px`);
        label.style.setProperty("--glow-y", `${glow?.y ?? 0}px`);
        label.style.setProperty("--glow-a", (glow?.strength ?? 0).toFixed(3));
        flatIndex += 1;
      });
    });
  };

  const tick = (now: number) => {
    const dt = Math.min(0.1, (now - state.lastFrame) / 1000);
    state.lastFrame = now;
    state.elapsed += dt;

    const fast = options.isFast?.() ?? false;
    const blend = Math.min(1, dt * 3);
    options.rings.forEach((ring, index) => {
      const target = fast ? fastSpeed : speedAt(ring.speed, state.elapsed, index);
      state.speeds[index] += (target - state.speeds[index]) * blend;
      state.angles[index] =
        (state.angles[index] + state.speeds[index] * dt) % 360;
    });

    const wobblePeriod =
      30 * (1 + 0.25 * Math.sin((2 * Math.PI * state.elapsed) / 61 + 0.4));
    state.wobblePhase += dt * ((2 * Math.PI) / wobblePeriod);

    const angles = ringAngles();
    applyTransforms(angles);
    updateGlow(angles);
    state.raf = requestAnimationFrame(tick);
  };

  return {
    start() {
      if (state.running) return;
      state.running = true;
      measure();
      state.lastFrame = performance.now();
      state.raf = requestAnimationFrame(tick);
    },
    stop() {
      state.running = false;
      cancelAnimationFrame(state.raf);
    },
    destroy() {
      state.running = false;
      cancelAnimationFrame(state.raf);
      fontsCancelled = true;
      resizeObserver?.disconnect();
    },
  };
}
