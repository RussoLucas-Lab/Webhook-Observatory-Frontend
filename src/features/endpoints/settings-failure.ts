import { isApiError } from "@/api/errors";

/** A conflict (revoked) or a missing endpoint: the screen explains it, not the dialog. */
export function closesDialog(error: unknown): boolean {
  return isApiError(error) && (error.status === 409 || error.status === 404);
}
