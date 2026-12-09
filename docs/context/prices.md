# Prices

Where security prices come from, why the source moved from onvista to LS Exchange's own site, and how and when they are filled.

## Security prices from onvista

**Id:** 35b1e0be-7456-4bbb-8dfd-f1cf70621ac5
**Type:** decision
**Status:** superseded
**Evidence:** confirmed
**Source:** ADR 0015, removed from docs/adr/ (see git history)
**Verification:** contradicted — since 2026-12-05 onvista answers 429 to eod_history outside its website (19d888b7-7f28-4510-bf69-937cba7ad8bd)
**Revisit when:** a held security splits its shares within a holding span
**Superseded by:** 7e94f37b-dca9-4e06-a206-89e9fa83fad3

The backend stores the price of each security for every LS Exchange trading day of its holding spans, read by ISIN from onvista's undocumented API without a key, so that a depot can be valued on any day it held the security.
A price is the security's close on LS Exchange in EUR.
The `price.fill` procedure fills the finished days each holding span lacks and never rewrites a stored price; a CronJob calls it once a day in the cluster, and the user calls it by hand with Compose.

**Reason:** LS Exchange covers every trading day of every security the user held, closes latest, at 23:00, and is where Trade Republic, which held most of them, trades.
Never rewriting a stored price lets the stored history outlive a change to onvista's API.

**Rejected alternative:** Yahoo Finance, whose ISIN search found a Xetra symbol for fewer than half of the held securities, leaving the rest to symbols mapped by hand, and whose throttling rejected a browser-like User-Agent.

**Rejected alternative:** a provider with an API key, such as Twelve Data, Marketstack or EODHD, whose free plans reach none of the EUR listings or keep a year of history at most.

**Rejected alternative:** Xetra's close, which comes at 17:30 and lacked a day for three held securities.

**Rejected alternative:** each bank's own market, which needs a market column and two prices a day for a security held at two banks.

**Rejected alternative:** a row for every calendar day, which stores copies that are no market price.

**Rejected alternative:** filling when the prices are read, or on a timer in the backend, which makes a read call onvista or gives the backend a scheduler.

**Consequence:** onvista adjusts past prices for a later corporate action and offers no unadjusted series, so a backfill stores them adjusted, and a price from before a spin-off can sit well below what the user paid.

**Consequence:** a security that LS Exchange does not list in EUR gets no prices, and the fill fails naming it after storing every other security's prices.

**Consequence:** prices are as fresh as the last fill, so a depot's market value shows the date of the oldest price it uses.

**Consequence:** a stock split within a holding span stays unhandled until a depot transaction type models one.

## A CronJob fills the prices at 01:00 Berlin time

**Id:** 61ba5112-9c1e-48b4-9e12-3e91c6041496
**Type:** decision
**Status:** superseded
**Evidence:** confirmed
**Source:** the coding agent's proposal, confirmed by the maintainer with the plan on 2026-11-12
**See:** prices.md#security-prices-from-onvista — 35b1e0be-7456-4bbb-8dfd-f1cf70621ac5 — as of 2026-11-12
**Superseded by:** 3bfec450-71cc-4951-9445-ca588e31f92a

The chart's CronJob `price-fill` calls `price.fill` daily at 01:00 Europe/Berlin, never twice at once, from the backend's image, whose BusyBox `wget` posts the call with the API token to the backend inside the cluster.

**Reason:** LS Exchange closes at 23:00 and the fill stores finished days up to yesterday, so 01:00 fills the day that just ended.

**Reason:** the backend's image already carries an HTTP client, so no further image is pinned.

**Rejected alternative:** an image of its own with an HTTP client such as curl, one more image to pin and bump.

## onvista withholds price history from other clients since 2026-12-05

**Id:** 19d888b7-7f28-4510-bf69-937cba7ad8bd
**Type:** incident
**Status:** active
**Evidence:** inferred
**Source:** investigation of the failed price-fill run, conversation 2026-12-09
**Verification:** corroborated — 429 from a second IP and for every User-Agent, range and market tried, while onvista.de's own history page loaded
**Revisit when:** onvista's eod_history answers a request from outside its website again
**See:** prices.md#security-prices-from-onvista — 35b1e0be-7456-4bbb-8dfd-f1cf70621ac5 — as of 2026-12-09
**See:** prices.md#a-cronjob-fills-the-prices-at-0100-berlin-time-and-logs-the-backends-answer — 3bfec450-71cc-4951-9445-ca588e31f92a — as of 2026-12-09
**See:** prices.md#security-prices-from-ls-exchanges-own-site — 7e94f37b-dca9-4e06-a206-89e9fa83fad3 — as of 2026-12-09

Since the night of 2026-12-05, onvista's `eod_history` answers 429 "Too many requests" with error code 1500 to every request from outside its website, the first of a day included, while its search and snapshot still answer.
onvista.de's own history page still loads it through the website's session.
So `price.fill` stored no price for any security still held and failed every night from 2026-12-05, and the cluster's last prices are from 2026-12-03.
The observations are direct; that onvista restricts the endpoint to its website on purpose is inferred from them.

**Rejected alternative:** imitating onvista's website session, which works around onvista's bot protection and breaks again with its next change.

**Consequence:** BusyBox `wget` drops the body of an error response, so the CronJob's log showed only the 502, and the backend's message naming the 429s was lost with the backend's pod at the next release; the CronJob now posts with Node's `fetch` and logs the answer.

## A CronJob fills the prices at 01:00 Berlin time and logs the backend's answer

**Id:** 3bfec450-71cc-4951-9445-ca588e31f92a
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** the coding agent's proposal, confirmed by the maintainer in a conversation on 2026-12-09
**See:** prices.md#security-prices-from-ls-exchanges-own-site — 7e94f37b-dca9-4e06-a206-89e9fa83fad3 — as of 2026-12-09
**See:** prices.md#onvista-withholds-price-history-from-other-clients-since-2026-12-05 — 19d888b7-7f28-4510-bf69-937cba7ad8bd — as of 2026-12-09

The chart's CronJob `price-fill` calls `price.fill` daily at 01:00 Europe/Berlin, never twice at once, from the backend's image, whose Node posts the call with `fetch` and the API token to the backend inside the cluster and prints the answer, so a failed night's log carries the backend's message.

**Reason:** LS Exchange closes at 23:00 and the fill stores finished days up to yesterday, so 01:00 fills the day that just ended.

**Reason:** the backend's image already carries Node, so no further image is pinned.

**Reason:** BusyBox `wget`, which posted the call before, drops the body of an error response, so the log showed only the status, also without `-q`.

**Rejected alternative:** an image of its own with an HTTP client such as curl, one more image to pin and bump.

**Rejected alternative:** the call as a script file in `src/backend/`, linted and type-checked but one more file for a few lines.

## Security prices from LS Exchange's own site

**Id:** 7e94f37b-dca9-4e06-a206-89e9fa83fad3
**Type:** decision
**Status:** active
**Evidence:** inferred
**Source:** conversation with the maintainer, 2026-12-09; ADR 0015, removed from docs/adr/, for the reasons carried over
**Verification:** corroborated — every price of the 2026-12-09 backfill, in the cluster and locally, matched a second fetch of the site's series, on the days onvista had
**Revisit when:** ls-x.de stops answering the fill, or a held security splits its shares within a holding span
**See:** prices.md#onvista-withholds-price-history-from-other-clients-since-2026-12-05 — 19d888b7-7f28-4510-bf69-937cba7ad8bd — as of 2026-12-09
**See:** prices.md#a-cronjob-fills-the-prices-at-0100-berlin-time-and-logs-the-backends-answer — 3bfec450-71cc-4951-9445-ca588e31f92a — as of 2026-12-09

The backend stores the price of each security for every LS Exchange trading day of its holding spans, read by ISIN without a key from the undocumented JSON behind LS Exchange's own site, ls-x.de: a search finds the security's instrument, and the site's market 2 gives its daily series.
A price is LS Exchange's daily value for the security in EUR, which the site does not define: LS Exchange's market maker quotes a bid and an ask until 23:00 and trades are sparse, so the value is a quote, and the half-tick values it holds point to the closing mid quote.
The `price.fill` procedure fills the finished days each holding span lacks and never rewrites a stored price; a CronJob calls it once a day in the cluster, and the user calls it by hand with Compose.
The choice, its requirements and the reasons from ADR 0015 are the maintainer's; what the value is is inferred from comparing it with the trades on LS Exchange's daily price sheet and with onvista's closes.

**Reason:** onvista withholds its history since 2026-12-05, and the maintainer requires a free source reaching back to 2024-07, whatever its terms say; of those, only ls-x.de answers plain requests with LS Exchange, the market of the stored prices.

**Reason:** LS Exchange covers every trading day of every security the user held, closes latest, at 23:00, and is where Trade Republic, which held most of them, trades.

**Reason:** never rewriting a stored price lets the stored history outlive a change of the source.

**Rejected alternative:** EODHD's free plan, the only free source whose terms allow automated use, which gives Xetra's 17:30 close and one year of history.

**Rejected alternative:** a paid plan with Xetra's close and full history, such as Marketstack's at $9.99 or EODHD's at €19.99 a month.

**Rejected alternative:** Deutsche Börse's free post-trade files, kept only until the next business day, 10 to 15 MB a night and no backfill.

**Rejected alternative:** Yahoo Finance, which gives Xetra's close but whose ISIN search finds a German EUR listing for only half the securities, sending an Irish ETF to London in USD.

**Rejected alternative:** ariva, which gives Xetra's close only as monthly HTML pages.

**Rejected alternative:** comdirect and finanzen.net, which block plain requests.

**Rejected alternative:** Lang & Schwarz's TradeCenter on ls-tc.de, a different market that also trades on weekends.

**Rejected alternative:** each bank's own market, which needs a market column and two prices a day for a security held at two banks.

**Rejected alternative:** a row for every calendar day, which stores copies that are no market price.

**Rejected alternative:** filling when the prices are read, or on a timer in the backend, which makes a read call the source or gives the backend a scheduler.

**Consequence:** ls-x.de's terms forbid automated queries and its robots.txt disallows every path, so it may block the fill as onvista did; Yahoo's Xetra close is the next free source.

**Consequence:** a one-off backfill on 2026-12-09 replaced every onvista price with LS Exchange's, because the maintainer wants one source without differences or steps; LS Exchange's value had sat 0.05 to 0.95% above onvista's in the last months, and below it on about half the days for the two ETFs in 2024 and early 2025.

**Consequence:** for about ten minutes on 2026-12-09 ls-x.de answered the backend's exact request with another series, older, with gaps and other values, while requests with a further parameter got the usual one; a fill in such a window stores wrong prices for good, so the backfill was checked against a second fetch.

**Consequence:** whether LS Exchange's series is adjusted for corporate actions is unknown.

**Consequence:** a security that LS Exchange does not list gets no prices, and the fill fails naming it after storing every other security's prices.

**Consequence:** prices are as fresh as the last fill, so a depot's market value shows the date of the oldest price it uses.

**Consequence:** a stock split within a holding span stays unhandled until a depot transaction type models one.
