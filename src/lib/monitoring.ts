const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
let telemetry: typeof import("@sentry/react-native") | null = null;
const pending: { error: Error; operation: string }[] = [];

/** Load monitoring only when configured; optional telemetry should not delay opening the app. */
if (dsn && !__DEV__ && typeof window !== "undefined") {
  void import("@sentry/react-native")
    .then((sdk) => {
      sdk.init({
        dsn,
        enableNative: false,
        sendDefaultPii: false,
        enableAutoSessionTracking: false,
        defaultIntegrations: false,
        beforeSend(event) {
          // Never attach tokens, payloads, addresses, or account identifiers.
          delete event.user;
          delete event.request;
          delete event.breadcrumbs;
          delete event.extra;
          return event;
        },
      });
      telemetry = sdk;
      for (const item of pending.splice(0))
        sdk.captureException(item.error, {
          tags: { operation: item.operation },
        });
    })
    .catch(() => {
      pending.length = 0;
    });
}

/** Report a safe operation label and stack frames; raw error messages can contain private data. */
export function reportError(error: unknown, operation: string) {
  if (__DEV__)
    console.error(operation, {
      type: error instanceof Error ? error.name : "Unknown",
    });
  if (!dsn || __DEV__) return;
  const safe = new Error("Application operation failed");
  if (error instanceof Error && error.stack)
    safe.stack = `${safe.name}: ${safe.message}\n${error.stack.split("\n").slice(1).join("\n")}`;
  if (telemetry) telemetry.captureException(safe, { tags: { operation } });
  else if (pending.length < 10) pending.push({ error: safe, operation });
}
