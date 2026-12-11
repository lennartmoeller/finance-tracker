# Logos

```mermaid
sequenceDiagram
  participant FE as Frontend
  participant BE as Backend
  participant LD as Logo.dev
  FE->>BE: transaction.list, brand.list
  BE-->>FE: The transactions and brands with the logo path of each security and brand whose PNG is stored
  par Without the read waiting
    BE->>LD: The logo of each brand domain and security ISIN without a stored answer
    LD-->>BE: A PNG, no logo known, or none yet
    BE->>BE: Store a PNG or a known absence
  end
  FE->>BE: GET /logos/<id>
  BE-->>FE: The stored PNG
```

A logo fetched behind a read shows from the next read on, and one Logo.dev has not ready yet is asked for again on the next read.
Deleting a brand or changing its domain deletes its stored logo, so the next read fetches the new domain's.
