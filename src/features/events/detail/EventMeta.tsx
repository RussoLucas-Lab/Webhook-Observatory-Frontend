import { Link } from "react-router";
import { useEndpointName, useProjectName } from "@/api/hooks/use-resource-index";
import type { components } from "@/api/schema";
import { MetaGrid } from "@/components/common/MetaGrid";
import { Timestamp } from "@/components/common/Timestamp";
import { EMPTY_VALUE, formatBytes } from "@/lib/format";

const LINK =
  "rounded-xs text-link outline-none hover:text-link-hover focus-visible:ring-2 focus-visible:ring-ring";

function Mono({ value }: { value: string | null }) {
  return <span className="font-mono text-xs">{value ?? EMPTY_VALUE}</span>;
}

export function EventMeta({ event }: { event: components["schemas"]["EventDetail"] }) {
  const endpoint = useEndpointName(event.endpoint_id);
  const project = useProjectName(event.project_id);

  return (
    <MetaGrid
      columns={4}
      items={[
        {
          label: "Endpoint",
          value: (
            <span className="flex flex-wrap items-baseline gap-x-1.5">
              <Link to={`/endpoints/${event.endpoint_id}`} className={LINK}>
                <span className={endpoint.resolved ? undefined : "font-mono text-xs"}>
                  {endpoint.label}
                </span>
              </Link>
              <span aria-hidden="true" className="text-fg-faint">
                →
              </span>
              <Link to={`/projects/${event.project_id}`} className={LINK}>
                <span className={project.resolved ? undefined : "font-mono text-xs"}>
                  {project.label}
                </span>
              </Link>
            </span>
          ),
        },
        { label: "Received", value: <Timestamp value={event.received_at} /> },
        { label: "Method", value: <Mono value={event.method} /> },
        { label: "Content type", value: <Mono value={event.content_type} /> },
        { label: "Size", value: <Mono value={formatBytes(event.body_size)} /> },
        { label: "Source IP", value: <Mono value={event.source_ip} /> },
        { label: "External id", value: <Mono value={event.external_event_id} /> },
      ]}
    />
  );
}
