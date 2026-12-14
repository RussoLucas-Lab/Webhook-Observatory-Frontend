import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { isApiError } from "@/api/errors";
import { Banner } from "@/components/common/Banner";
import { RequestId } from "@/components/common/RequestId";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ProjectFormValues, SubmitFailure } from "./project-form";

interface ProjectFieldsProps {
  /** Keeps the ids of two forms apart. */
  idPrefix: string;
  register: UseFormRegister<ProjectFormValues>;
  errors: FieldErrors<ProjectFormValues>;
}

function FieldMessage({ id, message }: { id: string; message: string | undefined }) {
  return message ? (
    <p id={id} className="text-xs text-status-dead">
      {message}
    </p>
  ) : null;
}

export function ProjectFields({ idPrefix, register, errors }: ProjectFieldsProps) {
  const nameId = `${idPrefix}-name`;
  const descriptionId = `${idPrefix}-description`;
  return (
    <>
      <div className="flex flex-col gap-1">
        <Label htmlFor={nameId} className="text-xs text-fg-muted">
          Name
        </Label>
        <Input
          id={nameId}
          autoComplete="off"
          aria-required="true"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? `${nameId}-error` : undefined}
          {...register("name")}
        />
        <FieldMessage id={`${nameId}-error`} message={errors.name?.message} />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={descriptionId} className="text-xs text-fg-muted">
          Description (optional)
        </Label>
        <Textarea
          id={descriptionId}
          className="max-h-48"
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={errors.description ? `${descriptionId}-error` : undefined}
          {...register("description")}
        />
        <FieldMessage id={`${descriptionId}-error`} message={errors.description?.message} />
      </div>
    </>
  );
}

/** The part of a failed save that no field shows. */
export function SubmitFailureBanner({
  failure,
  unknownMessage,
}: {
  failure: SubmitFailure;
  /** What to say when there was no response. */
  unknownMessage: string;
}) {
  if (failure.kind === "unknown") {
    return (
      <Banner variant="warning" title="The API did not answer">
        {unknownMessage}
      </Banner>
    );
  }
  const { error } = failure;
  return (
    <Banner variant="danger">
      <p>{isApiError(error) ? error.detail : error.message}</p>
      {failure.kind === "rejected" && failure.unmatched.length > 0 ? (
        <ul className="list-disc pl-4">
          {failure.unmatched.map((item, index) => (
            <li key={index}>{item.message}</li>
          ))}
        </ul>
      ) : null}
      <RequestId error={error} />
    </Banner>
  );
}
