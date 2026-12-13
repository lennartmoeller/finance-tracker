# Rules

```mermaid
sequenceDiagram
  participant FE as Frontend
  participant BE as Backend
  participant DB as PostgreSQL
  FE->>BE: brand or category create, update or remove, a brand also with a brand suggestion's pattern as one more rule
  BE->>DB: Save the brand or category with its whole rule list in one statement
  DB-->>BE: Saved, or refused by a constraint or trigger
  BE-->>FE: A created brand's id, nothing otherwise, or the refusal's message as an API error
  FE->>BE: dismissedBrandSuggestion create or remove, with a brand suggestion's pattern
  BE->>DB: Store the pattern, or delete it with case ignored
  FE->>BE: transaction.annotate, with a cash transaction's category set by hand or none, its note and its splits
  BE->>DB: Store, change or delete the transaction's annotation and replace its splits
  DB-->>BE: Saved, or refused where the splits do not add up to the amount
  FE->>BE: transaction.list, brand.list, category.list, dismissedBrandSuggestion.list
  BE->>DB: Match each cash transaction's counterparty and description against the rules
  Note over DB: Brand: the matching brand rule with the most conditions, then the oldest<br/>Category: the one set by hand, else the same among the category rules, given that brand<br/>A split's category: the one set by hand on it, else the transaction's by the rules
  DB-->>BE: Each cash transaction's brand and category
  BE->>BE: Pair the transfers between accounts by the user's pins and the banks' proofs, mark the probable ones, and clear both sides of a transfer of their brand and category
  BE-->>FE: The transactions with their brand and category ids and their splits, or their transfer partner's id and proof, the brands and categories with their rules, the dismissed patterns
  Note over FE: Reads the same patterns through a translation into JavaScript's dialect<br/>to filter the transactions and to count a draft rule's matches from the start date on outside transfers before saving
  Note over FE: Groups the cash transactions from the start date on outside transfers by counterparty, case ignored,<br/>into brand suggestions: each spelling of one or more transactions while none has a brand, with the pattern that lists exactly them,<br/>listed as dismissed where that pattern is dismissed with case ignored, and as open otherwise,<br/>in the Brand suggestions tab and in the Counterparty row of each transaction it holds
```

The frontend reloads its data after each saved change, so a change applies to every transaction at once.
