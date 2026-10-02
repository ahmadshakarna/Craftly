/** HTTP boundary: authenticate protected operations and keep server-only logic outside client bundles. */
import { apiErrorResponse, readJsonObject, textInput } from "@/lib/server/http";
// ========================================
// GET CURRENT APPLICATION
// ========================================

export async function GET(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");

    const clerkUserId = await requireUserId(request);

    const { getProviderApplication } =
      await import("@/lib/server/provider-application-actions");

    const application = await getProviderApplication(clerkUserId);

    return Response.json({
      application,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

// ========================================
// SAVE DRAFT
// ========================================

export async function POST(request: Request) {
  try {
    const { requireUserId } = await import("@/lib/server/auth");

    // مهم:
    // الـuser ID يأتي من Clerk token
    // وليس من body
    const clerkUserId = await requireUserId(request);

    const body = await readJsonObject(request);

    const { fullName, phone, email, city, bio, experienceYears } = body;

    const { saveProviderDraft } =
      await import("@/lib/server/provider-application-actions");

    const application = await saveProviderDraft(clerkUserId, {
      fullName: textInput(fullName, "Full name", 120, true),

      phone: textInput(phone, "Phone number", 30, true),

      email: textInput(email, "Email", 254, false),

      city: textInput(city, "City", 120, true),

      bio: textInput(bio, "Bio", 2000, false),

      experienceYears: Number(experienceYears ?? 0),
    });

    return Response.json({
      application,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
