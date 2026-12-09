import { currency } from "../../contract.ts";
import { decimal } from "../../decimal.ts";
import { z } from "zod";

export const rawTransactionV1 = z
  .strictObject({
    datetime: z.iso.datetime(),
    date: z.iso.date(),
    account_type: z.string(),
    category: z.string(),
    type: z.string(),
    asset_class: z.string(),
    name: z.string(),
    symbol: z.string(),
    shares: z.string(),
    price: z.string(),
    amount: decimal.or(z.literal("")),
    fee: decimal.or(z.literal("")),
    tax: decimal.or(z.literal("")),
    currency,
    original_amount: z.string(),
    original_currency: z.string(),
    fx_rate: z.string(),
    description: z.string(),
    transaction_id: z.uuid(),
    counterparty_name: z.string(),
    counterparty_iban: z.string(),
    payment_reference: z.string(),
    mcc_code: z.string(),
  })
  .refine(
    ({ type, symbol, shares }) =>
      (symbol === "" && shares === "") ||
      ["BUY", "SELL", "DIVIDEND", "STOCKPERK", "IPO_SUBSCRIPTION"].includes(
        type,
      ),
    { path: ["type"] },
  )
  .refine(
    ({ type, amount, shares, price }) =>
      amount !== "" ||
      (type === "BUY" &&
        decimal.safeParse(shares).success &&
        decimal.safeParse(price).success),
    { path: ["amount"] },
  );

export type RawTransactionV1 = z.infer<typeof rawTransactionV1>;

export const headerV1 = Object.keys(rawTransactionV1.shape);
