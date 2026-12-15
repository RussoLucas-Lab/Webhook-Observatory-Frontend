import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { useLocation, useNavigationType } from "react-router";

/**
 * What the shell does to its `main` area when the path changes (not the query, so filters, tabs and
 * the delivery sheet don't count): a new screen starts at the top, Back and Forward restore the
 * scroll position, and the focus moves to `main` unless the new screen already took it.
 * The first load changes nothing.
 */
export function useMainNavigation(main: RefObject<HTMLElement | null>) {
  const { pathname, key } = useLocation();
  const navigationType = useNavigationType();
  const positions = useRef(new Map<string, number>());
  const previousPath = useRef<string | null>(null);
  const currentKey = useRef(key);
  useLayoutEffect(() => {
    currentKey.current = key;
  }, [key]);

  // Keep the position of the entry on screen, to restore it on Back and Forward.
  useEffect(() => {
    const element = main.current;
    if (!element) return;
    const onScroll = () => positions.current.set(currentKey.current, element.scrollTop);
    element.addEventListener("scroll", onScroll, { passive: true });
    return () => element.removeEventListener("scroll", onScroll);
  }, [main]);

  useLayoutEffect(() => {
    const element = main.current;
    const changed = previousPath.current !== null && previousPath.current !== pathname;
    previousPath.current = pathname;
    if (!element || !changed) return;
    element.scrollTo({ top: navigationType === "POP" ? (positions.current.get(key) ?? 0) : 0 });
  }, [main, pathname, key, navigationType]);

  const focusedPath = useRef<string | null>(null);
  useEffect(() => {
    const element = main.current;
    const first = focusedPath.current === null;
    const changed = focusedPath.current !== pathname;
    focusedPath.current = pathname;
    if (!element || first || !changed) return;
    const active = document.activeElement;
    const taken =
      active instanceof HTMLElement &&
      active !== element &&
      (element.contains(active) || active.closest('[role="dialog"], [role="alertdialog"]'));
    if (!taken) element.focus({ preventScroll: true });
  }, [main, pathname]);
}
