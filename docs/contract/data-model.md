# Data model

```mermaid
erDiagram
  accounts ||--o{ transactions : "holds"
  transactions ||--o| cash_transactions : "extracts to"
  transactions ||--o| depot_transactions : "extracts to"
  securities ||--o{ depot_transactions : "appears in"
  securities ||--o{ prices : "priced by"
  securities |o--o| logos : "pictured by ISIN"
  brands |o--o| logos : "pictured by domain"
  brands |o--o{ rules : "owns"
  categories |o--o{ rules : "owns"
  categories |o--o{ categories : "parent of"
  brands |o--o{ rules : "required by"
  rules |o..o{ cash_transactions : "assign a brand and a category by matching"
  transactions |o..o| transactions : "transfers with, by a proof the banks wrote or a pin"
  transactions ||--o| transfer_corrections : "corrected by"
  transfer_corrections |o--o| transactions : "pinned to"
  transactions ||--o| annotations : "annotated by"
  categories |o--o{ annotations : "set by hand in"
  transactions ||--o{ splits : "split into"
  categories |o--o{ splits : "set by hand in"

  accounts {
    integer id PK
    text name "unique per bank"
    text bank
    text type "cash or depot"
    text number "unique per bank"
    timestamptz last_synced_at "optional"
    numeric start_balance "optional: a cash account's balance before its first stored transaction"
    boolean closed "set once the account is closed at its bank"
  }
  transactions {
    integer id PK
    integer account_id FK
    integer shape_version
    text identity "unique per account"
    jsonb data "the raw transaction"
  }
  cash_transactions {
    integer transaction_id PK, FK
    date date
    numeric amount
    text currency
    text counterparty "optional"
    text counterparty_iban "optional: a German IBAN, where the bank exports one"
    text description "optional"
  }
  transfer_corrections {
    integer transaction_id PK, FK
    integer partner_id FK "unique, optional: the pinned partner, none for no transfer"
  }
  annotations {
    integer transaction_id PK, FK
    integer category_id FK "optional: the category set by hand, which wins over the rules"
    text note "optional: the user's own text"
  }
  splits {
    integer id PK "order: the first holds the rest of the amount"
    integer transaction_id FK
    numeric amount "two or more splits add up to the transaction's amount"
    integer category_id FK "optional: the category set by hand, else the transaction's by the rules"
    text note "optional: the user's own text"
  }
  depot_transactions {
    integer transaction_id PK, FK
    date date
    text isin FK
    text type "trade, reinvestment, fee, tax or distribution"
    numeric quantity "optional, by type"
    numeric amount "optional, by type"
    text currency "optional, with amount"
    text description "optional"
  }
  securities {
    text isin PK
    text name
    text named_by "the bank whose name it holds"
  }
  prices {
    text isin PK, FK
    date date PK "a trading day"
    numeric price "in EUR"
  }
  brands {
    integer id PK
    text name "unique"
    text domain "unique"
  }
  categories {
    integer id PK
    integer parent_id FK "optional"
    text name "unique per parent"
    text icon "optional: the name of an icon of lucide-react"
  }
  rules {
    integer id PK "creation order"
    integer brand_id FK "optional: the owning brand, or"
    integer category_id FK "optional: the owning category"
    integer required_brand_id FK "optional, on a category's rule only"
    text counterparty_pattern "optional"
    text description_pattern "optional"
  }
  dismissed_brand_suggestions {
    text counterparty_pattern "unique with case ignored: a dismissed brand suggestion's pattern"
  }
  logos {
    integer id PK
    text domain FK "optional, unique, instead of an isin"
    text isin FK "optional, unique, instead of a domain"
    bytea image "optional: a 256-pixel PNG for a light background"
    bytea dark_image "optional, together with image: the same for a dark background"
  }
  settings {
    boolean id PK "true: the installation's one row"
    date transactions_start "optional: the day the frontend's lists, rule counts and charts begin"
  }
  password {
    boolean id PK "true: the one password, no row before the setup"
    bytea salt
    bytea hash "Argon2id"
  }
  passkey {
    boolean id PK "true: the one passkey, no row without one"
    text credential_id
    bytea public_key
  }
  sessions {
    bytea token_hash PK "SHA-256 of the cookie's token"
    timestamptz last_used_at "ends the session after 30 days"
  }
```

Every column is required unless the diagram marks it optional.
A dotted line has no foreign key: the backend matches the rows when it reads them.
The [schema](../../src/backend/schema.sql) holds the constraints and triggers, and the migrate step brings the database to it before the backend starts, as [Hosting](./hosting.md) shows.
