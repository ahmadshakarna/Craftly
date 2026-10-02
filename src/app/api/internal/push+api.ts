import { timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
import { apiErrorResponse, ApiError } from "@/lib/server/http";
/** Deployment scheduler credential is server-only; signed-in users cannot trigger bulk sends. */
export async function POST(request: Request) {
  try {
    const expected = process.env.OPERATIONS_CRON_SECRET;
    const actual =
      request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
    if (
      !expected ||
      expected.length < 32 ||
      Buffer.byteLength(actual) !== Buffer.byteLength(expected) ||
      !timingSafeEqual(Buffer.from(actual), Buffer.from(expected))
    )
      throw new ApiError(401, "Unauthorized");
    const { dispatchPush, checkPushReceipts } =
      await import("@/lib/server/push-actions");
    const { queueAppointmentReminders } =
      await import("@/lib/server/reminder-actions");
    return Response.json({
      reminders: await queueAppointmentReminders(),
      dispatch: await dispatchPush(),
      receipts: await checkPushReceipts(),
    });
  } catch (e) {
    return apiErrorResponse(e);
  }
}
