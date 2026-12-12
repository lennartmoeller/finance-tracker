# Figures

How the frontend's balances, gains and distributions count, why the frontend computes them, why the start balance keeps its meaning when the frontend sets it, and why the start date hides earlier transactions from lists, rule counts, Cash flow sums and charts without deleting them.

## Gain percent of what the purchases cost

**Id:** f5b4dee7-9d67-4ac8-99ca-caa733c70afc
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decision in a design review, 2026-11-11

The frontend shows each gain with its percent of what the purchases cost, fees included: the sum of the amounts of the trades that bought shares, for a depot, a security or all securities, in the Accounts and the Securities view alike.

**Reason:** invested money, the obvious base, turns negative once sales paid out more than purchases cost, so a security sold at a profit showed a negative percent and a security sold in full had no meaningful one; what the purchases cost is never negative and exists for every security, held or sold.

**Rejected alternative:** invested money as the base, as the Overview first had it, which flips the percent's sign after a profitable sale.

**Rejected alternative:** an annual money-weighted rate (XIRR), which weighs when each euro went in but needs an iterative solver and swings to extreme values for a security held a few weeks.

**Consequence:** the percent ignores timing, so a savings plan's purchase last month counts like one from two years ago.

## Distributions split into paid out and reinvested

**Id:** 674fc57f-f532-41bd-95a8-4e02a071c742
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decision in a design review, 2026-11-11
**See:** transactions.md#depot-amounts-as-invested-money — 61823f39-7074-47f5-b70c-e7b5e94916bc — as of 2026-11-11

The Securities view shows a scope's distributions as two figures: the reinvested ones, valued as each reinvestment's shares times the security's LS Exchange close on its day, and the paid-out ones, the rest of the distributions, floored at 0.
No figure adds distributions to the gain.

**Reason:** finvesto delivers each reinvested distribution twice, as a distribution with its amount and days later as a reinvestment whose shares raise the market value and so the gain, and nothing in the data links the two; the split shows the money that left the depot apart from the money already inside the gain, without guessing which distribution a reinvestment came from.
Valued at the exchange's close rather than at what finvesto paid, a reinvestment's shares can exceed their distribution by cents, so paid out is floored at 0 instead of turning slightly negative for a fund that reinvests everything.

**Rejected alternative:** one Distributions figure, which hides that part of it is already inside the gain.

**Rejected alternative:** matching each reinvestment to the distribution before it, which rests on a link the data does not hold.

**Rejected alternative:** a total gain of gain plus every distribution, which counts each reinvested distribution twice.

**Consequence:** the reinvested and paid-out figures differ from the delivered amounts by a few cents, 4 cents over finvesto's 7 reinvestments in 2026-11.

## Securities' figures add up in the frontend

**Id:** 8e0571e3-dd23-4eee-87bb-f428b33c27b8
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decision in a design review, 2026-11-11
**Revisit when:** the depots hold so many securities or years of prices that the Securities view's daily series takes noticeably long
**See:** apps.md#the-frontend-shows-normalized-data-only — 9bceafdf-ab29-4139-a915-cdaf46ed196c — as of 2026-11-11

The frontend computes each security's figures and the daily market value and invested money behind the Securities view's chart from `transaction.list` and `price.list`, which it loads anyway, so the API serves no figures.

**Reason:** the frontend already computed each depot's figures this way, and the data is small, 8 securities and about 1,750 prices in 2026-11, so the daily series over all of them takes about 14 ms in the browser.

**Rejected alternative:** a backend procedure serving figures or series per security, which adds API surface for figures the browser already has the inputs for.

**Consequence:** the series recomputes a position only on days with a transaction, and the chart redraws after the rest of the view, because Recharts needs about 150 ms in the dev server for some 850 daily points.

## A cash balance starts from an optional start balance

**Id:** a53f4fef-6c7a-463b-bf4d-189f9d8b24ff
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer request and decision in a planning dialogue, 2026-11-12

`accounts.start_balance` holds a cash account's balance before its first stored transaction, empty unless the account's stored history begins after it was opened, and always empty on a depot.
A cash account's balance in the frontend is its start balance, where set, plus the sum of its amounts.

**Reason:** the Sparkasse history begins long after that account was opened, while the other cash accounts' histories reach back to their opening, ING's through the legacy data and Trade Republic's and Deutsche Bank's through their exports; empty is how the schema marks a value that doesn't apply, and the migrate step adds such a column without a hand step.

**Rejected alternative:** a start balance required on every cash account, 0 as the usual one, which needs a hand update of the existing cash accounts in every instance before its check validates.

**Rejected alternative:** `not null default 0` on every account, which gives depots a 0 that means "does not apply".

**Consequence:** the frontend's Accounts view sets it, as [the start balance's editing](#the-frontend-sets-the-start-balance-which-keeps-its-meaning) records; before, it was inserted by hand together with the account it belongs to.

## The frontend sets the start balance, which keeps its meaning

**Id:** 0f826bf1-d573-4f96-ae0f-64ded8c40861
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions in a planning dialogue, 2026-11-13
**See:** figures.md#a-cash-balance-starts-from-an-optional-start-balance — a53f4fef-6c7a-463b-bf4d-189f9d8b24ff — as of 2026-11-14

The Accounts view's edit form takes a cash account's start balance as one amount in euros, still the balance before the account's first stored transaction.

**Reason:** only the closed Sparkasse account needs one, and its history no longer grows, so the plain amount stays right.

**Rejected alternative:** a balance the bank showed on a date, from which the frontend adds and subtracts transactions, which issue #23 raised so that older transactions arriving later change nothing, but which adds a date column, a migration and date handling in the balance and its chart.

**Consequence:** if older transactions ever arrive on an account with a start balance, the user corrects it in the frontend by hand.

## The start date bounds what the frontend lists and charts, never what is stored

**Id:** b3f30235-10b6-44eb-834e-d8193fac9465
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer request and decisions in a planning dialogue, 2026-11-17, with the scope and the frontend's part the agent's design, confirmed with the plan; the Transactions view's look decided in the settings page's mock round the same day; the Rules view's counts decided on 2026-11-17 and applied on 2026-12-07; the Cash flow view's sums decided in its planning dialogue of 2026-12-12
**Verification:** corroborated — on 2026-12-12: the Cash flow table's oldest month was January of the previous year in the mock mode's Start date state and Jan 2024 on the local copy of production
**Revisit when:** another evaluation joins, such as the Overview's statistics, and needs a figure over an account's or a security's whole life
**See:** figures.md#a-cash-balance-starts-from-an-optional-start-balance — a53f4fef-6c7a-463b-bf4d-189f9d8b24ff — as of 2026-11-17

The installation's settings hold an optional day on which transactions begin: the Transactions view lists, counts and sums only transactions from that day on, the Rules view counts only those for each brand, category and rule, the Cash flow view sums only those per category and month, and every chart of the Accounts and the Securities view begins on it, opening with the balance, market value and invested money carried over from before.
Every other figure counts every transaction: balances, market values, invested money, purchases, gains and distributions, and the lists of accounts and securities.
The frontend applies it, since it computes every figure and needs the earlier transactions for the carried values, so `transaction.list`, `sync` and uploads are unbounded.

**Reason:** the maintainer wants the evaluation to begin on 1 January 2024, because the Sparkasse and PayPal histories begin in mid-2023 and a half year at the start would distort every later yearly comparison; production begins there.

**Reason:** hiding rather than deleting keeps every balance and holding right without a second meaning for the start balance, and a later, earlier start date shows the hidden transactions again.

**Reason:** a brand's, category's or rule's count in the Rules view then equals the number of rows its link lists in the Transactions view; counting every stored transaction had made brand Amazon count 190 while its link listed 156.

**Reason:** a month sum in the Cash flow view then equals the footer of the Transactions list its panel links to.

**Rejected alternative:** deleting the transactions before the start date and skipping them on every later sync and upload, which loses data only an old export file brings back, needs Sparkasse's start balance rewritten from 27.571,35 € to 14.120,70 €, and has to refuse a start date after a depot's first trade, whose shares are still held.

**Rejected alternative:** `transaction.list` returning only transactions from the start date with an opening balance per account, which needs opening holdings per security for depots.

**Rejected alternative:** only 1 January as a start date, with a year picker and a database check, which follows the reason most strictly but forces a history beginning mid-year to keep or drop its whole first year; only the first of a month; the maintainer chose any day, leaving the choice of a whole period to the user.

**Rejected alternative:** a note in the Transactions view that earlier transactions are hidden, as "… since 01.01.2024" in its footer or as a last row linking to Settings; the user set the date and the Settings page says what it does.

**Consequence:** a security sold or an account emptied wholly before the start date is still listed with its figures but charts nothing, and a transfer's panel still names a partner dated before it; production has neither.
