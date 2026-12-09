import { useEffect, useRef } from 'react';

/**
 * The 3D of the public site is made of CSS transforms only (`site.css` and `styles/cz-*.css`): no WebGL library, so the pages stay light, the
 * static HTML of the build already shows the scene, and the CSP (`script-src 'self'`) needs nothing more. The pointer only moves two
 * CSS variables, written on the element and never into React state, so a frame of tilt renders nothing. A finger does not hover:
 * on a touch screen `[data-tilt]` lets the scroll turn the scene instead, within `--cz-tilt-max` (`site.css`). Under
 * `prefers-reduced-motion` the scene stands still.
 */
export function useTilt<T extends HTMLElement>(maxDegrees = 8) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    element.setAttribute('data-tilt', '');
    element.style.setProperty('--cz-tilt-max', `${maxDegrees}deg`);
    let frame = 0;
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const box = element.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - 0.5;
      const y = (event.clientY - box.top) / box.height - 0.5;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        element.style.setProperty('--cz-tilt-x', `${(-y * maxDegrees).toFixed(2)}deg`);
        element.style.setProperty('--cz-tilt-y', `${(x * maxDegrees).toFixed(2)}deg`);
      });
    };
    const leave = () => {
      cancelAnimationFrame(frame);
      element.style.setProperty('--cz-tilt-x', '0deg');
      element.style.setProperty('--cz-tilt-y', '0deg');
    };
    element.addEventListener('pointermove', move);
    element.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(frame);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerleave', leave);
      element.removeAttribute('data-tilt');
    };
  }, [maxDegrees]);
  return ref;
}
