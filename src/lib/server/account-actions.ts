import { BRAND } from "@/config/brand";
import { clerkClient } from "./auth";
import { ApiError } from "./http";

/** Store consent and onboarding in server-managed metadata so it follows the account across devices. */
export async function getAccountStatus(userId: string) {
  const user = await clerkClient.users.getUser(userId);
  const settings = user.privateMetadata?.craftly as
    { legalVersion?: string; onboardingVersion?: number } | undefined;
  return {
    guideCompleted: settings?.onboardingVersion === BRAND.onboardingVersion,
    onboarded:
      settings?.onboardingVersion === BRAND.onboardingVersion &&
      settings?.legalVersion === BRAND.legalVersion,
  };
}
export async function completeOnboarding(
  userId: string,
  body: Record<string, unknown>,
) {
  if (body.accepted !== true || body.version !== BRAND.legalVersion)
    throw new ApiError(400, "Current terms must be accepted");
  await clerkClient.users.updateUserMetadata(userId, {
    privateMetadata: {
      craftly: {
        legalVersion: BRAND.legalVersion,
        legalAcceptedAt: new Date().toISOString(),
        onboardingVersion: BRAND.onboardingVersion,
      },
    },
  });
  return { onboarded: true };
}
export async function requireAccountConsent(userId: string) {
  if (!(await getAccountStatus(userId)).onboarded)
    throw new ApiError(428, "Accept the current terms before booking");
}
