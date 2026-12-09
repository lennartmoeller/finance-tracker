import { ibanIn } from "../../account-number.ts";
import type { BankExtraction } from "../../bank.ts";
import {
  cents,
  centsQuotient,
  decimalProduct,
  decimalSum,
  negated,
} from "../../decimal.ts";
import { depotFields } from "../../depot.ts";
import { extraction } from "../../raw-transactions.ts";
import bank from "./bank.ts";
import { rawTransactionV1, type RawTransactionV1 } from "./shapes.ts";

function booking(data: RawTransactionV1) {
  return {
    // The CSV's date column holds the UTC date, a day early for a transaction just after midnight in Berlin.
    date: Temporal.Instant.from(data.datetime)
      .toZonedDateTimeISO("Europe/Berlin")
      .toPlainDate()
      .toString(),
    amount: decimalSum([data.amount, data.fee, data.tax]),
    description: data.description || null,
  };
}

export default {
  ...bank,
  securityNameRank: 30,
  extractions: {
    cash: {
      1: extraction(rawTransactionV1, (data) => {
        // An IPO allotment books its shares without an amount, because the subscription's pre-payment and refund moved the cash.
        if (data.amount === "") return { identity: data.transaction_id };
        const { date, amount, description } = booking(data);
        return {
          identity: data.transaction_id,
          cash: {
            date,
            amount: cents(amount),
            currency: data.currency,
            counterparty: data.counterparty_name || null,
            // Before June 2026 Trade Republic wrote the other account's IBAN only into the description, as in "Direct Debit Top up with DE…".
            counterpartyIban:
              ibanIn(data.counterparty_iban) ?? ibanIn(data.description),
            description,
          },
        };
      }),
    },
    depot: {
      1: extraction(rawTransactionV1, (data) => {
        // An IPO subscription pre-pays cash for shares Trade Republic allots later, so the depot holds nothing yet.
        if (data.type === "IPO_SUBSCRIPTION")
          return { identity: data.transaction_id };
        const { date, amount, description } = booking(data);
        const trade = data.type === "BUY" || data.type === "SELL";
        // An IPO allotment's shares cost their price times their number, which is what the subscription kept of its pre-payment.
        const paid =
          data.amount === ""
            ? centsQuotient(decimalProduct(data.shares, data.price), "1")
            : negated(amount);
        return {
          identity: data.transaction_id,
          depot: {
            date,
            isin: data.symbol,
            securityName: data.name,
            ...depotFields(trade ? "trade" : "distribution", data.shares, {
              amount: trade ? paid : amount,
              currency: data.currency,
            }),
            description,
          },
        };
      }),
    },
  },
} satisfies BankExtraction;
