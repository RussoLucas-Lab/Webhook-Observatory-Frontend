/** One small form per filter, shown in the "+ Filter" popover. */
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EVENT_RANGES, EXTERNAL_ID_MAX, RANGE_LABELS, type EventsFilters } from "./filters";

interface SelectEditorProps {
  label: string;
  value: string | undefined;
  options: readonly { value: string; label: ReactNode }[];
  emptyText: string;
  onApply: (value: string) => void;
}

export function SelectEditor({ label, value, options, emptyText, onApply }: SelectEditorProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {options.length === 0 ? (
        <p className="text-fg-muted">{emptyText}</p>
      ) : (
        <Select value={value ?? ""} onValueChange={onApply}>
          <SelectTrigger id={id} size="sm" className="w-full">
            <SelectValue placeholder="Select…" />
          </SelectTrigger>
          <SelectContent position="popper">
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}

export function ExternalIdEditor({
  value,
  onApply,
}: {
  value: string | undefined;
  onApply: (value: string) => void;
}) {
  const id = useId();
  const [text, setText] = useState(value ?? "");

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = text.trim();
    if (trimmed) onApply(trimmed);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <Label htmlFor={id}>External id (exact match)</Label>
      <Input
        id={id}
        value={text}
        maxLength={EXTERNAL_ID_MAX + 2}
        onChange={(event) => setText(event.target.value)}
        className="h-8 font-mono"
        autoComplete="off"
        spellCheck={false}
      />
      <Button type="submit" size="sm" disabled={!text.trim()}>
        Apply
      </Button>
    </form>
  );
}

type TimeWindow = Pick<EventsFilters, "range" | "from" | "to">;

/** `datetime-local` values carry no zone; here they are read and written as UTC. */
const toInput = (iso: string | undefined) => iso?.slice(0, 16) ?? "";
const fromInput = (value: string) =>
  value ? new Date(`${value.slice(0, 16)}Z`).toISOString() : undefined;

export function TimeRangeEditor({
  value,
  onApply,
}: {
  value: TimeWindow;
  onApply: (window: TimeWindow) => void;
}) {
  const fromId = useId();
  const toId = useId();
  const errorId = useId();
  const [from, setFrom] = useState(toInput(value.from));
  const [to, setTo] = useState(toInput(value.to));
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    const window = { from: fromInput(from), to: fromInput(to) };
    if (!window.from && !window.to) setError("Enter a start or an end.");
    else if (window.from && window.to && window.from >= window.to) {
      setError("From must be earlier than to.");
    } else onApply(window);
  }

  const field = (id: string, label: string, text: string, set: (v: string) => void) => (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="datetime-local"
        value={text}
        onChange={(event) => {
          set(event.target.value);
          setError(null);
        }}
        aria-invalid={error !== null}
        aria-describedby={error ? errorId : undefined}
        className="h-8 font-mono"
      />
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        {EVENT_RANGES.map((range) => (
          <Button
            key={range}
            variant={value.range === range ? "secondary" : "ghost"}
            size="sm"
            className="justify-start"
            aria-pressed={value.range === range}
            onClick={() => onApply({ range })}
          >
            {RANGE_LABELS[range]}
          </Button>
        ))}
      </div>
      <form
        onSubmit={submit}
        noValidate
        className="flex flex-col gap-2 border-t border-border pt-3"
      >
        {field(fromId, "From (UTC)", from, setFrom)}
        {field(toId, "To (UTC)", to, setTo)}
        {error ? (
          <p id={errorId} role="alert" className="text-status-dead">
            {error}
          </p>
        ) : null}
        <Button type="submit" size="sm">
          Apply
        </Button>
      </form>
    </div>
  );
}
