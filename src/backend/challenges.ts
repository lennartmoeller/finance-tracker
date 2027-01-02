type Purpose = "sign-in" | "creation";

const lifetime = 5 * 60_000;
const issued = new Map<string, Purpose>();

export function issue<Options extends { challenge: string }>(
  purpose: Purpose,
  options: Options,
) {
  const { challenge } = options;
  issued.set(challenge, purpose);
  setTimeout(() => issued.delete(challenge), lifetime).unref();
  return options;
}

// Anyone may request a challenge for signing in, while one for a new passkey proves that the current password was checked.
export const redeem = (purpose: Purpose) => (challenge: string) =>
  issued.get(challenge) === purpose && issued.delete(challenge);
