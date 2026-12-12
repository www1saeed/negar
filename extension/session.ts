/** Both entry points run in the same isolated world. Only one panel can own a field. */
export function startFieldSession(): AbortController {
  const context = globalThis as typeof globalThis & { negarAdapter?: AbortController };
  context.negarAdapter?.abort();
  const session = new AbortController();
  context.negarAdapter = session;
  return session;
}
