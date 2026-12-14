import { useProjectEndpointsInfinite } from "@/api/hooks/use-project-resources";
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
import { EMPTY_VALUE } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PaginatedCard } from "./PaginatedCard";
import { ResourceEmpty } from "./ResourceEmpty";
import { RowLink } from "@/components/common/RowLink";
import { CELL, HEAD, HEAD_ROW, MONO, ROW } from "@/components/common/table-classes";

const COLUMNS = ["Name", "Status", "Token", "Signed", "Dedup header", "Created"];

function EndpointsTable({ endpoints }: { endpoints: components["schemas"]["EndpointRead"][] }) {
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
        {endpoints.map((endpoint) => (
          <TableRow key={endpoint.id} className={ROW}>
            <TableCell className={CELL}>
              <RowLink to={`/endpoints/${endpoint.id}`}>{endpoint.name}</RowLink>
            </TableCell>
            <TableCell className={CELL}>
              <StatusBadge kind="endpoint" value={endpoint.status} />
            </TableCell>
            <TableCell className={cn(CELL, MONO, "text-fg-secondary")}>
              {endpoint.token_prefix}••••
            </TableCell>
            <TableCell className={CELL}>{endpoint.has_signature_secret ? "Yes" : "No"}</TableCell>
            <TableCell className={cn(CELL, MONO, "text-fg-muted")}>
              {endpoint.event_id_header ?? EMPTY_VALUE}
            </TableCell>
            <TableCell className={cn(CELL, "text-fg-muted")}>
              <Timestamp value={endpoint.created_at} className="relative z-10" />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

interface EndpointsTabProps {
  projectId: string;
  onCreateEndpoint: (opener: HTMLElement) => void;
}

export function EndpointsTab({ projectId, onCreateEndpoint }: EndpointsTabProps) {
  const list = useProjectEndpointsInfinite(projectId);
  return (
    <PaginatedCard
      list={list}
      errorTitle="Could not load endpoints"
      columns={COLUMNS.length}
      empty={
        <ResourceEmpty
          projectId={projectId}
          title="No endpoints yet"
          onCreateEndpoint={onCreateEndpoint}
        />
      }
    >
      {(endpoints) => <EndpointsTable endpoints={endpoints} />}
    </PaginatedCard>
  );
}
