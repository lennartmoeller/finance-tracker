# Logos

```mermaid
sequenceDiagram
  participant FE as Frontend
  participant BE as Backend
  participant LD as Logo.dev
  FE->>BE: transaction.list, brand.list
  BE-->>FE: The transactions and brands with the light and dark logo path of each security and brand whose PNGs are stored
  par Without the read waiting
    BE->>LD: The logo of each brand domain and security ISIN without a stored answer
    LD-->>BE: A PNG for a light and one for a dark background, no logo known, or none yet
    BE->>BE: Store both PNGs or a known absence
  end
  FE->>BE: GET /logos/<id>, or /logos/<id>/dark in the dark theme
  BE-->>FE: The stored PNG
```

A logo fetched behind a read shows from the next read on, and one Logo.dev has not ready yet is asked for again on the next read.
Deleting a brand or changing its domain deletes its stored logo, so the next read fetches the new domain's.
