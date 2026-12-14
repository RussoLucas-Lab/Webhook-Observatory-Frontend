import { useEffect } from "react";
import { useBlocker } from "react-router";

/**
 * While `active`, keeps the user on the page: navigation inside the app is refused, and the
 * browser asks before a reload or closing the tab.
 */
export function useLeaveGuard(active: boolean) {
  const blocker = useBlocker(active);

  useEffect(() => {
    if (blocker.state === "blocked") blocker.reset();
  }, [blocker]);

  useEffect(() => {
    if (!active) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Older browsers only read this.
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [active]);
}
