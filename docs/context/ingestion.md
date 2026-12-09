# Ingestion

Why every account but Sparkasse and PayPal is read by the browser extension, which export each adapter reads, why PayPal is uploaded as its activity report and which of its rows count, how raw transactions are read, how the legacy Sparkasse and ING history entered, why uploads read a bank's export as the extension does, and how a Trade Republic IPO subscription books.

## Ingestion through the extension only

**Id:** eff3eade-324a-4347-b66f-2472c46fdd51
**Type:** decision
**Status:** needs-review
**Evidence:** confirmed
**Source:** ADRs 0002 and 0003, removed from docs/adr/ (see git history); the Enable Banking sign-up and measurements of 2026-11-09 in issue #4
**Verification:** contradicted — since 2026-11-16 the user also uploads a bank's export in the frontend (ingestion.md#uploads-read-a-banks-export-as-the-extension-does-and-go-through-sync), so ingestion no longer runs through the extension only; the case against a data service between bank and backend is untouched

The browser extension reads every account from its bank's website, and no data service sits between a bank and the backend.

**Reason:** the user wants all the data a bank offers, and the bank's website offers more than its PSD2 interface for every account but one.
Through Enable Banking, the ING cash account ING offers for linking adds the transaction ID, the transaction date and the counterparty IBAN on 5% of debits, while its website adds the running balance; the Deutsche Bank cash account adds the transaction ID and ISO 20022 transaction codes, while its website adds BIC, mandate reference, creditor ID, foreign fees and the ultimate party.
More fields count for more than the bank's transaction ID, because [identity](../contract/ingestion.md#adapters) falls back to a hash of stable fields where a source has no ID.
That ING cash account alone is richer through Enable Banking, but ING offers its other cash account for no linking, so the extension needs an ING adapter anyway, and that adapter reads both in the same session.
PSD2 covers payment accounts only, so the depots and the Trade Republic and finvesto accounts take the extension in any case.

**Rejected alternative:** Enable Banking, in its free restricted mode, for every account whose bank delivers usable PSD2 data, and the extension for the rest; dropped once the measurements showed the websites richer.

**Rejected alternative:** Enable Banking for the ING cash account alone, which keeps a backend client, a consent flow, an HTTPS callback with a trusted certificate, a private key and 180-day renewals for one account's transaction ID and transaction date.

**Rejected alternative:** the bank's transaction ID beating extra fields, which would have kept the Deutsche Bank cash account on Enable Banking.

**Rejected alternative:** a paid aggregator such as open-banking.io, Lunch Flow or Synci, which resells Enable Banking or GoCardless and so delivers the same data per bank through one more party; GoCardless takes [no new sign-ups](https://bankaccountdata.gocardless.com/new-signups-disabled).

**Rejected alternative:** FinTS, which is free and direct but makes the backend store the bank PIN, needs a [product registration](https://www.fints.org/de/hersteller/produktregistrierung) with Die Deutsche Kreditwirtschaft, and at ING returns no transaction ID and only 90 days.

**Rejected alternative:** unofficial Trade Republic clients such as pytr, which keep a session from a phone-and-PIN login and break whenever Trade Republic changes its login.

**Rejected alternative:** the Parqet Connect API, which covers Trade Republic securities only, without card merchants, as a third route.

**Rejected alternative:** the banks' own APIs, which exclude private customers: Deutsche Bank's dbAPI serves businesses only, ING requires eIDAS certificates, and PayPal serves licensed partners or Business accounts.

**Rejected alternative:** finAPI, Tink, Salt Edge, Plaid, TrueLayer, Yapily, wealthAPI, Ponto and BankSync, which exceed a budget of €10 a month, serve businesses only, or keep Germany on a waitlist.

## PayPal out of scope

**Id:** 0ff14e1c-0c4c-432d-b45c-c198787d6d50
**Type:** decision
**Status:** superseded
**Evidence:** confirmed
**Source:** ADR 0009, removed from docs/adr/ (see git history); the exploration of 2026-11-10
**Revisit when:** PayPal offers a synchronous transaction export, or the system needs PayPal's own transactions
**See:** ingestion.md#ingestion-through-the-extension-only — eff3eade-324a-4347-b66f-2472c46fdd51 — as of 2026-11-11
**Superseded by:** 54552782-c069-4547-9741-12a4dfe832f9

The PayPal account stays out of the system.

**Reason:** PayPal's website offers its transactions only as activity reports it generates asynchronously, and the user rates the account as not worth what reading them costs.
A report carries every field the extension would want, but covers at most 12 months within the last seven years, takes about four minutes to generate, and makes PayPal email the user; the report list holds 12 reports, and older reports lose their files while still listed.

**Rejected alternative:** reports since the last sync, one per sync reaching back before the account's last sync, which waits minutes for an email each time and breaks the rule that a [sync](../contract/ingestion.md) reads the full history the bank offers.

**Rejected alternative:** the full history on every sync, which costs seven or eight reports, emails and minutes of waiting per sync and pushes the user's own reports out of the list.

**Rejected alternative:** a two-step sync that requests the reports and imports them on the next sync, at two clicks per sync.

**Rejected alternative:** scraping the server-rendered activity page, which lacks the running balance, the balance impact and the related transaction codes.

**Rejected alternative:** Enable Banking, which the system dropped and which reached only 376 days back on this account.

**Consequence:** PayPal payments reach the system only where a cash account pays PayPal, as PayPal's debits without item titles.

## PayPal through its uploaded activity report

**Id:** 54552782-c069-4547-9741-12a4dfe832f9
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions in a planning dialogue, 2026-11-16; a probe of PayPal's activity page in the maintainer's logged-in browser and four years of activity reports compared with the stored bank transactions, 2026-11-16
**Revisit when:** PayPal offers a synchronous export, or an activity listing that carries the bank fundings and real amounts
**See:** ingestion.md#uploads-read-a-banks-export-as-the-extension-does-and-go-through-sync — ba967acd-5e5b-4f2f-aee3-ba450b30766e — as of 2026-11-16
**See:** transactions.md#transfers-between-accounts-are-recognised-by-equal-opposite-amounts-named-pairs-first — 1180c5ed-61dd-4500-a22a-668b28887ba7 — as of 2026-11-16

The PayPal account is an account of its own, filled only by uploading PayPal's activity report as CSV in the frontend; the extension doesn't sync it.
Its account number is the PayPal login's email address, which the report names as sender or recipient on every row, so a report of another account is refused.

**Reason:** PayPal is where a bank debit to PayPal turns into the real purchase: of the 436 bank transactions with counterparty PayPal from 2023-06 to 2026-11, 301 are "Ihr Einkauf bei <merchant>" debits of the purchase's amount, and PayPal's report shows the merchant, the item title and a bank funding of the same amount, which pairs with the bank's debit as a transfer, so each purchase counts once, at its merchant.

**Reason:** only the activity report carries those bank fundings, real amounts, fees and item titles, seven years back; the upload already exists, and nothing runs on PayPal's website.

**Rejected alternative:** the extension reading the JSON behind PayPal's activity page (`/myaccount/activity/filter`), which answers in seconds but lists one entry per payment without the bank funding behind it, gives amounts only as display text, carries no item title and reaches back three years, so the extension would have to invent a funding for every payment and the older history would still need the report.

**Rejected alternative:** the extension reading each payment's details page for its funding source, about 960 KB of HTML per payment and around 470 MB per full sync.

**Rejected alternative:** the extension requesting activity reports, which PayPal generates in about four minutes each, for at most 12 months, with an email per report and a list of 12 reports that pushes out the user's own; and Enable Banking, which reached 376 days back on this account.

**Rejected alternative:** PayPal's REST API, whose live credentials need a business account.

**Consequence:** there is no one-click sync: bringing PayPal up to date takes requesting a report, waiting for it and uploading it.

## A PayPal upload keeps only the rows that move money

**Id:** c494bbea-4520-4851-8515-629d187952f8
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decision in a planning dialogue, 2026-11-16, on the agent's proposal from four years of activity reports; the bounced rows on the maintainer's review of the first import the same day
**See:** ingestion.md#paypal-through-its-uploaded-activity-report — 54552782-c069-4547-9741-12a4dfe832f9 — as of 2026-11-16

PayPal's reader stores only the rows that change the EUR balance and move money: payments, money received, refunds, bank fundings, withdrawals to the bank and the EUR side of a foreign-currency payment.
It drops before storing the Memo rows such as authorisations, the buyer credit's rows, rows in another currency, holds and their releases, the buyer-protection payout pair, and a bank funding or withdrawal that bounced together with the reversal that undoes it, as when a purchase is refunded within minutes.
A row counts by its balance impact, never by its status, since PayPal reports every bank funding as pending.

**Reason:** the maintainer wants only rows imported that make sense, nothing highly irrelevant; every dropped group adds up to zero, so the stored rows still add up to PayPal's balance: 1,038 of 1,342 rows over four years, whose transaction codes are unique and serve as identities.

**Reason:** Trade Republic's depot upload already keeps only the rows that concern it.

**Rejected alternative:** storing every row and leaving the choice to extraction.

**Rejected alternative:** keeping the buyer-protection pair and the failed withdrawals' reversals as real if rare events, which add an incoming and an outgoing amount each to income and spending.

**Consequence:** the EUR side of a foreign-currency payment keeps no merchant name, because the payment that names it is in USD and not stored; 6 times in four years.

**Consequence:** a report with a type the shape has not seen is refused until the shape widens to accept it.

**Consequence:** a reversal that reaches the system in a later report than the row it undoes leaves that stored row in place.

## A purchase paid later counts once, at the merchant

**Id:** 6e4bc65b-3a79-4d91-8461-ff3db378628c
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decision in a planning dialogue, 2026-11-16; four years of activity reports
**See:** ingestion.md#a-paypal-upload-keeps-only-the-rows-that-move-money — c494bbea-4520-4851-8515-629d187952f8 — as of 2026-11-16

A purchase paid with PayPal's buyer credit ("Später bezahlen") is stored as its payment to the merchant only.
The credit's draw on the purchase day and its repayments, payments to PayPal (Europe) funded by a bank debit or a merchant's refund passed on to the credit, are not imported.

**Reason:** the purchase counts once, as spending at the merchant; taken as PayPal books them, each of 45 such purchases since 2023 would add a draw as incoming money and a repayment as spending at PayPal.
Draws and repayments add up to the same total over the four reports, so the PayPal account's balance equals PayPal's whenever no credit is open.

**Rejected alternative:** every balance-relevant row as a transaction, which matches PayPal's balance at every moment but inflates income and spending by every purchase paid later.

**Consequence:** while a credit is open, the PayPal account shows less than PayPal's balance, by the amount owed.

**Consequence:** the bank debit that funds a repayment still pairs with its bank funding as a transfer.

## Trade Republic through its CSV transaction export

**Id:** 382ed119-7b7e-4b25-ab69-5d45ef6fae67
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** ADR 0004, removed from docs/adr/ (see git history)
**Revisit when:** the Trade Republic export delivers a pending transaction

The Trade Republic adapter reads the web app's CSV transaction export, and its raw transactions take the UUID of each row as their identity.

**Reason:** one request returns the cash account's and the depot's whole history, with ISIN, shares, price, fee, tax and counterparty IBAN as columns and a UUID per row.

**Rejected alternative:** the WebSocket timeline that the unofficial client pytr reads, which reaches the same history but carries counterparty IBAN, shares, price and fee only in one detail request per event, as display text in the session's language.

**Consequence:** the timeline's event IDs differ from the export's UUIDs, so moving to the timeline would import every transaction again under new identities.

**Consequence:** the export has no status column, so it counts as booked transactions only, and a pending row needs a filter or a new shape version.

## Deutsche Bank cash account through its CSV transaction export

**Id:** adfbf8ed-08c4-49d2-9ed3-2bd91b676452
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** ADR 0006, removed from docs/adr/ (see git history)

The Deutsche Bank adapter reads the cash account from the web app's CSV transaction export, which has no transaction ID, so a raw transaction's identity is a hash of the whole row with an occurrence counter.

**Reason:** the export carries every field the website offers beyond PSD2, the ultimate party (Abweichender Empfänger) among them.

**Rejected alternative:** the web app's JSON transactions, which carry the bank's transaction ID, a transaction type and a timestamp, but no ultimate party, and need one detail request per transaction for everything beyond counterparty, amount, booking date and purpose.

**Consequence:** moving to the JSON transactions would import every transaction again under new identities.

## Deutsche Bank depot through its JSON transactions

**Id:** 686ff2e6-d4b7-4951-8a09-b527350913c2
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** ADR 0007, removed from docs/adr/ (see git history), as amended by ADR 0011

The Deutsche Bank adapter reads the depot from the web app's JSON transactions, which have no transaction ID, so a raw transaction's identity is a hash of the whole transaction with an occurrence counter.

**Reason:** unlike the cash account's server-side export, the depot's CSV export is built in the page from these same JSON transactions, for the filter's period only, so it carries a subset of their fields.

**Rejected alternative:** the CSV the web app builds for the depot, which the Wealthfolio companion parses, and which means rebuilding the page's own conversion in the adapter, with fewer fields and German number formats.

**Consequence:** moving to the CSV would import every transaction again under new identities, as Deutsche Bank depot shape version 2.

## finvesto depot through its CSV transaction export

**Id:** 11be374e-3329-442d-89c7-b21a4bbf9bd5
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** ADR 0008, removed from docs/adr/ (see git history), as amended by ADR 0011

The finvesto adapter reads the depot from the CSV transaction export of FNZ Bank SE's portal at `portal.fnz.de`, finvesto being a brand of FNZ Bank SE, and its raw transactions take the export's Ref. Nr., the bank's unique reference, as their identity.

**Reason:** one request returns the depot's whole history with every field the portal holds for a transaction, fees, taxes, cash distributions and the Vorabpauschale among them.

**Rejected alternative:** the portal's JSON transaction overview, which carries ISO dates, dot decimals and the bank's transaction ID, but is paged and lacks fees, taxes and distribution amounts, leaving some transactions without any amount.

**Rejected alternative:** the Online-Postkorb's PDF statements, which need text extraction from documents made for reading.

**Consequence:** moving to the portal's JSON transactions would import every transaction again under new identities.

**Consequence:** the export answers for the cash account with the same header and no rows, so the cash account can be read from the same export once it has transactions.

## Raw transactions read by their account

**Id:** aef5e287-882f-486e-9b4e-37a23394ddea
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** ADR 0011, removed from docs/adr/ (see git history), as amended by ADR 0013

A raw transaction is read by its account's bank and account type and by its shape version, and no transaction stores a source.
Shape versions count per bank and account type: a format change within an export and a switch to another export each add one.

**Reason:** an account's bank and type never change and already decide which export its transactions come from.

**Rejected alternative:** a source stored with every raw transaction, which repeats what the account says and lets one account type's sync be stored on another account of the same bank.

**Rejected alternative:** bank and account type in the sync input, which would let the API contract validate the raw transactions and the compiler pair each adapter with it, but repeats what the account says, so the backend validates after loading the account instead.

**Consequence:** account types sharing an export, such as Trade Republic's cash account and depot, each count its shape versions, so a change to it adds a version to each, and a type that joins it later starts at its own version 1.

**Consequence:** changing an account's bank or type would misread its raw transactions, so a database trigger keeps both unchanged.

## Sparkasse entered by hand

**Id:** 870bd184-e61b-4b73-99d9-7a19878e49b0
**Type:** decision
**Status:** needs-review
**Evidence:** unknown
**Source:** maintainer request and decisions in a planning dialogue, 2026-11-12
**Revisit when:** a Sparkasse account is to be kept current
**See:** ingestion.md#ingestion-through-the-extension-only — eff3eade-324a-4347-b66f-2472c46fdd51 — as of 2026-11-12
**See:** banks.md#a-bank-declares-only-the-account-types-the-extension-syncs — bc02b8d8-1203-472c-970a-f5651ec803a7 — as of 2026-11-12
**Verification:** contradicted — it calls Sparkasse the one exception to ingestion through the extension only, while since 2026-11-16 uploads in the frontend are a second way in for the banks whose CSV the extension reads

Sparkasse is a bank the system knows, so it stores Sparkasse accounts and their transactions, but the browser extension has no Sparkasse adapter, the one exception to ingestion through the extension only.
Its account is inserted into the database by hand, and its raw transactions reach the backend through the same `sync` the extension calls, sent by a script that stays out of the repository, as the [contract](../contract/ingestion.md#by-hand) shows.

**Reason:** the maintainer wants the history of a closed Sparkasse current account, which only the legacy Finance application held, and asked for no Sparkasse sync, now or later; that half is confirmed, while why a later Sparkasse account would not be synced either was not stated and is unknown.
`sync` is the one path that hashes, extracts and inserts, with the database's checks behind it, so the hand path adds no second write path, and through the frontend's address it reaches production without the database password or a port-forward past the network policy.

**Rejected alternative:** a Sparkasse adapter in the browser extension, ruled out by the maintainer.

**Rejected alternative:** a script writing to the database directly in one transaction, which repeats `sync`'s inserts and needs a port-forward and the database password in production.

**Rejected alternative:** the import script committed to the repository and deleted after its production run, which ships one-off code in a release.

**Consequence:** `sync` sets the account's last sync time although no extension synced it, and a hand import is atomic per account, not as a whole.

## ING's export without Referenz as shape version 2

**Id:** 4be7a9a4-b2cb-4f70-8f2a-b2335b342339
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decision in a planning dialogue, 2026-11-12, after comparing the legacy ING rows with the ING rows both instances stored
**See:** ingestion.md#raw-transactions-read-by-their-account — aef5e287-882f-486e-9b4e-37a23394ddea — as of 2026-11-12

ING's export as the legacy Finance application stored it lacks the `Referenz` column ING added in autumn 2026, so it is ING cash shape version 2, holding its nine cells as ING delivered them, with an identity that hashes them without the running balance, as version 1's does.
The legacy history entered each instance only for the bookings dated before the earliest booking that instance had already stored from a sync, read from the instance at import time.

**Reason:** from that day on, every legacy row matched a stored row field for field, and the stored rows carry the `Referenz` the legacy rows lack; before it, the legacy rows and the stored rows added up exactly to ING's newest running balance in both instances.
ING's export reaches back 390 days from the day of a sync, so no later sync delivers a booking before that day.

**Rejected alternative:** matching each legacy row against the stored rows by their fields, which gave the same result on that data but stores a booking twice wherever ING changed its text between the two exports.

**Rejected alternative:** rebuilding the legacy rows into shape version 1 with an empty `Referenz`, which invents a cell ING never sent and still needs the cutoff.

**Rejected alternative:** numbering the older format 0, since ING delivered it first; a shape version must be positive, and versions count in the order the system learns a format.

**Consequence:** a booking's version 2 row and its version 1 row have different identities, so the two must never overlap: the import refused an ING account that had no synced rows yet, whose next sync would have stored the overlap again.

## Two hand-created rows close the Sparkasse account

**Id:** 9aaf944c-e2e6-440c-bdbc-f330a1f2adfc
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decision in a planning dialogue, 2026-11-12; the legacy Finance application's bookkeeping and ING's incoming payout as evidence of the amounts and the date
**See:** ingestion.md#sparkasse-entered-by-hand — 870bd184-e61b-4b73-99d9-7a19878e49b0 — as of 2026-11-12
**See:** figures.md#a-cash-balance-starts-from-an-optional-start-balance — a53f4fef-6c7a-463b-bf4d-189f9d8b24ff — as of 2026-11-12

The Sparkasse export ends two weeks before the account's closure, so two rows in the Sparkasse shape, created by hand and saying so in their description, record the fee charged on closing and the payout of the remaining balance to the ING current account.
Each fills only the cells the evidence states, with the value date taken as the booking date, and every other cell empty.

**Reason:** with them, every balance from the first exported booking on is right and the closed account ends at 0.00; the amounts and the date come from the legacy bookkeeping, which matches the export to the cent, and from ING's incoming payout the day after, marked as the balance of a closed account.

**Rejected alternative:** the export alone, which leaves the closed account, and with it the total, too high by both amounts for good.

**Rejected alternative:** a start balance lowered by both amounts, which ends at 0.00 but puts every earlier balance too low.

**Consequence:** the account holds two raw transactions its bank never delivered in this form, the only ones in the system.

## Uploads read a bank's export as the extension does and go through sync

**Id:** ba967acd-5e5b-4f2f-aee3-ba450b30766e
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer request and decisions in a planning dialogue, 2026-11-16; the agent's technical choices, confirmed with the plan the same day; hand-downloaded exports of all four banks compared with the stored rows, 2026-11-16
**See:** ingestion.md#ingestion-through-the-extension-only — eff3eade-324a-4347-b66f-2472c46fdd51 — as of 2026-11-16
**See:** banks.md#every-bank-is-one-folder-that-the-apps-discover — d2f8114b-dd33-47e2-bbf3-8f54bf4bff7e — as of 2026-11-16

Beside the extension's sync, the user can upload a transaction export downloaded by hand from the bank's website to one account in the frontend, for every account whose CSV export the extension reads: ING cash, Trade Republic cash and depot, Deutsche Bank cash and finvesto depot.
The frontend reads the file with the bank's `export-file.ts`, the same code the adapter reads its export with, and sends the raw transactions through the unchanged `sync`, which also sets the account's last sync time.

**Reason:** the maintainer wanted the ability to import from a file for the banks whose CSV the extension already reads.
Only where the extension reads that same CSV does a hand-downloaded file give every booking the identity a sync gives it, so either way skips what the other stored; one export per bank, downloaded on 2026-11-16, matched the stored rows identity for identity.
One reader per export and one write path keep a booking from being parsed or stored in two ways.

**Rejected alternative:** a backend procedure that takes the file and parses it, which adds a contract entry, a file transport and a backend discovery of the readers for the same result; the agent's choice, approved with the plan.

**Rejected alternative:** one import for any file that recognises bank and account from the file and fills both Trade Republic accounts at once, which needs recognition across banks and a choice where a file names no account; the user's choice is one chosen account per upload, so a Trade Republic export takes one upload per account.

**Rejected alternative:** an upload that leaves the last sync time to the extension, which needs a flag or a second procedure and leaves an account fed only by uploads stale for good; the accepted cost is that an old saved export marks its account fresh.

**Rejected alternative:** several files in one upload, which would need one `sync` each, because `identify` numbers identical rows across one input, so two overlapping files in one input would store their shared same-day duplicates twice.

**Rejected alternative:** the Deutsche Bank depot's website CSV, which the web app builds in the page from the JSON the extension reads, with fewer fields, so it would be a new shape version whose identities differ from the synced ones; and older formats a bank no longer delivers, such as ING's export without `Referenz`, whose rows would duplicate rows synced in today's format.

**Consequence:** a reader's errors name the file and the bank's export, so one message fits a sync and an upload alike.

## A Trade Republic IPO subscription books cash, and the depot keeps it raw

**Id:** 75582bee-5cf0-4d58-9a4a-8f66be3f4d8d
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decision in a planning dialogue, 2026-11-16, after Trade Republic's export delivered the first `IPO_SUBSCRIPTION` row
**Verification:** corroborated — the allotment of 2026-11-19 came as a BUY without an amount, after an IPO_SUBSCRIPTION refunding part of the pre-payment, which the cash account books like the pre-payment
**Revisit when:** Trade Republic refunds a whole pre-payment, or books a subscription in another way than on 2026-11-15 and 2026-11-19
**See:** ingestion.md#trade-republic-through-its-csv-transaction-export — 382ed119-7b7e-4b25-ab69-5d45ef6fae67 — as of 2026-11-16
**See:** banks.md#a-shape-version-widens-to-accept-a-value-it-has-not-seen — 78b90e63-97a6-4f3f-bba5-5f6e7c3d87dc — as of 2026-11-16
**See:** ingestion.md#a-trade-republic-ipo-allotment-books-a-depot-trade-at-its-price-without-cash — 7b9bea35-3c44-455a-a981-e6b647f94625 — as of 2026-12-09

An `IPO_SUBSCRIPTION` row, a pre-payment for an IPO's shares with an ISIN but no shares, becomes a cash transaction of its amount and fee on the Trade Republic cash account, and the depot, which keeps every row with an ISIN, stores it as a raw transaction without a depot transaction.

**Reason:** the cash balance matches Trade Republic's, the depot's filter keeps its one rule, and the raw row is ready to be extracted again once the allotment shows how Trade Republic books the shares; the database refuses a depot trade without shares and a distribution with a negative amount.
The row broke every Trade Republic sync and upload covering its day, so the maintainer had it fixed together with the uploads rather than in a plan of its own.

**Rejected alternative:** leaving the row out of the depot, an exception to "the depot keeps rows with an ISIN".

**Rejected alternative:** booking it in neither account until the allotment, which leaves the cash balance above Trade Republic's by the pre-payment.

**Consequence:** until the allotment, the total of all accounts is lower than the money held by the pre-payment.

## A Trade Republic IPO allotment books a depot trade at its price without cash

**Id:** 7b9bea35-3c44-455a-a981-e6b647f94625
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decision in a conversation, 2026-12-09, after the first allotment broke every Trade Republic sync
**Verification:** corroborated — the allotment of 2026-11-19 cost shares times price, 226.98, which is the pre-payment less its refund to the cent
**Revisit when:** Trade Republic books an IPO allotment with an amount, or one whose price times shares misses the kept pre-payment
**See:** ingestion.md#a-trade-republic-ipo-subscription-books-cash-and-the-depot-keeps-it-raw — 75582bee-5cf0-4d58-9a4a-8f66be3f4d8d — as of 2026-12-09
**See:** ingestion.md#trade-republic-through-its-csv-transaction-export — 382ed119-7b7e-4b25-ab69-5d45ef6fae67 — as of 2026-12-09
**See:** banks.md#a-shape-version-widens-to-accept-a-value-it-has-not-seen — 78b90e63-97a6-4f3f-bba5-5f6e7c3d87dc — as of 2026-12-09

Trade Republic books an IPO allotment as a `BUY` row with shares and a price but an empty amount, after an `IPO_SUBSCRIPTION` row with a positive amount refunds the part of the pre-payment it did not allot.
The allotment becomes a depot trade of its shares that cost their price times their number, rounded to cents, and no cash transaction, so the cash account keeps the pre-payment and the refund as Trade Republic booked them.
Shape version 1 accepts an empty amount only on a `BUY` with shares and a price.
The first allotment, on 2026-11-19, failed the whole export for both Trade Republic accounts until the shape accepted it.

**Reason:** the money moved with the pre-payment and the refund, and the depot needs the allotted shares, so that their later sale does not take the position below zero.

**Rejected alternative:** a depot type for an allotment with shares and no amount, like a reinvestment, which needs a schema change and leaves the shares without a cost, so their sale counts its whole proceeds as gain.

**Rejected alternative:** keeping the allotment as a raw transaction only, which lets the sale take the position below zero.

**Consequence:** the subscription's fee stays on the cash account's pre-payment, so the shares' cost leaves it out.
