import { useState } from "react";
import { Plus } from "lucide-react";
import type { Change, Loading } from "../App.tsx";
import { listedCash } from "../figures.ts";
import { Loaded, SkeletonRows } from "../Loaded.tsx";
import { href, type Route } from "../route.ts";
import { ShowSwitch } from "../ShowSwitch.tsx";
import { Tabs } from "../Tabs.tsx";
import { brandKind } from "./Brands.tsx";
import { categoryKind } from "./Categories.tsx";
import { BrandSuggestions } from "./BrandSuggestions.tsx";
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
  // A brand created from a brand suggestion opens in the Brands tab, whose view mounts anew, so its id comes along in the navigation entry.
  const [editing, setEditing] = useState<Editing>(() => {
    const created = navigation.currentEntry?.getState() as
      { brandId: number } | undefined;
    return created && { id: created.brandId };
  });
  const { tab } = route;
  const at = (changes: Partial<RulesRoute>) =>
    href({ ...route, brandSuggestion: null, ...changes });
  return (
    <>
      <header className="page-head">
        <h1>Rules</h1>
        <Tabs
          tabs={[
            [at({ tab: "brands", show: null }), "Brands"],
            [at({ tab: "categories", show: null }), "Categories"],
            [at({ tab: "brand-suggestions", show: null }), "Brand suggestions"],
          ]}
          value={at({ show: null })}
        />
        <div className="head-actions">
          {tab === "brand-suggestions" ? (
            <ShowSwitch
              choices={[
                [at({ show: null }), "Open"],
                [at({ show: "dismissed" }), "Dismissed"],
              ]}
              value={at({})}
            />
          ) : (
            <button
              className="button secondary"
              data-opens-panel
              disabled={!loading.data?.accounts.length}
              onClick={() => {
                setEditing({});
              }}
            >
              <Plus />
              New {(tab === "brands" ? brandKind : categoryKind).noun}
            </button>
          )}
        </div>
      </header>
      <div className="content">
        <Loaded loading={loading} skeleton={skeleton}>
          {(data) => {
            const listed = {
              ...data,
              transactions: listedCash(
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
            return tab === "categories" ? (
              <RuleList kind={categoryKind} {...list} />
            ) : (
              <RuleList
                kind={brandKind}
                {...list}
                onCreated={
                  tab === "brand-suggestions"
                    ? (id) => {
                        navigation.navigate(at({ tab: "brands", show: null }), {
                          state: { brandId: id },
                        });
                      }
                    : undefined
                }
              >
                {tab === "brand-suggestions" && (
                  <BrandSuggestions route={route} {...list} />
                )}
              </RuleList>
            );
          }}
        </Loaded>
      </div>
    </>
  );
}
