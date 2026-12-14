import { useId, useState, type FormEvent } from "react";
import { ChevronDown } from "lucide-react";
import {
  useDestinationName,
  useDestinationOptions,
  useResourceIndex,
} from "@/api/hooks/use-resource-index";
import { FilterBar } from "@/components/common/FilterBar";
import { FilterChip } from "@/components/common/FilterChip";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { shortId } from "@/lib/format";
import { getStatusMeta } from "@/lib/status";
import { isUuid } from "@/lib/utils";
import type { DeliveriesFilters } from "./filters";

interface DeliveriesFilterBarProps {
  filters: DeliveriesFilters;
  onChange: (filters: DeliveriesFilters) => void;
  onClearAll: () => void;
}

function DestinationMenu({ onSelect }: { onSelect: (id: string) => void }) {
  const index = useResourceIndex();
  const destinations = useDestinationOptions();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="text-fg-muted">
          Destination
          <ChevronDown aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-72 w-64">
        {destinations.length === 0 ? (
          <p className="px-2 py-1.5 text-xs text-fg-muted">
            {index.isLoading ? "Loading destinations…" : "No destinations available."}
          </p>
        ) : (
          destinations.map((destination) => (
            <DropdownMenuItem key={destination.id} onSelect={() => onSelect(destination.id)}>
              <span className="min-w-0 flex-1 truncate">
                {destination.name}
                {destination.status === "disabled"
                  ? ` (${getStatusMeta("destination", destination.status).label.toLowerCase()})`
                  : null}
              </span>
              {/* Destination names are only unique within a project. */}
              <span className="max-w-24 truncate text-xs text-fg-muted">
                {index.projects.get(destination.projectId)}
              </span>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The API matches the event id exactly, so only a full UUID is accepted. */
function EventIdInput({ onApply }: { onApply: (id: string) => void }) {
  const [text, setText] = useState("");
  const [invalid, setInvalid] = useState(false);
  const errorId = useId();

  function submit(event: FormEvent) {
    event.preventDefault();
    const value = text.trim();
    if (!value) return;
    if (!isUuid(value)) {
      setInvalid(true);
      return;
    }
    setText("");
    setInvalid(false);
    onApply(value);
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-1.5">
      <Input
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setInvalid(false);
        }}
        aria-label="Event id"
        aria-invalid={invalid}
        aria-describedby={invalid ? errorId : undefined}
        placeholder="event id…"
        autoComplete="off"
        spellCheck={false}
        className="h-8 w-72 max-w-full font-mono text-xs"
      />
      {invalid ? (
        <p id={errorId} role="alert" className="text-xs text-status-dead">
          Enter the full event id.
        </p>
      ) : null}
    </form>
  );
}

export function DeliveriesFilterBar({ filters, onChange, onClearAll }: DeliveriesFilterBarProps) {
  const destination = useDestinationName(filters.destinationId ?? "");

  function remove(key: keyof DeliveriesFilters) {
    const next = { ...filters };
    delete next[key];
    onChange(next);
  }

  return (
    <FilterBar
      onClearAll={onClearAll}
      leading={
        <>
          <DestinationMenu onSelect={(destinationId) => onChange({ ...filters, destinationId })} />
          <EventIdInput onApply={(eventId) => onChange({ ...filters, eventId })} />
        </>
      }
    >
      {filters.destinationId ? (
        <FilterChip
          label="destination"
          value={destination.label}
          onRemove={() => remove("destinationId")}
        />
      ) : null}
      {filters.eventId ? (
        <FilterChip
          label="event"
          value={shortId(filters.eventId)}
          mono
          onRemove={() => remove("eventId")}
        />
      ) : null}
    </FilterBar>
  );
}
