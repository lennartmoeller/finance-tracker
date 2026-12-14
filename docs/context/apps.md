# Apps

Why the system is one backend, one frontend and a browser extension, what the frontend shows, how it draws charts, how it loads category icons, how the Transactions view filters, sums and renders its rows, shows a brand or else the counterparty and the user's note, shows a transfer as one row and gives confirmed transfers between cash accounts a tab of their own, how it shows a split transaction's splits below its row and which of them a filter opens, how a transaction's panel sets its category and note and lists its splits, how every table sizes its columns, why side panels sit beside the content and narrow it and which clicks close them, why the Rules view gives brand suggestions a tab of their own, what the Cash flow view sums per category and month, how its cells are selected as in a spreadsheet and marked, how a selection opens a panel and how its folders open, close and show their levels, and why every screen, the open brand suggestion and Cash flow selection included, has an address that the Navigation API follows.

## One backend, one frontend and a browser extension

**Id:** 4117e375-a931-49b6-90b5-79fa89e99080
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** ADR 0014, removed from docs/adr/ (see git history), which superseded ADRs 0001, 0005 and 0010

The finance tracker is one system of three apps in one repository, built and extended together: the backend with its PostgreSQL, the frontend and the browser extension.
The backend stores whatever the system needs, user-entered data such as opening balances included, and its API serves the frontend and the browser extension alone, so it changes together with them, without versioning or compatibility promises.
The frontend is where the user manages everything, accounts included, while the browser extension keeps creating, renaming, removing and syncing accounts, because syncing needs the bank sessions of the Firefox it runs in.

**Reason:** a web frontend works from any device and deploys as a container, while an extension ships every interface change as a signed release that works only in the Firefox it is installed in.

**Rejected alternative:** the extension as the whole user interface, which ships every interface change as a signed extension release and works only in one Firefox.

**Rejected alternative:** a bank data service of backend and extension with consumers of its own that read its API, which kept user-entered data and finance logic out of the backend and made every feature that needs them wait for a consumer service with a backend of its own.

**Rejected alternative:** the frontend as a viewer of the transactions only, with the popup as the one place to manage accounts.

**Rejected alternative:** the popup shrinking to syncing once the frontend manages accounts.

**Rejected alternative:** a frontend that starts extension syncs, which needs a content-script relay because Firefox lacks `externally_connectable`, and gains nothing while the user must have the bank tab open anyway.

**Consequence:** account management exists in both the frontend and the browser extension, so the logic both need lives in `src/shared/`.

**Consequence:** finance logic builds on normalized transactions alone, because a raw transaction's shape changes with every new shape version.

**Consequence:** a mobile app, if one comes, joins as a fourth app of this repository on the same backend and shared package, and nothing is built for it before then.

## The frontend shows normalized data only

**Id:** 9bceafdf-ab29-4139-a915-cdaf46ed196c
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** ADR 0016, removed from docs/adr/ (see git history)
**See:** apps.md#one-backend-one-frontend-and-a-browser-extension — 4117e375-a931-49b6-90b5-79fa89e99080 — as of 2026-11-11

The frontend shows the user's money in normalized transactions and the figures that add up from them, and no raw transaction, so `transaction.list` serves each normalized transaction without its raw transaction and leaves out a raw transaction that extraction turns into none.

**Reason:** extraction stays checked by each bank's unit tests and the database's rules, and the user inspects a raw transaction in the database when one needs a look, so the frontend stays an interface built to show the user's money.

**Rejected alternative:** raw fields in the frontend's transaction detail, or a list of raw transactions without a normalized one, which keeps a checking tool in that interface and raw data in the API for it.

**Consequence:** a raw transaction that extraction turns into none, such as finvesto's notice of a charge, shows up in no interface.

**Consequence:** a wrong extraction surfaces only as a wrong figure or transaction in the frontend, so its cause is found in the database.

## Charts drawn with Recharts

**Id:** faad392b-071e-4510-9b99-37d8531f6e8e
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decision in a design review, 2026-11-11

The frontend draws its charts with Recharts, coloured by the colour tokens in its stylesheet.

**Reason:** an established React chart library turns a chart into a few dozen lines of JSX, and its strokes and fills take CSS variables, so light and dark need no code of their own.

**Rejected alternative:** hand-written SVG charts, about 150 lines of scales, ticks and hover handling per chart with tests of their own, custom infrastructure for a solved problem.

**Consequence:** Recharts stacks its layers by type rather than by element order, lines above areas, so a line meant to lie under an area takes an explicit z-index.

## The Transactions view filters with one pattern per column

**Id:** c847f540-ace1-47be-bc6c-e6462c714f55
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** issue #54; maintainer decisions of 2026-11-14 and 2026-11-15 in the experiment, planning and review behind it; and maintainer decisions of 2026-12-13 on the Counterparty and Note columns
**See:** rules.md#rules-match-in-postgresql-and-the-frontend-reads-their-dialect-through-a-translation — 45904d9b-c90f-430b-bcfb-7ed7377067b5 — as of 2026-11-15
**See:** apps.md#every-screen-has-an-address-and-every-move-to-another-screen-is-a-link — 80bdd506-5ada-436c-9c9b-ad23c2d7fbe9 — as of 2026-11-15
**See:** apps.md#one-counterparty-column-shows-the-brand-or-the-banks-counterparty-and-a-note-column-the-users-note — 4a785d6b-6139-464a-bc0c-be7ed278c532 — as of 2026-12-13

A row of filters under the column titles narrows the Transactions view: each takes a pattern in the rules' dialect, unanchored and case-insensitive, over its column's text, and a row shows when every filled filter finds its text.
A column's text is what it shows, except that the category matches its full path, Counterparty and Note also the bank's counterparty and description behind them, each text tested on its own, the account its bank's name and its own, such as `ING Girokonto`, and amount and quantity their value in German without grouping or currency, such as `-1234,56`, a quantity without trailing zeros in its fraction.
Clicking a column title sorts by it ascending, descending, then back to newest first.
The Account filter is the one way to narrow the view to an account, and the Accounts view opens an account's transactions with it set to that account alone, such as `^ING Girokonto$`.
Filters and sort reset when the tab between cash and depot changes or the user leaves the view.

**Reason:** the maintainer's previous finance app had a filter row, and one pattern per column, in the dialect rules already use, covers what its typed filters did, typeahead, wildcard dates and amounts in cents, with one matcher.

**Reason:** account chips above the table narrowed by account a second way, redundant beside the Account filter, which with the bank in its text also tells apart accounts of one name at different banks.

**Reason:** an amount filtered by value finds `-1.234,56 €` from `1234`, and with a comma also from `1234.56`, since `.` matches any character; `,00$` finds round amounts.

**Rejected alternative:** a search box over all columns, alone or beside the filter row, which proved redundant when the maintainer tried both side by side.

**Rejected alternative:** amounts and quantities filtered by their shown text, which `1234` does not find; by their stored decimal as it stands, where padded quantity zeros make `2.5$` miss; or as a plain number with a point, where `1234,56` finds nothing and `-5.00` becomes `-5`.

**Rejected alternative:** account chips kept above the filter row, as the view had before the filter row.

**Rejected alternative:** filters kept in the app shell beside the selected tab, which survive a trip to another view at the cost of state and resets in `App.tsx`.

**Rejected alternative:** a table library such as TanStack Table, which the previous app used, for what a few array operations over each column's text do.

**Consequence:** coming back from another view through the sidebar opens the cash tab with empty filters, while Back returns to the tab and filters left.

**Consequence:** an account's bank shows only as its logo, while its filter text names it.

## The Transactions footer counts and sums the matching rows

**Id:** 097ea4ad-edf7-4387-90be-b7f7576e96ee
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** issue #54; maintainer decision of 2026-11-15
**See:** transactions.md#depot-amounts-as-invested-money — 61823f39-7074-47f5-b70c-e7b5e94916bc — as of 2026-11-15

A sticky footer shows how many transactions match against all in scope, and the exact sum of their amounts, on the cash and the depot tab alike.

**Reason:** a filter answers "how much was this" at once, and on the depot tab a filter gives the sum its meaning, such as the type `distribution` for income, or one security's trades for the money invested in it.

**Rejected alternative:** the count only on the depot tab, and a depot sum shown only while the type is filtered, one more rule to explain and build.

**Consequence:** the unfiltered depot sum mixes net invested money with income, a figure the user reads past.

**Consequence:** the sum shows in euros, as every sum in the frontend does, while a single transaction shows in its own currency.

## The Transactions view renders only the rows in view

**Id:** aed06490-f61d-426d-b8d9-053e22e6c23b
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** issue #54; maintainer decision of 2026-11-15, after trying three ways in the mock mode
**Revisit when:** a cell needs to wrap onto a second line, which breaks the fixed row heights

The table body renders only the rows in and near view with TanStack Virtual, with spacer rows above and below that keep the table at its full height, so the scrollbar spans the whole history; the current month row renders again above the first visible row, so it stays sticky.
The table stays a `<table>`, rows keep fixed heights, and no cell wraps.

**Reason:** rendering every row, not matching, made the view slow: with 3,430 rows in a production build, opening took 207 to 237 ms of JavaScript and commit and clearing a filter 118 to 149 ms, against 11 and 2 ms with TanStack Virtual, which adds about 10 kB gzipped.

**Rejected alternative:** incremental rendering, 200 rows first and 200 more near the end, which needs no dependency but lets the scrollbar cover only the loaded rows, so older months take several steps to reach, and grows the page again on a deep scroll, since loaded rows never unmount.

**Rejected alternative:** rendering every row, as the view did before.

**Rejected alternative:** rows of `<div>`s as the previous app had, which assumed sticky headers and virtualization would not work in a table; both do beside spacer rows.

**Consequence:** the browser's own find reaches only the rendered rows, which the filter row replaces.

## Every screen has an address, and every move to another screen is a link

**Id:** 80bdd506-5ada-436c-9c9b-ad23c2d7fbe9
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-11-15 in the planning behind the change, of 2026-12-08 in the planning behind a transaction's way to its suggestion, of 2026-12-11 in the mock round of the brand suggestions' tab, and of 2026-12-12 in the mock rounds of the Cash flow view and the planning on selecting several of its cells
**See:** apps.md#the-transactions-view-filters-with-one-pattern-per-column — c847f540-ace1-47be-bc6c-e6462c714f55 — as of 2026-11-15
**See:** apps.md#brand-suggestions-have-a-tab-of-their-own-in-the-rules-view — 0104f04d-e5ed-4472-96c1-2b4564b075e6 — as of 2026-12-11
**See:** rules.md#a-transactions-counterparty-row-links-to-its-brand-suggestion — 3d44cc37-52cc-45e6-b586-870ab377914e — as of 2026-12-11
**See:** apps.md#a-cash-flow-selection-opens-one-panel-at-its-own-address-which-links-to-its-transactions-when-it-is-whole-rows-by-months — cdd6b1fa-ab21-4d65-9d67-fadf91aef137 — as of 2026-12-12
**See:** apps.md#cash-flow-cells-are-selected-as-in-a-spreadsheet-by-the-views-own-code — bdc8118e-322d-4cce-a4a5-27ddcb50a5ca — as of 2026-12-12

The frontend's address holds where the user is: the path names the view and its tab or its selected account, security or Cash flow cells, such as `/transactions/cash`, `/accounts/3` by the account's id, `/securities/IE00B4L5Y983` by ISIN, `/rules/categories` and `/cash-flow/8:2026-09..2026-11` by category id and months, and on the Transactions view the query holds one filter per column, named by the column in lower case, and the sort, such as `?account=%5EING+Girokonto%24&sort=-amount`.
On the Brand suggestions tab the query holds the open brand suggestion's pattern beside the switch's choice, such as `/rules/brand-suggestions?show=dismissed&brand-suggestion=%5EVISA+ANTHROPIC%24`.
Everything that moves to another screen is an `<a href>`: the sidebar, the tabs, the column titles' sort, selecting and deselecting an account or a security in its table, crumb and donut, a Cash flow cell, whose mouse clicks the view handles itself, opening a brand suggestion from its row or from a transaction's panel, and every link to an account's, brand's, category's, rule's, brand suggestion's or Cash flow sum's transactions.
Every link adds a history entry, while typing in a filter replaces the current one; the sidebar opens each view's first tab, and the open transaction, the edit panels and the Cash flow view's open folders stay out of the address, while the open brand suggestion's and the Cash flow selection's panels are in it and closing one goes to the address without it; saving a brand created from a brand suggestion opens that brand's panel in the Brands tab through the Navigation API's state, since a save is no link.

**Reason:** the maintainer opens screens in new tabs with Cmd-click and steps back with the browser's controls, and a reload or a bookmark shows the same screen again.

**Reason:** the path holds what the user looks at and the query what narrows it, so a selection and a filter never share a parameter name, and an account's id keeps a link working after a rename.

**Reason:** an entry per keystroke would make Back step through letters, and a sidebar link opens the same screen every time.

**Reason:** a transaction's panel links to the brand suggestion that holds it in another view, and the brand suggestion's panel holds no draft, so its address keeps that link a plain link that opens in a new tab, keeps the panel on reload and returns with Back; a transaction's own panel is one click away in its list.

**Rejected alternative:** everything in the query, which spares nginx a fallback but makes `account` a selection in one view and a filter in another; everything after a `#`; accounts by bank and name, which a rename breaks.

**Rejected alternative:** one history entry per filter edit, so that Back undoes a filter, at the cost of the input tracking whether it already added one.

**Rejected alternative:** the open transaction and the edit panels in the address, whose unsaved drafts no link brings back.

**Rejected alternative:** handing the open brand suggestion over through the Navigation API's state from a button, which leaves the address as it was but makes it the one move between screens that is no link, without Cmd-click, and loses the panel on reload; no link from a transaction to its brand suggestion, which leaves the user to find its row among about 500.

**Rejected alternative:** sidebar links that follow the last tab used, as the Transactions tab did before, which keeps tab state outside the address.

**Consequence:** nginx answers every path outside `/rpc/` and `/logos/` that names no file with `index.html`.

**Consequence:** Back does not undo a filter, and coming back through the sidebar opens the cash tab without filters.

**Consequence:** every brand suggestion opened and closed in its tab adds a history entry, as selecting and deselecting an account does.

**Consequence:** a Cmd-click on a Cash flow cell adds it to the selection rather than opening a new tab; its middle click and context menu still do.

## The browser's Navigation API follows the links

**Id:** c075c691-545d-42a3-9ef0-154609bd942b
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decision of 2026-11-15; probes in Firefox 160 in the planning behind it
**Revisit when:** the frontend has to run in a browser without the Navigation API
**See:** apps.md#every-screen-has-an-address-and-every-move-to-another-screen-is-a-link — 80bdd506-5ada-436c-9c9b-ad23c2d7fbe9 — as of 2026-11-15
**See:** apps.md#cash-flow-cells-are-selected-as-in-a-spreadsheet-by-the-views-own-code — bdc8118e-322d-4cce-a4a5-27ddcb50a5ca — as of 2026-12-12

`main.tsx` intercepts every navigation to another document, which a link click is, through the Navigation API's `navigate` event, and `useRoute` reads the address on every `currententrychange`; `route.ts` is the one module that parses and builds addresses.
Every link stays a plain `<a href>`, so the browser itself opens a Cmd-click, a middle click or the context menu's new tab in a new tab.
The one exception is a Cash flow cell, whose mouse clicks select cells, so its Cmd-click adds to the selection.

**Reason:** about fifteen lines without a dependency, on an API stable in Firefox 147, Chrome 102 and Safari 26.2 and later.

**Reason:** `history.replaceState` from a filter and Back between the app's own entries are same-document navigations the browser carries out itself, while intercepting them resets focus, which in a probe left a filter after its first keystroke.

**Rejected alternative:** wouter, an established router of 2 to 6 kB, which needs its `<Link>` for every link and one more dependency.

**Rejected alternative:** an own History API `<Link>` with modifier-key checks, `pushState` and a `popstate` listener, which rebuilds what the browser now does.

**Rejected alternative:** React Router or TanStack Router, 10 to 40 kB of route configuration and loaders the frontend has no use for.

**Rejected alternative:** intercepting every navigation, which reset focus out of a filter on each `replaceState`.

**Consequence:** the frontend does not start in a browser without the Navigation API.

**Consequence:** Back restores no list's scroll position, since the views scroll inside their own boxes and the API restores only the document's.

## A transfer shows as one row when both its sides are listed

**Id:** e90e05d7-b504-4cfc-9973-d19e2b6ddda1
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-11-15 in the planning dialogue, after an HTML mockup of three layouts, in four mock-mode rounds and in a look at the real data; and maintainer decisions of 2026-12-13 on the user's note
**See:** transactions.md#transfers-between-accounts-are-recognised-by-equal-opposite-amounts-on-every-read — ef87172b-df77-4e67-8df8-5229ab435f42 — as of 2026-11-15
**See:** apps.md#the-transactions-footer-counts-and-sums-the-matching-rows — 097ea4ad-edf7-4387-90be-b7f7576e96ee — as of 2026-11-15
**See:** apps.md#confirmed-transfers-between-cash-accounts-have-a-tab-of-their-own — a8ab268f-b1c5-4688-95bb-b03cce1803ad — as of 2026-12-11
**See:** apps.md#one-counterparty-column-shows-the-brand-or-the-banks-counterparty-and-a-note-column-the-users-note — 4a785d6b-6139-464a-bc0c-be7ed278c532 — as of 2026-12-13

In the Transactions view, a transfer whose two sides both match the filters shows as one row at the sending side's date, with its amount unsigned in grey; a side whose partner is filtered out or listed in no tab beside it, as a trade's depot side in Depot always is, shows alone with its signed amount.
Since 2026-12-10 confirmed transfers between cash accounts show only in their own tab Transfers, and a trade's cash side in none.
Every transfer side's Account cell reads "From → To", such as `Spending → ETFs`, its Category and Counterparty stay empty and its Note shows only the user's note, with the bank's texts left out of the filters, and its panel shows the transfer with a From and a To side, each with its own texts.

**Reason:** the maintainer wants a transfer to read as one thing from the paying to the receiving account, while the footer still sums the matching sides, so a merged row adds 0 and the shown amounts always add up to the footer.

**Reason:** a transfer's counterparty is the owner or the other bank and its description mostly bank boilerplate, both repeating "From → To".

**Rejected alternative:** two linked rows that name each other and highlight their partner on hover, the agent's recommendation, cheaper but still showing a transfer twice.

**Rejected alternative:** a Transfers tab with the transfer sides removed from Cash and Depot, after which an account's rows no longer add up to its balance change, until the maintainer chose such a tab for Cash on 2026-12-10; one list for cash and depots, so that a purchase merges too, which mixes their columns and sums cash with invested money.

**Rejected alternative:** a lone side unsigned like a merged row, either with the footer unchanged, so the shown amounts no longer add up to it, or left out of the footer, which then no longer equals an account's balance change.

**Rejected alternative:** a lone side naming only the other account, and transfers marked "⇄ Transfer" in the Brand column, both tried in the mock rounds; the counterparty and description kept as delivered, or the description alone, which sometimes names a savings plan's security or the owner's own reference.

**Consequence:** a counterparty or description filter no longer finds a transfer, such as `Vanguard` for savings plans, which the Depot tab's Security column still finds.

**Consequence:** the footer counts a merged transfer once, against all rows of the tab with every transfer merged.

## The Transactions view switches between transfers and gaps, and shows a mark's partner faint

**Id:** bc1aa17c-6867-4cc6-9e8d-822c4e25382b
**Type:** decision
**Status:** superseded
**Evidence:** confirmed
**Source:** maintainer choices of 2026-11-16 from a clickable mockup of layout alternatives, and the review of the mock mode; the gaps decided on a mockup on 2026-11-18 and in a planning dialogue on 2026-12-07
**See:** transactions.md#unpaired-transactions-that-look-like-part-of-a-transfer-are-marked — 07371f0e-6503-4e45-9f6e-b7e645c1a2c8 — as of 2026-11-16
**Superseded by:** a8ab268f-b1c5-4688-95bb-b03cce1803ad

A switch at the right of the Cash and Depot tabs shows all rows, only transfers, only probable transfers or no transfers, and on the Cash tab also the transactions without a brand or without a category; the choice is kept in the view's address as `show`, like the column filters.
"No brand" and "No category" list no side of a transfer, which never carries a label, and do list a transaction marked "probably a transfer".
A marked transaction's Account cell shows the suggested partner's account, or the named bank with a question mark, faint behind a dashed amber arrow, with the reason as its tooltip; the side panel states a transfer's proof and holds the corrections.

**Reason:** the maintainer asked for a filter that shows only transfers or hides them, and chose these from the mockup's alternatives.

**Reason:** users find what still lacks a label by scanning for a missing brand or category, which took knowing the pattern `^$` on a column and listed the sides of transfers too.

**Reason:** a depot transaction never carries a brand or a category, so the Depot tab offers only the choices that mean something there.

**Reason:** the address names the switch's choice `show` since it chooses gaps as well as transfers.

**Rejected alternative:** three chips above the table for the transfer filter.

**Rejected alternative:** an amber icon after the account name as the mark.

**Rejected alternative:** a second switch for the gaps beside the transfer switch, which combines both but puts two controls into the header; finding the gaps only through the pattern `^$`.

**Rejected alternative:** the gap choices on the Depot tab too, greyed there with a tooltip, which keeps the switch in place but adds a disabled look the app has nowhere else, or active there, where they list exactly what "No transfers" lists.

**Rejected alternative:** keeping the parameter `transfers` with the values `no-brand` and `no-category`, which keeps older addresses working but names a gap a transfer choice.

**Consequence:** the switch is shorter on the Depot tab, so its choices move to the right when the user changes tabs, and an address saved with `?transfers=` opens all rows.

**Consequence:** a bank debit to PayPal marked "probably a transfer" stands among the gaps until the next upload of PayPal's report pairs it.

## The Brands tab switches between brands, suggestions and dismissed clusters

**Id:** 87d8a3d3-7c76-49ea-a3d0-588d89ef9a57
**Type:** decision
**Status:** superseded
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-12-07 on the mockup of the Brands tab's suggestions and in the planning dialogues behind it and behind dismissing them
**See:** apps.md#the-transactions-view-switches-between-transfers-and-gaps-and-shows-a-marks-partner-faint — bc1aa17c-6867-4cc6-9e8d-822c4e25382b — as of 2026-12-07
**See:** apps.md#every-screen-has-an-address-and-every-move-to-another-screen-is-a-link — 80bdd506-5ada-436c-9c9b-ad23c2d7fbe9 — as of 2026-12-07
**See:** rules.md#suggestions-are-counterparty-spellings-formed-in-the-frontend — f4d34471-f439-485b-98bd-a049d840753d — as of 2026-12-07
**See:** rules.md#a-dismissed-brand-suggestion-is-a-stored-counterparty-pattern — c0496978-a0ba-4e28-b092-7e3f131d249d — as of 2026-12-08
**Superseded by:** 0104f04d-e5ed-4472-96c1-2b4564b075e6

The Brands tab has a switch beside "New brand" with "Brands", the brands with their rules, "Suggestions" and "Dismissed", each shown alone and in its own columns; the tab opens on "Brands", and the choice is kept in the address as `show`, such as `/rules/brands?show=suggestions` or `?show=dismissed`.
It is the Transactions view's switch, one shared component and look.

**Reason:** the maintainer wants only real brands with real rules, or only suggestions, or only dismissed clusters at a time, and no view of all together.

**Reason:** one name in the address and the code for what a switch chooses, in both views.

**Rejected alternative:** one list with brands, suggestions and dismissed clusters under headings, drawn first in the mockup; a choice "All".

**Rejected alternative:** a path of its own, such as `/rules/brands/suggestions`, a third level of tabs for what looks and works like the Transactions view's switch.

**Rejected alternative:** a tab "Suggestions" beside Brands and Categories, which the maintainer moved into the Brands tab once suggestions led to brands only.

## Brand suggestions have a tab of their own in the Rules view

**Id:** 0104f04d-e5ed-4472-96c1-2b4564b075e6
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-12-07 on the mockup of the suggestions, and of 2026-12-09 to 2026-12-11 in the review after their first use, on a mockup of the alternatives and in the mock round
**See:** rules.md#brand-suggestions-are-counterparty-spellings-without-a-brand-from-one-transaction-on — c18b235b-ba38-4532-9522-7e697037b989 — as of 2026-12-11
**See:** apps.md#every-screen-has-an-address-and-every-move-to-another-screen-is-a-link — 80bdd506-5ada-436c-9c9b-ad23c2d7fbe9 — as of 2026-12-11

The Rules view has the tabs Brands, Categories and Brand suggestions: Brands lists the brands with their rules and has "New brand", and Brand suggestions lists each brand suggestion's name, such as "HDI AG", with its count and a link to its transactions.
Brand suggestions has a switch "Open" and "Dismissed", kept in the address as `?show=dismissed`, the Transactions view's switch in the head's vertical centre.

**Reason:** tabs separate kinds of rows and a switch only states of one kind; the Brands tab's switch "Brands", "Suggestions" and "Dismissed" repeated the tab's name and mixed brands with suggested rules.

**Reason:** every brand suggestion is the whole counterparty matched from start to end, so a rule chip with its field and anchors told nothing the name does not.

**Rejected alternative:** the switch "Brands", "Suggestions" and "Dismissed" in the Brands tab, the first version; that switch as "Added", "Suggested" and "Dismissed", where "Added" still lists brands; as "Brands", "Without brand" and "Dismissed", which repeats the tab's name.

**Rejected alternative:** one list with brands, brand suggestions and dismissed ones under headings, drawn first in the mockup; a path of its own under the Brands tab, a third level of tabs.

**Rejected alternative:** a tab named "Suggestions", shorter beside the name "brand suggestion" the code and the database use.

**Consequence:** an address saved with `/rules/brands?show=suggestions` opens the Brands list.

## Confirmed transfers between cash accounts have a tab of their own

**Id:** a8ab268f-b1c5-4688-95bb-b03cce1803ad
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-12-09 to 2026-12-11 in the review after the gaps' first use, on a mockup of the alternatives and in the mock round; and maintainer decisions of 2026-12-13 on the merged Counterparty column
**See:** apps.md#a-transfer-shows-as-one-row-when-both-its-sides-are-listed — e90e05d7-b504-4cfc-9973-d19e2b6ddda1 — as of 2026-12-11
**See:** transactions.md#unpaired-transactions-that-look-like-part-of-a-transfer-are-marked — 07371f0e-6503-4e45-9f6e-b7e645c1a2c8 — as of 2026-12-11
**See:** apps.md#the-transactions-view-filters-with-one-pattern-per-column — c847f540-ace1-47be-bc6c-e6462c714f55 — as of 2026-12-11
**See:** apps.md#one-counterparty-column-shows-the-brand-or-the-banks-counterparty-and-a-note-column-the-users-note — 4a785d6b-6139-464a-bc0c-be7ed278c532 — as of 2026-12-13

The Transactions view has the tabs Cash, Depot and Transfers.
Cash lists every cash transaction outside a confirmed transfer, paired by a proof or pinned, and Depot every depot transaction, a trade paired with its cash booking included; neither marks a probable transfer, and neither has a switch.
Transfers lists each confirmed transfer between two cash accounts as one row with Date, Account and Amount, and each probable transfer with the suggested partner's account or the named bank faint behind a dashed amber arrow, the reason as its tooltip.
Its switch "All", "Confirmed" and "Unconfirmed", kept in the address as `?show=confirmed` or `?show=unconfirmed`, sits in the head's vertical centre as the Rules view's does.
The Category filter `^$` on Cash lists the transactions without a category, and the Counterparty filter `^$` those with neither a brand nor a counterparty.

**Reason:** the maintainer wants no switch that grows with every use case, and a column filter finds the gaps once Cash holds no transfer, whose Brand and Category are always empty.

**Reason:** an unconfirmed transfer is a transaction like any other until it is pinned or marked, so Cash lists it without a sign, while Transfers shows the probable ones among the confirmed for the corrections.

**Reason:** Depot keeps its trades, since a depot transaction never carries a label, every trade then stays in one tab, and every depot still adds up.

**Rejected alternative:** a switch on Cash and Depot with "All", "Transfers", "Probable" and "No transfers", and "No brand" and "No category" on Cash, the first version, which gained a choice with every use case.

**Rejected alternative:** a switch for the transfer status alone, the agent's recommendation, which keeps every account adding up but needs "No transfers" beside every gap filter; a Transfers tab while Cash and Depot keep every row, which shows each transfer twice and lists the transfers among the gaps.

**Rejected alternative:** every pair in Transfers, trades included, which needs security and quantity columns blank for the money transfers and splits trades between Depot and Transfers by whether their cash side is tracked.

**Rejected alternative:** a second link per account in the Accounts view to its transfers; tabs keeping the filters they share.

**Consequence:** a cash account's rows in Cash no longer add up to its balance change, the reason this tab was rejected on 2026-11-15; its transfers show in Transfers under its Account filter, each as its own side with a signed amount, as a side whose partner the filters miss always does.

**Consequence:** an address saved with `?show=` and a value of the first version opens all rows.

## Table columns fit their widest content, and one or two fill the rest

**Id:** 15db13a8-bbca-4aa3-8f39-a3cc290d7389
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-12-11 in a table-by-table review of the column widths and the mock round after it, with widths measured in Firefox at 1,100 and 1,440 px, and of 2026-12-13 on the Cash flow table's month columns and on Note as Cash's one fill column beside a Counterparty of at most 300 px
**Verification:** corroborated — — in the mock mode on 2026-12-11 no fit column clipped a value at either width, and an Account filter and the Transfers switch left every width unchanged
**See:** apps.md#the-transactions-view-renders-only-the-rows-in-view — aed06490-f61d-426d-b8d9-053e22e6c23b — as of 2026-12-11
**See:** apps.md#the-transactions-view-filters-with-one-pattern-per-column — c847f540-ace1-47be-bc6c-e6462c714f55 — as of 2026-12-11
**See:** apps.md#one-counterparty-column-shows-the-brand-or-the-banks-counterparty-and-a-note-column-the-users-note — 4a785d6b-6139-464a-bc0c-be7ed278c532 — as of 2026-12-13

Every column of a table is as wide as its widest content over all rows its tab lists, its header included, except the columns that fill the rest: Note in Cash and in Depot, at least 250 px each, and Account in Transfers and Accounts, Security in Securities, and the rule chips or a brand suggestion's name in the Rules view, each at least its widest content.
The Cash flow table's month columns, a series of like columns, all take the width of the widest of them: the view lets the browser fit every column with every row shown, its closed folders' rows included, then gives each header label its column's content width, the widest month's for every month.
Cash's Counterparty fits its content up to 300 px, a longer bank spelling ending in an ellipsis.
A table too wide for its view scrolls sideways.
Accounts and Securities let the browser's automatic table layout size their columns, a fit column marked by the header class `fit`; the Transactions table, which renders only the rows in view, lays out a hidden copy with each column's 50 longest texts and copies the widths; the Rules view's lists are one grid whose rows take its columns as subgrids, with one rule chip per line.

**Reason:** fixed pixel widths added up past the 900 px of a 1,100 px window, where Cash's Counterparty and Description shrank to 49 px and Depot's Description to nothing, while in Transfers, where every column had a width, the browser spread the rest over Date, Account and Amount alike.

**Reason:** measured over every row and not only the shown ones, no column moves while the user types a filter or flips a switch.

**Reason:** the browser's own layout sizes logos, badges and tabular numbers exactly, which a width computed from the text would not.

**Rejected alternative:** fill columns shrinking below their minimum when the window is narrow, as Depot's Description did; the frontend's minimum window raised to about 1,400 px, which cuts off narrower windows.

**Rejected alternative:** widths measured over the rows the filters show, which gives the text columns the space a filter frees but shifts every column with each keystroke.

**Consequence:** at a 1,100 px window Cash and Depot scroll sideways, and Securities too while its longest security name needs more than its share beside the donut.

**Reason:** the maintainer wanted the Cash flow table's month columns of equal width, so its column lines run at even steps.

**Reason:** the maintainer wanted Cash's Note column alone to take the free width, as Depot's does, with Counterparty fitting its content.

**Reason:** on the local production copy, unbranded bank spellings of up to 87 characters made Counterparty 610 px wide and pushed Amount out of a 1,440 px window, while brand names need about 150 px.

## Category icons load as one lazy chunk of every icon

**Id:** 2dd1b24d-eea2-4271-8063-ad1a7de3bb43
**Type:** decision
**Type:** constraint
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decision of 2026-12-11 in a planning Q&A, after build probes of lucide-react 1.89.0 with Vite 8.4.2
**Verification:** corroborated — by build probes on 2026-12-11: the lazy chunk of lucide-react's icons weighed 727 KB, 185 KB gzipped, beside an unchanged entry; DynamicIcon grew the entry by about 300 KB, 70 KB gzipped, and emitted 2,181 icon chunks; a direct dynamic import of lucide-react grew the entry to 952 KB, 256 KB gzipped
**Revisit when:** lucide-react drops or reshapes its icons export, or a build shows the icons inside the entry chunk
**See:** rules.md#a-category-shows-its-own-lucide-icon-or-else-its-nearest-ancestors — 8a9c561e-848b-4888-9d79-a1a9d7963b16 — as of 2026-12-11

`CategoryIcon.tsx` loads `lucide-react`'s `icons` export, every icon, through `icon-set.ts` the first time a category icon or the icon picker shows, and the browser caches the chunk until `lucide-react` changes; an icon appears in its already reserved slot once the chunk has loaded.
`icon-set.ts` is a module of its own because a dynamic import of `lucide-react` itself, which the frontend also imports statically for its interface icons, makes the bundler merge every icon into the entry chunk.

**Reason:** every page load stays as light as before, one way of loading serves both showing and picking, and the picker searches without further requests.

**Rejected alternative:** Lucide's `DynamicIcon`, its own component for icons by name, which grows the entry by its map from each of 2,506 names to a chunk, loads every shown icon and search result by a request of its own, and emits 2,181 extra build files.

**Consequence:** the first view with a category icon loads 185 KB gzipped once.

## The Cash flow view sums every category's cash transactions per month

**Id:** ff8414d8-8794-4d58-a935-ae61c52ca44b
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer request and decisions in a planning dialogue and nine mock rounds of 2026-12-12, with the counting and the months listed the agent's design, confirmed with the plan
**Verification:** corroborated — on 2026-12-12: on the local copy of production the Nov 2026 column read Miete −605,44 €, Lebensmittel −439,04 €, Abos −93,86 € and No category +4.548,08 €, each equal to the footer of its Transactions link
**See:** figures.md#the-start-date-bounds-what-the-frontend-lists-and-charts-never-what-is-stored — b3f30235-10b6-44eb-834e-d8193fac9465 — as of 2026-12-12
**See:** rules.md#categories-form-a-tree-and-only-leaves-have-rules — 3c7999d4-e68e-4b3e-b8e0-41e8f5e938ec — as of 2026-12-12
**See:** apps.md#the-transactions-footer-counts-and-sums-the-matching-rows — 097ea4ad-edf7-4387-90be-b7f7576e96ee — as of 2026-12-12

The Cash flow view, between Securities and Rules in the sidebar, holds one table: a row per category in the Categories tab's tree, a folder's cells summing its subcategories', a last row "No category", and a column per month that holds a cash transaction, the newest at the left.
A cell shows its month's exact sum in euros and cents, signed and uncoloured like the Cash tab's Amount column, and stays blank in a month without transactions; neither rows nor months carry a total.
It counts exactly what the Transactions view's Cash tab lists, cash transactions outside transfers from the start date on, through the frontend's `listedCash`, which the Rules view's counts and the brand suggestions share.

**Reason:** the maintainer wants to see how much went to or came from each category month by month; with "No category", which held 1,675 of 2,512 cash transactions since 2024, salary among them, each month's rows cover all money in and out outside transfers.

**Reason:** the newest month at the left opens the view on the latest months without scrolling, as the Transactions list shows the newest first.

**Reason:** exact cents keep a sum equal to the footer of its Transactions list and a folder equal to its rows' sum.

**Rejected alternative:** the tree without a "No category" row, which hides two thirds of the money; leaves only with their full path, which gives a folder such as `Abos` no sum.

**Rejected alternative:** months oldest at the left with the view opening scrolled to the newest, recommended by the agent as running like the charts; one tab per year with a Year column, which still shows only January to July at 1,100 px.

**Rejected alternative:** a Total row with each month's net cash flow, recommended by the agent and left out of the first version.

**Rejected alternative:** whole euros, which fit two more months per screen but differ from the footer and can put a folder a euro off its rounded rows.

**Rejected alternative:** Categories as the view's name, which clashes with the Rules view's tab; Spending, which the income rows do not fit.

**Consequence:** about 6 months show at a 1,100 px window and 10 at 1,440 px before the table scrolls sideways under its fixed Category column.

**Consequence:** a month without any cash transaction outside transfers gets no column.

## A Cash flow sum opens a panel at its cell's own address, which links to its transactions

**Id:** a0111dac-bff3-4507-a40c-387324307217
**Type:** decision
**Status:** superseded
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-12-12 in the first and third mock rounds of the Cash flow view, the panel's details the agent's design, confirmed with the plan
**Verification:** corroborated — on 2026-12-12: on the local copy of production, the panels of Lebensmittel, Abos and No category for Nov 2026 linked to Cash tab lists with 15, 4 and 43 transactions and the same sums, and Back returned to each open panel
**See:** apps.md#the-cash-flow-view-sums-every-categorys-cash-transactions-per-month — ff8414d8-8794-4d58-a935-ae61c52ca44b — as of 2026-12-12
**See:** apps.md#every-screen-has-an-address-and-every-move-to-another-screen-is-a-link — 80bdd506-5ada-436c-9c9b-ad23c2d7fbe9 — as of 2026-12-12
**See:** rules.md#each-brand-category-and-rule-links-to-the-transactions-it-matches — 86e158bc-d6f2-4844-ac9f-5234b8d85379 — as of 2026-12-12
**Superseded by:** cdd6b1fa-ab21-4d65-9d67-fadf91aef137

Clicking a filled cell goes to its address, `/cash-flow/8/2026-11` by category id and month or `/cash-flow/none/2026-11` for "No category", which marks the cell and opens a panel with the category's icon and path, the sum, the month and a link "15 transactions" to the Transactions view's Cash tab, filtered by the category as the Categories tab builds the filter and by the month on Date.
Clicking the marked cell again, the panel's close button or Escape goes to `/cash-flow`.

**Reason:** the maintainer wanted a panel with the selection's details and the link to its transactions there, rather than a cell leading straight to the Transactions view; a sum is checked in one click against the footer, as the Rules view's brands, categories and rules link to their transactions.

**Reason:** with the cell in the address, Back from the Transactions list returns to the open panel, a reload keeps it and Cmd-click opens it in a new tab; the path holds the selection as for accounts and securities, so it shares no query name with the Transactions view's `category` filter.

**Rejected alternative:** each cell as the link to the Transactions view, the first mock round's version.

**Rejected alternative:** the selection as the view's own state, as the open transaction's panel is, the agent's first choice, which closed the panel on Back.

**Consequence:** every cell opened and closed adds a history entry.

**Consequence:** an address of a cell inside a closed folder opens the panel while the cell's row stays hidden; whether such an address should open its folders was left unanswered.

## Cash flow's folders start closed, stay open per browser, and show their levels by straight guide lines

**Id:** e1609896-4fd9-445c-8242-dcf03636b82a
**Type:** decision
**Type:** workaround
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-12-12 in the second to ninth mock rounds of the Cash flow view, chosen in part from HTML mockups of the alternatives; the collapsed rows' width rule the agent's design, confirmed with the plan
**Verification:** corroborated — on 2026-12-13 on the local copy of production: Category stayed at 233.9 px and every month column at 99.9 px with Abos and Abos › Software open and closed; the first build's claim that collapsed rows count for the widths was contradicted by Category widening from 155.9 to 233.9 px when Software opened
**See:** apps.md#the-cash-flow-view-sums-every-categorys-cash-transactions-per-month — ff8414d8-8794-4d58-a935-ae61c52ca44b — as of 2026-12-12
**See:** apps.md#table-columns-fit-their-widest-content-and-one-or-two-fill-the-rest — 15db13a8-bbca-4aa3-8f39-a3cc290d7389 — as of 2026-12-12
**See:** rules.md#categories-form-a-tree-and-only-leaves-have-rules — 3c7999d4-e68e-4b3e-b8e0-41e8f5e938ec — as of 2026-12-12

A folder row has a chevron that opens and closes its subcategories; every folder starts closed, and the ids of the folders the user opens stay in the browser's `localStorage` under `cash-flow-open-categories`, so they stay open after leaving the view or reloading.
A closed row is left out with `display: none`; the view measures the columns with every row shown before the first paint, so no column moves when a folder opens or closes.
Rows indent 12 px per level, and one straight line in `--border-strong` per level runs from each open folder's chevron down its group, like a code editor's indent guides; folder rows otherwise look like every other row, without the Categories tab's grey or semibold, and the Category header starts where the top-level icons do.

**Reason:** the maintainer wants the folders a user opened remembered and the table to open on the top-level rows only.

**Reason:** a display choice kept in the browser needs no schema, API or release step.

**Reason:** the other tables measure their columns over all rows, so no column moves when a folder opens or closes; Firefox leaves rows with `visibility: collapse`, the first build's way, out of the column widths, so opening Abos › Software on the production copy widened Category from 155.9 to 233.9 px.

**Reason:** the maintainer wanted the levels shown better and every row to look the same.

**Rejected alternative:** the open folders in the installation's settings in PostgreSQL, the same on every device but a schema change, an API change and a save per toggle.

**Rejected alternative:** every folder open by default, the third mock round's version.

**Rejected alternative:** `display: none` for closed rows, which lets a month column shrink when its widest sum hides.

**Rejected alternative:** a file tree's lines with ticks and corners, the fourth round's version; faint lines with the hovered group darker; dashed lines; lines broken at every row; no lines; sums below the top level in grey, recommended by the agent with the lines; weight by level; grey only on top-level folders; a darker grey for top-level folders; space between top-level groups.

**Rejected alternative:** the Categories tab's 20 px indent; 8 px, which put the lines right at the children's chevrons; 28 px.

**Consequence:** another browser or computer, and a folder created later, start closed; the open folders are the frontend's only state kept in the browser.

**Consequence:** the Cash flow table and the Categories tab draw their trees differently.

**Consequence:** the mock mode and the dev server share `localhost:5173`, so fake and real category ids share one stored list there.

## Side panels sit beside the content below the page head and narrow it

**Id:** e7d35ff5-6c73-4315-884e-0e5306955c23
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer request and decisions in a planning dialogue of 2026-12-12, from screenshots of both layouts, a mock round and a look at the local copy of production
**Verification:** corroborated — on 2026-12-12: in the mock mode and on the local copy of production, every panel's content ended at the panel's left edge and the page head kept its width; in the mock mode at 1,440 px, a marked Cash flow cell for May 2026 was in sight after a click and after Back from its transactions, and one for November 2025 after a reload
**Revisit when:** a panel needs another width, or a view renders its panel outside its content area
**See:** apps.md#a-cash-flow-sum-opens-a-panel-at-its-cells-own-address-which-links-to-its-transactions — a0111dac-bff3-4507-a40c-387324307217 — as of 2026-12-12
**See:** apps.md#table-columns-fit-their-widest-content-and-one-or-two-fill-the-rest — 15db13a8-bbca-4aa3-8f39-a3cc290d7389 — as of 2026-12-12

Every side panel, the `Panel` component also inside `EditPanel`, sits at the right of its view's content area from the page head's bottom line to the window's bottom, and the content narrows to the panel's left edge while it is open; the page head keeps its full width.
The panel's width is one custom property on `.content` in `style.css`, which pads the content area while it holds a panel, so no view's code takes part.

**Reason:** a panel over the content hid what lay under it: at a 1,100 px window the Transactions table's Amount column could never be seen beside a transaction's panel, and a clicked Cash flow cell near the right edge lay under the panel it opened.

**Reason:** below the page head, titles, tabs, "New account", "New brand" and the Transfers switch keep their place whether a panel is open or not.

**Rejected alternative:** the panel over the content, the earlier layout, with a shadow to mark it floating.

**Rejected alternative:** the panel at full height beside the page head, which narrows the head and moves its buttons on every open and close.

**Rejected alternative:** leaving Cash flow's scroll as it is, which keeps the cell a panel describes out of sight.

**Rejected alternative:** cutting long rule chips with an ellipsis, which can hide a pattern's `$` anchor, or wrapping them, against one line per chip, so that the Rules lists' counts stay in sight beside a panel.

**Consequence:** opening and closing a panel reflows the content: fill columns narrow and the Accounts chart redraws.

**Consequence:** beside a panel every table keeps its column widths and minimums and scrolls sideways where they need more room, as at a narrow window, so with a long rule chip the Rules › Brands list's counts and links are reached by scrolling.

**Consequence:** a marked Cash flow cell can end past the narrowed edge, and after Back or a reload the table starts again at the newest month, so the view scrolls the marked cell into sight whenever it becomes marked; a cell already in sight does not move.

## A click outside a side panel closes it unless it opens a panel

**Id:** e75e99c3-6f8e-4c67-8265-04479b12e0db
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer request and decisions in a planning dialogue of 2026-12-12, the mock round after it, and the planning on selecting several Cash flow cells, whose press rule is the agent's design, confirmed with the plan
**Verification:** corroborated — in the mock mode on 2026-12-12: in Accounts, Transactions, Cash flow and Rules, clicks on openers switched the panel, clicks inside it and Cmd-clicks kept it, other clicks closed it, and Back from the sidebar's destination returned to an open Cash flow cell and brand suggestion
**See:** apps.md#side-panels-sit-beside-the-content-below-the-page-head-and-narrow-it — e7d35ff5-6c73-4315-884e-0e5306955c23 — as of 2026-12-12
**See:** apps.md#every-screen-has-an-address-and-every-move-to-another-screen-is-a-link — 80bdd506-5ada-436c-9c9b-ad23c2d7fbe9 — as of 2026-12-12
**See:** apps.md#cash-flow-cells-are-selected-as-in-a-spreadsheet-by-the-views-own-code — bdc8118e-322d-4cce-a4a5-27ddcb50a5ca — as of 2026-12-12

With a side panel open, a click anywhere outside it closes it, unless the click lands on an element that opens a panel, which switches the panel instead; a click inside the panel or with a modifier key held never closes it.
A mouse click counts where its press began, a keyboard click where it lands.
The closing click still does its own thing, so a column title sorts, a filter field takes focus, a Cash flow folder opens, an account is selected and a tab switches, each closing the panel.
`Panel` holds the click listener and, for the app's lifetime, one listener noting each press; every opener carries the attribute `data-opens-panel`, and a panel kept in the address passes `inAddress`.

**Reason:** the maintainer wanted a panel gone as soon as the work moves elsewhere, and asked for every click but an opener to close it.

**Reason:** a panel kept in the address, a Cash flow cell or a brand suggestion, leaves a click on a link to the link: every such link beside it leads to an address without the panel, and closing by navigation as well would add a second history entry, so Back from the sidebar's destination would land on the view without its panel.

**Reason:** Cmd-click opens a screen in a new tab and leaves this tab where it is.

**Reason:** after a drag across Cash flow cells, which open a panel, the browser sends the click to the cells' common ancestor, which opens none, so judged by the click alone every drag would close the panel it had just opened; the press is noted outside any panel, since a panel the drag opens starts listening after the press.

**Rejected alternative:** only clicks on nothing interactive closing the panel, so that sorting, filtering and folders work beside an open panel.

**Rejected alternative:** the first click outside only closing the panel, as a popup menu does, which makes every action beside an open panel take two clicks.

**Rejected alternative:** a form with unsaved changes staying open on outside clicks, which needs a signal from three forms that their fields changed.

**Rejected alternative:** telling openers apart by whether a panel is open after the click, which depends on when React commits relative to the document's listener, or by element kind, which cannot tell a sort link from a Cash flow cell's link.

**Consequence:** a click outside the account form, "New account" or a brand's or category's form drops unsaved changes, as Escape, the close button and a click on another row do.

**Consequence:** the Transactions list cannot be filtered beside an open transaction, since the click into a filter closes it.

**Consequence:** a drag that selects text in the content ends in a click and closes the panel.

**Rejected alternative:** swallowing the click after a drag with a one-time listener, which eats the next real click when no click follows; marking the whole Cash flow table as an opener, which keeps the panel on folder toggles.

## Cash flow cells are selected as in a spreadsheet, by the view's own code

**Id:** bdc8118e-322d-4cce-a4a5-27ddcb50a5ca
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer request and decisions in a planning dialogue and nine mock rounds of 2026-12-12 and a request after it, the gestures' details the agent's design, confirmed with the plan
**Verification:** corroborated — on 2026-12-12 in the mock mode: a drag, a Shift-click, Cmd-clicks and a Cmd-drag gave the expected selections, and a quick click went from the old selection straight to the new one, with no state between them
**See:** apps.md#the-browsers-navigation-api-follows-the-links — c075c691-545d-42a3-9ef0-154609bd942b — as of 2026-12-12
**See:** apps.md#a-click-outside-a-side-panel-closes-it-unless-it-opens-a-panel — e75e99c3-6f8e-4c67-8265-04479b12e0db — as of 2026-12-12

In the Cash flow table a drag from one month cell to another, or a Shift-click from the last click's cell, selects the rectangle between them over the rows shown; a Cmd-click or Ctrl-click, and a drag with either held, adds the rectangle to the selection, or takes it out when it starts on a selected cell.
A plain click selects only its cell, and on the only selected cell deselects it; blank cells are selected like filled ones, alone too.
A category's cell, all of it but a folder's chevron, selects its whole row in the same ways, a click, a Shift-click, a Cmd-click and a drag over the cells, and hovering it previews the row; a folder therefore opens and closes only by its chevron.
A month's header selects its whole column in the same ways, the rows inside closed folders included.
Every press takes effect when the mouse is released, a plain click too; the cells stay links, whose `href` serves the keyboard, a middle click and the context menu's new tab, while the view cancels every mouse click on them, so a Cmd-click no longer opens a cell in a new tab, unlike every other link in the frontend.
`CashFlow.tsx` holds the gesture: a base selection, an anchor and a corner cell, and whether it adds or removes.

**Reason:** the maintainer asked to select several cells "like a spreadsheet", in the conventions of Numbers, Excel and Google Sheets.

**Reason:** the maintainer asked to select blank cells too, whole columns by their month, and whole rows, choosing the category name from a mockup of four ways, as a spreadsheet's row header selects its row.

**Reason:** a plain click left to the link's own navigation showed the old selection again between release and click, a flicker the maintainer saw.

**Rejected alternative:** TanStack Table 9's `cellSelectionFeature`, stable since August 2026, which adds 13.9 kB gzipped, about 5 % of the entry chunk, and needs the table rebuilt on its row and column model, while the address, the marking and the links' dragging stay the view's code either way; about 50 lines in the view do the same.

**Rejected alternative:** Shift-click rectangles alone, recommended by the agent because every such selection has one Transactions list; Cmd-click single cells alone.

**Rejected alternative:** for a whole row, a Total column after Category whose cell selects the row, at the width of one month column; a row handle shown on hover; no control of its own, which leaves Shift-clicking from the newest to the oldest of 36 months.

**Rejected alternative:** Viselect, a rubber band over elements without Shift-click from an anchor; a full grid such as AG Grid, whose range selection is Enterprise, which would replace the table.

**Consequence:** the month cells' text cannot be selected by dragging.

## A Cash flow selection opens one panel at its own address, which links to its transactions when it is whole rows by months

**Id:** cdd6b1fa-ab21-4d65-9d67-fadf91aef137
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-12-12 in the first and third mock rounds of the Cash flow view and in the planning dialogue on selecting several cells, the counting and the runs' reading the agent's design, confirmed with the plan
**Verification:** corroborated — on 2026-12-12 on the local copy of production: Lebensmittel and Miete from Sep to Nov 2026 showed −2.917,21 € and 55 transactions and linked to a Cash tab list with the same footer, Back returned to the six marked cells, Lebensmittel · Nov 2026 with Miete · Sep 2026 showed −1.044,48 € and 16 transactions without a link, and Abos with Abos › Streaming in Nov 2026 showed −93,86 € and 4 transactions
**See:** apps.md#cash-flow-cells-are-selected-as-in-a-spreadsheet-by-the-views-own-code — bdc8118e-322d-4cce-a4a5-27ddcb50a5ca — as of 2026-12-12
**See:** apps.md#the-cash-flow-view-sums-every-categorys-cash-transactions-per-month — ff8414d8-8794-4d58-a935-ae61c52ca44b — as of 2026-12-12
**See:** apps.md#every-screen-has-an-address-and-every-move-to-another-screen-is-a-link — 80bdd506-5ada-436c-9c9b-ad23c2d7fbe9 — as of 2026-12-12
**See:** apps.md#the-transactions-view-filters-with-one-pattern-per-column — c847f540-ace1-47be-bc6c-e6462c714f55 — as of 2026-12-12

The selection lives in the path as runs joined by `,`, each a row by category id, or `none` for "No category", and a month or a run of months adjacent in the table: `/cash-flow/8:2026-09..2026-11,1:2026-09..2026-11`, or `/cash-flow/8:2026-11` for one cell; a run reads as every month from its first to its last, so parsing needs no data, and a run that does not parse is dropped.
Every selection opens a panel, a blank one at 0,00 € and 0 transactions: the selected rows' icon when there is one row, their paths joined by commas, the sum, Month or Months with the runs, and the transaction count.
The count links to the Transactions view's Cash tab, filtered by the rows' category filters joined by `|` and the months' date filters joined by `|`, but only when the selection holds a transaction and every selected row covers the same months.
A selection covering every month of the table, such as a whole row, links without a date filter, since the Cash tab lists only those months, and its panel reads "All months".
A selection of every row, such as a whole month, links without a category filter and reads "All categories"; a whole month's sum is its net cash flow outside transfers.
The sum counts each listed cash transaction once, also when a folder and its subcategory are both selected, through `selectionSum` in `figures.ts`.
Clicking the only selected cell, the panel's close button or Escape goes to `/cash-flow`.

**Reason:** the maintainer wanted a panel with the selection's details and the link to its transactions there; with the selection in the address, Back from the Transactions list returns to the open panel and a reload keeps it.

**Reason:** the Transactions filters join columns by AND, so only a selection of whole rows by months has one list that holds exactly its transactions; counting each transaction once keeps the panel's sum equal to that list's footer.

**Reason:** rows with runs of months stay readable, about 250 characters for 9 rows over 12 months, and keep their cells when folders open or categories are added.

**Rejected alternative:** each cell as the link to the Transactions view, the first mock round's version; the selection as the view's own state, which closed the panel on Back.

**Rejected alternative:** every cell listed in the address, recommended by the agent for its least code, about 1,000 characters for 9 rows over 12 months; the rectangles as drawn, whose rows are read from the tree, so a category sorted in later joins the selection.

**Rejected alternative:** one link per selected row; Transactions filter sets joined by OR, which change that view's filter row, address and footer.

**Rejected alternative:** an average per month, a sum per category or per month in the panel, left for later.

**Rejected alternative:** adding the cells' sums as a spreadsheet does, which counts a folder's subcategory twice.

**Consequence:** a selection of another shape, or without a transaction, shows its count without a link.

**Consequence:** every selection made or closed adds a history entry; addresses of the earlier form `/cash-flow/8/2026-11` open the table without a panel.

**Consequence:** an address of a cell inside a closed folder opens the panel while the cell's row stays hidden.

## Cash flow marks hovered and selected cells by lines their neighbours share, the selection in blue

**Id:** 204d1750-c592-4e69-a7a9-a8ca85e03819
**Type:** decision
**Type:** workaround
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-12-12 in eight mock rounds of selecting several Cash flow cells, the line ownership and the corners the agent's design, confirmed with the plan
**Verification:** corroborated — on 2026-12-12 in the mock mode at 2× zoom: blocks, holes and steps of a selection drew single straight lines with closed corners in light and dark, the first row's under the sticky header included
**See:** apps.md#cash-flow-cells-are-selected-as-in-a-spreadsheet-by-the-views-own-code — bdc8118e-322d-4cce-a4a5-27ddcb50a5ca — as of 2026-12-12
**See:** apps.md#cash-flows-folders-start-closed-stay-open-per-browser-and-show-their-levels-by-straight-guide-lines — e1609896-4fd9-445c-8242-dcf03636b82a — as of 2026-12-12

A hovered month cell gets a 1 px line in `--selection-hover`, a lighter variant of the selection blue, and a fill in `--selection-hover-fill`, a shade paler than the selection's; a selected cell, also while the mouse still draws it, 2 px lines in `--selection` and a fill in `--selection-fill`; the row gets no hover background in this table, and the month cells show the `cell` cursor.
The table draws grey column lines between all its columns, header included, as it draws row lines.
While the table is scrolled sideways, the fixed Category column draws its own right line, since the line to the first month belongs to the month's cells, which pass beneath it.
Neighbouring cells share one line, marked or not: each month cell owns its left line, its bottom line, the grey row line, and the corner where the two meet, the last column its right line and corner too, and each month's header the first row's top line and corners; a line between two cells marked alike stays plain grey, so a selection or a hovered row shows only its outline, a line between cells marked differently takes the stronger mark, and a corner the strongest line meeting there.
A 2 px vertical line lies inside the cell that owns it and a 2 px row line widens by 1 px into the cell above, so no row or column grows; the view keeps the hovered cell in its state, since a hovered cell's top and left lines belong to its neighbours.
`--selection`, `--selection-fill`, `--selection-hover` and `--selection-hover-fill` are the frontend's one colour outside logos, status, gains and losses, chart series and pattern syntax.

**Reason:** the maintainer wanted column lines as well as row lines, borders rather than a background, a subtle one on hover, one line between any two neighbours and none between two selected ones, 2 px for a selection, and the same look while drawing and once drawn; a colour for the selection, offered against the monochrome rule, was the maintainer's choice.

**Reason:** a fill sets a cell left out of a Cmd-picked selection apart, since all four of its lines belong to selected neighbours and look selected.

**Reason:** the vertical lines are inset shadows because a cell's left border met its grey bottom border in a slanted corner, which notched the row lines; a corner is a small square of its own because at a block's outer corner neither line through it belongs to a selected cell.

**Rejected alternative:** the `--selected` grey background, the frontend's mark for one selected row, which marked cells only faintly in light; a box inside each cell, which doubled the line between two marked neighbours and ran beside the row lines.

**Rejected alternative:** `--border-strong` for the hover line, the grey it had until 2026-12-13, which stood out from the grey grid by only 1.22:1 in light and 1.25:1 in dark.

**Rejected alternative:** three greys for hovered, being drawn and selected; a light blue `--selecting` line while the mouse is held; the first blue, `#2563eb` and `#4f8ff7`, which the maintainer found too intense; borders alone without a fill, recommended by the agent; 1 px selection lines.

**Consequence:** every hover move renders the table again, with four mark lookups per cell.

**Consequence:** the Cash flow table marks a selection differently from the other tables' selected rows.

## One Counterparty column shows the brand or the bank's counterparty, and a Note column the user's note

**Id:** 4a785d6b-6139-464a-bc0c-be7ed278c532
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-12-13 in a planning dialogue and its mock rounds, with the local production copy for the filters' cost
**See:** apps.md#the-transactions-view-filters-with-one-pattern-per-column — c847f540-ace1-47be-bc6c-e6462c714f55 — as of 2026-12-13
**See:** apps.md#a-transfer-shows-as-one-row-when-both-its-sides-are-listed — e90e05d7-b504-4cfc-9973-d19e2b6ddda1 — as of 2026-12-13
**See:** apps.md#confirmed-transfers-between-cash-accounts-have-a-tab-of-their-own — a8ab268f-b1c5-4688-95bb-b03cce1803ad — as of 2026-12-13
**See:** apps.md#table-columns-fit-their-widest-content-and-one-or-two-fill-the-rest — 15db13a8-bbca-4aa3-8f39-a3cc290d7389 — as of 2026-12-13
**See:** rules.md#each-brand-category-and-rule-links-to-the-transactions-it-matches — 86e158bc-d6f2-4844-ac9f-5234b8d85379 — as of 2026-12-13
**See:** transactions.md#the-users-category-and-note-on-a-transaction-live-in-a-table-of-their-own — 2108c960-9669-4f63-957a-973f71736ab7 — as of 2026-12-13

Cash lists Date, Account, Counterparty, Category, Note and Amount, and Depot Date, Account, Security, Type, Note, Quantity and Amount.
Counterparty shows the brand with its logo where one is set, and the bank's counterparty otherwise; Note shows only the user's note, and the bank's description shows in the panel alone.
"Description" keeps meaning the bank's text everywhere, the rules' description pattern included.
The Counterparty filter also searches the bank's counterparty behind a brand, and the Note filter the bank's description outside transfers, each text on its own, so an anchored pattern such as `^Amazon$` still finds a brand; the column shows and sorts by its own text.
A brand's link and a rule's required brand fill the Counterparty filter, and a rule's description pattern the Note filter; a rule with both a required brand and a counterparty pattern lists by its pattern, which the one filter takes.

**Reason:** the maintainer reads a transaction by its brand where one exists, and the bank's raw texts mostly add noise to the table, Depot's descriptions repeating its Type.

**Reason:** each filter searching the bank's text too keeps every link from the Rules view, the Brand suggestions tab and the Cash flow view listing its rows, and finds a brand by its name as by its bank spelling, as the Account filter finds a bank shown only as a logo.

**Rejected alternative:** the user's text called "Description" with the bank's renamed "Reference" in the schema, the contract, every bank's extraction and the rules, or labelled "Bank description" in the panel alone, which leaves one word for two texts.

**Rejected alternative:** filters over the shown text only, under which a rule's link with a description pattern, or with a counterparty pattern behind a brand, lists the wrong rows or none; over the bank's text only, which misses a brand by its name, cannot find a note, and needs a hidden brand filter for brand links.

**Rejected alternative:** notes in Cash only, leaving Depot's Description column the bank's text; a Note column in Transfers too, whose merged row would show two sides' notes in one cell.

**Consequence:** a rule's link can list more rows than its count where its counterparty pattern also matches a brand's name: on 2026-12-13 only OBI's rule `^OBI$`, counting 3 and listing all 15 OBI transactions.

**Consequence:** `^$` on Counterparty lists the transactions with neither a brand nor a counterparty, and on Note those without a note; Cash no longer has a Brand filter for the transactions without a brand, whose spellings the Brand suggestions tab lists.

**Consequence:** a note on a confirmed transfer between cash accounts shows only in its panel.

## A transaction's panel sets its category and note in place and saves at once

**Id:** e4503570-cbd1-40b7-9d52-ae08ce8c1258
**Type:** decision
**Status:** superseded
**Evidence:** confirmed
**Source:** maintainer approval of 2026-12-13 of the agent's first mock round, apart from its layout
**See:** rules.md#a-category-set-by-hand-wins-over-the-rules — 805915ea-05d8-4615-b528-c0e64772accf — as of 2026-12-13
**See:** apps.md#one-counterparty-column-shows-the-brand-or-the-banks-counterparty-and-a-note-column-the-users-note — 4a785d6b-6139-464a-bc0c-be7ed278c532 — as of 2026-12-13
**Superseded by:** 8bee9cce-a4b0-4612-aecd-e245111f3fc6

Right after Date and Account, a cash transaction's panel shows Category as a select and every transaction's panel, a transfer's on each side, Note as a one-line input, before the bank's fields.
The select's first entry follows the rules, reading "Shopping · by rules" or "None · by rules" while no category is set by hand and "By rules" while one is, followed by every category without subcategories by its path; choosing one saves at once, and the note saves when it loses focus or on Enter, while Escape closes the panel without saving.
The table marks no category set by hand.

**Reason:** setting one transaction's category or note is a single change, as the transfer section's buttons are, so it needs no form.

**Rejected alternative:** a form with Save and Cancel, as the Rules view's panels have; a mark on categories set by hand in the Category column.

## A split transaction is one row whose splits open below it, and a filter opens it to the splits it matches

**Id:** f987fb14-368c-4819-9c72-b8f37ffaf432
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-12-13 in a planning dialogue, after an HTML mockup of three layouts, and in its mock rounds
**Verification:** corroborated — on 2026-12-13 on the local copy of production: with one receipt split, Lebensmittel's and Sky's November lists added up to their Cash flow cells, −429,04 € and −47,39 €
**See:** transactions.md#a-transactions-splits-divide-its-amount-by-category-in-a-table-of-their-own — 4c8a1f17-200c-4e32-9bfb-b23fbe2a28b3 — as of 2026-12-13
**See:** apps.md#the-transactions-view-filters-with-one-pattern-per-column — c847f540-ace1-47be-bc6c-e6462c714f55 — as of 2026-12-13
**See:** apps.md#the-transactions-footer-counts-and-sums-the-matching-rows — 097ea4ad-edf7-4387-90be-b7f7576e96ee — as of 2026-12-13
**See:** apps.md#cash-flows-folders-start-closed-stay-open-per-browser-and-show-their-levels-by-straight-guide-lines — e1609896-4fd9-445c-8242-dcf03636b82a — as of 2026-12-13
**See:** apps.md#the-cash-flow-view-sums-every-categorys-cash-transactions-per-month — ff8414d8-8794-4d58-a935-ae61c52ca44b — as of 2026-12-13

In the Cash tab a split transaction's row looks like any other's without a category; a chevron in its Date cell opens and closes rows for its splits, which show only their category, note and amount under the Cash flow view's straight guide line.
Every Date cell of the tab starts with the chevron's 16 px slot, and the Date header, its filter and the month label start where the dates do; every split transaction starts closed on each visit.
A filter tests each split with its own texts and every text of its transaction: a transaction whose splits all match lists closed with its whole amount, one whose splits partly match lists opened to those splits, which the chevron cannot close, and the footer adds only their amounts.

**Reason:** the maintainer wants the bank's booking visible as one row and its splits a click away, with styles and behaviour the Cash flow view's folders already have.

**Reason:** every link from the Cash flow view keeps listing exactly what its cell sums, such as REWE's −80,00 € Groceries split under Category `groceries`, and the rows shown add up to the footer.

**Rejected alternative:** the splits as rows of their own in place of the transaction, recommended by the agent as the simplest, which hides the booking and its note from the table; the splits always shown below it; one row with the splits only in the panel, under which a Category filter sums the whole booking.

**Rejected alternative:** the transaction always closed under a filter, whose row then shows more than the footer adds; the whole transaction matching as soon as one split does, whose footer no longer equals the Cash flow cell.

**Rejected alternative:** opened split transactions remembered per browser, as Cash flow's folders are, recommended by the agent.

## A transaction's panel lists its splits as the brand suggestion panel lists brands, the first split holding the rest

**Id:** 699657ff-7bf9-46ea-8735-fc9fdd348b4e
**Type:** decision
**Status:** superseded
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-12-13 in a planning dialogue and in mock rounds 1 to 3
**See:** transactions.md#a-transactions-splits-divide-its-amount-by-category-in-a-table-of-their-own — 4c8a1f17-200c-4e32-9bfb-b23fbe2a28b3 — as of 2026-12-13
**See:** apps.md#a-transactions-panel-sets-its-category-and-note-in-place-and-saves-at-once — e4503570-cbd1-40b7-9d52-ae08ce8c1258 — as of 2026-12-13
**See:** rules.md#a-brand-suggestions-panel-adds-it-to-a-brand-at-one-click — 8d0c3381-1cc6-49fa-bc86-961a6829936d — as of 2026-12-13
**Superseded by:** 1d40b4d9-7114-4aa1-8f39-a4b094a6deaf

Below the transfer section, every cash transaction outside transfers has a Splits section of full-width rows with faint lines and a hover background: "Split" on an unsplit transaction, and on a split one a row per split with its category's icon, a borderless category select, its amount, a × on hover and its note below, closed by "Add split".
The first split's amount is never typed: it is the transaction's amount minus the others', so every change saves at once; an amount that would leave it at 0 is refused with a message, and removing the last other split undoes the split.
Once split, the transaction's Category row leaves the panel; its Note row stays the transaction's own note.

**Reason:** the common case takes one typed amount, and no unbalanced state exists between two changes.

**Reason:** the maintainer found the brand suggestion panel's list "way nicer designed" than boxed fields.

**Rejected alternative:** typing every split's amount with a line of what is left to assign, and Save and Cancel as in the Rules view's panels.

**Rejected alternative:** boxed amount, select and note fields with "Split" and "Add split" buttons, mock round 1's design.

## A transaction's panel shows every part at once as rows, the brand suggestion panel's way

**Id:** 747449a2-8ec9-4983-8773-b4e2ad926169
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-12-13 and 2026-12-14 in a planning dialogue and its mock rounds in the frontend's mock mode
**See:** rules.md#a-brand-suggestions-panel-adds-it-to-a-brand-at-one-click — 8d0c3381-1cc6-49fa-bc86-961a6829936d — as of 2026-12-14
**See:** apps.md#side-panels-sit-beside-the-content-below-the-page-head-and-narrow-it — e7d35ff5-6c73-4315-884e-0e5306955c23 — as of 2026-12-14

The panel of a transaction in Cash, Depot and Transfers has a two-line head and below it sections without headings, in this order: the note, a depot transaction's type, quantity and ISIN, the category or the splits, the transfer, and last the bank's counterparty, IBAN and description, label above value, an empty one left out.
The head holds a 32 px logo, the name over a muted line of the date and the account with its bank logo, and the amount at the right; a cash transaction's or a transfer's name keeps one line, cut by an ellipsis, so these heads share one height, while a security's name wraps over as many lines as it needs.
A transfer's head reads "Everyday → Reserve" over its date, and the bank's texts of each side stand under its account's name.
Every list of the panel, its floating category list and the brand suggestion panel share one set of row rules in `style.css`: full-width rows with faint lines and 10 px above and below their content inside the row, so its hover reaches the lines.
The transfer section shows only where an action fits: an unpaired, unmarked transaction without a probable mark shows none unless another account holds an opposite equal amount in its currency, unpinned and unmarked, and "Choose a partner…" of a probable transfer follows the same rule.

**Reason:** the maintainer found the brand suggestion panel's list well designed and the old panel's boxed fields, mixed visual languages and repeated fields poor; every part shows without a hidden page, and splits and transfer sides look alike.

**Reason:** the maintainer finds the note the most important part and the bank's texts the least, and each section's content tells it apart without a heading.

**Reason:** a button that ends in "no booking to pair with" is a dead end, so the section leaves where no action is possible.

**Rejected alternative:** a short overview whose rows open a page each, which hides every part one click away and adds a page state with Back.

**Rejected alternative:** the category list always open below the bank's texts with the transfer corrections in the head, which pushes everything below a long list and needs a selected split.

**Rejected alternative:** a head without the logo, which loses the logo the table shows; a head of name and amount alone with date and account among the facts, which stacks six labelled facts in Depot.

**Rejected alternative:** "Choose another partner…" and "Not a transfer" side by side in one row, which the maintainer tried and reverted.

**Consequence:** a category change takes two clicks.

## A transaction's category is picked from a search field with a floating list and saves at once

**Id:** 8bee9cce-a4b0-4612-aecd-e245111f3fc6
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-12-13 and 2026-12-14 in a planning dialogue and its mock rounds in the frontend's mock mode
**See:** apps.md#a-transactions-panel-shows-every-part-at-once-as-rows-the-brand-suggestion-panels-way — 747449a2-8ec9-4983-8773-b4e2ad926169 — as of 2026-12-14
**See:** rules.md#a-category-set-by-hand-wins-over-the-rules — 805915ea-05d8-4615-b528-c0e64772accf — as of 2026-12-14

A click on the category of a cash transaction or of one of its splits turns its row into a search field whose placeholder is the current category, and opens every category without subcategories in a list floating below the row, about ten rows high, over the sections below without moving them.
"By rules · …" comes first and the current category carries a check; typing filters by path, the arrow keys move the highlight, Enter or a click saves at once, and Escape or a click outside closes without a change.
Closed, the row shows the category's icon and path, followed by "by rules" while no category is set by hand.
The note, a borderless input with a pencil, saves when it loses focus or on Enter; the table marks no category set by hand.

**Reason:** setting one transaction's category or note is a single change, as the transfer section's actions are, so it needs no form.

**Reason:** the floating list moves no content, keeps the transaction in view, serves the transaction and every split alike, and allows both browsing and typing.

**Rejected alternative:** a form with Save and Cancel, as the Rules view's panels have; a mark on categories set by hand in the Category column.

**Rejected alternative:** a list opening in place below the row, whose content shift the maintainer disliked; a floating list with a search row of its own; the panel turned into a category page, which hides the transaction while choosing; a search showing six matches only, which cannot be browsed; a command palette over the whole app for one field; every category as an always-open chip, about eleven lines more on every cash transaction.

## A split transaction lists its splits in the category's place, the first split holding the rest

**Id:** 1d40b4d9-7114-4aa1-8f39-a4b094a6deaf
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-12-13 and 2026-12-14 in a planning dialogue and its mock rounds in the frontend's mock mode
**See:** transactions.md#a-transactions-splits-divide-its-amount-by-category-in-a-table-of-their-own — 4c8a1f17-200c-4e32-9bfb-b23fbe2a28b3 — as of 2026-12-14
**See:** apps.md#a-transactions-panel-shows-every-part-at-once-as-rows-the-brand-suggestion-panels-way — 747449a2-8ec9-4983-8773-b4e2ad926169 — as of 2026-12-14

An unsplit cash transaction outside transfers shows its category row followed by "Add split" with a split icon; a split one lists in the category's place a row per split with its category's icon and path, its amount, a × and its note below, followed by "Add split", whose row then takes the new split's amount.
The first split's amount is never typed: it is the transaction's amount minus the others', so every change saves at once; an amount that would leave it at 0 is refused with a message, and removing the last other split undoes the split.
The transaction's own note stays first in the panel.

**Reason:** the common case takes one typed amount, and no unbalanced state exists between two changes.

**Rejected alternative:** typing every split's amount with a line of what is left to assign, and Save and Cancel as in the Rules view's panels.

**Rejected alternative:** boxed amount, select and note fields with "Split" and "Add split" buttons; a Splits section of its own below the transfer section, beside the transaction's Category row.
