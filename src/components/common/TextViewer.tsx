import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";

export const DEFAULT_LINE_LIMIT = 2000;
/** Lines added by each activation of "Show more". About 140 ms of layout at the measured rate. */
export const LINE_STEP = 5000;

interface TextViewerProps {
  text: string;
  /** Lines rendered before "Show all N lines". */
  lineLimit?: number;
  /** Accessible name of the scrollable region. */
  label?: string;
  className?: string;
}

/**
 * Text exactly as given, with a line-number gutter. The numbers are generated content, so
 * they can't be selected or copied.
 */
export function TextViewer({
  text,
  lineLimit = DEFAULT_LINE_LIMIT,
  label = "Text",
  className,
}: TextViewerProps) {
  const lines = useMemo(() => text.split("\n"), [text]);
  // Lines added beyond `lineLimit`; a different text starts again.
  const [extra, setExtra] = useState<{ text: string; lines: number }>({ text, lines: 0 });
  const shown = lineLimit + (extra.text === text ? extra.lines : 0);
  const visible = lines.slice(0, shown);
  const hidden = lines.length - visible.length;

  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cn(
        "max-h-[32rem] overflow-auto rounded-md font-mono text-xs leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      {visible.map((line, index) => (
        <pre
          key={index}
          data-line={index + 1}
          className="m-0 flex font-[inherit] before:inline-block before:w-10 before:shrink-0 before:pr-3 before:text-right before:text-syntax-line-number before:content-[attr(data-line)] before:select-none"
        >
          <span className="min-h-[1lh] min-w-0 flex-1 break-all whitespace-pre-wrap">{line}</span>
        </pre>
      ))}
      {hidden > 0 ? (
        <button
          type="button"
          onClick={() =>
            setExtra({ text, lines: (extra.text === text ? extra.lines : 0) + LINE_STEP })
          }
          className="ml-10 cursor-pointer rounded-xs py-1 text-xs text-link outline-none hover:text-link-hover focus-visible:ring-2 focus-visible:ring-ring"
        >
          {hidden > LINE_STEP
            ? `Show ${LINE_STEP} more lines (${hidden} left)`
            : `Show all ${lines.length} lines`}
        </button>
      ) : null}
    </div>
  );
}
