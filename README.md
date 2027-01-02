# Finance Tracker

A single-user, self-hosted personal finance tracker that collects the transactions of its user's bank accounts and lets the user view and manage them.

## Supported accounts

- ING (cash)
- Trade Republic (cash, depot)
- Deutsche Bank (cash, depot)
- finvesto (depot)
- Sparkasse (cash)

## Architecture

```mermaid
flowchart LR
  banks["Bank websites"]
  extension["Browser extension"]
  frontend["Frontend"]
  backend["Backend"]
  postgres[("PostgreSQL")]
  logodev["Logo.dev"]
  lsx["LS Exchange"]
  extension -- "reads raw transactions<br/>in the user's session" --> banks
  extension -- "accounts, syncs" --> backend
  frontend -- "accounts, transactions, prices,<br/>brands, categories, uploads, settings,<br/>sign-in" --> backend
  backend --> postgres
  backend -- "logos of brands and securities" --> logodev
  backend -- "prices of securities" --> lsx
```

Finance Tracker consists of three apps:

- a backend with PostgreSQL that stores all data
- a frontend in which the user views and manages that data, and uploads the transaction exports downloaded from a bank's website
- a Firefox browser extension that reads the transactions from the bank websites in the user's own sessions

One user owns all data and [signs in](./docs/contract/sign-in.md) with a passkey or a password, so the system manages no users or permissions.
It holds no bank credentials, because the browser extension reads only sessions the user opened.
The frontend and the browser extension reach the data only through the backend's [API](./docs/contract/api.md).

## Further reading

- [Banks](./docs/contract/banks.md): what each app gets from a bank.
- [Ingestion](./docs/contract/ingestion.md): how a sync or an upload brings an account's transactions into the backend.
- [Data model](./docs/contract/data-model.md): the tables, their columns and their relations.
- [API](./docs/contract/api.md): the backend's procedures and who calls them.
- [Sign-in](./docs/contract/sign-in.md): how the user sets the app up, signs in and changes the password and the passkey.
- [Prices](./docs/contract/prices.md): how security prices come from LS Exchange.
- [Figures](./docs/contract/figures.md): how the frontend adds up its views' figures from transactions and prices.
- [Rules](./docs/contract/rules.md): how cash transactions get their brands and categories, from rules or a category set by hand.
- [Logos](./docs/contract/logos.md): how brands and securities get their logos from Logo.dev.
- [Hosting](./docs/contract/hosting.md): where the apps run and how they are released.
- [Context](./docs/context/): why the system is built as it is.
- [Contributing](./CONTRIBUTING.md): how to set up, run and change the system.

## License

[MIT](./LICENSE)
