const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const { PGlite } = require("@electric-sql/pglite");
const { btree_gist } = require("@electric-sql/pglite/contrib/btree_gist");
const crypto = require("node:crypto");

test("account deletion is confirmed, atomic, private, retryable and blocks stale sessions", async () => {
  const pg = new PGlite({ extensions: { btree_gist } });
  const originalLoad = Module._load;
  const originalFetch = global.fetch;
  const envKeys = [
    "APPLE_TEAM_ID",
    "APPLE_KEY_ID",
    "APPLE_PRIVATE_KEY",
    "APPLE_NATIVE_CLIENT_ID",
    "APPLE_WEB_CLIENT_ID",
  ];
  const previousEnv = Object.fromEntries(
    envKeys.map((key) => [key, process.env[key]]),
  );
  const users = new Map(
    ["customer", "provider", "active", "apple", "partial"].map((id) => [
      id,
      { externalAccounts: id === "apple" ? [{ provider: "apple" }] : [] },
    ]),
  );
  let failDeletion = true;
  const clerk = {
    users: {
      getUser: async (id) => {
        if (!users.has(id)) throw { status: 404 };
        return users.get(id);
      },
      deleteUser: async (id) => {
        if (id === "customer" && failDeletion)
          throw new Error("Simulated outage");
        if (id === "partial") {
          users.delete(id);
          throw new Error("Lost response");
        }
        users.delete(id);
      },
      getUserOauthAccessToken: async () => ({
        data: [
          {
            token: "fake-access-token",
            idToken: `header.${Buffer.from(JSON.stringify({ aud: "test.native.client" })).toString("base64url")}.signature`,
          },
        ],
      }),
    },
  };
  try {
    for (const entry of JSON.parse(
      fs.readFileSync("drizzle/meta/_journal.json", "utf8"),
    ).entries)
      await pg.exec(fs.readFileSync(`drizzle/${entry.tag}.sql`, "utf8"));
    const sql = (strings, ...values) => {
      const query = strings.reduce(
        (q, p, i) => q + p + (i < values.length ? `$${i + 1}` : ""),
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
        for (const q of queries)
          results.push((await tx.query(q.query, q.values)).rows);
        return results;
      });
    Module._load = function (request, parent) {
      if (request === "./db/client") return { databaseSql: sql };
      if (
        request === "./auth" &&
        /(?:account-deletion|apple-revocation)\.js$/.test(
          parent?.filename ?? "",
        )
      )
        return { clerkClient: clerk };
      return originalLoad.apply(this, arguments);
    };
    const data = require("../.work/test/src/lib/server/account-deletion-data");
    const deletion = require("../.work/test/src/lib/server/account-deletion");
    const apple = require("../.work/test/src/lib/server/apple-revocation");
    Module._load = originalLoad;
    const provider = "33333333-3333-4333-8333-333333333333",
      second = "44444444-4444-4444-8444-444444444444",
      service = "caaf7200-0000-4000-8000-000000000001";
    await pg.query(
      "INSERT INTO service_providers(id,clerk_user_id,full_name,phone,email,bio,approval_status) VALUES($1,'provider','Private provider','+970599000000','private@example.test','Private biography','approved'),($2,'different_provider','Other provider',NULL,NULL,NULL,'approved')",
      [provider, second],
    );
    await pg.query(
      "INSERT INTO provider_services(provider_id,service_id,price_agorot) VALUES($1,$2,10000)",
      [provider, service],
    );
    const booking = (
      await pg.query(
        "INSERT INTO bookings(customer_id,provider_id,service_id,price_agorot,booking_date,start_time,address,contact_phone,notes,status) VALUES('customer',$1,$2,10000,'2099-10-10','09:00','Private address','+970599000001','Private note','confirmed') RETURNING id",
        [provider, service],
      )
    ).rows[0].id;
    await pg.query(
      "INSERT INTO vehicle_jobs(booking_id,make_model,plate,problem,return_address,quote_note) VALUES($1,'Private model','Private plate','Private problem','Private return address','Private quote')",
      [booking],
    );
    await pg.query(
      "INSERT INTO reviews(booking_id,customer_id,provider_id,rating,comment) VALUES($1,'customer',$2,5,'Private review')",
      [booking, provider],
    );
    await pg.query(
      "INSERT INTO support_requests(customer_id,subject,message) VALUES('customer','Private subject','Private message')",
    );
    await pg.query(
      'INSERT INTO booking_locations(booking_id,collection) VALUES($1,\'{"latitude":31.9,"longitude":35.2,"source":"pin"}\')',
      [booking],
    );
    await pg.query(
      "INSERT INTO saved_addresses(user_id,label,address,point) VALUES('customer','Home','Private address','{\"latitude\":31.9,\"longitude\":35.2,\"source\":\"pin\"}')",
    );
    await pg.query(
      "INSERT INTO favorite_services(user_id,service_id) VALUES('customer',$1)",
      [service],
    );
    await pg.query(
      "INSERT INTO push_devices(token,user_id) VALUES('ExpoPushToken[private]','customer')",
    );
    await assert.rejects(
      deletion.deleteAccount("customer", { confirm: false }),
      (e) => e.status === 400,
    );
    assert.equal(await data.deletionState("customer"), undefined);
    await assert.rejects(
      deletion.deleteAccount("customer", { confirm: true, userId: "provider" }),
      (e) => e.status === 503,
    );
    assert.equal(await data.deletionState("customer"), "prepared");
    await assert.rejects(
      data.assertAccountUsable("customer"),
      (e) => e.status === 403,
    );
    const sanitized = (
      await pg.query(
        "SELECT customer_id,address,contact_phone,notes,status,price_agorot FROM bookings WHERE id=$1",
        [booking],
      )
    ).rows[0];
    assert.match(sanitized.customer_id, /^deleted_/);
    assert.equal(sanitized.address, "[removed]");
    assert.equal(sanitized.contact_phone, null);
    assert.equal(sanitized.notes, null);
    assert.equal(sanitized.status, "cancelled");
    assert.equal(sanitized.price_agorot, 10000);
    const job = (
      await pg.query(
        "SELECT make_model,plate,problem,return_address,quote_note FROM vehicle_jobs WHERE booking_id=$1",
        [booking],
      )
    ).rows[0];
    assert.deepEqual(job, {
      make_model: "[removed]",
      plate: "[removed]",
      problem: "[removed]",
      return_address: "[removed]",
      quote_note: null,
    });
    for (const table of [
      "reviews",
      "support_requests",
      "notifications",
      "saved_addresses",
      "favorite_services",
      "push_devices",
      "push_outbox",
    ])
      assert.equal(
        (
          await pg.query(
            `SELECT count(*)::int AS n FROM ${table} WHERE ${["reviews", "support_requests"].includes(table) ? "customer_id" : "user_id"}='customer'`,
          )
        ).rows[0].n,
        0,
      );
    assert.equal(
      (
        await pg.query(
          "SELECT count(*)::int AS n FROM booking_locations WHERE booking_id=$1",
          [booking],
        )
      ).rows[0].n,
      0,
    );
    await assert.rejects(
      pg.query(
        "INSERT INTO bookings(customer_id,provider_id,service_id,price_agorot,booking_date,start_time,address) VALUES('customer',$1,$2,10000,'2099-10-10','11:00','Attempted new data')",
        [provider, service],
      ),
      (e) => e.code === "23514",
    );
    await assert.rejects(
      pg.query(
        "INSERT INTO support_requests(customer_id,subject,message) VALUES('customer','Attempt','Attempted new data')",
      ),
      (e) => e.code === "23514",
    );
    await assert.rejects(
      pg.query(
        "INSERT INTO reviews(booking_id,customer_id,provider_id,rating) VALUES($1,'customer',$2,5)",
        [booking, provider],
      ),
      (e) => e.code === "23514",
    );
    failDeletion = false;
    await deletion.deleteAccount("customer", { confirm: true });
    assert.equal(await data.deletionState("customer"), "complete");
    assert.equal(users.has("customer"), false);
    assert.equal(
      (
        await pg.query("SELECT customer_id FROM bookings WHERE id=$1", [
          booking,
        ])
      ).rows[0].customer_id,
      sanitized.customer_id,
    );
    await deletion.deleteAccount("customer", { confirm: true }); // completed retries do not contact a missing identity.
    await pg.query(
      "INSERT INTO bookings(customer_id,provider_id,service_id,price_agorot,booking_date,start_time,address,status) VALUES('active',$1,$2,10000,'2099-10-11','09:00','Active address','in_progress')",
      [provider, service],
    );
    for (const id of ["active", "provider"]) {
      await assert.rejects(
        deletion.deleteAccount(id, { confirm: true }),
        (e) => e.status === 409,
      );
      assert.equal(await data.deletionState(id), undefined);
      assert.equal(users.has(id), true);
    }
    await pg.query(
      "UPDATE bookings SET status='cancelled' WHERE customer_id='active'",
    );
    await deletion.deleteAccount("provider", { confirm: true });
    const removedProvider = (
      await pg.query(
        "SELECT clerk_user_id,full_name,phone,email,bio,is_active FROM service_providers WHERE id=$1",
        [provider],
      )
    ).rows[0];
    assert.deepEqual(removedProvider, {
      clerk_user_id: null,
      full_name: "[removed]",
      phone: null,
      email: null,
      bio: null,
      is_active: false,
    });
    await assert.rejects(
      pg.query(
        "INSERT INTO service_providers(clerk_user_id,full_name) VALUES('provider','Attempted rejoin')",
      ),
      (e) => e.code === "23514",
    );
    await assert.rejects(
      pg.query(
        "INSERT INTO bookings(customer_id,provider_id,service_id,price_agorot,booking_date,start_time,address) VALUES('other',$1,$2,10000,'2099-10-10','11:00','Inactive provider')",
        [provider, service],
      ),
      (e) => e.code === "23514",
    );
    await assert.rejects(
      deletion.deleteAccount("partial", { confirm: true }),
      (e) => e.status === 503,
    );
    assert.equal(users.has("partial"), false);
    await deletion.deleteAccount("partial", { confirm: true });
    assert.equal(await data.deletionState("partial"), "complete");
    // Apple configuration failure cannot begin personal-data removal.
    for (const key of envKeys) delete process.env[key];
    await assert.rejects(
      deletion.deleteAccount("apple", { confirm: true }),
      (e) => e.status === 503,
    );
    assert.equal(await data.deletionState("apple"), undefined);
    const { privateKey, publicKey } = crypto.generateKeyPairSync("ec", {
      namedCurve: "P-256",
    });
    Object.assign(process.env, {
      APPLE_TEAM_ID: "test-team",
      APPLE_KEY_ID: "test-key",
      APPLE_PRIVATE_KEY: privateKey.export({ type: "pkcs8", format: "pem" }),
      APPLE_NATIVE_CLIENT_ID: "test.native.client",
    });
    let revoked = false;
    global.fetch = async (url, init) => {
      assert.equal(url, "https://appleid.apple.com/auth/revoke");
      const body = init.body;
      assert.equal(body.get("client_id"), "test.native.client");
      assert.equal(body.get("token_type_hint"), "access_token");
      const [header, payload, signature] = body.get("client_secret").split(".");
      assert.equal(
        JSON.parse(Buffer.from(payload, "base64url").toString()).sub,
        "test.native.client",
      );
      assert.ok(
        crypto.verify(
          "sha256",
          Buffer.from(`${header}.${payload}`),
          { key: publicKey, dsaEncoding: "ieee-p1363" },
          Buffer.from(signature, "base64url"),
        ),
      );
      revoked = true;
      return new Response(null, { status: 200 });
    };
    await apple.revokeAppleAuthorizations("apple", true);
    assert.equal(revoked, true);
    global.fetch = async () => new Response(null, { status: 400 });
    await assert.rejects(
      deletion.deleteAccount("apple", { confirm: true }),
      (e) => e.status === 503,
    );
    assert.equal(await data.deletionState("apple"), undefined);
    global.fetch = async () => new Response(null, { status: 200 });
    await deletion.deleteAccount("apple", { confirm: true });
    assert.equal(await data.deletionState("apple"), "complete");
    assert.equal(users.has("apple"), false);
  } finally {
    Module._load = originalLoad;
    global.fetch = originalFetch;
    for (const key of envKeys) {
      if (previousEnv[key] === undefined) delete process.env[key];
      else process.env[key] = previousEnv[key];
    }
    await pg.close();
  }
});
