import { useState } from "react";
import { EyeOff, Lightbulb } from "lucide-react";
import type { Brand, DismissedCluster } from "@finance-tracker/shared/contract";
import { errorMessage } from "@finance-tracker/shared/error-message";
import { AccountName } from "../AccountName.tsx";
import type { Api, Change, Data } from "../App.tsx";
import { byId } from "../by-id.ts";
import { formatCount } from "../format.ts";
import { Intro } from "../Intro.tsx";
import { Logo } from "../Logo.tsx";
import { Panel } from "../Panel.tsx";
import { PatternText } from "../PatternInput.tsx";
import { href, type Route } from "../route.ts";
import { TransactionsLink, transactionsHref } from "../TransactionsLink.tsx";
import { clusters, filtersOf, ruleOf, type Cluster } from "../clusters.ts";
import { RuleChip } from "../RuleChip.tsx";
import { byName, type Editing } from "./RuleList.tsx";

const dismissalOf = ({ pattern }: Cluster): DismissedCluster => ({
  counterpartyPattern: pattern,
});

export function Clusters({
  route,
  data,
  editing,
  onEdit,
  onChange,
}: {
  route: Extract<Route, { view: "rules" }>;
  data: Data;
  editing: Editing;
  onEdit: (editing: Editing) => void;
  onChange: Change;
}) {
  const dismissed = route.show === "dismissed";
  const shown = clusters(data.transactions, data.dismissedClusters).filter(
    (cluster) => cluster.dismissed === dismissed,
  );
  const opened = editing
    ? undefined
    : shown.find(({ pattern }) => pattern === route.cluster);
  const brands = byId(data.brands);
  const close = () => {
    navigation.navigate(href({ ...route, cluster: null }));
  };

  return (
    <>
      {shown.length ? (
        <div className="scroll">
          {shown.map((cluster) => (
            <div key={cluster.pattern} className="owner">
              <a
                className="cluster stretched"
                href={href({ ...route, cluster: cluster.pattern })}
                aria-current={cluster === opened || undefined}
                onClick={() => {
                  onEdit(undefined);
                }}
              >
                <RuleChip rule={ruleOf(cluster)} brands={brands} />
              </a>
              <span className="owner-count">
                {formatCount(cluster.transactions.length)}
              </span>
              <TransactionsLink
                filters={filtersOf(cluster)}
                className="icon-button"
              />
            </div>
          ))}
        </div>
      ) : dismissed ? (
        <Intro
          icon={<EyeOff />}
          title="No dismissed clusters"
          text="A suggestion dismissed in its panel is listed here, to take back with Undo."
        />
      ) : (
        <Intro
          icon={<Lightbulb />}
          title="No suggestions"
          text="A counterparty that two or more cash transactions without a brand share is suggested here, to add to a brand."
        />
      )}
      {opened && (
        <ClusterPanel
          key={opened.pattern}
          cluster={opened}
          data={data}
          onNewBrand={() => {
            close();
            onEdit({ rules: [ruleOf(opened)] });
          }}
          onChange={onChange}
          onClose={close}
        />
      )}
    </>
  );
}

function ClusterPanel({
  cluster,
  data,
  onNewBrand,
  onChange,
  onClose,
}: {
  cluster: Cluster;
  data: Data;
  onNewBrand: () => void;
  onChange: Change;
  onClose: () => void;
}) {
  const [choosing, setChoosing] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const count = formatCount(cluster.transactions.length);
  const accountIds = new Set(
    cluster.transactions.map(({ accountId }) => accountId),
  );
  const save = (call: (api: Api) => Promise<unknown>) => {
    setError("");
    onChange(call).then(onClose, (failure: unknown) => {
      setError(errorMessage(failure));
    });
  };
  const add = ({ id, name, domain, rules }: Brand) => {
    save((api) =>
      api.brand.update({
        id,
        name,
        domain,
        rules: [...rules, ruleOf(cluster)],
      }),
    );
  };
  const button = (label: string, onClick: () => void) => (
    <button type="button" className="button secondary" onClick={onClick}>
      {label}
    </button>
  );
  const shown = data.brands
    .filter(({ name }) =>
      name.toLowerCase().includes(typed.trim().toLowerCase()),
    )
    .toSorted(byName);

  return (
    <Panel
      label="Cluster"
      head={
        <div className="panel-title">
          <div className="panel-name">Cluster</div>
          <div className="panel-subtitle">
            {count}{" "}
            {cluster.transactions.length === 1 ? "transaction" : "transactions"}
          </div>
        </div>
      }
      onClose={onClose}
    >
      <dl className="fields">
        <div>
          <dt>Counterparty</dt>
          <dd>
            <code>
              <PatternText value={cluster.pattern} />
            </code>
          </dd>
        </div>
        <div>
          <dt>Account</dt>
          <dd>
            {data.accounts
              .filter(({ id }) => accountIds.has(id))
              .map((account) => (
                <AccountName key={account.id} account={account} />
              ))}
          </dd>
        </div>
        <div>
          <dt>Transactions</dt>
          <dd>
            <a href={transactionsHref(filtersOf(cluster))}>
              Show all {count} in Transactions
            </a>
          </dd>
        </div>
      </dl>
      <section className="panel-section">
        <h3>{choosing ? "Add to a brand" : "Brand"}</h3>
        {cluster.dismissed ? (
          <>
            <p>You dismissed this cluster, so nothing is added from it.</p>
            <div className="panel-actions">
              {button("Undo", () => {
                save((api) =>
                  api.dismissedCluster.remove(dismissalOf(cluster)),
                );
              })}
            </div>
          </>
        ) : choosing ? (
          <>
            <input
              className="input"
              autoFocus
              autoComplete="off"
              spellCheck={false}
              placeholder="Brand name"
              aria-label="Brand name"
              value={typed}
              onChange={(event) => {
                setTyped(event.target.value);
              }}
            />
            <div className="brand-options">
              {shown.map((brand) => (
                <button
                  key={brand.id}
                  type="button"
                  className="named"
                  onClick={() => {
                    add(brand);
                  }}
                >
                  <Logo src={brand.logo} name={brand.name} />
                  <span>{brand.name}</span>
                </button>
              ))}
              {shown.length === 0 && <p>No brand has this name.</p>}
            </div>
            <div className="panel-actions">
              {button("Cancel", () => {
                setChoosing(false);
                setTyped("");
              })}
            </div>
          </>
        ) : (
          <>
            <p>None of the {count} has a brand.</p>
            <div className="panel-actions">
              {data.brands.length > 0 &&
                button("Add to a brand…", () => {
                  setChoosing(true);
                })}
              {button("New brand…", onNewBrand)}
              {button("Dismiss", () => {
                save((api) =>
                  api.dismissedCluster.create(dismissalOf(cluster)),
                );
              })}
            </div>
          </>
        )}
        {error && <p className="field-message invalid">{error}</p>}
      </section>
    </Panel>
  );
}
