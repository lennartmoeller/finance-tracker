import { useMemo, useSyncExternalStore } from "react";
import { accountType, type Account } from "@finance-tracker/shared/contract";

export type Sort = { column: string; descending: boolean };

const shows = [
  "transfers",
  "probable",
  "no-transfers",
  "no-brand",
  "no-category",
] as const;

export type Show = (typeof shows)[number];

const clusterShows = ["suggestions", "dismissed"] as const;

type ClusterShow = (typeof clusterShows)[number];

export type Route =
  | { view: "overview" }
  | {
      view: "transactions";
      tab: Account["type"];
      filters: Record<string, string>;
      sort: Sort | null;
      show: Show | null;
    }
  | { view: "accounts"; accountId: number | null }
  | { view: "securities"; isin: string | null }
  | {
      view: "rules";
      tab: "brands" | "categories";
      show: ClusterShow | null;
      cluster: string | null;
    }
  | { view: "settings" };

export function parseRoute({ pathname, searchParams }: URL): Route {
  const [, view, item = ""] = pathname.split("/");
  switch (view) {
    case "transactions": {
      const { sort, show, ...filters } = Object.fromEntries(
        [...searchParams].filter(([, value]) => value),
      );
      return {
        view,
        tab: accountType.catch("cash").parse(item),
        filters,
        sort: sort
          ? { column: sort.replace(/^-/, ""), descending: sort.startsWith("-") }
          : null,
        show: shows.find((value) => value === show) ?? null,
      };
    }
    case "accounts":
      return { view, accountId: /^\d+$/.test(item) ? Number(item) : null };
    case "securities":
      return { view, isin: item || null };
    case "rules": {
      const show =
        clusterShows.find((value) => value === searchParams.get("show")) ??
        null;
      return item === "categories"
        ? { view, tab: item, show: null, cluster: null }
        : {
            view,
            tab: "brands",
            show,
            cluster: (show && searchParams.get("cluster")) || null,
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
    case "rules": {
      const query = new URLSearchParams();
      if (route.show) query.set("show", route.show);
      if (route.cluster) query.set("cluster", route.cluster);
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
