# Prices

```mermaid
sequenceDiagram
  participant Caller as CronJob or user
  participant BE as Backend
  participant LSX as LS Exchange's site, ls-x.de
  participant FE as Frontend
  Caller->>BE: price.fill
  BE->>BE: Find the holding spans, the days the depots held each security, in the depot transactions
  loop each held security
    BE->>LSX: Search the security's instrument by its ISIN
    BE->>LSX: Request the instrument's daily series on LS Exchange
    LSX-->>BE: JSON with one price per trading day
    BE->>BE: Store the finished days its spans lack, up to yesterday
  end
  BE-->>Caller: How many prices were stored
  FE->>BE: price.list
  BE-->>FE: Every stored price
```
