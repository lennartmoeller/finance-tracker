import { argon2, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { ORPCError } from "@orpc/server";
import type { Pool } from "pg";
import { withApiErrors } from "./database-errors.ts";

type StoredPassword = { salt: Buffer; hash: Buffer };

const derive = (password: string, salt: Buffer) =>
  promisify(argon2)("argon2id", {
    message: password,
    nonce: salt,
    parallelism: 1,
    tagLength: 32,
    memory: 65_536,
    passes: 3,
  });

export async function hashPassword(password: string): Promise<StoredPassword> {
  const salt = randomBytes(16);
  return { salt, hash: await derive(password, salt) };
}

export const matches = async (
  password: string,
  { salt, hash }: StoredPassword,
) => timingSafeEqual(await derive(password, salt), hash);

export const isPasswordSet = async (db: Pool) =>
  (await db.query("select from password")).rowCount === 1;

let nextAttempt = 0;

export async function checkPassword(db: Pool, password: string) {
  if (Date.now() < nextAttempt)
    throw new ORPCError("TOO_MANY_REQUESTS", {
      message: "Wait a second, then try again.",
    });
  nextAttempt = Date.now() + 1000;
  const { rows } = await db.query<StoredPassword>(
    "select salt, hash from password",
  );
  if (!rows[0] || !(await matches(password, rows[0])))
    throw new ORPCError("FORBIDDEN", { message: "Wrong password." });
  nextAttempt = 0;
}

export async function createPassword(db: Pool, password: string) {
  const { salt, hash } = await hashPassword(password);
  await withApiErrors(
    db.query("insert into password (salt, hash) values ($1, $2)", [salt, hash]),
  );
}

export async function updatePassword(db: Pool, password: string) {
  const { salt, hash } = await hashPassword(password);
  await db.query(
    `with updated as (update password set salt = $1, hash = $2)
    delete from sessions`,
    [salt, hash],
  );
}
