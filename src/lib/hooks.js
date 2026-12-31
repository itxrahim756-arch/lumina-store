import { useEffect, useRef } from 'react';

export function useLockBodyScroll(locked) {
  useEffect(() => {
    if (!locked) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [locked]);
}

/**
 * Backdrop-click dismissal that only reacts when the whole gesture — press,
 * release and click — happens on the backdrop's own content area. This stops
 * a press on a scrollable overlay's scrollbar, a drag that starts on the
 * backdrop and ends inside the dialog, or a stray click-through mouse-down
 * from a native dialog from dismissing the dialog while the user is only
 * scrolling or filling it in.
 *
 * Spread the returned props onto the backdrop element(s). When the backdrop
 * is nested (overlay + centred wrapper), call the hook once per element.
 */
export function isBackdropPress(event) {
  const el = event?.currentTarget;
  if (!el || event.target !== el) return false;
  const rect = el.getBoundingClientRect();
  // A press on the element's own scrollbar targets the scrollable element
  // itself and looks like a backdrop press. The scrollbar gutters sit outside
  // the client area (clientWidth/clientHeight exclude them), so ignore any
  // press that lands there. The rect check keeps this correct while scrolled.
  return (
    event.clientX >= rect.left &&
    event.clientX <= rect.left + el.clientWidth &&
    event.clientY >= rect.top &&
    event.clientY <= rect.top + el.clientHeight
  );
}

export function useBackdropDismiss(enabled, onDismiss) {
  const pressRef = useRef({ down: false, up: false });
  return {
    onMouseDown: (event) => {
      pressRef.current = { down: enabled && isBackdropPress(event), up: false };
    },
    onMouseUp: (event) => {
      pressRef.current.up = enabled && isBackdropPress(event);
    },
    onClick: (event) => {
      const { down, up } = pressRef.current;
      pressRef.current = { down: false, up: false };
      if (enabled && down && up && isBackdropPress(event)) onDismiss?.();
    },
  };
}

export function useEscapeKey(active, onEscape) {
  useEffect(() => {
    if (!active) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onEscape?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [active, onEscape]);
}
