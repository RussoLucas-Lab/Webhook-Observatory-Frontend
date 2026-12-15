import { useId, type ComponentProps, type MouseEvent } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useReadOnly } from "./session-store";

const REASON = "Read-only access: this action is disabled";
const DISABLED = "aria-disabled:cursor-not-allowed aria-disabled:opacity-50";

/** Keeps a disabled control from submitting a form or toggling itself. */
const ignore = (event: MouseEvent) => event.preventDefault();

/**
 * A `Button` that writes, or opens something that writes. In a read-only session it keeps the
 * focus, does nothing and says why.
 */
export function WriteButton(props: ComponentProps<typeof Button>) {
  const readOnly = useReadOnly();
  const reasonId = useId();
  if (!readOnly) return <Button {...props} />;

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            {...props}
            type="button"
            disabled={undefined}
            aria-disabled
            aria-describedby={reasonId}
            className={cn(props.className, DISABLED)}
            onClick={ignore}
          />
        </TooltipTrigger>
        <TooltipContent>{REASON}</TooltipContent>
      </Tooltip>
      {/* The tooltip exists only while open; the description must always be there. */}
      <span id={reasonId} className="sr-only">
        {REASON}
      </span>
    </>
  );
}

/** `WriteButton` for a `Switch`, which still shows the real state. */
export function WriteSwitch(props: ComponentProps<typeof Switch>) {
  const readOnly = useReadOnly();
  const reasonId = useId();
  if (!readOnly) return <Switch {...props} />;

  return (
    <>
      <Tooltip>
        {/* Around the switch: as the trigger itself, its `data-state` would replace "checked". */}
        <TooltipTrigger asChild>
          <span className="inline-flex">
            <Switch
              {...props}
              disabled={undefined}
              onCheckedChange={undefined}
              aria-disabled
              aria-describedby={reasonId}
              className={cn(props.className, DISABLED)}
              onClick={ignore}
            />
          </span>
        </TooltipTrigger>
        <TooltipContent>{REASON}</TooltipContent>
      </Tooltip>
      <span id={reasonId} className="sr-only">
        {REASON}
      </span>
    </>
  );
}
