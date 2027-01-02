# API

The backend serves oRPC procedures under `/rpc`, which [`contract.ts`](../../src/shared/contract.ts) defines with their input and output schemas.
Every procedure needs a session or the API token, as [Sign-in](./sign-in.md) shows, except the three that start a session.
The backend refuses every call without the header `X-CSRF-Token: orpc`, which the shared client and the price fill send and another website cannot.

| Procedure | Caller | Does |
| --- | --- | --- |
| `session.create` | Frontend, signed out | Signs the browser in with the password |
| `session.requestPasskey` | Frontend, signed out | Returns a challenge for the passkey to sign |
| `session.createByPasskey` | Frontend, signed out | Signs the browser in with the challenge the passkey signed |
| `session.remove` | Frontend | Signs the browser out |
| `password.create` | Frontend, with the API token entered on the setup screen | Sets the first password |
| `password.check` | Frontend | Checks the current password, which opens the security settings |
| `password.update` | Frontend | Changes the password, given the current one, and signs every other browser out |
| `passkey.exists` | Frontend | Returns whether there is a passkey |
| `passkey.requestCreation` | Frontend | Returns a challenge for a new passkey, given the current password |
| `passkey.create` | Frontend | Stores the new passkey in place of any earlier one |
| `passkey.remove` | Frontend | Removes the passkey, given the current password |
| `account.create` | Browser extension, frontend | Creates an account from its name, bank, type and number |
| `account.list` | Browser extension, frontend | Lists every account with its last sync, start balance and closed mark |
| `account.update` | Browser extension, frontend | Changes an account's name, start balance and closed mark |
| `account.remove` | Browser extension, frontend | Removes an account with its transactions |
| `sync` | Browser extension, frontend | Ingests an account's raw transactions from a sync or an upload, as [Ingestion](./ingestion.md) shows |
| `transaction.list` | Frontend | Starts fetching the missing logos without waiting, as [Logos](./logos.md) shows, and lists every normalized transaction, newest first, with its security's name and light and dark logo path, the transaction on another account it forms a transfer with and that transfer's proof or pin, its "not a transfer" mark, its probable transfer partner or named bank, its annotation with its splits, and otherwise the brand its [rules](./rules.md) assign and the category set by hand or else by the rules |
| `transaction.annotate` | Frontend | Sets or clears a transaction's annotation in one statement: a category set by hand on a cash transaction, a note on any, and a cash transaction's splits, each with its amount, category set by hand and note |
| `transfer.pin` | Frontend | Pins two transactions of opposite equal amounts on two accounts together as a transfer |
| `transfer.exclude` | Frontend | Marks transactions as no transfer |
| `transfer.release` | Frontend | Removes the pins and marks of transactions, handing them back to the automatic pairing |
| `brand.list` | Frontend | Starts fetching the missing logos without waiting, as [Logos](./logos.md) shows, and lists every brand with its domain, light and dark logo path and rules |
| `brand.create` | Frontend | Creates a brand from its name and domain, with its rules, and returns its id |
| `brand.update` | Frontend | Changes a brand's name, domain and rules |
| `brand.remove` | Frontend | Removes a brand with its rules and logo |
| `category.list` | Frontend | Lists every category with its parent, icon and rules |
| `category.create` | Frontend | Creates a category from its name, parent and icon, with its rules |
| `category.update` | Frontend | Changes a category's name, parent, icon and rules |
| `category.remove` | Frontend | Removes a category with its rules, and clears it from the transactions it was set on by hand |
| `dismissedBrandSuggestion.list` | Frontend | Lists the counterparty patterns of the dismissed brand suggestions |
| `dismissedBrandSuggestion.create` | Frontend | Dismisses a brand suggestion by its counterparty pattern, once per pattern with case ignored |
| `dismissedBrandSuggestion.remove` | Frontend | Takes back the dismissal of a counterparty pattern, with case ignored |
| `price.fill` | The cluster's daily CronJob, or the user by hand | Fills the prices the holding spans lack, as [Prices](./prices.md) shows |
| `price.list` | Frontend | Lists every stored price |
| `settings.get` | Frontend | Reads the installation's settings, none until first saved |
| `settings.update` | Frontend | Saves the installation's settings |

Beside the procedures and with the same access, `GET /logos/<id>` serves a stored logo for a light background and `GET /logos/<id>/dark` for a dark one, as [Logos](./logos.md) shows.
