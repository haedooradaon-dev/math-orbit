import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  createOrbitEngine,
  type OrbitEngine,
  type OrbitPointer,
  type OrbitRingMotion,
} from "./orbitEngine";

export function useOrbit(rings: OrbitRingMotion[], paused: boolean) {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<OrbitEngine | null>(null);
  const fastRef = useRef(false);
  const pointerRef = useRef<OrbitPointer | null>(null);
  const pressTimerRef = useRef<number | null>(null);
  const [inView, setInView] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.15 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const engine = createOrbitEngine(element, {
      rings,
      isFast: () => fastRef.current,
      getPointer: () => pointerRef.current,
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [rings]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (inView && !paused && !reducedMotion) engine.start();
    else engine.stop();
  }, [inView, paused, reducedMotion]);

  const updatePointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    const element = containerRef.current;
    if (!element) return;
    // Pointer events may read layout; the animation loop never does.
    const rect = element.getBoundingClientRect();
    const x = event.clientX - (rect.left + rect.width / 2);
    const y = event.clientY - (rect.top + rect.height / 2);
    pointerRef.current = { x, y };
    if (event.pointerType === "mouse") {
      fastRef.current = Math.hypot(x, y) < rect.width / 2 + 80;
    }
  };

  const clearPointer = () => {
    pointerRef.current = null;
    fastRef.current = false;
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    updatePointer(event);
    if (event.pointerType === "mouse") return;
    pressTimerRef.current = window.setTimeout(() => {
      fastRef.current = true;
    }, 400);
  };

  const onPointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse") {
      clearPointer();
      return;
    }
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    fastRef.current = false;
    pointerRef.current = null;
  };

  return {
    containerRef,
    reducedMotion,
    handlers: {
      onPointerMove: updatePointer,
      onPointerDown,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onPointerLeave: clearPointer,
    },
  };
}
