import { AccessDeniedError, UnauthenticatedError } from "@/modules/auth/errors";

/** The requested record does not exist or is outside the user's scope. */
export class NotFoundError extends Error {
  constructor(message = "Élément introuvable") {
    super(message);
    this.name = "NotFoundError";
  }
}

/** The record changed in the meantime (e.g. a patient already called). */
export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConflictError";
  }
}

/** Business rule violation with a message meant for the user. */
export class BusinessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BusinessError";
  }
}

export type ActionResult<T = undefined> =
  { ok: true; data?: T; message?: string } | { ok: false; error: string };

/** Converts known errors into a user-facing message; rethrows the rest. */
export function toActionError(error: unknown): { ok: false; error: string } {
  if (error instanceof AccessDeniedError) {
    return { ok: false, error: "Vous n'avez pas les droits pour cette action." };
  }
  if (error instanceof UnauthenticatedError) {
    return { ok: false, error: "Votre session a expiré. Veuillez vous reconnecter." };
  }
  if (
    error instanceof NotFoundError ||
    error instanceof ConflictError ||
    error instanceof BusinessError
  ) {
    return { ok: false, error: error.message };
  }
  throw error;
}
