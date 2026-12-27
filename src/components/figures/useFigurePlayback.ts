import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { advanceFigureTime, figureShouldRun } from './playback';

interface PlaybackOptions {
  containerRef: RefObject<HTMLElement | null>;
  durationMs: number;
  finalElapsedMs: number;
  enabled: boolean;
  onFrame: (elapsedMs: number) => void;
}

/** Owns time only; individual figures calculate their own events and geometry. */
export function useFigurePlayback({ containerRef, durationMs, finalElapsedMs, enabled, onFrame }: PlaybackOptions) {
  const elapsed = useRef(0);
  const previousMotion = useRef<boolean | null>(null);
  const render = useRef(onFrame);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => { render.current = onFrame; }, [onFrame]);

  // Reducing motion temporarily shows the final scene without losing a paused position.
  const redraw = useCallback(() => {
    render.current(previousMotion.current ? finalElapsedMs : elapsed.current);
  }, [finalElapsedMs]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = !('IntersectionObserver' in window);
    let frameId = 0;
    let lastTime: number | null = null;
    let active = false;
    let disposed = false;
    setRunning(false);

    function tick(now: number) {
      if (!active || disposed) return;
      if (lastTime !== null) elapsed.current = advanceFigureTime(elapsed.current, now - lastTime, durationMs);
      lastTime = now;
      redraw();
      if (active && !disposed) frameId = requestAnimationFrame(tick);
    }
    function sync() {
      if (disposed) return;
      const next = figureShouldRun({ visible, hidden: document.hidden, reducedMotion: motion.matches, enabled, paused });
      if (active !== next) {
        active = next;
        lastTime = null;
        if (active) frameId = requestAnimationFrame(tick);
        else cancelAnimationFrame(frameId);
        setRunning(active);
      }
      redraw();
    }
    function changeMotion() {
      if (!motion.matches && previousMotion.current && !paused) elapsed.current = 0;
      previousMotion.current = motion.matches;
      setReducedMotion(motion.matches);
      sync();
    }
    const observer = 'IntersectionObserver' in window
      ? new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }, { threshold: 0 })
      : null;
    observer?.observe(container);
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', changeMotion);
    changeMotion();
    return () => {
      disposed = true;
      active = false;
      cancelAnimationFrame(frameId);
      observer?.disconnect();
      document.removeEventListener('visibilitychange', sync);
      motion.removeEventListener('change', changeMotion);
    };
  }, [containerRef, durationMs, redraw, enabled, paused]);

  return {
    reducedMotion, running, redraw, paused,
    toggle: enabled && !reducedMotion ? () => setPaused(value => !value) : undefined,
  };
}
