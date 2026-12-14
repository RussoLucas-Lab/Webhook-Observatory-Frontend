import { Link } from "react-router";
import { useProjectDestinationsInfinite } from "@/api/hooks/use-project-resources";
import type { components } from "@/api/schema";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Timestamp } from "@/components/common/Timestamp";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PaginatedCard } from "./PaginatedCard";
import { ResourceEmpty } from "./ResourceEmpty";
import { RowLink } from "@/components/common/RowLink";
import { CELL, HEAD, HEAD_ROW, MONO, ROW } from "@/components/common/table-classes";

const COLUMNS = ["Name", "URL", "Status", "Timeout", "Max attempts", "Auth header", "Created"];

function DestinationsTable({
  destinations,
}: {
  destinations: components["schemas"]["DestinationRead"][];
}) {
  return (
    <Table className="text-ui">
      <TableHeader>
        <TableRow className={HEAD_ROW}>
          {COLUMNS.map((column) => (
            <TableHead key={column} className={HEAD}>
              {column}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {destinations.map((destination) => (
          <TableRow key={destination.id} className={ROW}>
            <TableCell className={CELL}>
              <RowLink to={`/destinations/${destination.id}`}>{destination.name}</RowLink>
            </TableCell>
            <TableCell className={cn(CELL, MONO, "w-full max-w-0 min-w-48 text-fg-secondary")}>
              {/* Above the row layer so the full URL shows on hover; still opens the row. */}
              <Link
                to={`/destinations/${destination.id}`}
                tabIndex={-1}
                title={destination.url}
                className="relative z-10 block truncate"
              >
                {destination.url}
              </Link>
            </TableCell>
            <TableCell className={CELL}>
              <StatusBadge kind="destination" value={destination.status} />
            </TableCell>
            <TableCell className={cn(CELL, MONO)}>
              {formatDuration(destination.timeout_ms)}
            </TableCell>
            <TableCell className={cn(CELL, MONO)}>{destination.max_attempts}</TableCell>
            <TableCell className={cn(CELL, MONO, "text-fg-muted")}>
              {destination.auth_header_name ?? "none"}
            </TableCell>
            <TableCell className={cn(CELL, "text-fg-muted")}>
              <Timestamp value={destination.created_at} className="relative z-10" />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

interface DestinationsTabProps {
  projectId: string;
  onCreateEndpoint: (opener: HTMLElement) => void;
}

export function DestinationsTab({ projectId, onCreateEndpoint }: DestinationsTabProps) {
  const list = useProjectDestinationsInfinite(projectId);
  return (
    <PaginatedCard
      list={list}
      errorTitle="Could not load destinations"
      columns={COLUMNS.length}
      empty={
        <ResourceEmpty
          projectId={projectId}
          title="No destinations yet"
          onCreateEndpoint={onCreateEndpoint}
        />
      }
    >
      {(destinations) => <DestinationsTable destinations={destinations} />}
    </PaginatedCard>
  );
}
