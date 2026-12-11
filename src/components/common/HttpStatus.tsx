import { EMPTY_VALUE, httpStatusClass, type HttpStatusClass } from "@/lib/format";
import { cn } from "@/lib/utils";

const CLASS_COLOURS: Record<HttpStatusClass, string> = {
  "1xx": "text-fg-secondary",
  "2xx": "text-status-succeeded",
  "3xx": "text-fg-secondary",
  "4xx": "text-status-retry",
  "5xx": "text-status-dead",
  none: "text-fg-muted",
};

interface HttpStatusProps {
  code: number | null;
  className?: string;
}

export function HttpStatus({ code, className }: HttpStatusProps) {
  return (
    <span className={cn("font-mono text-xs", CLASS_COLOURS[httpStatusClass(code)], className)}>
      {code ?? EMPTY_VALUE}
    </span>
  );
}
