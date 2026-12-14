import type { components } from "@/api/schema";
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
import { RowLink } from "@/components/common/RowLink";
import { CELL, HEAD, HEAD_ROW, ROW } from "@/components/common/table-classes";

export function ProjectsTable({ projects }: { projects: components["schemas"]["ProjectRead"][] }) {
  return (
    <Table className="text-ui">
      <TableHeader>
        <TableRow className={HEAD_ROW}>
          <TableHead className={cn(HEAD, "w-64")}>Name</TableHead>
          <TableHead className={HEAD}>Description</TableHead>
          <TableHead className={cn(HEAD, "w-32")}>Created</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {projects.map((project) => (
          <TableRow key={project.id} className={ROW}>
            <TableCell className={CELL}>
              <RowLink to={`/projects/${project.id}`}>{project.name}</RowLink>
            </TableCell>
            {/* `max-w-0` lets the cell take the free width and still truncate. */}
            <TableCell className={cn(CELL, "w-full max-w-0 truncate text-fg-muted")}>
              {project.description || EMPTY_VALUE}
            </TableCell>
            <TableCell className={cn(CELL, "text-fg-muted")}>
              <Timestamp value={project.created_at} className="relative z-10" />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
