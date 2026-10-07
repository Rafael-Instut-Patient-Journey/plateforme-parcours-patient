/** Thrown by services when the current user may not perform an action. */
export class AccessDeniedError extends Error {
  constructor(message = "Accès refusé") {
    super(message);
    this.name = "AccessDeniedError";
  }
}

/** Thrown when no authenticated user is available. */
export class UnauthenticatedError extends Error {
  constructor(message = "Authentification requise") {
    super(message);
    this.name = "UnauthenticatedError";
  }
}
