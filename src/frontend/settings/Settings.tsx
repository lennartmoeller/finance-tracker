import type { Change, Loading, PasskeyPrompts } from "../App.tsx";
import { Loaded } from "../Loaded.tsx";
import { href, type Route } from "../route.ts";
import { Tabs } from "../Tabs.tsx";
import { Security } from "./Security.tsx";
import { TransactionsStart } from "./TransactionsStart.tsx";
import "./settings.css";

const skeleton = (
  <div className="edit-form settings">
    <span className="skeleton" />
    <span className="skeleton field-skeleton" />
  </div>
);

type SettingsRoute = Extract<Route, { view: "settings" }>;

const at = (tab: SettingsRoute["tab"]) => href({ view: "settings", tab });

export function Settings({
  loading,
  route,
  passkeyPrompts,
  onChange,
}: {
  loading: Loading;
  route: SettingsRoute;
  passkeyPrompts: PasskeyPrompts;
  onChange: Change;
}) {
  return (
    <>
      <header className="page-head">
        <h1>Settings</h1>
        <Tabs
          tabs={[
            [at("general"), "General"],
            [at("security"), "Security"],
          ]}
          value={at(route.tab)}
        />
      </header>
      <Loaded loading={loading} skeleton={skeleton} withoutAccounts>
        {(data) => (
          <div className="scroll">
            <div className="settings">
              {route.tab === "general" ? (
                <TransactionsStart
                  settings={data.settings}
                  onChange={onChange}
                />
              ) : (
                <Security
                  hasPasskey={data.hasPasskey}
                  passkeyPrompts={passkeyPrompts}
                  onChange={onChange}
                />
              )}
            </div>
          </div>
        )}
      </Loaded>
    </>
  );
}
