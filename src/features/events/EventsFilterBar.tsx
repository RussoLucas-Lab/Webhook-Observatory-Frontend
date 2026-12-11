import { useRef, useState } from "react";
import { Plus } from "lucide-react";
import {
  useEndpointName,
  useEndpointOptions,
  useProjectName,
  useProjectOptions,
  useResourceIndex,
} from "@/api/hooks/use-resource-index";
import { FilterBar } from "@/components/common/FilterBar";
import { FilterChip } from "@/components/common/FilterChip";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { Toggle } from "@/components/ui/toggle";
import { EVENT_STATUSES, getStatusMeta, type OverallDeliveryStatus } from "@/lib/status";
import { ExternalIdEditor, SelectEditor, TimeRangeEditor } from "./filter-editors";
import { rangeChipValue, withProject, type EventsFilters } from "./filters";

const EDITORS = {
  project: "Project",
  endpoint: "Endpoint",
  time: "Time range",
  externalId: "External id",
  status: "Delivery status",
} as const;

type Editor = keyof typeof EDITORS;

const STATUS_OPTIONS = EVENT_STATUSES.map((status) => ({
  value: status,
  label: <StatusBadge kind="event" value={status} />,
}));

interface EventsFilterBarProps {
  filters: EventsFilters;
  onChange: (filters: EventsFilters) => void;
  onClearAll: () => void;
}

export function EventsFilterBar({ filters, onChange, onClearAll }: EventsFilterBarProps) {
  const [editor, setEditor] = useState<Editor | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const index = useResourceIndex();
  const projects = useProjectOptions();
  const endpoints = useEndpointOptions(filters.projectId);
  const project = useProjectName(filters.projectId ?? "");
  const endpoint = useEndpointName(filters.endpointId ?? "");
  const range = rangeChipValue(filters);

  function apply(next: EventsFilters) {
    onChange(next);
    setEditor(null);
  }

  function remove(...keys: (keyof EventsFilters)[]) {
    const next = { ...filters };
    for (const key of keys) delete next[key];
    onChange(next);
  }

  function renderEditor(name: Editor) {
    switch (name) {
      case "project":
        return (
          <SelectEditor
            label="Project"
            value={filters.projectId}
            options={projects.map(({ id, name }) => ({ value: id, label: name }))}
            emptyText={index.isLoading ? "Loading projects…" : "No projects available."}
            onApply={(id) => apply(withProject(filters, id, index.endpoints))}
          />
        );
      case "endpoint":
        return (
          <SelectEditor
            label="Endpoint"
            value={filters.endpointId}
            options={endpoints.map(({ id, name, status }) => ({
              value: id,
              label:
                status === "active"
                  ? name
                  : `${name} (${getStatusMeta("endpoint", status).label.toLowerCase()})`,
            }))}
            emptyText={index.isLoading ? "Loading endpoints…" : "No endpoints available."}
            onApply={(id) => apply({ ...filters, endpointId: id })}
          />
        );
      case "time":
        return (
          <TimeRangeEditor
            value={filters}
            onApply={(window) =>
              apply({ ...filters, range: undefined, from: undefined, to: undefined, ...window })
            }
          />
        );
      case "externalId":
        return (
          <ExternalIdEditor
            value={filters.externalEventId}
            onApply={(externalEventId) => apply({ ...filters, externalEventId })}
          />
        );
      case "status":
        return (
          <SelectEditor
            label="Delivery status"
            value={filters.deliveryStatus}
            options={STATUS_OPTIONS}
            emptyText=""
            onApply={(status) =>
              apply({ ...filters, deliveryStatus: status as OverallDeliveryStatus })
            }
          />
        );
    }
  }

  const leading = (
    <>
      <Popover open={editor !== null} onOpenChange={(open) => !open && setEditor(null)}>
        <DropdownMenu>
          <PopoverAnchor asChild>
            <span>
              <DropdownMenuTrigger asChild>
                <Button ref={trigger} variant="outline" size="sm" className="text-fg-muted">
                  <Plus aria-hidden="true" />
                  Filter
                </Button>
              </DropdownMenuTrigger>
            </span>
          </PopoverAnchor>
          {/* Focus belongs to the editor that is about to open, not back on the trigger. */}
          <DropdownMenuContent
            className="w-44"
            onCloseAutoFocus={(event) => {
              if (editor) event.preventDefault();
            }}
          >
            {(Object.keys(EDITORS) as Editor[]).map((name) => (
              <DropdownMenuItem key={name} onSelect={() => setEditor(name)}>
                {EDITORS[name]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <PopoverContent
          align="start"
          className="w-64 p-3 text-ui"
          aria-label={editor ? `${EDITORS[editor]} filter` : undefined}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            trigger.current?.focus();
          }}
        >
          {editor ? renderEditor(editor) : null}
        </PopoverContent>
      </Popover>
      <Toggle
        variant="outline"
        size="sm"
        pressed={filters.deliveryStatus === "failed"}
        onPressedChange={(pressed) =>
          onChange({ ...filters, deliveryStatus: pressed ? "failed" : undefined })
        }
        className="text-fg-muted aria-pressed:border-ring aria-pressed:text-fg"
      >
        Failed
      </Toggle>
    </>
  );

  return (
    <FilterBar leading={leading} onClearAll={onClearAll}>
      {filters.projectId ? (
        <FilterChip label="project" value={project.label} onRemove={() => remove("projectId")} />
      ) : null}
      {filters.endpointId ? (
        <FilterChip label="endpoint" value={endpoint.label} onRemove={() => remove("endpointId")} />
      ) : null}
      {range ? (
        <FilterChip
          label="range"
          value={range}
          mono={!filters.range}
          onRemove={() => remove("range", "from", "to")}
        />
      ) : null}
      {filters.externalEventId ? (
        <FilterChip
          label="external id"
          value={filters.externalEventId}
          mono
          onRemove={() => remove("externalEventId")}
        />
      ) : null}
      {filters.deliveryStatus ? (
        <FilterChip
          label="status"
          value={filters.deliveryStatus}
          onRemove={() => remove("deliveryStatus")}
        />
      ) : null}
    </FilterBar>
  );
}
