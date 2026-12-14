import { useId, type ReactNode } from "react";

/** A block of the endpoint's screen: its title and its content, as the design draws them. */
export function EndpointCard({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-surface px-3.5 py-3"
    >
      <h2 id={titleId} className="font-medium">
        {title}
      </h2>
      {children}
    </section>
  );
}
