import { oc } from "@orpc/contract";
import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from "@simplewebauthn/browser";
import { z } from "zod";
import { decimal } from "./decimal.ts";
import { minPasswordLength } from "./password.ts";

const accountType = z.enum(["cash", "depot"]);

export const currency = z.string().regex(/^[A-Z]{3}$/);

const account = z.object({
  id: z.int(),
  name: z
    .string()
    .trim()
    .min(1, "Name the account.")
    .max(40, "Use at most 40 characters."),
  bank: z.string(),
  type: accountType,
  number: z.string(),
  lastSyncedAt: z.date().nullable(),
  startBalance: decimal.nullable(),
  closed: z.boolean(),
});

export type Account = z.infer<typeof account>;

const syncInput = z.object({
  accountId: z.int(),
  shapeVersion: z.int().positive(),
  rawTransactions: z.array(z.unknown()),
});

export type SyncInput = z.infer<typeof syncInput>;

const logoUrls = z.object({ light: z.string(), dark: z.string() });

export type LogoUrls = z.infer<typeof logoUrls>;

const cashTransaction = z.object({
  date: z.iso.date(),
  amount: decimal,
  currency,
  counterparty: z.string().nullable(),
  counterpartyIban: z.string().nullable(),
  description: z.string().nullable(),
});

export type CashTransaction = z.infer<typeof cashTransaction>;

const depotTransaction = z.object({
  date: z.iso.date(),
  isin: z.string(),
  securityName: z.string(),
  securityLogo: logoUrls.nullable(),
  type: z.enum(["trade", "reinvestment", "fee", "tax", "distribution"]),
  quantity: decimal.nullable(),
  amount: decimal.nullable(),
  currency: currency.nullable(),
  description: z.string().nullable(),
});

export type DepotTransaction = z.infer<typeof depotTransaction>;

const note = z.string().trim().min(1).nullable();

// A split's category is the one set by hand, or null where the transaction's rules give it.
const split = z.object({
  amount: decimal,
  categoryId: z.int().nullable(),
  note,
});

export type Split = z.infer<typeof split>;

const annotation = z.object({
  categoryId: z.int().nullable(),
  note,
  splits: z.array(split),
});

export type Annotation = z.infer<typeof annotation>;

const transaction = z.object({
  id: z.int(),
  accountId: z.int(),
  cash: cashTransaction.nullable(),
  depot: depotTransaction.nullable(),
  transferPartnerId: z.int().nullable(),
  transferProof: z
    .object({
      kind: z.enum(["pinned", "row", "iban", "bank"]),
      by: z.int().nullable(),
    })
    .nullable(),
  noTransfer: z.boolean(),
  probableTransfer: z
    .object({ partnerId: z.int().nullable(), bank: z.string().nullable() })
    .nullable(),
  brandId: z.int().nullable(),
  categoryId: z.int().nullable(),
  annotation: annotation.nullable(),
});

export type Transaction = z.infer<typeof transaction>;

const transactionIds = z.object({ ids: z.array(z.int()).min(1) });

const rule = z.object({
  id: z.int(),
  requiredBrandId: z.int().nullable(),
  counterpartyPattern: z.string().nullable(),
  descriptionPattern: z.string().nullable(),
});

export type Rule = z.infer<typeof rule>;

const ruleInput = rule.partial({ id: true });

export type RuleInput = z.infer<typeof ruleInput>;

const newRules = z.array(rule.omit({ id: true }));
const changedRules = z.array(ruleInput);

const brand = z.object({
  id: z.int(),
  name: z.string().trim(),
  domain: z.string(),
  logo: logoUrls.nullable(),
  rules: z.array(rule),
});

export type Brand = z.infer<typeof brand>;

const category = z.object({
  id: z.int(),
  parentId: z.int().nullable(),
  name: z.string().trim(),
  icon: z
    .string()
    .regex(/^[A-Z][A-Za-z0-9]*$/)
    .nullable(),
  rules: z.array(rule),
});

export type Category = z.infer<typeof category>;

const dismissedBrandSuggestion = z.object({ counterpartyPattern: z.string() });

export type DismissedBrandSuggestion = z.infer<typeof dismissedBrandSuggestion>;

const price = z.object({
  isin: z.string(),
  date: z.iso.date(),
  price: decimal,
});

export type Price = z.infer<typeof price>;

const settings = z.object({ transactionsStart: z.iso.date().nullable() });

export type Settings = z.infer<typeof settings>;

const newPassword = z.object({ password: z.string().min(minPasswordLength) });
const currentPassword = z.object({ currentPassword: z.string() });

export const contract = {
  session: {
    create: oc.input(z.object({ password: z.string() })),
    requestPasskey: oc.output(
      z.custom<PublicKeyCredentialRequestOptionsJSON>(),
    ),
    createByPasskey: oc.input(z.custom<AuthenticationResponseJSON>()),
    remove: oc,
  },
  password: {
    create: oc.input(newPassword),
    check: oc.input(currentPassword),
    update: oc.input(newPassword.extend(currentPassword.shape)),
  },
  passkey: {
    exists: oc.output(z.boolean()),
    requestCreation: oc
      .input(currentPassword)
      .output(z.custom<PublicKeyCredentialCreationOptionsJSON>()),
    create: oc.input(z.custom<RegistrationResponseJSON>()),
    remove: oc.input(currentPassword),
  },
  account: {
    create: oc
      .input(account.pick({ name: true, bank: true, type: true, number: true }))
      .output(account),
    list: oc.output(z.array(account)),
    update: oc.input(
      account.pick({ id: true, name: true, startBalance: true, closed: true }),
    ),
    remove: oc.input(account.pick({ id: true })),
  },
  sync: oc
    .input(syncInput)
    .output(z.object({ imported: z.int(), skipped: z.int() })),
  transaction: {
    list: oc.output(z.array(transaction)),
    annotate: oc.input(annotation.extend({ id: z.int() })),
  },
  transfer: {
    pin: oc.input(z.object({ id: z.int(), partnerId: z.int() })),
    exclude: oc.input(transactionIds),
    release: oc.input(transactionIds),
  },
  brand: {
    list: oc.output(z.array(brand)),
    create: oc
      .input(
        brand.pick({ name: true, domain: true }).extend({ rules: newRules }),
      )
      .output(brand.pick({ id: true })),
    update: oc.input(
      brand
        .pick({ id: true, name: true, domain: true })
        .extend({ rules: changedRules }),
    ),
    remove: oc.input(brand.pick({ id: true })),
  },
  category: {
    list: oc.output(z.array(category)),
    create: oc.input(
      category
        .pick({ parentId: true, name: true, icon: true })
        .extend({ rules: newRules }),
    ),
    update: oc.input(
      category
        .pick({ id: true, parentId: true, name: true, icon: true })
        .extend({ rules: changedRules }),
    ),
    remove: oc.input(category.pick({ id: true })),
  },
  dismissedBrandSuggestion: {
    list: oc.output(z.array(dismissedBrandSuggestion)),
    create: oc.input(dismissedBrandSuggestion),
    remove: oc.input(dismissedBrandSuggestion),
  },
  price: {
    fill: oc.output(z.object({ stored: z.int() })),
    list: oc.output(z.array(price)),
  },
  settings: {
    get: oc.output(settings),
    update: oc.input(settings),
  },
};
