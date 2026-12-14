/** A header name, or another value to read or type exactly. */
export function HeaderChip({ children }: { children: string }) {
  return (
    <code className="rounded-sm border border-border bg-surface-raised px-1.5 py-0.5 font-mono text-xs break-all">
      {children}
    </code>
  );
}
