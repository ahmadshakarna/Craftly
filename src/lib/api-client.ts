import i18n from "@/lib/i18n";
/** Preserve Expo Router's relative-URL fetch polyfill while bounding stalled requests. */
export async function apiFetch(
  input: string,
  init: RequestInit = {},
): Promise<Response> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (init.signal?.aborted) controller.abort();
  init.signal?.addEventListener("abort", abort, { once: true });
  const timeout = setTimeout(abort, 20_000);
  try {
    const headers = new Headers(init.headers);
    headers.set(
      "Accept-Language",
      i18n.resolvedLanguage || i18n.language || "en",
    );
    return await fetch(input, { ...init, headers, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
    init.signal?.removeEventListener("abort", abort);
  }
}
