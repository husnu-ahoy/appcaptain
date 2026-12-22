export class HttpError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code?: string
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const notFound = (msg = "Not found") => new HttpError(404, msg, "NOT_FOUND");
export const forbidden = (msg = "Forbidden") => new HttpError(403, msg, "FORBIDDEN");
export const badRequest = (msg = "Bad request") => new HttpError(400, msg, "BAD_REQUEST");
export const conflict = (msg = "Conflict") => new HttpError(409, msg, "CONFLICT");

/**
 * Database and schema refusals that the request caused, as proper client errors
 * instead of 500s. The database's own message is never passed on: it names
 * tables and columns. Matched by name and code, because the Prisma client is
 * bundled in @ahoy/database.
 */
export function asClientError(error: unknown): HttpError | null {
  if (!(error instanceof Error) || error instanceof HttpError) return null;
  const { name, message } = error;
  const code = (error as { code?: unknown }).code;
  if (name === "ZodError") return new HttpError(400, "Geçersiz istek", "VALIDATION_ERROR");
  // An invalid enum value, a malformed id, NaN or an impossible date reached a query.
  if (name === "PrismaClientValidationError" || code === "P2023" || code === "P2006" || code === "P2000") {
    return badRequest("Geçersiz istek");
  }
  if (code === "P2025") return notFound("Kayıt bulunamadı");
  if (code === "P2002") return conflict("Bu kayıt zaten var");
  if (code === "P2003") return conflict("Bağlı kayıtlar nedeniyle işlem yapılamadı");
  if (/^PrismaClient/.test(name)) {
    if (/23P01|exclusion constraint/.test(message)) return conflict("Bu tarihlerde onaylanmış başka bir rezervasyon var");
    if (/23514|check constraint/.test(message)) return badRequest("Geçersiz değer");
    if (/invalid byte sequence|22021/.test(message)) return badRequest("Geçersiz istek");
  }
  return null;
}
