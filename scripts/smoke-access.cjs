/** Unauthenticated smoke checks only. No account token, personal data or valid command payload is sent. */
const origin = process.env.SMOKE_ORIGIN ?? "http://localhost:8084";
const booking = "44444444-4444-4444-8444-444444444444";
const checks = [
  ["GET", "/api/account"],
  ["GET", "/api/notifications"],
  ["GET", "/api/support"],
  ["GET", "/api/addresses"],
  ["GET", "/api/assistant"],
  ["GET", "/api/favorites"],
  ["GET", "/api/admin/operations"],
  ["GET", "/api/provider/work-settings"],
  ["GET", `/api/bookings/${booking}/location`],
  ["GET", `/api/bookings/${booking}/payment`],
  ["POST", `/api/bookings/${booking}/reschedule`],
  ["POST", "/api/push-device"],
  ["POST", "/api/internal/push"],
];
(async () => {
  let failed = 0;
  const results = await Promise.allSettled(
    checks.map(async ([method, route]) => {
      const response = await fetch(new URL(route, origin), {
        method,
        signal: AbortSignal.timeout(30000),
        ...(method === "POST"
          ? { headers: { "Content-Type": "application/json" }, body: "{}" }
          : {}),
      });
      return { method, route, status: response.status };
    }),
  );
  for (let i = 0; i < results.length; i++) {
    const result = results[i];
    if (result.status !== "fulfilled" || result.value.status !== 401) {
      failed++;
      console.log(
        `FAIL: ${checks[i].join(" ")} (${result.status === "fulfilled" ? result.value.status : "connection failed"})`,
      );
    } else
      console.log(
        `PASS: ${result.value.method} ${result.value.route} rejects unauthenticated access`,
      );
  }
  console.log(
    `${checks.length - failed}/${checks.length} access checks passed. This does not prove authenticated role isolation or native behavior.`,
  );
  process.exitCode = failed ? 1 : 0;
})().catch(() => {
  console.error("Access smoke failed without logging response bodies.");
  process.exitCode = 1;
});
