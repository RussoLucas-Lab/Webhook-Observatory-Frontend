import { isRedacted } from "@/lib/format";
import { cn } from "@/lib/utils";
import { RedactedValue } from "./RedactedValue";

interface KeyValueTableProps {
  /** Headers or query params; array values get one row each. */
  entries: Record<string, string | string[]>;
  emptyLabel?: string;
  className?: string;
}

export function KeyValueTable({ entries, emptyLabel = "None", className }: KeyValueTableProps) {
  const rows = Object.entries(entries).flatMap(([key, value]) =>
    [value].flat().map((item, index) => ({ key, value: item, id: `${key}:${index}` })),
  );

  if (rows.length === 0) {
    return <p className={cn("text-fg-faint", className)}>{emptyLabel}</p>;
  }

  return (
    <table className={cn("w-full border-collapse font-mono text-xs", className)}>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id} className="border-b border-border-subtle last:border-b-0">
            <th scope="row" className="w-1/3 py-1.5 pr-3 text-left align-top font-normal text-link">
              {row.key}
            </th>
            <td className="py-1.5 align-top break-all whitespace-pre-wrap text-fg-secondary">
              {isRedacted(row.value) ? <RedactedValue value={row.value} /> : row.value}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
