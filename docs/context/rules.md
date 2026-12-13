# Rules

Why brands and categories follow from rules matched in PostgreSQL, why each rule is tried on every transaction in turn, why a category set by hand wins over them, which category a split takes, why the frontend reads the same patterns through a translation, how patterns are written, which rule wins, how categories nest, which icon a category carries, how rules are saved and deleted, what a brand's, category's or rule's transactions link lists, why rules count no transfer, how brand suggestions are formed, become rules and are dismissed, and how a transaction without a brand links to its brand suggestion.

## Brands and categories follow from rules, not from labels

**Id:** 8232f188-5501-4252-8d44-17b2f41076bb
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-11-13, in the planning Q&A and the mockup rounds of the Rules view
**See:** rules.md#a-category-set-by-hand-wins-over-the-rules — 805915ea-05d8-4615-b528-c0e64772accf — as of 2026-12-13

A cash transaction's brand and category follow from rules: each rule holds a counterparty pattern, a description pattern or both, and a category's rule may also require a brand, such as "brand Amazon and description `prime video`".
A brand carries no category; a category's rule names the brand instead.

**Reason:** the maintainer keeps a few rules instead of labelling thousands of transactions, and a new or changed rule applies to the whole history at once.

**Reason:** brands and categories work one way, so a brand can follow from the description too, such as DAZN from PayPal's "Ihr Einkauf bei DAZN", which one counterparty pattern per brand could not see.

**Rejected alternative:** a label per transaction, set by hand.

**Rejected alternative:** one counterparty pattern per brand, chosen earlier in issue #22 because alternation lets one pattern cover every variant; it cannot see the merchant behind a payment intermediary.

**Rejected alternative:** a brand that names its category beside the categories' own rules, which needs a precedence between the two sources; and categories by their own patterns only, which writes every branded merchant's pattern twice.

**Consequence:** each categorised brand takes a rule of its own in its category.

## The rule with the most conditions wins, then the oldest

**Id:** daa68fab-5937-462f-9c6f-8ac0b1e2b064
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decision of 2026-11-13, against the agent's recommendation of an order set by the user
**See:** rules.md#brands-and-categories-follow-from-rules-not-from-labels — 8232f188-5501-4252-8d44-17b2f41076bb — as of 2026-11-13

Among the matching rules, the one with the most conditions, counting a required brand, a counterparty pattern and a description pattern, gives the brand or category, and among equally specific rules the oldest; brands and categories follow the same precedence.

**Reason:** an exception is almost always a rule with more conditions, so it wins without any ordering in the view, whenever it was created.

**Rejected alternative:** an order of categories the user sets, explicit but costing a position column, reorder controls and a second precedence for brands.

**Rejected alternative:** creation order alone, under which an exception added after its general rule never wins.

**Consequence:** a tie between equally specific rules goes to the older one, which the view does not show; the user resolves it by adding a condition or narrowing a pattern.

## Matching stays in PostgreSQL

**Id:** 2e7be9c1-435b-4aef-97ca-6ae4c93a6b6c
**Type:** decision
**Status:** superseded
**Evidence:** confirmed
**Source:** issue #34; maintainer decision of 2026-11-13
**Revisit when:** the frontend needs to preview a pattern's matches while it is typed
**See:** rules.md#brands-and-categories-follow-from-rules-not-from-labels — 8232f188-5501-4252-8d44-17b2f41076bb — as of 2026-11-13
**Superseded by:** 45904d9b-c90f-430b-bcfb-7ed7377067b5

`transaction.list` matches every cash transaction against the rules in PostgreSQL with `~*` on each read, and the frontend shows what a saved rule matches after reloading.

**Reason:** issue #34 chose PostgreSQL because brands were inserted by hand with no procedure to validate them; now that the frontend saves patterns through procedures, what still holds is that the database validates the dialect it matches with, and the stored patterns use its syntax, such as `\m` and `\M`, which JavaScript's `RegExp` does not know.

**Rejected alternative:** matching in TypeScript in the shared package, which gives a free preview but means rewriting the stored patterns and losing the database's pattern check.

**Rejected alternative:** a procedure that previews a draft's matches while typing, one more procedure and form wiring, which can still come later without rework.

**Consequence:** the user sees a pattern's effect only after saving it.

## Rules match in PostgreSQL, and the frontend reads their dialect through a translation

**Id:** 45904d9b-c90f-430b-bcfb-7ed7377067b5
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** issue #54; maintainer decisions of 2026-11-14 and 2026-11-15 in the experiment and planning behind it
**Revisit when:** the database's locale or PostgreSQL's regular-expression engine changes, or a stored pattern uses syntax the translation refuses
**See:** rules.md#matching-stays-in-postgresql — 2e7be9c1-435b-4aef-97ca-6ae4c93a6b6c — as of 2026-11-15
**See:** rules.md#each-rule-is-tried-on-every-transaction-in-turn-since-postgresql-keeps-only-32-compiled-patterns — 1f57e525-02c3-458d-9e10-e192e8fcb124 — as of 2026-12-13

`transaction.list` keeps matching every cash transaction against the rules in PostgreSQL with `~*`, which validates every stored pattern, while the frontend reads the same dialect through `src/frontend/pattern.ts`, a one-way translation into JavaScript's `RegExp`, for the Transactions view's filters, the Rules editor's live match count and the mock mode.
What the user types is what is stored, and every pattern, in a rule or a filter, is written in PostgreSQL's dialect.

**Reason:** the filters and the live count match while the user types, which a round trip per keystroke would slow, and the filters match texts the frontend formats, such as German dates and category paths, which SQL would have to rebuild.

**Reason:** the stored patterns keep their syntax, such as `\m` and `\M`, so nothing is migrated; on the local database on 2026-11-15 the translation matched exactly what `~*` matches for all 63 stored patterns over about 3,000 cash transactions, and for 621 synthetic cases of umlauts at word boundaries, case folding, line breaks, anchors and class escapes, and 900 of braces and brackets, valid and invalid alike.

**Rejected alternative:** filtering or previewing through a PostgreSQL procedure, a round trip per keystroke that rebuilds the frontend's shown texts in SQL.

**Rejected alternative:** JavaScript's own dialect for the filters, in which the stored rules' `\m` and `\M` do not mean word boundaries, so a pattern would not move between a rule and a filter.

**Rejected alternative:** an easier dialect of its own, such as glob wildcards, which is a language with its own parser, converters and documentation, and cannot say whole word, alternation or lookahead, which the stored rules use.

**Rejected alternative:** JavaScript's dialect as what people write, converted to PostgreSQL's for matching, which needs every stored `\m` and `\M` migrated and a converter in the backend, and whose ASCII-only `\b` disagrees with PostgreSQL around umlauts.

**Rejected alternative:** converters between an easier dialect and PostgreSQL's in both directions, which keep two forms of one pattern and lose information on the way back.

**Rejected alternative:** moving rule matching itself into TypeScript, which loses the database's pattern check.

**Consequence:** the translation must keep agreeing with PostgreSQL: it maps `\m`, `\M`, `\y`, `\Y`, `\A` and `\Z`, and `\w`, `\W`, `\s` and `\S` as the database's `en_US.utf8` locale reads them, where JavaScript's `\w` is ASCII-only and its `\s` takes in Unicode spaces; it escapes a `]` first in brackets, a `]` or `}` outside brackets and bounds, and a `{` before a non-digit, which PostgreSQL reads as themselves and JavaScript refuses or ends on, and refuses a bound above 255 as PostgreSQL does; it refuses `\b`, a backspace in PostgreSQL, with a hint to `\y`, and refuses POSIX bracket classes, which no stored pattern uses.

**Consequence:** JavaScript-only syntax that passes the translation, such as `\p{L}`, works in a filter and the live count while PostgreSQL refuses it on save, and a pattern the translation refuses still reaches PostgreSQL on save, which decides whether it is stored.

**Consequence:** the Rules editor shows how many transactions each rule matches while it is typed, counting the rule's conditions without the precedence between rules.

## One lightweight pattern input colours and checks every pattern

**Id:** 53830b93-925e-45da-ade2-b043059f8df5
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** issue #54; maintainer decisions of 2026-11-14 and 2026-11-15, after comparing a Prism input with a CodeMirror editor
**See:** rules.md#rules-match-in-postgresql-and-the-frontend-reads-their-dialect-through-a-translation — 45904d9b-c90f-430b-bcfb-7ed7377067b5 — as of 2026-11-15

The Transactions view's filters and the Rules editor's pattern fields share `PatternInput`: a plain input with transparent text over a layer that Prism colours, its `regex` grammar extended by PostgreSQL's word anchors.
A pattern the translation refuses gets a wavy underline and its message in the input's tooltip, and in the Rules editor a pattern matching the empty string is marked too, as the database refuses it; the Rules list's chips show their patterns in the same colours.

**Reason:** the maintainer wants writing patterns made easy, but not at all costs: a lightweight input with some validation and some colour was judged enough, and Prism with its grammar costs about 9 kB gzipped.

**Reason:** a pattern looks the same in the list and in its editor, and anchors, groups and escapes stand out from literal text.

**Rejected alternative:** a CodeMirror 6 editor with a grammar of its own, autocomplete in plain words, bracket matching and inline error marks, which added 112 kB gzipped to the 223 kB app and slowed opening the Transactions view from about 212 to about 400 ms with 3,430 rows.

**Rejected alternative:** the message shown as red text under a rule in the Rules editor, or in the Transactions view's footer, beside the tooltip.

**Rejected alternative:** monochrome rule chips, colour only where patterns are written.

**Consequence:** pattern syntax joins the frontend's few places for colour, each colour reaching 4.5:1 contrast against every background it sits on, as `src/frontend/CLAUDE.md` requires.

**Consequence:** reading a broken pattern's message takes a hover.

## One rules table for brands and categories

**Id:** 0bafaf52-5da0-4645-9c4b-3bb0a93d43d3
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decision of 2026-11-13, choosing the agent's recommendation
**See:** rules.md#brands-and-categories-follow-from-rules-not-from-labels — 8232f188-5501-4252-8d44-17b2f41076bb — as of 2026-11-13

One table `rules` holds every rule, owned by exactly one brand or one category, with a required brand allowed on a category's rule only.

**Reason:** the pattern checks, the matching SQL and the saving of rules exist once, and the maintainer prefers few tables with a per-kind check over a table per kind.

**Rejected alternative:** `brand_rules` and `category_rules`, each with simpler checks but every pattern check, the matching SQL and the saving of rules twice.

## Categories form a tree, and only leaves have rules

**Id:** 3c7999d4-e68e-4b3e-b8e0-41e8f5e938ec
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decision of 2026-11-13, against the agent's recommendation of flat categories

A category can have a parent to any depth; only a category without subcategories has rules and so transactions, and triggers refuse a rule on a category with subcategories, a subcategory under a category with rules, and a cycle.

**Reason:** the maintainer groups categories on several levels, such as Streaming › Sport streaming › Sky, and a transaction counting in exactly one leaf keeps every parent's total the sum of its children.

**Rejected alternative:** flat categories, with a parent added once figures by category need it; and a fixed depth of two, which the maintainer's three-level example exceeds.

## A brand or category is saved with its rules in one statement

**Id:** b149dad7-2ec1-4900-aa99-906af01fb51b
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decision of 2026-11-13, choosing the agent's recommendation in the mockup rounds
**See:** rules.md#the-rule-with-the-most-conditions-wins-then-the-oldest — daa68fab-5937-462f-9c6f-8ac0b1e2b064 — as of 2026-11-13

The side panel edits an item and all its rules under one Save, and the backend saves them in one statement: rules that keep their id are updated in place, new ones are added in their order, and missing ones are deleted.

**Reason:** a refused save stores nothing, and an existing rule keeps its id and so its age for ties.

**Rejected alternative:** a Save per rule beside the item's own, which crowds the panel and can store half an edit.

## Deleting refuses what would drop rules unseen

**Id:** 97af1712-ba74-49f5-86ad-37d25a0ad186
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer confirmation of 2026-11-13 of the agent's proposed defaults
**See:** rules.md#categories-form-a-tree-and-only-leaves-have-rules — 3c7999d4-e68e-4b3e-b8e0-41e8f5e938ec — as of 2026-11-13

Deleting a brand that a category's rule requires is refused with the names of those categories, and deleting a category with subcategories is refused; deleting a brand takes its own rules and logo, and deleting a leaf its rules.

**Reason:** a delete never silently drops rules the user wrote for another item.

**Rejected alternative:** deleting the rules that require a brand along with it, and a category's whole subtree along with it.

## Logos follow their brand

**Id:** 430d123a-4fbd-4d7c-9bb7-b2c99e6e547f
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer confirmation of 2026-11-13 of the agent's proposed defaults; issue #22

`logos.domain` references `brands.domain` and goes with a deleted brand, and changing a brand's domain deletes the old domain's logo in the same statement, so the next read fetches the new one.

**Reason:** brands are now changed and deleted in the frontend, so their logos follow them instead of piling up.

**Rejected alternative:** leaving a deleted brand's or old domain's logo behind, which issue #22 accepted while brands changed only by hand.

## Each brand, category and rule links to the transactions it matches

**Id:** 86e158bc-d6f2-4844-ac9f-5234b8d85379
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-11-15, after comparing three layouts in a mockup and trying the first implementation
**See:** rules.md#the-rule-with-the-most-conditions-wins-then-the-oldest — daa68fab-5937-462f-9c6f-8ac0b1e2b064 — as of 2026-11-15
**See:** apps.md#every-screen-has-an-address-and-every-move-to-another-screen-is-a-link — 80bdd506-5ada-436c-9c9b-ad23c2d7fbe9 — as of 2026-11-15

Each row of the Rules view ends with an icon link to its brand's or category's cash transactions, and in the edit panel each rule's "Matches N transactions" line links to the transactions it counts, both by filling the Transactions view's filters.
A brand's link filters its name exactly, a category's its path exactly and a folder's its path with every path below it, so each lists as many transactions as its row counts; a rule's link fills the counterparty and description filters with its patterns as currently typed and the brand filter with its required brand.
A rule's link lists every transaction its conditions match, also those a rule with more conditions takes, as its count does.

**Reason:** a rule's list then shows how broad the rule is, with the count beside it, and follows an edit before it is saved.

**Reason:** the row's icon link stays in view, as the Accounts view's Transactions action, read as one pattern across views.

**Rejected alternative:** a small icon link at the end of each rule chip in the table, which the maintainer moved into the edit panel after trying it.

**Rejected alternative:** a rule's link limited to the transactions its own brand or category was assigned, whose count can fall below the rule form's.

**Rejected alternative:** the count and the whole chip as links in the table, which add nothing on screen but click differently from the row without showing it; the icon links shown only on the hovered row.

**Consequence:** a plain click on a rule's link leaves the Rules view and with it an unsaved edit in the panel, which a Cmd-click keeps.

## Rules count no transfer side

**Id:** e28b32cf-e8b0-46bd-a1ee-2ce183247abd
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decision of 2026-11-15, looking at the real data, which reversed the agent's first choice approved with the plan
**See:** rules.md#each-brand-category-and-rule-links-to-the-transactions-it-matches — 86e158bc-d6f2-4844-ac9f-5234b8d85379 — as of 2026-11-15
**See:** apps.md#a-transfer-shows-as-one-row-when-both-its-sides-are-listed — e90e05d7-b504-4cfc-9973-d19e2b6ddda1 — as of 2026-11-15

A rule's "Matches N transactions" in the Rules editor leaves out the sides of transfers, which get no brand or category, and its link lists none of them, since a transfer side's counterparty and description texts in the Transactions view stay empty.

**Reason:** a rule's count and its link keep listing the same set, which the link builds from the rule's patterns as filters.

**Rejected alternative:** counting transfer sides, as the count counts transactions a more specific rule takes, which shows the rules that now match only transfers, such as the brand Trade Republic's rule on ING's direct debits; it stopped agreeing with the link once transfer rows lost their texts.

## Suggestions are counterparty spellings, formed in the frontend

**Id:** f4d34471-f439-485b-98bd-a049d840753d
**Type:** decision
**Status:** superseded
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-11-18 to 2026-12-07 in the planning dialogues, mockup rounds and clustering probes behind the Brands tab's suggestions
**Verification:** corroborated — on the local copy of production on 2026-12-07: 196 suggestions holding 1,899 of the 2,309 transactions without a brand, each pattern listing exactly its transactions in PostgreSQL and through the frontend's translation
**Revisit when:** adding a merchant's spellings one by one proves tedious, which is when clusters of a shared word come back
**See:** rules.md#brands-and-categories-follow-from-rules-not-from-labels — 8232f188-5501-4252-8d44-17b2f41076bb — as of 2026-12-07
**See:** rules.md#rules-count-no-transfer-side — e28b32cf-e8b0-46bd-a1ee-2ce183247abd — as of 2026-12-07
**See:** figures.md#the-start-date-bounds-what-the-frontend-lists-and-charts-never-what-is-stored — b3f30235-10b6-44eb-834e-d8193fac9465 — as of 2026-12-07
**Superseded by:** c18b235b-ba38-4532-9522-7e697037b989

The Brands tab's "Suggestions" lists one cluster per counterparty text, case ignored, that two or more cash transactions from the start date on share, outside transfers and while none of them has a brand; its pattern is the most frequent written form between `^` and `$`, the largest cluster first.
A transaction marked "probably a transfer" does not count towards the two, but joins a spelling that is a cluster without it.
`clusters()` in `src/frontend/clusters.ts` forms them from the transactions the frontend already loaded, for the Brands tab and for a transaction's panel alike.

**Reason:** a spelling's cluster makes no wrong suggestion, and the rule added from it never labels a later payment of another shop, which keeps to the maintainer's rule that in doubt a rule matches less, since a blank is found while a wrong label stays unseen.

**Reason:** a cluster's count, its link and the rule added from it take the same transactions, since neither a rule nor the Transactions view's filters look at a mark; a marked transaction founding no cluster keeps a bank debit to PayPal, waiting for the next upload, from being offered a brand.

**Reason:** the frontend holds every transaction and matches patterns through the same translation as the filters, and grouping about 2,500 transactions by text takes well under a tenth of a second.

**Rejected alternative:** also a cluster per first word that several spellings start with, such as `\mREWE\M` over 14 stores, which labels later stores at once but made about 13 of 83 clusters that name no merchant, such as `SUMUP` over 11 cafés.

**Rejected alternative:** also a cluster per word that 2 to 15 spellings share, of which about 20 of the 50 largest name no merchant, such as `PAYMENTS`; spellings joined by similar text, the only way to a match percentage, which chained four supermarkets through "SAGT DANKE"; every phrase of counterparty or description, whose largest clusters are bank words such as `VISA`; phrases splitting a spelling by its description, mostly bank text such as `Mandatsreferenz`.

**Rejected alternative:** forming clusters in the backend, an endpoint for what the frontend derives from data it holds.

**Rejected alternative:** a marked transaction in no cluster at all, under which a cluster counted one fewer than its link listed and its rule labelled.

**Consequence:** a merchant with several spellings, such as Claude's three, is several suggestions added one after the other, and a spelling seen once stays among the transactions without a brand.

## A suggestion becomes an ordinary rule of a brand

**Id:** ff652392-a68d-46c7-b89d-3b246d34a4fa
**Type:** decision
**Status:** superseded
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-12-06 and 2026-12-07 in the mockup rounds and the planning dialogue behind the Brands tab's suggestions
**See:** rules.md#suggestions-are-counterparty-spellings-formed-in-the-frontend — f4d34471-f439-485b-98bd-a049d840753d — as of 2026-12-07
**See:** rules.md#a-brand-or-category-is-saved-with-its-rules-in-one-statement — b149dad7-2ec1-4900-aa99-906af01fb51b — as of 2026-12-07
**Superseded by:** 8d0c3381-1cc6-49fa-bc86-961a6829936d

A suggestion's panel adds its pattern as one more counterparty rule: "Add to a brand…" saves a picked brand with it at once and closes the panel, and "New brand…" opens the brand panel that "New brand" opens, with that rule already among its rules, for the user to name the brand and give its domain.
Nothing is stored with the cluster: the rule stands among the brand's rules like one written by hand, the cluster leaves the suggestions because its transactions now have a brand, and removing the rule lists it again.

**Reason:** one source of labels, so a brand from a suggestion is edited, counted and linked like any other.

**Reason:** a brand needs a unique name and a domain, which its logo follows and the database checks, and the brand panel already asks for both and shows the refusals.

**Rejected alternative:** a brand or category kept on the cluster, a second source of labels beside the rules.

**Rejected alternative:** creating a brand from a name typed into the chooser, which the database refuses without a domain; a domain field in the suggestion's panel, a second brand form; every add through the brand panel, which costs a Save for each further spelling of a brand.

**Rejected alternative:** a step that states what the rule will label, with Save and Cancel, one more click for what the suggestion's count already says.

**Rejected alternative:** the panel staying open after adding, with the brand's name and a link to it, which needs a panel for a cluster that has left the list.

**Consequence:** the first spelling of a new brand takes typing its name and domain, and nothing in the panel confirms an add but the row leaving the list.

## A dismissed brand suggestion is a stored counterparty pattern

**Id:** c0496978-a0ba-4e28-b092-7e3f131d249d
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-11-18 to 2026-12-07 in the mockup rounds and planning dialogues behind dismissing suggestions, and of 2026-12-09 to 2026-12-11 in the review after their first use
**Verification:** corroborated — on the local copy of production on 2026-12-07: a dismissal of the 271-payment suggestion held across a reload, a second one in lower case stored nothing, and Undo brought back all 196 suggestions
**Revisit when:** suggestions of a shared word come back, whose patterns such as `\mREWE\M` differ from a spelling's
**See:** rules.md#brand-suggestions-are-counterparty-spellings-without-a-brand-from-one-transaction-on — c18b235b-ba38-4532-9522-7e697037b989 — as of 2026-12-11
**See:** rules.md#a-brand-suggestions-panel-adds-it-to-a-brand-at-one-click — 8d0c3381-1cc6-49fa-bc86-961a6829936d — as of 2026-12-11

"Dismiss" at the bottom of a brand suggestion's panel stores its counterparty pattern in `dismissed_brand_suggestions`, and "Undo" in a dismissed brand suggestion's panel deletes it; both close the panel, as adding a brand does.
A brand suggestion is listed under "Dismissed" while its pattern, case ignored, is stored, and under "Open" otherwise; a dismissal changes no label, and only "Undo" takes it back.
The table was named `dismissed_clusters` until 2026-12-11; the release that brings the rename runs it by hand, since the migrate step plans it as a drop and a create.

**Reason:** a brand suggestion's pattern follows the most frequent written form of its spelling, so a dismissal matched with case ignored holds while syncs and uploads add transactions and when that form changes case; a unique index on `lower(counterparty_pattern)` keeps one row per brand suggestion.

**Reason:** the maintainer wants a wrong click to lose nothing, so a dismissed brand suggestion stays findable under "Dismissed".

**Reason:** a column for a pattern leaves room for suggestions of a shared word, whose pattern is not a spelling's.

**Rejected alternative:** dismissals as rules without an owner in `rules`, which every rule match would have to skip.

**Rejected alternative:** a dismissed brand suggestion that never shows again; an "Undo" only until the panel closes, which covers a slip but no later change of mind.

**Rejected alternative:** the panel staying open after "Dismiss" with "Undo", which undoes a slip with one click but shows a brand suggestion the list no longer has; the brand search beside "Undo" in a dismissed one's panel, which would have to delete the dismissal on an add or leave a stale row.

**Rejected alternative:** deleting a dismissal once its brand suggestion's transactions get a brand, which ties every brand save to the dismissals for a case the user's own rule causes.

**Consequence:** a dismissal whose brand suggestion forms no more, after a later start date or a new transfer pairing, stays stored unseen and applies again once it forms; removing a rule written by hand that covered a dismissed brand suggestion lists it under "Dismissed" again.

## A transaction without a brand links to the suggestion that holds it

**Id:** 9089d5b6-71bc-473b-8a97-fbb80acec5e5
**Type:** decision
**Status:** superseded
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-11-18 to 2026-12-08 in the mockup rounds and the planning dialogue behind a transaction's way to its suggestion
**Verification:** corroborated — — on the local copy of production on 2026-12-08: a VISA ANTHROPIC payment's panel lists its suggestion with 11 and the supermarket's with 271, each link listing as many rows, and a payment of a dismissed cluster lists none
**See:** rules.md#suggestions-are-counterparty-spellings-formed-in-the-frontend — f4d34471-f439-485b-98bd-a049d840753d — as of 2026-12-08
**See:** rules.md#a-dismissed-brand-suggestion-is-a-stored-counterparty-pattern — c0496978-a0ba-4e28-b092-7e3f131d249d — as of 2026-12-08
**See:** apps.md#every-screen-has-an-address-and-every-move-to-another-screen-is-a-link — 80bdd506-5ada-436c-9c9b-ad23c2d7fbe9 — as of 2026-12-08
**Superseded by:** 3d44cc37-52cc-45e6-b586-870ab377914e

The panel of a cash transaction without a brand, outside transfers, ends with a section "Suggestions" that holds the suggestion of its spelling, the one cluster a transaction can be in, with its chip, its count, a link that lists its transactions and "Open the cluster", which opens the cluster's panel under the Brands tab's "Suggestions"; where no suggestion holds the transaction, the section reads "No suggestion holds this transaction."
A transaction with a brand, a side of a transfer and a depot transaction show no section, and the section adds no brand itself.
`SuggestionsSection` in `src/frontend/transactions/` finds the cluster through the same `clusters()` the Brands tab lists.

**Reason:** the maintainer manages clusters in one place, the Brands tab where their rules end up, and lets the Transactions view link to it.

**Reason:** from a transaction, a suggestion is of use only if it would give that transaction a brand, so a transaction with a brand lists none, and neither does one whose cluster is dismissed, since a dismissed cluster adds no brand until its "Undo".

**Reason:** a transaction marked "probably a transfer" lists its spelling's cluster like any other, since that cluster counts it and the rule added from it labels it; this is the agent's reading of the maintainer's rule that a marked transaction joins its spelling's cluster, approved with the plan and in the mock round.

**Rejected alternative:** setting a brand and a category in the transaction's panel, drawn in the first mockup, which the maintainer moved into the Rules view.

**Rejected alternative:** the dismissed cluster in the section, marked "Dismissed", with its way to "Undo", which tells why nothing is suggested at the cost of one more state; a hint "You dismissed this transaction's cluster." with only a link to the cluster.

**Rejected alternative:** "None while it is probably a transfer." for a marked transaction, drawn in the mockup while a marked transaction was in no cluster.

**Consequence:** the panel does not tell a dismissed spelling from one that forms no cluster; the dismissed one is found under "Dismissed".

## Brand suggestions are counterparty spellings without a brand, from one transaction on

**Id:** c18b235b-ba38-4532-9522-7e697037b989
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-11-18 to 2026-12-11 in the planning dialogues, mockup rounds and clustering probes behind the suggestions, and in the review after their first use
**Verification:** corroborated — — on the local copy of production on 2026-12-11: 535 brand suggestions, 338 of them a single transaction, hold each of the 2,241 transactions without a brand that have a counterparty exactly once
**Revisit when:** adding a merchant's spellings one by one proves tedious, which is when suggestions of a shared word come back
**See:** rules.md#brands-and-categories-follow-from-rules-not-from-labels — 8232f188-5501-4252-8d44-17b2f41076bb — as of 2026-12-11
**See:** rules.md#rules-count-no-transfer-side — e28b32cf-e8b0-46bd-a1ee-2ce183247abd — as of 2026-12-11
**See:** figures.md#the-start-date-bounds-what-the-frontend-lists-and-charts-never-what-is-stored — b3f30235-10b6-44eb-834e-d8193fac9465 — as of 2026-12-11

The Rules view's tab "Brand suggestions" lists one brand suggestion per counterparty text, case ignored, of the cash transactions from the start date on outside confirmed transfers, while none of them has a brand; a single transaction forms one, and a transaction marked "probably a transfer" counts like any other.
Its name is the most frequent written form, its pattern that form between `^` and `$`, the largest first; a transaction with an empty counterparty is in none.
`brandSuggestions()` in `src/frontend/brand-suggestions.ts` forms them from the transactions the frontend already loaded, for the tab and for a transaction's panel alike.

**Reason:** a spelling's brand suggestion makes no wrong suggestion, and the rule added from it never labels a later payment of another shop, which keeps to the maintainer's rule that in doubt a rule matches less, since a blank is found while a wrong label stays unseen.

**Reason:** the maintainer wants every transaction without a brand to reach a brand suggestion and a new brand from it, so a single transaction forms one, and a probable transfer counts like any other once Cash lists it as a regular transaction.

**Reason:** a brand suggestion's count, its link and the rule added from it take the same transactions, since neither a rule nor the Transactions view's filters look at a mark.

**Reason:** the frontend holds every transaction and matches patterns through the same translation as the filters, and grouping about 2,500 transactions by text takes well under a tenth of a second.

**Rejected alternative:** two transactions as the minimum, under which 339 spellings with 342 transactions of the local copy reached no brand; a probable transfer that joins a spelling's suggestion but founds none, which kept a bank debit to PayPal awaiting the next upload from being offered a brand.

**Rejected alternative:** also a suggestion per first word that several spellings start with, such as `\mREWE\M` over 14 stores, which labels later stores at once but made about 13 of 83 suggestions that name no merchant, such as `SUMUP` over 11 cafés; a suggestion per word that 2 to 15 spellings share, of which about 20 of the 50 largest name no merchant; spellings joined by similar text, which chained four supermarkets through "SAGT DANKE"; every phrase of counterparty or description, whose largest are bank words such as `VISA`.

**Rejected alternative:** forming brand suggestions in the backend, an endpoint for what the frontend derives from data it holds.

**Consequence:** a merchant with several spellings, such as Claude's three, is several brand suggestions added one after the other, and the maintainer's own name and a PayPal debit awaiting the next upload are suggested too, to dismiss.

## A brand suggestion's panel adds it to a brand at one click

**Id:** 8d0c3381-1cc6-49fa-bc86-961a6829936d
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-12-06 to 2026-12-11 in the mockup rounds and planning dialogues behind the suggestions, and in the review and mock round after their first use
**See:** rules.md#brand-suggestions-are-counterparty-spellings-without-a-brand-from-one-transaction-on — c18b235b-ba38-4532-9522-7e697037b989 — as of 2026-12-11
**See:** rules.md#a-brand-or-category-is-saved-with-its-rules-in-one-statement — b149dad7-2ec1-4900-aa99-906af01fb51b — as of 2026-12-11

A brand suggestion's panel shows its counterparty pattern and its accounts, its count in the head as the link to its transactions, and below them a search over the brands.
A click on a brand saves that brand with the pattern as one more counterparty rule and closes the panel; while the search holds a name no brand has, case ignored, "Create brand “…”…" opens the New brand panel with that name and the rule, and saving it opens the new brand's panel in the Brands tab.
"Dismiss" sits at the panel's bottom, in the place of a brand panel's "Delete brand".
Nothing is stored with the brand suggestion: the rule stands among the brand's rules like one written by hand, the brand suggestion leaves the list because its transactions now have a brand, and removing the rule lists it again.

**Reason:** one source of labels, so a brand from a brand suggestion is edited, counted and linked like any other.

**Reason:** the maintainer adds most brand suggestions to a brand that exists, so the search shows at once and one click adds; a new brand starts from the name typed into the search.

**Reason:** a brand needs a unique name and a domain, which its logo follows and the database checks, and the brand panel already asks for both and shows the refusals; after the save the maintainer wants to see the brand created.

**Rejected alternative:** a first step with "Add to a brand…", "New brand…" and "Dismiss", which costs a click before every add; "New brand…" opening an empty name, which the maintainer chose first.

**Rejected alternative:** creating a brand from the typed name alone, which the database refuses without a domain; a domain field in the brand suggestion's panel, a second brand form.

**Rejected alternative:** a brand or category kept on the brand suggestion, a second source of labels beside the rules; a step that states what the rule will label, with Save and Cancel.

**Consequence:** a new brand takes its name typed in the search, its domain and a Save; nothing confirms an add to an existing brand but the row leaving the list.

## A transaction's Counterparty row links to its brand suggestion

**Id:** 3d44cc37-52cc-45e6-b586-870ab377914e
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-11-18 to 2026-12-11 in the mockup rounds and planning dialogues behind a transaction's way to its suggestion, and in the review after its first use
**See:** rules.md#brand-suggestions-are-counterparty-spellings-without-a-brand-from-one-transaction-on — c18b235b-ba38-4532-9522-7e697037b989 — as of 2026-12-11
**See:** apps.md#every-screen-has-an-address-and-every-move-to-another-screen-is-a-link — 80bdd506-5ada-436c-9c9b-ad23c2d7fbe9 — as of 2026-12-11

In the panel of a cash transaction in a brand suggestion, the Counterparty row shows after the counterparty a link with the brand suggestion's count, a lightbulb for an open one and an eye-off icon for a dismissed one, that opens it in the Rules view's tab "Brand suggestions", under "Open" or "Dismissed".
A transaction with a brand, a side of a confirmed transfer and a depot transaction show no link, nor does one with an empty counterparty.
`Transactions.tsx` finds the brand suggestion through the same `brandSuggestions()` the tab lists.

**Reason:** the maintainer manages brand suggestions in one place, the tab where their rules end up, and lets every transaction without a brand link to its own.

**Reason:** a transaction is in one brand suggestion at most, its spelling's, so a section for a list held one line at most; its count and its link fit the row of the counterparty they stem from.

**Reason:** a dismissed brand suggestion is reached the same way, where "Undo" takes it back, so the panel tells a dismissed spelling from one that forms none.

**Rejected alternative:** a section "Suggestions" after the fields, with the brand suggestion's rule chip, its count and links to its transactions and its panel, the first version; a dismissed one showing in no transaction's panel.

**Rejected alternative:** setting a brand and a category in the transaction's panel, drawn in the first mockup, which the maintainer moved into the Rules view.

## A read fetches missing logos without waiting for them

**Id:** 8db41c3b-3016-4420-a7aa-4fc63b15e978
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decision of 2026-12-11 after slow saves in production, with timings of the reads there
**Verification:** corroborated — — in production on 2026-12-11 a read took 4.4 s while it waited for a brand's logo and about 1 s otherwise; locally a read right after creating a brand without a stored logo answered in 0.14 s
**See:** rules.md#logos-follow-their-brand — 430d123a-4fbd-4d7c-9bb7-b2c99e6e547f — as of 2026-12-11

`transaction.list` and `brand.list` start fetching the logos of brand domains and securities without a stored answer from Logo.dev and answer without waiting; concurrent reads share one run, and what it stores shows from the next read on.
A logo Logo.dev does not answer in time, or answers is not ready yet with status 202, is asked for again on the next read.

**Reason:** the frontend reloads every list after each save, and a read that waited for a new brand's logo took up to 5 s for the lookup and 5 s for the image, again on every later save while Logo.dev kept the logo not ready, which made creating a brand and dismissing a brand suggestion slow.

**Rejected alternative:** a saving state in the interface alone, which shows the wait but leaves it as long.

**Rejected alternative:** reloading only the lists a change touches, which makes a dismissal instant but needs a reload per list in the frontend's data layer, while a brand's save still reloads the transactions its rules label.

**Consequence:** a new brand shows its letter tile until a later read, after the next save or a page reload, brings its logo.

## Logos show without a tile, in a dark version for the dark theme

**Id:** 9496fab6-9a9e-43e7-891d-f265e186e3c8
**Type:** decision
**Type:** constraint
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decision of 2026-12-11 in a design conversation, after a mockup of every stored logo in both themes
**Verification:** corroborated — locally on 2026-12-11: Logo.dev's theme=dark changed exactly the seven dark marks on a transparent background (Apple twice, Adidas, OpenAI, Sparkasse, Espresso House, Take-Two) and returned the other 39 logos unchanged
**Revisit when:** Logo.dev drops or changes its theme parameter, or a logo shows wrong in one theme
**See:** rules.md#logos-follow-their-brand — 430d123a-4fbd-4d7c-9bb7-b2c99e6e547f — as of 2026-12-11
**See:** rules.md#a-read-fetches-missing-logos-without-waiting-for-them — 8db41c3b-3016-4420-a7aa-4fc63b15e978 — as of 2026-12-11

The frontend draws a logo as its image alone, without the white backdrop, rounded corners and shadow it had, and the backend stores each logo twice: Logo.dev's PNG for a light background in `image` and the same download with `theme=dark` in `dark_image`, which the frontend shows while the system theme is dark.
A check requires both images or neither, and a bank's own `logo.png` carries any backdrop it needs in the file, as Deutsche Bank's white tile does.

**Reason:** the backdrop showed as a thin white line around a logo with transparent rounded corners in the dark theme, such as Landesmusikrat Niedersachsen's, and the shadow drew a grey-edged white square around a logo with a transparent background in the light theme, such as Apple's.

**Rejected alternative:** removing the tile only, in the stylesheet alone, which leaves the dark marks on a transparent background (Apple, Adidas, OpenAI, Take-Two, Sparkasse's brand logo, Espresso House) nearly invisible in the dark theme.

**Rejected alternative:** a `dark_image` that may be missing, with code that fetches it later for logos stored before it, which needs no step at release but keeps that catch-up code for good.

**Consequence:** the logos stored before `dark_image` violate the check, so the release that brings it needs `delete from logos` in production, before the rollout or once the migrate step stops on validating the check; the next read fetches every logo again in both versions.
Logos with an opaque background show it as delivered, as a square, so some appear as white or coloured squares in the dark theme.

## A category carries an optional Lucide icon of its own

**Id:** 363c89f0-cad8-461f-bf62-c3ffd04764c8
**Type:** decision
**Status:** superseded
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-12-11 in a planning Q&A and three mockup rounds in the mock mode
**Verification:** corroborated — in the mock mode on 2026-12-11: the icon showed in the Categories tab, the category panel head, the Category column and the transaction panel's Category field, and a category without one lined up after an empty slot
**See:** rules.md#categories-form-a-tree-and-only-leaves-have-rules — 3c7999d4-e68e-4b3e-b8e0-41e8f5e938ec — as of 2026-12-11
**See:** rules.md#logos-show-without-a-tile-in-a-dark-version-for-the-dark-theme — 9496fab6-9a9e-43e7-891d-f265e186e3c8 — as of 2026-12-11
**Superseded by:** 8a9c561e-848b-4888-9d79-a1a9d7963b16

A category may carry one icon of `lucide-react`, the icon set the frontend draws its interface with, chosen in the category panel by searching the icons' English names; an empty search lists every icon to browse.
The icon shows before the category's name wherever the name shows: the Categories tab, the category panel head, the Transactions view's Category column and the transaction panel's Category field.
A category without an icon shows an empty slot as wide as one, so the names line up, and a subcategory never shows its parent's icon.

**Reason:** a category is recognised at a glance as a brand is by its logo, and Lucide's icons are monochrome and in the interface's line style, so the frontend stays monochrome without an exception.

**Reason:** nothing shows that the user did not choose, and categories without an icon stay valid.

**Rejected alternative:** emoji, which need almost no picker code but are coloured and drawn differently by each operating system.

**Rejected alternative:** an uploaded image per category, which needs upload, storage and a dark-theme variant as brand logos do.

**Rejected alternative:** a fixed selection of about 40 icons, which needs a code change for every icon outside it.

**Rejected alternative:** the nearest ancestor's icon for a category without one, which hides whether an icon was chosen; and a placeholder icon, which the frontend's rule against stand-in icons in table cells forbids.

**Rejected alternative:** a prompt instead of the grid until the user types, which the maintainer first chose and then reversed; it opens a category panel faster than rendering all 2,181 icons, about 170–200 ms in the mock mode, but allows no browsing.

**Consequence:** the search knows only English icon names, so `food` or `Lebensmittel` finds nothing; Lucide's search tags would need a second package.

**Consequence:** the Transactions view shows a transaction's leaf category, so only a leaf's own icon appears there.

## A category shows its own Lucide icon, or else its nearest ancestor's

**Id:** 8a9c561e-848b-4888-9d79-a1a9d7963b16
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-12-11 in a planning Q&A, three mockup rounds in the mock mode and a change request after the implementation
**Verification:** corroborated — in the mock mode on 2026-12-11: Eating out, Rent, Netflix and the other subcategories showed their parent's icon in the Categories tab, the category panel head, the Category column and the transaction panel's Category field, a picked icon replaced the inherited one, and a category without an own or inherited icon lined up after an empty slot
**See:** rules.md#categories-form-a-tree-and-only-leaves-have-rules — 3c7999d4-e68e-4b3e-b8e0-41e8f5e938ec — as of 2026-12-11
**See:** rules.md#logos-show-without-a-tile-in-a-dark-version-for-the-dark-theme — 9496fab6-9a9e-43e7-891d-f265e186e3c8 — as of 2026-12-11

A category may carry one icon of `lucide-react`, the icon set the frontend draws its interface with, chosen in the category panel by searching the icons' English names; an empty search lists every icon to browse.
A category without an icon of its own shows the icon of its nearest ancestor that has one, so `Abos › Streaming › Netflix` shows `Abos`'s icon until it gets its own.
The resolved icon shows before the category's name wherever the name shows: the Categories tab, the category panel head, the Transactions view's Category column and the transaction panel's Category field, an inherited icon looking the same as a chosen one there; only the category panel's Icon field shows an inherited icon faint and without the remove button.
A category with neither an own nor an inherited icon shows an empty slot as wide as one, so the names line up.

**Reason:** a category is recognised at a glance as a brand is by its logo, and Lucide's icons are monochrome and in the interface's line style, so the frontend stays monochrome without an exception.

**Reason:** an icon on a parent reaches all its subcategories, so the Transactions view, which shows a transaction's leaf category, shows icons without one picked per leaf.

**Rejected alternative:** an own icon only, chosen first and reversed after the implementation, which left most leaves, and so most Category cells, without an icon.

**Rejected alternative:** inherited icons faint in all four places, which always tells them from chosen ones but mixes faint and full icons in the Transactions view.

**Rejected alternative:** emoji, which need almost no picker code but are coloured and drawn differently by each operating system.

**Rejected alternative:** an uploaded image per category, which needs upload, storage and a dark-theme variant as brand logos do.

**Rejected alternative:** a fixed selection of about 40 icons, which needs a code change for every icon outside it.

**Rejected alternative:** a placeholder icon for a category without one, which the frontend's rule against stand-in icons in table cells forbids.

**Rejected alternative:** a prompt instead of the grid until the user types, which the maintainer first chose and then reversed; it opens a category panel faster than rendering all 2,181 icons, about 170–200 ms in the mock mode, but allows no browsing.

**Consequence:** outside the category panel, an inherited icon cannot be told from a chosen one.

**Consequence:** the search knows only English icon names, so `food` or `Lebensmittel` finds nothing; Lucide's search tags would need a second package.

## A category set by hand wins over the rules

**Id:** 805915ea-05d8-4615-b528-c0e64772accf
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-12-13 in a planning dialogue and its mock rounds, with the precedence stated in an earlier planning dialogue of 2026-11-15
**See:** rules.md#brands-and-categories-follow-from-rules-not-from-labels — 8232f188-5501-4252-8d44-17b2f41076bb — as of 2026-12-13
**See:** rules.md#the-rule-with-the-most-conditions-wins-then-the-oldest — daa68fab-5937-462f-9c6f-8ac0b1e2b064 — as of 2026-12-13
**See:** rules.md#a-transactions-counterparty-row-links-to-its-brand-suggestion — 3d44cc37-52cc-45e6-b586-870ab377914e — as of 2026-12-13
**See:** rules.md#a-splits-category-follows-the-transactions-rules-unless-set-by-hand-and-a-category-set-by-hand-moves-with-the-rest — 216bad68-8e95-4d17-9863-2bc9e949521c — as of 2026-12-13

The user sets a cash transaction's category by hand in its panel, and it gives the transaction's category whatever the rules match, also against a rule added later; choosing "By rules" hands the transaction back to the rules.
Only a category without subcategories can be set, as only such a category has rules, and a transfer side shows none, also one set before it was paired, until it is unpinned.
`listTransactions` serves the category set by hand, else the rules', as the one `categoryId`, which an unsplit transaction counts in for the Cash flow, the Rules view's counts and the Transactions view; a split transaction's splits count in their own categories instead.
Brands still follow from rules alone.

**Reason:** some transactions, such as money sent to a friend who paid for a dinner, a coffee or a holiday, carry no text a rule could tell apart, while rules keep labelling the rest of the history at once.

**Reason:** a category set on one transaction is the user's deliberate choice for it, so no rule overrides it.

**Rejected alternative:** more rules for such transactions, which have no text to tell them apart.

**Consequence:** labels per transaction, rejected on 2026-11-13 in favour of rules alone, now exist for categories beside the rules, and the category, unlike the brand, is set in a transaction's panel.

**Consequence:** while a category is set by hand, the panel does not show which category the rules would give.

## Each rule is tried on every transaction in turn, since PostgreSQL keeps only 32 compiled patterns

**Id:** 1f57e525-02c3-458d-9e10-e192e8fcb124
**Type:** workaround
**Type:** constraint
**Status:** active
**Evidence:** inferred
**Source:** the agent's measurements of 2026-12-13 on the local production copy, after the maintainer found a saved category or note taking seconds to show; recorded at the maintainer's request
**Verification:** corroborated — on 2026-12-13: 32 counterparty patterns matched against every cash transaction took 148 ms and 33 took 1,567 ms; transaction.list fell from 2.2 s to about 0.25 s with byte-identical output
**Revisit when:** a PostgreSQL major upgrade changes how many compiled patterns a backend keeps, or the transaction list's query is rewritten
**See:** rules.md#rules-match-in-postgresql-and-the-frontend-reads-their-dialect-through-a-translation — 45904d9b-c90f-430b-bcfb-7ed7377067b5 — as of 2026-12-13

`matchingRules` in `src/backend/rules.ts` takes the rules as the outer side and tries each one on every cash transaction through `cross join lateral (… offset 0)`, then keeps each transaction's winning rule with `distinct on`; `listTransactions` matches the category rules against `branded`, a materialized step holding each cash transaction with its brand.
Both look removable but carry the speed: without `offset 0` the planner pulls the lateral subquery up into a plain join and walks the transactions outside, and without `materialized` it takes the brand step for one row and joins it anew for every category rule.

**Reason:** PostgreSQL keeps a backend's compiled regular expressions in a small cache, which these measurements put at 32 patterns; with more rules than that, trying every rule on one transaction at a time recompiled nearly every pattern for every test, 0.7 ms per transaction with 52 brand rules, while one pattern over all transactions compiles once.

**Rejected alternative:** the previous form, a lateral subquery per transaction ordering its matching rules with `limit 1`, which took 2.2 s for about 4,000 cash transactions once the brand rules passed 32.

**Rejected alternative:** a plain `cross join lateral` without `offset 0`, which the planner turned back into the slow order (1.8 s), and the brand step joined inside the category rules' subquery, which the planner looped over per transaction and rule (4.4 s).

**Consequence:** the transaction list's time grows with rules times transactions, but each pattern compiles once however many rules there are.

## A split's category follows the transaction's rules unless set by hand, and a category set by hand moves with the rest

**Id:** 216bad68-8e95-4d17-9863-2bc9e949521c
**Type:** decision
**Status:** active
**Evidence:** confirmed
**Source:** maintainer decisions of 2026-12-13 in a planning dialogue
**Verification:** corroborated — on 2026-12-13 on the local copy of production: splitting EDEKA's −51,02 € off −10,00 € into Sky left −41,02 € in Lebensmittel by rules and moved 10,00 € between their Cash flow rows
**See:** transactions.md#a-transactions-splits-divide-its-amount-by-category-in-a-table-of-their-own — 4c8a1f17-200c-4e32-9bfb-b23fbe2a28b3 — as of 2026-12-13
**See:** rules.md#a-category-set-by-hand-wins-over-the-rules — 805915ea-05d8-4615-b528-c0e64772accf — as of 2026-12-13
**See:** rules.md#categories-form-a-tree-and-only-leaves-have-rules — 3c7999d4-e68e-4b3e-b8e0-41e8f5e938ec — as of 2026-12-13

A split without a category set by hand takes the category the transaction's rules give; one set by hand on it wins, as on an unsplit transaction.
Splitting a transaction whose category is set by hand moves that category to its first split, and undoing the split moves the first split's back.
The frontend's `booked` in `figures.ts` turns each listed cash transaction into one entry, or one per split, with the category it counts in, and the Cash flow view and the Rules view's category counts read only these entries, counting a transaction once per category.

**Reason:** rules stay the main way to categorise and setting by hand stays for the exceptions, so splitting a present off a receipt takes one choice.

**Reason:** neither splitting nor undoing changes a category the user chose, since the first split is the transaction's rest.

**Rejected alternative:** an untouched split under No category, which needs a choice on every split; a category required on every split before saving.

**Rejected alternative:** splitting dropping the transaction's category set by hand, so the first split and later the undone transaction fall back to the rules.

**Consequence:** a rule added or changed for a counterparty changes every untouched split of its transactions.
