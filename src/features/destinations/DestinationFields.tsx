import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { FormField } from "@/components/common/FormField";
import {
  ATTEMPTS_MAX,
  ATTEMPTS_MIN,
  TIMEOUT_MAX,
  TIMEOUT_MIN,
  type DestinationValues,
} from "./destination-form";

interface DestinationFieldsProps {
  /** Keeps the ids of the two forms apart. */
  idPrefix: string;
  register: UseFormRegister<DestinationValues>;
  errors: FieldErrors<DestinationValues>;
  /** What the help says about each field, when there is more to say than its rule. */
  notes?: { url?: string; timeout?: string; maxAttempts?: string };
  readOnly?: boolean;
}

const join = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(" ");

/** The name, the URL and the two limits, for creating and for editing. */
export function DestinationFields({
  idPrefix,
  register,
  errors,
  notes = {},
  readOnly,
}: DestinationFieldsProps) {
  return (
    <>
      <FormField
        id={`${idPrefix}-name`}
        label="Name"
        help="Shown in lists and filters."
        aria-required="true"
        className="font-sans"
        readOnly={readOnly}
        error={errors.name?.message}
        {...register("name")}
      />
      <FormField
        id={`${idPrefix}-url`}
        label="URL"
        help={join("Where events are sent with a POST.", notes.url)}
        aria-required="true"
        inputMode="url"
        readOnly={readOnly}
        error={errors.url?.message}
        {...register("url")}
      />
      <div className="grid items-start gap-3 sm:grid-cols-2">
        <FormField
          id={`${idPrefix}-timeout`}
          label="Timeout (ms)"
          help={join(`From ${TIMEOUT_MIN} to ${TIMEOUT_MAX}.`, notes.timeout)}
          inputMode="numeric"
          readOnly={readOnly}
          error={errors.timeout_ms?.message}
          {...register("timeout_ms")}
        />
        <FormField
          id={`${idPrefix}-max-attempts`}
          label="Max attempts"
          help={join(`From ${ATTEMPTS_MIN} to ${ATTEMPTS_MAX}.`, notes.maxAttempts)}
          inputMode="numeric"
          readOnly={readOnly}
          error={errors.max_attempts?.message}
          {...register("max_attempts")}
        />
      </div>
    </>
  );
}
