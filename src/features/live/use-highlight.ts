import { useEffect, useRef, useState } from "react";

export const HIGHLIGHT_MS = 2500;

/** Ids added by polls, each batch forgotten after the highlight period. */
export function useHighlight(added: readonly string[]): ReadonlySet<string> {
  const [highlighted, setHighlighted] = useState<ReadonlySet<string>>(new Set());
  const [seen, setSeen] = useState(added);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  if (seen !== added) {
    setSeen(added);
    if (added.length > 0) setHighlighted(new Set([...highlighted, ...added]));
  }

  useEffect(() => {
    if (added.length === 0) return;
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      setHighlighted((current) => new Set([...current].filter((id) => !added.includes(id))));
    }, HIGHLIGHT_MS);
    timers.current.add(timer);
  }, [added]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  return highlighted;
}
