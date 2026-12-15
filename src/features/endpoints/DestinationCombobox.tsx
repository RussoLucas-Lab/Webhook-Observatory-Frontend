import { useEffect, useId, useState, type KeyboardEvent, type Ref } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { Link } from "react-router";
import { isApiError } from "@/api/errors";
import { useProjectDestinations } from "@/api/hooks/use-resource-index";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useReadOnly } from "@/features/session/session-store";
import { WriteButton } from "@/features/session/write-access";
import { cn } from "@/lib/utils";

interface ListProps {
  projectId: string;
  /** Destinations that can't be chosen: linked, or being linked. */
  excluded: ReadonlySet<string>;
  onChoose: (destinationId: string) => void;
}

/** The content of the popover: mounted only while open, so the list is requested then. */
function Options({ projectId, excluded, onChoose }: ListProps) {
  const destinations = useProjectDestinations(projectId, { fresh: true });
  const [text, setText] = useState("");
  const [active, setActive] = useState(-1);
  const listId = useId();

  const all = destinations.data;
  const available = (all ?? []).filter((item) => !excluded.has(item.id));
  const wanted = text.trim().toLowerCase();
  const options = available.filter((item) => item.name.toLowerCase().includes(wanted));
  const current = options[Math.min(active, options.length - 1)];
  const activeId = current ? `${listId}-${current.id}` : undefined;

  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView?.({ block: "nearest" });
  }, [activeId]);

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((index) => {
        if (options.length === 0) return -1;
        const from = Math.min(index, options.length - 1);
        if (from < 0) return step === 1 ? 0 : options.length - 1;
        return (from + step + options.length) % options.length;
      });
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (current) onChoose(current.id);
    }
  }

  function status() {
    if (!all) {
      if (!destinations.isError) return <p role="status">Loading destinations…</p>;
      const { error } = destinations;
      return (
        <div role="alert" className="flex flex-col items-start gap-1">
          <p>{isApiError(error) ? error.detail : error.message}</p>
          <Button variant="outline" size="sm" onClick={() => void destinations.refetch()}>
            Retry
          </Button>
        </div>
      );
    }
    if (all.length === 0) {
      return (
        <p role="status">
          This project has no destinations.{" "}
          <Link to={`/projects/${projectId}?tab=destinations`} className="underline">
            See its destinations
          </Link>
        </p>
      );
    }
    if (available.length === 0) return <p role="status">All destinations are linked already.</p>;
    if (options.length === 0) return <p role="status">No destination matches.</p>;
    return null;
  }

  const message = status();
  return (
    <>
      <Input
        role="combobox"
        aria-label="Filter destinations"
        aria-expanded={options.length > 0}
        aria-controls={listId}
        aria-activedescendant={activeId}
        aria-autocomplete="list"
        autoComplete="off"
        spellCheck={false}
        placeholder="Filter by name"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setActive(-1);
        }}
        onKeyDown={onKeyDown}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label="Destinations"
        className="max-h-56 overflow-y-auto empty:hidden"
      >
        {options.map((option) => (
          <li
            key={option.id}
            id={`${listId}-${option.id}`}
            role="option"
            aria-selected={option.id === current?.id}
            // The focus stays in the input.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onChoose(option.id)}
            className={cn(
              "flex cursor-pointer items-center justify-between gap-2 rounded-sm px-2 py-1.5 hover:bg-surface-hover",
              option.id === current?.id && "bg-surface-selected",
            )}
          >
            <span className="min-w-0 truncate">{option.name}</span>
            {option.status === "disabled" ? (
              <StatusBadge kind="destination" value={option.status} />
            ) : null}
          </li>
        ))}
      </ul>
      {message ? <div className="px-2 py-1 text-xs text-fg-muted">{message}</div> : null}
    </>
  );
}

/** "Link destination": the project's destinations, filtered by name (ARIA combobox). */
export function DestinationCombobox({
  ref,
  onChoose,
  ...props
}: ListProps & { ref?: Ref<HTMLButtonElement> }) {
  const [open, setOpen] = useState(false);
  const readOnly = useReadOnly();
  const trigger = (
    <WriteButton
      ref={ref}
      variant="outline"
      size="sm"
      className="rounded-full border-dashed text-fg-muted"
    >
      <Plus aria-hidden="true" />
      Link destination
      <ChevronDown aria-hidden="true" />
    </WriteButton>
  );
  // No popover: nothing could be chosen in it.
  if (readOnly) return trigger;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align="start" aria-label="Link destination" className="gap-2 p-2">
        <Options
          {...props}
          onChoose={(id) => {
            setOpen(false);
            onChoose(id);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
