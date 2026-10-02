const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const { PGlite } = require("@electric-sql/pglite");
const { btree_gist } = require("@electric-sql/pglite/contrib/btree_gist");
const { drizzle } = require("drizzle-orm/pglite");

/** Execute the production commands through an isolated PostgreSQL transport. */
test("vehicle pickup, quote consent, ownership, delivery and transactional rollback", async () => {
  const pg = new PGlite({ extensions: { btree_gist } });
  try {
    for (const entry of JSON.parse(
      fs.readFileSync("drizzle/meta/_journal.json", "utf8"),
    ).entries)
      await pg.exec(fs.readFileSync(`drizzle/${entry.tag}.sql`, "utf8"));
    const sql = (strings, ...values) => {
      const query = strings.reduce(
        (q, part, index) =>
          q + part + (index < values.length ? `$${index + 1}` : ""),
        "",
      );
      return {
        query,
        values,
        then(resolve, reject) {
          return pg
            .query(query, values)
            .then((r) => r.rows)
            .then(resolve, reject);
        },
      };
    };
    sql.transaction = (queries) =>
      pg.transaction(async (tx) => {
        const results = [];
        for (const query of queries)
          results.push((await tx.query(query.query, query.values)).rows);
        return results;
      });
    const original = Module._load;
    Module._load = function (request, parent) {
      if (request === "./db/client")
        return { db: drizzle(pg), databaseSql: sql };
      if (request.startsWith("@/domain/"))
        return original.call(
          this,
          path.resolve(
            ".work/test/src/domain",
            request.slice("@/domain/".length),
          ),
          parent,
        );
      return original.apply(this, arguments);
    };
    let bookings, dashboard, vehicles;
    try {
      bookings = require("../.work/test/src/lib/server/booking-actions");
      dashboard = require("../.work/test/src/lib/server/provider-dashboard-actions");
      vehicles = require("../.work/test/src/lib/server/vehicle-actions");
    } finally {
      Module._load = original;
    }
    const provider = "33333333-3333-4333-8333-333333333333";
    const strangerProvider = "44444444-4444-4444-8444-444444444444";
    const service = "caaf7200-0000-4000-8000-000000000001";
    await pg.query(
      "INSERT INTO service_providers(id,clerk_user_id,full_name,approval_status) VALUES($1,'mechanic','Mechanic','approved'),($2,'other_mechanic','Other mechanic','approved')",
      [provider, strangerProvider],
    );
    await pg.query(
      "INSERT INTO provider_services(provider_id,service_id,price_agorot) VALUES($1,$2,12000)",
      [provider, service],
    );
    const date = "2099-10-10";
    await pg.query(
      "INSERT INTO provider_availability(provider_id,day_of_week,start_time,end_time) VALUES($1,$2,'09:00','17:00')",
      [provider, new Date(`${date}T12:00:00Z`).getUTCDay()],
    );
    const input = {
      customerId: "customer",
      providerId: provider,
      serviceId: service,
      bookingDate: date,
      startTime: "09:00",
      address: "Pickup address",
      contactPhone: "+970599000000",
      vehicle: {
        makeModel: "Test car",
        plate: "12345",
        problem: "Engine does not start",
        returnAddress: "Return address",
      },
      priceAgorot: 1,
    };
    await assert.rejects(
      bookings.createBooking({ ...input, vehicle: undefined }),
      (e) => e.status === 400,
    );
    await assert.rejects(
      bookings.createBooking({ ...input, contactPhone: "invalid" }),
      (e) => e.status === 400,
    );
    const booking = await bookings.createBooking(input);
    assert.equal(booking.priceAgorot, 12000);
    assert.equal(booking.contactPhone, input.contactPhone);
    await assert.rejects(bookings.createBooking(input), /already booked/);
    assert.equal(
      (await pg.query("SELECT count(*)::int AS n FROM vehicle_jobs")).rows[0].n,
      1,
    );
    await assert.rejects(
      vehicles.getVehicleJob("stranger", booking.id),
      (e) => e.status === 404,
    );
    await assert.rejects(
      vehicles.getVehicleJob("other_mechanic", booking.id),
      (e) => e.status === 404,
    );
    await assert.rejects(
      vehicles.updateVehicleJob("mechanic", booking.id, {
        action: "picked_up",
        version: 0,
      }),
      (e) => e.status === 409,
    );
    for (const action of ["accept", "on_the_way", "start"])
      await dashboard.updateProviderBookingStatus(
        "mechanic",
        booking.id,
        action,
      );
    let job = await vehicles.getVehicleJob("mechanic", booking.id);
    assert.equal(job.providerActor, true);
    assert.equal(
      (await vehicles.getVehicleJob("customer", booking.id)).providerActor,
      false,
    );
    for (const action of ["picked_up", "diagnosing"])
      job = await vehicles.updateVehicleJob("mechanic", booking.id, {
        action,
        version: job.version,
      });
    await assert.rejects(
      vehicles.updateVehicleJob("mechanic", booking.id, {
        action: "quote",
        version: job.version,
        quoteAgorot: -1,
        quoteNote: "Repair description",
      }),
      (e) => e.status === 400,
    );
    job = await vehicles.updateVehicleJob("mechanic", booking.id, {
      action: "quote",
      version: job.version,
      quoteAgorot: 20000,
      quoteNote: "Starter replacement. Estimated two days.",
    });
    const oldVersion = job.version;
    job = await vehicles.updateVehicleJob("mechanic", booking.id, {
      action: "quote",
      version: job.version,
      quoteAgorot: 25000,
      quoteNote: "Revised parts quote. Estimated two days.",
    });
    await assert.rejects(
      vehicles.updateVehicleJob("customer", booking.id, {
        action: "approve_quote",
        version: oldVersion,
      }),
      (e) => e.status === 409,
    );
    await assert.rejects(
      vehicles.updateVehicleJob("mechanic", booking.id, {
        action: "repairing",
        version: job.version,
      }),
      (e) => e.status === 409,
    );
    await assert.rejects(
      vehicles.updateVehicleJob("customer", booking.id, {
        action: "delivered",
        version: job.version,
      }),
      (e) => e.status === 409,
    );
    await assert.rejects(
      dashboard.updateProviderBookingStatus("mechanic", booking.id, "complete"),
      (e) => e.cause?.code === "23514" || e.code === "23514",
    );
    job = await vehicles.updateVehicleJob("customer", booking.id, {
      action: "approve_quote",
      version: job.version,
    });
    assert.equal(job.status, "repairing");
    assert.equal(job.quoteAgorot, 25000);
    assert.ok(job.approvedAt);
    await assert.rejects(
      vehicles.updateVehicleJob("mechanic", booking.id, {
        action: "quote",
        version: job.version,
        quoteAgorot: 30000,
        quoteNote: "Attempted price increase after consent",
      }),
      (e) => e.status === 409,
    );
    await assert.rejects(
      vehicles.updateVehicleJob("customer", booking.id, {
        action: "approve_quote",
        version: job.version,
      }),
      (e) => e.status === 409,
    );
    for (const action of ["returning", "delivered"])
      job = await vehicles.updateVehicleJob("mechanic", booking.id, {
        action,
        version: job.version,
      });
    await dashboard.updateProviderBookingStatus(
      "mechanic",
      booking.id,
      "complete",
    );
    assert.equal(
      (await bookings.getCustomerBookingById(booking.id, "customer")).booking
        .status,
      "completed",
    );
    const events = (
      await pg.query(
        "SELECT status,quote_agorot,approved_at FROM vehicle_events WHERE booking_id=$1 ORDER BY version",
        [booking.id],
      )
    ).rows;
    assert.deepEqual(
      events.map((e) => e.status),
      [
        "awaiting_pickup",
        "picked_up",
        "diagnosing",
        "quote_pending",
        "quote_pending",
        "repairing",
        "returning",
        "delivered",
      ],
    );
    assert.equal(events[5].quote_agorot, 25000);
    assert.ok(events[5].approved_at);
    assert.ok(
      (
        await pg.query(
          "SELECT count(*)::int AS n FROM notifications WHERE user_id='customer' AND status='vehicle_quote_pending'",
        )
      ).rows[0].n >= 2,
    );
    // Declining a quote must still allow return without authorizing paid repairs.
    const declinedBooking = await bookings.createBooking({
      ...input,
      startTime: "12:00",
    });
    for (const action of ["accept", "on_the_way", "start"])
      await dashboard.updateProviderBookingStatus(
        "mechanic",
        declinedBooking.id,
        action,
      );
    let declined = await vehicles.getVehicleJob("mechanic", declinedBooking.id);
    for (const action of ["picked_up", "diagnosing"])
      declined = await vehicles.updateVehicleJob(
        "mechanic",
        declinedBooking.id,
        { action, version: declined.version },
      );
    declined = await vehicles.updateVehicleJob("mechanic", declinedBooking.id, {
      action: "quote",
      version: declined.version,
      quoteAgorot: 50000,
      quoteNote: "Work requires expensive parts. Two days.",
    });
    declined = await vehicles.updateVehicleJob("customer", declinedBooking.id, {
      action: "decline_quote",
      version: declined.version,
    });
    assert.equal(declined.status, "quote_declined");
    assert.equal(declined.approvedAt, null);
    assert.ok(declined.declinedAt);
    await assert.rejects(
      vehicles.updateVehicleJob("mechanic", declinedBooking.id, {
        action: "repairing",
        version: declined.version,
      }),
      (e) => e.status === 409,
    );
    for (const action of ["returning", "delivered"])
      declined = await vehicles.updateVehicleJob(
        "mechanic",
        declinedBooking.id,
        { action, version: declined.version },
      );
    await dashboard.updateProviderBookingStatus(
      "mechanic",
      declinedBooking.id,
      "complete",
    );
    assert.equal(declined.approvedAt, null);
    // Force the second insert to fail: the booking, its audit and its inbox must roll back.
    await pg.exec(
      "CREATE FUNCTION fail_test_vehicle() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'forced rollback'; END; $$; CREATE TRIGGER forced_test_failure BEFORE INSERT ON vehicle_jobs FOR EACH ROW EXECUTE FUNCTION fail_test_vehicle();",
    );
    await assert.rejects(
      bookings.createBooking({ ...input, startTime: "11:00" }),
    );
    assert.equal(
      (await pg.query("SELECT count(*)::int AS n FROM bookings")).rows[0].n,
      2,
    );
  } finally {
    await pg.close();
  }
});

test("onboarding requires current explicit consent and preserves server metadata", async () => {
  const original = Module._load;
  const users = new Map([
    [
      "first",
      {
        privateMetadata: { role: "admin" },
        unsafeMetadata: {
          craftly: { legalVersion: "2026-10-02.2", onboardingVersion: 1 },
        },
      },
    ],
  ]);
  const client = {
    users: {
      getUser: async (id) => users.get(id),
      updateUserMetadata: async (id, update) => {
        const user = users.get(id);
        user.privateMetadata = {
          ...user.privateMetadata,
          ...update.privateMetadata,
        };
      },
    },
  };
  Module._load = function (request, parent) {
    if (request === "./auth" && parent?.filename.endsWith("account-actions.js"))
      return { clerkClient: client };
    if (request === "@/config/brand")
      return original.call(
        this,
        path.resolve(".work/test/src/config/brand"),
        parent,
      );
    return original.apply(this, arguments);
  };
  let account;
  try {
    account = require("../.work/test/src/lib/server/account-actions");
  } finally {
    Module._load = original;
  }
  assert.equal((await account.getAccountStatus("first")).onboarded, false);
  await assert.rejects(
    account.requireAccountConsent("first"),
    (e) => e.status === 428,
  );
  for (const body of [
    { accepted: false, version: "2026-10-02.2" },
    { accepted: true, version: "old" },
  ])
    await assert.rejects(
      account.completeOnboarding("first", body),
      (e) => e.status === 400,
    );
  await account.completeOnboarding("first", {
    accepted: true,
    version: "2026-10-02.2",
    userId: "another-user",
  });
  assert.equal((await account.getAccountStatus("first")).onboarded, true);
  assert.equal(users.get("first").privateMetadata.role, "admin");
  assert.ok(users.get("first").privateMetadata.craftly.legalAcceptedAt);
  assert.equal(users.has("another-user"), false);
  users.get("first").privateMetadata.craftly.legalVersion = "old";
  const updatedPolicy = await account.getAccountStatus("first");
  assert.equal(updatedPolicy.onboarded, false);
  assert.equal(updatedPolicy.guideCompleted, true);
});

