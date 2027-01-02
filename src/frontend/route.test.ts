import { expect, test } from "vitest";
import { href, parseRoute, type Route } from "./route.ts";

const parsed = (address: string) =>
  parseRoute(new URL(address, "http://localhost"));

test("every screen comes back from its address", () => {
  const routes: Route[] = [
    { view: "overview" },
    {
      view: "transactions",
      tab: "depot",
      filters: {
        account: "^ING Girokonto$",
        category: "^Food › Groceries( › |$)",
        description: "zinsen|interest & more",
      },
      sort: { column: "amount", descending: true },
      show: null,
    },
    {
      view: "transactions",
      tab: "transfers",
      filters: {},
      sort: null,
      show: "unconfirmed",
    },
    { view: "accounts", accountId: 3 },
    { view: "accounts", accountId: null },
    { view: "securities", isin: "IE00B4L5Y983" },
    { view: "cash-flow", selection: [] },
    {
      view: "cash-flow",
      selection: [{ categoryId: 12, from: "2026-11", to: "2026-11" }],
    },
    {
      view: "cash-flow",
      selection: [
        { categoryId: 12, from: "2026-09", to: "2026-10" },
        { categoryId: 12, from: "2026-12", to: "2026-12" },
        { categoryId: null, from: "2025-12", to: "2026-02" },
      ],
    },
    { view: "rules", tab: "categories", show: null, brandSuggestion: null },
    {
      view: "rules",
      tab: "brand-suggestions",
      show: "dismissed",
      brandSuggestion: "^WUCHERPFENNIG 29 SAGT DANKE//HANNOVER/DE$",
    },
    { view: "settings", tab: "security" },
  ];
  for (const route of routes) expect(parsed(href(route))).toEqual(route);
});

test("an address naming nothing known opens the first screen of its view", () => {
  expect(parsed("/nowhere")).toEqual({ view: "overview" });
  expect(parsed("/transactions?brand=&show=all")).toEqual({
    view: "transactions",
    tab: "cash",
    filters: {},
    sort: null,
    show: null,
  });
  expect(parsed("/rules/categories?show=dismissed&brand-suggestion=x")).toEqual(
    {
      view: "rules",
      tab: "categories",
      show: null,
      brandSuggestion: null,
    },
  );
  expect(parsed("/cash-flow/12:november,none")).toEqual({
    view: "cash-flow",
    selection: [],
  });
  expect(parsed("/accounts/new")).toEqual({
    view: "accounts",
    accountId: null,
  });
});
