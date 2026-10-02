const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { PGlite } = require("@electric-sql/pglite");
const { btree_gist } = require("@electric-sql/pglite/contrib/btree_gist");

/** Run actual SQL against isolated PostgreSQL WASM; no Neon credentials or network needed. */
test("migrations, interval conflicts, state races, audit, and rollback", async (t) => {
  const db = new PGlite({ extensions: { btree_gist } });
  try {
    const journal = JSON.parse(
      fs.readFileSync("drizzle/meta/_journal.json", "utf8"),
    );
    for (const entry of journal.entries)
      await db.exec(
        fs.readFileSync(path.join("drizzle", `${entry.tag}.sql`), "utf8"),
      );
    const category = "11111111-1111-1111-1111-111111111111";
    const service = "22222222-2222-2222-2222-222222222222";
    const provider = "33333333-3333-3333-3333-333333333333";
    await db.query(
      "INSERT INTO categories(id,name,slug) VALUES ($1,'Cleaning','cleaning')",
      [category],
    );
    await db.query(
      "INSERT INTO services(id,category_id,name,slug) VALUES ($1,$2,'Deep cleaning','deep-cleaning')",
      [service, category],
    );
    await db.query(
      "INSERT INTO service_providers(id,clerk_user_id,full_name,approval_status) VALUES($1,'user_test','Test provider','draft')",
      [provider],
    );
    await db.query(
      "INSERT INTO provider_services(provider_id,service_id,price_agorot) VALUES($1,$2,8000)",
      [provider, service],
    );
    const insertBooking = (time) =>
      db.query(
        "INSERT INTO bookings(customer_id,provider_id,service_id,price_agorot,booking_date,start_time,address) VALUES('customer_test',$1,$2,8000,'2026-10-10',$3,'Test address') RETURNING id",
        [provider, service, time],
      );
    await t.test("legacy imports fill non-null localized labels", async () => {
      const { rows } = await db.query(
        "SELECT name_en,name_ar FROM categories WHERE id=$1",
        [category],
      );
      assert.deepEqual(rows[0], { name_en: "Cleaning", name_ar: "Cleaning" });
    });
    const bookingId = (await insertBooking("09:30")).rows[0].id;
    await t.test(
      "overlapping requests fail even when their start times differ",
      async () => {
        await assert.rejects(
          insertBooking("10:00"),
          (error) => error.code === "23P01",
        );
        await insertBooking("10:30");
      },
    );
    await t.test(
      "compare-and-set preserves cancellation against a stale accept",
      async () => {
        await db.query(
          "UPDATE bookings SET status='cancelled' WHERE id=$1 AND status='pending'",
          [bookingId],
        );
        const result = await db.query(
          "UPDATE bookings SET status='confirmed' WHERE id=$1 AND status='pending' RETURNING id",
          [bookingId],
        );
        assert.equal(result.rows.length, 0);
        const { rows } = await db.query(
          "SELECT status FROM booking_events WHERE booking_id=$1 ORDER BY created_at,id",
          [bookingId],
        );
        assert.equal(rows.length, 2);
        assert.deepEqual(
          new Set(rows.map((row) => row.status)),
          new Set(["pending", "cancelled"]),
        );
        await insertBooking("09:30");
      },
    );
    await t.test(
      "database enforces status, rating, price, and working-day bounds",
      async () => {
        await assert.rejects(
          db.query("UPDATE bookings SET status='unknown' WHERE id=$1", [
            bookingId,
          ]),
          (error) => error.code === "23514",
        );
        await assert.rejects(
          db.query(
            "UPDATE provider_services SET price_agorot=-1 WHERE provider_id=$1",
            [provider],
          ),
          (error) => error.code === "23514",
        );
        await assert.rejects(
          db.query(
            "INSERT INTO provider_availability(provider_id,day_of_week,is_available) VALUES($1,8,false)",
            [provider],
          ),
          (error) => error.code === "23514",
        );
        await assert.rejects(
          db.query(
            "INSERT INTO reviews(booking_id,customer_id,provider_id,rating) VALUES($1,'customer_test',$2,6)",
            [bookingId, provider],
          ),
          (error) => error.code === "23514",
        );
      },
    );
    await t.test(
      "the actual provider replacement command rolls back deletion on a bad insert",
      async () => {
        // Supply only the SQL transport, preserving the production helper's query sequence.
        const Module = require("node:module");
        const originalLoad = Module._load;
        const sql = (strings, ...values) => ({
          query: strings.reduce(
            (query, part, index) =>
              query + part + (index < values.length ? `$${index + 1}` : ""),
            "",
          ),
          values,
        });
        sql.transaction = (queries) =>
          db.transaction(async (tx) => {
            for (const query of queries)
              await tx.query(query.query, query.values);
          });
        Module._load = function (request, parent, isMain) {
          if (
            request === "./db/client" &&
            parent?.filename.endsWith("provider-edits.js")
          )
            return { databaseSql: sql };
          return originalLoad.apply(this, arguments);
        };
        let edits;
        try {
          edits = require("../.work/test/src/lib/server/provider-edits");
        } finally {
          Module._load = originalLoad;
        }
        await assert.rejects(
          edits.replaceProviderServices(provider, "user_test", [
            {
              serviceId: "44444444-4444-4444-4444-444444444444",
              priceAgorot: 100,
            },
          ]),
        );
        assert.equal(
          (
            await db.query(
              "SELECT count(*)::int AS n FROM provider_services WHERE provider_id=$1",
              [provider],
            )
          ).rows[0].n,
          1,
        );
        await edits.replaceProviderServices(provider, "user_test", [
          { serviceId: service, priceAgorot: 9000 },
        ]);
        assert.equal(
          (
            await db.query(
              "SELECT price_agorot FROM provider_services WHERE provider_id=$1",
              [provider],
            )
          ).rows[0].price_agorot,
          9000,
        );
        await assert.rejects(
          edits.submitValidatedProvider(provider, "user_test"),
          (error) => error.status === 409,
        );
        await db.query(
          "UPDATE service_providers SET phone='+970599000000',city='Ramallah' WHERE id=$1",
          [provider],
        );
        await edits.replaceProviderAvailability(
          provider,
          "user_test",
          Array.from({ length: 7 }, (_, dayOfWeek) => ({
            dayOfWeek,
            isAvailable: dayOfWeek === 0,
            startTime: dayOfWeek === 0 ? "09:00" : null,
            endTime: dayOfWeek === 0 ? "17:00" : null,
          })),
        );
        await edits.submitValidatedProvider(provider, "user_test");
        assert.equal(
          (
            await db.query(
              "SELECT approval_status FROM service_providers WHERE id=$1",
              [provider],
            )
          ).rows[0].approval_status,
          "pending",
        );
        await assert.rejects(
          edits.replaceProviderServices(provider, "user_test", [
            { serviceId: service, priceAgorot: 10000 },
          ]),
          (error) => error.status === 409,
        );
        assert.equal(
          (
            await db.query(
              "SELECT price_agorot FROM provider_services WHERE provider_id=$1",
              [provider],
            )
          ).rows[0].price_agorot,
          9000,
        );
      },
    );
    await t.test(
      "inbox ownership, support ownership, resolution and submission limits",
      async () => {
        const Module = require("node:module");
        const originalLoad = Module._load;
        const { drizzle } = require("drizzle-orm/pglite");
        const sql = (strings, ...values) => {
          const query = strings.reduce(
            (q, part, index) =>
              q +
              part +
              (index < values.length
                ? String.fromCharCode(36) + (index + 1)
                : ""),
            "",
          );
          return {
            query,
            values,
            then(resolve, reject) {
              return db
                .query(query, values)
                .then((r) => r.rows)
                .then(resolve, reject);
            },
          };
        };
        sql.transaction = (queries) =>
          db.transaction(async (tx) => {
            const results = [];
            for (const query of queries)
              results.push((await tx.query(query.query, query.values)).rows);
            return results;
          });
        Module._load = function (request, parent) {
          if (
            request === "./db/client" &&
            parent?.filename.endsWith("customer-operations.js")
          )
            return {
              db: drizzle(db),
              databaseSql: sql,
            };
          return originalLoad.apply(this, arguments);
        };
        let operations;
        try {
          operations = require("../.work/test/src/lib/server/customer-operations");
        } finally {
          Module._load = originalLoad;
        }
        const customerInbox =
          await operations.listNotifications("customer_test");
        assert.ok(customerInbox.length >= 3);
        assert.equal(
          (await operations.listNotifications("stranger")).length,
          0,
        );
        await operations.markNotificationsRead("customer_test");
        assert.ok(
          (await operations.listNotifications("customer_test")).every(
            (item) => item.isRead,
          ),
        );
        assert.ok(
          (await operations.listNotifications("user_test")).some(
            (item) => !item.isRead,
          ),
        );
        await assert.rejects(
          operations.createSupportRequest("stranger", {
            bookingId,
            subject: "Issue",
            message: "Please review this booking",
          }),
          (error) => error.status === 404,
        );
        const request = await operations.createSupportRequest("customer_test", {
          bookingId,
          subject: "Issue",
          message: "Please review this booking",
        });
        assert.equal(
          (await operations.listSupportRequests("stranger")).length,
          0,
        );
        await operations.resolveSupportRequest(
          request.id,
          "Reviewed and resolved",
        );
        await assert.rejects(
          operations.resolveSupportRequest(
            request.id,
            "Overwrite previous resolution",
          ),
          (error) => error.status === 409,
        );
        assert.equal(
          (await operations.listSupportRequests("customer_test"))[0].resolution,
          "Reviewed and resolved",
        );
        for (let i = 0; i < 4; i++)
          await operations.createSupportRequest("customer_test", {
            subject: "Issue",
            message: "Additional issue details",
          });
        await assert.rejects(
          operations.createSupportRequest("customer_test", {
            subject: "Issue",
            message: "Additional issue details",
          }),
          (error) => error.status === 429,
        );
        await assert.rejects(
          db.query(
            "INSERT INTO support_requests(customer_id,subject,message) VALUES('customer_test','Bypass','Direct insert')",
          ),
          (error) => error.code === "P0001",
        );
      },
    );
    await t.test(
      "booking commands enforce server pricing, ownership and the full lifecycle",
      async () => {
        const Module = require("node:module");
        const originalLoad = Module._load;
        const { drizzle } = require("drizzle-orm/pglite");
        const sql = (strings, ...values) => {
          const query = strings.reduce(
            (q, part, index) =>
              q +
              part +
              (index < values.length
                ? String.fromCharCode(36) + (index + 1)
                : ""),
            "",
          );
          return {
            query,
            values,
            then(resolve, reject) {
              return db
                .query(query, values)
                .then((r) => r.rows)
                .then(resolve, reject);
            },
          };
        };
        sql.transaction = (queries) =>
          db.transaction(async (tx) => {
            const results = [];
            for (const query of queries)
              results.push((await tx.query(query.query, query.values)).rows);
            return results;
          });
        Module._load = function (request, parent) {
          if (
            request === "./db/client" &&
            /(?:booking-actions|provider-dashboard-actions|vehicle-actions)\.js$/.test(
              parent?.filename ?? "",
            )
          )
            return {
              db: drizzle(db),
              databaseSql: sql,
            };
          if (request.startsWith("@/domain/"))
            return originalLoad.call(
              this,
              path.resolve(
                ".work/test/src/domain",
                request.slice("@/domain/".length),
              ),
              parent,
            );
          return originalLoad.apply(this, arguments);
        };
        let actions, dashboard;
        try {
          actions = require("../.work/test/src/lib/server/booking-actions");
          dashboard = require("../.work/test/src/lib/server/provider-dashboard-actions");
        } finally {
          Module._load = originalLoad;
        }
        await db.query(
          "UPDATE service_providers SET approval_status='approved' WHERE id=$1",
          [provider],
        );
        const date = "2099-10-10";
        const day = new Date(`${date}T12:00:00Z`).getUTCDay();
        await db.query(
          "INSERT INTO provider_availability(provider_id,day_of_week,start_time,end_time) VALUES($1,$2,'09:30','13:30') ON CONFLICT(provider_id,day_of_week) DO UPDATE SET start_time='09:30',end_time='13:30',is_available=true",
          [provider, day],
        );
        const input = {
          customerId: "buyer",
          providerId: provider,
          serviceId: service,
          bookingDate: date,
          startTime: "09:30",
          address: "Customer address",
          priceAgorot: 1,
        };
        const booked = await actions.createBooking(input);
        assert.equal(booked.priceAgorot, 9000);
        await assert.rejects(actions.createBooking(input), /already booked/);
        assert.equal(
          await actions.getCustomerBookingById(booked.id, "stranger"),
          null,
        );
        await assert.rejects(
          actions.cancelCustomerBooking(booked.id, "stranger"),
          /not found/,
        );
        await assert.rejects(
          dashboard.updateProviderBookingStatus(
            "stranger",
            booked.id,
            "accept",
          ),
          /not found/,
        );
        await assert.rejects(
          actions.createCustomerBookingReview({
            bookingId: booked.id,
            customerId: "buyer",
            rating: 5,
          }),
          /Only completed/,
        );
        for (const action of ["accept", "on_the_way", "start", "complete"])
          await dashboard.updateProviderBookingStatus(
            "user_test",
            booked.id,
            action,
          );
        await assert.rejects(
          actions.cancelCustomerBooking(booked.id, "buyer"),
          /no longer/,
        );
        await assert.rejects(
          actions.createCustomerBookingReview({
            bookingId: booked.id,
            customerId: "stranger",
            rating: 5,
          }),
          /not found/,
        );
        const review = await actions.createCustomerBookingReview({
          bookingId: booked.id,
          customerId: "buyer",
          rating: 5,
          comment: "Completed well",
        });
        assert.equal(review.providerId, provider);
        await assert.rejects(
          actions.createCustomerBookingReview({
            bookingId: booked.id,
            customerId: "buyer",
            rating: 5,
          }),
          /already been reviewed/,
        );
        await assert.rejects(
          actions.createBooking({ ...input, startTime: "13:30" }),
          /outside provider working hours/,
        );
      },
    );
  } finally {
    await db.close();
  }
});
