import { useState, type ComponentProps } from "react";
import { FieldMessage } from "@/components/common/FormErrors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface FormFieldProps extends ComponentProps<"input"> {
  id: string;
  label: string;
  help: string;
  error: string | undefined;
  /** Hidden as it is typed, with a control to show it. */
  secret?: boolean;
}

/** A labelled input, with its help and its error linked to it. */
export function FormField({
  id,
  label,
  help,
  error,
  secret = false,
  autoComplete = "off",
  className,
  ...input
}: FormFieldProps) {
  const [revealed, setRevealed] = useState(false);
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className="text-xs text-fg-muted">
        {label}
      </Label>
      <div className="flex gap-1.5">
        <Input
          {...input}
          id={id}
          type={secret && !revealed ? "password" : "text"}
          autoComplete={autoComplete}
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${errorId} ${helpId}` : helpId}
          className={cn("font-mono", className)}
        />
        {secret ? (
          <Button
            type="button"
            variant="outline"
            aria-pressed={revealed}
            onClick={() => setRevealed((value) => !value)}
          >
            {revealed ? "Hide" : "Show"}
          </Button>
        ) : null}
      </div>
      <FieldMessage id={errorId} message={error} />
      <p id={helpId} className="text-xs text-fg-faint">
        {help}
      </p>
    </div>
  );
}
