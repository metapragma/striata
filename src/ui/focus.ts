import { type RefObject, useEffect, useRef } from "react";

/**
 * The question goes away after an answer, and a browser then moves the focus of
 * the keyboard to the start of the page. With this hook, the focus goes to
 * `target` when the page removes the element that has it.
 */
export function useFocusAfterRemoval(target: RefObject<HTMLElement | null>): void {
  const last = useRef<Element | null>(null);
  useEffect(() => {
    const remember = ({ target: element }: FocusEvent) => {
      last.current = element instanceof Element ? element : null;
    };
    document.addEventListener("focusin", remember);
    return () => document.removeEventListener("focusin", remember);
  }, []);
  // After each render, because each render can remove the element.
  useEffect(() => {
    if (last.current?.isConnected === false) {
      last.current = null;
      if (document.activeElement === document.body) {
        target.current?.focus({ preventScroll: true });
      }
    }
  });
}
