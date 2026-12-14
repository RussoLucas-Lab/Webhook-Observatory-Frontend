import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { FieldMessage } from "@/components/common/FormErrors";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ProjectFormValues } from "./project-form";

interface ProjectFieldsProps {
  /** Keeps the ids of two forms apart. */
  idPrefix: string;
  register: UseFormRegister<ProjectFormValues>;
  errors: FieldErrors<ProjectFormValues>;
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
