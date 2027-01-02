import { useEffect, useMemo, useState } from "react";
import { ORPCError } from "@orpc/client";
import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from "@simplewebauthn/browser";
import type {
  DismissedBrandSuggestion,
  Rule,
  RuleInput,
  Transaction,
} from "@finance-tracker/shared/contract";
import { App, type Api, type Data, type PasskeyPrompts } from "../App.tsx";
import {
  deutscheBankShares,
  fakeData,
  matchTransactions,
} from "./fake-data.ts";
import "./mock.css";

const data = fakeData();
const fiveTimes = {
  ...data,
  transactions: data.transactions.flatMap((transaction) =>
    [0, 1, 2, 3, 4].map((copy) => ({
      ...transaction,
      id: transaction.id + copy * 100_000,
    })),
  ),
};

const dataStates = {
  normal: ["Normal", () => Promise.resolve(data)],
  fiveTimes: ["5× transactions", () => Promise.resolve(fiveTimes)],
  loading: ["Loading", () => new Promise<Data>(() => undefined)],
  error: ["Error", () => Promise.reject(new Error("Can't reach the backend."))],
  noAccounts: [
    "No accounts",
    () =>
      Promise.resolve({ ...data, accounts: [], transactions: [], prices: [] }),
  ],
  noTransactions: [
    "No transactions",
    () => Promise.resolve({ ...data, transactions: [] }),
  ],
  missingPrice: [
    "Missing price",
    () =>
      Promise.resolve({
        ...data,
        prices: data.prices.filter(({ isin }) => isin !== deutscheBankShares),
      }),
  ],
  noBrandsOrCategories: [
    "No brands or categories",
    () =>
      Promise.resolve(
        matchTransactions({ ...data, brands: [], categories: [] }),
      ),
  ],
  startDate: [
    "Start date",
    () =>
      Promise.resolve({
        ...data,
        settings: {
          transactionsStart: `${String(new Date().getFullYear() - 1)}-01-01`,
        },
      }),
  ],
  rejectedSave: ["Rejected save", () => Promise.resolve(data)],
  uninitialized: ["Not initialized", () => Promise.resolve(data)],
  rejectedToken: ["Rejected API token", () => Promise.resolve(data)],
  signedOut: ["Signed out", () => Promise.resolve(data)],
  wrongPassword: ["Wrong password", () => Promise.resolve(data)],
  noPasskey: [
    "No passkey",
    () => Promise.resolve({ ...data, hasPasskey: false }),
  ],
} satisfies Record<string, [string, () => Promise<Data>]>;

const nextId = (items: { id: number }[]) =>
  Math.max(0, ...items.map(({ id }) => id)) + 1;

const without = (
  dismissedBrandSuggestions: DismissedBrandSuggestion[],
  { counterpartyPattern }: DismissedBrandSuggestion,
) =>
  dismissedBrandSuggestions.filter(
    (dismissed) =>
      dismissed.counterpartyPattern.toLowerCase() !==
      counterpartyPattern.toLowerCase(),
  );

const pinnedTo = ({ transferProof, transferPartnerId }: Transaction) =>
  transferProof?.kind === "pinned" ? transferPartnerId : null;

// Releases the given transactions and the partners they were pinned to, then sets each one's own correction.
const corrected = (
  transactions: Transaction[],
  ids: number[],
  correction: (transaction: Transaction) => Partial<Transaction>,
) => {
  const released = new Set(
    transactions.flatMap((transaction) =>
      ids.includes(transaction.id)
        ? [transaction.id, pinnedTo(transaction)]
        : [],
    ),
  );
  return transactions.map((transaction) => {
    const freed = released.has(transaction.id)
      ? { transferProof: null, transferPartnerId: null, noTransfer: false }
      : {};
    return ids.includes(transaction.id)
      ? { ...transaction, ...freed, ...correction(transaction) }
      : { ...transaction, ...freed };
  });
};

function fakeBackend(state: keyof typeof dataStates) {
  let stored: Promise<Data> | undefined;
  let initialized = state !== "uninitialized" && state !== "rejectedToken";
  let signedIn =
    initialized && state !== "signedOut" && state !== "wrongPassword";
  const load = () =>
    signedIn
      ? (stored ??= dataStates[state][1]())
      : Promise.reject(
          new ORPCError(initialized ? "UNAUTHORIZED" : "UNINITIALIZED"),
        );
  const store = async (
    change: (data: Data) => Partial<Data>,
    refusal = "invalid regular expression: parentheses () not balanced",
  ) => {
    if (state === "rejectedSave") throw new Error(refusal);
    const data = await load();
    stored = Promise.resolve(matchTransactions({ ...data, ...change(data) }));
  };
  const identified = (data: Data, rules: RuleInput[]): Rule[] => {
    let next = nextId(
      [...data.brands, ...data.categories].flatMap(({ rules }) => rules),
    );
    return rules.map(({ id, ...rule }) => ({ ...rule, id: id ?? next++ }));
  };
  const accountRefusal = "This bank already has an account with this name.";
  // The fake data holds no raw transactions, so a file's rows count as stored once a sync of this session imported them.
  const synced = new Map<number, Set<string>>();
  const passkeyPrompts: PasskeyPrompts = {
    startAuthentication: () =>
      state === "wrongPassword"
        ? Promise.reject(new DOMException("", "NotAllowedError"))
        : Promise.resolve({} as AuthenticationResponseJSON),
    startRegistration: () => Promise.resolve({} as RegistrationResponseJSON),
  };
  const api: Api = {
    session: {
      create: () => {
        if (state === "wrongPassword")
          return Promise.reject(
            new ORPCError("FORBIDDEN", { message: "Wrong password." }),
          );
        signedIn = true;
        return Promise.resolve();
      },
      requestPasskey: () =>
        Promise.resolve({} as PublicKeyCredentialRequestOptionsJSON),
      createByPasskey: () => {
        signedIn = true;
        return Promise.resolve();
      },
      remove: () => {
        signedIn = false;
        return Promise.resolve();
      },
    },
    password: {
      create: () => {
        if (state === "rejectedToken")
          return Promise.reject(
            new ORPCError("UNAUTHORIZED", {
              message: "The backend rejected the API token.",
            }),
          );
        initialized = true;
        return Promise.resolve();
      },
      check: () => store(() => ({}), "Wrong password."),
      update: () => store(() => ({})),
    },
    passkey: {
      exists: async () => (await load()).hasPasskey,
      requestCreation: () =>
        Promise.resolve({} as PublicKeyCredentialCreationOptionsJSON),
      create: () => store(() => ({ hasPasskey: true })),
      remove: () => store(() => ({ hasPasskey: false })),
    },
    account: {
      list: async () => (await load()).accounts,
      create: async (input) => {
        const { accounts } = await load();
        const account = {
          ...input,
          id: nextId(accounts),
          lastSyncedAt: null,
          startBalance: null,
          closed: false,
        };
        await store(
          () => ({ accounts: [...accounts, account] }),
          accountRefusal,
        );
        return account;
      },
      update: ({ id, ...input }) =>
        store(
          ({ accounts }) => ({
            accounts: accounts.map((account) =>
              account.id === id ? { ...account, ...input } : account,
            ),
          }),
          accountRefusal,
        ),
      remove: ({ id }) =>
        store(
          ({ accounts, transactions }) => ({
            accounts: accounts.filter((account) => account.id !== id),
            transactions: transactions.filter(
              ({ accountId }) => accountId !== id,
            ),
          }),
          accountRefusal,
        ),
    },
    brand: {
      list: async () => (await load()).brands,
      create: async (input) => {
        const id = nextId((await load()).brands);
        await store((data) => ({
          brands: [
            ...data.brands,
            {
              ...input,
              id,
              logo: null,
              rules: identified(data, input.rules),
            },
          ],
        }));
        return { id };
      },
      update: ({ id, ...input }) =>
        store((data) => ({
          brands: data.brands.map((brand) =>
            brand.id === id
              ? { ...brand, ...input, rules: identified(data, input.rules) }
              : brand,
          ),
        })),
      remove: ({ id }) =>
        store(({ brands }) => ({
          brands: brands.filter((brand) => brand.id !== id),
        })),
    },
    category: {
      list: async () => (await load()).categories,
      create: (input) =>
        store((data) => ({
          categories: [
            ...data.categories,
            {
              ...input,
              id: nextId(data.categories),
              rules: identified(data, input.rules),
            },
          ],
        })),
      update: ({ id, ...input }) =>
        store((data) => ({
          categories: data.categories.map((category) =>
            category.id === id
              ? { ...category, ...input, rules: identified(data, input.rules) }
              : category,
          ),
        })),
      remove: ({ id }) =>
        store(({ categories }) => ({
          categories: categories.filter((category) => category.id !== id),
        })),
    },
    transaction: {
      list: async () => (await load()).transactions,
      annotate: ({ id, ...annotation }) =>
        store(({ transactions }) => ({
          transactions: transactions.map((transaction) =>
            transaction.id === id
              ? {
                  ...transaction,
                  annotation:
                    annotation.categoryId === null &&
                    annotation.note === null &&
                    !annotation.splits.length
                      ? null
                      : annotation,
                }
              : transaction,
          ),
        })),
    },
    transfer: {
      pin: ({ id, partnerId }) =>
        store(({ transactions }) => ({
          transactions: corrected(transactions, [id, partnerId], (pinned) => ({
            transferPartnerId: pinned.id === id ? partnerId : id,
            transferProof: { kind: "pinned", by: null },
          })),
        })),
      exclude: ({ ids }) =>
        store(({ transactions }) => ({
          transactions: corrected(transactions, ids, () => ({
            noTransfer: true,
          })),
        })),
      release: ({ ids }) =>
        store(({ transactions }) => ({
          transactions: corrected(transactions, ids, () => ({})),
        })),
    },
    dismissedBrandSuggestion: {
      list: async () => (await load()).dismissedBrandSuggestions,
      create: (dismissed) =>
        store(({ dismissedBrandSuggestions }) => ({
          dismissedBrandSuggestions: [
            ...without(dismissedBrandSuggestions, dismissed),
            dismissed,
          ],
        })),
      remove: (dismissed) =>
        store(({ dismissedBrandSuggestions }) => ({
          dismissedBrandSuggestions: without(
            dismissedBrandSuggestions,
            dismissed,
          ),
        })),
    },
    settings: {
      get: async () => (await load()).settings,
      update: (settings) =>
        store(() => ({ settings }), "Can't save the settings."),
    },
    sync: async ({ accountId, rawTransactions }) => {
      const rows = new Set(rawTransactions.map((row) => JSON.stringify(row)));
      const seen = synced.get(accountId) ?? new Set();
      const imported = [...rows].filter((row) => !seen.has(row)).length;
      await store(
        ({ accounts }) => ({
          accounts: accounts.map((account) =>
            account.id === accountId
              ? { ...account, lastSyncedAt: new Date() }
              : account,
          ),
        }),
        "The raw transactions don't match ING cash shape version 1.",
      );
      synced.set(accountId, seen.union(rows));
      return { imported, skipped: rawTransactions.length - imported };
    },
  };
  return { load, api, apiWithToken: () => api, passkeyPrompts };
}

const themes = { "light dark": "Auto", light: "Light", dark: "Dark" };

function Choice<Key extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Record<Key, string>;
  value: Key;
  onChange: (value: Key) => void;
}) {
  return (
    <>
      <span>{label}</span>
      <div className="mock-choice" role="group" aria-label={label}>
        {(Object.entries(options) as [Key, string][]).map(([key, name]) => (
          <button
            key={key}
            aria-pressed={key === value}
            onClick={() => {
              onChange(key);
            }}
          >
            {name}
          </button>
        ))}
      </div>
    </>
  );
}

export function Mock() {
  const [state, setState] = useState<keyof typeof dataStates>("normal");
  const [theme, setTheme] = useState<keyof typeof themes>("light dark");
  const backend = useMemo(() => fakeBackend(state), [state]);

  useEffect(() => {
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  return (
    <>
      <div className="mock-bar">
        <strong>Mock</strong>
        <Choice
          label="Data"
          options={
            Object.fromEntries(
              Object.entries(dataStates).map(([key, [name]]) => [key, name]),
            ) as Record<keyof typeof dataStates, string>
          }
          value={state}
          onChange={setState}
        />
        <Choice
          label="Theme"
          options={themes}
          value={theme}
          onChange={setTheme}
        />
      </div>
      <App {...backend} />
    </>
  );
}
