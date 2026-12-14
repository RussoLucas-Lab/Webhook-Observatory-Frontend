import { ChevronDown } from "lucide-react";
import {
  useDestinationOptions,
  useEndpointOptions,
  useProjectOptions,
  type ResourceOption,
} from "@/api/hooks/use-resource-index";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  isBucketAllowed,
  STATS_BUCKETS,
  STATS_WINDOWS,
  withWindow,
  type DashboardFilters,
  type FilterTarget,
} from "./filters";

const ALL = "all";
const ALL_LABEL = "All endpoints / destinations";
const BUCKET_LABELS = { hour: "Hour", day: "Day" } as const;

const toValue = (target: FilterTarget | undefined) =>
  target ? `${target.kind}:${target.id}` : ALL;

function toTarget(value: string): FilterTarget | undefined {
  const [kind, id] = value.split(":");
  return (kind === "endpoint" || kind === "destination") && id ? { kind, id } : undefined;
}

interface DashboardControlsProps {
  filters: DashboardFilters;
  /** Name (or short id) of the filtered endpoint or destination. */
  targetLabel: string | undefined;
  onChange: (next: DashboardFilters) => void;
}

export function DashboardControls({ filters, targetLabel, onChange }: DashboardControlsProps) {
  const endpoints = useEndpointOptions();
  const destinations = useDestinationOptions();
  const projects = new Map(useProjectOptions().map((p) => [p.id, p.name]));
  const { target } = filters;

  function group(kind: FilterTarget["kind"], label: string, options: ResourceOption[]) {
    if (options.length === 0) return null;
    return (
      <>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>{label}</DropdownMenuLabel>
        {options.map((option) => (
          <DropdownMenuRadioItem key={option.id} value={`${kind}:${option.id}`}>
            <span className="truncate">{option.name}</span>
            <span className="text-xs text-fg-muted">{projects.get(option.projectId)}</span>
            {option.status === "active" ? null : (
              <StatusBadge kind={kind} value={option.status} className="ml-auto" />
            )}
          </DropdownMenuRadioItem>
        ))}
      </>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <SegmentedControl
        aria-label="Window"
        value={filters.window}
        options={STATS_WINDOWS.map((value) => ({ value, label: value }))}
        onValueChange={(window) => onChange(withWindow(filters, window))}
      />
      <SegmentedControl
        aria-label="Bucket"
        value={filters.bucket}
        options={STATS_BUCKETS.map((value) => ({
          value,
          label: BUCKET_LABELS[value],
          disabled: !isBucketAllowed(filters.window, value),
          reason: `${BUCKET_LABELS[value]} buckets need a window longer than ${filters.window}.`,
        }))}
        onValueChange={(bucket) => onChange({ ...filters, bucket })}
      />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="max-w-xs font-normal">
            <span className="truncate">
              {target ? `${target.kind}: ${targetLabel}` : ALL_LABEL}
            </span>
            <ChevronDown aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto max-w-md min-w-72">
          <DropdownMenuRadioGroup
            value={toValue(target)}
            onValueChange={(value) => onChange({ ...filters, target: toTarget(value) })}
          >
            <DropdownMenuRadioItem value={ALL}>{ALL_LABEL}</DropdownMenuRadioItem>
            {group("endpoint", "Endpoints", endpoints)}
            {group("destination", "Destinations", destinations)}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
