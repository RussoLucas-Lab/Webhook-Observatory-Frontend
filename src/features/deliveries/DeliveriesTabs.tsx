import type { ReactNode, Ref } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DELIVERY_STATUSES, getStatusMeta, type DeliveryStatus } from "@/lib/status";

const ALL = "all";

const TABS = [
  { value: ALL, label: "All" },
  ...DELIVERY_STATUSES.map((status) => ({
    value: status,
    label: getStatusMeta("delivery", status).label,
  })),
];

interface DeliveriesTabsProps {
  status: DeliveryStatus | undefined;
  onSelect: (status: DeliveryStatus | undefined) => void;
  /** Shown on Dead letter when above zero. */
  deadLetterCount: number | undefined;
  /** The selected tab, where focus goes when its opener is gone. */
  selectedRef: Ref<HTMLButtonElement>;
  /** The panel of the selected tab. */
  children: ReactNode;
}

export function DeliveriesTabs({
  status,
  onSelect,
  deadLetterCount,
  selectedRef,
  children,
}: DeliveriesTabsProps) {
  const selected = status ?? ALL;

  return (
    <Tabs
      value={selected}
      // Manual: with automatic activation every arrow press would be a history entry and a request.
      activationMode="manual"
      onValueChange={(value) => onSelect(DELIVERY_STATUSES.find((s) => s === value))}
      className="min-w-0 gap-3"
    >
      <div className="overflow-x-auto border-b border-border pb-[5px]">
        <TabsList variant="line" aria-label="Status" className="h-9 gap-3 p-0">
          {TABS.map(({ value, label }) => {
            const count = value === "dead_letter" && deadLetterCount ? deadLetterCount : null;
            return (
              <TabsTrigger
                key={value}
                value={value}
                ref={value === selected ? selectedRef : undefined}
                aria-label={count ? `${label}, ${count} created in the last 7 days` : undefined}
                className="px-1"
              >
                {label}
                {count ? (
                  <span className="rounded-full bg-status-dead/11 px-1.5 text-xs text-status-dead">
                    {count} · 7d
                  </span>
                ) : null}
              </TabsTrigger>
            );
          })}
        </TabsList>
      </div>
      <TabsContent value={selected} className="flex flex-col gap-3">
        {children}
      </TabsContent>
    </Tabs>
  );
}
