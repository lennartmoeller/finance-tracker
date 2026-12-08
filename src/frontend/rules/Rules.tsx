import { useState } from "react";
import { Plus } from "lucide-react";
import type { Change, Loading } from "../App.tsx";
import { cashFromStart } from "../figures.ts";
import { Loaded, SkeletonRows } from "../Loaded.tsx";
import { href, type Route } from "../route.ts";
import { ShowSwitch } from "../ShowSwitch.tsx";
import { Tabs } from "../Tabs.tsx";
import { brandKind } from "./Brands.tsx";
import { categoryKind } from "./Categories.tsx";
import { Clusters } from "./Clusters.tsx";
import { RuleList, type Editing } from "./RuleList.tsx";
import "./rules.css";

const skeleton = <SkeletonRows count={14} />;

type RulesRoute = Extract<Route, { view: "rules" }>;

export function Rules({
  loading,
  route,
  onChange,
}: {
  loading: Loading;
  route: RulesRoute;
  onChange: Change;
}) {
  const [editing, setEditing] = useState<Editing>();
  const { tab, show } = route;
  const at = (changes: Partial<RulesRoute>) =>
    href({ ...route, cluster: null, ...changes });
  return (
    <>
      <header className="page-head">
        <h1>Rules</h1>
        <Tabs
          tabs={[
            [at({ tab: "brands", show: null }), "Brands"],
            [at({ tab: "categories", show: null }), "Categories"],
          ]}
          value={at({ show: null })}
        />
        <div className="head-actions">
          {tab === "brands" && (
            <ShowSwitch
              choices={[
                [at({ show: null }), "Brands"],
                [at({ show: "suggestions" }), "Suggestions"],
                [at({ show: "dismissed" }), "Dismissed"],
              ]}
              value={at({})}
            />
          )}
          <button
            className="button secondary"
            disabled={!loading.data?.accounts.length}
            onClick={() => {
              setEditing({});
            }}
          >
            <Plus />
            New {(tab === "brands" ? brandKind : categoryKind).noun}
          </button>
        </div>
      </header>
      <div className="content">
        <Loaded loading={loading} skeleton={skeleton}>
          {(data) => {
            const listed = {
              ...data,
              transactions: cashFromStart(
                data.transactions,
                data.settings.transactionsStart,
              ),
            };
            const list = {
              data: listed,
              editing,
              onEdit: setEditing,
              onChange,
            };
            return tab === "brands" ? (
              <RuleList kind={brandKind} {...list}>
                {show && <Clusters route={route} {...list} />}
              </RuleList>
            ) : (
              <RuleList kind={categoryKind} {...list} />
            );
          }}
        </Loaded>
      </div>
    </>
  );
}
