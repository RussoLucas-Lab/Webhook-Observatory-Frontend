import { useEffect, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil } from "lucide-react";
import { useForm } from "react-hook-form";
import { isApiError } from "@/api/errors";
import { useUpdateProject } from "@/api/hooks/use-projects";
import type { components } from "@/api/schema";
import { readSubmitError, type SubmitFailure } from "@/api/submit-error";
import { SubmitFailureBanner } from "@/components/common/FormErrors";
import { Button } from "@/components/ui/button";
import { WriteButton } from "@/features/session/write-access";
import { ProjectFields } from "./ProjectFields";
import {
  PROJECT_FIELDS,
  projectSchema,
  toFormValues,
  toProjectPatch,
  type ProjectFormValues,
} from "./project-form";

type Project = components["schemas"]["ProjectRead"];

interface EditFormProps {
  /** The project as it was when "Edit" was pressed; a refetch doesn't change it. */
  base: Project;
  onDone: () => void;
  onNotFound: () => void;
}

function EditForm({ base, onDone, onNotFound }: EditFormProps) {
  const update = useUpdateProject(base.id);
  const [failure, setFailure] = useState<SubmitFailure | null>(null);
  const inFlight = useRef(false);
  const { register, handleSubmit, setError, setFocus, formState } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectSchema),
    defaultValues: toFormValues(base),
  });

  useEffect(() => setFocus("name"), [setFocus]);

  function submit(values: ProjectFormValues) {
    if (inFlight.current) return;
    const patch = toProjectPatch(base, values);
    if (Object.keys(patch).length === 0) {
      onDone();
      return;
    }
    inFlight.current = true;
    setFailure(null);
    update.mutate(patch, {
      onSuccess: onDone,
      onError: (error) => {
        if (isApiError(error) && error.status === 404) {
          onNotFound();
          return;
        }
        const result = readSubmitError(error, setError, PROJECT_FIELDS);
        setFailure(result.failure);
        if (result.focus) setFocus(result.focus);
      },
      onSettled: () => {
        inFlight.current = false;
      },
    });
  }

  return (
    <form
      noValidate
      aria-label="Edit project"
      onSubmit={(event) => void handleSubmit(submit)(event)}
      className="flex max-w-xl flex-col gap-3"
    >
      <h1 className="sr-only">{base.name}</h1>
      <ProjectFields idPrefix="edit-project" register={register} errors={formState.errors} />
      {failure ? (
        <SubmitFailureBanner
          failure={failure}
          unknownMessage="The change may or may not have been saved. Saving again is safe."
        />
      ) : null}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={update.isPending}>
          {update.isPending ? "Saving…" : "Save"}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={update.isPending}
          onClick={onDone}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function ProjectHeader({
  project,
  onNotFound,
}: {
  project: Project;
  onNotFound: () => void;
}) {
  const [base, setBase] = useState<Project | null>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  useEffect(() => {
    if (base || !restoreFocus.current) return;
    restoreFocus.current = false;
    editButton.current?.focus();
  }, [base]);

  if (base) {
    return (
      <EditForm
        base={base}
        onDone={() => {
          restoreFocus.current = true;
          setBase(null);
        }}
        onNotFound={onNotFound}
      />
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-start gap-2">
        <h1 className="min-w-0 text-title font-semibold break-words">{project.name}</h1>
        <WriteButton ref={editButton} variant="ghost" size="sm" onClick={() => setBase(project)}>
          <Pencil aria-hidden="true" />
          Edit
        </WriteButton>
      </div>
      {project.description ? (
        <p className="max-h-32 max-w-3xl overflow-y-auto break-words whitespace-pre-wrap text-fg-muted">
          {project.description}
        </p>
      ) : null}
    </div>
  );
}
