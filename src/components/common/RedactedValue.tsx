import { cn } from "@/lib/utils";

interface RedactedValueProps {
  value?: string;
  className?: string;
}

export function RedactedValue({ value = "[REDACTED]", className }: RedactedValueProps) {
  return <span className={cn("font-mono text-xs text-fg-faint italic", className)}>{value}</span>;
}
