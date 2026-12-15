import type { Ref } from "react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { FormField } from "@/components/common/FormField";
import { WriteButton } from "@/features/session/write-access";
import type { DestinationValues } from "./destination-form";

interface AuthHeaderFieldsProps {
  idPrefix: string;
  register: UseFormRegister<DestinationValues>;
  errors: FieldErrors<DestinationValues>;
  /** A header is stored: its value can be replaced, never read. */
  isSet?: boolean;
  /** Editing a saved destination. */
  editing?: boolean;
  readOnly?: boolean;
  /** Offered while a header is set. */
  onRemove?: () => void;
  removeDisabled?: boolean;
  removeRef?: Ref<HTMLButtonElement>;
}

export function AuthHeaderFields({
  idPrefix,
  register,
  errors,
  isSet = false,
  editing = false,
  readOnly,
  onRemove,
  removeDisabled,
  removeRef,
}: AuthHeaderFieldsProps) {
  const valueHelp = isSet
    ? "•••• set. Leave it empty to keep it. A new one applies to the next attempt."
    : editing
      ? "Write-only: it can't be shown again. It applies to the next attempt."
      : "Write-only: it can't be shown again.";

  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid items-start gap-3 sm:grid-cols-2">
        <FormField
          id={`${idPrefix}-auth-name`}
          label={editing ? "Auth header name" : "Auth header name (optional)"}
          help="For example Authorization. Headers such as Host or Content-Type can't be used."
          readOnly={readOnly}
          error={errors.auth_header?.name?.message}
          {...register("auth_header.name")}
        />
        <FormField
          id={`${idPrefix}-auth-value`}
          label={editing ? "Auth header value (write-only)" : "Auth header value (optional)"}
          help={valueHelp}
          placeholder={isSet ? "•••• set" : undefined}
          secret
          // Not "off", which browsers may ignore for passwords and fill in the admin key.
          autoComplete="new-password"
          readOnly={readOnly}
          error={errors.auth_header?.value?.message}
          {...register("auth_header.value")}
        />
      </div>
      {onRemove ? (
        <WriteButton
          ref={removeRef}
          type="button"
          variant="ghost"
          size="sm"
          className="self-start text-status-dead"
          aria-disabled={removeDisabled || undefined}
          onClick={() => {
            if (!removeDisabled) onRemove();
          }}
        >
          Remove auth header
        </WriteButton>
      ) : null}
    </div>
  );
}
