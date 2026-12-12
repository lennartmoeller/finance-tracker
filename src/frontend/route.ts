import { useMemo, useSyncExternalStore } from "react";

export type Sort = { column: string; descending: boolean };

const transactionTabs = ["cash", "depot", "transfers"] as const;

export type TransactionTab = (typeof transactionTabs)[number];

const transferShows = ["confirmed", "unconfirmed"] as const;

const ruleTabs = ["brands", "categories", "brand-suggestions"] as const;

const oneOf = <T extends string>(values: readonly T[], value: unknown) =>
  values.find((known) => known === value);

export type MonthCell = { categoryId: number | null; month: string };

export type Route =
  | { view: "overview" }
  | {
      view: "transactions";
      tab: TransactionTab;
      filters: Record<string, string>;
      sort: Sort | null;
      show: (typeof transferShows)[number] | null;
    }
  | { view: "accounts"; accountId: number | null }
  | { view: "securities"; isin: string | null }
  | { view: "cash-flow"; cell: MonthCell | null }
  | {
      view: "rules";
      tab: (typeof ruleTabs)[number];
      show: "dismissed" | null;
      brandSuggestion: string | null;
    }
  | { view: "settings" };

export function parseRoute({ pathname, searchParams }: URL): Route {
  const [, view, item = "", detail = ""] = pathname.split("/");
  switch (view) {
    case "transactions": {
      const { sort, show, ...filters } = Object.fromEntries(
        [...searchParams].filter(([, value]) => value),
      );
      const tab = oneOf(transactionTabs, item) ?? "cash";
      return {
        view,
        tab,
        filters,
        sort: sort
          ? { column: sort.replace(/^-/, ""), descending: sort.startsWith("-") }
          : null,
        show: (tab === "transfers" && oneOf(transferShows, show)) || null,
      };
    }
    case "accounts":
      return { view, accountId: /^\d+$/.test(item) ? Number(item) : null };
    case "securities":
      return { view, isin: item || null };
    case "cash-flow":
      return {
        view,
        cell:
          /^(\d+|none)$/.test(item) && /^\d{4}-\d{2}$/.test(detail)
            ? {
                categoryId: item === "none" ? null : Number(item),
                month: detail,
              }
            : null,
      };
    case "rules": {
      const tab = oneOf(ruleTabs, item) ?? "brands";
      const suggestions = tab === "brand-suggestions";
      return {
        view,
        tab,
        show:
          (suggestions &&
            oneOf(["dismissed"] as const, searchParams.get("show"))) ||
          null,
        brandSuggestion:
          (suggestions && searchParams.get("brand-suggestion")) || null,
      };
    }
    case "settings":
      return { view };
    default:
      return { view: "overview" };
  }
}

export function href(route: Route): string {
  switch (route.view) {
    case "overview":
      return "/";
    case "transactions": {
      const query = new URLSearchParams(
        Object.entries(route.filters).filter(([, text]) => text),
      );
      if (route.sort)
        query.set(
          "sort",
          `${route.sort.descending ? "-" : ""}${route.sort.column}`,
        );
      if (route.show) query.set("show", route.show);
      return `/transactions/${route.tab}${query.size ? `?${query.toString()}` : ""}`;
    }
    case "accounts":
      return `/accounts${route.accountId === null ? "" : `/${String(route.accountId)}`}`;
    case "securities":
      return `/securities${route.isin === null ? "" : `/${route.isin}`}`;
    case "cash-flow":
      return `/cash-flow${route.cell ? `/${String(route.cell.categoryId ?? "none")}/${route.cell.month}` : ""}`;
    case "rules": {
      const query = new URLSearchParams();
      if (route.show) query.set("show", route.show);
      if (route.brandSuggestion)
        query.set("brand-suggestion", route.brandSuggestion);
      return `/rules/${route.tab}${query.size ? `?${query.toString()}` : ""}`;
    }
    case "settings":
      return "/settings";
  }
}

const subscribe = (onChange: () => void) => {
  navigation.addEventListener("currententrychange", onChange);
  return () => {
    navigation.removeEventListener("currententrychange", onChange);
  };
};

export function useRoute() {
  const address = useSyncExternalStore(subscribe, () => location.href);
  return useMemo(() => parseRoute(new URL(address)), [address]);
}
