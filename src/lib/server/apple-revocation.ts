/** Apple credentials and tokens remain server-only and are never logged or persisted in the client. */
import { sign } from "node:crypto";
import { Buffer } from "node:buffer";
import { clerkClient } from "./auth";
import { ApiError } from "./http";
function configuredClient(audience?: unknown) {
  const clients = [
    process.env.APPLE_NATIVE_CLIENT_ID,
    process.env.APPLE_WEB_CLIENT_ID,
  ].filter((value): value is string => Boolean(value));
  if (typeof audience === "string" && clients.includes(audience))
    return audience;
  if (!audience && clients.length === 1) return clients[0];
  throw new ApiError(503, "Apple account removal needs server configuration");
}
/** Accept only a configured audience; the ID token is used for routing, never authentication. */
function audience(idToken?: string): unknown {
  if (!idToken) return undefined;
  try {
    return JSON.parse(
      Buffer.from(idToken.split(".")[1], "base64url").toString("utf8"),
    ).aud;
  } catch {
    throw new ApiError(503, "Apple account removal needs server configuration");
  }
}
function clientSecret(clientId: string) {
  const team = process.env.APPLE_TEAM_ID,
    keyId = process.env.APPLE_KEY_ID,
    key = process.env.APPLE_PRIVATE_KEY;
  if (!team || !keyId || !key)
    throw new ApiError(503, "Apple account removal needs server configuration");
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(
    JSON.stringify({ alg: "ES256", kid: keyId }),
  ).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      iss: team,
      iat: now,
      exp: now + 300,
      aud: "https://appleid.apple.com",
      sub: clientId,
    }),
  ).toString("base64url");
  const data = `${header}.${payload}`;
  const signature = sign("sha256", Buffer.from(data), {
    key: key.replaceAll("\\n", "\n"),
    dsaEncoding: "ieee-p1363",
  }).toString("base64url");
  return `${data}.${signature}`;
}
export async function revokeAppleAuthorizations(
  userId: string,
  hasApple: boolean,
) {
  if (!hasApple) return;
  const response = await clerkClient.users.getUserOauthAccessToken(
    userId,
    "apple",
  );
  if (!response.data.length)
    throw new ApiError(
      503,
      "Apple authorization could not be retrieved. Retry after signing in with Apple",
    );
  for (const token of response.data) {
    const clientId = configuredClient(audience(token.idToken));
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const r = await fetch("https://appleid.apple.com/auth/revoke", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret(clientId),
          token: token.token,
          token_type_hint: "access_token",
        }),
      });
      if (!r.ok)
        throw new ApiError(
          503,
          "Apple authorization could not be revoked. Please retry",
        );
    } finally {
      clearTimeout(timeout);
    }
  }
}
