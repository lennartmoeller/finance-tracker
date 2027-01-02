import { createHash, randomBytes } from "node:crypto";
import { deleteCookie, getCookie, setCookie } from "@orpc/server/helpers";
import type { Pool } from "pg";

const cookie = "__Host-session";
const alive = "last_used_at > now() - interval '30 days'";

const hashOf = (token: string) => createHash("sha256").update(token).digest();

const sentHash = (headers: Headers) => hashOf(getCookie(headers, cookie) ?? "");

export async function startSession(db: Pool, resHeaders: Headers | undefined) {
  const token = randomBytes(32).toString("base64url");
  await db.query(`delete from sessions where not (${alive})`);
  await db.query("insert into sessions (token_hash) values ($1)", [
    hashOf(token),
  ]);
  setCookie(resHeaders, cookie, token, {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    // Browsers keep no cookie longer than 400 days.
    maxAge: 400 * 24 * 60 * 60,
  });
}

export const continueSession = async (db: Pool, headers: Headers) =>
  (
    await db.query(
      `update sessions set last_used_at = now() where token_hash = $1 and ${alive}`,
      [sentHash(headers)],
    )
  ).rowCount === 1;

export async function endSession(
  db: Pool,
  headers: Headers,
  resHeaders: Headers | undefined,
) {
  await db.query("delete from sessions where token_hash = $1", [
    sentHash(headers),
  ]);
  deleteCookie(resHeaders, cookie, { secure: true });
}
