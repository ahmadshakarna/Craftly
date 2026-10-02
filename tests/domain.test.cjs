const { test } = require("node:test");
const assert = require("node:assert/strict");
const rules = require("../.work/test/src/domain/booking-rules");
const statuses = require("../.work/test/src/domain/booking-status");
const provider = require("../.work/test/src/domain/provider-input");
const http = require("../.work/test/src/lib/server/http");
const { normalizeDigits } = require("../.work/test/src/domain/local-digits");
const { formatPrice } = require("../.work/test/src/config/market");

test("Palestinian input supports Arabic digits and prices preserve agorot", () => {
  assert.equal(normalizeDigits("+٩٧٠٥٩٩٠٠٠٠٠٠"), "+970599000000");
  assert.equal(normalizeDigits("۱۲۳٤٥٦"), "123456");
  assert.ok(formatPrice(8050, "en").includes("80.50"));
});

test("calendar validation rejects impossible dates and accepts leap days", () => {
  assert.equal(rules.isValidBookingDate("2026-02-30"), false);
  assert.equal(rules.isValidBookingDate("2026-02-29"), false);
  assert.equal(rules.isValidBookingDate("2028-02-29"), true);
  assert.equal(rules.isValidBookingDate("2026-13-01"), false);
});
test("market time controls past/today/future slots, regardless of process timezone", () => {
  const now = new Date("2026-10-01T09:30:00Z");
  assert.deepEqual(rules.marketClock(now), {
    date: "2026-10-01",
    time: "12:30",
  });
  assert.equal(rules.isFutureSlot("2026-10-01", "12:30", now), false);
  assert.equal(rules.isFutureSlot("2026-10-01", "12:31", now), true);
  assert.equal(rules.isFutureSlot("2026-09-30", "23:00", now), false);
  assert.equal(rules.isFutureSlot("2026-10-02", "00:00", now), true);
  assert.equal(rules.isFutureSlot("2026-10-02", "09:00extra", now), false);
});
test("slots must fit a complete hour and respect the working-hours grid", () => {
  assert.deepEqual(rules.buildTimeSlots("09:30:00", "12:00:00"), [
    "09:30",
    "10:30",
  ]);
  assert.deepEqual(rules.buildTimeSlots("09:00", "10:00"), ["09:00"]);
  assert.deepEqual(rules.buildTimeSlots("09:00", "09:59"), []);
  assert.throws(() => rules.timeToMinutes("24:00"));
});
test("shifted grids still conflict while adjacent appointments are allowed", () => {
  assert.equal(rules.slotsOverlap("09:30", "10:00"), true);
  assert.equal(rules.slotsOverlap("09:30", "10:30"), false);
});
test("the full service lifecycle is valid and terminal states cannot be reopened", () => {
  let state = "pending";
  for (const action of ["accept", "on_the_way", "start", "complete"])
    state = statuses.nextBookingStatus(state, action);
  assert.equal(state, "completed");
  assert.equal(statuses.nextBookingStatus("pending", "reject"), "cancelled");
  assert.throws(() => statuses.nextBookingStatus("completed", "accept"));
  assert.throws(() => statuses.nextBookingStatus("pending", "complete"));
  assert.throws(() => statuses.nextBookingStatus("pending", "toString"));
  assert.equal(statuses.canCancelBooking("confirmed"), true);
  assert.equal(statuses.canCancelBooking("on_the_way"), false);
});
test("weekly schedule rejects duplicate days, null entries, and string booleans", () => {
  const schedule = Array.from({ length: 7 }, (_, dayOfWeek) => ({
    dayOfWeek,
    isAvailable: false,
    startTime: null,
    endTime: null,
  }));
  assert.equal(provider.parseWeeklySchedule(schedule).length, 7);
  assert.throws(() =>
    provider.parseWeeklySchedule([...schedule.slice(0, 6), schedule[0]]),
  );
  assert.throws(() =>
    provider.parseWeeklySchedule([null, ...schedule.slice(1)]),
  );
  assert.throws(() =>
    provider.parseWeeklySchedule([
      { ...schedule[0], isAvailable: "false" },
      ...schedule.slice(1),
    ]),
  );
});
test("service selection requires UUIDs and bounded integer minor-unit prices", () => {
  const item = {
    serviceId: "11111111-1111-1111-1111-111111111111",
    priceAgorot: 8000,
  };
  assert.deepEqual(provider.parseServiceSelections([item]), [item]);
  for (const price of [-1, 0, 1.5, "8000", 1e15])
    assert.throws(() =>
      provider.parseServiceSelections([{ ...item, priceAgorot: price }]),
    );
  assert.throws(() => provider.parseServiceSelections([null]));
});
test("JSON requests are bounded and require an object", async () => {
  const request = (body) =>
    new Request("https://example.test/api", { method: "POST", body });
  assert.deepEqual(await http.readJsonObject(request('{"rating":5}')), {
    rating: 5,
  });
  for (const body of ["null", "[]", "broken"])
    await assert.rejects(
      http.readJsonObject(request(body)),
      (error) => error.status === 400,
    );
  await assert.rejects(
    http.readJsonObject(request('"' + "a".repeat(40000) + '"')),
    (error) => error.status === 413,
  );
});
test("internal failures never expose SQL or credentials in client responses", async () => {
  const response = http.apiErrorResponse(
    new Error("postgres://private-secret-host"),
  );
  assert.equal(response.status, 500);
  assert.equal(
    JSON.stringify(await response.json()).includes("private-secret"),
    false,
  );
  assert.equal(
    http.apiErrorResponse(new http.ApiError(409, "Refresh required")).status,
    409,
  );
  assert.throws(() => http.textInput(42, "Address", 500));
  assert.throws(() => http.uuidInput("not-a-uuid"));
});
test("Arabic and English dictionaries keep every translation key aligned", () => {
  const en = require("../.work/test/src/locales/en").default;
  const ar = require("../.work/test/src/locales/ar").default;
  function keys(value, prefix = "") {
    return Object.entries(value)
      .flatMap(([key, item]) =>
        typeof item === "object"
          ? keys(item, `${prefix}${key}.`)
          : [`${prefix}${key}`],
      )
      .sort();
  }
  // Arabic has six plural categories; compare logical keys rather than suffix counts.
  const logicalKeys = (value) =>
    [
      ...new Set(
        keys(value).map((key) =>
          key.replace(/_(zero|one|two|few|many|other)$/, ""),
        ),
      ),
    ].sort();
  assert.deepEqual(logicalKeys(ar), logicalKeys(en));
});
