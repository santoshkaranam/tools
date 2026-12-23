/** Tool functions never throw: they return a value or a human-readable error. */
export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = <T = never>(error: string): Result<T> => ({
  ok: false,
  error,
});

export const errorMessage = (e: unknown): string =>
  e instanceof Error ? e.message : String(e);
