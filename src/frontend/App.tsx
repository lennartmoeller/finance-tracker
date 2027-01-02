import { useEffect, useState } from "react";
import {
  ArrowRightLeft,
  ChartLine,
  Landmark,
  LayoutDashboard,
  ListFilter,
  SettingsIcon,
  Sheet,
  type LucideIcon,
} from "lucide-react";
import type * as browserPasskeys from "@simplewebauthn/browser";
import {
  isUnauthorized,
  isUninitialized,
  type ApiClient,
} from "@finance-tracker/shared/client";
import { errorMessage } from "@finance-tracker/shared/error-message";
import type {
  Account,
  Brand,
  Category,
  DismissedBrandSuggestion,
  Price,
  Settings as InstallationSettings,
  Transaction,
} from "@finance-tracker/shared/contract";
import { Accounts } from "./accounts/Accounts.tsx";
import { CashFlow } from "./cash-flow/CashFlow.tsx";
import { Overview } from "./overview/Overview.tsx";
import { href, useRoute, type Route } from "./route.ts";
import { Rules } from "./rules/Rules.tsx";
import { Securities } from "./securities/Securities.tsx";
import { Settings } from "./settings/Settings.tsx";
import { SignOut } from "./SignOut.tsx";
import { Initialize } from "./sign-in/Initialize.tsx";
import { SignIn } from "./sign-in/SignIn.tsx";
import { Transactions } from "./transactions/Transactions.tsx";

export type Data = {
  accounts: Account[];
  transactions: Transaction[];
  prices: Price[];
  brands: Brand[];
  categories: Category[];
  dismissedBrandSuggestions: DismissedBrandSuggestion[];
  settings: InstallationSettings;
  hasPasskey: boolean;
};

export type Api = Pick<
  ApiClient,
  | "account"
  | "brand"
  | "category"
  | "dismissedBrandSuggestion"
  | "passkey"
  | "password"
  | "session"
  | "settings"
  | "sync"
  | "transaction"
  | "transfer"
>;

export type Change = <T>(call: (api: Api) => Promise<T>) => Promise<T>;

export type PasskeyPrompts = Pick<
  typeof browserPasskeys,
  "startAuthentication" | "startRegistration"
>;

export type ApiWithToken = (token: string) => Pick<Api, "password">;

export type Loading = {
  data: Data | undefined;
  error: string;
  gate: "initialize" | "sign-in" | null;
};

type View = { route: Route; name: string; Icon: LucideIcon };

const views: View[] = [
  { route: { view: "overview" }, name: "Overview", Icon: LayoutDashboard },
  {
    route: {
      view: "transactions",
      tab: "cash",
      filters: {},
      sort: null,
      show: null,
    },
    name: "Transactions",
    Icon: ArrowRightLeft,
  },
  {
    route: { view: "accounts", accountId: null },
    name: "Accounts",
    Icon: Landmark,
  },
  {
    route: { view: "securities", isin: null },
    name: "Securities",
    Icon: ChartLine,
  },
  {
    route: { view: "cash-flow", selection: [] },
    name: "Cash flow",
    Icon: Sheet,
  },
  {
    route: { view: "rules", tab: "brands", show: null, brandSuggestion: null },
    name: "Rules",
    Icon: ListFilter,
  },
];

const settingsView: View = {
  route: { view: "settings", tab: "general" },
  name: "Settings",
  Icon: SettingsIcon,
};

const byBankAndName = (a: Account, b: Account) =>
  a.bank.localeCompare(b.bank) || a.name.localeCompare(b.name);

const pending: Loading = { data: undefined, error: "", gate: null };

const loaded = (data: Data): Loading => ({
  ...pending,
  data: { ...data, accounts: data.accounts.toSorted(byBankAndName) },
});

const failed = (failure: unknown): Loading => ({
  data: undefined,
  error: errorMessage(failure),
  gate: isUninitialized(failure)
    ? "initialize"
    : isUnauthorized(failure)
      ? "sign-in"
      : null,
});

export function App({
  load,
  api,
  apiWithToken,
  passkeyPrompts,
}: {
  load: () => Promise<Data>;
  api: Api;
  apiWithToken: ApiWithToken;
  passkeyPrompts: PasskeyPrompts;
}) {
  const [loading, setLoading] = useState(pending);
  const route = useRoute();

  useEffect(() => {
    let current = true;
    setLoading(pending);
    load().then(
      (data) => {
        if (current) setLoading(loaded(data));
      },
      (failure: unknown) => {
        if (current) setLoading(failed(failure));
      },
    );
    return () => {
      current = false;
    };
  }, [load]);

  const change: Change = async (call) => {
    try {
      const result = await call(api);
      setLoading(loaded(await load()));
      return result;
    } catch (failure) {
      const refused = failed(failure);
      if (refused.gate) setLoading(refused);
      throw failure;
    }
  };

  if (loading.gate === "initialize")
    return (
      <Initialize
        apiWithToken={apiWithToken}
        onInitialized={() => change(() => Promise.resolve())}
      />
    );
  if (loading.gate === "sign-in")
    return <SignIn passkeyPrompts={passkeyPrompts} onChange={change} />;

  const link = ({ route: target, name, Icon }: View) => (
    <a
      key={name}
      href={href(target)}
      aria-current={route.view === target.view ? "page" : undefined}
    >
      <Icon />
      {name}
    </a>
  );

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="app-title">Finance Tracker</div>
        <nav className="nav">{views.map(link)}</nav>
        <nav className="nav settings-nav">
          {link(settingsView)}
          <SignOut onChange={change} />
        </nav>
      </aside>
      <main className="main">
        {route.view === "overview" ? (
          <Overview />
        ) : route.view === "accounts" ? (
          <Accounts
            loading={loading}
            accountId={route.accountId}
            onChange={change}
          />
        ) : route.view === "securities" ? (
          <Securities loading={loading} isin={route.isin} />
        ) : route.view === "cash-flow" ? (
          <CashFlow loading={loading} selection={route.selection} />
        ) : route.view === "settings" ? (
          <Settings
            loading={loading}
            route={route}
            passkeyPrompts={passkeyPrompts}
            onChange={change}
          />
        ) : route.view === "rules" ? (
          <Rules
            key={route.tab}
            loading={loading}
            route={route}
            onChange={change}
          />
        ) : (
          <Transactions
            key={route.tab}
            loading={loading}
            route={route}
            onChange={change}
          />
        )}
      </main>
    </div>
  );
}
