import { ORPCError } from "@orpc/server";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import type { Pool } from "pg";
import { issue, redeem } from "./challenges.ts";

const rpIdOf = (origin: string) => new URL(origin).hostname;

const expected = (origin: string) => ({
  expectedOrigin: origin,
  expectedRPID: rpIdOf(origin),
});

async function verified<Result extends { verified: boolean }>(
  verification: Promise<Result>,
) {
  const result = await verification.catch((error: unknown) => {
    console.error(error);
  });
  if (!result?.verified)
    throw new ORPCError("FORBIDDEN", {
      message: "The backend refused the passkey.",
    });
  return result as Extract<Result, { verified: true }>;
}

export const isPasskeySet = async (db: Pool) =>
  (await db.query("select from passkey")).rowCount === 1;

export const requestPasskey = async (origin: string) =>
  issue(
    "sign-in",
    await generateAuthenticationOptions({
      rpID: rpIdOf(origin),
      userVerification: "required",
    }),
  );

export async function checkPasskey(
  db: Pool,
  origin: string,
  response: AuthenticationResponseJSON,
) {
  const { rows } = await db.query<{ publicKey: Buffer }>(
    `select public_key as "publicKey" from passkey where credential_id = $1`,
    [response.id],
  );
  if (!rows[0])
    throw new ORPCError("FORBIDDEN", {
      message: "The finance tracker doesn't know this passkey.",
    });
  await verified(
    verifyAuthenticationResponse({
      ...expected(origin),
      expectedChallenge: redeem("sign-in"),
      response,
      // Passkeys in a password manager always report 0 uses, so the counter would detect no copy.
      credential: {
        id: response.id,
        publicKey: new Uint8Array(rows[0].publicKey),
        counter: 0,
      },
    }),
  );
}

export const requestPasskeyCreation = async (origin: string) =>
  issue(
    "creation",
    await generateRegistrationOptions({
      rpName: "Finance Tracker",
      rpID: rpIdOf(origin),
      userName: "Finance Tracker",
      // The same user each time, so a password manager replaces the old passkey instead of keeping both.
      userID: new TextEncoder().encode("owner"),
      authenticatorSelection: {
        residentKey: "required",
        userVerification: "required",
      },
    }),
  );

export async function createPasskey(
  db: Pool,
  origin: string,
  response: RegistrationResponseJSON,
) {
  const { registrationInfo } = await verified(
    verifyRegistrationResponse({
      ...expected(origin),
      expectedChallenge: redeem("creation"),
      response,
    }),
  );
  const { id, publicKey } = registrationInfo.credential;
  await db.query(
    `insert into passkey (credential_id, public_key) values ($1, $2)
    on conflict (id) do update set credential_id = excluded.credential_id, public_key = excluded.public_key`,
    [id, publicKey],
  );
}

export const removePasskey = (db: Pool) => db.query("delete from passkey");
