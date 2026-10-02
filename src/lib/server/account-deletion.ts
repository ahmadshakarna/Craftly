import { clerkClient } from "./auth";
import { ApiError } from "./http";
import { revokeAppleAuthorizations } from "./apple-revocation";
import {
  checkDeletionAllowed,
  deletionState,
  finishAccountDeletion,
  prepareAccountDeletion,
} from "./account-deletion-data";
/** Only a confirmed request removes an account. A retry resumes after a partial external-service failure. */
export async function deleteAccount(
  userId: string,
  body: Record<string, unknown>,
) {
  if (body.confirm !== true)
    throw new ApiError(400, "Confirm account deletion");
  const state = await deletionState(userId);
  if (state === "complete") return { deleted: true };
  await checkDeletionAllowed(userId);
  let user;
  try {
    user = await clerkClient.users.getUser(userId);
  } catch (error) {
    if (state === "prepared" && (error as { status?: number }).status === 404) {
      await finishAccountDeletion(userId);
      return { deleted: true };
    }
    throw error;
  }
  await revokeAppleAuthorizations(
    userId,
    user.externalAccounts.some((account) =>
      ["apple", "oauth_apple"].includes(account.provider),
    ),
  );
  await prepareAccountDeletion(userId);
  try {
    await clerkClient.users.deleteUser(userId);
  } catch {
    throw new ApiError(
      503,
      "Personal data was removed. Retry to finish closing your sign-in account",
    );
  }
  await finishAccountDeletion(userId);
  return { deleted: true };
}
