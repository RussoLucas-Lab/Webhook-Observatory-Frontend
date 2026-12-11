import { useSearchParams } from "react-router";
import type { components } from "@/api/schema";
import { KeyValueTable } from "@/components/common/KeyValueTable";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BodyPanel, BodyToolbar } from "./BodyPanel";

const TABS = ["body", "headers", "query"] as const;
type Tab = (typeof TABS)[number];

function parseTab(value: string | null): Tab {
  return TABS.find((tab) => tab === value) ?? "body";
}

interface EventTabsProps {
  event: components["schemas"]["EventDetail"];
  raw: boolean;
  onRawChange: (raw: boolean) => void;
}

export function EventTabs({ event, raw, onRawChange }: EventTabsProps) {
  const [params, setParams] = useSearchParams();
  const tab = parseTab(params.get("tab"));

  function select(next: string) {
    // `replace`: Back returns to the events list, not through every visited tab.
    setParams(
      (prev) => {
        const updated = new URLSearchParams(prev);
        updated.set("tab", parseTab(next));
        return updated;
      },
      { replace: true },
    );
  }

  return (
    <Tabs value={tab} onValueChange={select} className="min-w-0 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border">
        <TabsList variant="line" className="h-9 gap-3 p-0">
          <TabsTrigger value="body" className="px-1">
            Body
          </TabsTrigger>
          <TabsTrigger value="headers" className="px-1">
            Headers
          </TabsTrigger>
          <TabsTrigger value="query" className="px-1">
            Query
          </TabsTrigger>
        </TabsList>
        {tab === "body" ? <BodyToolbar event={event} raw={raw} onRawChange={onRawChange} /> : null}
      </div>
      <TabsContent value="body">
        <BodyPanel event={event} raw={raw} />
      </TabsContent>
      <TabsContent value="headers">
        <KeyValueTable entries={event.headers} emptyLabel="No headers" />
      </TabsContent>
      <TabsContent value="query">
        <KeyValueTable entries={event.query_params} emptyLabel="No query parameters" />
      </TabsContent>
    </Tabs>
  );
}
