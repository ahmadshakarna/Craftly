import { ApiError, textInput } from "./http";
import { databaseSql } from "./db/client";
/** Re-registering a device replaces its owner; notifications carry no private booking details. */
export async function registerPush(
  userId: string,
  body: Record<string, unknown>,
) {
  const token = textInput(body.token, "Device token", 200);
  if (!/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$/.test(token))
    throw new ApiError(400, "Invalid push token");
  if (typeof body.enabled !== "boolean")
    throw new ApiError(400, "Choose notification setting");
  if (body.enabled) {
    await databaseSql`INSERT INTO push_devices(token,user_id,enabled) VALUES(${token},${userId},true) ON CONFLICT(token) DO UPDATE SET user_id=excluded.user_id,enabled=true,updated_at=now()`;
  } else
    await databaseSql`DELETE FROM push_devices WHERE token=${token} AND user_id=${userId}`;
}
/** Leases prevent simultaneous workers claiming an event. Delivery remains at-least-once, not guaranteed exactly-once. */
export async function dispatchPush() {
  if (process.env.PUSH_ENABLED !== "true")
    return { enabled: false, processed: 0 };
  // A worker crashing on its final attempt must leave a visible failure, not a permanent lease.
  await databaseSql`UPDATE push_outbox SET state='failed',lease_until=NULL,updated_at=now() WHERE state='sending' AND lease_until<now() AND attempts>=5`;
  const rows =
    await databaseSql`UPDATE push_outbox SET state='sending',attempts=attempts+1,lease_until=now()+interval '2 minutes',updated_at=now() WHERE id IN(SELECT id FROM push_outbox WHERE ((state='pending' AND (attempts=0 OR updated_at<now()-interval '1 minute'*power(2,attempts))) OR(state='sending' AND lease_until<now())) AND attempts<5 ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 20) RETURNING id,user_id`;
  let processed = 0;
  for (const row of rows) {
    try {
      const devices =
        await databaseSql`SELECT token FROM push_devices WHERE user_id=${row.user_id} AND enabled=true ORDER BY updated_at DESC LIMIT 10`;
      if (!devices.length) {
        await databaseSql`UPDATE push_outbox SET state='sent',lease_until=NULL WHERE id=${row.id}::uuid`;
        continue;
      }
      const r = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        signal: AbortSignal.timeout(10000),
        headers: {
          "Content-Type": "application/json",
          ...(process.env.EXPO_PUSH_ACCESS_TOKEN
            ? { Authorization: `Bearer ${process.env.EXPO_PUSH_ACCESS_TOKEN}` }
            : {}),
        },
        body: JSON.stringify(
          devices.map((d) => ({
            to: d.token,
            title: "Craftly",
            body: "عندك تحديث جديد. افتح التطبيق لمشاهدته. / You have a new update.",
            sound: "default",
            data: { screen: "notifications" },
          })),
        ),
      });
      if (!r.ok) throw new Error("Push unavailable");
      const data = await r.json();
      if (!Array.isArray(data.data) || data.data.length !== devices.length)
        throw new Error("Invalid tickets");
      const tickets = [];
      let retry = false;
      for (let i = 0; i < data.data.length; i++) {
        const ticket = data.data[i];
        if (ticket.status === "ok" && typeof ticket.id === "string")
          tickets.push({ id: ticket.id, token: devices[i].token });
        else if (ticket.details?.error === "DeviceNotRegistered")
          await databaseSql`DELETE FROM push_devices WHERE token=${devices[i].token} AND user_id=${row.user_id}`;
        else retry = true;
      }
      // Persist successful tickets; do not resend successful recipients solely due to another device failure.
      await databaseSql`UPDATE push_outbox SET state=${retry ? "failed" : "sent"},ticket_ids=${JSON.stringify(tickets)}::jsonb,lease_until=NULL,updated_at=now() WHERE id=${row.id}::uuid`;
      processed++;
    } catch {
      await databaseSql`UPDATE push_outbox SET state=CASE WHEN attempts>=5 THEN 'failed' ELSE 'pending' END,lease_until=NULL,updated_at=now() WHERE id=${row.id}::uuid`;
    }
  }
  return { enabled: true, processed };
}
/** Receipts detect later APNs/FCM rejection; tickets alone never establish device delivery. */
export async function checkPushReceipts() {
  if (process.env.PUSH_ENABLED !== "true") return { checked: 0 };
  // Expo receipts expire; an unconfirmed ticket must become a visible failure for operations.
  await databaseSql`UPDATE push_outbox SET state='failed',ticket_ids=NULL WHERE state IN ('sent','failed') AND ticket_ids IS NOT NULL AND jsonb_array_length(ticket_ids)>0 AND updated_at<now()-interval '24 hours'`;
  const rows =
    await databaseSql`SELECT id,user_id,state,ticket_ids FROM push_outbox WHERE state IN ('sent','failed') AND ticket_ids IS NOT NULL AND jsonb_array_length(ticket_ids)>0 AND updated_at<now()-interval '15 minutes' LIMIT 20`;
  for (const row of rows) {
    const tickets = row.ticket_ids as { id: string; token: string }[];
    try {
      const r = await fetch("https://exp.host/--/api/v2/push/getReceipts", {
        method: "POST",
        signal: AbortSignal.timeout(10000),
        headers: {
          "Content-Type": "application/json",
          ...(process.env.EXPO_PUSH_ACCESS_TOKEN
            ? { Authorization: `Bearer ${process.env.EXPO_PUSH_ACCESS_TOKEN}` }
            : {}),
        },
        body: JSON.stringify({ ids: tickets.map((t) => t.id) }),
      });
      if (!r.ok) continue;
      const data = await r.json();
      let complete = true,
        failed = row.state === "failed";
      for (const t of tickets) {
        const receipt = data.data?.[t.id];
        if (!receipt) {
          complete = false;
          continue;
        }
        if (receipt.status === "error") {
          failed = true;
          if (receipt.details?.error === "DeviceNotRegistered")
            await databaseSql`DELETE FROM push_devices WHERE token=${t.token} AND user_id=${row.user_id}`;
        }
      }
      if (complete)
        await databaseSql`UPDATE push_outbox SET ticket_ids=NULL,state=${failed ? "failed" : "sent"},updated_at=now() WHERE id=${row.id}::uuid`;
    } catch {}
  }
  return { checked: rows.length };
}
