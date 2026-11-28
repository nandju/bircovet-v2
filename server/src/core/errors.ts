/** Erreurs prévues : elles donnent une réponse claire et ne sont pas des incidents. */

/** Règle métier non respectée (équivalent de `fail()` côté application) → 400. */
export class DomainError extends Error {
  readonly status = 400;
  constructor(message: string, readonly code = "REGLE_METIER") {
    super(message);
  }
}

export class NotFoundError extends DomainError {
  override readonly status = 404 as 400;
  constructor(message = "Élément introuvable.") {
    super(message, "INTROUVABLE");
  }
}

export class ForbiddenError extends Error {
  readonly status = 403;
  readonly code = "NON_AUTORISE";
}

export class UnauthorizedError extends Error {
  readonly status = 401;
  readonly code = "NON_CONNECTE";
}

/** Module coupé, en échec ou dépendance indisponible → 503 ; les autres modules continuent. */
export class ModuleUnavailableError extends Error {
  readonly status = 503;
  readonly code = "MODULE_INDISPONIBLE";
  constructor(
    readonly module: string,
    message: string,
  ) {
    super(message);
  }
}

export function fail(message: string): never {
  throw new DomainError(message);
}

export function must<T>(v: T | null | undefined, message = "Élément introuvable."): T {
  if (v === null || v === undefined) throw new NotFoundError(message);
  return v;
}

export const isExpected = (e: unknown): e is DomainError | ForbiddenError | UnauthorizedError | ModuleUnavailableError =>
  e instanceof DomainError || e instanceof ForbiddenError || e instanceof UnauthorizedError || e instanceof ModuleUnavailableError;
