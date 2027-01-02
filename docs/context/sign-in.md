# Sign-in

Why the finance tracker signs its one user in by itself, with one passkey and a password, how long a browser stays signed in, how the first password is set and a forgotten one reset, and what a change in the settings asks for.

## The finance tracker checks the sign-in itself

**Id:** 38c7c6fc-25a8-41cf-b18a-365814e5e00b
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** conversation with the maintainer in the planning of the sign-in, 2027-01-01

The backend signs the one user in and the frontend shows the sign-in screen, with `@simplewebauthn/server` and `@simplewebauthn/browser` for the passkey and `node:crypto` for the password.

**Reason:** nothing more runs beside the release, it works in Compose too, and every other application of the home network already has a login of its own, so a shared gate would serve this one alone.

**Rejected alternative:** Better Auth, whose users, accounts and sessions and 17 direct dependencies serve many users.

**Rejected alternative:** a login service in front, such as Pocket ID with Tinyauth or Authelia, which is one or two more services to run, update and back up, and needs a way around it for the browser extension.

**Rejected alternative:** one-time codes as the password's second factor, because a password manager would hold both, the address is reachable only from the LAN and the VPN, and setting codes up needs a QR code, a further field and protection against reuse.

**Consequence:** a small amount of security code of the repository's own to maintain.

## The first password needs the API token, and a forgotten one is removed in the database

**Id:** b80d7472-ca00-4693-9180-97d470b8b501
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** conversation with the maintainer in the planning of the sign-in, 2027-01-01; the mock rounds of the same day
**See:** sign-in.md#the-finance-tracker-checks-the-sign-in-itself — 38c7c6fc-25a8-41cf-b18a-365814e5e00b — as of 2027-01-01

As long as no password is stored, every address shows a setup screen that takes the API token and a new password, and the user signs in with it afterwards.
Once a password is stored, the API token sets none, the sign-in screen offers only the passkey and the password, and a forgotten password is removed in the database, which opens the setup again.
The database keeps only the password's Argon2id hash.

**Reason:** a release goes live in the home network without the user at the screen, and the token keeps anyone else there from setting the first password.

**Reason:** a way to a new password on the sign-in screen confused the maintainer, who wants a forgotten password reset in the database.

**Rejected alternative:** the first visitor sets the password, which leaves that gap open.

**Rejected alternative:** the API token and a new password behind a button on the sign-in screen, for the first start and a forgotten password alike.

**Rejected alternative:** the password as a value in the deployment's Secret, whose change needs a commit there; the API token as the password, which is hard to type and shared with the extension.

**Consequence:** the reset removes the sessions too, because a browser still signed in would not see the setup.

## A browser stays signed in until 30 days after its last visit

**Id:** 30823380-efec-46ef-b4f2-6d6b472627ee
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** conversation with the maintainer in the planning of the sign-in, 2027-01-01
**See:** sign-in.md#the-finance-tracker-checks-the-sign-in-itself — 38c7c6fc-25a8-41cf-b18a-365814e5e00b — as of 2027-01-01

The cookie `__Host-session` holds a random token, and the table `sessions` its SHA-256 hash and last use.
Signing out ends the browser's session at once, and a changed password ends every session.

**Reason:** a device in regular use practically never signs in again, and a leaked or restored backup holds no usable session.

**Rejected alternative:** 7 days since the last visit; until the browser closes, which a restored session undermines; 1 hour without use, which asks several times a day.

**Rejected alternative:** a signed cookie without a table, which stays valid after signing out if someone copied it.

**Consequence:** whoever holds an unlocked device sees the finances, and so does a coding agent working in a browser that is signed in.

**Consequence:** a browser drops the cookie 400 days after signing in, the longest it keeps any, so even a device in daily use signs in again then.

**Consequence:** removing the passkey does not end the sessions it started, while changing the password does.

## The security settings open only with the current password

**Id:** 61822258-52c4-4a54-bca8-010e4fdb2c9c
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** conversation with the maintainer in the mock rounds of the sign-in and the trial of the built screens, 2027-01-01
**See:** sign-in.md#the-first-password-needs-the-api-token-and-a-forgotten-one-is-removed-in-the-database — b80d7472-ca00-4693-9180-97d470b8b501 — as of 2027-01-01

The settings' Security tab asks for the current password and shows the password and the passkey only once it is right, until the user leaves the tab.
Each change there sends the current password again, which the backend checks.

**Reason:** unknown why a change asks for the password at all; the maintainer wanted the field as a guard in front of the settings rather than one more field among them.

**Reason:** the backend checks every change, because the tab's guard alone stops nobody who calls the API.

**Rejected alternative:** a signed-in browser changes both without asking again, because a passkey user may not remember the password.

**Rejected alternative:** one field for the current password above both settings, which each change reads, as first built.

**Rejected alternative:** the backend remembering in the session that the password was checked, which needs a column and a time limit.

**Consequence:** whoever signs in with the passkey and forgot the password changes neither without the database.

**Consequence:** the backend keeps the challenges for signing in and for a new passkey apart: anyone may request the first kind, so taking it for a new passkey would get around the current password.

## There is one passkey, without a name, a date or a use counter

**Id:** 78bfdd79-470e-4523-9d31-315d9dc289f4
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** conversation with the maintainer in the planning of the sign-in, 2027-01-01; the mock rounds and the trial of the built screens, the same day
**See:** sign-in.md#the-finance-tracker-checks-the-sign-in-itself — 38c7c6fc-25a8-41cf-b18a-365814e5e00b — as of 2027-01-01

The table `passkey` holds one row, and the settings show whether there is a passkey, with a button that adds or removes it.

**Reason:** the maintainer needs no second passkey, and for a single one the only information is that it exists and can be removed.

**Reason:** passkeys in a password manager always report 0 uses, so storing the counter would detect no copy and cost a write at each sign-in.

**Rejected alternative:** a list of named passkeys; the day the passkey was added, as first built.

**Consequence:** a device that the passkey does not reach signs in with the password.

**Consequence:** a copied hardware key goes unnoticed.

## A wrong password blocks the next check for a second, and a password has at least 12 characters

**Id:** 0b90ba04-175e-41f5-a3fa-4eaf543964ad
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** the coding agent's proposal, confirmed by the maintainer with the plan and, for the right password, with the security settings' mock, 2027-01-01
**See:** sign-in.md#the-finance-tracker-checks-the-sign-in-itself — 38c7c6fc-25a8-41cf-b18a-365814e5e00b — as of 2027-01-01

The block counts for the whole backend, for signing in and for the current password in the settings alike, and a right password lifts it.

**Reason:** it takes a few lines and makes guessing hopeless at that length.

**Reason:** the security settings check the password when they open and again with each change, which may follow within the second.

**Rejected alternative:** a lock after several wrong attempts, with which anyone in the LAN could lock the user out.

**Rejected alternative:** one check per second whatever its outcome, as first built, which refuses a change made right after the settings open.

**Consequence:** someone who keeps guessing blocks signing in with the password meanwhile, but not with the passkey.

## Passkeys are checked against a fixed address

**Id:** fcfb5a67-7391-45dd-80c5-5dd7068c9123
**Type:** decision
**Type:** constraint
**Status:** active
**Evidence:** confirmed
**Source:** a security review in the home network's planning and the plan confirmed by the maintainer, 2027-01-01; https://web.dev/articles/webauthn-rp-id, 2026-12-31
**Revisit when:** the finance tracker gets another host name
**See:** sign-in.md#the-finance-tracker-checks-the-sign-in-itself — 38c7c6fc-25a8-41cf-b18a-365814e5e00b — as of 2027-01-01

`ORIGIN` tells the backend the one address users open, which the chart takes as the required value `origin`.

**Reason:** browsers offer passkeys only over HTTPS on a domain name, with `http://localhost` as the exception, and bind each to its host name.

**Rejected alternative:** the address from a request's headers, which another page on the same domain could choose.

**Consequence:** a deployment without `origin` does not render, and a changed host name makes the stored passkey useless, so the user signs in with the password and adds a new one.

## `@simplewebauthn/browser` stays although browsers convert passkeys to JSON themselves

**Id:** 86b2b7fb-af40-45d1-87f5-b8c89e6f4633
**Type:** workaround
**Status:** active
**Evidence:** inferred
**Source:** users' reports in 1Password's forum, https://1password.community/discussions/1password/issues-with-publickeycredential-tojson-and-passkeys/158327, 2027-01-01
**Verification:** uncorroborated — the failure was not reproduced here
**Revisit when:** 1Password and Bitwarden answer with passkeys whose toJSON works in Firefox
**See:** sign-in.md#the-finance-tracker-checks-the-sign-in-itself — 38c7c6fc-25a8-41cf-b18a-365814e5e00b — as of 2027-01-01

Browsers have `toJSON()` for a passkey's answer, which would replace the library's two calls.

**Reason:** users report that 1Password's and Bitwarden's extensions break that call, in Firefox as "result.toJSON is not a function".
