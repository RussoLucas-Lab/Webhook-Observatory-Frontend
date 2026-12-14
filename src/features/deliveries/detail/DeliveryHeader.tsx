import type { ReactNode } from "react";
import type { components } from "@/api/schema";
import { IdChip } from "@/components/common/IdChip";
import { ReplayTag } from "@/components/common/ReplayTag";
import { StatusBadge } from "@/components/common/StatusBadge";
import type { DeliveryDisplayStatus } from "@/lib/status";

interface DeliveryHeaderProps {
  delivery: components["schemas"]["DeliveryRead"];
  status: DeliveryDisplayStatus;
  /** Right-aligned controls. */
  actions?: ReactNode;
}

export function DeliveryHeader({ delivery, status, actions }: DeliveryHeaderProps) {
  return (
    <header className="flex flex-wrap items-center gap-3">
      <IdChip id={delivery.id} className="text-title" />
      <StatusBadge kind="delivery" value={status} />
      {delivery.is_replay ? <ReplayTag /> : null}
      <div className="ml-auto flex items-center gap-1">{actions}</div>
    </header>
  );
}
